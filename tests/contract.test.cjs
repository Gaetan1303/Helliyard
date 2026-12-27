const { test } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const Ajv = require("ajv");
const schema = require("../contracts/v1.json");
const check = new Ajv().compile(schema);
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
  for (const x of [read, go]) assert.ok(check(x));
  const [start, arrival] = run(read, go);
  assert.equal(start.minute, 480);
  assert.equal(arrival.minute, 525);
  assert.deepEqual(arrival.events, [
    { type: "arrival", minute: 525, to: "city" },
  ]);
  assert.deepEqual(run(read, go), [arrival, arrival]);
  const bad = { ...go, minutes: 1 };
  assert.equal(check(bad), false);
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
