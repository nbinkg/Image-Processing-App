//! RGBA8 boundaries. Keep mask coverage at f64 precision until composition.
mod finish;
pub mod mask;
mod motion;
mod polar_tone;
pub mod stock;
mod warp;
fn byte(x: f64) -> u8 {
    x.round_ties_even() as u8
}
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
pub(crate) fn blend(a: f64, b: f64, m: u32) -> f64 {
    let hard = || {
        if b < 128. {
            2. * a * b / 255.
        } else {
            255. - 2. * (255. - a) * (255. - b) / 255.
        }
    };
    match m {
        0 => b,
        1 => (a + b - 255.).max(0.),
        2 | 20 => (a + b).min(255.),
        3 => (a + 2. * b - 255.).clamp(0., 255.),
        4 => {
            if b < 128. {
                a.min(2. * b)
            } else {
                a.max(2. * b - 255.)
            }
        }
        5 => {
            if b < 128. {
                blend(a, 2. * b, 10)
            } else {
                blend(a, 2. * b - 255., 9)
            }
        }
        6 => {
            if b == 0. {
                255.
            } else {
                (255. * a / b).min(255.)
            }
        }
        7 => {
            if a + b >= 255. {
                255.
            } else {
                0.
            }
        }
        8 => hard(),
        9 => {
            if a == 0. {
                0.
            } else if b == 255. {
                255.
            } else {
                (a * 255. / (255. - b)).min(255.)
            }
        }
        10 => {
            if a == 255. {
                255.
            } else if b == 0. {
                0.
            } else {
                255. - ((255. - a) * 255. / b).min(255.)
            }
        }
        11 => a + b - 2. * a * b / 255.,
        12 => (a - b).max(0.),
        13 => a * b / 255.,
        14 => 255. - (255. - a) * (255. - b) / 255.,
        15 => a.max(b),
        16 => a.min(b),
        17 => (a - b).abs(),
        18 => {
            if a < 128. {
                2. * a * b / 255.
            } else {
                255. - 2. * (255. - a) * (255. - b) / 255.
            }
        }
        19 => {
            let x = a / 255.;
            let d = if x <= 0.25 {
                ((16. * x - 12.) * x + 4.) * x
            } else {
                x.sqrt()
            };
            a + (2. * b - 255.) * if b < 128. { x * (1. - x) } else { d - x }
        }
        _ => unreachable!(),
    }
}
pub fn composite(
    data: &mut [u8],
    top: &[u8],
    coverage: &[f64],
    opacity: f64,
    mode: u32,
    overlay: bool,
) -> bool {
    if mode > 24
        || data.len() != top.len()
        || data.len() % 4 != 0
        || (!coverage.is_empty() && coverage.len() != data.len() / 4)
    {
        return false;
    }
    composite_inner(data, top, opacity, mode, overlay, |i, _| {
        coverage.get(i).copied().unwrap_or(1.)
    })
}
fn composite_inner(
    data: &mut [u8],
    top: &[u8],
    opacity: f64,
    mode: u32,
    overlay: bool,
    weight: impl Fn(usize, &[u8]) -> f64,
) -> bool {
    for (i, (d, t)) in data
        .chunks_exact_mut(4)
        .zip(top.chunks_exact(4))
        .enumerate()
    {
        let f = opacity * weight(i, d);
        let (a, b) = (d[3] as f64, t[3] as f64);
        if f == 0. || overlay && b == 0. {
            continue;
        }
        let alpha = if overlay {
            a + f * b * (1. - a / 255.)
        } else {
            mix(a, b, f)
        };
        d[3] = byte(alpha);
        if alpha == 0. {
            continue;
        }
        let channels = (mode >= 21).then(|| components(color(d), color(t), mode, false));
        let base = (1. - if overlay { f * b / 255. } else { f }) * a;
        for c in 0..3 {
            let (x, y) = (d[c] as f64, t[c] as f64);
            let v = mix(
                y,
                channels.map_or_else(|| blend(x, y, mode), |rgb| rgb[c]),
                a / 255.,
            );
            d[c] = byte((base * x + f * b * v) / alpha);
        }
    }
    true
}

