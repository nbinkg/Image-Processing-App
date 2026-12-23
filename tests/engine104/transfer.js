// Structured-clone transfer with a buffer round trip. Only read the page clock.
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  const results = await p.evaluate(async () => {
    const url = URL.createObjectURL(
      new Blob(["onmessage=({data})=>postMessage(data,[data.buffer])"], {
        type: "text/javascript",
      }),
    );
    const w = new Worker(url);
    try {
      const rows = [];
      for (const width of [1024, 2048, 4096]) {
        let data = new Uint8ClampedArray(width * width * 3).fill(111);
        const times = [];
        for (let i = 0; i < 31; i++) {
          const start = performance.now();
          for (let j = 0; j < 32; j++) {
            data = await new Promise((res, rej) => {
              w.onmessage = ({ data }) => res(data);
              w.onerror = rej;
              w.postMessage(data, [data.buffer]);
            });
          }
          const ms = (performance.now() - start) / 32;
          if (data.length !== width * width * 3 || data.at(-1) !== 111)
            throw Error("transfer corrupted");
          if (i) times.push(ms);
        }
        const sorted = times.toSorted((a, b) => a - b);
        rows.push({ width, times, p50: sorted[14], p95: sorted[28] });
      }
      return rows;
    } finally {
      w.terminate();
      URL.revokeObjectURL(url);
    }
  });
  console.log(JSON.stringify({ chrome: b.version(), results }, null, 1));
} finally {
  await b.close();
}
