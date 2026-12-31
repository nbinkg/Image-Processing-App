//! Browser-only bindings. The host owns the context and its loss/restart policy.
mod session;
use js_sys::{Int32Array, Uint8Array};
use raster_core::{compile, Op};
use wasm_bindgen::prelude::*;
use web_sys::{WebGl2RenderingContext as Gl, WebGlFramebuffer, WebGlProgram, WebGlTexture};

type Result<T> = std::result::Result<T, JsValue>;
const VS: &str = include_str!("vertex.glsl");
const TABLE: &str = include_str!("table.glsl");
const GRADIENT: &str = concat!(include_str!("sum.glsl"), include_str!("gradient.glsl"));
const MATRIX: &str = concat!(include_str!("sum.glsl"), include_str!("matrix.glsl"));
const MONO: &str = concat!(include_str!("sum.glsl"), include_str!("thresholds.glsl"));
const TEX: u32 = Gl::TEXTURE_2D;

#[wasm_bindgen]
pub fn cpu(data: &mut [u8], chain: &[f64], field: &[u8], gates: &[u8]) -> Result<()> {
    if data.len() % 4 != 0 {
        return Err("RGBA length".into());
    }
    let mut rest = chain;
    while !rest.is_empty() {
        let header = rest.get(..2).ok_or("missing descriptor")?;
        let n = header[1] as usize;
        rest = &rest[2..];
        let (args, next) = rest.split_at_checked(n).ok_or("descriptor length")?;
        if header[0] == 101. {
            let table = session::column_table(args).ok_or("column table")?;
            for (x, pixel) in data.chunks_exact_mut(4).enumerate() {
                let base = x % (args[0] as usize) * 1024;
                for c in 0..3 {
                    pixel[c] = table[base + 4 * pixel[c] as usize + c];
                }
            }
            rest = next;
            continue;
        }
        if header[0] == 258. {
            if !raster_core::batch::riso(data, args, field, gates) {
                return Err("invalid registered plates".into());
            }
            rest = next;
            continue;
        }
        if header[0] >= 200. {
            if !raster_core::batch::apply(header[0] as u32 - 200, data, args) {
                return Err("invalid batch descriptor".into());
            }
            rest = next;
            continue;
        }
        if header[0] == 30. {
            let op =
                raster_core::ordered::Ordered::parse(args).ok_or("invalid dither descriptor")?;
            if !op.apply(data) {
                return Err("dither dimensions".into());
            }
            rest = next;
            continue;
        }
        if header[0] == 76. {
            if !raster_core::noise::transfer(data, args) {
                return Err("invalid noise parameters".into());
            }
            rest = next;
            continue;
        }
        if header[0] == 75. {
            if !matches!(args, [w,h] if *w>0. && *h>0. && w.fract()==0. && h.fract()==0. && w*h*4.==data.len() as f64)
                || !raster_core::scan::hard_mix(data, field, gates)
            {
                return Err("invalid threshold field".into());
            }
            rest = next;
            continue;
        }
        if header[0] == 44. {
            if !gates.is_empty() || !raster_core::scan::displace(data, args, field) {
                return Err("invalid map".into());
            }
            rest = next;
            continue;
        }
        let op = compile(header[0] as u32, args).ok_or("unsupported CPU pass")?;
        if matches!(&op, Op::Neighborhood(pass) if !pass.matches(data.len())) {
            return Err("image dimensions".into());
        }
        op.apply(data);
        rest = next;
    }
    Ok(())
}

fn program(gl: &Gl, fs: &str, lookup: bool, scan: bool) -> Result<WebGlProgram> {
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
        if unit == 1 && !lookup {
            continue;
        }
        let loc = gl.get_uniform_location(&p, name).ok_or("sampler")?;
        gl.uniform1i(Some(&loc), unit);
    }
    if scan {
        for (name, unit) in [("field", 2), ("gates", 3)] {
            let loc = gl.get_uniform_location(&p, name).ok_or("scan sampler")?;
            gl.uniform1i(Some(&loc), unit);
        }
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
    let status = gl.get_error();
    if status == Gl::OUT_OF_MEMORY {
        return Err("WebGL out of memory".into());
    }
    if gl.is_context_lost() || status != Gl::NO_ERROR {
        return Err("lost context or GL error".into());
    }
    Ok(())
}
struct Pass {
    program: WebGlProgram,
    lookup: Option<WebGlTexture>,
    last: Vec<f64>,
}

