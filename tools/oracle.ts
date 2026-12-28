import {
  createGameState,
  exportSave,
  restoreSave,
  applyGlobalAction,
  applyRoomAction,
} from "../../Game-Reprise/apps/api/src/gameState";
import {
  startTravel,
  exploreDistrict,
  applyWorldActivity,
} from "../../Game-Reprise/apps/api/src/game/world/activities";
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

const game = createGameState();
applyRoomAction(game, "floor-1", "place-trap", { occupantId: "snare" });
applyRoomAction(game, "floor-2", "place-monster", {
  occupantId: "goblin-guard",
});
applyGlobalAction(game, "start-game");
applyGlobalAction(game, "skip-tutorial");
function snapshot(s: typeof game) {
  return {
    position: s.surface.position,
    minute: s.city.minuteOfDay,
    visited: [...s.surface.visited],
    contacts: { ...s.surface.knownNpcs },
    gold: Number(s.dungeon.gold),
    snare: s.dungeon.rooms
      .get("floor-3")!
      .occupants.some(
        (o) => o.kind === "trap" && o.trapId === "snare" && o.armed,
      ),
    district: s.surface.district,
    investigation: s.surface.investigation.stage,
  };
}
const loop = [snapshot(game)];
applyRoomAction(game, "floor-3", "place-trap", { occupantId: "snare" });
loop.push(snapshot(game));
startTravel(game, "city");
loop.push(snapshot(game));
exploreDistrict(game, "city-streets");
loop.push(snapshot(game));
applyWorldActivity(game, "world-investigate", { step: "discover" });
loop.push(snapshot(game));
startTravel(game, "helliyard");
loop.push(snapshot(game));
assert.deepEqual(
  snapshot(restoreSave(createGameState(), exportSave(game))),
  snapshot(game),
);
writeFileSync("backend/kernel/loop.json", JSON.stringify(loop, null, 2) + "\n");
