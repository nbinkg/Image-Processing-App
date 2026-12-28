//! Dither v5, Custom 4, Bayer 4×4 phase, pitch 4, Perceptual.
//! The JS resolver supplies the ordered inks, screen and exact gamma table.
const WEIGHTS: [f64; 3] = [0.299, 0.587, 0.114];
pub struct Ordered<'a> {
    w: usize,
    h: usize,
    inks: &'a [f64],
    phase: &'a [f64],
    gamma: &'a [f64],
}
impl<'a> Ordered<'a> {
    pub fn parse(p: &'a [f64]) -> Option<Self> {
        let &[w, h, ref args @ ..] = p else {
            return None;
        };
        if args.len() != 12 + 16 + 1021
            || !(1.0..=16384.).contains(&w)
            || !(1.0..=16384.).contains(&h)
            || w.fract() != 0.
            || h.fract() != 0.
            || !args.iter().all(|v| v.is_finite())
        {
            return None;
        }
        let (inks, tail) = args.split_at(12);
        let (phase, gamma) = tail.split_at(16);
        if !inks
            .iter()
            .all(|x| (0.0..=255.).contains(x) && x.fract() == 0.)
            || !phase.iter().all(|x| x.abs() <= 0.1)
            || !gamma.iter().all(|x| (0.0..=1.).contains(x))
        {
            return None;
        }
        Some(Self {
            w: w as usize,
            h: h as usize,
            inks,
            phase,
            gamma,
        })
    }
    #[inline]
    fn value(&self, sum: usize, phase: usize) -> f64 {
        255. * (self.gamma[sum] + self.phase[phase])
    }
    #[inline]
    fn term(&self, code: f64, ink: usize, k: usize) -> f64 {
        let delta = code - self.inks[3 * ink + k];
        delta * delta * WEIGHTS[k]
    }
    pub fn apply(&self, bytes: &mut [u8]) -> bool {
        let (w, h) = (self.w, self.h);
        if bytes.len() != 4 * w * h {
            return false;
        }
        // Four center taps all lie in this cell. Read before writing it;
        // trailing partial cells replicate their last pixel.
        for y in (0..h).step_by(4) {
            let cy = (y + 1).min(h - 1);
            let dy = if cy + 1 < h { 4 * w } else { 0 };
            for x in (0..w).step_by(4) {
                let cx = (x + 1).min(w - 1);
                let dx = if cx + 1 < w { 4 } else { 0 };
                let j = 4 * (cy * w + cx);
                let phase = (x / 4) % 4 + 4 * ((y / 4) % 4);
                let codes: [f64; 3] = std::array::from_fn(|k| {
                    let i = j + k;
                    self.value(
                        bytes[i] as usize
                            + bytes[i + dx] as usize
                            + bytes[i + dy] as usize
                            + bytes[i + dx + dy] as usize,
                        phase,
                    )
                });
                let mut best = f64::INFINITY;
                let mut winner = 0;
                for n in 0..4 {
                    let error = self.term(codes[0], n, 0)
                        + self.term(codes[1], n, 1)
                        + self.term(codes[2], n, 2);
                    if error < best {
                        best = error;
                        winner = n
                    }
                }
                let ink = &self.inks[3 * winner..3 * winner + 3];
                let pixel = [ink[0] as u8, ink[1] as u8, ink[2] as u8, 255];
                for v in y..(y + 4).min(h) {
                    let i = 4 * (v * w + x);
                    for px in bytes[i..i + 4 * (w - x).min(4)].chunks_exact_mut(4) {
                        px.copy_from_slice(&pixel)
                    }
                }
            }
        }
        true
    }
    // Each RGBA32I texel packs two non-negative binary64 channel terms.
    // The last row is the original ordered palette. No 3D colour LUT.
    pub fn gpu_table(&self) -> Vec<i32> {
        let mut table = vec![0; 385 * 256 * 4];
        for phase in 0..16 {
            for k in 0..3 {
                for ink in 0..4 {
                    let start = ((phase * 3 + k) * 2 + ink / 2) * 1024 * 4 + 2 * (ink % 2);
                    for sum in 0..=1020 {
                        let bits = self.term(self.value(sum, phase), ink, k).to_bits();
                        table[start + sum * 4] = (bits >> 32) as i32;
                        table[start + sum * 4 + 1] = bits as i32;
                    }
                }
            }
        }
        for n in 0..4 {
            for k in 0..3 {
                table[384 * 256 * 4 + n * 4 + k] = self.inks[3 * n + k] as i32
            }
        }
        table
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tied_color_keeps_first_and_partial_cells_clamp() {
        let mut p = vec![5., 1., 0., 0., 0., 2., 2., 2., 4., 4., 4., 255., 255., 255.];
        p.extend([0.; 16]);
        p.extend((0..=1020).map(|v| v as f64 / 1020.));
        let mut image = [1, 1, 1, 255].repeat(5);
        image[16..19].fill(254);
        let op = Ordered::parse(&p).unwrap();
        assert!(!op.apply(&mut image[0..16]));
        assert!(op.apply(&mut image));
        assert_eq!(image[..16], [0, 0, 0, 255].repeat(4));
        assert_eq!(image[16..], [255; 4]);
    }
}
