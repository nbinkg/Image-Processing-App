//! Neighborhood passes retain the JS layer's rounding boundaries. Geometry
//! travels in the descriptor so the same chain ABI works in the CLI and WASM.
type Pixel = [f32; 3];
pub struct Pass {
    w: usize,
    h: usize,
    filter: Filter,
}
enum Filter {
    Soften(f64),
    Bloom(Bloom),
    Gaussian {
        x: Vec<f64>,
        y: Vec<f64>,
        opacity: f64,
        screen: bool,
    },
}
impl Pass {
    pub fn compile(id: u32, p: &[f64]) -> Option<Self> {
        let (&[w, h], args) = p.split_first_chunk::<2>()?;
        if !(1.0..=16384.).contains(&w)
            || !(1.0..=16384.).contains(&h)
            || w.fract() != 0.
            || h.fract() != 0.
            || w * h > 24_000_000.
        {
            return None;
        }
        let filter = match (id, args) {
            (72, &[radius, aspect, opacity, screen])
                if (0.0..=60.).contains(&radius)
                    && aspect.abs() <= 2.
                    && (0.0..=1.).contains(&opacity)
                    && matches!(screen, 0. | 1.) =>
            {
                let axis = aspect.exp();
                Filter::Gaussian {
                    x: weights(radius * axis),
                    y: weights(radius / axis),
                    opacity,
                    screen: screen == 1.,
                }
            }
            (71, &[strength, radius]) if strength < 0. && (0.0..=2.).contains(&radius) => {
                Filter::Soften(-strength * (radius / 2.))
            }
            (24, &[threshold, knee, intensity, boost, background, add, tone])
                if matches!(add, 0. | 1.) && matches!(tone, 0. | 1.) =>
            {
                Filter::Bloom(Bloom {
                    threshold: threshold / 255.,
                    knee,
                    intensity,
                    boost,
                    background,
                    add: add == 1.,
                    compress: tone == 1.,
                })
            }
            _ => return None,
        };
        Some(Self {
            w: w as usize,
            h: h as usize,
            filter,
        })
    }
    pub fn matches(&self, bytes: usize) -> bool {
        self.w * self.h * 4 == bytes
    }
    pub fn apply(&self, d: &mut [u8]) {
        assert!(self.matches(d.len()));
        match &self.filter {
            Filter::Soften(amount) => soften(d, self.w, self.h, *amount),
            Filter::Bloom(b) => b.apply(d, self.w, self.h),
            Filter::Gaussian {
                x,
                y,
                opacity,
                screen,
            } => gaussian(
                d,
                self.w,
                self.h,
                x,
                y,
                *opacity,
                if *screen { 14 } else { 0 },
            ),
        }
    }
}

fn weights(sigma: f64) -> Vec<f64> {
    if sigma == 0. {
        return vec![1.];
    }
    let mut k = vec![0.; (2.75 * sigma).ceil() as usize];
    let mut sum = 0.;
    for (i, v) in k.iter_mut().enumerate() {
        let t = i as f64 / sigma;
        let u = (2.75 - t).min(1.);
        *v = (-0.5 * t * t).exp() * u * u * (3. - 2. * u);
        sum += if i == 0 { *v } else { 2. * *v };
    }
    for v in &mut k {
        *v /= sum
    }
    k
}

fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}