fn luma(c: [f64; 3]) -> f64 {
    0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
fn color(d: &[u8]) -> [f64; 3] {
    [d[0] as f64, d[1] as f64, d[2] as f64]
}
fn rand(x: usize, y: usize, seed: u32) -> f64 {
    use crate::noise::{row_hash, scramble};
    scramble((x as u32).wrapping_mul(1597334677) ^ row_hash(y as i32, seed)) as f64 / 4294967296.
}
pub fn apply(id: u32, d: &mut [u8], args: &[f64]) -> bool {
    let [width, height, p @ ..] = args else {
        return false;
    };
    if !args.iter().all(|v| v.is_finite())
        || *width < 1.
        || *height < 1.
        || width.fract() != 0.
        || height.fract() != 0.
        || width * height * 4. != d.len() as f64
    {
        return false;
    }
    let (w, h) = (*width as usize, *height as usize);
    match (id, p.len()) {
        (20, n) if n >= 267 && n % 2 == 1 && (n - 266) * w <= 5_592_405 => {
            crate::noise::portra(d, w, h, p)
        }
        (60, 275 | 532)
            if (-4096.0..=0.).contains(&p[0]) && p[9] > 0. && (p[18] == 0.) == (p.len() == 275) =>
        {
            if p[0] < 0. {
                let b = boxes(d, w, h, -p[0]);
                d.copy_from_slice(&b);
            }
            print::key_screen(d, w, p)
        }
        (60, n)
            if (14..=50).contains(&n)
                && (n - 14) % 9 == 0
                && p[0] == 0.
                && p[9] > 0.
                && p[13] > 0.
                && p[13] * p[13] * 16. + d.len() as f64 * 3. <= 100663296.
                && p[14..].chunks_exact(9).all(|a| (0.0..=3.0).contains(&a[0])) =>
        {
            print::cells(d, w, h, p)
        }
        (14, 7) if p[6] != 0. => {
            for px in d.chunks_exact_mut(4) {
                let value = p[0] * px[0] as f64 + p[1] * px[1] as f64 + p[2] * px[2] as f64;
                for k in 0..3 {
                    px[k] = byte(value * p[3 + k] / 255. / p[6]);
                }
            }
        }
        (72, 1) if (0.0..=60.).contains(&p[0]) => {
            let b = boxes(d, w, h, p[0]);
            d.copy_from_slice(&b);
        }
        (61, 7) if p[1] > 0. => finish::legacy_paper(d, w, h, p),
        (30, n)
            if (25..=787).contains(&n) && (n - 19) % 3 == 0 && [1., 2., 4., 8.].contains(&p[0]) =>
        {
            print::luma_cells(d, w, h, p)
        }
        (35, 23)
            if p[0] == -1.
                && p[1..4].iter().all(|x| *x > 0.)
                && p[9..12].iter().all(|x| *x > 0.) =>
        {
            grid::tiles(d, w, h, p)
        }
        (44 | 65, 262) if p[1] > 0. && (id == 44 || (0.0..=128.).contains(&p[3])) => {
            finish::surface(d, w, h, id, p)
        }
        (75, 9) if p[0] > 0. && p[2] > 0. => finish::plate(d, w, h, p),
        (52, 21) => warp::camera(d, w, h, p),
        (49, 4) if p[0] > 0. => finish::plane(d, w, h, p),
        (36, 270) if matches!(p[0], 1. | 2.) && p[1] > 0. => finish::jpeg(d, w, h, p),
        (3, 3) => finish::exposure(d, p),
        (34, 7) if p[1].abs() <= 1. => finish::sort(d, w, h, p),
        (19, 14) if p[3].max(p[4]) <= 4096. => finish::halation(d, w, h, p),
        (25, 12) => finish::vignette(d, w, h, p),
        (72, 4)
            if (0.0..=60.).contains(&p[0]) && p[1].abs() <= 2. && (0.0..=20.).contains(&p[3]) =>
        {
            crate::neighborhood::blended(d, w, h, p)
        }
        (23, n) if n >= 9 && (n - 3) % 6 == 0 && w.saturating_mul((n - 3) / 6) <= 4194304 => {
            motion::star(d, w, h, p)
        }
        (25, 271) if (0.0..=20.0).contains(&p[10]) => polar_tone::vignette(d, w, p),
        (0, 8453) => polar_tone::grade(d, p),
        (1, 1032) if p[7] > 0. => polar_tone::curves(d, p),
        (68, 16) if (0.0..=20.0).contains(&p[6]) => motion::apply(d, w, h, p),
        (2, n) if n > 1 && (p[0] == 21. || p[0] == 22.) => return curve_mix(d, p),
        (71, 4) if (0.0..=128.0).contains(&p[0]) => sharpen(d, w, h, p),
        (5, 260) | (9, 265) | (10, 261) => tone(d, id, p),
        (13, n)
            if n >= 18
                && p[4] >= 0.
                && p[4] <= 8.
                && p[1].abs() <= 255.
                && n == 18 + p[4] as usize =>
        {
            threshold(d, w, h, p)
        }
        (12, 776) => thermal(d, w, h, p),
        (30, n) if n > 1284 && (n - 1284) % 3 == 0 && [1., 2., 4., 8.].contains(&p[0]) => {
            cells(d, w, h, p)
        }
        (40, 10) | (70, 4) => resample(d, w, h, id, p),
        (28, n) if n == 22 + h && p[0] > 0. => tape(d, w, h, p),
        (20, 18) if p[1] > 0. && p[13] > 0. => grain(d, w, p),
        (55, 34) => fibers(d, w, p),
        (16..=18 | 21 | 22, 261 | 263) => film(d, id, p),
        (26, n) if n >= 77 && (n - 71) % 3 == 0 && p[0] >= 1. && p[0].fract() == 0. => {
            retro(d, w, h, p)
        }
        (27, n) if n > 81 && p[0] > 0. => bitmap(d, w, h, p),
        (35, n) if n >= 23 && n % 2 == 1 && p[0] == 0. => return grid::apply(d, w, h, p),
        (35, n) if n >= 7 && (n - 5) % 2 == 0 && p[0] >= 1. => mapped(d, w, h, p),
        (33, _) => {
            if let Some(table) = pixel_table(args) {
                pixels(d, w, h, &table)
            } else {
                return false;
            }
        }
        (50, n) if n == 3 + 2 * w => polar(d, w, h, p),
        (32, n) if n == 11 + h => glitch(d, w, h, id, p),
        (39, 13) => glitch(d, w, h, id, p),
        (38, 10) | (41, 8) => lines(d, w, h, id, p),
        _ => return warp::apply(d, w, h, id, p),
    }
    true
}

fn tone(d: &mut [u8], id: u32, p: &[f64]) {
    if id == 10 && p[2] == 1. {
        return;
    }
    let lut = &p[p.len() - 256..];
    for px in d.chunks_exact_mut(4) {
        let [r, g, b] = [0, 1, 2].map(|k| lut[px[k] as usize]);
        let y = r + 2. * g + b;
        match id {
            5 => {
                let c = [r * p[1], g * p[2], b * p[3]];
                let sum = c[0] + 2. * c[1] + c[2];
                let k = if sum != 0. { y / sum } else { 0. };
                for j in 0..3 {
                    px[j] = (255. * (c[j] * k).powf(p[0])).round() as u8;
                }
            }
            9 => {
                let [a, u, c] = if p[0] != 0. {
                    color(px)
                } else {
                    let l = (0.42272529274000004 * r
                        + 0.49134532439000006 * g
                        + 0.02735794451000001 * b)
                        * p[4];
                    let m = (0.05569977699999999 * r + 0.96153405088 * g + 0.02318381047000001 * b)
                        * p[5];
                    let s = p[7]
                        * ((0.02138264375 * r + 0.08764186779000001 * g + 0.98050813261 * b)
                            / p[6])
                            .powf(p[8]);
                    [
                        2.5380445167859116 * l - 1.2932769979260201 * m - 0.040236884261217735 * s,
                        -0.14600405760470672 * l + 1.116648305511828 * m - 0.022329026187849887 * s,
                        -0.04229851036551801 * l - 0.07160722028483206 * m + 1.0227526882958309 * s,
                    ]
                    .map(|v| 255. * v.clamp(0., 1.).powf(p[1]))
                };
                px[0] = byte(a + 70. * p[2] - 20. * p[3]);
                px[1] = byte(u + 48. * p[3]);
                px[2] = byte(c - 70. * p[2] - 20. * p[3]);
            }
            _ => {
                let y = y / 4.;
                if y == 0. || y == 1. {
                    continue;
                }
                let (pivot, power, exp) = (p[1], p[2], p[4]);
                let target = if y < pivot {
                    pivot * (y / pivot).powf(power)
                } else if exp != 0. {
                    (1. - 0.5 * (2. * (1. - y.powf(exp))).powf(power)).powf(1. / exp)
                } else {
                    1. - (1. - pivot) * ((1. - y) / (1. - pivot)).powf(power)
                };
                let gain = target / y;
                let low = r.min(g).min(b) * gain;
                let high = r.max(g).max(b) * gain;
                let chroma = if high > 1. && high > low {
                    mix(1., (1. - low) / (high - low), p[3])
                } else {
                    1.
                };
                for (dst, v) in px.iter_mut().zip([r, g, b]) {
                    let v = v * gain;
                    let a = if chroma == 1. {
                        v
                    } else {
                        low + (v - low) * chroma
                    };
                    *dst = byte(255. * a.clamp(0., 1.).powf(p[0]));
                }
            }
        }
    }
}

fn thermal(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let (a, b, c) = (p[0], p[1], p[2]);
    let src = if p[7] != 0. { d.to_vec() } else { vec![] };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let mut x = luma(color(px)) / 255.;
        if x < p[4] || x > p[5] {
            continue;
        }
        if p[6] != 0. {
            x = 1. - x
        }
        let (u, v, m, l, t) = if x < 0.5 {
            (a, b, b - a, c - a, 2. * x)
        } else {
            (b, c, c - a, c - b, 2. * x - 1.)
        };
        let z =
            x + u + (v - u) * t * t * (3. - 2. * t) + 0.5 * t * (1. - t) * (m * (1. - t) - l * t);
        let index = 8 + 3 * (255. * z.clamp(0., 1.)).round() as usize;
        let mut edge: f64 = 0.;
        if !src.is_empty() {
            let x = i % w;
            let y = i / w;
            let (l, r, t, b) = (
                x.saturating_sub(1),
                (x + 1).min(w - 1),
                y.saturating_sub(1),
                (y + 1).min(h - 1),
            );
            for j in 0..3 {
                let at = |x, y| src[4 * (y * w + x) + j] as f64;
                let dx = at(r, t) + at(r, b) - at(l, t) - at(l, b) + 6. * (at(r, y) - at(l, y));
                let dy = at(l, t) + at(r, t) - at(l, b) - at(r, b) + 6. * (at(x, t) - at(x, b));
                edge = edge.max(dx * dx + dy * dy);
            }
            edge = 0.2 * (edge.sqrt() / (255. * p[7] * 4.)).clamp(0., 1.);
        }
        for j in 0..3 {
            px[j] = byte(mix(px[j] as f64, mix(p[index + j], 255., edge), p[3]))
        }
    }
}

