// Scan everything that becomes public (static export + data) for private details.
// Usage: node scripts/scan-public.mjs out data
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { scan, allowedDigests } from "./privacy.mjs";

const TEXT = new Set([".html", ".js", ".css", ".txt", ".json", ".xml", ".svg", ".map", ".sha256", ".webmanifest"]);
const data = JSON.parse(readFileSync("data/benchmarks.json", "utf8"));
const ownDigest = readFileSync("data/benchmarks.sha256", "utf8").split(/\s+/)[0];
const hexAllow = new Set([...allowedDigests(data), ownDigest]);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (TEXT.has(extname(p))) yield p;
  }
}

const dirs = process.argv.slice(2);
if (!dirs.length) throw new Error("usage: scan-public.mjs <dir>...");
let count = 0;
const problems = [];
for (const dir of dirs)
  for (const f of files(dir)) {
    count++;
    const isData = f.startsWith("data");
    const opts = isData ? { hexAllow, credentials: true } : {};
    for (const p of scan(readFileSync(f, "utf8"), opts)) problems.push(`${f}: ${p}`);
  }
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`public scan ok: ${count} files in ${dirs.join(", ")}`);
