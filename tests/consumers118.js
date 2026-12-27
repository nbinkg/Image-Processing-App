// Differential only. Compare the same font backend on this machine.
import { inputs, fixture, sha } from "./operators/contract.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { graph, unpack, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { write } from "../scripts/capture/store.js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import originals from "../app/src/originals.json" with { type: "json" };
const ids = process.argv.slice(3).map(Number);
// A target outside this wave may still share a preset with the new operators.
const displacementWave = ids.includes(44),
  mixWave = ids.includes(75),
  assets = {};
if (mixWave) {
  const { mixFiles } = await import("../app/src/mixStock.js");
  const { decode128 } = await import("../scripts/capture/replay128.js");
  for (const sha of Object.keys(mixFiles))
    assets["stock:sha256:" + sha] = await decode128(sha);
}
const printWave = ids.some((id) => id === 58 || id === 60);
const filmWave = ids.includes(20);
const gaussianWave = ids.includes(72);
const levelsWave = ids.includes(7);
const paperWave =
  displacementWave ||
  mixWave ||
  gaussianWave ||
  levelsWave ||
  filmWave ||
  ids.some((id) => [25, 58, 61, 76].includes(id));
if (paperWave) {
  const { prepareRiso } = await import("../app/src/risoStock.js");
  const { layer } = await import("../app/src/graph.js");
  await prepareRiso(
    [layer(58, {}, { operatorVersion: 3 })],
    (await import("../scripts/capture/stock121.js")).decodeStock,
  );
}
if (paperWave) await (await import("../scripts/capture/stock121.js")).stocks();
const head = displacementWave
    ? "c3ff49443dfc77004674ad53e7574e5c343d3bb4"
    : mixWave
      ? "9209452a3eba88a5dbb46df99aa1aa8c565b96ee"
      : gaussianWave
        ? "dd00afcbfdb1fad5e477800bf74b9496b97f7f9e"
        : levelsWave
          ? "b61fe4e947e557e6fcb7f8eebc49f74fbce337e9"
          : filmWave
            ? "5841034abb605820892329cdbfeca7f6415e1a01"
            : paperWave
              ? "386387a5b31f499819da0f950dd1c78759b80a05"
              : printWave
                ? "8baada8997c288f8ecfbed2b42cd8cbe7eae0be4"
                : "b8cc5c2905ef8c6e798b6b46630290d58442ce9d",
  root = displacementWave
    ? ".private/cap130/head/"
    : mixWave
      ? ".private/cap129/head/"
      : gaussianWave
        ? ".private/cap127/head/"
        : levelsWave
          ? ".private/cap126/head/"
          : filmWave
            ? ".private/cap125/head/"
            : paperWave
              ? ".private/cap124/head/"
              : printWave
                ? ".private/cap120/head/"
                : ".private/cap119/head/";
