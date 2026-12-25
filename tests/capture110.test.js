import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import {
  chart,
  png,
  sha,
  digest,
  resolveCase,
  plan,
} from "../scripts/capture/paper.js";
import { accept, halfChart } from "../scripts/capture/series.js";
import { fields, expected } from "../scripts/capture/ui.js";
test("new download with the same PNG or RGBA only accepted for an explicit state-matched repeat", () => {
  const target = resolveCase(plan[3]),
    input = { file: "raster-chart-256.png", sha256: "src" };
  const readback = {
    canvas: 1,
    format: "PNG",
    maskCount: 0,
    layerState: [
      { name: "paper scan", eye: "Hide layer", group: false, masks: 0 },
    ],
    controls: expected(target).map((v, order) => ({
      label: fields[order],
      order,
      text: order ? fields[order] : "Blend\nNormal",
      inputs: order
        ? ["number", "range"].map((type) => ({
            type,
            value: String(v),
            disabled: false,
          }))
        : [],
    })),
  };
  const state = digest(readback),
    file = "raster-chart-256-effectapp.png",
    bytes = halfChart(chart()),
    im = png(bytes, 256, 256);
  const parent = {
    target,
    input,
    key: "p",
    readback,
    attempts: [
      {
        file,
        started: new Date(1).toISOString(),
        receipt: { inode: 1, device: 1 },
      },
    ],
    output: { width: 256, height: 256, rgba: sha(im.data), sha256: sha(bytes) },
  };
  const row = {
    target,
    input,
    id: "r",
    readback,
    expectedState: state,
    repeatOf: "p",
    size: { width: 256, height: 256 },
    attempts: [
      {
        started: new Date(5).toISOString(),
        before: [file],
        file: "raster-chart-256-effectapp (1).png",
        stem: "raster-chart-256",
        state,
        afterState: state,
        fileSHA: sha(bytes),
        receipt: {
          created: 7,
          modified: 7,
          inode: 2,
          device: 1,
          bytes: bytes.length,
        },
      },
    ],
  };
  assert.deepEqual(accept(row, bytes, [parent]).repeat, {
    key: "p",
    samePNG: true,
    sameRGBA: true,
  });
  const other = Buffer.from(encode(im, { zlib: { level: 0 } })),
    copy = structuredClone(row);
  copy.attempts[0].receipt.bytes = other.length;
  copy.attempts[0].fileSHA = sha(other);
  assert.deepEqual(accept(copy, other, [parent]).repeat, {
    key: "p",
    samePNG: false,
    sameRGBA: true,
  });
  for (const change of [
    (r) => delete r.repeatOf,
    (r) => (r.attempts[0].file = file),
    (r) => (r.attempts[0].receipt.inode = 1),
    (r) => (r.attempts[0].receipt.created = 1),
    (r) => (r.attempts[0].before = []),
    (r) => (r.attempts[0].afterState = "wrong"),
    (r) => (r.input.sha256 = "other"),
    (r) => (r.readback.controls[7].inputs[0].value = "0"),
  ]) {
    const bad = structuredClone(row);
    change(bad);
    assert.throws(() => accept(bad, bytes, [parent]), /BLOCKED/);
  }
});

import { inputs, sha as hash, reopen } from "./operators/contract.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import originals from "../app/src/originals.json" with { type: "json" };
import baseline from "../qa/v101/operators/baseline.json" with { type: "json" };
test("White graph consumers and original Teal retain both saved RGBA baselines", () => {
  const consumers = catalog.filter((r) =>
    r.node.layers.some((l) => l.id === 61 && l.params.Mode === "White"),
  );
  assert.equal(consumers.length, 25);
  for (const { ref, node } of [
    ...consumers,
    { ref: "teal:original", node: originals.port["preset:teal and peach"] },
  ]) {
    const g = graph([node]),
      saved = reopen(g);
    const expected = baseline.groups.find((x) => x.ref === ref);
    assert.deepEqual(
      inputs.map((src) => hash(render(src, saved).data)),
      expected.rgba,
      ref,
    );
  }
});
