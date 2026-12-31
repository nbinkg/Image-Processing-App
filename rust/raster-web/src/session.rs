// Frame-local graph and cross-frame checkpoints. Keep immutable buffers as
// host handles: copying every warm hit into linear memory would cost two frames.
use js_sys::{Object, Uint8ClampedArray};
use std::collections::VecDeque;
use wasm_bindgen::prelude::*;

#[derive(Default)]
struct Node {
    group: bool,
    passthrough: bool,
    enabled: bool,
    children: Vec<u32>,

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

        id: i32,
        enabled: bool,
        opacity: f64,
        mode: u32,
        masks: &[f64],
    ) -> u32 {
        let slot = self.nodes.len() as u32;
        let active = self.nodes[parent as usize].enabled && enabled && opacity > 0. && id != 37;
        self.nodes.push(Node {
            group: id < 0,
            // -2 has a mask stack, possibly all disabled. Preserve its alpha boundary.
            passthrough: id == -1 && opacity == 1. && mode == 0 && masks.is_empty(),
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
            // A plain group has no compositing boundary. Splice child
            // slots in place, without rewriting the saved or editor graph.
            let mut children = Vec::with_capacity(order.len());
            for k in order.drain(..) {
                let n = &self.nodes[k as usize];
                if !n.enabled {
                    continue;
                }
                if n.passthrough {
                    children.extend_from_slice(&n.children);
                } else {
                    children.push(k);
                }
            }
            if self.nodes[i].group && children.is_empty() {
                self.nodes[i].enabled = false;
            }
            self.nodes[i].children = children;
        }
    }
    pub fn order(&self, group: u32) -> Vec<u32> {
        self.nodes[group as usize].children.clone()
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
    pub fn merge(
        &self,
        id: u32,
        base: &js_sys::Uint8Array,
        top: &[u8],
        width: usize,
        height: usize,
    ) -> Option<Uint8ClampedArray> {
        // Never mutate the cached host frame. Borrowing it as &mut [u8] in
        // wasm-bindgen would require a second host copy for atomic failure.
        let mut data = base.to_vec();
        let n = &self.nodes[id as usize];
        raster_core::batch::mask::masked(
            &mut data, top, width, height, &n.masks, n.opacity, n.mode, n.overlay,
        )
        .then(|| Uint8ClampedArray::from(&data[..]))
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
    columns: usize,
    slab: usize,
    scan_peak: usize,
    field_bytes: usize,
    fields: usize,
    chain: Vec<f64>,
    first: usize,
    sealed: bool,
    cpu_kernel: bool,
    offsets: Vec<usize>,
    folded: std::collections::BTreeMap<usize, Vec<f64>>,
    focus: Option<usize>,
}
impl Segment {
    pub(crate) fn prefix(&self, count: usize) -> Option<&[f64]> {
        // Field contents have their own residency and invalidation. Never
        // export a tile, a CPU result or a scan as an editable GPU prefix.
        if self.fields != 0 || self.slab != self.width * self.height {
            return None;
        }
        self.chain.get(..*self.offsets.get(count)?)
    }
    pub(crate) fn params(&self, index: usize) -> Option<&[f64]> {
        if let Some(lut) = self.folded.get(&index) {
            return Some(lut);
        }
        let offset = *self.offsets.get(index)?;
        self.chain
            .get(offset + 2..offset + 2 + self.chain[offset + 1] as usize)
    }
    pub(crate) fn shape(&self) -> (usize, usize) {
        (self.width, self.height)
    }
    pub(crate) fn can_spare(&self) -> bool {
        // slab policy accounts for two textures plus input/output staging.
        self.slab * 20 + self.columns + self.ordered + 2 * 1024 * 1024 <= self.budget
    }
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
        coalesce: bool,
        following_id: i32,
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
        // Two scratch arrays, a GL parameter texture and upload staging.
        let columns = if code == 101 {
            self.width * 4096
        } else {
            self.columns
        };
        let peak = if field {
            self.scan_peak.max(working.saturating_add(self.field_bytes))
        } else {
            self.scan_peak
        };
        // A single channel LUT around a forced CPU kernel doesn't warrant
        // a GPU round trip. Don't take a table from a longer GPU chain, or
        // cross an interactive checkpoint, a scan field or an alpha fence.
        let cpu_kernel = !gpu && matches!(code, 72 | 220 | 244 | 263);
        let join = coalesce && !field && self.fields == 0 && !pin;
        let absorb_head = join
            && cpu_kernel
            && self.first > 0
            && self.chain.len() == self.first
            && matches!(self.chain[0] as u32, 2 | 100);
        let absorb_tail = join
            && matches!(following_id, -1 | 20 | 72)
            && matches!(code, 2 | 100)
            && self.slab == 0
            && self.cpu_kernel;
        let can_gpu = gpu
            && !absorb_tail
            && peak.saturating_add(ordered).saturating_add(columns) <= self.budget
            && (code != 71 || self.edge >= 3061 || p.ends_with(&[-1., 2.]))
            && (code != 30 || self.edge >= 385)
            && (code != 213 || self.edge >= 518)
            && (code != 75 || self.edge >= 4081);
        let slab = if can_gpu {
            rectangle(
                self.width,
                self.height,
                self.edge,
                self.budget,
                ordered + columns + 2 * 1024 * 1024,
                point,
            )
        } else {
            0
        };
        if code == 101 && slab == 0 {
            return 0;
        }
        if !self.chain.is_empty()
            && ((slab != self.slab && !absorb_head)
                || slab == 0 && (pin || field && self.fields > 0))
        {
            return 0;
        }
        if field {
            self.fields += 1;
            self.field_bytes = self.field_bytes.saturating_add(field_bytes);
            self.scan_peak = peak
        }
        if pin {
            self.focus = Some(self.offsets.len());
        }
        self.offsets.push(self.chain.len());
        self.sealed = fence;
        self.cpu_kernel = cpu_kernel;
        self.columns = columns;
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
        let at = *self.offsets.get(index).ok_or("missing pass")?;
        if self.chain.get(at) != Some(&44.) {
            return Err("expected displacement".into());
        }
        let end = at + 2 + self.chain[at + 1] as usize;
        self.chain[at + 1] = values.len() as f64;
        self.chain.splice(at + 2..end, values.iter().copied());
        let new_end = at + 2 + values.len();
        for offset in &mut self.offsets[index + 1..] {
            *offset = *offset - end + new_end;
        }
        if index == 0 {
            self.first = new_end;
        }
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
        self.offsets.truncate(1);
        self.slab = 0
    }
    // Copy immutable input into linear memory once. Only publish new
    // output on success. No JS-side clone followed by mutable copy-back.
    pub fn run_pixels(
        &self,
        source: &js_sys::Uint8Array,
        field: &[u8],
        gates: &[u8],
    ) -> Result<js_sys::Uint8Array, JsValue> {
        if source.length() as usize != self.width * self.height * 4 {
            return Err("frame length".into());
        }
        let mut data = source.to_vec();
        self.execute(&mut data, field, gates)?;
        Ok(js_sys::Uint8Array::from(&data[..]))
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
    pub fn draw_plan(&mut self, modern: bool) -> Vec<u32> {
        // Return only indices into the JS metadata list. Descriptors and
        // combined LUTs stay in this segment until the final GPU draw.
        // The leading word points to the editable draw (or u32::MAX).
        let mut plan = vec![0];
        plan.extend(0..self.offsets.len() as u32);
        if !modern {
            plan[0] = u32::MAX;
            return plan;
        }
        if self.offsets.len() > 1 {
            self.fold_tables(&mut plan);
        }
        plan[0] = u32::MAX;
        if let Some(focus) = self.focus {
            if self.prefix(focus).is_some() {
                plan[0] = plan[1..].partition_point(|&start| start <= focus as u32) as u32 - 1;
            }
        }
        plan
    }
}
impl Segment {
    fn fold_tables(&mut self, plan: &mut Vec<u32>) {
        let mut items = &self.chain[..];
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
                    self.folded
                        .insert(start, t.iter().map(|&v| v as f64).collect());
                    plan[start + 2..=i].fill(u32::MAX);
                }
            }
            if done {
                break;
            }
            i += 1;
        }
        plan.retain(|&v| v != u32::MAX);
    }
}

