import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
async function files(path) {
  const all = [];
  for (const e of await readdir(path, { withFileTypes: true })) {
    const p = path + "/" + e.name;
    if (e.isDirectory()) all.push(...(await files(p)));
    else if (e.name !== "sw.js") all.push(p);
  }
  return all;
}
const assets = await files("dist");
const version = createHash("sha256")
  .update((await Promise.all(assets.map((p) => readFile(p)))).join(""))
  .digest("hex")
  .slice(0, 12);
const template = await readFile("public/sw.js", "utf8");
await writeFile(
  "dist/sw.js",
  template
    .replace("__VERSION__", version)
    .replace("__ASSETS__", JSON.stringify(assets.map((p) => p.slice(5)))),
);
