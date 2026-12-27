//! Browser-only bindings. The host owns the context and its loss/restart policy.
use js_sys::{Int32Array, Uint8Array};
use raster_core::{compile, Op};
use wasm_bindgen::prelude::*;
use web_sys::{WebGl2RenderingContext as Gl, WebGlFramebuffer, WebGlProgram, WebGlTexture};

type Result<T> = std::result::Result<T, JsValue>;
const VS: &str = include_str!("vertex.glsl");
const TABLE: &str = include_str!("table.glsl");
const MATRIX: &str = include_str!("matrix.glsl");
const TEX: u32 = Gl::TEXTURE_2D;

#[wasm_bindgen]
pub fn cpu(data: &mut [u8], chain: &[f64]) -> Result<()> {
    if data.len() % 4 != 0 {
        return Err("RGBA length".into());
    }
    for pass in chain.chunks_exact(13) {
        let id = pass[0] as u32;
        let args = match id {
            3 => &pass[1..3],
            7 => &pass[1..7],
            5 => &pass[1..5],
            _ => &pass[1..],
        };
        compile(id, args).ok_or("unsupported CPU pass")?.apply(data);
    }
    if chain.len() % 13 != 0 {
        return Err("descriptor length".into());
    }
    Ok(())
}

fn program(gl: &Gl, fs: &str) -> Result<WebGlProgram> {
    let p = gl.create_program().ok_or("program")?;
    for (kind, source) in [(Gl::VERTEX_SHADER, VS), (Gl::FRAGMENT_SHADER, fs)] {
        let s = gl.create_shader(kind).ok_or("shader")?;
        gl.shader_source(&s, source);
        gl.compile_shader(&s);
        gl.attach_shader(&p, &s);
        gl.delete_shader(Some(&s));
        if gl.get_shader_parameter(&s, Gl::COMPILE_STATUS).as_bool() != Some(true) {
            return Err(gl.get_shader_info_log(&s).unwrap_or_default().into());
        }
    }
    gl.link_program(&p);
    if gl.get_program_parameter(&p, Gl::LINK_STATUS).as_bool() != Some(true) {
        return Err(gl.get_program_info_log(&p).unwrap_or_default().into());
    }
    gl.use_program(Some(&p));
    for (name, unit) in [("src", 0), ("params", 1)] {
        let loc = gl.get_uniform_location(&p, name).ok_or("sampler")?;
        gl.uniform1i(Some(&loc), unit);
    }
    Ok(p)
}
fn texture(gl: &Gl, format: u32, w: i32, h: i32) -> Result<WebGlTexture> {
    let t = gl.create_texture().ok_or("texture")?;
    gl.bind_texture(TEX, Some(&t));
    for pname in [Gl::TEXTURE_MIN_FILTER, Gl::TEXTURE_MAG_FILTER] {
        gl.tex_parameteri(TEX, pname, Gl::NEAREST as i32);
    }
    gl.tex_storage_2d(TEX, 1, format, w, h);
    Ok(t)
}
fn verify(gl: &Gl) -> Result<()> {
    if gl.is_context_lost() || gl.get_error() != Gl::NO_ERROR {
        return Err("lost context or GL error".into());
    }
    Ok(())
}
struct Pass {
    program: WebGlProgram,
    lookup: WebGlTexture,
    last: Vec<f64>,
}

