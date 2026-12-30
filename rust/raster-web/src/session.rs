// Frame-local graph and cross-frame checkpoints. Keep immutable buffers as
// host handles: copying every warm hit into linear memory would cost two frames.
use js_sys::{Object, Uint8ClampedArray};
use std::collections::VecDeque;
use wasm_bindgen::prelude::*;

#[derive(Default)]
struct Node {
    group: bool,
    enabled: bool,
    children: Vec<u32>,
    position: u32,
    prefix: String,
    reusable: bool,
    opacity: f64,
    mode: u32,
    overlay: bool,
    masks: Vec<f64>,
}
struct Entry {
    key: String,
    pixels: Uint8ClampedArray,
}
#[wasm_bindgen]
#[derive(Default)]
pub struct RenderSession {
    nodes: Vec<Node>,
    entries: VecDeque<Entry>,
    pin: String,
    budget: usize,
    bytes: usize,
}
impl RenderSession {
    fn remove(&mut self, i: usize) {
        let e = self.entries.remove(i).unwrap();
        if !self
            .entries
            .iter()
            .any(|x| Object::is(&x.pixels.buffer(), &e.pixels.buffer()))
        {
            self.bytes -= e.pixels.buffer().byte_length() as usize;
        }
    }
    fn trim(&mut self) {
        while self.bytes > self.budget || self.entries.len() > 512 {
            let i = self
                .entries
                .iter()
                .position(|x| x.key != self.pin)
                .unwrap_or(0);
            self.remove(i);
        }
    }
}
#[wasm_bindgen]
impl RenderSession {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn begin(&mut self, budget: usize) {
        self.nodes.clear();
        self.nodes.push(Node {
            group: true,
            enabled: true,
            ..Default::default()
        });
        self.pin.clear();
        self.budget = budget;
        self.trim();
    }
    pub fn node(
        &mut self,
        parent: u32,
        pos: u32,
        id: i32,
        enabled: bool,
        opacity: f64,
        mode: u32,
        masks: &[f64],
    ) -> u32 {
        let slot = self.nodes.len() as u32;
        let active = self.nodes[parent as usize].enabled && enabled && opacity > 0. && id != 37;
        self.nodes.push(Node {
            position: pos,
            group: id < 0,
            enabled: active,
            opacity,
            mode,
            overlay: id == 73 || id == 74,
            masks: masks.to_vec(),
            ..Default::default()
        });
        if active {
            self.nodes[parent as usize].children.push(slot)
        }
        slot
    }
    // Children are registered in preorder. Drop empty and fully bypassed groups
    // before computing prefix identities, including nested bypasses.
    pub fn seal(&mut self) {
        for i in (0..self.nodes.len()).rev() {
            let mut order = std::mem::take(&mut self.nodes[i].children);
            order.retain(|&k| self.nodes[k as usize].enabled);
            if self.nodes[i].group && order.is_empty() {
                self.nodes[i].enabled = false;
            }
            self.nodes[i].children = order;
        }
    }
    pub fn order(&self, group: u32) -> Vec<u32> {
        self.nodes[group as usize]
            .children
            .iter()
            .map(|&i| self.nodes[i as usize].position)
            .collect()
    }
    pub fn bind(&mut self, id: u32, prefix: String, reusable: bool) {
        let node = &mut self.nodes[id as usize];
        node.prefix = prefix;
        node.reusable = reusable
    }
    pub fn pin(&mut self, key: String) {
        self.pin = key;
    }
    pub fn depth(&self, group: u32) -> usize {
        let index = self.nodes[group as usize].children.iter().rposition(|&i| {
            let n = &self.nodes[i as usize];
            n.reusable && self.entries.iter().any(|e| e.key == n.prefix)
        });
        index.map_or(0, |i| i + 1)
    }
    pub fn hit(&mut self, id: u32) -> Option<Uint8ClampedArray> {
        let key = &self.nodes[id as usize].prefix;
        let pos = self.entries.iter().position(|e| &e.key == key)?;
        let e = self.entries.remove(pos)?;
        let pixels = e.pixels.clone();
        self.entries.push_back(e);
        Some(pixels)
    }
    pub fn store(&mut self, id: u32, pixels: Uint8ClampedArray) {
        let key = self.nodes[id as usize].prefix.clone();
        let size = pixels.buffer().byte_length() as usize;
        if size > self.budget || key.is_empty() {
            return;
        }
        if let Some(i) = self.entries.iter().position(|e| e.key == key) {
            self.remove(i)
        }
        if !self
            .entries
            .iter()
            .any(|e| Object::is(&pixels.buffer(), &e.pixels.buffer()))
        {
            self.bytes += size;
        }
        self.entries.push_back(Entry { key, pixels });
        self.trim()
    }
    pub fn peek(&self, key: &str) -> Option<Uint8ClampedArray> {
        self.entries
            .iter()
            .find(|e| e.key == key)
            .map(|e| e.pixels.clone())
    }
    pub fn used(&self) -> usize {
        self.bytes
    }
    pub fn merge(&self, id: u32, data: &mut [u8], top: &[u8], width: usize, height: usize) -> bool {
        let n = &self.nodes[id as usize];
        raster_core::batch::mask::masked(
            data, top, width, height, &n.masks, n.opacity, n.mode, n.overlay,
        )
    }
}