// Opaque admission. Do not collapse the nested mix or reorder zoom taps.
struct Image<'a> {
    d: &'a [u8],
    w: usize,
    h: usize,
}
impl Image<'_> {
    fn sample(&self, x: f64, y: f64, c: usize) -> f64 {
        let x = x.clamp(0., (self.w - 1) as f64);
        let y = y.clamp(0., (self.h - 1) as f64);
        let (u, v) = (x as usize, y as usize);
        let at = |i: usize, j: usize| self.d[4 * (j * self.w + i) + c] as f64;
        let row = |j| mix(at(u, j), at((u + 1).min(self.w - 1), j), x - u as f64);
        mix(row(v), row((v + 1).min(self.h - 1)), y - v as f64)
    }
}
fn resample(d: &mut [u8], w: usize, h: usize, id: u32, p: &[f64]) {
    if id == 70 && p[2] == 0. && p[3] == 0. {
        return;
    }
    let src = d.to_vec();
    let img = Image { d: &src, w, h };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = ((i % w) as f64, (i / w) as f64);
        if id == 40 {
            for (c, t) in [(0, 2), (2, 6)] {
                px[c] = byte(img.sample(
                    x + (x - p[0]) * p[t] + p[t + 2],
                    y + (y - p[1]) * p[t + 1] + p[t + 3],
                    c,
                ));
            }
            continue;
        }
        let mut a = 255. * (1. - 0.184 - 0.373);
        let mut rgb = color(px).map(|v| a * v);
        for (s, weight) in [(p[2], 0.184), (p[3], 0.373)] {
            let u = (x + (x - p[0]) * s).clamp(0., (w - 1) as f64);
            let v = (y + (y - p[1]) * s).clamp(0., (h - 1) as f64);
            let (fx, fy) = (u.fract(), v.fract());
            for (j, b) in [1. - fy, fy].into_iter().enumerate() {
                for (i, c) in [1. - fx, fx].into_iter().enumerate() {
                    let alpha = 255. * (c * b * weight);
                    if alpha == 0. {
                        continue;
                    }
                    let k = 4 * ((v as usize + j) * w + u as usize + i);
                    a += alpha;
                    for n in 0..3 {
                        rgb[n] += alpha * src[k + n] as f64
                    }
                }
            }
        }
        for j in 0..3 {
            px[j] = byte(rgb[j] / a)
        }
    }
}
fn tape(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    let img = Image { d: &src, w, h };
    let (pitch, radius, seed) = (p[0], p[1], p[12] as i32 as u32);
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let original = luma(color(px));
        if original / 255. < p[4] {
            continue;
        }
        let u = (((x as f64 + 0.5) / pitch).floor() + 0.5) * pitch - 0.5 + p[22 + y];
        let v = y as f64 + p[3];
        let mut signal = [0.; 3];
        let mut chroma = [0.; 3];
        for k in 0..3 {
            let c = img.sample(u, v, k);
            let left = img.sample(u - radius, v, k);
            let right = img.sample(u + radius, v, k);
            signal[k] =
                (2. * c + left + right) / 4. + p[5] * (c - (left + right) / 2.) + (c - left) * p[6];
            let side = k as f64 - 1.;
            let offset = pitch * (p[7] + side * p[8]) + side * p[9];
            chroma[k] = mix(signal[k], img.sample(u - offset, v - p[10], k), p[11]);
        }
        let noise = (rand(x, y, seed) - 0.5) * p[13] * 50.
            + if rand(x, y, seed.wrapping_add(3)) < p[14] {
                160.
            } else {
                0.
            };
        let l = if p[17] != 0. { original } else { luma(signal) };
        let c = luma(chroma);
        let dropout = rand(y, x >> 6, seed) < p[16];
        for k in 0..3 {
            let value = l * p[2]
                + noise
                + if p[18] != 0. {
                    0.
                } else {
                    (chroma[k] - c) * p[15]
                };
            let v = if dropout {
                mix(value, 230., 0.65)
            } else {
                value
            };
            px[k] = byte(v * p[19 + k]);
        }
    }
}

fn lines(d: &mut [u8], w: usize, h: usize, id: u32, p: &[f64]) {
    use std::f64::consts::{PI, TAU};
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let dot = (i % w) as f64 * p[0] + (i / w) as f64 * p[1];
        if id == 41 {
            if (dot.abs() + p[2]) % p[3] < p[4] {
                for k in 0..3 {
                    px[k] = byte(p[5 + k])
                }
            }
        } else {
            for k in 0..3 {
                if p[7 + k] == 0. {
                    continue;
                }
                let a = px[k] as f64;
                let phase = dot * TAU * p[2] / w.min(h) as f64 + p[3] + a / 255. * p[4] * 3.;
                let s = phase.sin();
                let wave = match p[6] as i32 {
                    0 if s == 0. => 0.,
                    0 => s.signum(),
                    1 => s.asin() * 2. / PI,
                    2 => 2. * (phase / TAU - (phase / TAU).floor()) - 1.,
                    _ => s,
                };
                px[k] = byte(mix(a, 127.5 * (1. + wave), p[5]));
            }
        }
    }
}

