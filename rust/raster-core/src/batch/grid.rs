use super::{byte, color, luma, rand};
#[derive(Clone, Copy)]
struct Cell {
    idx: usize,
    local: f64,
    size: f64,
}
#[derive(Clone, Copy, Default)]
struct Tile {
    sum: f64,
    count: usize,
    rect: Option<[usize; 4]>,
}
pub(super) fn apply(d: &mut [u8], w: usize, h: usize, p: &[f64]) -> bool {
    let (dx, dy) = (p[1], p[2]);
    if dx < 1. || dy < 1. || p[8] > 12. || p[9..12].iter().any(|x| *x <= 0.) {
        return false;
    }
    let nx = (w as f64 / dx).ceil() as usize;
    let stride = nx + 2;
    let edge = |i: usize, axis: usize| {
        let step = if axis == 0 { dx } else { dy };
        i as f64 * step
            + if i == 0 {
                0.
            } else {
                (rand(i, axis, p[5] as u32) - 0.5) * step * p[3]
            }
    };
    let axis = |count: usize, axis: usize, step: f64| {
        (0..count)
            .map(|x| {
                let x = x as f64;
                let mut idx = (x / step).floor() as usize;
                if x < edge(idx, axis) {
                    idx = idx.saturating_sub(1)
                } else if x >= edge(idx + 1, axis) {
                    idx += 1
                }
                let start = edge(idx, axis);
                let size = edge(idx + 1, axis) - start;
                Cell {
                    idx,
                    local: x + 0.5 - start - size / 2.,
                    size,
                }
            })
            .collect::<Vec<_>>()
    };
    let cols = axis(w, 0, dx);
    let rows = axis(h, 1, dy);
    let mut tiles = Vec::new();
    if p[6] != 0. && p[8] > 0. {
        let count = stride * ((h as f64 / dy).ceil() as usize + 2);
        if count > 262144 {
            return false;
        }
        tiles.resize(count, Tile::default());
        let mut order = Vec::new();
        for (i, px) in d.chunks_exact(4).enumerate() {
            let key = rows[i / w].idx * stride + cols[i % w].idx;
            let Some(t) = tiles.get_mut(key) else {
                return false;
            };
            if t.count == 0 {
                order.push(key)
            }
            t.sum += (luma(color(px)) / 255. - 1.) * px[3] as f64 / 255. + 1.;
            t.count += 1;
        }
        let limit = 1usize << (p[8] as usize);
        for key in order {
            let free = |i| {
                tiles.get(i).is_some_and(|t: &Tile| {
                    t.count > 0
                        && t.rect.is_none()
                        && (t.sum / (t.count as f64) < p[6]) != (p[7] != 0.)
                })
            };
            if !free(key) {
                continue;
            }
            let (a, b) = (key % stride, key / stride);
            let (mut width, mut height) = (1, 1);
            while width < limit && a + width < stride && free(key + width) {
                width += 1
            }
            while height < limit && (0..width).all(|x| free(key + height * stride + x)) {
                height += 1
            }
            for j in 0..height {
                for k in 0..width {
                    tiles[key + j * stride + k].rect = Some([a, b, width, height]);
                }
            }
        }
    }
    let src = d.to_vec();
    let coord = |t: f64, n: usize| {
        let r = n as i64 - 1;
        let t = (t + 0.5).floor() as i64;
        if p[14] != 0. {
            t.rem_euclid(n as i64) as usize
        } else {
            (r - (t.rem_euclid((2 * r).max(1)) - r).abs()) as usize
        }
    };
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let (col, row) = (cols[i % w], rows[i / w]);
        let (x, y) = ((i % w) as f64, (i / w) as f64);
        let (mut a, mut b, mut u, mut v, mut sx, mut sy) =
            (col.idx, row.idx, col.local, row.local, col.size, row.size);
        if let Some([aa, bb, r, s]) = tiles.get(b * stride + a).and_then(|t| t.rect) {
            a = aa;
            b = bb;
            let (l, t) = (edge(a, 0), edge(b, 1));
            sx = edge(a + r, 0).min(w as f64) - l;
            sy = edge(b + s, 1).min(h as f64) - t;
            u = x + 0.5 - l - sx / 2.;
            v = y + 0.5 - t - sy / 2.;
        }
        let (s, t) = if p.len() > 23 {
            let j = 23 + 2 * ((b * nx + a) % ((p.len() - 23) / 2));
            (p[j], p[j + 1])
        } else {
            (
                rand(a, b, p[4] as u32) * 2. - 1.,
                rand(a, b, (p[4] + 1.) as u32) * 2. - 1.,
            )
        };
        let tx = x - u + u / p[9] / p[10] + sx * p[12] * s;
        let ty = y - v + v / p[9] / p[11] + sy * p[13] * t;
        let j = 4 * (coord(y + (ty - y) + 1e-9, h) * w + coord(x + (tx - x) + 1e-9, w));
        let dist = (sx / 2. - u.abs())
            .min(sy / 2. - v.abs())
            .min(w as f64 - x - 0.5)
            .min(h as f64 - y - 0.5);
        let line = if p[15] < 0. {
            0.
        } else {
            (p[15] / 2. + 0.5 - dist).clamp(0., 1.)
        };
        let cross = u.abs().max(v.abs()) <= p[16] && u.abs().min(v.abs()) < 1.;
        for k in 0..3 {
            px[k] = byte(if cross {
                p[20 + k]
            } else {
                src[j + k] as f64 * (1. - line) + line * p[17 + k]
            });
        }
    }
    true
}