// Per-device policy in bytes. Browser hints are deliberately coarse and do
// not report free VRAM. Budget at most 1/16 of reported system RAM, with a
// conservative fallback when hints are absent and a second texture-size cap.
#[wasm_bindgen]
pub fn working_budget(gib: f64, cores: u32, max_edge: u32) -> usize {
    let mib = 1024 * 1024;
    let reported = if gib.is_finite() && gib > 0. {
        (gib * 64.) as usize
    } else {
        match cores {
            0..=4 => 64,
            5..=8 => 128,
            _ => 256,
        }
    };
    let ceiling = match max_edge {
        0..=4096 => 128,
        4097..=8192 => 256,
        _ => 512,
    };
    reported.clamp(32, ceiling) * mib
}

// Returns the largest safe rectangle for the chain. Only point operations
// may change row stride. No resampling or padding at tile boundaries.
#[wasm_bindgen]
pub fn rectangle(
    w: usize,
    h: usize,
    max_edge: usize,
    budget: usize,
    reserve: usize,
    point: bool,
) -> usize {
    if w == 0 || h == 0 || w > 16384 || h > 16384 || max_edge == 0 {
        return 0;
    }
    let capacity = budget.saturating_sub(reserve) / 16;
    if w <= max_edge && h <= max_edge && w * h <= capacity {
        return w * h;
    }
    if !point {
        return 0;
    }
    let width = if w <= max_edge {
        w
    } else {
        (1..=max_edge).rev().find(|x| w % x == 0).unwrap_or(1)
    };
    let rows = (capacity / width).min(max_edge);
    if rows == 0 {
        return 0;
    }
    let total = w * h / width;
    // Equal slabs allow both ping-pong textures to be reused across all tiles.
    let count = total.div_ceil(rows);
    width * total.div_ceil(count)
}

