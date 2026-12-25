// Visible controls and rendered previews only. No application internals or response bodies.
import { digest, sha } from "./paper.js";
import { snapshot } from "./ui.js";
const panel = ".aside_controls .param-control:visible";
export function schemaDelta(base, now) {
  const keys = (rows) => {
    const seen = new Map();
    return new Map(
      rows.map((c) => {
        const n = 1 + (seen.get(c.label) || 0);
        seen.set(c.label, n);
        return [
          c.label + "#" + n,
          digest({
            order: c.order,
            inputs: c.inputs.map(({ value, ...attrs }) => attrs),
            widgets: c.widgets,
          }),
        ];
      }),
    );
  };
  const a = keys(base),
    b = keys(now);
  return {
    shown: [...b.keys()].filter((k) => !a.has(k)),
    hidden: [...a.keys()].filter((k) => !b.has(k)),
    changed: [...a.keys()].filter((k) => b.has(k) && a.get(k) !== b.get(k)),
  };
}
export async function schema(page) {
  const state = await snapshot(page);
  const widgets = await page.locator(panel).evaluateAll((rows) =>
    rows.map((r) =>
      Array.from(
        r.querySelectorAll(
          "select,button,[role=switch],[role=radio],[role=checkbox]",
        ),
      )
        .filter((n) => n.getClientRects().length)
        .map((n) => ({
          role: n.getAttribute("role") || n.localName,
          label: n.getAttribute("aria-label") || n.innerText.trim(),
          disabled: n.matches(":disabled,[aria-disabled=true]"),
          checked: n.getAttribute("aria-checked"),
          options: n.options ? Array.from(n.options, (o) => o.text) : undefined,
        })),
    ),
  );
  if (widgets.length !== state.controls.length) throw Error("BLOCKED_SCHEMA");
  return {
    ...state,
    controls: state.controls.map((r, i) => ({ ...r, widgets: widgets[i] })),
  };
}
// A screenshot is only a readiness signal, never an acceptance reference.
// Check the state on both sides of the compositor frames, including swatches.
export async function settle(page, verify = () => {}, timeout = 9000) {
  const start = performance.now(),
    canvas = page.locator(".canvas-container canvas:visible");
  let previous,
    frames = 0,
    problem;
  while (performance.now() - start < timeout) {
    await page.waitForFunction(
      () => !document.querySelector('.canvas-container [aria-busy="true"]'),
      null,
      { polling: "raf", timeout },
    );
    const state = await snapshot(page);
    try {
      verify(state);
    } catch (e) {
      problem = e;
      previous = null;
      continue;
    }
    const preview = sha(
      await canvas.screenshot({ timeout, animations: "allow", scale: "css" }),
    );
    frames++;
    const signature = digest([state, preview]);
    if (
      previous === signature &&
      digest(await snapshot(page)) === digest(state)
    ) {
      return {
        state,
        preview,
        frames,
        ms: Math.round(performance.now() - start),
      };
    }
    previous = signature;
  }
  throw problem ?? Error("BLOCKED_UNSTABLE");
}
export async function observeControl(page, label, value, instance = 1) {
  const current = await schema(page),
    row = current.controls.filter((c) => c.label === label)[instance - 1];
  if (!row) throw Error("BLOCKED_CONDITIONAL");
  const control = page.locator(panel).nth(row.order);
  const box = control.locator("input[type=number]:visible");
  const slider = control.locator("input[type=range]:visible");
  const field = row.inputs.find((x) => ["number", "range"].includes(x.type));
  if (
    !field ||
    field.disabled ||
    !Number.isFinite(value) ||
    value < +field.min ||
    value > +field.max
  )
    throw Error("BLOCKED_CONTROL");
  if ((await box.count()) === 1) {
    await box.fill(String(value));
    await box.press("Enter");
    await box.press("Tab");
  } else {
    const count =
      (value - Number(await slider.inputValue())) / Number(field.step || 1);
    if (!Number.isInteger(count) || Math.abs(count) > 64)
      throw Error("BLOCKED_STEP");
    for (let j = 0; j < Math.abs(count); j++)
      await slider.press(count < 0 ? "ArrowLeft" : "ArrowRight");
  }
  const proof = await settle(page, (s) => {
    const next = s.controls.filter((c) => c.label === label)[instance - 1];
    if (!next?.inputs.some((x) => +x.value === value))
      throw Error("BLOCKED_READBACK");
  });
  return { ...proof, schema: await schema(page) };
}
// Reference identity intentionally excludes engine hashes and display IDs.
export function identity(row) {
  return digest({
    input: row.input.sha256,
    w: row.input.width,
    h: row.input.height,
    crop: row.input.crop,
    size: row.size,
    state: row.readback,
    effect: row.target.effect,
    mode: row.target.mode,
  });
}
export function referenceIndex(series) {
  const out = new Map();
  for (const { root, data } of series)
    for (const row of data.cases) {
      if (row.status !== "COMPLETE") continue;
      if (
        !row.output?.rgba ||
        !row.readback ||
        digest(row.readback) !== row.expectedState
      )
        throw Error("BLOCKED_STATE");
      const key = identity(row);
      if (!out.has(key)) out.set(key, []);
      out.get(key).push({ root, row });
    }
  return out;
}

// Greedy pair coverage over a bounded user-specified factor grid. A truncated
// design is reported as such. No assumption about independence of controls.
export function pairwise(factors, limit = 12) {
  const keys = Object.keys(factors);
  const lists = Object.values(factors);
  if (
    !keys.length ||
    lists.some(
      (l) => !Array.isArray(l) || !l.length || !l.every(Number.isFinite),
    ) ||
    lists.reduce((n, l) => n * l.length, 1) > 256 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 32
  )
    throw Error("BLOCKED_DESIGN");
  let candidates = [{}];
  keys.forEach((k, i) => {
    candidates = candidates.flatMap((row) =>
      lists[i].map((v) => ({ ...row, [k]: v })),
    );
  });
  const cells = candidates.map((row) =>
    keys.flatMap((k, i) =>
      keys.slice(i).map((j) => JSON.stringify([k, row[k], j, row[j]])),
    ),
  );
  const remaining = new Set(cells.flat()),
    total = remaining.size,
    rows = [];
  while (rows.length < limit && remaining.size) {
    const scores = cells.map((v) =>
      v.reduce((n, k) => n + remaining.has(k), 0),
    );
    const best = scores.indexOf(Math.max(...scores));
    rows.push(candidates[best]);
    for (const k of cells[best]) remaining.delete(k);
  }
  return { total, missing: remaining.size, rows };
}
