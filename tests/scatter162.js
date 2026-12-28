// Optional forensic trace for one normal active6 run. Observe the buffer
// draw() already reads. No extra canvas reads or changes to context flags.
import assert from "node:assert/strict";
import fs from "node:fs";
import { encode, decode } from "fast-png";
import { sha, digest } from "../scripts/capture/paper.js";
const dir = ".private/cap162/scatter/",
  orig = ".private/cap161/first-failure/";
const trace = JSON.parse(fs.readFileSync(orig + "trace.json"));
function observe() {
  const proto = OffscreenCanvasRenderingContext2D.prototype;
  const get = proto.getImageData,
    post = self.postMessage;
  let job, source, draws;
  self.addEventListener("message", ({ data: d }) => {
    if (d.source) source = d.source.data;
    const l = d.graph?.layers[0];
    job =
      l?.id === 43 &&
      l.params.SizeMode === "Range" &&
      l.params.MinSize === 2.34 &&
      !d.draft
        ? { source, graph: d.graph, token: d.token, exporting: !!d.options }
        : null;
    draws = [];
  });
  proto.getImageData = function (...args) {
    const out = get.apply(this, args);
    if (job && out.width === 96 && out.height === 64)
      draws.push(out.data.slice());
    return out;
  };
  self.postMessage = function (data, ...rest) {
    if (job && data.token === job.token && (data.img || data.blob))
      data.trace162 = { ...job, draws };
    return post.call(this, data, ...rest);
  };
}
export async function install(p) {
  fs.mkdirSync(dir, { recursive: true });
  await p.exposeFunction("storeDraw162", ({ job, draws, worker, token }) => {
    const label = job.exporting ? "encode" : "preview";
    const src = Buffer.from(job.source.split(",")[1], "base64");
    const record = {
      worker,
      token,
      received: job.token,
      graph: job.graph,
      source: sha(src),
      input: sha(decode(src).data),
      draws: draws.map((raw, i) => {
        const data = Uint8Array.from(raw);
        fs.writeFileSync(
          dir + label + "-" + token + "-" + i + ".png",
          encode({ width: 96, height: 64, data }),
        );
        return sha(data);
      }),
    };
    fs.writeFileSync(
      dir + label + "-" + token + ".json",
      JSON.stringify(record, null, 2),
    );
  });
  await p.addInitScript(
    (code) => {
      const W = window.Worker;
      // Keep the offline worker in its original blob, including for file://.
      // A nested importScripts(blob:null/...) can fail for opaque origins.
      const create = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (value) =>
        create(
          value.type === "text/javascript"
            ? new Blob([code, ";\n", value], { type: value.type })
            : value,
        );
      let worker = 0;
      window.Worker = class extends W {
        constructor(url, ...args) {
          super(url, ...args);
          const id = ++worker;
          this.addEventListener("message", ({ data }) => {
            if (!data.trace162) return;
            const { draws, ...job } = data.trace162;
            window.storeDraw162({
              job,
              draws: draws.map((x) => Array.from(x)),
              token: data.token,
              worker: id,
            });
          });
        }
      };
    },
    "(" + observe.toString() + ")()",
  );
}
export function verify(rows) {
  const r = rows.find((r) => r.id === 43 && r.key === "MinSize");
  const records = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json") && /^(preview|encode)-/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(dir + f)));
  assert.equal(records.length, 2);
  const normalized = (g) => {
    const n = structuredClone(g);
    delete n.layers[0].uid;
    return digest(n);
  };
  for (const j of records) {
    assert.equal(j.source, trace.input);
    assert.equal(normalized(j.graph), normalized(trace.graph));
    assert.equal(j.token, j.received);
    assert.equal(j.token, records[0].token);
    assert.deepEqual(j.graph, records[0].graph);
    assert.equal(j.draws.length, 1);
  }
  assert.notEqual(records[0].worker, records[1].worker);
  const summary = {
    historical: trace,
    records,
    preview: r.after,
    encode: r.pngRGBA,
  };
  fs.writeFileSync(dir + "result.json", JSON.stringify(summary, null, 2));
  assert.equal(records[0].draws[0], r.pngRGBA);
  assert.equal(records[1].draws[0], r.after);
}
