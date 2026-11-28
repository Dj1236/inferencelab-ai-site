// Build-time only (server components): the published SHA-256 of data/benchmarks.json.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const dataSha256 = readFileSync(join(process.cwd(), "data", "benchmarks.sha256"), "utf8").split(/\s+/)[0];
