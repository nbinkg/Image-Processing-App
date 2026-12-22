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
    root = "qa/v4/runs/" + id;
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
