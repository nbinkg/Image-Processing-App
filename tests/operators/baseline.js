import "../../scripts/capture/preload.js";
// Run against the unmodified audit revision, never regenerate expectations from the candidate.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { checkCatalog, sha } from "./contract.js";
import { checkAssets } from "./assets.js";
const ref = "8cd6e1bb286ca3feeec71ff2616ac8a81c4d59f2";
execFileSync("git", ["diff", "--exit-code", ref, "--", "app/src"], {
  stdio: "ignore",
});
const x = checkCatalog(),
  assets = checkAssets();
const rows = x.slots.map((s) => [
  s.slot,
  s.marker,
  s.add,
  Number(s.pairs.some((p) => p.drift)),
  s.mapping,
  sha(s.pairs.map((p) => p.solo)),
  sha(s.pairs.map((p) => p.stack)),
]);
fs.writeFileSync(
  "qa/v101/operators/baseline.csv",
  [
    "slot,marker,add,different,mapping,solo_pair_sha256,prefix_pair_sha256",
    ...rows.map((r) => r.join(",")),
  ].join("\n") + "\n",
  { flag: "wx" },
);
fs.writeFileSync(
  "qa/v101/operators/baseline.json",
  JSON.stringify(
    {
      ref,
      groups: x.groups,
      assets: assets.map(({ id, mode, input, warm, cold, cacheStale }) => ({
        id,
        mode,
        input,
        warm,
        cold,
        cacheStale,
      })),
    },
    null,
    1,
  ) + "\n",
  { flag: "wx" },
);
console.log({
  slots: rows.length,
  drift: rows.filter((r) => r[3]).length,
  stale: assets.filter((r) => r.cacheStale).length,
});
