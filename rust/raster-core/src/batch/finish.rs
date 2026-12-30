use super::{boxes, byte, color, luma, mix, rand};

pub(super) fn exposure(d: &mut [u8], p: &[f64]) {
    for px in d.chunks_exact_mut(4) {
        let peak = *px[..3].iter().max().unwrap() as f64 * p[0];
        for a in &mut px[..3] {
            let mut v = *a as f64 * p[0];
            if p[2] != 0. {
                v = v.round()
            }
            if peak > 255. {
                v = mix(v, v * 255. / peak, p[1]);
            }
            *a = byte(v);
        }
    }
}

pub(super) fn halation(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let mut bright = d.to_vec();
    for px in bright.chunks_exact_mut(4) {
        let t = ((luma(color(px)) - p[0] + p[1]) / (255. - p[0] + p[1]).max(1.)).clamp(0., 1.);
        px[..3].fill(byte(255. * (t * p[2] * 255. / 255.)));
    }
    let near = boxes(&bright, w, h, p[3]);
    let far = (p[4] != 0.).then(|| boxes(&bright, w, h, p[4]));
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let v = near[4 * i] as f64;
        let v = far
            .as_ref()
            .map_or(v, |f| byte(mix(v, f[4 * i] as f64, 0.5)) as f64);
        for k in 0..3 {
            let src = px[k] as f64;
            let a = src * p[5];
            let glow = v * p[6] * p[11 + k] / 255.
                * (1. + p[7] * (1. - v / 255.))
                * (1. - p[8] * src / 255.);
            let value = match p[9] as i32 {
                1 => a + glow,
                2 => a.max(glow),
                _ if a >= 255. => 255.,
                _ => a + (1. - a / 255.) * glow,
            };
            let knee = a.max(192.);
            px[k] = byte(if p[10] != 0. && value > 192. && knee >= 255. {
                255.
            } else if p[10] != 0. && value > knee {
                let room = 255. - knee;
                knee - room * ((knee - value) / room).exp_m1()
            } else {
                value
            });
        }
    }
}

pub(super) fn vignette(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let (a, b) = (x as f64 / w as f64 - p[0], y as f64 / h as f64 - p[1]);
        let u = (a * p[2] + b * p[3]).abs() / p[4];
        let v = (b * p[2] - a * p[3]).abs();
        let f = p[5] * ((u.hypot(v) * 2. - p[6]) / p[7].max(0.001)).clamp(0., 1.);
        for k in 0..3 {
            px[k] = byte(mix(px[k] as f64, p[9 + k], f) + (rand(x, y, 0) - 0.5) * p[8] * 6. * f)
        }
    }
}

// Stable runs retain input order on equal scores, including reversed sorts.
pub(super) fn sort(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let row = p[0] != 0.;
    let (len, n) = if row { (w, h) } else { (h, w) };
    let source = d.to_vec();
    let mut run = Vec::<usize>::new();
    let mut order = Vec::new();
    let score = |i| luma(color(&source[i..])) / 255.;
    let mut flush = |run: &mut Vec<usize>| {
        if run.len() > 1 {
            order.clear();
            order.extend(run.iter().copied());
            order.sort_by(|&a, &b| ((score(a) - score(b)) * p[5]).partial_cmp(&0.).unwrap());
            for (&j, &k) in run.iter().zip(&order) {
                d[j..j + 4].copy_from_slice(&source[k..k + 4])
            }
        }
        run.clear();
    };
    for b in -(len as isize)..(n + len) as isize {
        for j in 0..len {
            let u = b + (j as f64 * p[1] + 0.5).floor() as isize;
            if u < 0 || u >= n as isize {
                continue;
            }
            let i = 4 * if row {
                u as usize * w + j
            } else {
                j * w + u as usize
            };
            if p[6] > 0. && run.len() >= p[6] as usize {
                flush(&mut run)
            }
            if (p[2]..=p[3]).contains(&score(i)) != (p[4] != 0.) {
                run.push(i)
            } else {
                flush(&mut run)
            }
        }
        flush(&mut run)
    }
}

