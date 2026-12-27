import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
export type View = {
  v: 1;
  revision: number;
  minute: number;
  position: string;
  choices: { to: string; minutes: number }[];
  events: { to: string; minute: number }[];
};
export type Intent = { revision: number; to: string };
export function backend(save: string) {
  const child = spawn(join(__dirname, "helliyard.exe"), ["-save", save], {
    windowsHide: true,
  });
  child.stderr.pipe(process.stderr);
  let pending: ((view: View | { error: string }) => void) | undefined;
  let stopped = false;
  function fail() {
    stopped = true;
    pending?.({ error: "Moteur indisponible. Relancez Helliyard." });
    pending = undefined;
  }
  child.on("error", fail).on("close", fail);
  child.stdin.on("error", fail);
  createInterface({ input: child.stdout }).on("line", (line) => {
    try {
      pending?.(JSON.parse(line));
    } catch {
      fail();
    }
    pending = undefined;
  });
  return {
    stop: () =>
      new Promise<void>((resolve) => {
        if (stopped) return resolve();
        child.once("close", () => resolve());
        child.stdin.end();
      }),
    ask(intent?: Intent) {
      return new Promise<View | { error: string }>((resolve) => {
        if (stopped || pending)
          return resolve({ error: "Moteur indisponible ou occupé." });
        pending = resolve;
        child.stdin.write(
          JSON.stringify(
            intent
              ? {
                  v: 1,
                  type: "travel",
                  id: randomUUID(),
                  revision: intent.revision,
                  to: intent.to,
                }
              : { v: 1, type: "read" },
          ) + "\n",
        );
      });
    },
  };
}
