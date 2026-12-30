// Browser fonts, path antialiasing and sprite decoding stay on the original
// canvas. Return a bounded drawing plan in the exact traversal order.
use super::{color, luma, mix, rand};
pub(super) fn hue([r, g, b]: [f64; 3]) -> f64 {
    let v = r.max(g).max(b);
    let delta = v - r.min(g).min(b);
    if delta == 0. {
        return 0.;
    }
    let h = if v == r {
        (g - b) / delta
    } else if v == g {
        (b - r) / delta + 2.
    } else {
        (r - g) / delta + 4.
    };
    ((h + 6.) % 6.) / 6.
}
fn keyed(c: [f64; 3], p: &[f64]) -> bool {
    let [r, g, b] = c;
    let k = [p[13], p[14], p[15]];
    let diff = if p[16] != 0. {
        let h = (hue(c) - hue(k)).abs();
        let light = (r.max(g).max(b) + r.min(g).min(b)
            - k[0].max(k[1]).max(k[2])
            - k[0].min(k[1]).min(k[2]))
            / 510.;
        (2. * h.min(1. - h)).hypot(light) / std::f64::consts::SQRT_2
    } else {
        (r - k[0]).hypot(g - k[1]).hypot(b - k[2]) / 442.
    };
    diff <= p[17]
}
pub fn layout(d: &[u8], p: &[f64]) -> Vec<f64> {
    if p.len() < 5 || p.iter().any(|x| !x.is_finite()) {
        return vec![];
    }
    let (id, w, h, y_step, x_step) = (
        p[0] as usize,
        p[1] as usize,
        p[2] as usize,
        p[3] as usize,
        p[4] as usize,
    );
    if w == 0
        || h == 0
        || x_step == 0
        || y_step == 0
        || w.checked_mul(h).and_then(|x| x.checked_mul(4)) != Some(d.len())
    {
        return vec![];
    }
    let nx = w.div_ceil(x_step);
    let ny = h.div_ceil(y_step);
    if nx * ny > 1048576 {
        return vec![];
    }
    if id == 74 && p.len() == 10 {
        return blobs(d, w, nx, ny, x_step, y_step, p);
    }
    if !(id == 29 && p.len() == 9 || id == 43 && p.len() == 18) {
        return vec![];
    }
    let mut result = Vec::with_capacity(nx * ny * if id == 29 { 1 } else { 4 });
    for y in (0..h).step_by(y_step) {
        for x in (0..w).step_by(x_step) {
            let i = 4 * (y * w + x);
            let rgb = color(&d[i..]);
            let t = luma(rgb) / 255.;
            if id == 29 {
                let v = (mix(0.5, if p[5] != 0. { 1. - t } else { t }, p[6]) + 0.5 - p[7])
                    .clamp(0., 1.)
                    * p[8];
                result.push(v.floor() + f64::from(v.fract() >= 0.5));
                continue;
            }
            if d[i + 3] == 0
                || if p[12] != 0. {
                    !keyed(rgb, p)
                } else {
                    t > p[11]
                }
            {
                result.extend([0.; 4]);
                continue;
            }
            let seed = p[5] as u32;
            let u = x as f64 + p[3] * (0.5 + (rand(x, y, seed) - 0.5) * p[6]);
            let v = y as f64 + p[3] * (0.5 + (rand(y, x, seed.wrapping_add(1)) - 0.5) * p[6]);
            let scale = if p[9] >= 0. {
                mix(p[9], p[10], t)
            } else if p[9] == -1. {
                1.
            } else {
                (1. - t).sqrt()
            };
            let r = p[3] * p[7] * 0.6 * (1. - p[8] * rand(x, y, seed.wrapping_add(2))) * scale;
            result.extend([u, v, r, (rand(x, y, seed.wrapping_add(9)) * 4.).floor()]);
        }
    }
    result
}
fn blobs(d: &[u8], w: usize, nx: usize, ny: usize, sx: usize, sy: usize, p: &[f64]) -> Vec<f64> {
    let mut bits = vec![false; nx * ny];
    for (j, bit) in bits.iter_mut().enumerate() {
        let i = 4 * ((j % nx) * sx + (j / nx) * w * sy);
        let [r, g, b] = color(&d[i..]);
        *bit = d[i + 3] > 0 && (r - p[5]).hypot(g - p[6]).hypot(b - p[7]) <= 442. * p[8];
    }
    let mut result = vec![1.];
    let mut list = Vec::new();
    for j in 0..bits.len() {
        if !bits[j] {
            continue;
        }
        bits[j] = false;
        list.clear();
        list.push(j);
        let (mut l, mut t, mut r, mut b) = (nx, ny, 0, 0);
        let mut cur = 0;
        while cur < list.len() {
            let q = list[cur];
            cur += 1;
            let (x, y) = (q % nx, q / nx);
            l = l.min(x);
            t = t.min(y);
            r = r.max(x);
            b = b.max(y);
            let mut visit = |k: usize| {
                if bits[k] {
                    bits[k] = false;
                    list.push(k)
                }
            };
            if x > 0 {
                visit(q - 1)
            }
            if x + 1 < nx {
                visit(q + 1)
            }
            if y > 0 {
                visit(q - nx)
            }
            if y + 1 < ny {
                visit(q + nx)
            }
        }
        if list.len() as f64 >= p[9] {
            result.extend([l as f64, t as f64, r as f64, b as f64]);
        }
    }
    result
}
