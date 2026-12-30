# CAP182 · Print and Grid Split

Local review from `c5a0265c2e30795aee7b703550f24cdfd2c21e8e`. [Ledger](ledger182.json) · [Native, CAP181, CAP182 at 1:1](../../.private/cap182/proof.png). Images and original manifests remain private. The table uses RGB MAE per channel outside the watermark except where labelled block8, which compares mean colors in corresponding 8×8 regions. Verdicts apply to the indicated states.

| Native scope | Evidence | Decision |
|---|---|---|
| #30 Adaptive v7 | [512², 8 colors](../../.private/cap182/count-full.png) block8 26.43 → 4.16. [480×640, 8](../../.private/cap182/count-photo.png) 8.65 → 3.98 and [12](../../.private/cap182/count-photo12.png) 8.80 → 7.20. Both photo palettes match in hex and order. | PASS photo swatches. Random grain NEAR. [432×576, 8](../../.private/cap182/count-blind.png) HOLD. The shirt is still lighter. The last split differs by up to 70 codes. |
| #58 dry ink | Eight four-plate ramps plus [A](../../.private/cap182/proof182-0.png) and [B](../../.private/cap182/proof182-1.png) on independent photo. Photo MAE 0.00556 and 0.03289. All ten max 1. | PASS measured mixtures. [Riso Print on native prefix](../../.private/cap182/riso-print.png) 1.76266 → 0.57631, max 106. Grain NEAR. |
| #60 K-only v4 | [Line 117 chart](../../.private/cap182/screen52.png) 56.63 → 10.65, [independent photo](../../.private/cap182/screenphoto.png) 56.80 → 14.81. [Round 200 Cotton](../../.private/cap182/screen56.png) 73.75 → 20.87. | PASS measured orientation and pitch. Line NEAR, edges break up too much. Cotton HOLD, darker dots and missing intermediate tones remain visible. CMYK, Archived and other shapes retain the earlier renderer. |
| #35 Tiles v3 | At noise zero, Lightness compound [chart](../../.private/cap182/grid182-transform.png) 1.928 → 0.032 and [photo](../../.private/cap182/grid182-transformPhoto.png) 5.084 → 0.013, max 1. Saturation [chart](../../.private/cap182/grid182-sat.png) 18.51 → 0.022 and [photo](../../.private/cap182/grid182-satPhoto.png) 12.93 → 0.010, max 3. | PASS at measured noise-zero states. [Default photo](../../.private/cap182/grid181-gridPhoto.png) 13.498 → 11.173, max 219. FAIL on exact placement. Seeded noise remains approximate. Edges, merge and hide HOLD. |

## Mechanisms and limits

- Adaptive previously changed extractor at 2, 4 and 18. Apply the existing ordered 64² input sampler for all counts 2–18 on eligible images, retaining earlier paths for small inputs, Indexed and Luma. Keep cache keys separate across revisions. 27 of 28 additional panel readings agree within one code across the full ordered palette. One portrait splits the wrong cluster. P21 remains at CAP181 NEAR.
- Only five dry ink IDs were linked to measured colors. Varying one ink per ramp on white separates its slope from the product of the three constant contributions. Two previously known colors cross-check the inversion. 30 more colors now resolve by measured ID, with the same named picker for the screen inks. Where a pigment was unavailable, the middle chart column is the prior available fallback. The native Riso Print prefix isolates the actual factory change. No grain kernel change.
- The old cell integrator kept translated marks at equal coverage and drew Line vertically at 0°. The native [translated marks](../../.private/cap182/screenmarks.png) distinguish phase. Use the projected cell coordinates, invert a softened distance footprint for each tone and separate edge perturbation from solid ink texture. On marks shifted by 0 and 2 px the local red minima were 0/0 previously, 251/227 now, and 241/90 native. Exact subcell response remains unresolved. Two current factory slots now carry the measured CAP137 inks, seed 0, 300% ink limit and roughness .43/.60. No color adjustment after the operator.
- Grid transforms used one central luminance or random offsets. Measured displacements on the test tiles support 4×4 bilinear samples of the rounded source signal. Compute HSV saturation before filtering. The Inspector exposes the source, noise amount and noise scale. The random field remains a Raster approximation. No substitute for an unverified native Edges transfer was admitted.

## Verification

24 new native PNGs (4 Dither, 10 ink, 8 Grid including one Edges discriminator, 2 screen), 18 reused (4 Grid, 12 screen, two Riso prefix images). 40 comparison rows, plus the Riso input and the unresolved Edges diagnostic. No new native full-preset verdicts.

CI #87 reproduced locally. The probe entered 100.8° from a ±180° storage interval into the current ±90° RotateZ panel. It now tests the same 78% position in panel travel, 50.4°, with exact readback, PNG and Undo. Signed Y, log stretch, percent ink and the sample slider also use displayed units. Historical Grid and registration checks now specify the original layout and carbon ink. Bronze Vessel's historical lens was reconstructed from `9c9d1d9` slot `s79717b6f1aa7` before checking its existing hashes. No golden was regenerated.

Consumer comparison against archived CAP181 source took 44.57 s. 44 slots in 41 affected groups plus nine protected checks, with three inputs per graph. All 150 old project comparisons were RGBA exact on reopen. 89/89 approved texture bindings retained their slot, revision and SHA. The ten fresh changes were Riso Print, Pencil Drawing, Star Confetti, Gritty Risograph, Washed Green, Heatwave, A Kind of Blue and Wet Paper from pigment identity, plus Line Halftone and Cotton Halftone from the K screen and measured panel state. Echo, Faded, Gameboy, Pink, Paper Towel, Crumpled and the three Teal paths did not change on these inputs.

Real Inspector checks covered 900 descriptors in 161 panel states (8.44 s). Scoped active6 on IDs 30/35/40/52/58/60/66 passed 192/192 inputs (14.22 s) and 112/112 options (9.48 s). The 77 Add/Reset and 837 isolated slot contract passed in 112.66 s. The separate CPU dispatch test exposed an Adaptive flag reported on Custom even though RGBA matched. Scoped that flag to Adaptive and reran the failed test unchanged. This metadata correction followed the union and active6 runs. Browser exports and scoped Node checks were repeated on the rebuilt artifact.

## Local replay

Use a private copy of the exact CAP181 app/src in `.private/cap182/app/src` (`git archive c5a0265 app/src` extracted there), the original private capture folders and the normal build toolchain. The renderer never reads these QA inputs during a build.

```sh
node qa/v101/replay182.mjs
node qa/v101/consumers175.mjs --group182
node --test tests/capture182.test.js
node tests/export162.js --group182
```

[CI #87](https://github.com/nbinkg/Image-Processing-App/actions/runs/52666058108) failed in the combined release stage. [CI #88](https://github.com/nbinkg/Image-Processing-App/actions/runs/52674200526) failed during npm test. Hosted logs were inaccessible. The reproductions above are local. Full release QA and hosted verification of the working tree remain pending.

Final frozen candidate · QA_PENDING. Build 7.49 s. All 118 scoped Node tests passed in 12.97 s without skips. 14 Chrome web/offline PNG pairs matched by decoded RGBA in 71.86 s, including Add, edit, reset, Undo, Save/Open and mixed CPU between WASM or WebGL2 segments. Replay 9.01 s including setup, all 40 records and the crop sheet reproduced unchanged. Raster.html is 98,130,605 bytes with SHA-256 `e5b934a258418a278a25f9fd7d6c9236163a8711aa9b3d8274d0c90c028bc2a9`. The JS default is unchanged.
