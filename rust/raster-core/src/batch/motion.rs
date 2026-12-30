//! Opaque, non-legacy Motion Blur. Do not cancel the alpha factors or
//! regroup the four neighbours: both can change a half-code decision.
use super::{blend, byte, mix};
pub(super) fn apply(data: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let taps: [_; 17] = std::array::from_fn(|i| {
        let j = i as f64;
        let n = j / 16. - if p[3] != 0. { 0.5 } else { 0. };
        let weight = if p[4] != 0. {
            1.
        } else if p[3] != 0. {
            (9. - (j - 8.).abs()) * 17. / 81.
        } else {
            2. * (17. - j) / 18.
        };
        (p[0] * n * p[2], p[1] * n * p[2], weight)
    });
    let src = data.to_vec();
    let axis = |x: usize, delta: f64, n: usize| {
        let q = (x as f64 - delta).clamp(0., (n - 1) as f64);
        (q as usize, q.fract())
    };
    let cols: Vec<_> = (0..w)
        .map(|x| taps.map(|(dx, _, _)| axis(x, dx, w)))
        .collect();
    for y in 0..h {
        let rows = taps.map(|(_, dy, _)| axis(y, dy, h));
        for (x, col) in cols.iter().enumerate() {
            let i = (y * w + x) * 4;
            let mut rgb = [0.; 3];
            let mut aa = 0.;
            let mut add = |q: usize, weight: f64| {
                let a = weight * 255. / 255.;
                aa += a;
                for c in 0..3 {
                    rgb[c] += a * src[q + c] as f64;
                }
            };
            for j in 0..17 {
                let (cx, u) = col[j];
                let (cy, v) = rows[j];
                let q = (cy * w + cx) * 4;
                let weight = taps[j].2;
                add(q, (1. - u) * (1. - v) * weight);
                if u != 0. {
                    add(q + 4, u * (1. - v) * weight);
                }
                if v != 0. {
                    add(q + 4 * w, (1. - u) * v * weight);
                    if u != 0. {
                        add(q + 4 * w + 4, u * v * weight);
                    }
                }
            }
            let mut f = p[5];
            if p[7] != 0. {
                let dx = x as f64 - p[8];
                let dy = y as f64 - p[9];
                let r = ((dx * p[10] + dy * p[11]) / p[12]).hypot(dy * p[10] - dx * p[11]) / p[13];
                let m = (1. - r).clamp(0., 1.).powf(p[14]);
                f *= if p[15] != 0. { 1. - m } else { m };
            }
            for c in 0..3 {
                let base = src[i + c] as f64;
                let tap = byte(rgb[c] / aa) as f64;
                let top = mix(tap, blend(base, tap, p[6] as u32), 1.);
                data[i + c] = byte(mix(255. * base, 255. * top, f) / 255.);
            }
        }
    }
}

// Tap offsets, colour ramps and falloff stay in the canonical descriptor.
// Keep the exact order of the saturating Screen accumulation.
pub(super) fn star(data: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let threshold = p[0];
    let knee = p[1];
    let divisor = (255. - threshold + knee).max(1.);
    let gates: Vec<_> = data
        .chunks_exact(4)
        .map(|px| {
            let f = ((super::luma(super::color(px)) - threshold + knee) / divisor).clamp(0., 1.);
            f * (1. + p[2] * f)
        })
        .collect();
    if !gates.iter().any(|v| *v != 0.) {
        return;
    }
    let taps = &p[3..];
    let n = taps.len() / 6;
    let mut columns = Vec::with_capacity(w * n);
    for x in 0..w {
        for tap in taps.chunks_exact(6) {
            columns.push(((x as f64 - tap[0]).round() as usize).min(w - 1));
        }
    }
    let mut rows = vec![0; n];
    let source = data.to_vec();
    for y in 0..h {
        for (row, tap) in rows.iter_mut().zip(taps.chunks_exact(6)) {
            *row = ((y as f64 - tap[1]).round() as usize).min(h - 1) * w;
        }
        for x in 0..w {
            let i = (y * w + x) * 4;
            let mut rgb = super::color(&source[i..]);
            if rgb == [255.; 3] {
                continue;
            }
            for (j, tap) in taps.chunks_exact(6).enumerate() {
                let loc = rows[j] + columns[x * n + j];
                if gates[loc] == 0. {
                    continue;
                }
                let f = gates[loc] * tap[2];
                for k in 0..3 {
                    let scaled = source[4 * loc + k] as f64 * tap[3 + k] / 255.;
                    let remaining = 1. - rgb[k] / 255.;
                    rgb[k] += if f > 1. {
                        remaining * (scaled * f).min(255.)
                    } else {
                        remaining * scaled * f
                    };
                }
                if f > 1. && rgb == [255.; 3] {
                    break;
                }
            }
            for k in 0..3 {
                data[i + k] = byte(rgb[k]);
            }
        }
    }
}
