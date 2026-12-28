import { digest } from "./paper.js";
export const fields = [
  "Blend",
  "Opacity",
  "textureMode",
  "opacity",
  "texScale",
  "brightness",
  "contrast",
  "distortion",
  "distorion scale",
];
const noiseFields = [
  "Blend",
  "Opacity",
  "amount",
  "size",
  "floor",
  "chroma",
  "shadow",
  "mid-tone",
  "highlight",
  "speed",
];
export function expected(item) {
  if (!item.mode) return [];
  if (item.effect === "Dither") {
    const { pattern, index, colors, distance, strength, gamma, step } = item;
    return [
      "Normal",
      100,
      pattern,
      index,
      null,
      colors,
      distance,
      strength,
      gamma,
      step,
    ];
  }
  const p = item.graph.layers[0].params;
  const layer = item.graph.layers[0];
  const noise = item.effect === "Noise";
  if (
    item.graph.layers.length !== 1 ||
    layer.id !== (noise ? 76 : 61) ||
    !layer.enabled ||
    layer.opacity !== 1 ||
    layer.blend !== "Normal" ||
    layer.masks.length ||
    (noise
      ? item.mode !== "Still" || item.speed !== 0
      : !["White", "Black"].includes(p.Mode) || p.Mode !== item.mode)
  )
    throw Error("BLOCKED_TARGET");
  if (noise)
    return [
      "Normal",
      100,
      p.Amount,
      p.Size,
      p.Floor,
      p.Chroma,
      p.Shadows,
      p.Mids,
      p.Highlights,
      item.speed,
    ];
  return [
    "Normal",
    100,
    p.Mode === "Black" ? 1 : 0,
    p.Amount,
    p.TextureScale,
    p.Brightness,
    p.Contrast,
    p.Distortion,
    p.DistortionScale,
  ];
}
const panel = ".aside_controls .param-control:visible";
const rows = ".layers__item:visible";
export async function snapshot(page) {
  const layerState = await page.locator(rows).evaluateAll((nodes) =>
    nodes.map((el) => ({
      name: el.querySelector(".layers__name")?.innerText.trim().toLowerCase(),
      eye: el.querySelector(".layers__icon_eye")?.getAttribute("aria-label"),
      group: el.classList.contains("layers__group"),
      masks: el.querySelectorAll(".layers__mask-name").length,
    })),
  );
  const controls = await page.locator(panel).evaluateAll((nodes) =>
    nodes.map((el, order) => {
      const text = el.innerText.trim();
      return {
        order,
        label: text.split("\n")[0],
        text,
        inputs: Array.from(el.querySelectorAll("input"))
          .filter((x) => x.getClientRects().length)
          .map((x) => ({
            type: x.type,
            value: x.value,
            min: x.min,
            max: x.max,
            step: x.step,
            disabled: x.disabled,
          })),
      };
    }),
  );
  const frame = await page.locator(".tl-time__current:visible").allInnerTexts();
  // Newer UI puts the current time and duration in a single visible label.
  if (!frame[0]) {
    const labels = await page.locator(".tl-time__duration:visible").allInnerTexts();
    if (labels.length === 1)
      frame[0] = labels[0].match(/^\s*(\d+:\d{2}\.\d+)\s*\/\s*\d+:\d{2}\.\d+\s*$/)?.[1];
  }
  return {
    layerState,
    controls,
    maskCount: await page.locator(".layers__mask-name:visible").count(),
    frame: frame[0] || "UNKNOWN",
    seed: "UNKNOWN",
    format: await page
      .locator(".export-menu-button__format:visible")
      .innerText(),
    canvas: await page.locator(".canvas-container canvas:visible").count(),
  };
}
export function verify(state, item, checkValues = true) {
  const exp = expected(item);
  if (
    state.canvas !== 1 ||
    state.format !== "PNG" ||
    state.maskCount ||
    state.controls.length !== exp.length ||
    state.layerState.length !== Number(!!item.mode)
  )
    throw Error("BLOCKED_STATE");
  if (!item.mode) return;
  const l = state.layerState[0];
  const noise = item.effect === "Noise";
  const dither = item.effect === "Dither";
  if (
    l.name !== (dither ? "dither" : noise ? "noise" : "paper scan") ||
    l.eye !== "Hide layer" ||
    l.group ||
    l.masks
  )
    throw Error("BLOCKED_LAYER");
  for (const [i, row] of state.controls.entries()) {
    if (
      row.label !== (dither ? ditherFields : noise ? noiseFields : fields)[i] ||
      row.order !== i
    )
      throw Error("BLOCKED_LAYOUT");
    if (!i) {
      if (row.text !== "Blend\nNormal" || row.inputs.length)
        throw Error("BLOCKED_BLEND");
      continue;
    }
    if (dither && i === 3) {
      if (
        row.inputs.length !== 1 ||
        row.inputs[0].type !== "range" ||
        row.inputs[0].disabled ||
        (checkValues &&
          (+row.inputs[0].value !== item.index ||
            row.text !== "Color Palette\n" + item.palette))
      )
        throw Error("BLOCKED_PALETTE");
      continue;
    }
    if (dither && i === 4) {
      if (
        row.inputs.length !== 18 ||
        row.inputs.some(
          (s, j) =>
            s.type !== "color" ||
            !/^#[0-9a-f]{6}$/i.test(s.value) ||
            (checkValues &&
              (s.disabled !== j >= item.colors ||
                (item.swatches?.[j] && s.value !== item.swatches[j]))),
        )
      )
        throw Error("BLOCKED_SWATCHES");
      continue;
    }
    if (
      row.inputs.length !== 2 ||
      row.inputs.map((v) => v.type).join() !== "number,range" ||
      row.inputs.some(
        (v) => v.disabled || v.value === "" || !Number.isFinite(+v.value),
      )
    )
      throw Error("BLOCKED_CONTROL_" + i);
    if (checkValues && row.inputs.some((v) => Number(v.value) !== exp[i]))
      throw Error("BLOCKED_READBACK_" + i);
  }
}
export async function configure(page, item, profiler) {
  const state = await snapshot(page);
  verify(state, item, false);
  const values = expected(item);
  for (let i = 1; i < values.length; i++) {
    if (item.effect === "Dither" && i === 3) {
      await selectDitherPalette(page, item.index, !!profiler);
      continue;
    }
    if (item.effect === "Dither" && i === 4) continue;
    if (state.controls[i].inputs.every((v) => Number(v.value) === values[i]))
      continue;
    const input = page
      .locator(panel)
      .nth(i)
      .locator("input[type=number]:visible");
    await input.fill(String(values[i]));
    await input.press("Enter");
    await input.press("Tab");
    if (profiler)
      await page.waitForFunction(
        ([index, value]) => {
          const c = Array.from(
            document.querySelectorAll(".aside_controls .param-control"),
          ).filter((x) => x.getClientRects().length)[index];
          return (
            c &&
            Array.from(c.querySelectorAll("input")).every(
              (x) => +x.value === value,
            )
          );
        },
        [i, values[i]],
      );
    else await page.waitForTimeout(160);
  }
  if (item.edit) {
    const colors = page.locator(panel).nth(4).locator("input[type=color]");
    for (const [i, v] of item.swatches.entries()) await colors.nth(i).fill(v);
  }
  if (profiler) return profiler(page, (s) => verify(s, item));
  await page.waitForTimeout(800);
  const a = await snapshot(page);
  verify(a, item);
  await page.waitForTimeout(350);
  const b = await snapshot(page);
  verify(b, item);
  if (digest(a) !== digest(b)) throw Error("BLOCKED_UNSTABLE");
  return b;
}
export async function openChart(page, bytes, name, beforeUpload, profiler) {
  page.setDefaultTimeout(6500);
  await page.goto("https://effect.app/", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });
  const launch = page.getByRole("link", { name: "Launch App" }).first(),
    upload = page
      .getByText("Upload", { exact: true })
      .filter({ visible: true })
      .first();
  await launch.or(upload).first().waitFor({ timeout: 22000 });
  if (await launch.isVisible()) await launch.click();
  await upload.waitFor({ timeout: 20000 });
  await page
    .getByText(/^free$/i)
    .filter({ visible: true })
    .first()
    .waitFor({ timeout: 12000 })
    .catch(() => {
      throw Error("BLOCKED_LOGIN_OR_PLAN");
    });
  if (new URL(page.url()).origin !== "https://effect.app")
    throw Error("BLOCKED_ORIGIN");
  await beforeUpload?.();
  const [input] = await Promise.all([
    page.waitForEvent("filechooser"),
    upload.click(),
  ]);
  await input.setFiles({ name, mimeType: "image/png", buffer: bytes });
  await page
    .locator(".canvas-container canvas:visible")
    .waitFor({ timeout: 18000 });
  if (profiler) await profiler(page, (s) => verify(s, {}));
  else await page.waitForTimeout(1200);
  const s = await snapshot(page);
  if (s.layerState.length) throw Error("BLOCKED_NONEMPTY_STACK");
}
export async function addNoise(page) {
  await page
    .locator(".card__name:visible")
    .filter({ hasText: /^noise$/i })
    .click();
  await page
    .locator(panel)
    .nth(noiseFields.length - 1)
    .waitFor();
  await page.waitForTimeout(400);
}
export async function paper(page) {
  await page
    .locator(".card__name:visible")
    .filter({ hasText: /^paper scan$/i })
    .click();
  await page.locator(panel).nth(8).waitFor();
  await page.waitForTimeout(400);
}

export async function addDither(page, events = false) {
  await page
    .locator(".card__name:visible")
    .filter({ hasText: /^dither$/i })
    .click();
  await page.locator(panel).nth(9).waitFor();
  if (!events) await page.waitForTimeout(800);
}
export async function selectDitherPalette(page, index, events = false) {
  const slider = page.locator(panel).nth(3).locator("input[type=range]");
  const delta = index - Number(await slider.inputValue());
  for (let i = 0; i < Math.abs(delta); i++)
    await slider.press(delta < 0 ? "ArrowLeft" : "ArrowRight");
  if (!events) await page.waitForTimeout(300);
  if (Number(await slider.inputValue()) !== index)
    throw Error("BLOCKED_PALETTE");
}

const ditherFields = [
  "Blend",
  "Opacity",
  "pattern type",
  "Color Palette",
  "Palette",
  "color count",
  "distance mode",
  "dither strength",
  "gamma",
  "pixelStep",
];
