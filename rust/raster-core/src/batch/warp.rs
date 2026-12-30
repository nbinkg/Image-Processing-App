use super::{byte, color, luma, mix, rand};
use std::f64::consts::{PI, TAU};

// Nearest-pixel operators. A negative coordinate clamps at the left/top
// boundary so the saturating integer cast matches round + clamp.
pub(super) fn apply(d: &mut [u8], w: usize, h: usize, id: u32, p: &[f64]) -> bool {
    let ok = match id {
        49 | 63 => p.len() == 14 && p[4] > 0.,
        31 => p.len() == 4 + h,
        45 => p.len() == 8,
        46 => p.len() == 7 + w + h,
        47 => p.len() == 3 && p[0] >= 1.,
        48 => p.len() == 5,
        51 | 54 => p.len() == 4,
        53 => p.len() == 7,
        56 | 62 => p.len() == 14,
        57 => p.len() == 17,
        59 => p.len() == 28,
        64 | 67 | 69 => p.len() >= 12 && p.len() % 3 == 0,
        70 => p.len() == 5 && p[4] >= 1. && p[4] <= 128.,
        _ => false,
    };
    if !ok {
        return false;
    }
    let src = d.to_vec();
    let at = |x: f64, y: f64| {
        4 * ((y.round() as usize).min(h - 1) * w + (x.round() as usize).min(w - 1))
    };
    let get = |x: f64, y: f64| color(&src[at(x, y)..]);
    let unit = w.min(h) as f64;
    let (width, height) = (w as f64, h as f64);
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = ((i % w) as f64, (i / w) as f64);
        let (a, b) = (x - p[0], y - p[1]);
        let (u, v) = match id {
            49 | 63 => {
                let (cs, sn, z, mirror) = (p[2], p[3], p[4], p[5]);
                let mut u = (a * cs + b * sn) * mirror / z + p[6];
                let mut v = (b * cs - a * sn) / z + p[7];
                if id == 63 {
                    u += p[8];
                    v += p[9];
                    u += b * p[10];
                    v += a * p[11];
                    u += p[12];
                    v += p[13];
                    (u, v)
                } else {
                    u += 0.5 * (cs + sn) * mirror / z;
                    v += 0.5 * (cs - sn) / z;
                    if (p[11] > 0. || p[12] != 0.)
                        && (u < 0. || v < 0. || u >= width || v >= height)
                    {
                        px[3] = byte(p[11] * 255.);
                        for k in 0..3 {
                            px[k] = if p[11] > 0. { byte(p[8 + k]) } else { 0 }
                        }
                        continue;
                    }
                    (u - 0.5, v - 0.5)
                }
            }
            31 => {
                let (a, b) = (x - width / 2., y - height / 2.);
                let k = p[0] * ((a / width).powi(2) + (b / height).powi(2));
                let (u, v) = (x + a * k, y + b * k);
                if u < 0. || u >= width || v < 0. || v >= height {
                    px[..3].fill(0);
                    continue;
                }
                let phase = match p[3] as i32 {
                    1 => i / w % 2,
                    2 => (i / w) >> 2,
                    _ => 0,
                };
                let sample = get(u, v);
                for j in 0..3 {
                    let mask = if (i % w + phase) % 3 == j {
                        1.15
                    } else {
                        1. - p[1]
                    };
                    px[j] = byte(sample[j] * (p[4 + i / w] * p[2] * mask))
                }
                continue;
            }
            45 => {
                let z = x * p[0] + y * p[1];
                let phase = z / p[2] + p[3] / 360.;
                let s = (phase * 2. * PI).sin();
                let q = match p[7] as i32 {
                    1 => s.asin() * 2. / PI,
                    2 => (phase - phase.floor()) * 2. - 1.,
                    _ => s,
                };
                let u = x + p[0] * p[4] * q;
                let v = y + p[1] * p[4] * q;
                let reflection = (1. + (z * 6.283 / p[2] + p[3] * (PI / 180.)).cos()) * p[6] * 60.;
                for j in 0..3 {
                    px[j] = byte(get(u + (1. - j as f64) * q * p[5], v)[j] + reflection)
                }
                continue;
            }
            46 => {
                let pin = (x.min(y).min(width - 1. - x).min(height - 1. - y)
                    / (unit * 0.08).max(1.))
                .clamp(0., 1.);
                let q = pin * (1. - a.hypot(b) / unit / p[2]).clamp(0., 1.) * p[3];
                let (fx, fy) = (x / width * p[4], y / height * p[4]);
                let noise = |seed| {
                    let (i, j) = (fx as usize, fy as usize);
                    let row = |y| mix(rand(i, y, seed), rand(i + 1, y, seed), fx.fract());
                    2. * mix(row(j), row(j + 1), fy.fract()) - 1.
                };
                let seed = p[6] as u32;
                (
                    x + mix(p[7 + w + i / w], noise(seed), p[5]) * q,
                    y + mix(p[7 + i % w], noise(seed.wrapping_add(1)), p[5]) * q,
                )
            }
            47 => {
                let shift =
                    |seed| (rand((x / p[0]) as usize, (y / p[0]) as usize, seed) - 0.5) * 2. * p[1];
                (
                    x + shift(p[2] as u32),
                    y + shift((p[2] as u32).wrapping_add(1)),
                )
            }
            48 | 51 => {
                let len = if a == 0. && b == 0. { 1. } else { a.hypot(b) };
                let q = if id == 48 {
                    (len / unit * p[2] * 6.283 + p[3]).sin() * p[4] / len
                } else {
                    p[2] * (1. - len / unit / p[3]).clamp(0., 1.).powi(2)
                };
                (x + q * a, y + q * b)
            }
            53 => {
                let r = a.hypot(b) / unit / p[2];
                let q =
                    (p[3] + p[4] * (TAU * p[5] * r + p[6]).sin()) * (1. - r).clamp(0., 1.).powi(2);
                let (s, c) = q.sin_cos();
                (p[0] + a * c - b * s, p[1] + b * c + a * s)
            }
            54 => (
                width * (((b.atan2(a) - p[2] + PI * 4.) / TAU) % 1.),
                height * a.hypot(b) / (unit * p[3]),
            ),
            56 | 62 => {
                let mut diff = if p[7] != 0. {
                    0.
                } else {
                    luma(get(a, b)) - luma(get(x + p[0], y + p[1]))
                };
                if id == 56 {
                    if p[8] != 0. {
                        diff = -diff
                    }
                    let q = if p[7] != 0. {
                        1.
                    } else {
                        luma(color(px)) / 255.
                    };
                    diff *= match p[9] as i32 {
                        1 => q,
                        2 => 1. - q,
                        _ => 1.,
                    };
                    diff *= match p[10] as i32 {
                        1 => (q * PI).sin(),
                        2 => q * q,
                        3 => (q * 6.283).cos(),
                        4 if q >= 0.5 => -1.,
                        _ => 1.,
                    };
                } else {
                    diff *= if diff > 0. { p[11] } else { p[12] }
                }
                for j in 0..3 {
                    let value = px[j] as f64;
                    let v = if id == 56 {
                        value
                    } else {
                        mix(128., value, p[13])
                    };
                    px[j] = byte(
                        mix(128., v, p[2])
                            + p[3] * diff * if diff < 0. { 1. - p[4 + j] / 255. } else { 1. },
                    )
                }
                continue;
            }
            57 => {
                let (u, v) = (x / width * p[0], y / height * p[1]);
                let (fx, fy) = (
                    0.5 + (u.fract() - 0.5) / p[2],
                    0.5 + (v.fract() - 0.5) / p[3],
                );
                let edge = (fx.min(1. - fx) * width / p[0]).min(fy.min(1. - fy) * height / p[1]);
                let pick = |j| rand(u as usize, v as usize, (p[4] as u32).wrapping_add(j));
                if pick(0) < p[5]
                    || edge < p[6] * rand((x / p[7]) as usize, (y / p[7]) as usize, p[4] as u32)
                {
                    for j in 0..3 {
                        px[j] = byte(p[14 + j] * (1. - p[8] * (-edge.abs() / 6.).exp()))
                    }
                } else if edge < p[12] {
                    px.fill(255)
                } else {
                    let sample = get(
                        x + p[9] + (pick(1) - 0.5) * p[11] * 2.,
                        y + p[10] + (pick(2) - 0.5) * p[11] * 2.,
                    );
                    for j in 0..3 {
                        px[j] = byte(sample[j] + p[13] * 140. * (pick(5 + j as u32) - 0.5))
                    }
                }
                continue;
            }
            59 => {
                let mut best = luma(color(px)) / 255. * 255.;
                let mut ink = color(px);
                for j in 0..10 {
                    let z = p[0]
                        * (1.
                            - p[1]
                                * rand((x / p[2]) as usize + j, (y / p[2]) as usize, p[3] as u32));
                    let c = get(x + p[8 + 2 * j] * z, y + p[9 + 2 * j] * z);
                    let score = luma(c) + p[4] * z * 12.;
                    if score < best {
                        best = score;
                        ink = c
                    }
                }
                let grain = (rand((x / p[6]) as usize, (y / p[6]) as usize, p[3] as u32) - 0.5)
                    * 100.
                    * p[7];
                for k in 0..3 {
                    px[k] = byte(mix(px[k] as f64, ink[k], p[5]) + grain)
                }
                continue;
            }
            64 | 67 | 69 | 70 => {
                let len = if id == 67 { a.hypot(b) / unit } else { 0. };
                let strength = if id == 67 {
                    p[3] * ((len - p[2]) * p[4]).clamp(0., 1.)
                } else {
                    1.
                };
                let steps = if id == 70 {
                    p[4] as usize
                } else {
                    (p.len() - 9) / 3
                };
                let mut total = 0.;
                let mut sum = [0.; 3];
                for j in 0..steps {
                    let (c, k) = if id == 70 {
                        let k = if p[3] != 0. {
                            1.
                        } else {
                            (2 * (steps - j)) as f64 / (steps + 1) as f64
                        };
                        (
                            get(
                                x - a * j as f64 * p[2] / p[4],
                                y - b * j as f64 * p[2] / p[4],
                            ),
                            k,
                        )
                    } else {
                        let t = &p[9 + 3 * j..];
                        let c = if id == 69 {
                            get(p[0] + a * t[0] - b * t[1], p[1] + a * t[1] + b * t[0])
                        } else {
                            get(x - t[0] * strength, y - t[1] * strength)
                        };
                        (c, t[2])
                    };
                    if id == 64 {
                        let f = ((luma(c) - p[5] + p[6]) / (255. - p[5] + p[6]).max(1.))
                            .clamp(0., 1.)
                            * k;
                        for n in 0..3 {
                            let b = px[n] as f64 * if j == 0 { p[7] } else { 1. };
                            px[n] = byte(match p[8] as i32 {
                                1 => mix(b, c[n], f),
                                2 => b.max(c[n] * f),
                                _ => b + (1. - b / 255.) * c[n] * f,
                            });
                        }
                    } else {
                        total += k;
                        for n in 0..3 {
                            sum[n] += c[n] * k
                        }
                    }
                }
                if id != 64 {
                    for n in 0..3 {
                        px[n] = byte(sum[n] / total)
                    }
                    px[3] = byte(255. * total / steps as f64);
                }
                continue;
            }
            _ => unreachable!(),
        };
        let j = at(u, v);
        px.copy_from_slice(&src[j..j + 4]);
    }
    true
}

