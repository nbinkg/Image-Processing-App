import { approved168, mix168, revisions168 } from "./operators/approved168.js";
import { priorPortra } from "./operators/contract.js";
import { historicalEcho } from "../scripts/capture/historicalEcho.js";
import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { checkCatalog, inputs, sha, reopen } from "./operators/contract.js";
import { checkAssets, checkBuiltins } from "./operators/assets.js";
import { layer, graph, pack, unpack, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import baseline from "../qa/v101/operators/baseline.json" with { type: "json" };

test("77 Add + Reset and 837 isolated slots, including disabled instances and all three originals", () => {
  const { slots, groups } = checkCatalog();
  const exceptions = new Set(["sf093818192a0"]);
  assert.equal(new Set(slots.map((s) => s.slot)).size, 837);
  for (const s of slots) {
    assert.equal(s.mapping, "OK", s.slot);
    assert.equal(!!s.runtime, s.id !== 37, s.slot);
    if (s.runtime) assert.equal(s.runtime.id, s.id);
    if (s.id === 30 && s.archived) {
      assert.equal(s.marker, "5");
      assert.equal(s.add, "8");
    } else if (s.id === 60 && s.archived) {
      assert.equal(s.marker, "-");
      assert.equal(s.add, "5");
    } else if ([25, 40].includes(s.id) && s.archived) {
      assert.equal(s.marker, "-");
      assert.equal(s.add, "2");
    } else if (!s.ref.startsWith("raster:") && !exceptions.has(s.slot)) {
      assert.equal(s.marker, s.add, s.slot);
      assert.ok(
        s.pairs.every((p) => !p.drift),
        s.slot,
      );
    }
  }
  const materials = slots.filter((s) => s.material);
  const stock = slots.filter((s) => s.id === 75 && s.role === "Scan");
  assert.equal(stock.length, 33 + mix168.length);
  assert.ok(
    stock.every(
      (s) =>
        s.marker ===
          (s.slot === "seb5bbc590072" ? "9" : revisions168.has(s.slot)
            ? String(revisions168.get(s.slot))
            : s.slot === "s9a1bf33b0ea6"
              ? "7"
              : s.slot === "s300d48466bd9"
                ? "5"
                : [
                      "s3a9ff7c68b9e",
                      "s189308326316",
                      "s4f5c52f94d06",
                      "sda3843f191c6",
                      "s7f326426295c",
                      "s03bc3ff741c0",
                      "se8a5d6a0c0b5",
                      "sfe64fc39cff8",
                      "s1e4c90fa61a6",
                    ].includes(s.slot)
                  ? "6"
                  : "4") && !s.material,
    ),
  );
  const addedMaps = new Map(
    approved168
      .filter(([, id]) => id !== 75)
      .map(([slot, id, v]) => [slot, [id, String(v)]]),
  );
  const maps = slots.filter((s) => s.id === 44 && s.role === "Scan");
  assert.deepEqual(
    maps.filter((s) => !addedMaps.has(s.slot)).map((s) => [s.slot, s.marker]),
    [
      ["se085599ffd45", "2"],
      ["s38304f0343e4", "3"],
      ["s3207fa3e0702", "3"],
      ["s2dadd61d5e41", "3"],
      ["sb044ed4a92ee", "3"],
      ["sa7e8409e4a14", "3"],
      ["s295f26f0fde5", "3"],
    ],
  );
  const textures = slots.filter((s) => s.id === 65 && s.role === "Scan");
  assert.deepEqual(
    textures
      .filter((s) => !addedMaps.has(s.slot))
      .map((s) => [s.slot, s.marker]),
    [["s96e88dbc3534", "3"], ["s108252eb76d4", "6"], ["sa3ac21c67c9d", "5"]],
  );
  assert.deepEqual(
    new Map(
      [...maps, ...textures]
        .filter((s) => addedMaps.has(s.slot))
        .map((s) => [s.slot, [s.id, s.marker]]),
    ),
    addedMaps,
  );
  assert.equal(
    materials.length + stock.length + maps.length + textures.length,
    95,
  );
  // CAP155, CAP161, CAP163, CAP165 and CAP166 replaced the last substitutes in these presets.
  for (const ref of [
    "preset:cyanotype",
    "preset:thin paper print",
    "preset:folded paper",
    "preset:pencil drawing",
    "preset:pastel",
    "preset:gritty risograph",
    "preset:dot matrix",
    "preset:smudged scan",
    "preset:receipt scans",
  ])
    assert.ok(!materials.some((s) => s.ref === ref));
  assert.deepEqual(materials.map(s => s.slot).sort(), [
    "sf093818192a0","s6e8393160db1",
    "s426381075428","s4fe4428ccb2e","s6ca682d859dc","s15ae2f177e0b"
  ].sort());
  assert.equal(
    new Set([...materials, ...stock, ...maps, ...textures].map((s) => s.ref)).size,
    50,
  );
  for (const ref of [
    "preset:echo",
    "preset:teal and peach",
    "teal:original",
    "raster:bridglanddamnman",
  ]) {
    const current = groups.find((g) => g.ref === ref);
    assert.ok(current, ref);
    let historical = current;
    // Preserve the original golden for saved graphs. Fresh Echo and
    // Teal have separate revision checks above.
    if (["preset:echo", "preset:teal and peach"].includes(ref)) {
      const n = resolveFactory(ref).node;
      const saved =
        ref === "preset:echo" ? historicalEcho(n) : structuredClone(n);
      if (ref === "preset:teal and peach")
        delete priorPortra(saved).layers.find((l) => l.id === 61)
          .operatorVersion;
      if (ref === "preset:teal and peach")
        delete saved.layers.find((l) => l.id === 72).operatorVersion;
      const g = reopen(graph([saved]));
      historical = {
        ...current,
        rgba: inputs.map((src) => sha(render(src, g).data)),
      };
    }
    assert.deepEqual(
      historical,
      baseline.groups.find((g) => g.ref === ref),
    );
  }
});
test("all five scan consumers relink, switch, reshape and restore. Non-image modes ignore stale links", () => {
  const rows = checkAssets();
  assert.equal(rows.length, 38);
  assert.deepEqual(
    rows.filter((r) => r.cacheStale).map((r) => r.id),
    [],
  );
  assert.equal(checkBuiltins().length, 45);
});
test("actual CPU dispatch honors scoped modes and mixed legacy wrappers, archive is descriptive", () => {
  const probe = (node) => {
    const calls = [];
    const pixels = render(inputs[1], reopen(graph([node])), null, {}, null, {
      onOperator: (x) => calls.push(x),
    }).data;
    assert.equal(calls.length, 1);
    return { rgba: sha(pixels), flags: calls[0].flags };
  };
  for (const [id, params, flag] of [
    [61, { Mode: "White", Brightness: 0.12 }, "whiteRelief"],
    [76, { Size: 0.5 }, "fineNoise"],
    [70, { Samples: 3, Box: false }, "centeredZoom"],
    [75, { Source: "Base", Rotation: 90 }, "exactRotation"],
    [30, { Palette: "Custom", Swatches: [] }, "dither4"],
    [24, { Composite: "Screen" }, "nonnegativeScreen"],
    [19, { Composite: "Screen" }, "nonnegativeScreen"],
  ]) {
    const current = layer(
      id,
      params,
      [61, 76].includes(id) ? { operatorVersion: 2 } : {},
    );
    const active = probe(current);
    assert.equal(active.flags[flag], true);
    assert.deepEqual(probe({ ...current, archived: true }), active);
    for (const key of ["legacy9", "legacy10"]) {
      const historical = { ...current, [key]: true },
        fallback = structuredClone(historical);
      delete fallback.operatorVersion;
      const resolved = probe(historical);
      assert.equal(resolved.flags[key], true);
      assert.ok(!resolved.flags[flag]);
      assert.deepEqual(resolved, probe(fallback));
      const old = unpack(pack(graph([historical]))).g.layers[0];
      assert.deepEqual(old, historical);
      assert.deepEqual(resetOperator(old), layer(id));
    }
  }
  for (const [id, p] of [
    [70, { Samples: 3, Box: true }],
    [70, { Samples: 4 }],
    [61, { Mode: "Black" }],
    [75, { Source: "Base", Rotation: 17 }],
  ]) {
    assert.deepEqual(
      probe(layer(id, p, { operatorVersion: 2 })),
      probe(layer(id, p, { operatorVersion: undefined })),
    );
  }
  assert.equal(
    probe(layer(30, { Palette: "Custom" }, { operatorVersion: 3 })).flags
      .resolveRamp,
    true,
  );
  for (const id of [23, 24, 30]) {
    assert.equal(
      probe(layer(id, {}, { operatorVersion: undefined })).flags.legacy11,
      true,
    );
    assert.ok(!probe(layer(id)).flags.legacy11);
  }
});
test("factory cannot silently inject an unreviewed wrapper, calibration or mismatched material", () => {
  const ref = "preset:receipt",
    alter = structuredClone(book),
    list = Object.values(alter.presets[ref].slots);
  const paper = list.find((s) => s.id === 61);
  paper.wrapper.operatorVersion = 2;
  assert.throws(() => resolveFactory(ref, alter), /revision/);
  delete paper.wrapper.operatorVersion;
  paper.wrapper.legacy10 = true;
  assert.throws(() => resolveFactory(ref, alter), /revision/);
  delete paper.wrapper.legacy10;
  const m = list.find((s) => s.material);
  alter.materials[m.material].seed++;
  assert.throws(() => resolveFactory(ref, alter), /identity/);
});

test("two-tone scan drives displacement, mask gating and alpha independently of the preset", () => {
  const src = inputs[0],
    { width, height } = src;
  // Each half of a stretched 2x1 map is either full negative or positive.
  const scan = {
    width: 2,
    height: 1,
    data: Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255]),
  };
  const run = (id, extra = {}, asset = scan) =>
    render(
      src,
      graph([
        layer(id, { Map: "Scan", Fit: "Stretch", Scan: "sheet", ...extra }),
      ]),
      null,
      { sheet: asset },
    ).data;
  const displacement = run(44, { Angle: 0, Amount: 2 });
  for (let y = 0; y < height; y++)
    for (let x = 2; x < width - 2; x++) {
      const i = 4 * (y * width + x),
        j = i + (x < width / 2 ? -8 : 8);
      assert.deepEqual(displacement.slice(i, i + 4), src.data.slice(j, j + 4));
    }
  const transparent = {
    ...scan,
    data: Uint8ClampedArray.from([255, 0, 123, 0, 77, 122, 5, 0]),
  };
  const black = {
    ...scan,
    data: Uint8ClampedArray.from([0, 0, 0, 255, 0, 0, 0, 255]),
  };
  for (const id of [44, 59, 65])
    assert.deepEqual(run(id, {}, transparent), run(id, {}, black));
  assert.deepEqual(run(59, { Grain: 0 }, black), src.data);
});
