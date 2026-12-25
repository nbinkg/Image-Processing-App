// Preview-only solo profiler. Never export or make a purchase here.
import { attach, exclusive, home, prepare, runPath } from "./session.js";
import { openChart } from "./ui.js";
import {
  schema,
  settle,
  observeControl,
  schemaDelta,
  pairwise,
} from "./profiler.js";
import { metadata } from "./metadata.js";
import { write } from "./store.js";
import { chart, sha } from "./paper.js";
import fs from "node:fs";

const [name, design] = process.argv.slice(2);
if (!name || !/^[a-z0-9 -]{1,48}$/i.test(name))
  throw Error("Supply the exact effect name");
const planned = design ? pairwise(JSON.parse(design)) : null;
prepare();
await exclusive(home, async () => {
  const browser = await attach(),
    page = await browser.contexts()[0].newPage();
  const bytes = chart(),
    root = runPath("profiles");
  fs.mkdirSync(root, { recursive: true });
  const path =
    root +
    "/" +
    Date.now() +
    "-" +
    name.toLowerCase().replaceAll(" ", "-") +
    ".json";
  const proof = {
    name,
    kind: "PREVIEW_ONLY",
    chrome: browser.version(),
    sha: sha(bytes),
    requests: [],
    planned,
    observations: [],
    status: "STARTED",
  };
  let phase = "open";
  const start = performance.now();
  try {
    const cdp = await page.context().newCDPSession(page);
    await metadata(cdp, () => phase, proof.requests);
    await openChart(
      page,
      bytes,
      "raster-chart-512.png",
      () => {
        phase = "upload";
      },
      settle,
    );
    phase = "browse";
    const card = page
      .locator(".card__name:visible")
      .filter({ hasText: new RegExp("^" + name + "$", "i") });
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await settle(page);
    phase = "add";
    await card.click();
    const solo = (s) => {
      if (
        s.layerState.length !== 1 ||
        s.layerState[0].name !== name.toLowerCase() ||
        s.layerState[0].eye !== "Hide layer" ||
        s.maskCount
      )
        throw Error("BLOCKED_SOLO");
    };
    const first = await settle(page, solo);
    proof.defaults = await schema(page);
    solo(proof.defaults);
    proof.preview = first.preview;
    proof.addAndOpenMs = Math.round(performance.now() - start);
    write(path, proof);
    for (const [i, row] of (planned?.rows ?? []).entries()) {
      phase = "probe-" + i;
      const t = performance.now();
      for (const [label, value] of Object.entries(row)) {
        const fields = (await schema(page)).controls.filter(
          (c) => c.label === label,
        );
        if (fields.length !== 1) throw Error("BLOCKED_CONDITIONAL");
        if (fields[0].inputs.some((c) => +c.value !== value))
          await observeControl(page, label, value);
      }
      const { preview, frames } = await settle(page, solo),
        current = await schema(page);
      for (const [label, value] of Object.entries(row)) {
        if (
          !current.controls.some(
            (c) =>
              c.label === label &&
              c.inputs.length &&
              c.inputs.every((x) => +x.value === value),
          )
        )
          throw Error("BLOCKED_INTERACTION");
      }
      const delta = schemaDelta(proof.defaults.controls, current.controls);
      proof.observations.push({
        row,
        preview,
        frames,
        current,
        delta,
        ms: Math.round(performance.now() - t),
      });
      write(path, proof);
    }
    proof.status = "COMPLETE";
  } catch (e) {
    proof.status = /^BLOCKED_[A-Z_]+$/.test(e.message)
      ? e.message
      : "BLOCKED_BROWSER";
    throw Error(proof.status);
  } finally {
    proof.totalMs = Math.round(performance.now() - start);
    write(path, proof);
    console.log(path, proof.status, proof.observations.length, proof.totalMs);
    await page.close();
    await browser.close();
  }
});
