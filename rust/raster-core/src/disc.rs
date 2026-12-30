//! Stock blur. The host supplies canonical f32 disk/f64 spiral coordinates
//! and the CAP183 decode LUT. Accumulate premultiplied taps in f64.
pub fn render(dst: &mut [u8], field: &[u8], p: &[f64], mut progress: impl FnMut(usize)) -> bool {
    if p.len() < 6 || !p.iter().all(|x| x.is_finite()) {
        return false;
    }
    let (w, h) = (p[0] as usize, p[1] as usize);
    let lens = field.is_empty();
    if w == 0
        || h == 0
        || w > 16384
        || h > 16384
        || (!lens && w * h != field.len())
        || dst.len() != w * h * 4
    {
        return false;
    }
    let channel = !lens && p[5] != 0.;
    let base = if lens { 11 } else { 6 };
    let n = base + 4081;
    let start = if channel { n + 4081 } else { n };
    if (lens && (p.len() < start || (p.len() - start) % 3 != 0 || p[2] <= 0. || p[5] <= 0.))
        || (!lens && p.len() != start + 600 && p.len() != start + 800)
    {
        return false;
    }
    if p[2] == 0. {
        return true;
    }
    let taps = &p[start..];
    let light = &p[base..n];
    let src = dst.to_vec();
    for y in 0..h {
        if y % 16 == 0 {
            progress(y)
        }
        for x in 0..w {
            let i = y * w + x;
            let r = if lens {
                let (dx, dy) = (x as f64 + 0.5 - p[6], y as f64 + 0.5 - p[7]);
                let (u, v) = (
                    (dx * p[3] - dy * p[4]) * p[5],
                    (dx * p[4] + dy * p[3]) / p[5],
                );
                let dist = match p[10] as u32 {
                    1 => v.abs(),
                    2 => u.abs().max(v.abs()),
                    _ => (u * u + v * v).sqrt(),
                };
                let a = (dist / p[2]).clamp(0., 1.);
                let m = a * a * (3. - 2. * a);
                (if p[9] == 0. { m } else { 1. - m }).powf(p[8])
            } else {
                p[2] * (1. + (field[i] as f64 / 255. - 1.) * p[3])
            };
            if r == 0. || src[4 * i + 3] == 0 {
                continue;
            }
            let disc = if lens || taps.len() == 600 {
                taps
            } else if r < 1.5 {
                &taps[..96]
            } else if r < 5. {
                &taps[96..288]
            } else {
                &taps[288..]
            };
            let mut sums = [0.; 3];
            let mut weights = [0.; 3];
            for pair in disc.chunks_exact(if lens { 3 } else { 2 }) {
                let u = (x as f64 + pair[0] * r).clamp(0., (w - 1) as f64);
                let v = (y as f64 + pair[1] * r).clamp(0., (h - 1) as f64);
                let (a, b) = (u as usize, v as usize);
                let j = (b * w + a) * 4;
                let dx = if a + 1 < w { 4 } else { 0 };
                let dy = if b + 1 < h { 4 * w } else { 0 };
                let (fx, fy) = (u - a as f64, v - b as f64);
                let wa = (1. - fx) * (1. - fy) * src[j + 3] as f64;
                let wb = fx * (1. - fy) * src[j + dx + 3] as f64;
                let wc = (1. - fx) * fy * src[j + dy + 3] as f64;
                let wd = fx * fy * src[j + dx + dy + 3] as f64;
                let alpha = wa + wb + wc + wd;
                if alpha == 0. {
                    continue;
                }
                let k = 16. / alpha;
                let ix = [0, 1, 2].map(|c| {
                    let j = j + c;
                    ((wa * src[j] as f64
                        + wb * src[j + dx] as f64
                        + wc * src[j + dy] as f64
                        + wd * src[j + dx + dy] as f64)
                        * k)
                        .round() as usize
                });
                let rgb = ix.map(|index| light[index]);
                let weight = if lens {
                    rgb.map(|l| {
                        let l3 = l * l * l;
                        pair[2] * alpha * (1. + 30. * l3 * l3 * l3)
                    })
                } else if channel {
                    ix.map(|v| alpha * p[n + v])
                } else {
                    [alpha * (1. + p[4] * (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2])); 3]
                };
                for c in 0..3 {
                    weights[c] += weight[c];
                    sums[c] += rgb[c] * weight[c];
                }
            }
            if weights[0] != 0. {
                for c in 0..3 {
                    let l = sums[c] / weights[c];
                    let encoded = if l <= 0.0031308 {
                        12.92 * l
                    } else {
                        1.055 * l.powf(1. / 2.4) - 0.055
                    };
                    dst[4 * i + c] = (255. * encoded).round_ties_even() as u8;
                }
            }
        }
    }
    true
}
