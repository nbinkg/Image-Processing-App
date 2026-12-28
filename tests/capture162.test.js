import test from "node:test";
import assert from "node:assert/strict";
import { delta } from "./delta162.js";
import { catalog } from "../app/src/recipes.js";

function fixture() {
  const inputs = { offset: {}, orbital: {}, atlas3: {} };
  const refs = [...catalog.map((x) => x.ref), "original:teal"];
  const versions = ["aaaaaaa", "bbbbbbb"].map((commit) => ({
    commit,
    graphs: Object.fromEntries(refs.map((ref) => [ref, "v1"])),
  }));
  const results = [];
  for (const ref of refs)
    for (const fixture of Object.keys(inputs))
      for (const { commit: rev } of versions) {
        const fresh = {
          ref,
          fixture,
          rev,
          mode: "js",
          uses: [{ kind: "fresh" }],
          graph: "v1",
          rgba: "same",
          preview: "same",
        };
        results.push(fresh);
        if (rev === "bbbbbbb")
          results.push({ ...fresh, uses: [{ kind: "saved:aaaaaaa" }] });
      }
  return { versions, inputs, results, failures: [] };
}
test("CAP162 differentiates unmarked kernel drift from saved-graph migration and incomplete evidence", () => {
  const s = fixture(),
    old = s.results.at(-1),
    fresh = s.results.at(-2);
  assert.deepEqual(delta(s), []);
  old.graph = "v2";
  fresh.rgba = fresh.preview = "different";
  const changes = delta(s);
  assert.deepEqual(
    changes.map((d) => [d.kind, d.graphChanged, d.rgbaChanged]),
    [
      ["saved", true, false],
      ["fresh", false, true],
    ],
  );
  fresh.preview = "stale";
  assert(delta(s).some((x) => x.reason === "PREVIEW_EXPORT"));
  s.results.push(old);
  assert.throws(() => delta(s), /saved:aaaaaaa/);
  s.results.splice(-2);
  assert.throws(() => delta(s), /saved:aaaaaaa/);
});
