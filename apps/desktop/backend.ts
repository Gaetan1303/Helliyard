import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { join } from "node:path";
import Ajv from "ajv";

type Action = "snare" | "streets" | "discover";
export type View = {
  v: 1;
  revision: number;
  minute: number;
  position: string;
  visited: string[];
  contacts: Record<string, string>;
  gold: number;
  snare: boolean;
  district: string;
  investigation: string;
  actions: { id: Action; label: string; minutes: number }[];
  choices: { to: string; minutes: number }[];
  events: { type: "arrival" | Action; to: string; minute: number }[];
};
export type Intent = { id: string; revision: number } & (
  | { type: "travel"; to: string }
  | { type: Action }
);
export type Reply = View | { v: 1; error: string };
const ajv = new Ajv();
const validRequest = ajv.compile(require("../contracts/request_v1.json"));
const validReply = ajv.compile<Reply>(require("../contracts/response_v1.json"));
const read = JSON.stringify({ v: 1, type: "read" });
const unavailable: Reply = { v: 1, error: "Moteur indisponible." };

function connect(save: string, timeout: number) {
  const exe = join(__dirname, "helliyard.exe");
  const child = spawn(exe, ["-save", save], { windowsHide: true });
  child.stderr.pipe(process.stderr, { end: false });
  let pending: ((reply?: Reply) => void) | undefined;
  let dead = false;
  function close() {
    if (dead) return;
    dead = true;
    child.kill();
    pending?.();
  }
  child.on("error", close).on("close", close);
  child.stdin.on("error", close);
  child.stdout.on("error", close);
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (dead) return;
    try {
      const value: unknown = JSON.parse(line);
      if (pending && validReply(value)) {
        pending(value);
        return;
      }
    } catch {
      /* discard malformed frames and reconnect */
    }
    close();
  });
  return {
    close,
    get dead() {
      return dead;
    },
    send(line: string) {
      return new Promise<Reply | undefined>((resolve) => {
        if (dead) return resolve(undefined);
        const timer = setTimeout(close, timeout);
        pending = (value) => {
          clearTimeout(timer);
          pending = undefined;
          resolve(value);
        };
        child.stdin.write(line + "\n");
      });
    },
  };
}

export function backend(save: string, timeout = 5000) {
  let connection: ReturnType<typeof connect> | undefined;
  let busy = false,
    stopped = false;
  async function exchange(line: string) {
    for (let attempt = 0; attempt < 2 && !stopped; attempt++) {
      if (!connection || connection.dead) connection = connect(save, timeout);
      const reply = await connection.send(line);
      if (reply) return reply;
    }
    return unavailable;
  }
  return {
    stop() {
      stopped = true;
      connection?.close();
    },
    async ask(intent?: Intent): Promise<Reply> {
      if (stopped || busy) return unavailable;
      if (
        intent !== undefined &&
        (!intent ||
          typeof intent !== "object" ||
          "v" in intent ||
          !("id" in intent))
      )
        return { v: 1, error: "bad_request" };
      const command =
        intent === undefined ? { v: 1, type: "read" } : { v: 1, ...intent };
      if (!validRequest(command)) return { v: 1, error: "bad_request" };
      busy = true;
      try {
        const reply = await exchange(JSON.stringify(command));
        // A receipt for an old id can predate other writers' commits.
        if (intent && !("error" in reply)) return await exchange(read);
        return reply;
      } finally {
        busy = false;
      }
    },
  };
}
