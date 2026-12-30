//! Exact stock fields are prepared by the existing host sampler. They are
//! independent of the layer input; never infer an asset from its slot.
fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn linear(c: f64) -> f64 {
    if c <= 10.31475 {
        c / 3294.6
    } else {
        ((c + 14.025) / 269.025).powf(2.4)
    }
}

struct Image<'a> {
    d: &'a [u8],
    w: usize,
    h: usize,
}
impl Image<'_> {
    // Admission is opaque-only. The alpha-weighted fallback term cancels
    // exactly in this case, including at the replicated boundary.
    #[inline]
    fn sample(&self, x: f64, y: f64) -> [f64; 3] {
        let x = x.clamp(0., (self.w - 1) as f64);
        let y = y.clamp(0., (self.h - 1) as f64);
        let (u, v) = (x as usize, y as usize);
        let j = 4 * (v * self.w + u);
        let dx = if u + 1 < self.w { 4 } else { 0 };
        let dy = if v + 1 < self.h { 4 * self.w } else { 0 };
        std::array::from_fn(|k| {
            let line = |i: usize| {
                mix(
                    self.d[i + k] as f64,
                    self.d[i + k + dx] as f64,
                    x - u as f64,
                )
            };
            mix(line(j), line(j + dy), y - v as f64)
        })
    }
}

// v2 uses the fractional alpha of the sampled, opaque texel (constant
// across the field). v3 already incorporated alpha before map filtering.
pub fn displace(d: &mut [u8], p: &[f64], field: &[u8]) -> bool {
    let (&[width, height, amount, alpha], axis) = p.split_at(4.min(p.len())) else {
        return false;
    };
    let (x, y) = match axis {
        [] => (1., 1.),
        &[x, y] if x.is_finite() && y.is_finite() => (x, y),
        _ => return false,
    };
    let (w, h) = (width as usize, height as usize);
    if w == 0
        || h == 0
        || w > 16384
        || h > 16384
        || w * h != field.len()
        || 4 * w * h != d.len()
        || !(0.0..=10.).contains(&amount)
    {
        return false;
    }
    let mut z = [0.; 256];
    for (i, t) in z.iter_mut().enumerate() {
        *t = i as f64 / 255. - 0.5;
        if alpha >= 0. {
            *t = *t * alpha / 255.
        }
    }
    let dx = x * width * 0.1 * amount;
    let dy = y * height * 0.1 * amount;
    let saved = d.to_vec();
    let src = Image { w, h, d: &saved };
    let scale = width.min(height) / 8.;
    for (y, row) in d.chunks_exact_mut(4 * w).enumerate() {
        for (x, px) in row.chunks_exact_mut(4).enumerate() {
            let shift = z[field[y * w + x] as usize];
            let u = (x as f64 + dx * shift).clamp(0., width - 1.);
            let v = (y as f64 + dy * shift).clamp(0., height - 1.);
            let edge = (1.
                - scale
                    * (u / width)
                        .min((width - 1. - u) / width)
                        .min(v / height)
                        .min((height - 1. - v) / height))
            .clamp(0., 1.);
            let a = edge * edge * (3. - 2. * edge) / 5.;
            let center = src.sample(u, v);
            if a == 0. {
                for k in 0..3 {
                    px[k] = center[k].round_ties_even() as u8
                }
            } else {
                let left = src.sample(u - 1., v);
                let right = src.sample(u + 1., v);
                let up = src.sample(u, v - 1.);
                let down = src.sample(u, v + 1.);
                for k in 0..3 {
                    let sum = linear(left[k]) + linear(right[k]) + linear(up[k]) + linear(down[k]);
                    let l = (1. - 4. * a) * linear(center[k]) + a * sum;
                    let code = 255.
                        * if l <= 0.0031308 {
                            12.92 * l
                        } else {
                            1.055 * l.powf(1. / 2.4) - 0.055
                        };
                    px[k] = code.round_ties_even() as u8;
                }
            }
        }
    }
    true
}

// Field layout and lookup are shared with the integer fragment program.
// Saturated whites need both the source and the texture upper handle.
pub fn hard_mix(d: &mut [u8], field: &[u8], gates: &[u8]) -> bool {
    if field.len() != d.len() || gates.len() % 1024 != 0 {
        return false;
    }
    for (px, t) in d.chunks_exact_mut(4).zip(field.chunks_exact(4)) {
        let mut cutoff = [t[0], t[1], t[2]];
        let mut row = t[3] as usize;
        if row != 0 {
            row += 255 * (t[0] >> 4) as usize;
            cutoff[0] &= 15;
        }
        let Some(lut) = gates.get(row * 1024..row * 1024 + 1024) else {
            return false;
        };
        let near = px[0] >= 252 && px[1] >= 254 && px[2] >= 247;
        let start = if near {
            18 * (255 - px[0]) + 9 * (255 - px[1]) + (255 - px[2])
        } else {
            0
        };
        for c in 0..3 {
            let k = if near {
                4 * (72 * c + start as usize) + 2
            } else {
                4 * px[c] as usize
            };
            px[c] = lut[k + usize::from(px[c] >= cutoff[c])];
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checked_xy_border() {
        let mut rgba = [27, 99, 168, 255];
        assert!(!displace(&mut rgba, &[2., 1., 0., -1.], &[0]));
        for code in [0, 127, 128, 255] {
            assert!(displace(&mut rgba, &[1., 1., 1.08, 255.], &[code]));
            assert_eq!(rgba, [27, 99, 168, 255]);
        }
    }

    #[test]
    fn hard_mix_both_sides_of_equality() {
        let mut gates = [0u8; 1024];
        gates[128 * 4 + 1] = 255;
        gates[129 * 4 + 1] = 255;
        let mut rgba = [127, 128, 129, 255];
        assert!(!hard_mix(&mut rgba, &[128, 128, 128, 1], &gates));
        assert!(hard_mix(&mut rgba, &[128, 128, 128, 0], &gates));
        assert_eq!(rgba, [0, 255, 255, 255]);
    }
}
