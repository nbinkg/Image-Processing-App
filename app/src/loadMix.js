// Main bundle only. Web and single-file builds both pass these bytes through
// the existing scan resolver. Workers receive only the requested textures.
import { mixFiles, mixFile } from "./mixStock.js";
const sources = import.meta.glob("./mix/*.{jpg,png,webp}", {
  eager: true,
  query: "?inline",
  import: "default",
});
export const bundledMix = Object.freeze(
  Object.fromEntries(
    Object.keys(mixFiles).flatMap((sha) => {
      // Black paper already ships inside the worker for Paper Scan.
      if (mixFiles[sha].paper)
        return [
          [sha, Object.freeze({ name: "Black paper", workerStock: sha })],
        ];
      const data = sources["./mix/" + mixFile(sha)];
      return data
        ? [
            [
              sha,
              Object.freeze({
                name: "Stock " + mixFile(sha),
                data,
              }),
            ],
          ]
        : [];
    }),
  ),
);
