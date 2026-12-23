// Built by bench.js with imports bound to either checkout. No app entry point.
import { render } from "engine/render.js";
import { PrefixCache } from "engine/accelerate.js";
import { pixels, output } from "engine/io.js";
import { decode } from "fast-png";
const clock = () => performance.now();
const hash = async (d) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", d)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
let source;
onmessage = async ({ data }) => {
  try {
    source = data.source || source;
    const { g } = data;
    let t = clock();
    const src = await pixels(source);
    const decodeMs = clock() - t;
    const ctx = { cache: new PrefixCache(), profile: [], compositeMs: 0 };
    t = clock();
    const cold = render(src, g, null, {}, null, ctx);
    const coldMs = clock() - t;
    t = clock();
    const warm = render(src, g, null, {}, null, ctx);
    const warmMs = clock() - t;
    if (!ctx.profile.at(-1)?.hit || warm.data !== cold.data)
      throw Error("cache miss");
    t = clock();
    const transfer = cold.data.slice();
    const copyMs = clock() - t;
    t = clock();
    const blob = await output(cold, { format: "png" });
    const encodeMs = clock() - t;
    const raw = decode(new Uint8Array(await blob.arrayBuffer()));
    const digest = await hash(raw.data);
    if (digest !== (await hash(cold.data))) throw Error("PNG differs");
    postMessage(
      {
        decodeMs,
        coldMs,
        warmMs,
        opMs: ctx.profile[0].ms,
        compositeMs: ctx.compositeMs,
        copyMs,
        encodeMs,
        digest,
        transfer,
        at: performance.timeOrigin + clock(),
      },
      [transfer.buffer],
    );
  } catch (e) {
    postMessage({ error: e.stack });
  }
};
