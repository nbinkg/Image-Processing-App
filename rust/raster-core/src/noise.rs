//! Noise v4. Only the small transfer tables and normalized f64 taps come
//! from JS. Ring buffers keep scratch proportional to width, not area.
#[inline]
pub(crate) fn scramble(mut a: u32) -> u32 {
    a = (a ^ (a >> 16)).wrapping_mul(0x7feb352d);
    a = (a ^ (a >> 15)).wrapping_mul(0x846ca68b);
    a ^ (a >> 16)
}
#[inline]
pub(crate) fn row_hash(y: i32, seed: u32) -> u32 {
    (y as u32).wrapping_mul(3812015801) ^ seed.wrapping_add(1).wrapping_mul(2798796415)
}
struct Field {
    seed: u32,
    lines: Vec<Vec<f32>>,
    value: Vec<f32>,
    next: usize,
}
impl Field {
    fn new(width: usize, taps: usize, seed: u32) -> Self {
        Self {
            seed,
            lines: vec![vec![0.; width]; taps],
            value: vec![0.; width],
            next: 0,
        }
    }
    fn row(&mut self, y: usize, weights: &[f64], pad: &mut [f32]) {
        let taps = weights.len();
        let radius = (taps >> 1) as i32;
        while self.next < y + taps {
            let line = &mut self.lines[self.next % taps];
            let salt = row_hash(self.next as i32 - radius, self.seed);
            for (i, t) in pad.iter_mut().enumerate() {
                let x = (i as i32 - radius) as u32;
                let v = scramble(x.wrapping_mul(1597334677) ^ salt);
                // Center while still an integer. Casting before centering would
                // discard low bits near 0.5. The scale is an exact power of two.
                *t = (v ^ 0x8000_0000) as i32 as f32 * (1. / 4294967296.);
            }
            for (q, window) in line.iter_mut().zip(pad.windows(taps)) {
                let sum = if let [a, b, c] = weights {
                    a * window[0] as f64 + b * window[1] as f64 + c * window[2] as f64
                } else {
                    weights
                        .iter()
                        .zip(window)
                        .fold(0., |v, (k, x)| v + k * (*x as f64))
                };
                *q = sum as f32;
            }
            self.next += 1;
        }
        self.value.fill(0.);
        // Horizontal rounds once. Vertical rounds after every tap.
        for (k, weight) in weights.iter().enumerate() {
            for (v, x) in self.value.iter_mut().zip(&self.lines[(y + k) % taps]) {
                *v = (*v as f64 + weight * (*x as f64)) as f32;
            }
        }
    }
}
#[inline]
fn shape(x: f32, b: f64, c: f64) -> f64 {
    let t = x as f64;
    t * (b + c * t * t)
}
struct Quantizer<'a> {
    bins: [u8; 8192],
    boundary: &'a [f64],
}
impl<'a> Quantizer<'a> {
    fn new(boundary: &'a [f64]) -> Self {
        let mut v = 0;
        let bins = std::array::from_fn(|i| {
            while v < 255 && i as f64 / 8192. >= boundary[v] {
                v += 1;
            }
            v as u8
        });
        Self { bins, boundary }
    }
    #[inline]
    fn code(&self, t: f64) -> u8 {
        if t <= 0. {
            return 0;
        }
        if t >= 1. {
            return 255;
        }
        let mut i = self.bins[(t * 8192.) as usize] as usize;
        while i < 255 && t >= self.boundary[i] {
            i += 1
        }
        i as u8
    }
}