fn products(m: [f64; 12]) -> Vec<i32> {
    let mut data = Vec::with_capacity(12 * 256 * 4);
    for coeff in m {
        for i in 0..256 {
            let v = coeff * (i as f64) * 1024.;
            let high = v.floor();
            let rest = (v - high) * 33554432.;
            data.extend([
                high as i32,
                rest.floor() as i32,
                (rest.fract() * 33554432.) as i32,
                0,
            ]);
        }
    }
    data
}
#[wasm_bindgen]
pub struct Device {
    gl: Gl,
    fbo: WebGlFramebuffer,
    images: Vec<WebGlTexture>,
    width: i32,
    height: i32,
    side: usize,
    // One compiled program and one current parameter texture per structural variant.
    passes: std::collections::BTreeMap<u32, Pass>,
}
#[wasm_bindgen]
impl Device {
    #[wasm_bindgen(constructor)]
    pub fn new(gl: Gl) -> Result<Device> {
        gl.disable(Gl::DITHER);
        gl.disable(Gl::BLEND);
        let fbo = gl.create_framebuffer().ok_or("FBO")?;
        Ok(Self {
            gl,
            fbo,
            images: vec![],
            width: 0,
            height: 0,
            side: 0,
            passes: Default::default(),
        })
    }
    pub fn begin(&mut self, w: i32, h: i32, src: &Uint8Array) -> Result<()> {
        if w < 1
            || h < 1
            || (w as i64 * h as i64) > 12 * 1024 * 1024
            || src.length() != (w * h * 4) as u32
        {
            return Err("frame budget".into());
        }
        let gl = &self.gl;
        gl.active_texture(Gl::TEXTURE0);
        gl.bind_framebuffer(Gl::FRAMEBUFFER, Some(&self.fbo));
        if self.width != w || self.height != h {
            for t in self.images.drain(..) {
                gl.delete_texture(Some(&t));
            }
            for _ in 0..2 {
                self.images.push(texture(gl, Gl::RGBA8, w, h)?);
            }
            self.width = w;
            self.height = h;
        }
        self.side = 0;
        gl.viewport(0, 0, w, h);
        gl.bind_texture(TEX, self.images.first());
        gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_js_u8_array(
            TEX,
            0,
            0,
            0,
            w,
            h,
            Gl::RGBA,
            Gl::UNSIGNED_BYTE,
            Some(src),
        )?;
        verify(gl)
    }
    pub fn draw(&mut self, id: u32, revision: u32, p: &[f64]) -> Result<u32> {
        let gl = &self.gl;
        if self.images.len() != 2 {
            return Err("missing input".into());
        }
        gl.active_texture(Gl::TEXTURE1);
        let (shader, format, rows) = match (id, revision) {
            (7, 2) if p.get(5) == Some(&1.) => (include_str!("levels.glsl"), Gl::R8UI, 1021),
            (3, 1) | (7, 2) | (5, 2) => (TABLE, Gl::R8UI, 3),
            (6, 1) if p.iter().all(|v| *v == 0. || v.abs() >= 1. / 128.) => {
                (MATRIX, Gl::RGBA32I, 12)
            }
            _ => return Err("unsupported variant".into()),
        };
        // Format and variant are fixed by the admitted (id, revision).
        let mut changed = 0;
        let key = (id * 256 + revision) * 2 + u32::from(rows == 1021);
        if let std::collections::btree_map::Entry::Vacant(e) = self.passes.entry(key) {
            e.insert(Pass {
                program: program(gl, shader)?,
                lookup: texture(gl, format, 256, rows)?,
                last: vec![],
            });
            changed |= 1;
        }
        let pass = self.passes.get_mut(&key).unwrap();
        gl.use_program(Some(&pass.program));
        gl.bind_texture(TEX, Some(&pass.lookup));
        if pass.last != p || p.is_empty() {
            match compile(id, p).ok_or("invalid params")? {
                Op::Table(t) => gl
                    .tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_u8_array(
                        TEX,
                        0,
                        0,
                        0,
                        256,
                        3,
                        Gl::RED_INTEGER,
                        Gl::UNSIGNED_BYTE,
                        Some(&t[..]),
                    )?,
                Op::Levels(t) => gl
                    .tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_u8_array(
                        TEX,
                        0,
                        0,
                        0,
                        256,
                        1021,
                        Gl::RED_INTEGER,
                        Gl::UNSIGNED_BYTE,
                        Some(&t),
                    )?,
                Op::Matrix(m) => {
                    let v = products(m);
                    let a = Int32Array::from(&v[..]);
                    gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_array_buffer_view(TEX,0,0,0,256,12,Gl::RGBA_INTEGER,Gl::INT,Some(&a))?;
                }
            }
            pass.last = p.to_vec();
            changed |= 2;
        }
        gl.active_texture(Gl::TEXTURE0);
        gl.bind_texture(TEX, self.images.get(self.side));
        self.side ^= 1;
        gl.framebuffer_texture_2d(
            Gl::FRAMEBUFFER,
            Gl::COLOR_ATTACHMENT0,
            TEX,
            self.images.get(self.side),
            0,
        );
        if gl.check_framebuffer_status(Gl::FRAMEBUFFER) != Gl::FRAMEBUFFER_COMPLETE {
            return Err("incomplete framebuffer".into());
        }
        gl.draw_arrays(Gl::TRIANGLES, 0, 3);
        verify(gl)?;
        Ok(changed)
    }
    pub fn finish(&self, out: &Uint8Array) -> Result<()> {
        if out.length() != (self.width * self.height * 4) as u32 {
            return Err("output size".into());
        }
        self.gl.read_pixels_with_opt_js_u8_array(
            0,
            0,
            self.width,
            self.height,
            Gl::RGBA,
            Gl::UNSIGNED_BYTE,
            Some(out),
        )?;
        verify(&self.gl)
    }
}
impl Drop for Device {
    fn drop(&mut self) {
        for t in &self.images {
            self.gl.delete_texture(Some(t));
        }
        for p in self.passes.values() {
            self.gl.delete_program(Some(&p.program));
            self.gl.delete_texture(Some(&p.lookup));
        }
        self.gl.delete_framebuffer(Some(&self.fbo));
    }
}
