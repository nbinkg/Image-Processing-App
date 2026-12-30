use super::{byte, mix, warp::bilinear};
// Facet orientations and the aperture are host coefficients. No reduction
// in samples at the edge of the aperture or the edge of the image.
pub fn prism(d: &mut [u8], p: &[f64], mut progress: impl FnMut(usize)) -> bool {
    if p.len() < 22 || !p.iter().all(|v| v.is_finite()) {
        return false;
    }
    let (w, h, id, n) = (p[0] as usize, p[1] as usize, p[2] as usize, p[21] as usize);
    if w == 0
        || h == 0
        || w.checked_mul(h).and_then(|v| v.checked_mul(4)) != Some(d.len())
        || id > 11
        || !(1..=256).contains(&n)
        || p.len() < 22 + 3 * n + 2
        || p[3] <= 0.
        || p[13] <= 0.
    {
        return false;
    }
    let (cuts, aperture) = p[22..].split_at(n * 3);
    if aperture.len() % 2 != 0 {
        return false;
    }
    let (scale, cx, cy, roll, cs, sn) = (p[3], p[4], p[5], p[6], p[7], p[8]);
    let src = d.to_vec();
    let sign = |x: f64| if x == 0. { 0. } else { x.signum() };
    for (j, o) in d.chunks_exact_mut(4).enumerate() {
        if j % (32 * w) == 0 {
            progress(j / w);
        }
        if o[3] == 0 {
            continue;
        }
        let (x, y) = ((j % w) as f64, (j / w) as f64);
        let u = ((x - cx) * cs + (y - cy) * sn) / (scale * p[11]);
        let v = ((y - cy) * cs - (x - cx) * sn) / (scale * p[12]);
        let (au, av) = (u.abs(), v.abs());
        if au > 1.5 || av > 1.5 {
            continue;
        }
        let r = u.hypot(v);
        let a = v.atan2(u);
        let f = (a / p[13] + 0.5).floor();
        let theta = a - f * p[13];
        let i = 3 * (f as isize).rem_euclid(n as isize) as usize;
        let (ax, ay, z) = (cuts[i], cuts[i + 1], cuts[i + 2]);
        let facet = mix(r * theta.cos() / p[14], r, p[17]);
        let (mut gx, mut gy, mut path) = (ax * z, ay * z, 1.);
        let bound = match id {
            0 => {
                let slope = if facet < 0.43 { 0.33 } else { 1. };
                gx *= slope;
                gy *= slope;
                path = 1.22 - 0.56 * facet;
                (facet * 0.88).max(av + 0.42 * au).max(au * 1.26)
            }
            1 => {
                (gx, gy) = if v < -0.18 { (0., -1.) } else { (sign(u), 0.5) };
                (0.5 - v).max(au * 1.1547 + v * 0.667)
            }
            2 => {
                let b = au * 0.96 + av * 0.84;
                path = if b < 0.34 {
                    0.08
                } else if b < 0.72 {
                    0.77
                } else {
                    1.62
                };
                b
            }
            3 => {
                gx = u * (1.7 - v);
                gy = v - 0.29;
                (u / (0.74 + 0.28 * v)).hypot(v)
            }
            4 => {
                gx = sign(u) * (0.25 + z);
                gy *= 0.45;
                (au * 1.5).max(av + au * 0.44)
            }
            5 => facet,
            6 => {
                let t = u * p[21];
                gx = (t - t.floor() - 0.5) * 2.;
                gy = 0.;
                path = 0.65;
                au.max(av)
            }
            7 => {
                gx = 0.7;
                gy = 0.16;
                path = 0.8 + 0.6 * u;
                au.max(av)
            }
            8 => {
                gx = u;
                gy = v;
                path = 1.9 / (1. - r * r).max(0.12).sqrt();
                r
            }
            9 => {
                gx = 3. * u;
                gy = 0.09 * v;
                (u * 2.5).hypot((av - 0.65).max(0.) * 2.86)
            }
            10 => {
                gx = u;
                gy = v;
                path = 1.6 - 0.55 * r * r;
                r
            }
            _ => {
                gx = (4. * u + (v * 6.).cos()).sin();
                gy = (5. * v + (u * 7.).sin()).cos();
                r + 0.07 * (5. * a + u * 3.).sin()
            }
        };
        let cover = ((1. - bound) * scale + 0.5).clamp(0., 1.);
        if cover == 0. {
            continue;
        }
        gx += (ax * z - 0.5) * p[18] * 0.12;
        gy += (ay * z - 0.5) * p[18] * 0.12;
        gx = mix(gx, u, p[17] * 0.36) + p[10] * 0.46;
        gy = mix(gy, v, p[17] * 0.36) - p[9] * 0.46;
        let (dx, dy) = ((gx * cs - gy * sn) * scale, (gx * sn + gy * cs) * scale);
        let dist = path * (1. + p[19]);
        let (px, py) = if id == 5 {
            let t = theta.abs() + roll;
            (cx + scale * r * t.cos(), cy + scale * r * t.sin())
        } else {
            (x, y)
        };
        let reflection = p[20] * (0.25 + 0.75 * bound.clamp(0., 1.).powi(4));
        for k in 0..3 {
            let travel = dist * (p[15] + (k as f64 - 1.) * p[16]);
            let (ox, oy) = (px - dx * travel, py - dy * travel);
            let fallback = o[k] as f64;
            let mut sum = 0.;
            for tap in aperture.chunks_exact(2) {
                sum += bilinear(&src, w, h, ox + tap[0], oy + tap[1], k, fallback);
            }
            let mut value = sum / (aperture.len() / 2) as f64;
            if reflection != 0. {
                value = mix(
                    value,
                    bilinear(&src, w, h, px + dx * dist, py + dy * dist, k, fallback),
                    reflection,
                );
            }
            o[k] = byte(mix(fallback, value, cover));
        }
    }
    true
}
