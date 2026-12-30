import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaPixels } from "../app/src/media.js";

test("Crop shares active decode and stale selection never replaces it", async () => {
  const a = {},
    b = {},
    c = {};
  let active = a;
  const calls = [];
  const gate = Promise.withResolvers();
  const images = mediaPixels(
    async (src) => {
      calls.push(src);
      if (src === a) await gate.promise;
      return { src };
    },
    () => active,
  );
  const one = images.current(a);
  assert.equal(one, images.current(a));
  await Promise.resolve();
  const skipped = images.current((active = b));
  const selected = images.current((active = c));
  gate.resolve();
  assert.equal(await one, undefined);
  assert.equal(await skipped, undefined);
  const frame = await selected;
  assert.equal(frame.src, c);
  assert.equal(images.current(c), frame);
  assert.equal(calls.length, 2);
  assert.equal(calls[1], c);
  assert.equal((await images.current((active = a))).src, a);
  assert.equal(calls.length, 3);
});

test("a failed file does not poison the serial decoder", async () => {
  const src = {};
  let n = 0;
  const images = mediaPixels(
    async () => {
      if (!n++) throw Error("decode failed");
      return { ok: true };
    },
    () => src,
  );
  await assert.rejects(images.current(src), /decode failed/);
  assert.equal((await images.current(src)).ok, true);
});
