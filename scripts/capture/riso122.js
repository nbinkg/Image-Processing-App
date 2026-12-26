// CAP122. Only the approved image response is read, never application code.
import fs from "node:fs";
import { decode } from "fast-png";
import { adapter, plan, fields } from "./print120.js";
import { capture } from "./capture.js";
import { prepare, exclusive, home, runPath } from "./session.js";
import { openSeries, saveSeries } from "./series.js";
import { sha, digest } from "./paper.js";
const tag = process.argv[2];
if (!["normal", "blocked", "photo", "shift"].includes(tag)) throw Error("case");
prepare();
await exclusive(home, async () => {
  const dir = ".private/cap122/";
  const photo = tag === "photo";
  const example = plan(58, "grain"),
    row = example.data.cases[0];
  const bytes = fs.readFileSync(
    photo
      ? home + "/paper121-photo/raster-holdout.png"
      : example.root + "/" + row.input.file,
  );
  const { width, height } = decode(bytes);
  const input = { ...row.input, width, height, sha256: sha(bytes) };
  const size = {
    width,
    height,
    excludedXYXY: [0, photo ? 500 : 416, width, height],
  };
  const target = { ...row.target, dimensions: [width, height] };
  if (photo) target.values[fields[58].indexOf("GrainScale")] = 0.5;
  if (tag === "shift")
    target.values[fields[58].indexOf("ShiftA")] = [0.01, -0.01];
  const key = digest([input, size, target, tag]);
  const root = runPath("riso122-" + tag);
  const { data, finish } = openSeries(root, {
    kind: "riso122",
    input,
    bytes,
    source: "CAP122 solo plate A, normal 100%, full crop",
    check: adapter.verify,
    cases: [
      { id: tag, input, size, target, key, status: "PENDING", attempts: [] },
    ],
  });
  if (data.cases[0].status === "COMPLETE") return;
  const records = new Map(),
    block = tag === "blocked",
    write = () =>
      fs.writeFileSync(
        dir + tag + ".json",
        JSON.stringify([...records.values()], null, 2),
      );
  let session;
  const preparePage = async (page) => {
    const c = (session = await page.context().newCDPSession(page));
    await c.send("Network.enable");
    await c.send("Network.setCacheDisabled", { cacheDisabled: true });
    await c.send("Network.setBypassServiceWorker", { bypass: true });
    if (block)
      await c.send("Network.setBlockedURLs", {
        urls: ["*/riso-pattern.webp", "*/riso-pattern.webp?*"],
      });
    c.on("Network.requestWillBeSent", ({ requestId, request }) => {
      const u = new URL(request.url);
      if (u.protocol === "https:" && u.pathname.endsWith("/riso-pattern.webp"))
        records.set(requestId, {
          url: u.origin + u.pathname,
          block,
          cacheDisabled: true,
          bypassSW: true,
        });
    });
    for (const [event, fn] of Object.entries({
      requestServedFromCache: () => ({ cached: true }),
      responseReceived: ({ response: r, type }) => ({
        type,
        status: r.status,
        mime: r.mimeType,
        disk: r.fromDiskCache,
        sw: r.fromServiceWorker,
        prefetch: r.fromPrefetchCache,
      }),
      loadingFinished: (e) => ({ bytes: e.encodedDataLength }),
      loadingFailed: (e) => ({ failure: e.errorText, reason: e.blockedReason }),
    }))
      c.on("Network." + event, (e) => {
        let a = records.get(e.requestId);
        if (a) {
          Object.assign(a, fn(e));
          write();
        }
      });
  };
  await capture(root, data, data.cases, finish, saveSeries, {
    preparePage,
    profile: true,
    viewport: { width: 1920, height: 1100 },
    requireCanvas: target.dimensions,
    adapter: {
      ...adapter,
      async configure(...args) {
        for (
          let i = 0;
          i < 200 &&
          (!records.size ||
            [...records.values()].some((r) => !r.bytes && !r.reason));
          i++
        )
          await new Promise((done) => setTimeout(done, 100));
        write();
        const result = await adapter.configure(...args);
        if (!records.size) throw Error("BLOCKED_NO_REQUEST");
        for (const [requestId, r] of records) {
          if (r.cached || r.sw || r.disk || r.prefetch)
            throw Error("BLOCKED_CACHE");
          if (block) {
            if (r.reason !== "inspector" || r.bytes)
              throw Error("BLOCKED_CONTROL");
          } else {
            if (
              r.type !== "Image" ||
              r.status !== 200 ||
              r.mime !== "image/webp" ||
              !r.bytes
            )
              throw Error("BLOCKED_IMAGE");
            if (tag === "normal") {
              const { body, base64Encoded } = await session.send(
                "Network.getResponseBody",
                { requestId },
              );
              const raw = Buffer.from(
                body,
                base64Encoded ? "base64" : "binary",
              );
              r.sha = sha(raw);
              fs.writeFileSync(dir + "riso-pattern.webp", raw);
              write();
            }
          }
        }
        return result;
      },
    },
  });
});