// Compile a sequence of separable byte operators, including the existing
// integer boundary of each layer. No channel-independent representation
// exists for a coupled transform, so such a group must be split as before.
#[wasm_bindgen]
pub fn group_table(
    mut ops: &[f64],
    opacity: f64,
    mode: u32,
    masks: &[f64],
    width: usize,
) -> Option<Vec<f64>> {
    if mode > 20 || !(0.0..=1.0).contains(&opacity) || ops.is_empty() {
        return None;
    }
    let mut table = [0u8; 768];
    for (i, v) in table.iter_mut().enumerate() {
        *v = i as u8;
    }
    while !ops.is_empty() {
        let code = *ops.first()? as u32;
        let len = *ops.get(1)? as usize;
        let (p, rest) = ops.get(2..)?.split_at_checked(len)?;
        let super::Op::Table(t) = super::compile(code, p)? else {
            return None;
        };
        for (j, x) in table.iter_mut().enumerate() {
            *x = t[j / 256 * 256 + *x as usize];
        }
        ops = rest;
    }
    let values = table.map(f64::from);
    if masks.is_empty() {
        return wrapped_table(100, &values, opacity, mode);
    }
    if width == 0
        || width > 16384
        || masks.len() % 32 != 0
        || !masks.chunks_exact(32).all(|m| m[0] == 2. && m[7] == 0.)
    {
        return None;
    }
    // A horizontal gradient has the same coverage in every row. All
    // coverage, blend, opacity and byte rounding stay in the Rust compositor.
    let mut out = vec![width as f64, opacity, mode as f64];
    out.extend(values);
    out.extend_from_slice(masks);
    Some(out)
}

pub(crate) fn column_table(p: &[f64]) -> Option<Vec<u8>> {
    let w = *p.first()? as usize;
    if !(1..=16384).contains(&w) || p.len() < 771 {
        return None;
    }
    raster_core::batch::mask::horizontal_table(w, &p[771..], p[1], p[2] as u32, &p[3..771])
}
