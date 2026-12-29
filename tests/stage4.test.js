import { childStage, stages } from "../scripts/stage4.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
function fixture(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "stage-"));
  t.after(() => fs.rmSync(home, { force: true, recursive: true }));
  const file = path.join(home, "child.cjs"),
    dir = path.join(home, "receipts"),
    outputs = [path.join(home, "output")];
  return {
    file,
    dir,
    outputs,
    lock: {
      source: "a",
      input: "b",
      environment: "c",
      artifact: "d",
      config: "e",
    },
  };
}
test("child heartbeat, failure and both deadlines cannot create a successful receipt", async (t) => {
  const f = fixture(t);
  fs.writeFileSync(
    f.file,
    `const m=process.argv[2]
 if(m==='fail')process.exitCode=1
 if(m==='silent'||m==='talk')setInterval(()=>{if(m==='talk')console.log('tick')},100)`,
  );
  const result = await childStage([f.file, "pass"]);
  assert.ok(result.heartbeats > 0);
  for (const [mode, silent, absolute, error] of [
    ["fail", 2000, 3000, /exit 1/],
    ["silent", 350, 4000, /silence/],
    ["talk", 2000, 460, /absolute/],
  ]) {
    await assert.rejects(
      stages(f)(f.file + " " + mode, { silent, absolute }),
      error,
    );
    assert.deepEqual(fs.readdirSync(f.dir), []);
  }
});
test("only resume an exact contiguous prefix, reject stale lock and artifact", async (t) => {
  const f = fixture(t);
  let count = 0;
  f.execute = async () => {
    fs.writeFileSync(f.outputs[0], String(++count));
    return { durationMs: 1 };
  };
  const first = stages(f);
  await first("a");
  await first("b");
  const next = stages({ ...f, resume: true });
  await next("a");
  await next("b");
  await next("c");
  assert.equal(count, 3);
  for (const k of Object.keys(f.lock))
    assert.throws(
      () =>
        stages({ ...f, resume: true, lock: { ...f.lock, [k]: "different" } }),
      /lock/,
    );
  await assert.rejects(stages({ ...f, resume: true })("x"), /stage changed/);
  fs.appendFileSync(f.outputs[0], "x");
  assert.throws(() => stages({ ...f, resume: true }), /artifacts/);
});
test("a changed source while the child runs or a missing intermediate receipt blocks reuse", async (t) => {
  const f = fixture(t);
  f.execute = async () => ({ durationMs: 10 });
  await assert.rejects(
    stages({ ...f, verifyLock: () => ({ ...f.lock, input: "different" }) })(
      "a",
    ),
    /changed/,
  );
  const run = stages(f);
  await run("first");
  await run("second");
  await run("third");
  fs.unlinkSync(path.join(f.dir, "1.json"));
  assert.throws(() => stages({ ...f, resume: true }), /Incomplete/);
});