pub(crate) fn blended(d: &mut [u8], w: usize, h: usize, p: &[f64]) {
    let axis = p[1].exp();
    gaussian(
        d,
        w,
        h,
        &weights(p[0] * axis),
        &weights(p[0] / axis),
        p[2],
        p[3] as u32,
    )
}
fn gaussian(d: &mut [u8], w: usize, h: usize, xk: &[f64], yk: &[f64], opacity: f64, mode: u32) {
    if opacity == 0. {
        return;
    }
    // Consume rows in raster order. Each horizontal result is rounded once
    // to f32 as in the transposed full image. The oldest retained row is
    // never read from d again after its destination has been overwritten.
    let rx = xk.len() - 1;
    let ry = yk.len() - 1;
    let depth = (2 * ry + 1).min(h);
    let mut rows = vec![[0f32; 3]; w * depth];
    let mut padded = vec![[0f64; 3]; w + 2 * rx];
    let mut acc = vec![[0f64; 3]; w];
    let mut next = 0;
    for y in 0..h {
        while next <= (y + ry).min(h - 1) {
            let source = &d[next * w * 4..][..w * 4];
            for (dst, p) in padded[rx..rx + w].iter_mut().zip(source.chunks_exact(4)) {
                *dst = [p[0] as f64, p[1] as f64, p[2] as f64];
            }
            let (lo, hi) = (padded[rx], padded[rx + w - 1]);
            padded[..rx].fill(lo);
            padded[rx + w..].fill(hi);
            for (dst, window) in rows[(next % depth) * w..][..w]
                .iter_mut()
                .zip(padded.windows(2 * rx + 1))
            {
                let mut rgb = window[rx].map(|v| v * xk[0]);
                for ((l, r), weight) in window[..rx]
                    .iter()
                    .rev()
                    .zip(&window[rx + 1..])
                    .zip(&xk[1..])
                {
                    for c in 0..3 {
                        rgb[c] += (l[c] + r[c]) * weight;
                    }
                }
                *dst = rgb.map(|v| v as f32);
            }
            next += 1;
        }
        let row = |i: usize| &rows[(i % depth) * w..][..w];
        for (sum, center) in acc.iter_mut().zip(row(y)) {
            *sum = center.map(|v| v as f64 * yk[0]);
        }
        for (i, weight) in yk.iter().enumerate().skip(1) {
            let (a, b) = (row(y.saturating_sub(i)), row((y + i).min(h - 1)));
            for ((sum, l), r) in acc.iter_mut().zip(a).zip(b) {
                for c in 0..3 {
                    sum[c] += (l[c] as f64 + r[c] as f64) * weight;
                }
            }
        }
        for (dst, rgb) in d[y * 4 * w..][..w * 4].chunks_exact_mut(4).zip(&acc) {
            if dst[3] == 0 {
                continue;
            }
            for (a, &v) in dst.iter_mut().zip(rgb) {
                let src = *a as f64;
                let value = if mode == 0 && opacity == 1. {
                    v
                } else {
                    mix(src, crate::batch::blend(src, v, mode), opacity)
                };
                *a = value.round_ties_even() as u8;
            }
        }
    }
}

// Opaque [1,2,1]², keyed by the center byte and the weighted sum of
// neighbours. Use exactly the CPU operation order, including half ties.
pub fn soft_table(amount: f64) -> Vec<u8> {
    let mut table = vec![0; 256 * (12 * 255 + 1)];
    for (sum, row) in table.chunks_exact_mut(256).enumerate() {
        for (c, v) in row.iter_mut().enumerate() {
            *v = mix(c as f64, (sum + 4 * c) as f64 / 16., amount).round_ties_even() as u8;
        }
    }
    table
}

// Three rows are sufficient: save the next unmodified input before writing.
fn soften(d: &mut [u8], w: usize, h: usize, amount: f64) {
    let mut rows = vec![[0u32; 4]; 3 * w];
    let horizontal = |d: &[u8], rows: &mut [[u32; 4]], y: usize| {
        for x in 0..w {
            let mut acc = [0; 4];
            for (j, k) in [(x.saturating_sub(1), 1), (x, 2), ((x + 1).min(w - 1), 1)] {
                let i = (y * w + j) * 4;
                let a = d[i + 3] as u32 * k;
                for c in 0..3 {
                    acc[c] += a * d[i + c] as u32
                }
                acc[3] += a;
            }
            rows[y % 3 * w + x] = acc;
        }
    };
    horizontal(d, &mut rows, 0);
    for y in 0..h {
        if y + 1 < h {
            horizontal(d, &mut rows, y + 1)
        }
        for x in 0..w {
            let i = (y * w + x) * 4;
            if d[i + 3] == 0 {
                continue;
            }
            let sum = |c: usize| {
                (rows[y.saturating_sub(1) % 3 * w + x][c]
                    + 2 * rows[y % 3 * w + x][c]
                    + rows[(y + 1).min(h - 1) % 3 * w + x][c]) as f64
            };
            for c in 0..3 {
                d[i + c] = mix(d[i + c] as f64, sum(c) / sum(3), amount).round_ties_even() as u8
            }
        }
    }
}

struct Bloom {
    threshold: f64,
    knee: f64,
    intensity: f64,
    boost: f64,
    background: f64,
    add: bool,
    compress: bool,
}

fn luma([r, g, b]: [f64; 3]) -> f64 {
    0.2126 * r + 0.7152 * g + 0.0722 * b
}
fn encode(l: f64) -> u8 {
    (255.
        * if l <= 0.0031308 {
            12.92 * l
        } else {
            1.055 * l.powf(1. / 2.4) - 0.055
        })
    .round_ties_even() as u8
}

// Sample each level from the original extraction. Pixel centers, bilinear f64,
// and a Float32 store after *each* contribution (also during upsampling).
fn resample(
    src: &[Pixel],
    sw: usize,
    sh: usize,
    dst: &mut [Pixel],
    w: usize,
    h: usize,
    weight: f64,
) {
    let coord = |i: usize, n: usize, m: usize| {
        let u = (((i as f64 + 0.5) * n as f64) / m as f64 - 0.5).clamp(0., (n - 1) as f64);
        (u as usize, (u as usize + 1).min(n - 1), u - u.floor())
    };
    let cols: Vec<_> = (0..w).map(|x| coord(x, sw, w)).collect();
    for (y, row) in dst.chunks_exact_mut(w).enumerate() {
        let (a, b, fy) = coord(y, sh, h);
        for (p, &(l, r, fx)) in row.iter_mut().zip(&cols) {
            for (c, v) in p.iter_mut().enumerate() {
                let line = |i: usize| mix(src[i * sw + l][c] as f64, src[i * sw + r][c] as f64, fx);
                *v = (*v as f64 + weight * mix(line(a), line(b), fy)) as f32;
            }
        }
    }
}

