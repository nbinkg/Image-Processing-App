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