fn lab(rgb: [f64; 3]) -> [f64; 3] {
    let [r, g, b] = rgb.map(|x| {
        let x = (x / 255.).clamp(0., 1.);
        if x <= 0.04045 {
            x / 12.92
        } else {
            ((x + 0.055) / 1.055).powf(2.4)
        }
    });
    linear_lab([r, g, b])
}
fn linear_lab([r, g, b]: [f64; 3]) -> [f64; 3] {
    let l = (0.41222147 * r + 0.53633254 * g + 0.05144599 * b).cbrt();
    let m = (0.2119035 * r + 0.68069955 * g + 0.10739695 * b).cbrt();
    let s = (0.08830246 * r + 0.28171884 * g + 0.6299787 * b).cbrt();
    [
        0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
        1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
        0.025904 * l + 0.7827718 * m - 0.80867577 * s,
    ]
}
fn cells(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let n = p[0] as usize;
    let metric = p[3] as usize;
    let gamma = &p[7..1028];
    let tile = &p[1028..1284];
    let inks = &p[1284..];
    let targets: Vec<_> = inks
        .chunks_exact(3)
        .map(|c| {
            let rgb = [c[0], c[1], c[2]];
            if metric == 2 {
                lab(rgb)
            } else {
                rgb
            }
        })
        .collect();
    // Cells are disjoint, including clamped tail cells. Resolve the four
    // taps before writing, so an input copy is unnecessary.
    for y in (0..h).step_by(n) {
        for x in (0..w).step_by(n) {
            let (u, v) = (x / n, y / n);
            let f = match p[6] as i32 {
                0 => rand(u, v, p[1] as i32 as u32),
                1 => (((u ^ (149 * v)) * 105) & 255) as f64 / 255.,
                2 => ((119 * u + 43 * v) & 255) as f64 / 255.,
                _ => tile[(v % 16) * 16 + u % 16],
            };
            let offset = (f - 0.5) * p[2] / 10.;
            let cx = (x + (n - 1) / 2).min(w - 1);
            let cy = (y + (n - 1) / 2).min(h - 1);
            let j = (cy * w + cx) * 4;
            let dx = if n > 1 && cx + 1 < w { 4 } else { 0 };
            let dy = if n > 1 && cy + 1 < h { 4 * w } else { 0 };
            let rgb = [0, 1, 2].map(|k| {
                let a = j + k;
                let sum = d[a] as usize
                    + d[a + dx] as usize
                    + d[a + dy] as usize
                    + d[a + dx + dy] as usize;
                let v = 255. * (gamma[sum] + offset);
                if p[4] != 0. {
                    v.clamp(0., 255.)
                } else {
                    v
                }
            });
            let t = if metric == 2 { lab(rgb) } else { rgb };
            let mut best = f64::INFINITY;
            let mut index = 0;
            for (k, ink) in targets.iter().enumerate() {
                let [r, g, b] = [0, 1, 2].map(|i| {
                    let delta = t[i] - ink[i];
                    delta * delta
                });
                let error = if metric == 1 {
                    r * 0.299 + g * 0.587 + b * 0.114
                } else {
                    r + g + b
                };
                if error < best
                    || (metric != 2 && p[5] != 0. && f == 1. && error == best && p[2] > 0.)
                {
                    best = error;
                    index = k * 3;
                }
            }
            let c = [0, 1, 2].map(|i| inks[index + i] as u8);
            for row in y..(y + n).min(h) {
                for px in d[4 * (row * w + x)..4 * (row * w + (x + n).min(w))].chunks_exact_mut(4) {
                    px[..3].copy_from_slice(&c);
                }
            }
        }
    }
}

fn gate(rgb: [f64; 3], a: &[f64], independent: bool, channel: usize, soft_high: bool) -> f64 {
    let (lo, hi, shoulder, low, high) = (a[0], a[1], a[2], a[3], a[4]);
    let y = if channel < 3 {
        rgb[channel]
    } else {
        0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]
    };
    let smooth = |v: f64| {
        let v = v.clamp(0., 1.);
        v * v * (3. - 2. * v)
    };
    let mut top = ((hi * 255.).ceil() - y).clamp(0., 1.);
    let mut bottom = if lo == 0. {
        1.
    } else {
        (y - (lo * 255.).floor()).clamp(0., 1.)
    };
    if independent {
        if low != 0. {
            bottom = smooth(0.5 + (y / 255. - lo) / low)
        }
        if high != 0. {
            top = smooth(0.5 + (hi - y / 255.) / high)
        }
        return bottom * top;
    }
    if hi == 1. && high > 0. {
        top = smooth(0.5 + (1. - y / 255.) / high)
    }
    let lower = if lo == 0. && low > 0. {
        smooth(0.5 + y / 255. / low)
    } else {
        1.
    };
    if shoulder == 0. {
        return lower.min(bottom).min(top);
    }
    let start = if lo == 0. { 1. } else { y / 255. - lo };
    let end = if hi == 1. { 1. } else { hi - y / 255. };
    let coverage = lower.min(smooth(start.min(end) / shoulder + 0.5));
    if soft_high && hi < 1. {
        coverage
    } else {
        top.min(coverage)
    }
}

// Process bounded strips. The host mip sampler returns a fractional texel,
// so RGBA8 staging here would change Hard Mix and Blend If thresholds.
pub fn stock(d: &mut [u8], tex: &[f64], p: &[f64], matte: bool) -> bool {
    let stride = if matte { 5 } else { 4 };
    if d.len() / 4 * stride != tex.len()
        || d.len() % 4 != 0
        || !matches!(p.len(), 15 | 271)
        || p[0] < 0.
        || p[0] > 20.
    {
        return false;
    }
    for (dst, t) in d.chunks_exact_mut(4).zip(tex.chunks_exact(stride)) {
        if matte {
            dst[3] = byte(dst[3] as f64 * mix(1., t[3] / 255., p[1]));
        }
        if (matte && t[4] == 0.) || (!matte && t[3] == 0.) {
            continue;
        }
        let rgb = [0, 1, 2].map(|k| {
            if p.len() == 271 {
                p[15 + ((t[k] * 256. / 255.) as usize).min(255)]
            } else {
                t[k]
            }
        });
        let range = |c, i| gate(c, &p[i..], p[2] != 0., p[3] as usize, p[4] != 0.);
        let factor = range(color(dst), 5) * range(rgb, 10);
        let amount = if matte {
            p[1] * t[4]
        } else {
            p[1] * factor * (t[3] / 255.)
        };
        for k in 0..3 {
            let x = dst[k] as f64;
            dst[k] = byte(mix(x, blend(x, rgb[k], p[0] as u32), amount));
        }
    }
    true
}

// The cell repeats exactly. Compile the same ties-even transfer table for
// both backends. First code 1 identifies gaps: zero brightness input maps to 0.
pub fn pixel_table(p: &[f64]) -> Option<Vec<u8>> {
    let n = *p.get(2)? as usize;
    if !(1..=32).contains(&n) || p.len() != 7 + n * n || !p.iter().all(|x| x.is_finite()) {
        return None;
    }
    let mut out = vec![0; 256 * (1 + n * n)];
    out[0] = n as u8;
    for j in 1..4 {
        out[j] = byte(p[j + 2])
    }
    for (row, &gain) in out[256..].chunks_exact_mut(256).zip(&p[7..]) {
        if gain < 0. {
            row[0] = 1
        } else {
            for (i, c) in row.iter_mut().enumerate() {
                *c = byte(i as f64 * p[6] * gain)
            }
        }
    }
    Some(out)
}
fn pixels(d: &mut [u8], w: usize, h: usize, table: &[u8]) {
    let n = table[0] as usize;
    for y in (0..h).step_by(n) {
        for x in (0..w).step_by(n) {
            let center = 4 * ((y + n.div_ceil(2)).min(h - 1) * w + (x + n.div_ceil(2)).min(w - 1));
            let color = [d[center], d[center + 1], d[center + 2]];
            for j in 0..n.min(h - y) {
                for i in 0..n.min(w - x) {
                    let row = &table[256 * (1 + j * n + i)..];
                    let start = 4 * ((y + j) * w + x + i);
                    for c in 0..3 {
                        d[start + c] = if row[0] == 1 {
                            table[1 + c]
                        } else {
                            row[color[c] as usize]
                        }
                    }
                }
            }
        }
    }
}
fn glitch(d: &mut [u8], w: usize, h: usize, id: u32, p: &[f64]) {
    let src = d.to_vec();
    let at = |x: f64, y: f64| {
        4 * ((y.round() as usize).min(h - 1) * w + (x.round() as usize).min(w - 1))
    };
    let seed = p[0] as i32 as u32;
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let (mut u, mut v, mut offset) = (x as f64, y as f64, 0.);
        let lum = luma(color(px));
        let t = lum / 255.;
        if id == 32 {
            if t < p[1] {
                continue;
            }
            u += p[11 + y];
            offset = p[9];
        } else {
            let line = ((v * p[9] - u * p[10]) / p[11]).floor() as i32;
            if rand(line as usize, 1, seed) > p[1] {
                let z = (rand(y >> 4, 0, seed) - 0.5) * 2. * p[12];
                u += z * p[9];
                v += z * p[10];
                offset = z * 0.3;
            }
        }
        let j = at(u, v);
        for k in 0..3 {
            let mut value = src[at(u + (1. - k as f64) * offset, v) + k] as f64;
            let noise = (rand(x, y, seed.wrapping_add(k as u32)) - 0.5) * p[2] * 100.;
            if id == 32 {
                value += -((y % 2) as f64) * value * p[10]
                    + (t * 255. - luma(color(&src[at(x as f64 - 2., y as f64)..]))) * p[3]
                    + noise;
            } else {
                value += noise + (value - src[at(u - 1., v) + k] as f64) * p[3];
            }
            if p[4] != 0. {
                value = luma(color(&src[j..])) + value - src[j + k] as f64
            }
            if p[5] != 0. {
                value += lum - luma(color(&src[j..]))
            }
            px[k] = byte(value * p[6 + k]);
        }
    }
}
fn polar(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let r = (i / w) as f64 / h as f64 * w.min(h) as f64 * p[2];
        let x = (p[0] + r * p[3 + 2 * (i % w)]).round() as usize;
        let y = (p[1] + r * p[4 + 2 * (i % w)]).round() as usize;
        let j = 4 * (y.min(h - 1) * w + x.min(w - 1));
        px.copy_from_slice(&src[j..j + 4]);
    }
}

