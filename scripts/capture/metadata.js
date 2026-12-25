// CDP metadata only, stripped of paths, query strings, headers and request IDs.
export async function metadata(cdp, phase, requests) {
  const pending = new Map(),
    cache = new Set();
  cdp.on("Network.requestWillBeSent", (e) => {
    const url = new URL(e.request.url);
    const row = {
      phase: phase(),
      type: e.type,
      scheme: url.protocol,
      initiator: e.initiator.type,
      firstParty: /(^|\.)effect\.app$/.test(url.hostname),
    };
    if (url.protocol === "https:") {
      const name = url.pathname.split("/").pop();
      if (
        /\.(jpe?g|webp|svg|avif|png|bmp|gif|ktx2?|dds|exr|hdr|bin|wasm|cube|tiff?)$/i.test(
          name,
        ) &&
        /^[a-z0-9._%-]{1,120}$/i.test(name)
      )
        row.asset = name;
    }
    requests.push(row);
    pending.set(e.requestId, row);
  });
  cdp.on("Network.requestServedFromCache", (e) => cache.add(e.requestId));
  cdp.on("Network.responseReceived", (e) => {
    const row = pending.get(e.requestId);
    if (!row) return;
    const r = e.response;
    Object.assign(row, {
      type: e.type,
      mime: r.mimeType,
      status: r.status,
      cache: cache.has(e.requestId) || !!r.fromDiskCache,
      sw: !!r.fromServiceWorker,
    });
  });
  cdp.on("Network.loadingFinished", (e) => {
    let row = pending.get(e.requestId);
    if (row) row.bytes = e.encodedDataLength;
  });
  cdp.on("Network.loadingFailed", (e) => {
    const r = pending.get(e.requestId);
    if (r) r.failed = true;
  });
  await cdp.send("Network.enable");
}
