const { test } = require("node:test");
const assert = require("node:assert/strict");
const { join, dirname } = require("node:path");
const { mkdtempSync, rmSync, readFileSync, copyFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const cp = require("node:child_process");
const { createInterface } = require("node:readline");
const { backend } = require("../dist/backend.js");
const read = { v: 1, type: "read" };
const travel = { type: "travel", id: "first", revision: 0, to: "city" };
function slot(t) {
  const dir = mkdtempSync(join(tmpdir(), "Helliyard é "));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5 }));
  return join(dir, "slot.save");
}
test(
  "two independent writers on a clean slot",
  { timeout: 60000 },
  async (t) => {
    const children = [];
    t.after(async () => {
      await Promise.all(
        children.map(
          (child) =>
            new Promise((resolve) => {
              if (child.exitCode !== null || child.signalCode !== null)
                return resolve();
              child.once("close", resolve);
              child.kill();
            }),
        ),
      );
    });
    const save = slot(t);
    const exe = join(dirname(save), "engine.exe");
    copyFileSync(join("dist", "helliyard.exe"), exe);
    function session() {
      const child = cp.spawn(exe, ["-save", save], {
        cwd: dirname(save),
        windowsHide: true,
      });
      children.push(child);
      const lines = createInterface({ input: child.stdout })[
        Symbol.asyncIterator
      ]();
      return async (command) => {
        child.stdin.write(JSON.stringify(command) + "\n");
        return JSON.parse((await lines.next()).value);
      };
    }
    const writers = [session(), session()];
    const both = (...commands) =>
      Promise.all(writers.map((send, i) => send(commands[i] ?? read)));
    assert.deepEqual(
      (await both()).map((x) => x.revision),
      [0, 0],
    );
    const outcomes = await both(
      { v: 1, ...travel },
      { v: 1, ...travel, id: "second", to: "hameau-des-passeurs" },
    );
    const winner = outcomes.find((x) => x.revision === 1);
    assert.ok(winner);
    assert.equal(
      outcomes.filter((x) => x.error === "stale_revision").length,
      1,
    );
    assert.deepEqual(await both(), [winner, winner]);
  },
);
for (const fault of ["timeout", "malformed", "exit"]) {
  test("recover after commit: " + fault, { timeout: 15000 }, async (t) => {
    const save = slot(t);
    const spawn = cp.spawn;
    let count = 0;
    t.mock.method(cp, "spawn", (...args) => {
      const child = spawn(...args);
      if (++count === 1) {
        const push = child.stdout.push.bind(child.stdout);
        child.stdout.push = (chunk, ...rest) => {
          if (chunk === null) return push(chunk, ...rest);
          if (fault === "exit") child.kill();
          if (fault === "malformed")
            return push(Buffer.from('{"v":1,"type":"read"}\n'));
          return true;
        };
      }
      return child;
    });
    const engine = backend(save, 1500);
    t.after(() => engine.stop());
    assert.equal(
      (await engine.ask({ ...travel, extra: true })).error,
      "bad_request",
    );
    assert.equal(count, 0);
    const first = await engine.ask(travel);
    assert.equal(first.revision, 1);
    assert.equal(count, 2);
    assert.deepEqual(JSON.parse(readFileSync(save)).Commands, [
      { v: 1, ...travel },
    ]);
    const current = await engine.ask({
      ...travel,
      id: "second",
      revision: 1,
      to: "helliyard",
    });
    assert.equal(current.revision, 2);
    assert.deepEqual(await engine.ask(travel), current);
  });
}

test("renderer restores controls and retries the same id after IPC loss", async () => {
  const nodes = new Map();
  function element() {
    return {
      children: [],
      dataset: {},
      append(child) {
        this.children.push(child);
      },
      replaceChildren(...children) {
        this.children = children;
      },
      querySelectorAll() {
        return this.children;
      },
    };
  }
  const document = {
    createElement: element,
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, element());
      return nodes.get(id);
    },
  };
  const sent = [];
  const view = {
    ...require("../backend/kernel/loop.json")[0],
    revision: 0,
    choices: [{ to: "city", minutes: 45 }],
    actions: [],
    events: [],
  };
  let reads = 0;
  const surface = {
    async read() {
      if (++reads === 1) throw Error("offline");
      return view;
    },
    async send(intent) {
      sent.push(intent);
      if (sent.length === 1) throw Error("lost");
      return { ...view, position: "city", minute: 525 };
    },
  };
  require("node:vm").runInNewContext(readFileSync("dist/renderer.js", "utf8"), {
    document,
    window: { surface },
    crypto: require("node:crypto"),
  });
  await new Promise((resolve) => setImmediate(resolve));
  const routes = nodes.get("routes");
  assert.match(routes.children[0].textContent, /Relire/);
  await routes.children[0].onclick();
  assert.equal(routes.children[0].dataset.to, "city");
  await routes.children[0].onclick();
  assert.equal(routes.children.length, 2);
  await routes.children[0].onclick();
  assert.ok(sent[0].id);
  assert.deepEqual(sent[0], sent[1]);
  assert.equal(nodes.get("clock").textContent, "08:45");
});
