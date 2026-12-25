// Preview-only probe. Record visible controls; do not request any downloads.
import fs from "node:fs";
import { fixture } from "./fixtures117.js";
import { openChart, configure, addDither } from "./ui.js";
import { schema, schemaDelta, settle } from "./profiler.js";
import { metadata } from "./metadata.js";
import { write } from "./store.js";
import { sha } from "./paper.js";
import { exclusive, home, attach, runPath, prepare } from "./session.js";
prepare();
await exclusive(home, async () => {
  const browser = await attach(),
    root = runPath("swatches117");
  fs.mkdirSync(root, { recursive: true });
  try {
    for (const [kind, size] of [
      ["colors", 128],
      ["columns", 128],
      ["permute", 128],
      ["colors", 512],
      ["permute", 512],
      ["gray", 256],
      ["sparse", 256],
      ["cube", 256],
      ["gray", 512],
      ["comb", 128],
      ["comb", 256],
      ["comb", 512],
      ["step", 512],
      ["permute", 256],
      ["gray", 128],
      ["gray", 64],
    ]) {
      const bytes = fixture(kind, size),
        id = kind + size,
        file = root + "/" + id + ".json";
      if (fs.existsSync(file)) {
        const p = JSON.parse(fs.readFileSync(file));
        if (p.sha !== sha(bytes)) throw Error("BLOCKED_INPUT");
        if (p.complete) continue;
      }
      const page = await browser.contexts()[0].newPage(),
        start = performance.now();
      const proof = {
        chrome: browser.version(),
        kind,
        size,
        sha: sha(bytes),
        requests: [],
        observations: [],
        role: "PREVIEW_ONLY",
      };
      let phase = "open";
      try {
        await metadata(
          await page.context().newCDPSession(page),
          () => phase,
          proof.requests,
        );
        await openChart(
          page,
          bytes,
          "raster-" + id + ".png",
          () => (phase = "upload"),
          settle,
        );
        phase = "add";
        await addDither(page, true);
        for (const colors of [18, 2, 4, 8]) {
          phase = "count-" + colors;
          const target = {
            effect: "Dither",
            mode: "Still",
            palette: "Adaptive",
            index: 0,
            pattern: 0,
            distance: 2,
            step: 2,
            gamma: 1.6,
            strength: 2,
            colors,
          };
          const { state, preview, ms } = await configure(page, target, settle);
          const current = await schema(page);
          proof.defaults ??= current;
          const swatches = state.controls[4].inputs
            .slice(0, colors)
            .map((i) => i.value);
          proof.observations.push({
            target,
            state,
            preview,
            ms,
            swatches,
            delta: schemaDelta(proof.defaults.controls, current.controls),
          });
        }
        proof.complete = true;
        console.log(
          id,
          proof.observations.map((o) => o.swatches.join(" ")).join("\n"),
        );
      } finally {
        proof.ms = performance.now() - start;
        write(file, proof);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
