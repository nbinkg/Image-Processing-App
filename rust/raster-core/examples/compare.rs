// Differential probe. Read opaque or raw RGBA from stdin, return transformed bytes.
use std::io::{self, Read, Write};
fn main() {
    let mut bytes = vec![];
    io::stdin().read_to_end(&mut bytes).unwrap();
    for spec in std::env::args().skip(1) {
        let s: Vec<f64> = spec.split(',').map(|x| x.parse().unwrap()).collect();
        raster_core::compile(s[0] as u32, &s[1..])
            .unwrap()
            .apply(&mut bytes);
    }
    io::stdout().write_all(&bytes).unwrap();
}
