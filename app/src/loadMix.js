// Main bundle only. Web and single-file builds both pass these bytes through
// the existing scan resolver. Workers receive only the requested textures.
import { mixFiles } from "./mixStock.js";
const sources = import.meta.glob("./mix/*.jpg", {
  eager: true,
  query: "?inline",
  import: "default",
});
export const bundledMix = Object.freeze(
  Object.fromEntries(
    Object.keys(mixFiles).flatMap((sha) => {
      const data = sources["./mix/" + sha + ".jpg"];
      return data
        ? [
            [
              sha,
              Object.freeze({
                name: "Stock " + sha.slice(0, 12) + ".jpg",
                data,
              }),
            ],
          ]
        : [];
    }),
  ),
);
