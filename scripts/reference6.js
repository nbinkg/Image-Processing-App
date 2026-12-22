// Browser leg for permitted, locally supplied PNG snapshots. No network or editor scraping.
import { chromium } from "playwright";
import fs from "node:fs";
import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { pack, unpack, validate } from "../app/src/graph.js";
import { artifact, hash, identity, run, report } from "./case.js";

export async function capture(dir, manifest) {
  const base = fs.realpathSync(dir) + sep;
  const read = (name, digest) => {
    const path = fs.realpathSync(resolve(base, name));
    if (!path.startsWith(base))
      throw Error("File outside private reference directory");
    const bytes = fs.readFileSync(path);
    assert.equal(hash(bytes), digest, name);
    return bytes;
  };
  const source = (name, bytes) => ({
    name,
    data: "data:image/png;base64," + bytes.toString("base64"),
  });
  const browser = await chromium.launch({
    channel: process.env.CHANNEL || "chrome",
  });
  const rows = [];
  try {
    const p = await browser.newPage();
    await p.context().setOffline(true);
    await p.goto(new URL("../Raster.html", import.meta.url).href);
    const ready = () =>
      p.waitForFunction(
        () =>
          document.querySelector("#activity").hidden &&
          document.querySelector("#size").textContent,
        null,
        { timeout: 120000 },
      );
    await ready();
    const download = async (selector) => {
      const d = p.waitForEvent("download", { timeout: 120000 });
      await p.click(selector);
      const file = await d,
        bytes = fs.readFileSync(await file.path());
      await file.delete();
      return bytes;
    };
    for (const [file, r] of Object.entries(manifest.records)) {
      if (!r.graph) {
        rows.push({ id: r.id, status: "NO_CAPTURED_GRAPH" });
        continue;
      }
      const g = validate(r.graph),
        payload = read(r.corresponding_input, r.input_sha256);
      const { width, height } = decode(read(file, r.sha256));
      const meta = identity(r.id, r.input_sha256, g, width, height, {
        assets: r.assets,
        frame: r.frame ?? r.playhead ?? "UNKNOWN",
        repeat: r.repeat ?? 1,
      });
      assert.equal(r.graphHash, meta.graph);
      if (r.state)
        for (const field of [
          "id",
          "input",
          "graph",
          "frame",
          "seed",
          "repeat",
          "size",
          "crop",
          "run",
          "rendererLock",
          "assetDigest",
        ])
          assert.deepEqual(r.state[field], meta[field], field);
      if (r.nativeState) {
        assert.equal(r.nativeHash, hash(JSON.stringify(r.nativeState)));
        assert.equal(r.nativeState.graphHash, meta.graph);
        assert.equal(r.nativeState.output, r.sha256);
      }
      const project = pack(g, source("case-" + rows.length + ".png", payload));
      project.assets = Object.fromEntries(
        Object.entries(r.assets || {}).map(([id, a]) => [
          id,
          source(id, read(a.file, a.sha256)),
        ]),
      );
      const q = p.waitForEvent("filechooser");
      await p.click("#open");
      await (
        await q
      ).setFiles({
        name: "captured.project.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(project)),
      });
      await p.waitForFunction(
        (name) => document.querySelector("#filename").textContent === name,
        project.source.name,
      );
      await ready();
      const saved = JSON.parse(await download("#save"));
      assert.deepEqual(
        unpack(saved).g,
        g,
        "Include stable layer and mask UIDs in graph",
      );
      assert.equal(saved.source.data, project.source.data);
      assert.deepEqual(saved.assets ?? {}, project.assets);
      await p.click("#export");
      const actual = await download("#go"),
        image = decode(actual);
      assert.deepEqual([image.width, image.height], [width, height]);
      artifact(meta, "download", actual);
      rows.push({ ...meta, rgba: hash(image.data) });
    }
    return rows;
  } finally {
    await browser.close();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dir = process.env.RASTER_REFERENCE_DIR;
  if (!dir || !process.env.RASTER_RUN)
    throw Error("Set RASTER_REFERENCE_DIR and a fresh RASTER_RUN");
  const manifest = JSON.parse(
    fs.readFileSync(resolve(dir, "reference-manifest.json")),
  );
  const rows = await capture(dir, manifest);
  report("captures.json", {
    run,
    synthetic: manifest.synthetic === true,
    rows,
  });
  process.argv.push("--downloads");
  await import("./chart.js");
}
