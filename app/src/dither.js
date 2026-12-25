// CAP115 • editable RGB8 numeric settings, in panel order (two readbacks).
// A smaller count selects the first N swatches, without resampling stops.
export const namedInks = {
  Elevate:
    "201a0b fcfae2 492910 a9220f 2b347c f4b38a fce76e 2b7409 080000 6a94ab d0ca40 234309 ac3cc6 510711 351757 47c1d1 cc3d1d 82e063",
  Primaries:
    "000000 ffffff c40000 000075 ffff8a 6f207a f8c2f7 22531a ff8800 40321e 485ca4 87d255 e065de 5c373f dbd21a 417bf9 ec945d 41f4ac",
  Imperial:
    "c43b0c 79b8bc 7e23a8 d63f41 6082ae 863a7c 559de1 35778c 5ebe65 2d898e ae5994 e2f3fe 09ffdb 7cbb68 f23472 edc35f b027c3 1f3117",
  Galaxy:
    "0d3677 d2ebf0 763a70 f9d2f4 242440 cd20cd c5c565 b17633 554d28 2e337a fefde9 181823 bda833 c866c4 914343 f4ee97 7f1272 f9e8f8",
  Ocean:
    "29a1ff 06080c e7f5ff cbe3fb a1c9e3 58bcff 008fd3 3c9a76 bbb189 62aeb0 5c7c50 2270a2 343a26 3b5739 128458 09616b ae9a6c 004c74",
  Sepia:
    "301a1a d9cbc0 683737 b39076 3f0c03 1d1919 64543c 9e8c72 f3ebe3 7d3a0e 59332c f0c592 312a28 f5eadc 493826 bfb59b 57431d aa8656",
  Neon: "a101a9 a9a0f3 2c1a5e 8f269c 69ba2d faa5cc c5967b feb180 51e00f 26c6c6 9ffd5d bd1870 2e1e2d 9249a0 eaf0c8 dd5bdd 9f73d5 cac63e",
  Monochrome:
    "000000 ffffff 4b4b4b a5a5a5 0f0f0f 969696 f0f0f0 b4b4b4 696969 1e1e1e e1e1e1 c3c3c3 5a5a5a 878787 2d2d2d d2d2d2 3c3c3c 787878",
  Wildberry:
    "e7bc66 f96226 82ded0 c8b983 96192d 7aa8d5 a503d1 3f066f 57043a de8786 db516a 738199 2b2937 9152b4 f8d5b9 fc34c7 fe7e9e 7812d6",
  Crystals:
    "a0d5c2 054b9c 013faf bff698 52a297 d12b4c 4319aa ea11a7 cb9045 fb7198 370107 107679 24243d eaeacf 492a4d 555173 ab449e d3d673",
  Faded:
    "94ac7b 50dca1 bc212a 1e99a3 7c3a65 b58309 e61bf9 68c846 52caeb 86f486 b70465 9acfa1 a45998 021e70 022a6c 1eb149 c8f6e3 d47703",
  Sunny:
    "9b656c a201ef a30528 19248d d9eb89 96c6c5 9b1d2f 053646 6f6cf1 ec23ec 1332a2 36104a 3d967f 342b37 f0f2a7 8c2343 eadb77 815799",
};

// Only indices with isolated PNGs. Raster exposes spacing in pixels.
const screens = {
  0: "Random",
  1: "Bayer 16",
  3: "Oblique",
  5: "Bayer",
  6: "Bayer 8",
  17: "Checker",
  21: "Staggered dots",
};
export function ditherStep(params) {
  return [1, 2, 3, 4].includes(params.Scale)
    ? { ...params, Scale: 2 ** (params.Scale - 1) }
    : params;
}
export function ditherSettings(params, observed) {
  if (!observed) return params;
  const out = { ...params };
  if (observed.pattern in screens) out.Pattern = screens[observed.pattern];
  const metric = ["RGB", "Perceptual", "OKLab"][observed.distance];
  if (metric) out.Distance = metric;
  return ditherStep(out);
}
