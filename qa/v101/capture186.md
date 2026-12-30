# CAP186 · Rust execution and adaptive WebGL2

Local candidate on main `171a05ed405da1014240eb1120a994252239eb37`. [Evidence and per-effect counts](ledger186.json). CAP185 is the output reference. No native capture, fidelity change, graph migration, preset edit or historical golden update.

## Scope

- Rust `RenderSession` orders active nodes, stores wrapper and mask state, filters bypassed groups, tracks immutable pixel handles and handles prefix eviction and warm restoration. `Segment` owns pass descriptors, admission boundaries, working-set decisions, table composition and WASM execution. A warmed result can reuse a browser buffer without a linear-memory copy.
- Rust now samples Layer Mix mips, UV, Key and Despill on the stock compositor path, reads Paper Scan mip levels directly and computes mask coverage during composition. Range feather preserves premultiplied Float32 intermediates. Displacement binds decoded map state before execution or retry.
- WebGL2 adds Threshold Fill and integer-pitch mapped Grid Split, with exact channel-table composition including eligible opaque wrappers. Contiguous passes reuse a pair of textures. Crossing a WASM boundary still requires CPU access.
- The device policy uses coarse RAM or concurrency hints and GL limits, then accounts for frame area, intermediate tables and fields. The policy range is 32–512 MiB with allocation backoff. It cannot query free VRAM. Independent point chains may split into slabs when necessary. Neighbourhood or coordinate-dependent chains that cannot fit fall back at original dimensions. The worker's CPU stock retention is a different limit.
- Remaining host work includes graph validation/recursion, some descriptor construction, cache key serialization, draft preparation, palette and scan fields, Canvas drawing/text and the compatibility renderer. Unsupported transparent, historical, oversized or debug paths can use the reference. Full Rust ownership of every possible graph remains open.

## Regression

One serial workflow with one recovery. The initial browser test found the first differing prefix at transparent Threshold Edge. Rust classified unassociated RGB without the reference white matte. The correction blends the f32 luminance over white in f64 before comparing cuts. The edited 720×1200 fixture went from 90,441 differing bytes to zero. Eight alpha cases now cover both Fill and Edge with and without source blending.

Rust 11/11. Node 392/392, zero skipped before the correction. Both test files importing the pilot were checked again (6 tests), alongside Rust, build and WASM, then the failed browser test and downstream stages. Local workflow 27/27 steps covered, 32/32 tasks in `qa:full`, 905 fields with zero lost responses or instabilities. No hosted result for this uncommitted patch.

| CAP185 comparison | Verified |
| --- | --- |
| Reopen and palettes | 145/145 exact at 53×37 including Teal Original, 89/89 isolated stock slots with identical SHA and revision |
| Chrome Worker | 144/144 exact at 88×67, 14 execution profiles changed |
| Auto routes in this sample | 168 WebGL2 calls in 138 segments across 93 presets, 592 WASM calls, 17 WASM layout plus Canvas, 2 Canvas Text, 0 other JS reference calls. Previously 161 WebGL2 in 133 segments across 91 presets. |
| Additional checks | 308 Add comparisons including still bypass, 78 cache/mask cases, 50 blend/alpha cases, 13 draft checks, 25 device checks and context loss/recovery |
| Real web and offline downloads | 16/16 matching CAP185 pairs plus four matching large pairs, full preview and decoded RGBA |

## Device and timing

M3 Max, Chrome 159. Opaque input, uncached renders. Times below are warm medians of five samples, in ms. The first two rows use the archived app modules with matching WASM and new source locally. The other rows compare CAP185's recorded hardware run to this run. System load and driver caches may vary.

| 1920×1080 stack | CAP185 Auto | CAP186 Auto | CAP186 WASM |
| --- | ---: | ---: | ---: |
| RGB Gain → Threshold → Duotone | 85.8 | 13.6 | — |
| Same with Screen .62 on Gain and default Threshold | 101.3 | 12.3 | — |
| RGB Gain → LED → Cubify → Duotone | 13.5 | 11.5 | 37.8 |
| RGB Shift → VHS → Threshold | 273.5 | 256.1 | 250.8 |
| Gain → Camera Shake → Displacement → Duotone | 154.1 | 142.6 | 134.6 |

The first row went from two GPU round trips and one WASM pass to one GPU round trip. Logical frame transfers fell from 49,766,400 to 16,588,800 bytes. Five adjacent independent channel tables also ran in one hardware draw. Two mixed stacks remain faster with WASM alone. The worker cohort has more GPU segments overall because more operations are admitted.

| Final builds, single observations | Open to settled web / offline ms | Download web / offline ms |
| --- | ---: | ---: |
| Point chain, 3840×2160 | 516 / 480 | 486 / 441 |
| Point chain, 6000×4000 | 1,088 / 986 | 1,067 / 1,124 |
| With masked Gaussian and Screen, 3840×2160 | 1,480 / 1,666 | 775 / 740 |
| With masked Gaussian and Screen, 6000×4000 | 4,540 / 4,277 | 1,875 / 2,083 |

Downloads start at export confirmation with a settled image. The 24 MP comparison uses the archived JS engine directly since its file input limit was lower. Neither these observations nor the measurements on one device guarantee performance on every project.

At 24 MP the point chain used one slab, a 192,000,000-byte image pair and 192,000,000 bytes of upload plus readback. A separate render/Worker/encode run sampled peak Chrome process-tree RSS at 2,004,848 KiB. This sums shared pages and does not measure free VRAM. The mixed path used GPU → WASM Gaussian plus mask composition → GPU. Its offline WASM linear memory reached 385,220,608 bytes. An injected 32 MiB budget split 1811×1202 into two slabs with just two texture allocations. Forced failure on slab two replayed the original image in WASM and the next GPU render recovered. Spatial work that did not fit used WASM without an upload. Hardware testing is limited to this Mac.

## Reproduction

Build with the repository's pinned toolchain. Run `node tests/wasm156.js`, `node tests/chrome186.js`, `node tests/chrome184.js --measure --union` and `node tests/export162.js --finish186` with the retained local inputs. For the large Worker probe set `CAP186_RUN` to a new output directory and `CAP185_APP` to the archived CAP185 app directory including its generated module, then run `node tests/large186.js`. The local proof folder is `.private/cap186/`. The ledger records source locks, output digests, stack states and stage timings. Integration commands took 2,208 s including recovery. CAP185 hosted [run #92](https://github.com/nbinkg/Image-Processing-App/actions/runs/52722073040) hit the one-hour job limit during release checks. Hosted CI for CAP186 awaits push.
