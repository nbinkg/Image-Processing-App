import fs from "node:fs";
import { parse } from "csv-parse/sync";
export const dir = "effect-still-codex-handoff-v2-qa/";
const read = (name) =>
  parse(fs.readFileSync(dir + "research/effect-app-" + name + ".csv"), {
    bom: true,
    from_line: 2,
  });
export const catalog = read("catalog-2026-12-20"),
  effects = read("controls-77"),
  presets = read("preset-recipes-2026-12-20");
export const names = [effects, presets].map((rows, k) =>
  rows.map((r) => {
    let c = catalog.find(
      (a) => a[1] === r[1] && a[2] === (k ? "preset" : "effect"),
    );
    if (!c) throw Error(r[1]);
    return [c[1], c[3], c[0]];
  }),
);
if (process.argv.includes("--write-names"))
  fs.writeFileSync("app/src/names.json", JSON.stringify(names));
