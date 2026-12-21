import { pixels, output } from "./io.js";
import { render } from "./render.js";
let last;
self.onmessage = async ({ data: { source, graph, mask, options, token } }) => {
  try {
    if (source) last = await pixels(source);
    let img = render(last, graph, mask);
    if (options) self.postMessage({ blob: await output(img, options), token });
    else self.postMessage({ img, token }, [img.data.buffer]);
  } catch (err) {
    self.postMessage({ error: err.message, token });
  }
};
