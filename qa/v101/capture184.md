# CAP184 · Rust/WASM and WebGL2 migration · QA_PENDING

**Decision.** Keep JS as the normal launch path. Use `?rasterBackend=auto` on the web build or local HTML for WebGL2 → WASM → JS, or `?rasterBackend=cpu184` to bypass WebGL2. The selector stays out of project files. This batch covers parts of the renderer. A default change still requires the complete integration gate.

The reference was the verified CAP183 output at `8b3a00eeb1f9a6d36c627f595ee0f4af9cb72031` (commit subject CAP182). [Ledger with per-ID counts, artifacts, hashes and measurements](ledger184.json). No new native captures or fidelity decisions. Existing Inspector, recipes, operator markers, golden files and 89 texture bindings remain unchanged.

## What ran

| Evidence | Result |
|---|---|
| Frozen CAP183 source → reopen on CPU184 | 145/145 exact RGBA and palette metadata on 53×37. All 144 factory graphs plus Teal Original, including Match and BridglandDamnman. |
| Chrome Worker, JS vs auto | 144/144 exact on 88×67, cold source replacement per preset. 779 operator calls across 71 IDs. 158 on WebGL2 (130 segments), 479 on WASM and 142 on JS. 88 graphs used GPU, 53 needed no JS operator, 9 used only JS operators. |
| Texture contracts | 89/89 exact on isolated layers. First comparison included 13 JS kernels. After adding the disc/key routes, those 13 were compared again on WASM. Host sampling and decoding remain. |
| Numerical and failure paths | 543 batch checks, 276 additional grading/curves/motion checks and 88 glow/vignette checks. 25 Chrome comparisons including forced post-draw failure, recovery, lost/restored context, source resize, nested group masks, cache A→B→A. Another 8/8 matched CAP183 without WebGL2, including partial alpha. |
| Browser downloads | Two incremental builds, 10 matched web/offline pairs each, 480×640. Verified downloaded PNGs, preview and decoded bytes. The first build matched CAP183's retained Adaptive, Faded Copy and Gameboy files by input, graph and RGBA on both targets. Final Adaptive matched CAP183 again. Polaroid and Echo also matched between builds. The new chain ran WebGL2 5/8 → WASM 0/1/23/25/68 → WebGL2 15/6 and matched both JS and CPU184. Reset, Undo, Save/Open and Add exercised in the real editor. |

Counts are incremental. After the first freeze the last five operators and the shared blur offset helper changed. Rechecked **54 affected graphs** on both Node and Chrome. All 54 matched their prior hashes on each platform. Unaffected evidence was retained. The ledger counts CPU reference calls minus residual JS and observed WebGL2 calls to exclude repeated WASM compositing records. Counts describe the exercised inputs and settings only.

## Paths and limits

- [Dispatcher](../../app/src/pilot.js) and [descriptors](../../app/src/migration.js) preserve layer boundaries, active WASM prefixes, fallback on unsupported inputs and atomic palette delivery. [Rust batch](../../rust/raster-core/src/batch.rs) handles 25 blend modes, group composition, tone, print, film, retro, glitch and sampling passes. [Polar tone](../../rust/raster-core/src/batch/polar_tone.rs) uses the same control tables for #0 v5 and #1 v3, preserving endpoint quantization before Strength and linear mixing before Amount encoding. [Motion and star](../../rust/raster-core/src/batch/motion.rs) keep tap order and saturation. Heavy stars stay on the progress-reporting path.
- Measured GPU IDs were 2, 3, 5, 6, 7, 8, 11, 14, 15, 30, 33, 47, 71 and 75. New paths include integer LED and Cubify shaders and reusable byte tables. Each hardware segment in the worker probe had one upload and one readback. Only Apple M3 Max Chrome was tested.
- JS still orchestrates graphs, masks, palette extraction, texture preparation, fonts, canvas drawing, drafts and some historical, translucent or high-memory branches. The worker used only JS kernels for IDs 19, 29, 34, 35, 36, 42, 43, 48, 49, 51, 52, 54, 58, 60, 63, 66, 73 and 74. Mixed coverage remains for 2, 3, 14, 20, 25, 30, 40, 61 and 72. No enabled worker calls for 22, 26, 37, 50, 53 and 69. Frame Drop remains disabled. Next priority is to separate archived paths from eligible current work in the remaining 142 calls.
- [CI 90](https://github.com/nbinkg/Image-Processing-App/actions/runs/52689820541) failed at the WASM Dither backend assertion. Reproduced the CPU dispatch locally. Custom Bayer four-swatch v7/v8 shares the proven v5 path, while Adaptive has its own extraction. Updated eligibility and kept the assertion. The local pilot suite passed including 152 neighborhood, 81 scan and 122 noise/ordered checks. The hosted run remains failed on the baseline. No hosted candidate was submitted.

## Representative timing

First freeze, unchanged benchmark graphs, M3 Max Chrome, 1920×1080 opaque, no prefix cache or encode. One initial timed call after correctness checks and five measured calls per path. Values in ms, p50 / p95, with p95 the maximum of five.

| Chain | JS | WASM | Auto |
|---|---:|---:|---:|
| RGB Gain → LED → Cubify → Duotone | 1052.8 / 1084.5 | 35.4 / 36.2 | 9.5 / 10.3 GPU |
| RGB Shift → VHS → Threshold | 593.8 / 608.5 | 240.7 / 241.7 | 240.7 / 242.1 WASM |

Each accelerated chain transferred 16,588,800 image bytes. No catalog-wide speed claim. Builds took 8.88 and 7.78 s. First Node comparison took 23.94 s, Chrome with timing and Worker union 52.12 s. Affected replays took 10.94 and 11.12 s. Final downloads took 61.44 s. The first download run resumed from verified hashes after fixing the test URL reset and selected-layer WASM split expectation. Rust core tests 10/10 and scoped historical tests 14/14 passed on the first freeze. Final Rust additions compiled to WASM and were exercised by the targeted comparisons. Full release QA and production default switch remain pending.

## Reproduction and local proof

Build with `npm run build`. The final offline artifact is 98,251,067 bytes (+119,271 vs baseline), WASM 170,852 bytes. Keep local references outside distribution. The release checks remain intact.

- `node tests/wasm156.js` for existing and CAP184 numerical contracts. `node tests/chrome184.js --union --measure` for the Worker and hardware probes. Use `--delta` alone to scope to the final affected set.
- Extract `git archive 8b3a00e app/src` into a clean local `.private/cap184` baseline directory for [consumer checks](consumers184.mjs). Run `node qa/v101/consumers184.mjs` or use `--textures`, `--remaining` or `--delta` as appropriate.
- `node tests/export162.js --finish184` uses the retained local photo. [Final downloads](../../.private/cap184/final/downloads.json), [affected Worker records](../../.private/cap184/delta-chrome.json), [frozen baseline comparison](../../.private/cap184/first-consumer.json), [affected Node comparisons](../../.private/cap184/delta.json), [no WebGL2](../../.private/cap184/escape.json), [final build lock](../../.private/cap184/freeze.sha).