pub fn transfer(data: &mut [u8], params: &[f64]) -> bool {
    let &[w, h, seed, mono, rgb, b0, c0, b1, c1, ref tables @ ..] = params else {
        return false;
    };
    const LEN: usize = 3 * 256 + 1025;
    if !(LEN + 3..=LEN + 9).contains(&tables.len())
        || tables.len() % 2 != 0
        || !(1.0..=16384.).contains(&w)
        || !(1.0..=16384.).contains(&h)
        || w.fract() != 0.
        || h.fract() != 0.
        || w * h * 4. != data.len() as f64
        || !(0.0..=9999.).contains(&seed)
        || params.iter().any(|v| !v.is_finite())
    {
        return false;
    }
    let (light, tables) = tables.split_at(256);
    let (boundary, tables) = tables.split_at(256);
    let (gain, tables) = tables.split_at(256);
    let (zones, weights) = tables.split_at(1025);
    if gain.iter().all(|v| *v == 0.) {
        return true;
    }
    let bytes = Quantizer::new(boundary);
    let w = w as usize;
    let n = weights.len();
    let mut shared = (mono != 0.).then(|| Field::new(w, n, seed as u32));
    let mut channels: Option<[Field; 3]> =
        (rgb != 0.).then(|| std::array::from_fn(|k| Field::new(w, n, seed as u32 + 1 + k as u32)));
    let mut pad = vec![0.; w + n - 1];
    for (y, row) in data.chunks_exact_mut(4 * w).enumerate() {
        if let Some(f) = &mut shared {
            f.row(y, weights, &mut pad);
        }
        if let Some(fields) = &mut channels {
            for f in fields {
                f.row(y, weights, &mut pad)
            }
        }
        for (x, px) in row.chunks_exact_mut(4).enumerate() {
            if px[3] == 0 {
                px[..3].fill(0);
                continue;
            }
            let l = 0.2126 * px[0] as f64 + 0.7152 * px[1] as f64 + 0.0722 * px[2] as f64;
            let z = zones[(l * (1024. / 255.)).round() as usize];
            let neutral = shared
                .as_ref()
                .map_or(0., |f| mono * shape(f.value[x], b0, c0));
            for (k, v) in px[..3].iter_mut().enumerate() {
                let i = *v as usize;
                let color = channels
                    .as_ref()
                    .map_or(0., |fields| rgb * shape(fields[k].value[x], b1, c1));
                *v = bytes.code(light[i] + gain[i] * z * (neutral + color));
            }
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn halo_and_channels_match_imul() {
        for (x, y, seed, expected) in [
            (-1i32, -1, 0, 3178227814u32),
            (-4, 2, 10002, 1099513105),
            (0, 0, 27, 3199787091),
            (1, -3, 30, 1179001810),
        ] {
            assert_eq!(
                scramble((x as u32).wrapping_mul(1597334677) ^ row_hash(y, seed)),
                expected
            );
        }
    }
    #[test]
    fn half_thresholds_including_shadows() {
        let cut: [f64; 256] = std::array::from_fn(|i| ((i as f64 + 0.5) / 255.).powf(2.2));
        let q = Quantizer::new(&cut);
        for (i, t) in cut[..255].iter().enumerate() {
            assert_eq!(q.code(f64::from_bits(t.to_bits() - 1)), i as u8);
            assert_eq!(q.code(*t), i as u8 + 1);
        }
    }
}

// Same f32 row store boundaries as Noise, different inter-channel coupling.
pub(crate) fn portra(d:&mut[u8],w:usize,h:usize,p:&[f64]){
    let weights=&p[266..];
    let mut fields=[0,1,2].map(|j|Field::new(w,weights.len(),p[0] as u32+j));
    let mut pad=vec![0.;w+weights.len()-1];
    let unit=12f64.sqrt();
    for y in 0..h {
        for f in &mut fields{ f.row(y,weights,&mut pad); }
        for x in 0..w{
            let px=&mut d[(y*w+x)*4..][..3];
            let [r,g,b]=[0,1,2].map(|k|px[k] as f64);
            let z=p[10+(0.2126*r+0.7152*g+0.0722*b).round() as usize];
            let [green,red,blue]=[0,1,2].map(|k|fields[k].value[x]as f64*unit);
            let samples=[green*p[2]+red*p[4],green,green*p[3]+p[5]*(0.17*red+(1.-0.17f64.powi(2)).sqrt()*blue)];
            for c in 0..3{
                let a=px[c]as f64;
                let gain=z*p[6+c]*if c==2{p[9]}else{1.};
                let v=samples[c];
                let dye=v+(v.signum()*(v.abs()*0.5).sqrt()-v)*p[1];
                px[c]=(a+a.min(255.-a)*gain*(0.004+0.072*dye)).round_ties_even()as u8;
            }
        }
    }
}
