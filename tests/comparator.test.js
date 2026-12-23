import test from "node:test";
import assert from "node:assert/strict";
import { compare } from "../scripts/measure.js";
import { identity, hash } from "../scripts/case.js";
test("arbitrary IDs, two sources, ROI, alpha and exactness require verified state", () => {
  const id = "preset:echo",
    src = {
      width: 37,
      height: 59,
      data: new Uint8Array(37 * 59 * 4).fill(129),
    },
    local = structuredClone(src),
    diff = new Uint8Array(src.data.length);
  const g = { layers: [{ params: { Seed: 57 } }] };
  const key = (v, meta) =>
    identity(id, hash(v.data), g, v.width, v.height, meta).file;
  const first = key(src);
  assert.equal(compare(src, local, id).verdict, "APPEARANCE_ONLY");
  assert.equal(
    compare(src, local, id, undefined, false, { verifiedState: true }).verdict,
    "PIXEL_EXACT",
  );
  local.data[3] = 3;
  local.data[44] = 4;
  let stats = compare(src, local, id, [0, 0, 1, 1], false, {
    verifiedState: true,
    diff,
  });
  assert.deepEqual(stats.changed, [1, 0, 0, 0]);
  assert.equal(diff[3], 0);
  assert.equal(diff[44], 255);
  assert.equal(compare(src, local, "effect:exposure").changed[3], 1);
  assert.equal(
    new Set([
      first,
      key(local),
      key(local, { frame: 1 }),
      key(local, { repeat: 2 }),
      key(local, { seed: 58 }),
      key(local, { runId: "other" }),
    ]).size,
    6,
  );
  assert.throws(() => compare(src, { ...local, height: 35 }, id));
});
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
test("missing manifest invalidates an old receipt in both CLIs", () => {
  const id = "test-" + randomUUID().slice(0, 10),
    root = "qa/v101/runs/" + id;
  fs.mkdirSync(root, { recursive: true });
  try {
    for (const args of [
      ["scripts/chart.js", "--downloads"],
      ["scripts/round3.js"],
    ]) {
      const file = root + "/downloads.json";
      fs.writeFileSync(
        file,
        JSON.stringify({
          run: id,
          status: "APPEARANCE_ONLY",
          cases: { old: {} },
        }),
      );
      const step = spawnSync(process.execPath, args, {
        env: {
          ...process.env,
          RASTER_RUN: id,
          RASTER_REFERENCE_DIR: root + "/missing",
        },
      });
      assert.equal(step.status, 0, String(step.stderr));
      const fresh = JSON.parse(fs.readFileSync(file));
      assert.equal(fresh.status, "BLOCKED_REFERENCE");
      assert.deepEqual(fresh.cases, {});
    }
  } finally {
    fs.rmSync(root, { recursive: true });
  }
});

import { encode } from "fast-png";
import { graph, layer } from "../app/src/graph.js";
test("synthetic CLI through matrix, summary and HTML keeps ROI, unknown state and native counts distinct", () => {
  const runId = "syn-" + randomUUID().slice(0, 10),
    root = "qa/v101/runs/" + runId,
    id = "effect:exposure";
  const input = {
      width: 17,
      height: 13,
      data: new Uint8Array(17 * 13 * 4).fill(255),
    },
    bytes = encode(input),
    records = {};
  fs.mkdirSync(root, { recursive: true });
  try {
    fs.writeFileSync(root + "/src.png", bytes);
    for (let repeat = 1; repeat <= 4; repeat++) {
      const src = structuredClone(input);
      if (repeat === 2 || repeat === 3) src.data[0] = 0;
      const ref = encode(src),
        file = repeat + ".png";
      fs.writeFileSync(root + "/" + file, ref);
      records[file] = {
        id,
        corresponding_input: "src.png",
        input_sha256: hash(bytes),
        sha256: hash(ref),
        watermark:
          repeat === 3
            ? { comparison_exclusion_roi_xyxy_pixels_half_open: [0, 0, 2, 2] }
            : false,
        referenceState: repeat === 4 ? "UNKNOWN" : "VERIFIED",
        frame: "still",
        repeat,
        state: identity(id, hash(bytes), graph([layer(3)]), 17, 13, {
          frame: "still",
          runId,
          repeat,
        }),
      };
    }
    fs.writeFileSync(
      root + "/reference-manifest.json",
      JSON.stringify({ synthetic: true, records }),
    );
    const execute = (file) => {
      const p = spawnSync(process.execPath, ["scripts/" + file + ".js"], {
        env: { ...process.env, RASTER_RUN: runId, RASTER_REFERENCE_DIR: root },
      });
      assert.equal(p.status, 0, String(p.stderr));
    };
    execute("chart");
    execute("round3");
    const summary = () => JSON.parse(fs.readFileSync(root + "/summary.json"));
    assert.deepEqual(summary().synthetic, [
      "PIXEL_EXACT",
      "DIFFERENT",
      "ROI_ONLY",
      "APPEARANCE_ONLY",
    ]);
    assert.equal(summary().referenceExact, 0);
    assert.equal(summary().matchedStatePNG, 0);
    for (const name of ["matrix.csv", "index.html"])
      for (const v of summary().synthetic)
        assert.ok(
          fs.readFileSync(root + "/" + name, "utf8").includes("SYNTHETIC " + v),
        );
    records["1.png"].state.frame = "other";
    fs.writeFileSync(
      root + "/reference-manifest.json",
      JSON.stringify({ synthetic: true, records }),
    );
    execute("round3");
    assert.equal(summary().reference, "BLOCKED_REFERENCE");
  } finally {
    for (const path of [root, ".private/runs/" + runId])
      fs.rmSync(path, { recursive: true, force: true });
  }
});