// Q60 matches the existing matrix add. Products are exact on this
// lattice for admitted weights. Round thresholds upward, never the pixel.
fn digits(value: f64) -> [i32; 4] {
    let v = value * 1024.;
    let high = v.floor();
    let rest = (v - high) * 33554432.;
    [
        high as i32,
        rest.floor() as i32,
        (rest.fract() * 33554432.).ceil() as i32,
        0,
    ]
}
fn products<const N: usize>(m: [f64; N]) -> Vec<i32> {
    let mut data = Vec::with_capacity(N * 256 * 4);
    for coeff in m {
        for i in 0..256 {
            data.extend(digits(coeff * i as f64));
        }
    }
    data
}
fn mono_table(m: raster_core::Mono) -> Vec<i32> {
    // Flip both signs for a negative divisor. The transfer now increases
    // monotonically. Find the first binary64 value per code by evaluating
    // the CPU operation itself, including its two divisions and tint.
    let sign = m.divisor.signum();
    let mut data = products(m.weights.map(|v| sign * v));
    for k in 0..3 {
        data.extend([0; 4]);
        for code in 1..=255 {
            let mut lo = 0;
            let mut hi = 2048f64.to_bits();
            while hi - lo > 1 {
                let mid = lo + (hi - lo) / 2;
                if m.channel(sign * f64::from_bits(mid), k) >= code {
                    hi = mid;
                } else {
                    lo = mid;
                }
            }
            data.extend(digits(f64::from_bits(hi)));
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
    checkpoint: Option<(usize, Vec<f64>)>,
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
            checkpoint: None,
            passes: Default::default(),
        })
    }
    pub fn retire(&mut self, w: i32, h: i32) {
        // This is the only variable-size LUT. Retain its program across
        // source switches, but retire oversized texture storage immediately.
        if let Some(pass) = self.passes.get_mut(&((101 * 256 + 1) * 2)) {
            if pass.last.first().is_some_and(|&old| old > 2. * w as f64) {
                self.gl.delete_texture(pass.lookup.take().as_ref());
                pass.last.clear();
            }
        }
        if self.width as i64 * self.height as i64 > 2 * w as i64 * h as i64 {
            for t in self.images.drain(..) {
                self.gl.delete_texture(Some(&t));
            }
            self.checkpoint = None;
            self.width = 0;
            self.height = 0;
        }
    }
    // Source identity is checked by the host against an immutable buffer. Check
    // every logical pass before the edited draw in Rust, before touching GL.
    pub fn resume_prefix(&mut self, segment: &session::Segment, count: usize, tail: bool) -> bool {
        let Some((side, prior)) = self.checkpoint.as_ref() else {
            return false;
        };
        if !self.matches(segment)
            || (!tail && *side != 2)
            || (*side == 2 && !segment.can_spare())
            || segment.prefix(count) != Some(prior.as_slice())
        {
            return false;
        }
        self.side = *side;
        self.gl.bind_framebuffer(Gl::FRAMEBUFFER, Some(&self.fbo));
        self.gl.viewport(0, 0, self.width, self.height);
        true
    }

    // Ping-pong already keeps the penultimate result live. For a longer suffix
    // rotate its input into a spare slot only when the working set allows it.
    pub fn pin_prefix(
        &mut self,
        segment: &session::Segment,
        count: usize,
        tail: bool,
    ) -> Result<bool> {
        if !self.matches(segment) {
            return Ok(false);
        }
        let Some(prefix) = segment.prefix(count) else {
            return Ok(false);
        };
        if !tail {
            if !segment.can_spare() {
                return Ok(false);
            }
            if self.images.len() == 2 {
                self.gl.active_texture(Gl::TEXTURE0);
                self.images
                    .push(texture(&self.gl, Gl::RGBA8, self.width, self.height)?);
                verify(&self.gl)?;
            }
            self.images.swap(self.side, 2);
            self.side = 2;
        }
        self.checkpoint = Some((self.side, prefix.to_vec()));
        Ok(true)
    }
    pub fn surface_count(&self) -> usize {
        self.images.len()
    }
    pub fn begin(&mut self, w: i32, h: i32, src: &Uint8Array) -> Result<u32> {
        if w < 1
            || h < 1
            || (w as i64 * h as i64) > 24_000_000
            || src.length() != (w * h * 4) as u32
        {
            return Err("frame budget".into());
        }
        let gl = &self.gl;
        gl.active_texture(Gl::TEXTURE0);
        gl.bind_framebuffer(Gl::FRAMEBUFFER, Some(&self.fbo));
        self.checkpoint = None;
        if self.images.len() == 3 {
            gl.delete_texture(self.images.pop().as_ref());
        }
        let allocate = self.width != w || self.height != h;
        if allocate {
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
        verify(gl)?;
        Ok(if allocate { 2 } else { 0 })
    }
    pub fn draw(
        &mut self,
        id: u32,
        revision: u32,
        segment: &session::Segment,
        index: usize,
    ) -> Result<u32> {
        let p = segment.params(index).ok_or("invalid draw")?;
        let gl = &self.gl;
        if self.images.len() < 2 {
            return Err("missing input".into());
        }
        gl.active_texture(Gl::TEXTURE1);
        let (shader, format, rows) = match (id, revision) {
            (101, 1) if p.first() == Some(&(self.width as f64)) => {
                (include_str!("column.glsl"), Gl::RGBA8UI, self.width)
            }
            (247, 1) if p.len() == 5 && p[2] >= 1. && (0.0..=100.0).contains(&p[3]) => {
                (include_str!("cubify.glsl"), Gl::R8UI, 0)
            }
            (213, 1) => (include_str!("fill.glsl"), Gl::R8UI, 518),
            (235, 1) => (include_str!("mapped.glsl"), Gl::R8UI, 6),
            (233, 1) => (include_str!("cell.glsl"), Gl::R8UI, 1025),
            (30, 5) if p.starts_with(&[self.width as f64, self.height as f64]) => {
                (include_str!("ordered.glsl"), Gl::RGBA32I, 385)
            }
            (75, 4) if p == [self.width as f64, self.height as f64] => {
                (include_str!("hard_mix.glsl"), Gl::R8UI, 0)
            }
            (71, 2) if p == [self.width as f64, self.height as f64, -1., 2.] => {
                (include_str!("soften.glsl"), Gl::R8UI, 0)
            }
            (71, 2)
                if p.len() == 4
                    && p.starts_with(&[self.width as f64, self.height as f64])
                    && p[2] < 0.
                    && (0.0..=2.0).contains(&p[3]) =>
            {
                (include_str!("soft_mix.glsl"), Gl::R8UI, 3061)
            }
            (11, 2) if p.starts_with(&[0., 1.]) => (GRADIENT, Gl::RGBA32I, 4),
            (14, 2) => (MONO, Gl::RGBA32I, 6),
            (7, 2) if p.get(5) == Some(&1.) => (include_str!("levels.glsl"), Gl::R8UI, 1021),
            (100, 1) | (2, 2) | (3, 1) | (7, 2) | (5, 2) => (TABLE, Gl::R8UI, 3),
            (6, 1) if p.iter().all(|v| *v == 0. || v.abs() >= 1. / 128.) => {
                (MATRIX, Gl::RGBA32I, 12)
            }
            _ => return Err("unsupported variant".into()),
        };
        // Format and variant are fixed by the admitted (id, revision).
        let mut changed = 0;
        let key = (id * 256 + revision) * 2
            + u32::from((id == 7 && rows == 1021) || (id == 71 && rows == 3061));
        if let std::collections::btree_map::Entry::Vacant(e) = self.passes.entry(key) {
            e.insert(Pass {
                program: program(gl, shader, rows != 0, id == 75)?,
                lookup: if rows == 0 {
                    None
                } else {
                    Some(texture(gl, format, 256, rows)?)
                },
                last: vec![],
            });
            changed |= 1;
        }
        let pass = self.passes.get_mut(&key).unwrap();
        if id == 101 && (pass.lookup.is_none() || (!pass.last.is_empty() && pass.last[0] != p[0])) {
            gl.delete_texture(pass.lookup.take().as_ref());
            pass.lookup = Some(texture(gl, format, 256, rows)?);
            pass.last.clear();
        }
        gl.use_program(Some(&pass.program));
        gl.bind_texture(TEX, pass.lookup.as_ref());
        if id == 247 && pass.last != p {
            for (name, value) in ["scale", "strength", "seed"].iter().zip(&p[2..]) {
                let loc = gl
                    .get_uniform_location(&pass.program, name)
                    .ok_or("cubify uniform")?;
                gl.uniform1i(Some(&loc), *value as i32);
            }
            pass.last = p.to_vec();
            changed |= 2;
        }
        if rows != 0 && (pass.last != p || p.is_empty()) {
            if id == 101 {
                let bytes = session::column_table(p).ok_or("column table")?;
                gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_u8_array(
                    TEX,
                    0,
                    0,
                    0,
                    256,
                    rows,
                    Gl::RGBA_INTEGER,
                    Gl::UNSIGNED_BYTE,
                    Some(&bytes),
                )?;
            } else if matches!(id, 71 | 233 | 213 | 235) {
                let t = match id {
                    71 => Some(raster_core::soft_table(-p[2] * (p[3] / 2.))),
                    213 => raster_core::batch::fill_table(p),
                    235 => raster_core::batch::grid_table(p),
                    _ => raster_core::batch::pixel_table(p),
                }
                .ok_or("invalid table")?;
                gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_u8_array(
                    TEX,
                    0,
                    0,
                    0,
                    256,
                    (t.len() / 256) as i32,
                    Gl::RED_INTEGER,
                    Gl::UNSIGNED_BYTE,
                    Some(&t),
                )?;
            } else if id == 30 {
                let op = raster_core::ordered::Ordered::parse(p).ok_or("invalid ordered params")?;
                let v = op.gpu_table();
                let a = Int32Array::from(&v[..]);
                gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_array_buffer_view(
                    TEX,
                    0,
                    0,
                    0,
                    256,
                    rows,
                    Gl::RGBA_INTEGER,
                    Gl::INT,
                    Some(&a),
                )?;
            } else {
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
                    Op::Neighborhood(_) | Op::Hue(_) => return Err("CPU pass".into()),
                    op => {
                        let v = match op {
                            Op::Gradient(colors, _, _) => {
                                let mut v = products([0.2126, 0.7152, 0.0722]);
                                for rgb in colors.chunks_exact(3) {
                                    v.extend([rgb[0] as i32, rgb[1] as i32, rgb[2] as i32, 0])
                                }
                                v
                            }
                            Op::Matrix(m) => products(m),
                            Op::Mono(m) => mono_table(m),
                            _ => unreachable!(),
                        };
                        let a = Int32Array::from(&v[..]);
                        gl.tex_sub_image_2d_with_i32_and_i32_and_u32_and_type_and_opt_array_buffer_view(TEX,0,0,0,256,rows,Gl::RGBA_INTEGER,Gl::INT,Some(&a))?;
                    }
                }
            }
            pass.last = p.to_vec();
            changed |= 2;
        }
        gl.active_texture(Gl::TEXTURE0);
        gl.bind_texture(TEX, self.images.get(self.side));
        self.side = if self.side == 2 { 0 } else { self.side ^ 1 };
        if self
            .checkpoint
            .as_ref()
            .is_some_and(|(pos, _)| *pos == self.side)
        {
            self.checkpoint = None;
        }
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
impl Device {
    fn matches(&self, segment: &session::Segment) -> bool {
        segment.shape() == (self.width as usize, self.height as usize) && self.images.len() >= 2
    }
}
impl Drop for Device {
    fn drop(&mut self) {
        for t in &self.images {
            self.gl.delete_texture(Some(t));
        }
        for p in self.passes.values() {
            self.gl.delete_program(Some(&p.program));
            self.gl.delete_texture(p.lookup.as_ref());
        }
        self.gl.delete_framebuffer(Some(&self.fbo));
    }
}

#[wasm_bindgen]
pub fn composite(
    data: &mut [u8],
    top: &[u8],
    mask: &[f64],
    opacity: f64,
    mode: u32,
    overlay: bool,
) -> bool {
    raster_core::batch::composite(data, top, mask, opacity, mode, overlay)
}

#[wasm_bindgen]
pub fn stock(data: &mut [u8], texels: &[u8], settings: &[f64], matte: bool) -> bool {
    raster_core::batch::stock::mapped(data, texels, settings, matte)
}

#[wasm_bindgen]
pub fn disc(
    data: &mut [u8],
    field: &[u8],
    settings: &[f64],
    progress: Option<js_sys::Function>,
) -> bool {
    raster_core::disc::render(data, field, settings, |y| {
        if let Some(f) = &progress {
            let _ = f.call1(&JsValue::NULL, &JsValue::from_f64(y as f64));
        }
    })
}

#[wasm_bindgen]
pub fn paper(data: &mut [u8], field: &[f64], settings: &[f64]) -> bool {
    raster_core::batch::paper(data, field, settings)
}

#[wasm_bindgen]
pub fn prism(data: &mut [u8], settings: &[f64], progress: Option<js_sys::Function>) -> bool {
    raster_core::batch::prism(data, settings, |y| {
        if let Some(f) = &progress {
            let _ = f.call1(&JsValue::NULL, &JsValue::from_f64(y as f64));
        }
    })
}

#[wasm_bindgen]
pub fn layout(data: &[u8], parameters: &[f64]) -> Vec<f64> {
    raster_core::batch::layout(data, parameters)
}

#[wasm_bindgen]
pub fn paper_levels(data: &mut [u8], lo: &[u8], hi: &[u8], args: &[f64]) -> bool {
    raster_core::batch::paper_levels(data, lo, hi, args)
}
