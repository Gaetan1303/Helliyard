const { execFileSync: run } = require("node:child_process");
const path = require("node:path");
const { mkdirSync, statSync } = require("node:fs");
const assert = require("node:assert/strict");
const root = run("go", ["env", "GOROOT"], { encoding: "utf8" }).trim();
const host = path.join(root, "lib/wasm/wasm_exec_node.js");
const opt = {
  env: { ...process.env, GOOS: "js", GOARCH: "wasm" },
  stdio: "inherit",
};
mkdirSync("dist", { recursive: true });
run(
  "go",
  [
    "test",
    "-trimpath",
    "-c",
    "-o",
    "dist/kernel.test.wasm",
    "./backend/kernel",
  ],
  opt,
);
run(process.execPath, [host, "dist/kernel.test.wasm", "-test.v"], {
  env: {},
  stdio: "inherit",
});
const build = ["build", "-trimpath", "-buildvcs=false", "-o"];
run("go", [...build, "dist/preview.exe", "./wasm"]);
run("go", [...build, "dist/preview.wasm", "./wasm"], opt);
for (const destinations of [
  ["city", "helliyard", "hameau-des-passeurs"],
  ["city", "city"],
  Array(9).fill(["city", "helliyard"]).flat(),
]) {
  const input = JSON.stringify({ v: 1, destinations });
  const start = performance.now();
  const native = run("dist/preview.exe", [input], {
    env: {},
    encoding: "utf8",
  });
  const middle = performance.now();
  const portable = run(process.execPath, [host, "dist/preview.wasm", input], {
    env: {},
    encoding: "utf8",
  });
  const end = performance.now();
  assert.deepEqual(JSON.parse(portable), JSON.parse(native));
  console.log(
    "Identical preview including startup (ms)",
    Math.round(middle - start),
    Math.round(end - middle),
  );
}
console.log("WASM bytes", statSync("dist/preview.wasm").size);
