// Master and channel splines share the same encoded byte axis. The channel
// sees the continuous master result, with quantization only at the end.
struct Spline {
    knots: Vec<(f64, f64)>,
    second: Vec<f64>,
}
impl Spline {
    fn parse(input: &mut &[f64]) -> Option<Self> {
        let n = *input.first()? as usize;
        if !(2..=256).contains(&n) {
            return None;
        }
        let (points, next) = input[1..].split_at_checked(2 * n)?;
        *input = next;
        let knots: Vec<_> = points
            .chunks_exact(2)
            .map(|p| (p[0] * 255. / 100., p[1] * 255. / 100.))
            .collect();
        if knots.windows(2).any(|pair| pair[0].0 >= pair[1].0) {
            return None;
        }
        let mut second = vec![0.; n];
        let mut right = vec![0.; n];
        for i in 1..n - 1 {
            let l = knots[i].0 - knots[i - 1].0;
            let r = knots[i + 1].0 - knots[i].0;
            let diag = 2. * (l + r) - l * right[i - 1];
            right[i] = r / diag;
            second[i] = (6.
                * ((knots[i + 1].1 - knots[i].1) / r - (knots[i].1 - knots[i - 1].1) / l)
                - l * second[i - 1])
                / diag;
        }
        for i in (1..n - 1).rev() {
            second[i] -= right[i] * second[i + 1];
        }
        Some(Self { knots, second })
    }
    fn at(&self, v: f64) -> f64 {
        let p = &self.knots;
        if v <= p[0].0 {
            return p[0].1;
        }
        if v >= p[p.len() - 1].0 {
            return p[p.len() - 1].1;
        }
        let j = p.partition_point(|(x, _)| *x < v);
        let h = p[j].0 - p[j - 1].0;
        let b = (v - p[j - 1].0) / h;
        let a = 1. - b;
        (a * p[j - 1].1
            + b * p[j].1
            + ((a * a * a - a) * self.second[j - 1] + (b * b * b - b) * self.second[j]) * h * h
                / 6.)
            .clamp(0., 255.)
    }
}
pub fn table(mut p: &[f64]) -> Option<Box<[u8; 768]>> {
    let master = Spline::parse(&mut p)?;
    let mut table = Box::new([0; 768]);
    for channel in table.chunks_exact_mut(256) {
        let spline = Spline::parse(&mut p)?;
        for (i, out) in channel.iter_mut().enumerate() {
            *out = spline.at(master.at(i as f64)).round_ties_even() as u8;
        }
    }
    p.is_empty().then_some(table)
}
