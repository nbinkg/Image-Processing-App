# CAP181 · Adjustments to five still-image effects

Baseline `5e32b880b00f2a264280c934b999fd84c9357d59` · QA_PENDING · [ledger](ledger181.json) · [12 crops at 100%](../../.private/cap181/proof.png). Files under `.private` stay on the QA machine.

## Native solo

Mean absolute error is per RGB code, averaged over the unmarked area. The verdict also uses side-by-side inspection. No overall fidelity score.

| Operator | Evidence and scope | Verdict |
|---|---|---|
| #30 Dither | [P21 chart](../../.private/cap181/dither-proof/dither117-quant-dots.png) 943 → 92 differing pixels, 0.7391 → 0.0656. [Field](../../.private/cap181/dither-proof/dither115-field-dots.png) 533 → 348. [Independent portrait](../../.private/cap181/dither-proof/dither117-blind-dots.png) unchanged at 266 / 0.0482. | P21 NEAR. Gameboy and Oblique ROI_EXACT on tested inputs. Adaptive/Random HOLD. |
| #58 Risograph | [Dry plate D](../../.private/cap181/riso/D.png) 15.266 → 0.032, max 1. [Portrait](../../.private/cap181/riso/portrait.png) 0.077, local max 118. Default grain 1.451, edited 2.281. | D dry PASS. Grain NEAR. 30 other pigment labels have no verified paint values. |
| #60 Halftone Screen | [Cotton photo](../../.private/half181/slot137-56.png) current 73.75 / v3 24.35 / trial 16.05. Line117 chart 56.63 / 13.47 / 8.49. [Other cases](../../.private/half181/README.md). | HOLD. Angle and pitch explain part of the phase error. Trial still breaks up the collar and dark tones and lacks Raggedness. No renderer promotion. |
| #35 Grid Split | [Affine chart](../../.private/cap181/affine.png) 0.0403 and [photo](../../.private/cap181/affinePhoto.png) 0.0146, max 1. [Guide photo](../../.private/cap181/meshPhoto.png) 0.013, max 7. [Default photo](../../.private/cap181/gridPhoto.png) 13.498, max 227. | PASS uniform affine, NEAR guides. Default Variation 1 FAIL, visible tile content offsets. Random field, merge, hide and adaptive source models HOLD. |
| #66 Depth of Field | Add [chart](../../.private/cap181/dof.png) 9.090 → 0.0135, [fresh photo](../../.private/cap181/lockPhoto.png) 2.477 → 0.0015. [Compound](../../.private/cap181/lensPhoto.png) 0.0007, [annular](../../.private/cap181/annulusPhoto.png) 0.0033, [second held-out pupil](../../.private/cap181/pupilPhoto.png) 0.0056. All five photo outputs max 1. | PASS measured opaque photos and mask. Aperture debug NEAR, max 9 at contour. Unmeasured alpha, other combinations and full stacks remain unverified. |

Read the comparison sheets left to right as native, previous Raster and current Raster. #60 right is QA-only. #35 and #66 middle uses the previous Add look where old controls lack matching units. Only the default-to-default examples measure the old Add directly. The 12-row sheet shows P21 chart/portrait, Riso D/portrait, K/Cotton, affine chart/photo, random photo, compound DOF chart, annular photo and Screen DOF settings. Each crop is 224 × 124 with no scaling.

## Mechanisms and Inspector

