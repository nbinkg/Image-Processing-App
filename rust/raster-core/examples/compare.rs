// Differential probe. Read opaque or raw RGBA from stdin, return transformed bytes.
use std::io::{self, Read, Write};
fn main() {
    let mut bytes = vec![];
    // A length-delimited payload avoids waiting for inherited pipe writers
    // to close when the host is also driving a browser.
    if let Ok(n) = std::env::var("RASTER_INPUT_BYTES") {
        bytes.resize(n.parse().unwrap(), 0);
        io::stdin().read_exact(&mut bytes).unwrap();
    } else {
        io::stdin().read_to_end(&mut bytes).unwrap();
    }
    for spec in std::env::args().skip(1) {
        let s: Vec<f64> = spec.split(',').map(|x| x.parse().unwrap()).collect();
        raster_core::compile(s[0] as u32, &s[1..])
            .unwrap()
            .apply(&mut bytes);
    }
    io::stdout().write_all(&bytes).unwrap();
}