// The encoded projection uses f32 coefficients and one final f32 sum.
// Accumulating in f32 would move crossings by one code on exact ties.
fn threshold(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let edge = p[0] != 0.;
    let count = if edge { p[1].abs() as usize } else { 0 };
    let cuts: Vec<_> = (0..=count * 2)
        .map(|i| ((p[2] + (i as f64 - count as f64) * p[3]) * (1f32 / 255.) as f64) as f32)
        .collect();
    let mask: Vec<_> = d
        .chunks_exact(4)
        .map(|px| {
            let weights = [0.299f32, 0.587, 0.114];
            let c = [0, 1, 2].map(|i| ((px[i] as f32 / 255.) * weights[i]) as f64);
            // Threshold classifies visible lightness over white, including
            // neighbouring samples when constructing edges. Round luma to
            // f32 before blending, but compare the matte at f64 precision.
            let y = (c[0] + c[1] + c[2]) as f32 as f64;
            let value = if px[3] == 255 {
                y
            } else {
                1. + (y - 1.) * px[3] as f64 / 255.
            };
            if count == 0 {
                u8::from(value < cuts[0] as f64)
            } else {
                cuts.partition_point(|&v| value >= v as f64) as u8
            }
        })
        .collect();
    let mut base = mask.clone();
    if edge {
        for (j, m) in base.iter_mut().enumerate() {
            let v = mask[j];
            *m = u8::from(
                (j % w > 0 && mask[j - 1] != v)
                    || (j % w + 1 < w && mask[j + 1] != v)
                    || (j >= w && mask[j - w] != v)
                    || (j + w < w * h && mask[j + w] != v),
            );
        }
    }
    let r = p[4] as usize;
    let mut distances = Vec::new();
    if r > 0 {
        distances = base.clone();
        for row in distances.chunks_exact_mut(w) {
            let mut dist = r + 1;
            for x in row.iter_mut() {
                dist = if *x != 0 { 0 } else { (dist + 1).min(r + 1) };
                *x = dist as u8;
            }
            dist = r + 1;
            for x in row.iter_mut().rev() {
                dist = (dist + 1).min(*x as usize);
                *x = dist as u8;
            }
        }
    }
    let mode = p[6] as usize;
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let y = i / w;
        let mut start = if base[i] != 0 {
            8
        } else if r > 0
            && (y.saturating_sub(r)..=(y + r).min(h - 1))
                .any(|v| distances[v * w + i % w] as f64 <= p[17 + y.abs_diff(v)])
        {
            14
        } else {
            11
        };
        if edge && ((p[5] == 1. && mask[i] == 0) || (p[5] == 2. && mask[i] != 0)) {
            start = 11
        }
        fill_color(px, p, start, mode);
    }
}
fn fill_color(px: &mut [u8], p: &[f64], start: usize, mode: usize) {
    if mode == 5 && start == 11 {
        return;
    }
    for k in 0..3 {
        let a = px[k] as f64 / 255.;
        let b = if mode != 0 && start == 11 {
            1.
        } else {
            p[start + k] / 255.
        };
        let v = match mode {
            1 => a * b,
            2 => a + b - a * b,
            3 => {
                if a < 0.5 {
                    2. * a * b
                } else {
                    1. - 2. * (1. - a) * (1. - b)
                }
            }
            4 => a + (2. * b - 1.) * if b < 0.5 { a * (1. - a) } else { a.sqrt() - a },
            6 => {
                if b == 0. {
                    1.
                } else {
                    (a / b).min(1.)
                }
            }
            _ => b,
        };
        px[k] = (255. * mix(a, v, p[7])).round() as u8;
    }
}
// Integer-coordinate grid. At most one fractional stroke row per channel.
pub fn grid_table(args: &[f64]) -> Option<Vec<u8>> {
    let p = args.get(2..)?;
    if !(7..=133).contains(&p.len())
        || p.len() % 2 == 0
        || !(1.0..=65535.).contains(&p[0])
        || !(0.0..=510.).contains(&p[1])
        || p[5..]
            .iter()
            .any(|v| !(-32768.0..=32767.).contains(v) || v.fract() != 0.)
    {
        return None;
    }
    let mut t = vec![0; 6 * 256];
    for (i, v) in p[5..].iter().enumerate() {
        let [a, b] = (*v as i16 as u16 ^ 0x8000).to_le_bytes();
        t[i] = a;
        t[256 + i] = b;
    }
    let [lo, hi] = (p[0] as u16).to_le_bytes();
    let half = p[1] / 2.;
    t[512..516].copy_from_slice(&[lo, hi, ((p.len() - 5) / 2) as u8, half as u8]);
    for c in 0..3 {
        t[516 + c] = p[2 + c] as u8;
        for x in 0..256 {
            t[(3 + c) * 256 + x] = byte(x as f64 * (1. - half.fract()) + p[2 + c] * half.fract());
        }
    }
    Some(t)
}
// At fixed red and green, the Fill decision is monotone in blue. Encode
// the first paper code (including 256) rather than rounding Y in GLSL.
pub fn fill_table(args: &[f64]) -> Option<Vec<u8>> {
    let p = args.get(2..)?;
    if p.len() != 18 || p[0] != 0. || p[4] != 0. {
        return None;
    }
    let mut t = vec![0; 518 * 256];
    let cut = (p[2] * (1f32 / 255.) as f64) as f32;
    let terms = [0.299f32, 0.587, 0.114]
        .map(|w| std::array::from_fn::<_, 256, _>(|i| ((i as f32 / 255.) * w) as f64));
    for g in 0..256 {
        let mut b = 256;
        for r in 0..256 {
            let rg = terms[0][r] + terms[1][g];
            while b > 0 && ((rg + terms[2][b - 1]) as f32) >= cut {
                b -= 1;
            }
            let i = g * 256 + r;
            t[i] = b as u8;
            t[65536 + i] = (b >> 8) as u8;
        }
    }
    for (index, start) in [8, 11].into_iter().enumerate() {
        for x in 0..256 {
            let mut pix = [x as u8; 3];
            fill_color(&mut pix, p, start, p[6] as usize);
            for c in 0..3 {
                t[(512 + index * 3 + c) * 256 + x] = pix[c];
            }
        }
    }
    Some(t)
}

