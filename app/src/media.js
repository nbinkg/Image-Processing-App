// History owns encoded sources. Only the selected source needs full editor pixels.
// Thumbnails belong to source identities, never to serialized projects.
export function mediaPixels(decode, selected) {
  const thumbs = new WeakMap(),
    pending = new WeakMap();
  let active,
    image,
    queue = Promise.resolve();

  async function thumbnail(source, frame) {
    if (thumbs.has(source)) return;
    const { width, height, data } = frame;
    const scale = Math.min(1, 384 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    let bitmap;
    try {
      bitmap = await createImageBitmap(new ImageData(data, width, height), {
        resizeWidth: canvas.width,
        resizeHeight: canvas.height,
        resizeQuality: "high",
      });
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      thumbs.set(source, canvas.toDataURL());
    } finally {
      bitmap?.close();
      canvas.width = canvas.height = 0;
    }
  }

  function load(source, needed) {
    const task = queue.then(async () => {
      if (!needed()) return;
      const frame = await decode(source);
      if (!needed()) return;
      if (!thumbs.has(source)) {
        // A thumbnail failure must not reject a valid source.
        try {
          await thumbnail(source, frame);
        } catch {
          thumbs.set(source, source.data);
        }
      }
      if (needed()) return frame;
    });
    queue = task.then(
      () => {},
      () => {},
    );
    return task;
  }
  function remember(source, frame) {
    active = source;
    image = frame;
  }
  function current(source) {
    if (active === source && image) return image;
    if (pending.has(source)) return pending.get(source);
    remember();
    const task = load(source, () => selected() === source)
      .then((frame) => {
        if (frame && selected() === source) {
          remember(source, frame);
          return frame;
        }
      })
      .finally(() => pending.delete(source));
    pending.set(source, task);
    return task;
  }
  return { load, current, remember, thumbnail: (source) => thumbs.get(source) };
}