// One executable segment. A change of device, a WASM edit checkpoint, a
// projection that can change alpha, or a second CPU field terminates it.
// Keep the full canonical descriptors for atomic retries from the input.
#[wasm_bindgen]
#[derive(Default)]
pub struct Segment {
    width: usize,
    height: usize,
    edge: usize,
    budget: usize,
    ordered: usize,
    slab: usize,
    scan_peak: usize,
    field_bytes: usize,
    fields: usize,
    chain: Vec<f64>,
    first: usize,
    sealed: bool,
}
#[wasm_bindgen]
impl Segment {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn begin(
        &mut self,
        width: usize,
        height: usize,
        edge: usize,
        budget: usize,
        ordered: usize,
    ) {
        let mut chain = std::mem::take(&mut self.chain);
        chain.clear();
        *self = Self {
            width,
            height,
            edge,
            budget,
            ordered,
            chain,
            ..Default::default()
        };
    }
    // Zero means end the current segment. One means CPU, two means GPU.
    pub fn append(
        &mut self,
        code: u32,
        p: &[f64],
        gpu: bool,
        pin: bool,
        field: bool,
        field_bytes: usize,
        working: usize,
        fence: bool,
    ) -> u32 {
        if self.sealed {
            return 0;
        }
        let point = matches!(code, 2 | 3 | 5 | 6 | 7 | 11 | 14 | 100 | 213);
        let ordered = if code == 30 {
            3 * 385 * 256 * 16
        } else {
            self.ordered
        };
        let peak = if field {
            self.scan_peak.max(working.saturating_add(self.field_bytes))
        } else {
            self.scan_peak
        };
        let can_gpu = gpu
            && peak.saturating_add(ordered) <= self.budget
            && (code != 30 || self.edge >= 385)
            && (code != 213 || self.edge >= 518)
            && (code != 75 || self.edge >= 4081);
        let slab = if can_gpu {
            rectangle(
                self.width,
                self.height,
                self.edge,
                self.budget,
                ordered + 2 * 1024 * 1024,
                point,
            )
        } else {
            0
        };
        if !self.chain.is_empty()
            && (slab != self.slab || slab == 0 && (pin || field && self.fields > 0))
        {
            return 0;
        }
        if field {
            self.fields += 1;
            self.field_bytes = self.field_bytes.saturating_add(field_bytes);
            self.scan_peak = peak
        }
        self.sealed = fence;
        self.ordered = ordered;
        self.slab = slab;
        self.chain.extend([code as f64, p.len() as f64]);
        self.chain.extend_from_slice(p);
        if self.first == 0 {
            self.first = self.chain.len()
        }
        if slab == 0 {
            1
        } else {
            2
        }
    }
    // Displacement coefficients are final only after the asset field has
    // been decoded. Bind them before either device executes or retries.
    pub fn bind_map(&mut self, index: usize, values: &[f64]) -> Result<(), JsValue> {
        let mut at = 0;
        for _ in 0..index {
            if at + 2 > self.chain.len() {
                return Err("missing pass".into());
            }
            at += 2 + self.chain[at + 1] as usize;
        }
        if self.chain.get(at) != Some(&44.) {
            return Err("expected displacement".into());
        }
        let end = at + 2 + self.chain[at + 1] as usize;
        self.chain[at + 1] = values.len() as f64;
        self.chain.splice(at + 2..end, values.iter().copied());
        Ok(())
    }
    pub fn slab(&self) -> usize {
        self.slab
    }
    pub fn peak(&self) -> usize {
        self.scan_peak
    }
    pub fn first_only(&mut self) {
        self.chain.truncate(self.first);
        self.slab = 0
    }
    pub fn execute(&self, data: &mut [u8], field: &[u8], gates: &[u8]) -> Result<(), JsValue> {
        if self.chain.is_empty() {
            return Err("empty execution segment".into());
        }
        super::cpu(data, &self.chain, field, gates)
    }
}

// Fold an opaque separable wrapper with the exact same byte boundaries as
// the general compositor. Partial coverage and nonseparable modes stay on
// the ordinary mask/alpha path.
#[wasm_bindgen]
pub fn wrapped_table(code: u32, args: &[f64], opacity: f64, mode: u32) -> Option<Vec<f64>> {
    if mode > 20 || !(0.0..=1.).contains(&opacity) {
        return None;
    }
    let super::Op::Table(t) = super::compile(code, args)? else {
        return None;
    };
    let mut input = [255; 1024];
    let mut top = [255; 1024];
    for x in 0..256 {
        for c in 0..3 {
            input[4 * x + c] = x as u8;
            top[4 * x + c] = t[c * 256 + x];
        }
    }
    if !raster_core::batch::composite(&mut input, &top, &[], opacity, mode, false) {
        return None;
    }
    Some(
        (0..768)
            .map(|j| input[4 * (j % 256) + j / 256] as f64)
            .collect(),
    )
}

#[wasm_bindgen]
impl Segment {
    // [first draw, draw count, 3*256 entries] per fold. Index through
    // each rounded result. Do not multiply matrices or combine gammas.
    pub fn folds(&self) -> Vec<f64> {
        let mut items = &self.chain[..];
        let mut out = vec![];
        let mut i = 0;
        let mut start = 0;
        let mut table: Option<Box<[u8; 768]>> = None;
        loop {
            let mut next = None;
            let done = items.is_empty();
            if !done {
                let code = items[0] as u32;
                let n = items[1] as usize;
                if matches!(code, 2 | 3 | 5 | 7 | 100) && !(code == 7 && items.get(7) == Some(&1.))
                {
                    if let Some(super::Op::Table(t)) = super::compile(code, &items[2..n + 2]) {
                        next = Some(t)
                    }
                }
                items = &items[n + 2..];
            }
            if let Some(lut) = next {
                if let Some(prev) = table.as_mut() {
                    for (j, value) in prev.iter_mut().enumerate() {
                        *value = lut[(j / 256) * 256 + *value as usize]
                    }
                } else {
                    table = Some(lut);
                    start = i
                }
            } else if let Some(t) = table.take() {
                if i > start + 1 {
                    out.extend([start as f64, (i - start) as f64]);
                    out.extend(t.iter().map(|&v| v as f64));
                }
            }
            if done {
                break;
            }
            i += 1;
        }
        out
    }
}
