// Canonical mask ABI. Geometry is normalized to the uncut working frame.
// Evaluate straight RGB from the incoming layer, before the first write.
use super::{color, luma};
const N: usize = 32;
fn unit(t: f64) -> f64 {
    t.clamp(0., 1.)
}
fn smooth(t: f64) -> f64 {
    let z = unit(t);
    z * z * (3. - 2. * z)
}
fn band(v: f64, lo: f64, hi: f64, soft: f64, wrap: bool, full: bool) -> f64 {
    if full && lo == 0. && hi == 1. {
        return 1.;
    }
    let d = if wrap && lo > hi {
        (v - lo).max(hi - v)
    } else {
        (v - lo).min(hi - v)
    };
    if soft == 0. {
        u8::from(d >= 0.) as f64
    } else {
        unit(d / soft + 0.5)
    }
}
struct Selection<'a> {
    p: &'a [f64],
    filtered: Option<Vec<u8>>,
}
pub fn masked(
    data: &mut [u8],
    top: &[u8],
    w: usize,
    h: usize,
    params: &[f64],
    opacity: f64,
    mode: u32,
    overlay: bool,
) -> bool {
    if w == 0
        || h == 0
        || w > 16384
        || h > 16384
        || w * h * 4 != data.len()
        || top.len() != data.len()
        || params.len() % N != 0
        || params.iter().any(|x| !x.is_finite())
        || mode > 24
    {
        return false;
    }
    let mut masks = Vec::new();
    for p in params.chunks_exact(N) {
        let filtered = if p[0] == 3. && p[13] == 0. && p[14] == 2. && p[8] > 0. {
            if p[8] > 1. {
                return false;
            }
            Some(super::boxes(data, w, h, p[8] * w.min(h) as f64 / 90.))
        } else {
            None
        };
        masks.push(Selection { p, filtered });
    }
    super::composite_inner(data, top, opacity, mode, overlay, |j, d| {
        coverage(&masks, j, w, h, d)
    })
}

// Evaluate the original mask once per column, only for constant-Y masks.
// Each column stores the complete byte response, including compositing.
pub fn horizontal_table(
    w: usize,
    params: &[f64],
    opacity: f64,
    mode: u32,
    table: &[f64],
) -> Option<Vec<u8>> {
    if !(1..=16384).contains(&w)
        || table.len() != 768
        || mode > 20
        || !(0.0..=1.0).contains(&opacity)
        || params.len() % N != 0
        || params.iter().any(|p| !p.is_finite())
        || !params.chunks_exact(N).all(|m| m[0] == 2. && m[7] == 0.)
    {
        return None;
    }
    let masks: Vec<_> = params
        .chunks_exact(N)
        .map(|p| Selection { p, filtered: None })
        .collect();
    let mut ramp = [255; 1024];
    let mut top = [255; 1024];
    for v in 0..256 {
        ramp[4 * v..4 * v + 3].fill(v as u8);
        for c in 0..3 {
            top[4 * v + c] = table[c * 256 + v] as u8;
        }
    }
    let mut result = vec![0; w * 1024];
    let mut previous = None;
    for x in 0..w {
        let a = coverage(&masks, x, w, 1, &[]);
        let j = x * 1024;
        if previous == Some(a) {
            result.copy_within(j - 1024..j, j);
        } else {
            let row = &mut result[j..j + 1024];
            row.copy_from_slice(&ramp);
            super::composite_inner(row, &top, opacity, mode, false, |_, _| a);
            previous = Some(a);
        }
    }
    Some(result)
}

fn coverage(masks: &[Selection<'_>], j: usize, w: usize, h: usize, d: &[u8]) -> f64 {
    let x = ((j % w) as f64 + 0.5) / w as f64;
    let y = ((j / w) as f64 + 0.5) / h as f64;
    let mut t = if masks.first().is_some_and(|m| m.p[1] == 0.) {
        0f64
    } else {
        1f64
    };
    for m in masks {
        let p = m.p;
        let r = if p[8] == 0. { 1e-6 } else { p[8] };
        let a = match p[0] as u32 {
            1 | 2 => {
                let dx = (x - p[4]) * p[26];
                let dy = (y - p[5]) * p[27];
                let u = (dx * p[6] + dy * p[7]) / p[9];
                let v = dy * p[6] - dx * p[7];
                if p[0] == 2. {
                    let z = if p[11] != 0. {
                        1. - u.abs() / r
                    } else {
                        u / r + 0.5
                    };
                    if p[12] != 0. {
                        smooth(z)
                    } else {
                        unit(z)
                    }
                } else {
                    let dist = match p[11] as u32 {
                        1 => u.abs().max(v.abs()),
                        2 => u.abs() + v.abs(),
                        3 => v.max(2. * u.abs() - v),
                        n @ (6 | 8) => {
                            let q = std::f64::consts::PI / n as f64;
                            norm([u, v])
                                * (((v.atan2(u) + std::f64::consts::PI * 4.) % (2. * q) - q).cos()
                                    / q.cos())
                        }
                        _ => norm([u, v]),
                    };
                    if p[14] == 2. {
                        smooth((p[10] - dist) / (r * p[10].max(1e-6)))
                    } else {
                        unit((p[10] - dist) / r + 0.5)
                    }
                }
            }
            _ if d[3] == 0 => 0.,
            3 => {
                let c = color(d);
                let max = c[0].max(c[1]).max(c[2]);
                let min = c[0].min(c[1]).min(c[2]);
                let sat = (max - min) / max.max(1.);
                match p[13] as u32 {
                    3 => {
                        band((max + min) / 510., p[17], p[18], p[19], false, true)
                            * band(sat, p[20], p[21], p[22], false, true)
                            * band(super::canvas::hue(c), p[23], p[24], p[25], true, true)
                    }
                    0 if p[14] == 2. => {
                        let c = m.filtered.as_ref().map_or(c, |src| color(&src[j * 4..]));
                        let y = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255.;
                        if p[19] > 0. {
                            smooth((y - p[15]) / p[19] + 1.) * smooth((p[16] - y) / p[19] + 1.)
                        } else {
                            u8::from(y >= p[15] && y <= p[16]) as f64
                        }
                    }
                    ch => band(
                        match ch {
                            1 => super::canvas::hue(c),
                            2 => sat,
                            _ => luma(c) / 255.,
                        },
                        p[15],
                        p[16],
                        p[8],
                        ch == 1,
                        false,
                    ),
                }
            }
            4 => {
                let c = color(d);
                let delta = norm([c[0] - p[28], c[1] - p[29], c[2] - p[30]]);
                unit((p[10] - delta / 442.) / r + 0.5)
            }
            _ => 0.,
        };
        let a = if p[2] != 0. { 1. - a } else { a } * p[3];
        t = match p[1] as u32 {
            0 => t.max(a),
            1 => t * (1. - a),
            _ => t * a,
        };
    }
    t
}

// V8 Math.hypot scales before adding. A different last bit in coverage
// can cross a byte tie in the outer blend (65x39 Divide, pixel 962).
pub(super) fn norm<const N: usize>(v: [f64; N]) -> f64 {
    let max = v.iter().fold(0.0_f64, |m, x| m.max(x.abs()));
    if max == 0. {
        return 0.;
    }
    let mut sum = 0.;
    let mut c = 0.;
    for x in v {
        let r = x / max;
        let y = r * r - c;
        let t = sum + y;
        c = (t - sum) - y;
        sum = t;
    }
    max * sum.sqrt()
}
#[test]
fn coverage_tie() {
    assert_eq!(norm([52.5 / 65. - 0.5, 14.5 / 39. - 0.5]), 1. / 3.);
}
