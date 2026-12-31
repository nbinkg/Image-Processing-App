import test from "node:test";
import assert from "node:assert/strict";
import { crc32, deflateSync } from "node:zlib";
import { decode } from "fast-png";
import { pixels } from "../app/src/io.js";

const w = 2001,
  h = 2000;
function chunk(name, payload) {
  const b = Buffer.alloc(12 + payload.length);
  b.writeUInt32BE(payload.length);
  b.write(name, 4);
  b.set(payload, 8);
  b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4);
  return b;
}
function make(raw, extra = []) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h, 4);
  header.set([8, 6], 8);
  const compressed = deflateSync(raw, { level: 1 });
  const parts = [
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    ...extra,
    chunk("IDAT", compressed.subarray(0, 1)),
    chunk("IDAT", []),
  ];
  for (let i = 1; i < compressed.length; i += 11371)
    parts.push(chunk("IDAT", compressed.subarray(i, i + 11371)));
  parts.push(chunk("IEND", []));
  return Buffer.concat(parts);
}
const read = (bytes) =>
  pixels({ data: "data:image/png;base64," + bytes.toString("base64") });
test("Large PNG preserves straight alpha, hidden RGB, all five filters and split IDAT", async () => {
  const raw = Buffer.alloc(h * (4 * w + 1));
  for (let i = 0; i < h; i++) {
    const start = i * (4 * w + 1);
    raw[start] = i % 5;
    for (let j = 1; j <= 4 * w; j++)
      raw[start + j] = (j * 37 + i * 11) ^ (j >>> 4);
  }
  raw[4] = 0;
  const png = make(raw);
  const expected = decode(png, { checkCrc: true }).data;
  const img = await read(png);
  assert.equal(img.width, w);
  assert.equal(img.height, h);
  assert.ok(img.data instanceof Uint8ClampedArray);
  assert.equal(Buffer.compare(expected, Buffer.from(img.data)), 0);
  assert.equal(img.data[3], 0);
  assert.notEqual(img.data[0], 0);
  const tagged = make(raw, [chunk("sRGB", [0])]);
  assert.equal(
    Buffer.compare(expected, Buffer.from((await read(tagged)).data)),
    0,
  );
  png[png.length - 20] ^= 1;
  await assert.rejects(read(png), /CRC/i);
});
test("Large PNG rejects excess, short and malformed rows", async () => {
  const raw = Buffer.alloc(h * (4 * w + 1) + 1);
  await assert.rejects(read(make(raw)), /excess/i);
  await assert.rejects(read(make(raw.subarray(0, -2))), /incomplete/i);
  raw[0] = 5;
  await assert.rejects(read(make(raw.subarray(0, -1))), /filter/i);
});