- #30 v6 bounds the gamma-adjusted value after threshold offset before the weighted nearest-swatch search only for Clustered print / Perceptual. Zero strength and old revisions retain their previous outputs. Exposed step-to-pitch buttons and pattern IDs. Bayer retains the v5 backend contract.
- #58 fresh D black was #202020 instead of #000000. Fixed normalized registration pad travel to ±0.01 with 0.001 steps and upward Y. Five measured pigments, custom HEX and disabled-plate edits. No texture or mixer changes.
- #60 stages disabled inks, angle in half degrees, Gain up to 0.40, ink percentage, Y sign and shape order. Legacy units remain serialized. Seed at Raggedness 0 and full ink picker remain gaps.
- #35 v2 introduces Tiles beside Random and Mapped. Round tile counts per axis, shift then inverse rotate and stretch about each cell centre, bilinear mirrored edge sampling with alpha. Variation zero removes seeded placement. Signed stretches map to ratios through powers of two with opposite Y convention. The default varies offsets using a Raster approximation. Prior factory layouts keep their existing inputs. No inferred native random seed mapping.
- #66 v2 uses frame height for mask and variable pupil radius, a smooth radial weight raised to Falloff, spiral disc sampling, polygon envelope, feathered annulus, bilinear premultiplied sampling and independent linear channel highlighting. Add exposes 150 samples (10–1000), radius .35, falloff 2, strength .010, six blades and invert. A first short-side hypothesis failed on portrait. Tall impulse and mask fixed the dimension independently before lockPhoto. The hole impulse identified a partially transmitted sample at normalized radius sqrt(.45) with obstruction .7. The narrow smooth inner shoulder reduced max error 65 → 3 on hole and 103 → 2 on annulusTest before pupilPhoto. No claim of the vendor's exact formula. Historical pixel-radius data and its draft units are retained. Current v2 runs on CPU. At 480 × 640 the 600-sample case took 5.46 s in Node, so high sample counts remain expensive.

## Regression and acceptance

32 existing native receipts (13 Dither including Faded prefix pair and full, 13 Riso, 6 Halftone), 41 COMPLETE new solo receipts (#35 17, #66 24). Two additional export attempts, bands and power, stopped at EXPORT_REQUESTED and were excluded. Chart 480 × 320 y < 216, photo 480 × 640 y < 500 for group B. Input, output and state checks use the retained receipts. No new native full-stack certification.

50 slots / 46 distinct presets, including bypass. Three inputs × 55 graphs matched the old renderer on reopen. Stock membership, revisions and SHA unchanged for 89/89. Seven fresh output changes on these fixtures. Faded Copy and Bvel Wave use the scoped Dither change. Cyanotype, Old Painting, Radiant, Screen DOF and Bronze Vessel use corrected DOF fields from saved panel evidence. Bvel Wave's DOF instance is off. [Faded full](../../.private/cap181/dither-proof/faded143-full.png) 0.190207 → 0.189289, and its web/offline decoded hash matched the solo harness's full-stack render. No revision pinning or final-stack compensation.

75 final scoped tests passed in 9.69 s. Earlier 75-test run including the 837-instance contract passed in 124.52 s before the annulus shoulder refinement. Do not sum overlapping runs. The final consumer check took 52.76 s. 898 descriptors in 160 panel states passed in 8.41 s. Build 7.66 s. 28 Chrome PNGs, 14 matched web/offline pairs, Add/edit/reset/undo/save/reopen, and CPU / WASM / WebGL2 mixed checks passed in 70.52 s. #35 and #66 executed on CPU between accelerated #5 and #6. Screen DOF had nonopaque pixels. Preview pre-canvas RGBA matched the PNG, including alpha. Comparison of displayed pixels used premultiplied channels.

[CI #87 on the parent](https://github.com/nbinkg/Image-Processing-App/actions/runs/52666058108/job/162985814724) failed at Complete local outcome and release checks. Download of detailed logs returned HTTP 403. Substep unresolved. Full integration and CI on this uncommitted build remain pending.

## Local reproduction

Run with existing private inputs, archived baseline app/src under .private/cap181, and the matching toolchain. Do not fetch new images.

```sh
node qa/v101/dither181.mjs
node qa/v101/riso181.mjs
node qa/v101/half181.mjs
node qa/v101/replay181.mjs
node qa/v101/proof181.mjs
node --test --test-concurrency=1 tests/capture181*.test.js tests/v5.test.js tests/v6.test.js tests/v7.test.js tests/dither115.test.js tests/still.test.js tests/graph.test.js
node qa/v101/consumers175.mjs --group181
npm run build
node tests/export162.js --group181
node tests/panels5.js
```
