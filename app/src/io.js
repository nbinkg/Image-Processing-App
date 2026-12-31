import { decode, encode } from "fast-png";
import { rgb } from "./core.js";
export const limit = 24_000_000;
export function dimensions(w, h) {
  if (
    !Number.isSafeInteger(w) ||
    !Number.isSafeInteger(h) ||
    w < 1 ||
    h < 1 ||
    w * h > limit ||
    w > 16384 ||
    h > 16384
  )
    throw Error("Image exceeds 24 MP or 16,384 px per side.");
}
export async function sourceFile(file) {
  if (!file || file.size > 64 * 1024 * 1024)
    throw Error("Choose a PNG or JPEG up to 64 MiB.");
  let sig = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  let type =
    sig[0] === 137 && sig[1] === 80
      ? "png"
      : sig[0] === 255 && sig[1] === 216
        ? "jpeg"
        : "";
  if (!type) throw Error("Expected a PNG or JPEG image.");
  let data = await new Promise((resolve, reject) => {
    let reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return {
    name: file.name,
    data: "data:image/" + type + ";base64," + data.split(",")[1],
  };
}
export async function pixels(source) {
  if (!/^data:image\/(png|jpeg);base64,/.test(source.data))
    throw Error("Missing or invalid image · " + source.name);
  const payload = source.data.slice(source.data.indexOf(",") + 1);
  let bytes;
  if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(payload);
  else {
    const raw = atob(payload);
    bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  }
  if (source.data.startsWith("data:image/png")) {
    let view = new DataView(bytes.buffer);
    dimensions(view.getUint32(16), view.getUint32(20));
    if (bytes[24] === 8 && [2, 6].includes(bytes[25]) && !bytes[28]) {
      const streamed = await streamRGBA(bytes, view);
      if (streamed) return streamed;
      let png = decode(bytes, { checkCrc: true });
      // Avoid premultiply/unpremultiply on untagged 8-bit RGBA. Delegate
      // tagged non-sRGB conversions to the same browser path used for JPEG.
      let managed = false;
      for (let at = 8; at + 12 <= bytes.length; at += view.getUint32(at) + 12) {
        const tag = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
        if (tag === "IDAT") break;
        if (
          ["iCCP", "cICP", "cHRM"].includes(tag) ||
          (tag === "gAMA" && view.getUint32(at + 8) !== 45455)
        )
          managed = true;
      }
      if (!managed && !png.iccEmbeddedProfile && !png.transparency) {
        let { width, height, data, channels } = png;
        if (channels === 4)
          return {
            width,
            height,
            data: new Uint8ClampedArray(
              data.buffer,
              data.byteOffset,
              data.byteLength,
            ),
          };
        if (channels === 3) {
          let rgba = new Uint8ClampedArray(width * height * 4).fill(255);
          for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
            rgba[j] = data[i];
            rgba[j + 1] = data[i + 1];
            rgba[j + 2] = data[i + 2];
          }
          return { width, height, data: rgba };
        }
      }
    }
  }
  return bitmapPixels(bytes);
}
async function bitmapPixels(bytes) {
  const bitmap = await createImageBitmap(new Blob([bytes]), {
    imageOrientation: "from-image",
    colorSpaceConversion: "default",
  });
  let { width, height } = bitmap;
  try {
    dimensions(width, height);
    let c = new OffscreenCanvas(width, height).getContext("2d", {
      willReadFrequently: true,
      colorSpace: "srgb",
    });
    c.drawImage(bitmap, 0, 0);
    return { width, height, data: c.getImageData(0, 0, width, height).data };
  } finally {
    bitmap.close();
  }
}
// Only the worker passes a verified, registry-bound frame or WebP here.
// User imports and project sources retain the PNG/JPEG contract above.
export async function stockPixels(asset, format) {
  if (!format?.straightRGBA && format?.ext !== "webp") return pixels(asset);
  const bytes = Uint8Array.from(atob(asset.data.split(",")[1]), (c) =>
    c.charCodeAt(0),
  );
  let image;
  if (format.straightRGBA) {
    const { width, height, channels, depth, data } = decode(bytes, {
      checkCrc: true,
    });
    if (channels !== 4 || depth !== 8) throw Error("Invalid frame format");
    image = { width, height, data: new Uint8ClampedArray(data) };
  } else {
    image = await bitmapPixels(bytes);
  }
  if (image.width !== format.width || image.height !== format.height)
    throw Error("Invalid stock dimensions");
  return image;
}
export function flatten(data, matte) {
  let d = data.slice(),
    color = rgb(matte);
  for (let i = 0; i < d.length; i += 4) {
    let a = d[i + 3] / 255;
    for (let k = 0; k < 3; k++) d[i + k] = color[k] * (1 - a) + d[i + k] * a;
    d[i + 3] = 255;
  }
  return d;
}
export async function output(img, { format, matte, quality }) {
  if (format === "png")
    return new Blob([encode({ ...img, channels: 4, depth: 8 })], {
      type: "image/png",
    });
  let { width, height } = img,
    canvas = new OffscreenCanvas(width, height);
  canvas
    .getContext("2d")
    .putImageData(new ImageData(flatten(img.data, matte), width, height), 0, 0);
  return canvas.convertToBlob({ type: "image/jpeg", quality });
}

// Large, untagged RGBA PNGs can be decoded directly into one frame.
// All other layouts (including profiles, palettes, transparency chunks
// and interlacing) keep the original decoder and colour management.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n;
});
async function streamRGBA(bytes, view) {
  const w = view.getUint32(16),
    h = view.getUint32(20);
  if (
    w * h < 4_000_000 ||
    bytes[25] !== 6 ||
    bytes[26] ||
    bytes[27] ||
    typeof DecompressionStream !== "function" ||
    view.getUint32(0) !== 0x89504e47 ||
    view.getUint32(4) !== 0x0d0a1a0a ||
    view.getUint32(8) !== 13 ||
    view.getUint32(12) !== 0x49484452
  )
    return;
  let end = 8,
    complete = false;
  while (end + 12 <= bytes.length) {
    const n = view.getUint32(end),
      tag = view.getUint32(end + 4),
      stop = end + n + 8;
    if (stop + 4 > bytes.length) return;
    if (end > 8 && tag !== 0x49444154 && tag !== 0x49454e44) return;
    let crc = -1;
    for (let j = end + 4; j < stop; j++)
      crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[j]) & 255];
    if (~crc >>> 0 !== view.getUint32(stop)) throw Error("PNG CRC mismatch");
    end = stop + 4;
    if (tag === 0x49454e44) {
      complete = n === 0 && end === bytes.length;
      break;
    }
  }
  if (!complete) return;
  // Limit compressed input per pull as well as the total inflated size.
  const stride = w * 4;
  let at = 33,
    left = 0,
    written = 0;
  const raw = new Uint8Array((stride + 1) * h);
  const stream = new ReadableStream({
    pull(c) {
      while (!left) {
        if (at >= end - 12) return c.close();
        left = view.getUint32(at);
        at += 8;
        if (!left) at += 4;
      }
      const n = Math.min(left, 8192);
      c.enqueue(bytes.subarray(at, at + n));
      left -= n;
      at += n + (left ? 0 : 4);
    },
  });
  await stream.pipeThrough(new DecompressionStream("deflate")).pipeTo(
    new WritableStream({
      write(part) {
        if (written + part.length > raw.length) throw Error("Excess PNG data");
        raw.set(part, written);
        written += part.length;
      },
    }),
  );
  if (written !== raw.length) throw Error("Incomplete PNG data");
  // Remove row markers in place. The write cursor always trails the
  // filtered scanline cursor. Uint8Array stores modulo 256, not clamped.
  for (let row = 0; row < h; row++) {
    const dst = row * stride,
      src = dst + row + 1;
    const f = raw[src - 1];
    if (f === 0) {
      raw.copyWithin(dst, src, src + stride);
      continue;
    }
    if (f > 4) throw Error("Invalid PNG filter");
    for (let i = 0; i < stride; i++) {
      const j = dst + i;
      const a = i >= 4 ? raw[j - 4] : 0,
        b = row ? raw[j - stride] : 0;
      let predictor;
      if (f === 1) predictor = a;
      else if (f === 2) predictor = b;
      else if (f === 3) predictor = (a + b) >>> 1;
      else {
        const c = row && i >= 4 ? raw[j - stride - 4] : 0;
        const pa = Math.abs(b - c),
          pb = Math.abs(a - c),
          pc = Math.abs(a + b - 2 * c);
        predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      raw[j] = raw[src + i] + predictor;
    }
  }
  return {
    width: w,
    height: h,
    data: new Uint8ClampedArray(raw.buffer, 0, stride * h),
  };
}
