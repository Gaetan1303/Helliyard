import {
  createGameState,
  applyGlobalAction,
  applyRoomAction,
} from "../../Game-Reprise/apps/api/src/gameState";
import { startTravel } from "../../Game-Reprise/apps/api/src/game/world/activities";
import { SeededRandom } from "../../Game-Reprise/packages/sim/src/rng/seeded";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const cwd = resolve("../Game-Reprise");
const git = (...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "safe.directory=" + cwd.replaceAll("\\", "/"), ...args],
    { cwd, encoding: "utf8" },
  ).trim();
assert.equal(
  git("rev-parse", "HEAD"),
  "7eb4815309f2f009c59387bf89b90629180584ee",
);
assert.equal(git("status", "--porcelain"), "");
const rng = new SeededRandom(0x63697479);
const vectors = [];
for (const [from, to, minute] of [
  ["helliyard", "city", 480],
  ["helliyard", "hameau-des-passeurs", 480],
  ["city", "helliyard", 1155],
  ["hameau-des-passeurs", "helliyard", 1140],
  ["helliyard", "city", 1110],
  ["helliyard", "city", 1111],
  ["helliyard", "hameau-des-passeurs", 1080],
  ["helliyard", "hameau-des-passeurs", 1081],
  ["helliyard", "helliyard", 480],
] as const) {
  const s = createGameState();
  applyRoomAction(s, "floor-1", "place-trap", { occupantId: "snare" });
  applyRoomAction(s, "floor-2", "place-monster", {
    occupantId: "goblin-guard",
  });
  applyGlobalAction(s, "start-game");
  applyGlobalAction(s, "skip-tutorial");
  if (from !== "helliyard") startTravel(s, from);
  s.city.minuteOfDay = minute;
  let error = "";
  try {
    startTravel(s, to);
  } catch (e) {
    if (!(e instanceof Error)) throw e;
    error = e.message;
  }
  vectors.push({
    from,
    to,
    minute,
    error,
    position: s.surface.position,
    end: s.city.minuteOfDay,
    visited: s.surface.visited,
    contacts: s.surface.knownNpcs,
  });
}
writeFileSync(
  "backend/kernel/oracle.json",
  JSON.stringify(
    { vectors, random: Array.from({ length: 8 }, () => rng.next()) },
    null,
    2,
  ) + "\n",
);