pub(super) fn plane(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let source = d.to_vec();
    let img = super::Image { d: &source, w, h };
    let z = p[0];
    let (cx, cy) = (w as f64 / 2., h as f64 / 2.);
    let distance = |x: usize, y: usize| {
        (cx - (x as f64 + 0.5 - cx).abs() / z).min(cy - (y as f64 + 0.5 - cy).abs() / z)
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let edge = distance(x, y);
        let cov = if edge >= 0. {
            1.
        } else {
            let width = (distance(x ^ 1, y) - edge).abs() + (distance(x, y ^ 1) - edge).abs();
            let t = (1. + edge / if width == 0. { 1. / z } else { width }).clamp(0., 1.);
            t * t * (3. - 2. * t)
        };
        for k in 0..3 {
            px[k] = byte(mix(
                p[1 + k],
                img.sample(
                    (x as f64 + 0.5 - cx) / z + cx - 0.5,
                    (y as f64 + 0.5 - cy) / z + cy - 0.5,
                    k,
                ),
                cov,
            ));
        }
    }
}

fn transform(block: &mut [f64; 64], basis: &[f64], inverse: bool) {
    for _ in 0..2 {
        let src = *block;
        for r in 0..8 {
            for j in 0..8 {
                block[j * 8 + r] = (0..8)
                    .map(|x| src[r * 8 + x] * basis[if inverse { x * 8 + j } else { j * 8 + x }])
                    .sum()
            }
        }
    }
}
fn js_round(x: f64) -> f64 {
    let lo = x.floor();
    if x - lo >= 0.5 {
        lo + 1.
    } else {
        lo
    }
}
pub(super) fn jpeg(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let sample = p[0] as usize;
    let mut planes: [Vec<f32>; 3] = std::array::from_fn(|_| Vec::new());
    for (ch, plane) in planes.iter_mut().enumerate() {
        let step = if ch == 0 { 1 } else { sample };
        let (width, height) = (w.div_ceil(step), h.div_ceil(step));
        plane.resize(width * height, 0.);
        let target = p[2] == 0. || (p[2] == 1.) == (ch == 0);
        for y in (0..height).step_by(8) {
            for x in (0..width).step_by(8) {
                let bx = ((x * step) as f64 / p[1]) as usize;
                let by = ((y * step) as f64 / p[1]) as usize;
                let seed = p[9] as u32;
                let mut a = [0.; 64];
                for (j, v) in a.iter_mut().enumerate() {
                    for m in 0..step {
                        for n in 0..step {
                            let pos = ((y + j / 8) * step + m).min(h - 1) * w
                                + ((x + j % 8) * step + n).min(w - 1);
                            let [r, g, b] = color(&d[pos * 4..]);
                            *v += match ch {
                                0 => 0.299 * r + 0.587 * g + 0.114 * b - 128.,
                                1 => -0.168736 * r - 0.331264 * g + 0.5 * b,
                                _ => 0.5 * r - 0.418688 * g - 0.081312 * b,
                            };
                        }
                    }
                    *v /= (step * step) as f64;
                }
                transform(&mut a, &p[14..78], false);
                for (j, v) in a.iter_mut().enumerate() {
                    let orig = p[142 + ch.min(1) * 64 + j];
                    let damage = if target && (p[4] < 0. || p[4] == j as f64) {
                        p[3]
                    } else {
                        0.
                    };
                    let q = mix(orig, p[5], damage);
                    let decoder = mix(
                        q,
                        orig,
                        if damage != 0. && p[7] != 0. {
                            p[6] / 100.
                        } else {
                            0.
                        },
                    );
                    let mut n = js_round(*v * if j == 0 { 1. } else { p[8] } / q);
                    if target && rand(bx, by, seed + (ch * 64 + j) as u32) < p[10] * 0.12 {
                        n += js_round(
                            (rand(bx, by, seed + j as u32 + 300) - 0.5)
                                * if j == 0 { 85. } else { 9. },
                        );
                    }
                    *v = if j > 0 && p[78 + j] != 0. {
                        0.
                    } else {
                        n * if p[7] != 0. { decoder } else { 1. }
                    };
                }
                if p[11] != 0. {
                    transform(&mut a, &p[14..78], true)
                }
                if target && rand(bx, by, seed + 400 + ch as u32) < p[12] {
                    continue;
                }
                for (j, v) in a.iter().enumerate() {
                    if x + j % 8 < width && y + j / 8 < height {
                        plane[(y + j / 8) * width + x + j % 8] = *v as f32
                    }
                }
            }
        }
    }
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let k = (i / w / sample) * w.div_ceil(sample) + i % w / sample;
        let (y, cb, cr) = (
            planes[0][i] as f64 + 128.,
            planes[1][k] as f64,
            planes[2][k] as f64,
        );
        let rgb = if p[13] != 0. {
            [
                y + 1.402 * cr,
                y - 0.344136 * cb - 0.714136 * cr,
                y + 1.772 * cb,
            ]
        } else {
            [y, cb + 128., cr + 128.]
        };
        px[..3].copy_from_slice(&rgb.map(byte));
    }
}