fn film(d: &mut [u8], id: u32, p: &[f64]) {
    for px in d.chunks_exact_mut(4) {
        let rgb = color(px);
        let y = luma(rgb);
        let t = y / 255.;
        if p.len() == 263 {
            let temperature = (1. - t) * p[5] + t * p[6];
            let tone = 128. + (p[7 + y.round() as usize] - 128.) * p[1];
            for k in 0..3 {
                let v = rgb[k];
                let value = (v - y) * (p[4] * (0.85 + 0.6 * t * (1. - t)) - 1.)
                    + [1., -0.11, -0.89][k] * temperature;
                px[k] = byte(v + p[0] * ((tone - y) * p[2] + value * p[3]));
            }
        } else {
            let shifted = [rgb[1] * 1.3, rgb[2] * 0.75, rgb[0] * 0.65];
            let contrast = |x: f64| 255. * mix(x, x * x * (3. - 2. * x), 0.55);
            let anchor = match id {
                16 => 30. + t * 200.,
                17 => luma(shifted),
                18 => contrast(t),
                21 => y,
                _ => 36. + y * 0.73,
            };
            let delta = p[0] * (mix(128., anchor, p[1]) - y);
            for k in 0..3 {
                let v = rgb[k];
                let u = v / 255.;
                let l = 1. - k as f64;
                let q = match id {
                    16 => 30. + u * 200. + 14. * l,
                    17 => shifted[k],
                    18 => contrast(u) + 18. * l * t,
                    21 => y,
                    _ => 36. + v * 0.73 + l * (t * 48. - 18.),
                };
                let tone = match p[4] as u32 {
                    1 => 20.,
                    2 => -24.,
                    3 => 24. - 12. * t,
                    4 => 12. * t,
                    _ => 0.,
                };
                let extra = match p[4] as u32 {
                    3 => 20. * (1. - u),
                    4 => p[5 + v as usize],
                    _ => 0.,
                };
                let mut out = mix(v, mix(128., q, p[1]) + l * tone + extra, p[0]);
                if p[2] != 1. || p[3] != 1. {
                    out = v + delta * p[2] + (out - v - delta) * p[3];
                }
                px[k] = byte(out);
            }
        }
    }
}
fn retro(d: &mut [u8], w: usize, _h: usize, p: &[f64]) {
    let n = p[0] as usize;
    let inks = &p[71..];
    let src = d.to_vec();
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (u, v) = (i % w / n, i / w / n);
        let sample = color(&src[4 * (v * n * w + u * n)..]);
        let t = luma(sample) / 255.;
        let q = p[7 + u % 8 + (v % 8) * 8];
        let stripe = if v % 2 == 1 { 1. - p[3] } else { 1. };
        if p[6] != 0. {
            let t = (t * p[2] * stripe).clamp(0., 1.);
            let idx = ((t + (q - 0.5) * p[1] * 0.6).clamp(0., 1.) * (inks.len() / 3 - 1) as f64)
                .round() as usize;
            for k in 0..3 {
                px[k] = byte(inks[idx * 3 + k])
            }
        } else {
            let target = (t + (q - 0.5) * p[1] * 0.28) * 255. * p[2];
            let mut best = f64::INFINITY;
            for c in inks.chunks_exact(3) {
                let mut diff = 0.;
                for j in 0..3 {
                    let value = c[j] - target - (sample[j] - t * 255.) * p[5] * p[2];
                    diff += value * value;
                }
                let y = luma([c[0], c[1], c[2]]) - target;
                let error = mix(y * y, diff / 3., p[4]);
                if error < best {
                    best = error;
                    for k in 0..3 {
                        px[k] = byte(c[k] * stripe)
                    }
                }
            }
        }
    }
}
fn bitmap(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    let sample = |x: f64, y: f64| {
        luma(color(
            &src[4 * ((y as usize).min(h - 1) * w + (x as usize).min(w - 1))..],
        )) / 255.
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (u, v) = (
            ((i % w) as f64 / p[0]).floor() as usize,
            ((i / w) as f64 / p[0]).floor() as usize,
        );
        let (x, y) = (u as f64 * p[0], v as f64 * p[0]);
        let t = sample(x, y);
        let blur = if p[1] != 0. { p[1] } else { 1. };
        let avg =
            (sample(x - blur, y) + sample(x + blur, y) + sample(x, y + blur) + sample(x, y - blur))
                / 4.;
        let edge = (t - sample(x + p[3], y)).abs() + (t - sample(x, y + p[3])).abs() > p[4];
        let mut tone = (if p[1] != 0. { avg } else { t }) + p[2] * (t - avg);
        if p[5] != 0. && edge {
            tone *= 0.5
        }
        let level = 37.
            * (mix(0.5, tone, p[7]) + 0.5 - p[8] + (rand(u, v, p[10] as i32 as u32) - 0.5) * p[9])
                .clamp(0., 1.);
        let mut density = p[81];
        for &item in &p[82..] {
            if (item - level).abs() < (density - level).abs() {
                density = item
            }
        }
        let base = if !(edge && p[6] != 0.) && density / 37. > p[17 + u % 8 + (v % 8) * 8] {
            11
        } else {
            14
        };
        for k in 0..3 {
            px[k] = byte(p[base + k])
        }
    }
}
fn mapped(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let n = p[0] as usize;
    let reflect = |v: f64, size: usize| {
        let r = size as i32 - 1;
        (r - ((v as i32).rem_euclid((2 * r).max(1)) - r).abs()) as usize
    };
    let src = d.to_vec();
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let shift = 5 + 2 * ((y / n * w.div_ceil(n) + x / n) % ((p.len() - 5) / 2));
        let j = 4 * (reflect(y as f64 + p[shift + 1], h) * w + reflect(x as f64 + p[shift], w));
        let distance = (y % n)
            .min(n - 1 - y % n)
            .min(h - 1 - y)
            .min(x % n)
            .min(n - 1 - x % n)
            .min(w - 1 - x);
        let f = (p[1] / 2. - distance as f64).clamp(0., 1.);
        for k in 0..3 {
            px[k] = byte(src[j + k] as f64 * (1. - f) + p[2 + k] * f)
        }
    }
}

fn components(d: [f64; 3], t: [f64; 3], mode: u32, curve: bool) -> [f64; 3] {
    let light = |rgb: [f64; 3]| {
        if curve {
            luma(rgb)
        } else {
            0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2]
        }
    };
    let extremes = |[a, b, c]: [f64; 3]| (a.min(b).min(c), a.max(b).max(c));
    let (base, other) = if mode == 22 || mode == 24 {
        (d, t)
    } else {
        (t, d)
    };
    let y = light(base);
    let target = if mode == 22 { light(t) } else { light(d) };
    let (low, high) = extremes(base);
    if low == high {
        return [target; 3];
    }
    let mut scale = if mode >= 23 {
        let (a, b) = extremes(other);
        (b - a) / (high - low)
    } else {
        1.
    };
    if y != low {
        scale = scale.min(target / (y - low))
    }
    if high != y {
        scale = scale.min((255. - target) / (high - y))
    }
    base.map(|v| target + scale * (v - y))
}
fn curve_mix(d: &mut [u8], p: &[f64]) -> bool {
    let Some(table) = crate::curves::table(&p[1..]) else {
        return false;
    };
    for px in d.chunks_exact_mut(4) {
        let top = [0, 1, 2].map(|j| table[j * 256 + px[j] as usize] as f64);
        let c = components(color(px), top, p[0] as u32, true);
        for j in 0..3 {
            px[j] = byte(c[j])
        }
    }
    true
}

