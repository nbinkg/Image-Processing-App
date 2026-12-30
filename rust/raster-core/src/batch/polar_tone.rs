//! Current polar wheels and cyclic curves. Control tables are built by the
//! same spline and zone functions as the JS oracle. Keep the byte boundary
//! before grade Strength, but mix curve Amount before the sRGB conversion.
use super::{byte, linear_lab, mix};
use std::f64::consts::PI;

fn y([r, g, b]: [f64; 3]) -> f64 {
    0.2126 * r + 0.7152 * g + 0.0722 * b
}
fn encode(v: f64) -> u8 {
    byte(
        255. * if v <= 0.0031308 {
            12.92 * v
        } else {
            1.055 * v.powf(1. / 2.4) - 0.055
        },
    )
}
fn project(light: f64, a: f64, b: f64) -> [f64; 3] {
    let l = (light + 0.39633778 * a + 0.21580376 * b).powi(3);
    let m = (light - 0.10556135 * a - 0.06385417 * b).powi(3);
    let s = (light - 0.08948418 * a - 1.29148555 * b).powi(3);
    let raw = [
        4.07674166 * l - 3.30771159 * m + 0.23096993 * s,
        -1.268438 * l + 2.6097574 * m - 0.3413194 * s,
        -0.00419609 * l - 0.70341861 * m + 1.7076147 * s,
    ];
    let k = -raw[0].min(raw[1]).min(raw[2]);
    if k <= 0. {
        return raw;
    }
    let lum = y(raw);
    let scale = if lum > 0. && (lum + k).is_finite() {
        lum / (lum + k)
    } else {
        0.
    };
    raw.map(|v| (v + k) * scale)
}
pub(super) fn grade(d: &mut [u8], p: &[f64]) {
    let strength = p[0];
    if strength == 0. {
        return;
    }
    let (decode, zones) = p[1..].split_at(256);
    for px in d.chunks_exact_mut(4) {
        let rgb = [0, 1, 2].map(|k| decode[px[k] as usize]);
        let idx = (y(rgb) * 2048.).round() as usize * 4;
        let z = &zones[idx..idx + 4];
        let [l, a, b] = linear_lab(rgb);
        let out = project(l * z[0], a * z[0] * z[1] + z[2], b * z[0] * z[1] + z[3]);
        for k in 0..3 {
            let endpoint = encode(out[k]);
            px[k] = if strength == 1. {
                endpoint
            } else {
                encode(mix(rgb[k], decode[endpoint as usize], strength))
            };
        }
    }
}
fn lookup(table: &[f64], u: f64) -> f64 {
    let pos = u * 255.;
    let i = (pos as usize).min(255);
    mix(table[i], table[(i + 1).min(255)], pos - i as f64) / 127.5 - 1.
}
pub(super) fn curves(d: &mut [u8], p: &[f64]) {
    let amount = p[0];
    if amount == 0. {
        return;
    }
    let ok = p[1] != 0.;
    let extra = p[3] != 0. || p[4] != 0. || p[5] != 1.;
    let (decode, tables) = p[8..].split_at(256);
    for px in d.chunks_exact_mut(4) {
        if px[0] == px[1] && px[1] == px[2] {
            continue;
        }
        let rgb = [0, 1, 2].map(|k| decode[px[k] as usize]);
        let [r, g, b] = rgb;
        let (light, u, mut h, mut c) = if ok {
            let [l, a, z] = linear_lab(rgb);
            let h = z.atan2(a) / (2. * PI);
            (l, (h - p[2] + 1.) % 1., h, a.hypot(z))
        } else {
            let v = r.max(g).max(b);
            let lo = r.min(g).min(b);
            let delta = v - lo;
            let sector = if v == r {
                (g - b) / delta
            } else if v == g {
                (b - r) / delta + 2.
            } else {
                (r - g) / delta + 4.
            };
            let h = (sector + 6.) % 6. / 6.;
            (0., h, h, 1. - lo / v)
        };
        let t = if ok {
            (c - 0.005) / 0.03
        } else {
            (c - 0.02) / 0.10
        }
        .clamp(0., 1.);
        let fade = t * t * (3. - 2. * t);
        if fade == 0. && !extra {
            continue;
        }
        let band = if extra {
            (1. - ((u - p[6] / 360. + 1.5) % 1. - 0.5).abs() * 360. / p[7]).clamp(0., 1.)
        } else {
            0.
        };
        h += band * p[3] / 360.;
        c *= mix(1., p[5], band);
        h += 0.5 * lookup(tables, u) * fade;
        c *= 1. + lookup(&tables[256..], u) * fade;
        let gain = (1. + lookup(&tables[512..], u) * fade) * (1. + p[4] * band);
        let out = if ok {
            let theta = h * 2. * PI;
            project(light, c * theta.cos(), c * theta.sin())
        } else {
            let x = (h + 2.) * 6.;
            c = c.clamp(0., 1.);
            let hsv =
                [0., 4., 2.].map(|bias| 1. - c * (2. - ((x + bias) % 6. - 3.).abs()).clamp(0., 1.));
            let scale = y(rgb) / y(hsv);
            hsv.map(|v| v * scale)
        };
        for k in 0..3 {
            px[k] = encode(mix(rgb[k], (out[k] * gain).clamp(0., 1.), amount));
        }
    }
}

pub(super) fn vignette(d: &mut [u8], w: usize, p: &[f64]) {
    if p[8] == 0. {
        return;
    }
    let amplitude = p[9] * p[8] / 255.;
    let decode = &p[15..];
    for (i, px) in d.chunks_exact_mut(4).enumerate() {
        let dx = (i % w) as f64 - p[0];
        let dy = (i / w) as f64 - p[1];
        let u = (dx * p[2] + dy * p[3]).abs() * p[4];
        let v = (dy * p[2] - dx * p[3]).abs() * p[5];
        let distance = match p[11] as i32 {
            0 => (u * u + v * v).sqrt(),
            1 => u.max(v),
            2 => u + v,
            3 => u,
            4 => v,
            _ => (u.powi(4) + v.powi(4)).powf(0.25),
        };
        let t = if p[7] != 0. {
            ((distance - p[6]) / p[7]).clamp(0., 1.)
        } else {
            f64::from(distance >= p[6])
        };
        let a = t * t * (3. - 2. * t) * p[8];
        let noise = (super::rand(i % w, i / w, 0) - 0.5) * amplitude;
        for k in 0..3 {
            let src = decode[px[k] as usize];
            let ink = p[12 + k];
            let target = match p[10] as u32 {
                0 => ink,
                18 if src < 0.5 => 2. * src * ink,
                18 => 1. - 2. * (1. - src) * (1. - ink),
                mode => super::blend(src * 255., ink * 255., mode) / 255.,
            };
            px[k] = encode(mix(src, target, a) + noise);
        }
    }
}