// The camera uses paired fragment derivatives for edge coverage.
// Source opacity is checked by the host before admission.
pub(super) fn camera(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    let (width, height) = (w as f64, h as f64);
    let origin = 1. - p[8] * p[3] - p[9] * p[2] / p[1];
    let ray = |x: usize, y: usize| {
        let (a, b) = (x as f64 + 0.5 - width / 2., y as f64 + 0.5 - height / 2.);
        let z = origin / (1. + p[4] * (a * p[3] - b * p[2] / p[1]));
        let b = b * p[4] * z - p[9];
        let a = (a * p[4] * z + p[8]) / p[1] - b * p[2] * p[3];
        let b = b / p[0];
        let u = p[7] * (a * p[5] - b * p[6]);
        let v = p[7] * (a * p[6] + b * p[5]);
        let q = 1. + p[10] * u / width + p[11] * v / height;
        let (u, v) = ((u + p[12] * v) / q, v / q);
        let edge = if z <= 0. || !z.is_finite() || p[0] < 1e-8 || p[1] < 1e-8 || q <= 0. {
            f64::NEG_INFINITY
        } else {
            (width / 2. - u.abs()).min(height / 2. - v.abs())
        };
        (edge, u + (width - 1.) / 2., v + (height - 1.) / 2., z - 1.)
    };
    let smooth = |x: f64| {
        let x = x.clamp(0., 1.);
        x * x * (3. - 2. * x)
    };
    for (i, o) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = (i % w, i / w);
        let (edge, u, v, z) = ray(x, y);
        let coverage = if !edge.is_finite() {
            0.
        } else if edge < 0. {
            let span = (ray(x ^ 1, y).0 - edge).abs() + (ray(x, y ^ 1).0 - edge).abs();
            if span.is_finite() && span > 0. {
                smooth(1. + edge / span)
            } else {
                0.
            }
        } else {
            1.
        };
        let mut a = mix(p[13], 1., coverage);
        let weight = coverage * (2. - a);
        if p[17] != 0. && edge.is_finite() {
            let distance = (z - p[18]).abs();
            let s = if p[19] > 0. {
                smooth(distance / p[19])
            } else {
                f64::from(distance > 0.)
            };
            a *= if p[20] != 0. { 1. - s } else { s };
        }
        o[3] = byte(255. * a);
        for c in 0..3 {
            o[c] = if o[3] == 0 {
                0
            } else if coverage == 0. {
                byte(p[14 + c])
            } else {
                let value = bilinear(&src, w, h, u, v, c, 0.);
                byte(if coverage == 1. {
                    value
                } else {
                    mix(p[14 + c], value, weight)
                })
            };
        }
    }
}
pub(super) fn bilinear(
    d: &[u8],
    w: usize,
    h: usize,
    x: f64,
    y: f64,
    k: usize,
    fallback: f64,
) -> f64 {
    let x = x.clamp(0., (w - 1) as f64);
    let y = y.clamp(0., (h - 1) as f64);
    let i = 4 * (y as usize * w + x as usize);
    let dx = if x as usize + 1 < w { 4 } else { 0 };
    let dy = if y as usize + 1 < h { 4 * w } else { 0 };
    let get = |i: usize| mix(fallback, d[i + k] as f64, d[i + 3] as f64 / 255.);
    let row = |i| mix(get(i), get(i + dx), x.fract());
    mix(row(i), row(i + dy), y.fract())
}