fn diffuse(mut src: Vec<Pixel>, w: usize, h: usize, k: &[f64]) -> Vec<Pixel> {
    // Bloom truncates at the image boundary. Gaussian's clamped padding and
    // symmetric summation are deliberately not used here.
    let mut dst = vec![[0.; 3]; src.len()];
    for (len, stride) in [(w, 1), (h, w)] {
        for (i, p) in dst.iter_mut().enumerate() {
            let pos = (i / stride) % len;
            let mut sum = [0.; 3];
            for j in pos.saturating_sub(k.len() - 1)..(pos + k.len()).min(len) {
                let tap = src[i - pos * stride + j * stride];
                let f = k[pos.abs_diff(j)];
                for c in 0..3 {
                    sum[c] += tap[c] as f64 * f
                }
            }
            *p = sum.map(|v| v as f32);
        }
        std::mem::swap(&mut src, &mut dst);
    }
    src
}

impl Bloom {
    fn apply(&self, d: &mut [u8], w: usize, h: usize) {
        if (self.intensity == 0. || self.boost == 0.) && self.background == 1. {
            return;
        }
        let light: [f32; 256] = std::array::from_fn(|i| {
            let l = i as f64 / 255.;
            (if l <= 0.04045 {
                l / 12.92
            } else {
                ((l + 0.055) / 1.055).powf(2.4)
            }) as f32
        });
        let decode = |px: &[u8]| [0, 1, 2].map(|c| light[px[c] as usize] as f64);
        let mut field: Vec<Pixel> = d
            .chunks_exact(4)
            .map(|px| {
                let rgb = decode(px);
                let l = luma(rgb);
                let gate = if self.knee == 0. {
                    u8::from(l > self.threshold) as f64
                } else {
                    ((l - self.threshold + self.knee) / (4. * self.knee)).clamp(0., 1.)
                };
                let f = gate * self.intensity * px[3] as f64 / 255.;
                rgb.map(|v| (f * v).clamp(0., 1.) as f32)
            })
            .collect();
        let k = weights(2.05 * 12. / 12.);
        let maps: Vec<_> = (1..=6)
            .map(|level| {
                let x = (w >> level).max(1);
                let y = (h >> level).max(1);
                let mut map = vec![[0.; 3]; x * y];
                resample(&field, w, h, &mut map, x, y, 1.);
                if level > 1 {
                    map = diffuse(map, x, y, &k)
                }
                (map, x, y)
            })
            .collect();
        field.fill([0.; 3]);
        for (map, x, y) in maps {
            resample(&map, x, y, &mut field, w, h, 1. / 6.)
        }
        for (px, level) in d.chunks_exact_mut(4).zip(field) {
            let base = decode(px);
            let rgb = [0, 1, 2].map(|c| {
                let a = base[c] * self.background;
                let b = level[c] as f64 * self.boost;
                a + b * if self.add { 1. } else { (1. - a).max(0.) }
            });
            let gain = if self.compress {
                let y = luma(rgb);
                1. / (1. + 0.6 * y + 0.3 * y.sqrt())
            } else {
                1.
            };
            for c in 0..3 {
                px[c] = encode(rgb[c] * gain)
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn soft_edges_and_ties() {
        // One row. Border coefficients 3/4 and 1/4 yield .5 and 1.5.
        let mut d = [0, 0, 0, 255, 2, 4, 6, 255];
        let p = Pass::compile(71, &[2., 1., -1., 2.]).unwrap();
        assert!(!p.matches(4));
        p.apply(&mut d);
        assert_eq!(d, [0, 1, 2, 255, 2, 3, 4, 255]);
        d[3] = 0;
        p.apply(&mut d);
        assert_eq!(d, [0, 1, 2, 0, 2, 3, 4, 255]);
    }
    #[test]
    fn finite_taper() {
        assert!(Pass::compile(72, &[0., 1., 3., 0., 1., 0.]).is_none());
        assert!(Pass::compile(72, &[1., 1., 1e12, 0., 1., 0.]).is_none());
        let k = weights(2.97);
        assert_eq!(k.len(), 9);
        assert!((k[0] + 2. * k[1..].iter().sum::<f64>() - 1.).abs() < 1e-14);
        assert_eq!(weights(0.), [1.]);
    }
}