pub(super) fn legacy_paper(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let noise = super::rand(x, y, p[0] as u32);
        let (x, y) = (x as f64, y as f64);
        let f = noise * 0.6 + 0.4 * (x / p[1] + y / p[1] + (y / 15.).sin()).sin();
        let j = 4 * ((y + p[2] * (x / 12.).cos()).round() as usize).min(h - 1) * w
            + 4 * ((x + p[2] * f).round() as usize).min(w - 1);
        for k in 0..3 {
            let target =
                (src[j + k] as f64 - 128.) * p[3] + 128. * p[4] + 128. + (f - 0.3) * 85. + p[5];
            px[k] = super::byte(super::mix(px[k] as f64, target, p[6]));
        }
    }
}

// Parameterized procedural sources only. Scanner revisions are dispatched
// separately and never enter the procedural path when a file is missing.
pub(super) fn surface(d: &mut [u8], w: usize, h: usize, id: u32, p: &[f64]) {
    let src = if id == 44 {
        d.to_vec()
    } else {
        super::boxes(d, w, h, p[3])
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = ((i % w) as f64, (i / w) as f64);
        let (u, v) = (x / p[1], y / p[1]);
        let t = match p[0] as usize {
            0 => ((u + v * 0.23) * 2. + (v * 3.).cos() + (u * 4.).sin())
                .sin()
                .abs(),
            1 => (u * 6. + (v * 5.).cos()).sin() * 0.5 + 0.5,
            2 => (v * 30.).sin() * 0.5 + 0.5,
            3 => super::rand(u as usize, v as usize, p[2] as u32),
            _ => super::luma(super::color(px)) / 255.,
        } * 255.;
        let j = (t as usize).min(255);
        let value = super::mix(p[6 + j], p[6 + (j + 1).min(255)], t - j as f64) / 255.;
        if id == 44 {
            let z = (value - 0.5) * 2. * p[3];
            let j = 4
                * (((y + z * p[5]).round() as usize).min(h - 1) * w
                    + ((x + z * p[4]).round() as usize).min(w - 1));
            px.copy_from_slice(&src[j..j + 4]);
        } else {
            for c in 0..3 {
                let b = src[4 * i + c] as f64;
                px[c] = super::byte(super::mix(
                    px[c] as f64,
                    b * (1. + p[5] * (b / 255.).powi(2)),
                    value * p[4],
                ));
            }
        }
    }
}
pub(super) fn plate(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let (w, h) = (w as f64, h as f64);
    let (sx, sy) = if p[6] != 0. {
        (w.max(h), w.max(h))
    } else {
        (w, h)
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (
            (i % w as usize) as f64 - w / 2.,
            (i / w as usize) as f64 - h / 2.,
        );
        let mut u = ((x * p[3] + y * p[4] + w / 2.) - w / 2.) / p[2] + sx / 2.;
        let mut v = ((y * p[3] - x * p[4] + h / 2.) - h / 2.) / p[2] + sy / 2.;
        if p[5] != 0. {
            u = ((u % w) + w) % w;
            v = ((v % h) + h) % h;
        } else if u < 0. || u >= sx || v < 0. || v >= sy {
            continue;
        }
        let r = super::rand(u as usize, v as usize, p[1] as u32);
        let a = super::rand((u / p[0]) as usize, (v / p[0]) as usize, p[1] as u32);
        let value = 255. * (r * 0.68 + a * 0.32);
        for c in &mut px[..3] {
            let x = *c as f64;
            *c = super::byte(super::mix(x, super::blend(x, value, p[8] as u32), p[7]));
        }
    }
}
