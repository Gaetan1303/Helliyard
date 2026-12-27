import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync } from "node:fs";
let report =
  "# Index technique des arbres suivis\n\nLes dépendances indiquent les imports statiques directs observés (répertoires agrégés). Les ressources sont comptées sans reproduire leurs noms.\n";
for (const repo of ["Game-Reprise", "Game-Unity"]) {
  const cwd = process
    .cwd()
    .replaceAll("\\", "/")
    .replace(/\/[^/]+$/, "/" + repo);
  const git = (...args) =>
    execFileSync("git", ["-c", "safe.directory=" + cwd, ...args], {
      cwd,
      encoding: "utf8",
    });
  const sha = git("rev-parse", "HEAD").trim();
  if (git("status", "--porcelain").trim())
    throw Error("Dirty reference tree: " + repo);
  const groups = new Map();
  for (const path of git("ls-tree", "-rz", "--name-only", sha)
    .split("\0")
    .filter(Boolean)) {
    const dir = /^(images|gifs)\//.test(path)
      ? path.split("/").slice(0, 2).join("/")
      : path.slice(0, path.lastIndexOf("/") + 1) || "./";
    if (!groups.has(dir)) groups.set(dir, { n: 0, files: [], deps: new Set() });
    const g = groups.get(dir);
    g.n++;
    if (!/\.(?:[cm]?[jt]s|py|cs|unity|asmdef)$/.test(path)) continue;
    g.files.push(path.slice(path.lastIndexOf("/") + 1));
    const src = readFileSync(cwd + "/" + path, "utf8");
    for (const m of src.matchAll(/(?:from\s+['"]([^'"]+)|^using ([\w.]+);)/gm))
      g.deps.add(m[1] || m[2]);
  }
  report +=
    "\n## " +
    repo +
    " @ " +
    sha +
    "\n\nDossier | Nombre | Sources et tests | Imports\n---|---|---|---\n";
  for (const [dir, g] of groups)
    report +=
      [dir, g.n, g.files.join(", ") || "-", [...g.deps].join(", ") || "-"].join(
        " | ",
      ) + "\n";
}
writeFileSync("docs/inventaire_technique.md", report);
