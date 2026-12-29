// Capture straight RGBA at the same paint that populates the visible canvas.
// Canvas readback alone loses hidden RGB and rounds partial alpha twice.
export async function recordPaint(page) {
  await page.addInitScript(() => {
    const put = CanvasRenderingContext2D.prototype.putImageData;
    CanvasRenderingContext2D.prototype.putImageData = function (img, ...args) {
      const result = put.call(this, img, ...args);
      if (this.canvas.id === "result")
        this.canvas.qaPaint = { data: img.data.slice(), width: img.width, height: img.height };
      return result;
    };
  });
}

export function previewProof(page) {
  return page.locator("#result").evaluate(async (canvas) => {
    const { width, height } = canvas;
    const paint = canvas.qaPaint;
    if (!paint || paint.width !== width || paint.height !== height)
      throw Error("No matching full paint");
    const visible = canvas.getContext("2d").getImageData(0, 0, width, height).data;
    const raw = paint.data;
    let partial = 0, hidden = 0;
    for (let i = 0; i < raw.length; i += 4) {
      const a = raw[i + 3];
      if (a !== visible[i + 3]) throw Error("Canvas alpha mismatch at " + i / 4);
      for (let j = i; j < i + 3; j++) {
        if (raw[j] === visible[j]) continue;
        if (Math.round(raw[j] * a / 255) !== Math.round(visible[j] * a / 255))
          throw Error("Canvas premultiplied RGB mismatch at byte " + j);
        if (a) partial++;
        else hidden++;
      }
    }
    const hash = async (d) =>
      [...new Uint8Array(await crypto.subtle.digest("SHA-256", d))]
        .map((x) => x.toString(16).padStart(2, "0")).join("");
    return { raw: await hash(raw), canvas: await hash(visible), partial, hidden };
  });
}
