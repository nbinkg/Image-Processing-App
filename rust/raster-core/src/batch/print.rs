use super::{byte, mix};

// Registered B/C rotate in image space. A/D retain the separable
// reference's Float32 phase tables, including the half-texel offset.
struct Plane<'a> {
    ink: &'a [u8],
    n: usize,
    step: f64,
    xy: [f64; 2],
    rot: Option<[f64; 2]>,
}
impl<'a> Plane<'a> {
    fn new(ink: &'a [u8], n: usize, step: f64, p: &[f64], h: f64, seed: f64, scale: f64) -> Self {
        let id = p[0] as usize;
        let (dx, dy) = (p[1], p[2]);
        let (xy, rot) = if id == 1 || id == 2 {
            let (c, ox, oy) = if id == 1 {
                (0.5, 0.37, 0.62)
            } else {
                (-0.5, 0.71, 0.19)
            };
            let s = 0.75_f64.sqrt();
            (
                [
                    ((dx + 0.5) * c + (0.5 - dy) * s + (ox * h + seed * scale)) * step - 0.5,
                    ((0.5 - dy) * c - (dx + 0.5) * s + oy * h) * step - 0.5,
                ],
                Some([c * step, s * step]),
            )
        } else {
            (
                [
                    dx + (seed + 960. * (id & 1) as f64) * scale,
                    -dy + 960. * (id >> 1) as f64 * scale,
                ],
                None,
            )
        };
        Self {
            ink,
            n,
            step,
            xy,
            rot,
        }
    }
    fn read(&self, x: f64, y: f64) -> f64 {
        let [u, v] = self.xy;
        let (x, y) = if let Some([a, b]) = self.rot {
            (u + a * x + b * y, v - b * x + a * y)
        } else {
            (
                (x + 0.5 + u) * self.step - 0.5,
                (y + 0.5 + v) * self.step - 0.5,
            )
        };
        let phase = |v: f64| {
            let t = v - v.floor();
            if self.rot.is_some() {
                t
            } else {
                t as f32 as f64
            }
        };
        let (fx, fy) = (phase(x), phase(y));
        let n = self.n;
        let i = (x.floor() as i64).rem_euclid(n as i64) as usize;
        let j = (y.floor() as i64).rem_euclid(n as i64) as usize;
        let row = |r: usize| {
            (1. - fx) * self.ink[r * n + i] as f64 + fx * self.ink[r * n + (i + 1) % n] as f64
        };
        (1. - fy) * row(j) + fy * row((j + 1) % n)
    }
}
pub fn riso(d: &mut [u8], a: &[f64], first: &[u8], second: &[u8]) -> bool {
    if a.len() < 16 || a.len() > 64 || (a.len() - 16) % 12 != 0 || a.iter().any(|v| !v.is_finite())
    {
        return false;
    }
    let (w, h, n) = (a[0] as usize, a[1] as usize, a[13] as usize);
    if w == 0
        || h == 0
        || w.checked_mul(h).and_then(|v| v.checked_mul(4)) != Some(d.len())
        || n > 1920
        || a[4] != 0.
            && (n == 0
                || first.len() != n * n
                || a[15] != 0. && (n < 2 || second.len() != n * n / 4))
    {
        return false;
    }
    let planes: Vec<_> = a[16..]
        .chunks_exact(12)
        .map(|p| {
            let plane = |ink, n, step| Plane::new(ink, n, step, p, h as f64, a[3], a[2]);
            (p, plane(first, n, a[14]), plane(second, n / 2, a[14] / 2.))
        })
        .collect();
    let src = d.to_vec();
    let at = |x: f64, y: f64| 4 * ((y as usize).min(h - 1) * w + (x as usize).min(w - 1));
    for (idx, o) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = ((idx % w) as f64, (idx / w) as f64);
        let mut paper = [a[10], a[11], a[12]];
        for (p, lo, hi) in &planes {
            let (xx, yy) = (x + p[1], y - p[2]);
            let (i, j) = (xx.floor(), yy.floor());
            let (u, v) = (xx - i, yy - j);
            let sample = [
                (at(i, j), (1. - u) * (1. - v)),
                (at(i + 1., j), u * (1. - v)),
                (at(i, j + 1.), (1. - u) * v),
                (at(i + 1., j + 1.), u * v),
            ];
            let mut mass = 0.;
            let mut color = [0.; 3];
            for (k, t) in sample {
                let weight = t * src[k + 3] as f64;
                mass += weight;
                for c in 0..3 {
                    color[c] += weight * src[k + c] as f64;
                }
            }
            if mass == 0. {
                continue;
            }
            let [r, g, b] = color.map(|z| z / (mass * 255.));
            let m = r.min(g).min(b);
            let tone = 1.
                - m
                - (r - g.max(b)).max(0.) * p[6]
                - (g - r.max(b)).max(0.) * p[7]
                - (b - r.max(g)).max(0.) * p[8]
                - (r.min(g) - m) * p[9]
                - (g.min(b) - m) * p[10]
                - (b.min(r) - m) * p[11];
            let mut amount = mix(a[8], 1. - a[8], (0.5 + (tone - 0.5) * a[7]).clamp(0., 1.));
            if a[4] != 0. {
                let mut ink = lo.read(x, y);
                if a[15] != 0. {
                    ink = (1. - a[15]) * ink + a[15] * hi.read(x, y);
                }
                let edge = amount + (0.5 - ink / 255.) * a[5] - 0.5;
                let t = if a[6] != 0. {
                    (0.5 + edge / (2. * a[6])).clamp(0., 1.)
                } else {
                    f64::from(edge > 0.)
                };
                amount = mix(amount, t * t * (3. - 2. * t), a[4]);
            }
            for c in 0..3 {
                paper[c] *= mix(1., p[c + 3] / 255., mass / 255. * amount);
            }
        }
        for c in 0..3 {
            o[c] = byte(paper[c]);
        }
        if a[9] != 0. {
            o[3] = 255;
        }
    }
    true
}

