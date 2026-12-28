import { pixels } from "./io.js";
import blackPaper from "./paper/black-paper-texture.jpg?inline";
import whitePaper from "./paper/white-paper-texture.jpg?inline";
import { paperFiles } from "./paperStock.js";
import risoPattern from "./paper/riso-pattern.webp?inline";
import { risoFile } from "./risoStock.js";
export async function loadStock(name) {
  const url =
    name === risoFile
      ? risoPattern
      : name === paperFiles.White
        ? blackPaper
        : whitePaper;
  if (name !== risoFile && url.startsWith("data:"))
    return pixels({ name, data: url });
  // The WebP is a built-in stock only. Keep PNG/JPEG validation on user inputs.
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  try {
    const { width, height } = bitmap;
    const ctx = new OffscreenCanvas(width, height).getContext("2d", {
      willReadFrequently: true,
    });
    ctx.drawImage(bitmap, 0, 0);
    return ctx.getImageData(0, 0, width, height);
  } finally {
    bitmap.close();
  }
}
export { blackPaper };
