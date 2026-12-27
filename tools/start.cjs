delete process.env.ELECTRON_RUN_AS_NODE;
if (process.argv.includes("--unity")) {
  const exe = require("node:path").resolve("dist/Player/Surface.exe");
  if (!require("node:fs").existsSync(exe))
    throw Error("Build the Unity Player first: tools/unity.ps1");
  process.env.HELLIYARD_PLAYER = exe;
}
const child = require("node:child_process").spawn(require("electron"), ["."], {
  stdio: "inherit",
});
child.on("exit", (code) => (process.exitCode = code ?? 1));
