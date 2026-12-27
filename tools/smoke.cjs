const { spawnSync } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const path = require("node:path");
const dir = mkdtempSync(
  path.join(require("node:os").tmpdir(), "helliyard-test-"),
);
delete process.env.ELECTRON_RUN_AS_NODE;
delete process.env.HELLIYARD_SLOT;
try {
  const r = spawnSync(
    require("electron"),
    [".", "--smoke", "--user-data-dir=" + dir],
    { windowsHide: true, timeout: 45000, encoding: "utf8" },
  );
  console.log(r.stdout, r.stderr);
  if (r.status !== 0 || !r.stdout.includes("SMOKE OK"))
    throw Error("Electron test failed");
} finally {
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
}