use super::rand;
fn unit(v: f64) -> f64 {
    v.clamp(0., 1.)
}
fn linear(v: f64) -> f64 {
    if v <= 0.04045 {
        v / 12.92
    } else {
        ((v + 0.055) / 1.055).powf(2.4)
    }
}
fn encode(v: f64) -> f64 {
    255. * if v <= 0.0031308 {
        12.92 * v
    } else {
        1.055 * v.powf(1. / 2.4) - 0.055
    }
}
fn projected(d: f64, line: bool, pitch: f64, area: f64) -> f64 {
    if area <= 0. || area >= 1. {
        return area;
    }
    let (rank, slope) = if line {
        (d, 2.)
    } else {
        let arc = std::f64::consts::PI - if d <= 0.5 { 0. } else { 4. * (0.5 / d).acos() };
        (
            d * d * arc
                + if d > 0.5 {
                    2. * (d * d - 0.25).sqrt()
                } else {
                    0.
                },
            (2. * d * arc).max(0.),
        )
    };
    let spread = slope * (std::f64::consts::FRAC_1_SQRT_2 / pitch);
    let (lo, hi) = (unit(rank - spread), unit(rank + spread));
    if hi > lo {
        unit((area - lo) / (hi - lo))
    } else {
        f64::from(area > rank)
    }
}
pub(super) fn key_screen(d: &mut [u8], w: usize, p: &[f64]) {
    let (seed, pitch, line) = (p[1] as u32, p[9], p[10] != 0.);
    let grain = (pitch / 8.).max(1.);
    for (i, o) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let (xx, yy) = (x as f64 + 0.5 - p[13], y as f64 + 0.5 - p[14]);
        let u = (xx * p[11] + yy * p[12]) / pitch;
        let v = (yy * p[11] - xx * p[12]) / pitch;
        let (a, b) = (u - u.floor() - 0.5, v - v.floor() - 0.5);
        let dist = if line {
            2. * b.abs()
        } else {
            (a * a + b * b).sqrt()
        };
        let area = (p[19 + o[0].max(o[1]).max(o[2]) as usize] * o[3] as f64 / 255.)
            .min(p[3].min(1.))
            .max(0.);
        let alpha = if p[18] == 0. {
            projected(dist, line, pitch, area)
        } else {
            let t = 256. * area;
            let j = (t as usize).min(255);
            let radius = mix(p[275 + j], p[276 + j], t - j as f64);
            let u = x as f64 / grain;
            let v = y as f64 / grain;
            let (a, b) = (u.fract(), v.fract());
            let (u, v) = (u as usize, v as usize);
            let row = |k| (1. - a) * rand(u, k, seed) + a * rand(u + 1, k, seed);
            let rough = p[5]
                * (4. * area * (1. - area)).sqrt()
                * ((1. - b) * row(v) + b * row(v + 1) - 0.5
                    + 0.2 * (rand(x, y, seed.wrapping_add(4)) - 0.5));
            unit(0.5 + (radius - dist) * p[18] + rough)
        };
        let tooth = rand(x, y, seed) + rand(y, x, seed.wrapping_add(21)) - 1.;
        for c in 0..3 {
            let white = linear(unit((0.992 + 0.01 * tooth) * p[6 + c] / 255.));
            let dye = p[15 + c] / 255.;
            let black = linear(unit(
                p[6 + c] / 255. * (dye + (1. - dye) * 0.075 * (1. + tooth)),
            ));
            o[c] = byte(mix(p[6 + c], encode(mix(white, black, alpha)), p[4] * p[4]));
        }
        if p[2] != 0. {
            o[3] = 255;
        }
    }
}