for (const entry of execFileSync("git", ["ls-tree", "-r", head, "app/src"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")) {
  const [info, file] = entry.split("\t");
  const hash = execFileSync("git", ["hash-object", root + file], {
    encoding: "utf8",
  }).trim();
  assert.equal(hash, info.split(" ")[2], file);
}
const { render: before } = await import("../" + root + "app/src/render.js");
const { catalog: prior } = await import("../" + root + "app/src/recipes.js");
const old = (
  await import("../" + root + "app/src/originals.json", {
    with: { type: "json" },
  })
).default;
if (paperWave) {
  const { preparePaper } = await import("../" + root + "app/src/paperStock.js");
  const { decodeStock } = await import("../scripts/capture/stock121.js");
  const { prepareRiso } = await import("../" + root + "app/src/risoStock.js");
  await prepareRiso(
    prior.map((p) => p.node),
    decodeStock,
  );
  await preparePaper(
    ["White", "Black"].map((Mode) => ({
      id: 61,
      params: { Mode },
      operatorVersion: 6,
      enabled: true,
      opacity: 1,
    })),
    decodeStock,
  );
}
if (displacementWave) {
  const { decodeMix } = await import("../scripts/capture/mixStock.js");
  for (const dir of ["../", "../" + root])
    await (await import(dir + "app/src/mixStock.js")).prepareMix(decodeMix);
}
const rows = [];
const fixtures = [...inputs, fixture(96, 81, 1), fixture(113, 85, 2)];
for (const { node, ref } of [
  ...prior,
  { node: old.port["preset:teal and peach"], ref: "teal:original" },
]) {
  if (
    !node.layers.some((l) => ids.includes(l.id)) &&
    !(
      levelsWave &&
      node.layers.some(
        (l) =>
          l.id === 58 ||
          (l.id === 20 &&
            l.archived &&
            l.params.GrainStock === "Kodak Portra 800"),
      )
    ) &&
    !/bridgland|teal|echo/.test(ref)
  )
    continue;
  const g = graph([node]);
  const load = unpack(
    JSON.parse(JSON.stringify(pack(g, { name: "fixture.png" }))),
  ).g;
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(g)))).g, load, ref);
  const current = graph([
    catalog.find((p) => p.ref === ref)?.node ??
      originals.port["preset:teal and peach"],
  ]);
  if (mixWave) {
    if (node.layers.some((l) => l.id === 75))
      current.layers[0] = resolveFactory(ref).node;
  }
  // Allow only expected operator changes on fresh graphs. Restoring their
  // original nodes must restore every byte in the original render.
  const restored = structuredClone(current);
  const scope = [];

  for (const [i, l] of restored.layers[0].layers.entries()) {
    if (
      (displacementWave || mixWave) &&
      l.id === 44 &&
      l.slot === "se085599ffd45"
    ) {
      const oldNode = node.layers[i];
      assert.equal(l.operatorVersion, 2);
      assert.equal(l.slot, oldNode.slot);
      if (displacementWave) scope.push(l.slot);
      else current.layers[0].layers[i] = oldNode; // isolate the older 75 wave
      restored.layers[0].layers[i] = oldNode;
      continue;
    }
    if (displacementWave) continue;
    if (mixWave) {
      if (l.id === 75 && l.operatorVersion === 4) {
        const oldNode = node.layers[i];
        assert.equal(oldNode.slot, l.slot);
        assert.ok(assets[l.params.Scan]);
        scope.push(l.slot);
        restored.layers[0].layers[i] = oldNode;
      }
      continue;
    }
    if (gaussianWave) {
      if (l.id === 72 && l.slot && !l.archived) {
        assert.equal(l.operatorVersion, 2);
        if (l.enabled) scope.push(l.slot);
        delete l.operatorVersion;
      }
      continue;
    }
    if (levelsWave) {
      if (l.id === 7) {
        const oldNode = node.layers[i];
        assert.equal(l.slot, oldNode.slot);
        assert.equal(l.operatorVersion, 2);
        assert.equal(l.params.Invert, false);
        if (l.enabled && (l.params.LumaOnly || oldNode.params.Invert))
          scope.push(l.slot);
        delete l.operatorVersion;
        l.params.Invert = oldNode.params.Invert;
      }
      continue;
    }
    if (filmWave && l.id === 20 && l.params.GrainStock === "Kodak Portra 800") {
      assert.ok(l.archived);
      assert.equal(l.operatorVersion, 2);
      assert.equal(l.params.RelativeScale, false);
      delete l.operatorVersion;
      l.params.GrainStock = "Raster";
      l.params.RelativeScale = true;
      scope.push(l.slot);
    }
    if (!filmWave && paperWave && !l.archived && [25, 58].includes(l.id)) {
      const oldNode = node.layers[i];
      assert.equal(l.slot, oldNode.slot);
      if (l.id === 25) {
        assert.equal(l.operatorVersion, 2);
        assert.equal(oldNode.operatorVersion, undefined);
        delete l.operatorVersion;
      }
      const keys =
        l.id === 25
          ? ["Transparency", "Dither", "Composite"]
          : ["InkA", "InkB", "InkC", "InkD"];
      const changed = keys.filter((k) => l.params[k] !== oldNode.params[k]);
      if (
        l.enabled &&
        (l.id === 25 || changed.some((k) => l.params["Enable" + k.at(-1)]))
      )
        scope.push(l.slot);
      for (const k of keys) l.params[k] = oldNode.params[k];
    }
    if (paperWave || printWave || ![6, 11, 13].includes(l.id)) continue;
    const oldNode = node.layers[i];
    assert.equal(l.id, oldNode.id);
    assert.equal(l.slot, oldNode.slot);
    if (l.enabled && l.id !== 6) scope.push(l.slot);
    if (l.id !== 6) {
      delete l.operatorVersion;
      l.params = structuredClone(oldNode.params);
    }
  }
  assert.deepEqual(restored, g, ref);
  const reopened = unpack(
    JSON.parse(JSON.stringify(pack(current, { name: "fixture.png" }))),
  ).g;
  const row = { ref, scope, old: sha(g), fresh: sha(current), states: [] };
  const candidate = structuredClone(current);
  if (printWave) {
    row.trial = [];
    for (const op of candidate.layers[0].layers) {
      if (
        !op.enabled ||
        op.archived ||
        !ids.includes(op.id) ||
        ![58, 60].includes(op.id)
      )
        continue;
      op.operatorVersion = op.id === 58 ? 3 : 2;
      row.trial.push(op.slot);
    }
  }
  const trialOpen = unpack(
    JSON.parse(JSON.stringify(pack(candidate, { name: "fixture.png" }))),
  ).g;
  for (const src of fixtures) {
    const a = sha(before(src, g).data),
      saved = sha(render(src, load).data),
      fresh = sha(render(src, current, null, assets).data);
    assert.equal(sha(render(src, reopened, null, assets).data), fresh, ref);
    if (scope.length) assert.equal(sha(render(src, restored).data), a, ref);
    if (mixWave && scope.length) {
      const previous = structuredClone(current);
      for (const op of previous.layers[0].layers)
        if (scope.includes(op.slot)) op.operatorVersion = 3;
      const oldHash = sha(before(src, previous, null, assets).data);
      assert.equal(
        sha(render(src, unpack(pack(previous)).g, null, assets).data),
        oldHash,
        ref + " saved v3",
      );
      (row.v3 ??= []).push(oldHash);
    }
    let trial;
    if (row.trial?.length) {
      trial = sha(render(src, candidate).data);
      assert.equal(trial, sha(render(src, trialOpen).data), ref);
    }
    row.states.push({ input: sha(src.data), a, saved, fresh, trial });
  }
  rows.push(row);
}
if (displacementWave)
  assert.deepEqual(
    rows.flatMap((r) => r.scope),
    ["se085599ffd45"],
  );
if (mixWave) {
  assert.equal(rows.flatMap((r) => r.scope).length, 6);
  assert.equal(rows.filter((r) => r.scope.length).length, 5);
}
write(process.argv[2] + "consumers.json", { head, ids, rows });
const failures = rows
  .filter((x) =>
    x.states.some(
      (z) => z.a !== z.saved || (!x.scope.length && z.a !== z.fresh),
    ),
  )
  .map((x) => x.ref);
console.log(
  "Consumer graphs",
  rows.length,
  "fixtures",
  fixtures.length,
  "review",
  failures,
);
assert.deepEqual(failures, []);
