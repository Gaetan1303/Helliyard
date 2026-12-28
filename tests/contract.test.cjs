const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const Ajv = require("ajv");
const check = new Ajv().compile(require("../contracts/response_v1.json"));
const request = new Ajv().compile(require("../contracts/request_v1.json"));
const read = { v: 1, type: "read" };
const go = { v: 1, type: "travel", id: "a", revision: 0, to: "city" };
function session(t) {
  const dir = mkdtempSync(join(require("node:os").tmpdir(), "journey-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const save = join(dir, "test.save");
  return (...commands) =>
    execFileSync(join("dist", "helliyard.exe"), ["-save", save], {
      encoding: "utf8",
      input: commands.map((x) => JSON.stringify(x)).join("\n") + "\n",
    })
      .trim()
      .split("\n")
      .map((line) => {
        const v = JSON.parse(line);
        assert.ok(check(v), JSON.stringify(check.errors));
        return v;
      });
}
test("journey survives restart, rejection and retry", (t) => {
  const run = session(t);
  for (const x of [read, go]) {
    assert.ok(request(x));
    assert.ok(!check(x));
  }
  const [start, arrival] = run(read, go);
  assert.equal(start.minute, 480);
  assert.equal(arrival.minute, 525);
  assert.deepEqual(arrival.events, [
    { type: "arrival", minute: 525, to: "city" },
  ]);
  assert.deepEqual(run(read, go), [arrival, arrival]);
  const bad = { ...go, minutes: 1 };
  assert.equal(request(bad), false);
  assert.ok(!request(arrival));
  assert.ok(!check({ ...arrival, extra: true }));
  assert.equal(run(bad)[0].error, "bad_request");
  assert.deepEqual(run(read), [arrival]);
  const replay = session(t);
  assert.deepEqual(replay(go), [arrival]);
});
test("C# reads Go response", (t) => {
  const [v] = session(t)(go);
  const output = execFileSync(
    "dotnet",
    ["run", "--project", "tests/Adapter.csproj"],
    { encoding: "utf8", input: JSON.stringify(v) + "\n" },
  );
  assert.match(output, /Projection OK/);
});

test("Game-Reprise loop, restart after each command", (t) => {
  const run = session(t);
  const oracle = require("../backend/kernel/loop.json");
  const commands = [
    read,
    { type: "snare" },
    { type: "travel", to: "city" },
    { type: "streets" },
    { type: "discover" },
    { type: "travel", to: "helliyard" },
  ];
  for (const [i, step] of commands.entries()) {
    const command = i
      ? { v: 1, id: String(i), revision: i - 1, ...step }
      : read;
    assert.ok(request(command));
    const [view] = run(command);
    assert.equal(view.revision, i);
    for (const [key, value] of Object.entries(oracle[i]))
      assert.deepEqual(view[key], value, key);
    assert.deepEqual(run(read), [view]);
  }
  assert.equal(
    run({ v: 1, type: "snare", id: "again", revision: 5 })[0].error,
    "unavailable",
  );
});
