// Fail on new output, state drift, incomplete snapshots or a changed saved look.
// No auto-approval by preset name or by a previous native verdict.
import assert from "node:assert/strict";
export function delta(snapshot) {
  const [before, after] = snapshot.versions;
  const names = ["offset", "orbital", "atlas3"];
  assert.deepEqual(Object.keys(snapshot.inputs), names);
  const refs = Object.keys(before.graphs);
  assert.equal(
    refs.length,
    refs.every((k) => k.startsWith("original:")) ? 141 : 145,
  );
  assert.deepEqual(Object.keys(after.graphs).sort(), [...refs].sort());
  const failures = [...snapshot.failures];
  const jobs = new Map();
  for (const {
    ref,
    fixture,
    rev,
    mode,
    uses,
    rgba,
    graph,
    preview,
  } of snapshot.results) {
    assert.equal(mode, "js");
    for (const { kind } of uses) {
      const key = [rev, ref, fixture, kind].join("|");
      assert(!jobs.has(key), key);
      jobs.set(key, { rgba, graph });
      if (rgba !== preview) failures.push({ key, reason: "PREVIEW_EXPORT" });
    }
  }
  const left = before.commit.slice(0, 7),
    right = after.commit.slice(0, 7);
  assert.notEqual(left, right);
  for (const ref of refs)
    for (const fixture of names) {
      const fetch = (rev, use = "fresh") => {
        const key = [rev, ref, fixture, use].join("|");
        assert(jobs.has(key), key);
        return jobs.get(key);
      };
      const a = fetch(left),
        b = fetch(right),
        saved = fetch(right, "saved:" + left);
      assert.equal(a.graph, before.graphs[ref]);
      assert.equal(b.graph, after.graphs[ref]);
      for (const [kind, value] of [
        ["saved", saved],
        ["fresh", b],
      ]) {
        if (value.rgba !== a.rgba || value.graph !== a.graph)
          failures.push({
            ref,
            fixture,
            kind,
            graphChanged: value.graph !== a.graph,
            rgbaChanged: value.rgba !== a.rgba,
          });
      }
    }
  return failures;
}
