// Sample an immutable stock once per layer. Retain only the two active
// mip levels and a bounded row of unrounded texels for the compositor.
use super::{mask::norm, mix, stock};
use std::borrow::Cow;
struct Level<'a> {
    w: usize,
    h: usize,
    bytes: Cow<'a, [u8]>,
}
impl Level<'_> {
    fn texel(&self, x: f64, y: f64, tile: bool) -> [f64; 4] {
        let pair = |v: f64, n: usize| {
            let a = v.floor() as isize;
            let ix = |i: isize| {
                if tile {
                    i.rem_euclid(n as isize) as usize
                } else {
                    i.clamp(0, n as isize - 1) as usize
                }
            };
            (ix(a), ix(a + 1), v - v.floor())
        };
        let (l, r, a) = pair(x, self.w);
        let (t, b, f) = pair(y, self.h);
        std::array::from_fn(|c| {
            let at = |x: usize, y: usize| self.bytes[4 * (y * self.w + x) + c] as f64;
            mix(mix(at(l, t), at(r, t), a), mix(at(l, b), at(r, b), a), f)
        })
    }
    fn next(&self) -> Level<'static> {
        let w = (self.w / 2).max(1);
        let h = (self.h / 2).max(1);
        let mut bytes = Vec::with_capacity(4 * w * h);
        for y in 0..h {
            for x in 0..w {
                let xy =
                    |i: usize, n: usize, k: usize| (i as f64 + 0.5) * n as f64 / k as f64 - 0.5;
                let t = self.texel(xy(x, self.w, w), xy(y, self.h, h), false);
                bytes.extend(t.map(|v| {
                    if v <= 127.5 {
                        v.round() as u8
                    } else {
                        255 - (255. - v).round() as u8
                    }
                }));
            }
        }
        Level {
            w,
            h,
            bytes: Cow::Owned(bytes),
        }
    }
}
fn key(t: &mut [f64], p: &[f64]) -> f64 {
    if p[0] == 0. {
        return 1.;
    }
    let y = |a: &[f64]| 0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2];
    let color = &p[1..4];
    let l = y(color);
    let u = 0.564 * (color[2] - l);
    let v = 0.713 * (color[0] - l);
    let value = y(t);
    let b = 0.564 * (t[2] - value);
    let r = 0.713 * (t[0] - value);
    let d = norm([b - u, r - v]) / 255.;
    let f = if p[5] != 0. {
        ((d - p[4]) / p[5]).clamp(0., 1.)
    } else {
        u8::from(d > p[4]) as f64
    };
    let den = u * u + v * v;
    if p[6] != 0. && den > 1e-12 {
        let spill = p[6] * (b * u + r * v).max(0.) / den;
        for c in 0..3 {
            t[c] = (t[c] - spill * (color[c] - l)).clamp(0., 255.)
        }
    }
    f * f * (3. - 2. * f)
}
pub fn mapped(data: &mut [u8], scan: &[u8], settings: &[f64], matte: bool) -> bool {
    if !matches!(settings.len(), 32 | 288) || !settings.iter().all(|v| v.is_finite()) {
        return false;
    }
    let (p, mix_args) = settings.split_at(17);
    let (w, h, sw, sh) = (p[0] as usize, p[1] as usize, p[2] as usize, p[3] as usize);
    if [w, h, sw, sh].iter().any(|v| !(1..=16384).contains(v))
        || w * h * 4 != data.len()
        || sw * sh * 4 != scan.len()
    {
        return false;
    }
    let (dx, dy, tile, lod, c, s) = (p[4], p[5], p[6] != 0., p[7], p[8], p[9]);
    let mut lo = Level {
        w: sw,
        h: sh,
        bytes: Cow::Borrowed(scan),
    };
    let mut hi = None;
    let mut frac = 0.;
    for i in 0..(lod.ceil() as usize).min(14) {
        if lo.w == 1 && lo.h == 1 {
            break;
        }
        let next = lo.next();
        frac = (lod - i as f64).min(1.);
        if frac == 1. {
            lo = next;
            frac = 0.;
        } else {
            hi = Some(next);
            break;
        }
    }
    let (cx, cy) = (w as f64 / 2., h as f64 / 2.);
    let stride = if matte { 5 } else { 4 };
    let mut row = vec![0.; stride * w];
    for (j, line) in data.chunks_exact_mut(w * 4).enumerate() {
        for (i, t) in row.chunks_exact_mut(stride).enumerate() {
            let (a, b) = (i as f64 - cx, j as f64 - cy);
            let x = a * c + b * s + cx + 0.5 * (c + s);
            let y = b * c - a * s + cy + 0.5 * (c - s);
            let coord = |x: f64, mid: f64, step: f64, n: usize| {
                if tile {
                    let u = x * step / n as f64;
                    u - u.floor()
                } else {
                    (x - mid) * step / n as f64 + 0.5
                }
            };
            let u = coord(x, cx, dx, sw);
            let v = coord(y, cy, dy, sh);
            if !(0.0..1.).contains(&u) || !(0.0..1.).contains(&v) {
                t.fill(0.);
                continue;
            }
            let read = |l: &Level| l.texel(u * l.w as f64 - 0.5, v * l.h as f64 - 0.5, tile);
            let q = read(&lo);
            if let Some(top) = hi.as_ref() {
                let r = read(top);
                for k in 0..4 {
                    t[k] = (1. - frac) * q[k] + frac * r[k]
                }
            } else {
                t[..4].copy_from_slice(&q)
            }
            if matte {
                t[4] = key(t, &p[10..])
            }
        }
        if !stock(line, &row, mix_args, matte) {
            return false;
        }
    }
    true
}
