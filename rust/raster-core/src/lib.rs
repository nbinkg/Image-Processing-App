//! Straight RGBA8 operations. One rounding boundary per graph layer.
pub mod batch;
mod curves;
pub mod disc;
mod neighborhood;
pub use neighborhood::soft_table;
pub mod noise;
pub mod ordered;
pub mod scan;
pub enum Op {
    Neighborhood(neighborhood::Pass),
    Gradient(Box<[u8; 768]>, f64, f64),
    Hue([f64; 4]),
    Mono(Mono),
    Levels(Vec<u8>),
    Table(Box<[u8; 768]>),
    Matrix([f64; 12]),
}

#[derive(Clone, Copy)]
pub struct Mono {
    pub weights: [f64; 3],
    pub divisor: f64,
    powers: Option<[f64; 3]>,
}
impl Mono {
    pub fn channel(&self, sum: f64, k: usize) -> u8 {
        // White uses the original multiply then divide, even near a half code.
        let code = match self.powers {
            None => sum * 255. / 255. / self.divisor,
            Some(p) => 255. * (sum / (255. * self.divisor)).clamp(0., 1.).powf(p[k]),
        };
        code.round_ties_even() as u8
    }
}
pub fn compile(id: u32, p: &[f64]) -> Option<Op> {
    if !p.iter().all(|x| x.is_finite()) {
        return None;
    }
    match id {
        24 | 71 | 72 => neighborhood::Pass::compile(id, p).map(Op::Neighborhood),
        11 if p.len() == 770 => {
            let mut colors = Box::new([0; 768]);
            for (byte, v) in colors.iter_mut().zip(&p[2..]) {
                *byte = *v as u8;
            }
            Some(Op::Gradient(colors, p[0], p[1]))
        }
        100 if p.len() == 768
            && p.iter()
                .all(|v| (0.0..=255.0).contains(v) && v.fract() == 0.) =>
        {
            let mut table = Box::new([0; 768]);
            for (out, x) in table.iter_mut().zip(p) {
                *out = *x as u8;
            }
            Some(Op::Table(table))
        }
        2 => Some(Op::Table(curves::table(p)?)),
        // The host supplies cos, sin/sqrt(3) using the same libm as the UI.
        4 if p.len() == 4 => Some(Op::Hue(p.try_into().ok()?)),
        14 if p.len() == 6 => {
            let weights = [p[0], p[1], p[2]];
            let divisor = p[0] + p[1] + p[2];
            if divisor == 0. {
                return None;
            }
            let powers = (p[3..] != [255.; 3]).then(|| [p[3], p[4], p[5]].map(|v| 2. - v / 255.));
            Some(Op::Mono(Mono {
                weights,
                divisor,
                powers,
            }))
        }
        3 if p.len() == 2 && p[1] > 0. => {
            let gain = 2_f64.powf(p[0] / p[1]);
            let mut tab = Box::new([0; 768]);
            for (i, code) in tab.iter_mut().enumerate() {
                *code = ((i % 256) as f64 * gain).round_ties_even() as u8;
            }
            Some(Op::Table(tab))
        }
        5 if p.len() == 4 && (0.2..=5.).contains(&p[3]) && p[..3].iter().all(|x| x.abs() <= 1.) => {
            let mut tab = Box::new([0u8; 768]);
            for (k, channel) in tab.chunks_exact_mut(256).enumerate() {
                let gain = (1. + p[k]).powf(1. / p[3]);
                for (i, b) in channel.iter_mut().enumerate() {
                    *b = (i as f64 * gain).round() as u8;
                }
            }
            Some(Op::Table(tab))
        }
        6 if p.len() == 12 && p.iter().all(|x| x.abs() <= 2.) => {
            Some(Op::Matrix(p.try_into().ok()?))
        }
        7 if p.len() == 6 && p[2] > 0. && p[0] != p[1] => {
            let delta = |v: f64| {
                let t = ((v - p[0]) / (p[1] - p[0])).clamp(0., 1.).powf(1. / p[2]);
                p[3] + (p[4] - p[3]) * t - v
            };
            if p[5] == 0. {
                let mut tab = Box::new([0; 768]);
                for (i, x) in tab.iter_mut().enumerate() {
                    let v = (i % 256) as f64;
                    *x = (v + delta(v)).round_ties_even() as u8;
                }
                Some(Op::Table(tab))
            } else {
                // The joint table retains f64 addition and ties for 1021 possible
                // quarter-luma values and every original channel code.
                let mut t = Vec::with_capacity(1021 * 256);
                for l in 0..=1020 {
                    let d = delta(l as f64 / 4.);
                    for v in 0..256 {
                        t.push((v as f64 + d).round_ties_even() as u8);
                    }
                }
                Some(Op::Levels(t))
            }
        }
        _ => None,
    }
}
impl Op {
    pub fn apply(&self, bytes: &mut [u8]) {
        match self {
            Self::Neighborhood(pass) => pass.apply(bytes),
            Self::Gradient(colors, shift, repeat) => {
                for px in bytes.chunks_exact_mut(4) {
                    let y = 0.2126 * px[0] as f64 + 0.7152 * px[1] as f64 + 0.0722 * px[2] as f64;
                    let phase = y / 255. * repeat + shift;
                    let t = if phase > 0.999 && (phase - phase.round()).abs() < 0.001 {
                        1.
                    } else {
                        phase - phase.floor()
                    };
                    let j = 3 * ((t * 256.) as usize).min(255);
                    px[..3].copy_from_slice(&colors[j..j + 3]);
                }
            }
            Self::Hue([cos, sin, scale, invert]) => {
                for px in bytes.chunks_exact_mut(4) {
                    let (r, g, b) = (px[0] as f64, px[1] as f64, px[2] as f64);
                    let y = 0.299 * r + 0.587 * g + 0.114 * b;
                    let m = (r + g + b) / 3.;
                    let anchor = if *invert != 0. { 255. - y } else { y };
                    for (k, (v, d)) in [(r, g - b), (g, b - r), (b, r - g)].into_iter().enumerate()
                    {
                        px[k] = (anchor + scale * (m + (v - m) * cos + d * sin - y))
                            .round_ties_even() as u8;
                    }
                }
            }
            Self::Mono(m) => {
                for px in bytes.chunks_exact_mut(4) {
                    let w = m.weights;
                    let sum = w[0] * px[0] as f64 + w[1] * px[1] as f64 + w[2] * px[2] as f64;
                    for (k, x) in px[..3].iter_mut().enumerate() {
                        *x = m.channel(sum, k)
                    }
                }
            }
            Self::Levels(t) => {
                for px in bytes.chunks_exact_mut(4) {
                    let l = (px[0] as usize + 2 * px[1] as usize + px[2] as usize) * 256;
                    for x in &mut px[..3] {
                        *x = t[l + *x as usize];
                    }
                }
            }
            Self::Table(t) => {
                for px in bytes.chunks_exact_mut(4) {
                    for c in 0..3 {
                        px[c] = t[256 * c + px[c] as usize];
                    }
                }
            }
            Self::Matrix(m) => {
                for px in bytes.chunks_exact_mut(4) {
                    let (r, g, b) = (px[0] as f64, px[1] as f64, px[2] as f64);
                    for c in 0..3 {
                        let v =
                            255. * m[9 + c] + r * m[3 * c] + g * m[3 * c + 1] + b * m[3 * c + 2];
                        px[c] = v.round_ties_even() as u8;
                    }
                }
            }
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ties_and_alpha() {
        let mut rgba = [1, 3, 5, 0, 3, 5, 7, 128];
        compile(6, &[0.5, 0., 0., 0., 0.5, 0., 0., 0., 0.5, 0., 0., 0.])
            .unwrap()
            .apply(&mut rgba);
        assert_eq!(rgba, [0, 2, 2, 0, 2, 2, 4, 128]);
        let mut a = [1, 3, 17, 1, 255, 128, 64, 255];
        compile(5, &[-0.5, 0., -1., 1.]).unwrap().apply(&mut a);
        assert_eq!(a, [1, 3, 0, 1, 128, 128, 0, 255]);
    }
    #[test]
    fn coupled_ties() {
        let mut px = [211, 61, 161, 128];
        compile(4, &[1., 0., 1.4, 0.]).unwrap().apply(&mut px);
        assert_eq!(px, [248, 39, 178, 128]);
        let mut px = [200, 55, 255, 1];
        compile(14, &[0.3, 0.59, 0.11, 255., 255., 255.])
            .unwrap()
            .apply(&mut px);
        assert_eq!(px, [120, 120, 120, 1]);
        assert!(compile(14, &[1., -1., 0., 255., 255., 255.]).is_none());
    }
    #[test]
    fn bounds() {
        assert!(compile(5, &[0., 0., 0., 0.1]).is_none());
        assert!(compile(6, &[f64::NAN; 12]).is_none());
    }
}
