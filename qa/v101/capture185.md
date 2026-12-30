# CAP185 · Local production routing

Raster starts with **auto** in the web build and the single-file HTML. The Worker selects WebGL2 per eligible segment, falls back to Rust/WASM and retains JS for reference and compatibility. No backend field is written to projects. Explicit **?rasterBackend=js** selects the reference and **?rasterBackend=cpu184** bypasses WebGL2. Local candidate based on 5bf3ad3. [Measurements, per-ID counts and gate receipts](ledger185.json). Hosted CI pending a user push.

## Measured scope

| Check | Result |
|---|---|
| Frozen CAP183 8b3a00e → reopen on cpu184 | 145/145, exact RGBA and palette metadata on 53×37. Includes all 144 factories and Teal Original. |
| Isolated texture consumers | 89/89 exact, unchanged slot/revision/stock checks. |
| Chrome Worker on Apple M3 Max | 144/144 exact JS vs auto on 88×67. Digest also matches CAP184. Routes changed for 111 graphs. |
| Dispatch | 779 effect calls across 71 IDs. 161 WebGL2 calls in 133 segments on 91 graphs, 599 WASM, 17 WASM layout plus Canvas, 2 Canvas Text, 0 other reference calls in this sample. Composite-only calls excluded from kernel counts. |
| Add fixtures | 308/308 outputs matched on four sizes. On 93×57, 72 had WASM-only profiles, three used WASM layout and Canvas, Text used Canvas plus WASM composite and Frame Drop was identity. |
| Device behavior | Mixed chains, forced failure and retry, context loss and restoration verified on this device. |
| Browser downloads | 16 web/offline pairs at 480×640, MIME, dimensions, decoded RGBA and preview. 10 pairs matched preexisting CAP184 input and graph hashes. Includes explicit JS/WASM/default comparison. |
| Numerical checks | 1,203 additional WASM executions across 29 IDs, no observed mismatch. Checked transparent Perspective boundary and all 12 Crystal stones. |

The new route set includes legacy grain and paper, scan and procedural surfaces, grid and camera transforms, glass, depth, print, ordered and resolved palettes, and JPEG processing. JS still owns graph traversal, cache, some parameter and table generation, palette extraction, mask preparation and asset I/O. Canvas preserves browser glyphs, paths and sprites. The measured browser calls include ASCII (7), Scatter (8), Blob Tracker (2) and Text (2). Frame Drop is a still identity. Opaque-only branches reject unsupported alpha. Unknown or unsupported revisions, proxy paths, unsupported combinations, oversized images and unavailable devices can still use the JS reference. The executor cap is 12 × 1024² pixels, with a 96 MiB GPU admission budget. No claim of universal acceleration, new native visual approval or coverage of every device. Native captures 0.

## Local integration

[CI 91](https://github.com/nbinkg/Image-Processing-App/actions/runs/52700758861) failed on Polaroid Transfer. Reproduced at factory7.js line 149. Wheels is polar metadata in Color Grading v5. The check now validates its CAP179 origin, angle, radius, control type and the computed HEX. The Archived Sampling check accepts the verified Bilinear field on revisions 2 and 3. Factory passed 220 IDs. No golden or preset edits.

The 27 workflow commands were covered locally in sequence including 10 Rust and 392 Node tests (0 skipped), build, actual browser/offline 720×1200 downloads, keyboard editing, undo, reopening, batch, assets, and release checks. Total recorded work 2177.5 s, excluding the interrupted attempt and downtime. During qa:full the parent stopped after 22 receipted tasks. The 256 unreceipted outputs were isolated. Standard --resume refused a changed shell environment. The continuation verified the receipt chain, output snapshot and source/input/artifact/config hashes, and restarted at outcome4. All 256 outputs were identical to the interrupted attempt. After the two holdouts the draft test failed before shader creation because current Grid Split and iris DOF do not enter the old shader. tests/gpu6.js now checks modern fallback separately and exercises unmarked shader fixtures, including failure, loss and recovery. All nine historical draft comparisons had maximum RGB error 1 and zero alpha error within the original gate. The last seven tasks restarted at gpu6 with only that test changed. The three receipt chains cover 32 tasks on identical production source and artifacts. Receipt showed a Node vs Chrome difference on both holdouts. Browser raw preview, canvas and download agreed for all 17 cases per run. Reopened CAP183 HTML by verified SHA in Chrome. Receipt decoded hashes matched CAP185 exactly for both tidal4 and kite6. See [two paired exports](../../.private/cap185/receipt.log). This is a split local verification. Remote CI has not run on these edits.

## Performance

Chrome on M3 Max, 1920×1080 opaque, no cache or encoding. Times in ms, p50 / p95 of five timed renders after an initial measurement. p95 is the sample maximum.

| Graph | JS | WASM | Auto | Auto route |
|---|---:|---:|---:|---|
| RGB Gain → LED screen → Cubify → Duotone | 1211.4 / 1246.0 | 44.4 / 44.6 | 13.5 / 14.4 | WebGL2:8/33/47/15 |
| RGB Shift → VHS → Threshold | 679.2 / 688.9 | 270.5 / 274.0 | 273.5 / 276.2 | WASM:40/28/13 |
| RGB Gain → Camera shake → Displacement → Duotone | 1037.4 / 1091.2 | 139.1 / 140.2 | 154.1 / 160.3 | WebGL2:8 → WASM:63/44 → WebGL2:15 |

The projected chain crossed the backend boundary twice. Auto moved 49,766,400 image bytes and cost 15.0 ms more at median than WASM alone. These are graph-specific measurements. The separate release check compared cold/warm hashes on seven 4K JS cases. It does not measure auto throughput.

Offline HTML 98,332,726 bytes (+81,659). WASM 222,169 bytes. Web and offline built together. Source and artifact hashes in ledger.

Reproduce with npm run build, node tests/wasm156.js, node tests/chrome184.js --union --measure, and node tests/export162.js --finish185 (local photo required). [Frozen historical check](consumers184.mjs) uses a verified CAP183 archive. CAP185 redirected its JSON output to .private/cap185 to preserve CAP184 proofs. [Local PNG receipt](../../.private/cap185/final/downloads.json) · [Worker traces](../../.private/cap185/worker.out) · [Workflow timings](../../.private/cap185/timing.tsv).