// Three separable passes. Keep just the horizontal rows that can still
// contribute to a vertical window. The destination overwrites a source
// row only after its horizontal pass. Preserve all six f32 store points.
fn box_plane(a: &mut [f32], w: usize, h: usize, r: f64) {
    let n = r.floor() as usize;
    let f = r.fract();
    let denom = 2. * r + 1.;
    let depth = (2 * n + 3).min(h);
    let mut rows = vec![0f32; depth * w];
    let mut sums = vec![0f64; w];
    for _ in 0..3 {
        let mut ready = 0;
        for y in 0..h {
            let tail = (y + n + 1).min(h - 1);
            while ready <= tail {
                let src = &a[ready * w..][..w];
                let dst = &mut rows[(ready % depth) * w..][..w];
                let mut sum = 0.;
                for j in 0..=2 * n {
                    sum += src[j.saturating_sub(n).min(w - 1)] as f64;
                }
                for x in 0..w {
                    let next = src[(x + n + 1).min(w - 1)] as f64;
                    dst[x] =
                        ((sum + f * (next + src[x.saturating_sub(n + 1)] as f64)) / denom) as f32;
                    sum += next - src[x.saturating_sub(n)] as f64;
                }
                ready += 1;
            }
            let row = |j: usize| &rows[(j % depth) * w..][..w];
            if y == 0 {
                sums.fill(0.);
                for j in 0..=2 * n {
                    for (acc, v) in sums.iter_mut().zip(row(j.saturating_sub(n).min(h - 1))) {
                        *acc += *v as f64;
                    }
                }
            }
            let head = row(y.saturating_sub(n + 1));
            let leaving = row(y.saturating_sub(n));
            let next = row(tail);
            let dest = &mut a[y * w..][..w];
            for x in 0..w {
                dest[x] = ((sums[x] + f * (next[x] as f64 + head[x] as f64)) / denom) as f32;
                sums[x] += next[x] as f64 - leaving[x] as f64;
            }
        }
    }
}

#[test]
fn rolling_rows_preserve_every_plane_bit() {
    // Independent CAP186 scalar recurrence, contiguous rows then strided columns.
    for (w, h) in [(1, 1), (1, 19), (23, 1), (27, 35), (66, 33), (11, 269)] {
        for r in [0.001_f64, 0.45, 1., 1.5, 2., 4., 5.125, 32.7, 128., 256.] {
            let mut src: Vec<f32> = (0..w * h)
                .map(|i| ((i * 131 % 256) as f64 * ((i * 313 % 256) as f64 / 255.)) as f32)
                .collect();
            let mut got = src.clone();
            box_plane(&mut got, w, h, r);
            let n = r.floor() as usize;
            let mut tmp = src.clone();
            for _ in 0..3 {
                for (lines, len, stride) in [(h, w, 1), (w, h, w)] {
                    for k in 0..lines {
                        let at = |x: usize| {
                            (if stride == 1 && len == w { k * w } else { k })
                                + x.min(len - 1) * stride
                        };
                        let mut sum = 0.;
                        for x in 0..=2 * n {
                            sum += src[at(x.saturating_sub(n))] as f64;
                        }
                        for x in 0..len {
                            let tail = src[at(x + n + 1)] as f64;
                            tmp[at(x)] = ((sum
                                + r.fract() * (tail + src[at(x.saturating_sub(n + 1))] as f64))
                                / (2. * r + 1.)) as f32;
                            sum += tail - src[at(x.saturating_sub(n))] as f64;
                        }
                    }
                    std::mem::swap(&mut src, &mut tmp)
                }
            }
            assert!(
                src.iter()
                    .zip(&got)
                    .all(|(a, b)| a.to_bits() == b.to_bits()),
                "{w} {h} {r}"
            );
        }
    }
}

fn boxes(src: &[u8], w: usize, h: usize, r: f64) -> Vec<u8> {
    if r == 0. {
        return src.to_vec();
    }
    // Six Float32 boundaries per channel. For translucent range masks keep
    // the unrounded alpha plane until after unpremultiplication.
    let translucent = src.chunks_exact(4).any(|px| px[3] != 255);
    let mut alpha = if translucent {
        vec![0f32; w * h]
    } else {
        vec![]
    };
    let mut out = src.to_vec();
    let mut a = vec![0f32; w * h];
    for c in (0..(if translucent { 4 } else { 3 })).rev() {
        for (i, px) in src.chunks_exact(4).enumerate() {
            a[i] = if translucent && c != 3 {
                (px[c] as f64 * (px[3] as f64 / 255.)) as f32
            } else {
                px[c] as f32
            }
        }
        box_plane(&mut a, w, h, r);
        for (i, v) in a.iter().enumerate() {
            out[i * 4 + c] = if c == 3 {
                alpha[i] = *v;
                byte(*v as f64)
            } else if out[i * 4 + 3] == 0 {
                0
            } else {
                byte((*v as f64 * 255.) / if translucent { alpha[i] as f64 } else { 255. })
            }
        }
    }
    out
}
fn sharpen(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let soft = boxes(d, w, h, p[0]);
    let broad = if p[1] != 0. {
        boxes(d, w, h, p[0] * 2.)
    } else {
        vec![]
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let b = color(&soft[i * 4..]);
        let c = if broad.is_empty() {
            b
        } else {
            color(&broad[i * 4..])
        };
        let detail = (luma(color(px)) - luma(b)).abs() / 255.;
        let gain = (1. - (1. - p[2]) / (detail + 0.00001)).clamp(0., 1.) * p[3];
        for k in 0..3 {
            let v = px[k] as f64;
            px[k] = byte(v + gain * (v - b[k] + p[1] * (b[k] - c[k])));
        }
    }
}

