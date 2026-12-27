import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import type { View } from "./backend";
export function player(exe: string) {
  const dir = mkdtempSync(join(tmpdir(), "helliyard-"));
  const path = (name: string) => join(dir, name);
  const child = spawn(exe, ["--bridge", dir], { stdio: "ignore" });
  let alive = true;
  child.on("error", console.error);
  const closed = new Promise<void>((resolve) =>
    child.once("close", () => {
      alive = false;
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
      } catch (e) {
        console.error(e);
      } finally {
        resolve();
      }
    }),
  );
  return {
    publish(view: View) {
      if (!alive) return;
      try {
        writeFileSync(path("state.tmp"), JSON.stringify(view));
        renameSync(path("state.tmp"), path("state.json"));
      } catch (e) {
        console.error(e);
      }
    },
    ack() {
      try {
        return readFileSync(path("ack"), "utf8");
      } catch {
        return "";
      }
    },
    async stop() {
      if (alive) {
        try {
          writeFileSync(path("stop"), "");
        } catch (e) {
          console.error(e);
        }
        const timer = setTimeout(() => {
          if (alive) child.kill();
        }, 3000);
        await closed;
        clearTimeout(timer);
      }
    },
  };
}
