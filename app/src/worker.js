import { pixels, output } from "./io.js";
import { render } from "./render.js";
import { specs } from "./spec.js";
import { shrink } from "./proxy.js";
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
  small ??= shrink(src, Math.round(1 / ratio));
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
    for (let [key, scan] of scans)
      if (assets[key]?.data !== scan.dataURL) scans.delete(key);
    let decoded = {};
    for (let [k, s] of Object.entries(assets)) {
      if (!scans.has(k))
        scans.set(k, { ...(await pixels(s)), dataURL: s.data });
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
