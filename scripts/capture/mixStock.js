import fs from "node:fs";
import { decode } from "fast-png";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { sha } from "./paper.js";
import { mixFiles, mixFile } from "../../app/src/mixStock.js";
export async function decodeMix(hash) {
  if (!Object.hasOwn(mixFiles, hash))
    throw Error("Unknown stock texture " + hash);
  const raw = fs.readFileSync(
    new URL("../../app/src/mix/" + mixFile(hash), import.meta.url),
  );
  if (sha(raw) !== hash) throw Error("Stock texture SHA mismatch " + hash);
  if (mixFiles[hash].straightRGBA) {
    const { width, height, channels, depth, data } = decode(raw, {
      checkCrc: true,
    });
    if (
      width !== mixFiles[hash].width ||
      height !== mixFiles[hash].height ||
      depth !== 8 ||
      channels !== 4
    )
      throw Error("Invalid stock frame");
    return { width, height, data: new Uint8ClampedArray(data), fileSHA: hash };
  }
  const im = await loadImage(raw),
    { width, height } = mixFiles[hash];
  if (im.width !== width || im.height !== height)
    throw Error("Stock dimensions " + hash);
  const ctx = createCanvas(width, height).getContext("2d");
  ctx.drawImage(im, 0, 0);
  return {
    width,
    height,
    data: ctx.getImageData(0, 0, width, height).data,
    fileSHA: hash,
  };
}
