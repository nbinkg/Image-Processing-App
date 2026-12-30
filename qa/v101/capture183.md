# CAP183 · QA_PENDING

Baseline 9c5d6f1. [Evidence and affected graphs](ledger183.json) · [1:1 crops](../../.private/cap183/proof.png) · [Ink control pairs](../../.private/cap183/grain.png). Native files stay private. In the three-column crops, read Effect.app, CAP182 and CAP183 from left to right. Each native comparison uses the same source at the export dimensions and excludes the watermark. Scores are RGB MAE in byte units unless specified. Each verdict applies only to the measured state.

| Effect and measured state | CAP182 → CAP183 | Assessment |
|---|---|---|
| #60 K-only, Line 117, 0°, roughness .43 | [Chart](../../.private/cap183/screen52.png) 10.65 → 5.09, [photo](../../.private/cap183/screenphoto.png) 14.81 → 7.69 | NEAR. Much less broken ink, visible differences at thin transitions. |
| #60 K-only, Round 200, 45°, roughness .60 | [Chart](../../.private/cap183/proberough.png) 21.08 → 9.07, [Cotton](../../.private/cap183/screen56.png) 20.87 → 6.94 | NEAR. Correct roughness inactivity, dot interiors still differ at 1:1. |
| #35 Edges, variation 1, noise 0 | [Chart](../../.private/cap183/grid182-edge.png) 0.0217, max 1. [Independent photo](../../.private/cap183/grid183-edgePhoto.png) 0.0194, max 3 | PASS at measured settings. The middle column is Lightness, the old default. Edges was unavailable. |
| #35 default | [Photo](../../.private/cap183/grid181-gridPhoto.png) 11.17 → 11.17 | HOLD. Tile placement visibly differs. Seed, noise phase, merge and hide behavior remain unverified. |
| #30 Adaptive 8, Random, OKLab, Step 2, Strength 2, Gamma 1.6 | [432×576 portrait](../../.private/cap183/count-blind.png) 8×8 block error 8.96 → 4.15. [512² chart](../../.private/cap183/count-full.png) 4.16 → 4.09. | PASS ordered swatches on these images. Random phase differs. |
| #30 independent checks after freeze | [480×600](../../.private/cap183/count-independent.png) 3.49 → 3.49, [480×640](../../.private/cap183/count-second.png) 4.136 → 4.135 | First image NEAR, one green byte (#324045 vs #323f45). The second matches all eight swatches. No visible palette split on either. |
| #58 Risograph v4 | [Control response](../../.private/cap183/grain.png) | Nam's grain approval retained. Both controls respond. No pigment or kernel edits. |

## What changed

- **Halftone v5.** A fixed distance ramp and unconditional roughness disturbed fine screens. Two distinct native Round 200 captures at 480×640 with roughness 0 and .60 have the same PNG SHA 449d3cac… . Reversible preview sweeps bracket the last responsive frequency at 48/320, 77/512 and 96/640. Raster uses a rounded cutoff and a clipped interval of area ranks computed from the local slope for fine K-only Round and Line. This is a bounded approximation. The coarse trial worsened the rough reference, so v5 keeps v4 coverage at coarse pitch. Coarse, CMYK and saved revisions stay on their prior paths. The only fresh pixel deltas across the three regression inputs were Line Halftone and Cotton Halftone.
- **Grid Split v3.** Added Edges to Transform Source. One-pixel bars exposed centered Rec.709 differences at 8 px for 40 px tiles and 4 px for 20 px tiles. Compute and quantize gradient magnitude before interpolating the 4×4 tile samples. Fixed 8 px spacing on the 20 px fixture gave MAE 3.155, versus 0.007 using one fifth of the tile. All six measured opaque charts max 1. Fractional and non-square footprints remain extrapolations. Existing presets keep their saved source.
- **Dither v8.** On the portrait, 271 opaque sampled channels above mid-gray at exact half-codes rounded down in the local Chrome 64² readback. Always rounding up changed which box split at eight colors. Use centered half-code handling only for opaque Adaptive samples in the existing calibrated range, with a separate cache key. All 28 ordered swatch readbacks now match across the chart and portrait. The portrait's changed-neighbor fraction is 41.35% native, 46.88% before and 41.18% after. No random-seed or pattern changes. Blue Steel, PS1 and Nokia 3310 select Adaptive. Fresh output depends on their actual input to Dither. No changes measured on their small regression fixtures. P21 remains NEAR. Rechecking the Crystals chart, field and portrait found 92/348/266 flips, with weighted distances to the first two candidates within 0.13 units on the flips. Rounding the screen to 8-bit made this worse at 103/737/384. No retune.
- **Risograph control checks.** Columns are native A/B then Raster A/B. Top pair uses only plate A and Grain 1, Contrast 1 → 1.5. Response RMS 3.064 / 3.087, cosine .988. Bottom uses only D and Grain 0 → 1. Response RMS 21.171 / 21.251, cosine .641. Both preserve alpha. The D response has similar strength with different local grain positions. Three CAP120 receipts and one new D-only receipt, source 499b56ae…, y < 416.

## Regression and acceptance

[CI #89](https://github.com/nbinkg/Image-Processing-App/actions/runs/52683778385) failed at npm test on the baseline. The hosted log was incomplete. Two local historical fixtures were accidentally using the new Add path. The phase test counted paper grain with ink (32.69–64.73). Reconstructing the original unmarked screen gives 15.76–21.96 inside the original 8–24 bound. Old portrait pitch remains 12/6/12. A separate current test expects 18/9/18 from height. Golden files and production history are unchanged.

12 new and 28 reused native PNG cases, including identical outputs at distinct settings. 33 comparison rows plus two control pairs and three additional P21 diagnostics. The extra 28 palette readings are existing UI records. There is no new native full-preset acceptance. Local regression checked 44 slots in 41 presets, 50 graphs including protected looks and originals, 150 historical and 150 fresh open/render checks, and all 89 approved texture bindings. Actual Chrome downloads matched across web and offline on all 14 pairs. The mixed path used JS, WASM and WebGL2 around CPU fallback. The three edited effects retain the current backend policy. Inspector checks passed 900 descriptors on 161 panels, 192 inputs and 113 options, including the new Edges choice.

The local npm test run took 320.44 s and passed 391/392, including 77 Add/Reset and 837 slot contracts. Its sole failure was an obsolete v7 expectation in dither115.test.js. Only the expected current marker changed to v8, keeping the Archived v5 assertion. The file passed 5/5 after correction, followed by a combined targeted run of 44/44 in 4.64 s. No second full run. Local logs [unit](../../.private/cap183/test.log) and [targeted](../../.private/cap183/final.log).

Build 8.46 s, replay 11.26 s, consumer union 47.65 s, web/offline 72.45 s. Official full release gate pending. No hosted rerun on this local candidate.

## Targeted reproduction

Use the retained private manifests and CAP182 panel readbacks, with 9c5d6f1 app/src archived in .private/cap183/app/src. The distribution build requires no private receipts.

```sh
node qa/v101/replay182.mjs --group183
node qa/v101/dither183.mjs
node qa/v101/grain183.mjs
node qa/v101/consumers175.mjs --group183
node --test --test-concurrency=1 tests/{capture183,round3,v4,dither115,capture181dither,capture182}.test.js
node tests/export162.js --group183
```
