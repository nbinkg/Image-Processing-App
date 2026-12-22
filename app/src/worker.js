import { pixels, output } from "./io.js";
import { render } from "./render.js";
import { specs } from "./spec.js";
let last, small;
const scans = new Map();
function proxy(src, g) {
  const ratio = 1 / Math.ceil(Math.max(src.width, src.height) / 960);
  if (ratio === 1) return src;
  function scale(list) {
    for (let l of list)
      if (l.layers) scale(l.layers);
      else
        for (let [key, c] of Object.entries(specs[l.id].controls)) {
          if (c.unit === "px" && c.type === "number") {
            let v = l.params[key] * ratio;
            l.params[key] = Math.min(
              c.max,
              Math.max(c.min, c.step === 1 ? Math.round(v) : v),
            );
          }
        }
  }
  scale(g.layers);
  if (!small) {
    let width = Math.round(src.width * ratio) || 1,
      height = Math.round(src.height * ratio) || 1,
      data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0, i = 0; y < height; y++)
      for (let x = 0; x < width; x++, i += 4) {
        let j = (Math.floor(y / ratio) * src.width + Math.floor(x / ratio)) * 4;
        for (let k = 0; k < 4; k++) data[i + k] = src.data[j + k];
      }
    small = { width, height, data };
  }
  return small;
}
self.onmessage = async ({
  data: { source, graph, mask, options, token, draft, assets = {} },
}) => {
  try {
    if (source) {
      last = await pixels(source);
      small = null;
    }
    let decoded = {};
    for (let [k, s] of Object.entries(assets)) {
      if (!scans.has(k)) scans.set(k, await pixels(s));
      decoded[k] = scans.get(k);
    }
    let src = draft && !options ? proxy(last, graph) : last;
    let img = render(src, graph, options ? null : mask, decoded);
    if (options) self.postMessage({ blob: await output(img, options), token });
    else
      self.postMessage({ img, token, draft: src !== last }, [img.data.buffer]);
  } catch (err) {
    self.postMessage({ error: err.message, token });
  }
};