// Archived screens integrate each rotated cell before rasterizing. Dense
// indices are bounded at admission, with JS retaining sparse panoramas.
pub(super) fn cells(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let (pitch, black, gain, stride) = (p[9], p[11], p[12], p[13] as usize);
    let mut shade = vec![[p[6] as f32, p[7] as f32, p[8] as f32]; w * h];
    let mut sums = vec![(0., 0u32); stride * stride];
    let round = |x: f64| x.floor() + f64::from(x - x.floor() >= 0.5);
    let key = |x: f64, y: f64| {
        ((round(x) + stride as f64 * round(y)) as i64 + (stride * stride / 2) as i64) as usize
    };
    for q in p[14..].chunks_exact(9) {
        sums.fill((0., 0));
        let plate = q[0] as usize;
        let (px, py) = (q[1] / pitch, q[2] / pitch);
        for (i, o) in d.chunks_exact(4).enumerate() {
            let (x, y) = ((i % w) as f64, (i / w) as f64);
            let k = 1. - o[0].max(o[1]).max(o[2]) as f64 / 255.;
            let den = (1. - k * black).max(0.001);
            let tone = if plate == 3 {
                k
            } else {
                (1. - o[plate] as f64 / 255. - k * black) / den
            };
            let total =
                (3. - (o[0] as f64 + o[1] as f64 + o[2] as f64) / 255. - 3. * k * black) / den + k;
            if let Some(cell) = sums.get_mut(key(x * px + y * py, y * px - x * py)) {
                cell.0 += unit(tone) * (o[3] as f64 / 255.) * (p[3] / total.max(0.001)).min(1.);
                cell.1 += 1;
            }
        }
        for (i, ink) in shade.iter_mut().enumerate() {
            let (x, y) = (i % w, i / w);
            let (xx, yy) = (x as f64 - q[3], y as f64 - q[4]);
            let (u, v) = (xx * px + yy * py, yy * px - xx * py);
            let Some(&(sum, count)) = sums.get(key(u, v)) else {
                continue;
            };
            if count == 0 {
                continue;
            }
            let (u, v) = ((u - round(u)).abs(), (v - round(v)).abs());
            let t = sum / count as f64;
            let coverage = unit((t + gain * 4. * t * (1. - t)) * q[8]);
            let mut dist = match p[10] as usize {
                1 => u * 2.,
                2 => u.max(v) * 2.,
                3 => u + v,
                4 => std::f64::consts::PI * (u * u * 0.5 + v * v * 2.),
                5 => 1. - (1. - u.min(v) * 2.).powi(2),
                _ => std::f64::consts::PI * (u * u + v * v),
            };
            dist += (rand(x, y, (p[1] + q[0]) as u32) - 0.5) * p[5];
            let a = if coverage == 0. || coverage == 1. {
                coverage
            } else {
                unit(0.5 + (coverage - dist) * pitch * 0.65)
            };
            for c in 0..3 {
                ink[c] = (ink[c] as f64 * (1. - a * (1. - q[5 + c] / 255.))) as f32;
            }
        }
    }
    for (o, ink) in d.chunks_exact_mut(4).zip(shade) {
        let a = o[3] as f64 / 255.;
        for c in 0..3 {
            let src = o[c] as f64;
            let base = if p[2] != 0. {
                p[6 + c] * (1. - a) + src * a
            } else {
                src
            };
            o[c] = if a != 0. || p[2] != 0. {
                byte(mix(base, ink[c] as f64, p[4]))
            } else {
                0
            };
        }
        if p[2] != 0. {
            o[3] = 255;
        }
    }
}

pub(super) fn luma_cells(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let n = p[0] as usize;
    let levels: Vec<_> = p[19..]
        .chunks_exact(3)
        .map(|c| super::luma([c[0], c[1], c[2]]))
        .collect();
    for y in (0..h).step_by(n) {
        for x in (0..w).step_by(n) {
            let i = 4 * (y * w + x);
            let t = super::luma(super::color(&d[i..])) / 255.;
            let offset = p[3 + x / n % 4 + 4 * (y / n % 4)];
            let grey = 255. * ((if p[2] != 0. { 1. - t } else { t }).powf(p[1]) + offset);
            let mut best = f64::INFINITY;
            let mut k = 19;
            for (idx, v) in levels.iter().enumerate() {
                let err = (grey - v).powi(2);
                if err < best {
                    best = err;
                    k = 19 + idx * 3;
                }
            }
            for j in y..(y + n).min(h) {
                for i in x..(x + n).min(w) {
                    for c in 0..3 {
                        d[4 * (j * w + i) + c] = byte(p[k + c]);
                    }
                }
            }
        }
    }
}