pub(super) fn tiles(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let src = d.to_vec();
    let axis = |x: f64, step: f64| {
        let mut i = ((x + 0.5) / step).floor();
        if x + 0.5 < i * step {
            i -= 1.
        } else if x + 0.5 >= (i + 1.) * step {
            i += 1.
        }
        let size = (i + 1.) * step - i * step;
        (x + 0.5 - i * step - size / 2., size)
    };
    let wrap = |i: i64, size: usize| {
        let period = if p[12] != 0. { size } else { size * 2 };
        let j = i.rem_euclid(period as i64) as usize;
        if j < size {
            j
        } else {
            period - 1 - j
        }
    };
    for (i, o) in d.chunks_exact_mut(4).enumerate() {
        let (x, y) = ((i % w) as f64, (i / w) as f64);
        let ((u, sx), (v, sy)) = (axis(x, p[1]), axis(y, p[2]));
        let (xx, yy) = ((x + 0.5 - u) / p[3], (y + 0.5 - v) / p[3]);
        let field = |seed| {
            let (x, y) = (xx.floor() as usize, yy.floor() as usize);
            let (a, b) = (xx.fract(), yy.fract());
            let row = |k| (1. - a) * rand(x, k, seed) + a * rand(x + 1, k, seed);
            1. + p[5] * (2. * ((1. - b) * row(y) + b * row(y + 1) - 0.5) - 1.)
        };
        let (a, b) = (field(p[4] as u32), field((p[4] + 1.) as u32));
        let (sn, cs) = (p[6] * a).sin_cos();
        let (du, dv) = (u - p[7] * sx * a, v + p[8] * sy * b);
        let xx = x + ((du * cs + dv * sn) / (p[9] * p[10].powf(a)) - u);
        let yy = y + ((dv * cs - du * sn) / (p[9] * p[11].powf(b)) - v);
        let (fx, fy) = (xx - xx.floor(), yy - yy.floor());
        let (ix, iy) = (xx.floor() as i64, yy.floor() as i64);
        let mut sample = [0.; 3];
        let mut mass = 0.;
        for (i, j, f) in [
            (ix, iy, (1. - fx) * (1. - fy)),
            (ix + 1, iy, fx * (1. - fy)),
            (ix, iy + 1, (1. - fx) * fy),
            (ix + 1, iy + 1, fx * fy),
        ] {
            let pos = 4 * (wrap(j, h) * w + wrap(i, w));
            let k = 255. * f;
            for c in 0..3 {
                sample[c] += src[pos + c] as f64 * k;
            }
            mass += k;
        }
        for c in 0..3 {
            o[c] = byte(sample[c] / mass);
        }
        let mut paint = |dist: f64, ink: usize| {
            let t = (0.5 - dist).clamp(0., 1.);
            let t = t * t * (3. - 2. * t);
            for c in 0..3 {
                o[c] = byte(o[c] as f64 * (1. - t) + p[ink + c] * t);
            }
        };
        let edge = (sx / 2. - u.abs())
            .min(sy / 2. - v.abs())
            .min(w as f64 - x - 0.5)
            .min(h as f64 - y - 0.5);
        if p[13] != 0. {
            paint(edge - p[13] / 2., 14)
        }
        if p[17] != 0. && p[18] != 0. {
            let (a, b) = if p[17] == 2. {
                (
                    (u + v).abs() * std::f64::consts::FRAC_1_SQRT_2,
                    (u - v).abs() * std::f64::consts::FRAC_1_SQRT_2,
                )
            } else {
                (u.abs(), v.abs())
            };
            let r = p[18];
            let dist = match p[17] as u32 {
                3 => a.hypot(b) - r,
                4 => (a.hypot(b) - r).abs() - p[19],
                5 => a.max(b) - r,
                6 => (a + b - r) * std::f64::consts::FRAC_1_SQRT_2,
                7 => v.max(2. * a - v) - r,
                _ => (a.max(b) - r).max(a.min(b) - p[19]),
            };
            paint(dist, 20);
        }
    }
}