struct Plane<'a> {
    data: &'a [u8],
    stride: usize,
    x: Vec<(usize, f64)>,
    y: Vec<(usize, f64)>,
}
impl<'a> Plane<'a> {
    fn new(
        data: &'a [u8],
        width: usize,
        height: usize,
        w: usize,
        h: usize,
        zoom: f64,
    ) -> Option<Self> {
        if width < 2
            || height < 2
            || width > 16384
            || height > 16384
            || data.len() != width * height * 4
        {
            return None;
        }
        let axis = |n: usize, count: usize| {
            (0..count)
                .map(|i| {
                    let u = ((((i as f64 + 0.5) / count as f64 - 0.5) / zoom + 0.5) * n as f64
                        - 0.5)
                        .clamp(0., (n - 1) as f64);
                    let index = (u as usize).min(n - 2);
                    (index, ((u - index as f64) as f32) as f64)
                })
                .collect()
        };
        Some(Self {
            data,
            stride: width * 4,
            x: axis(width, w),
            y: axis(height, h),
        })
    }
    fn sample(&self, x: usize, y: usize, c: usize) -> f64 {
        let (i, a) = self.x[x];
        let (j, b) = self.y[y];
        let t = i * 4 + j * self.stride + c;
        let row = |i: usize| (1. - a) * self.data[i] as f64 + a * self.data[i + 4] as f64;
        (1. - b) * row(t) + b * row(t + self.stride)
    }
}
// The texture levels are immutable and shared with the reference decoder.
// Only axis coordinates are allocated per render, independent of image area.
pub fn paper_levels(data: &mut [u8], lo: &[u8], hi: &[u8], args: &[f64]) -> bool {
    if args.len() != 15 || !args.iter().all(|v| v.is_finite()) {
        return false;
    }
    let (p, d) = args.split_at(9);
    let (w, h) = (p[0] as usize, p[1] as usize);
    if !(1..=16384).contains(&w)
        || !(1..=16384).contains(&h)
        || data.len() != 4 * w * h
        || d[4] <= 0.
        || !(0.0..=1.).contains(&d[5])
    {
        return false;
    }
    let Some(a) = Plane::new(lo, d[0] as usize, d[1] as usize, w, h, d[4]) else {
        return false;
    };
    let b = Plane::new(hi, d[2] as usize, d[3] as usize, w, h, d[4]);
    if d[5] > 0. && b.is_none() {
        return false;
    }
    paper_apply(data, p, |i, k| {
        let x = i % w;
        let y = i / w;
        let v = a.sample(x, y, k);
        if let Some(second) = &b {
            v * (1. - d[5]) + second.sample(x, y, k) * d[5]
        } else {
            v
        }
    })
}

pub fn paper(data: &mut [u8], field: &[f64], p: &[f64]) -> bool {
    if field.len() != data.len() / 4 * 3 {
        return false;
    }
    paper_apply(data, p, |i, k| field[3 * i + k])
}
fn paper_apply(data: &mut [u8], p: &[f64], sample: impl Fn(usize, usize) -> f64) -> bool {
    let &[width, height, screen, contrast, brightness, amount, distort, scale, seed] = p else {
        return false;
    };
    let (w, h) = (width as usize, height as usize);
    if w == 0 || h == 0 || w > 16384 || h > 16384 || data.len() != w * h * 4 {
        return false;
    }
    let src = data.to_vec();
    let img = Image { d: &src, w, h };
    let smooth = |t: f64| t * t * (3. - 2. * t);
    for (i, px) in data.chunks_exact_mut(4).enumerate() {
        let x = (i % w) as f64;
        let y = (i / w) as f64;
        let (u, v) = ((x + 0.5) * scale / width, (y + 0.5) * scale / height);
        let noise = |s| {
            let (a, b) = (u.floor() as usize, v.floor() as usize);
            let row = |t| mix(rand(a, t, s), rand(a + 1, t, s), smooth(u.fract()));
            mix(row(b), row(b + 1), smooth(v.fract())) - 0.5
        };
        let (sx, sy) = (
            x + distort * noise(seed as u32 + 5),
            y + distort * noise(seed as u32 + 6),
        );
        for k in 0..3 {
            let base = img.sample(sx, sy, k);
            let tone = (0.5 + contrast * (sample(i, k) / 255. + brightness - 0.5)).clamp(0., 1.);
            px[k] = byte(if screen == 1. {
                base + (255. - base) * amount * tone
            } else {
                base * (1. - amount * (1. - tone))
            });
        }
    }
    true
}

fn grain(d: &mut [u8], w: usize, p: &[f64]) {
    let seed = p[0] as u32;
    let crystal = |a: f64| {
        if p[5] == 0. {
            a
        } else {
            mix(a, a.signum() * (a.abs() * 0.5).sqrt(), p[5])
        }
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let t = luma(color(px)) / 255.;
        let sample = |scale: f64, key| {
            rand(
                (x as f64 / scale) as usize,
                (y as f64 / scale) as usize,
                key,
            ) - 0.5
        };
        let mut a = sample(p[2], seed);
        if p[4] != 0. {
            a = a * p[3] + (rand(x, y, seed.wrapping_add(79)) - 0.5) * p[4]
        }
        a = crystal(a);
        let gain = p[6]
            * p[7]
            * 135.
            * if t < 0.5 {
                mix(p[8], p[9], t * 2.)
            } else {
                mix(p[9], p[10], t * 2. - 1.)
            };
        let tone = mix(
            1.,
            (1. - ((t - p[12]) / p[13]).powi(2)).clamp(0., 1.),
            p[14],
        );
        for k in 0..3 {
            let b = crystal(sample(p[1], seed.wrapping_add(1 + k as u32)));
            px[k] = byte(px[k] as f64 + gain * mix(a, b, p[11]) * (p[15 + k] * tone))
        }
    }
}
fn fibers(d: &mut [u8], w: usize, p: &[f64]) {
    let seed = p[0] as u32;
    for i in 0..d.len() / 4 {
        let (x, y) = (i % w, i / w);
        let (xf, yf) = (x as f64, y as f64);
        let u = (xf * p[1] + yf * p[2]) * p[3];
        let mut z = (yf * p[1] - xf * p[2]) * p[3];
        z += p[4] * (u / p[5] * 1.5).sin() * 4.;
        let mut f = (rand(u as i32 as usize, z as i32 as usize, seed) - 0.5) * 55. * p[6];
        if rand(x, y, seed.wrapping_add(2)) < p[8] {
            f += (rand(
                ((u + z * 0.6) / p[5]) as i32 as usize,
                z as i32 as usize,
                seed,
            ) - 0.5)
                * 38.
                * p[7];
        }
        if p[9] != 0. {
            f += p[9]
                * 32.
                * ((xf / p[10]).sin() * (yf / p[10]).cos() + 0.3 * ((xf + yf) / p[10]).sin())
        }
        let a = 6.283 * u / p[11];
        let b = 6.283 * z / p[11];
        let l = p[12];
        f += p[13]
            * 28.
            * match p[14] as i32 {
                0 => 0.,
                1 => (b + l).sin(),
                2 => (a + l).cos() + (b + l).cos(),
                3 => (a + l).sin() * b.sin(),
                4 => (a + b.sin() + l).cos(),
                _ => (a * b * 0.02 + l).sin(),
            };
        let fibers = rand(x, y / 3, seed.wrapping_add(9)) * p[15];
        let t = luma(color(&d[i * 4..])) / 255.;
        f = (f + p[16] * 35. * (xf / p[17]).sin() * (yf / p[17]).cos())
            * (1. - p[18])
            * std::f64::consts::SQRT_2
            * p[19];
        f += p[20] * 24. * t * t;
        for k in 0..3 {
            let j = i * 4 + k;
            let mut v = mix(d[j] as f64, p[24 + k], fibers);
            if p[21] != 0. {
                v = mix(v, d[if x + 1 < w { j + 4 } else { j }] as f64, p[21] * 0.5)
            }
            if p[30] != 0. {
                v = mix(p[31 + k], v, 1.)
            }
            d[j] = byte(
                mix(v, 255., p[22] * t * 0.18) * p[27 + k] / 255. + f * (1. + p[23] * (1. - t)),
            )
        }
    }
}
mod print;
pub use print::riso;
mod glass;
mod grid;
pub use glass::prism;
mod canvas;
pub use canvas::layout;
