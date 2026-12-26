import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { sha } from "./paper.js";
import { preparePaper } from "../../app/src/paperStock.js";
import { layer } from "../../app/src/graph.js";
export const hashes = {
  "riso-pattern.webp":
    "5a5d2b611d5771de267e9491e6359d4032ffb59641bc8d19b98ce59114c869b3",
  "black-paper-texture.jpg":
    "3734d902c7f310a159992a98c241184b0ccd8fc2b263c56c3adb879c9bec4601",
  "white-paper-texture.jpg":
    "fe9abd49d25a656186152e9fea5eab8a504944858e61235c5711d08b3c5b0d0e",
};
export async function decodeStock(file) {
  const raw = fs.readFileSync(
    new URL("../../app/src/paper/" + file, import.meta.url),
  );
  if (sha(raw) !== hashes[file]) throw Error("BLOCKED_STOCK");
  const im = await loadImage(raw),
    c = createCanvas(im.width, im.height).getContext("2d");
  c.drawImage(im, 0, 0);
  return c.getImageData(0, 0, im.width, im.height);
}
export const stocks = () =>
  preparePaper(
    ["White", "Black"].map((Mode) =>
      layer(61, { Mode }, { operatorVersion: 6 }),
    ),
    decodeStock,
  );
