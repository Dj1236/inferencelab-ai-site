// CI-safe evidence invariants. The private source repo is not available in CI, so this checks the
// committed generated data: integrity, run validity, completeness, quality accounting, memory
// separation and privacy. Full regeneration (`npm run data:verify`) runs locally.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allowedDigests, scan } from "../../scripts/privacy.mjs";
import { configById, data, reportedRun } from "./data";

const bytes = readFileSync("data/benchmarks.json");

describe("generated data", () => {
  it("matches its published SHA-256", () => {
    const [digest, name] = readFileSync("data/benchmarks.sha256", "utf8").trim().split(/\s+/);
    expect(name).toBe("benchmarks.json");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(digest);
  });

  it("reports exactly one run, 348c59, as valid_with_caveats", () => {
    const reported = data.runs.filter((r) => r.reportable);
    expect(reported.map((r) => r.run_id)).toEqual(["bench-20261124T155041Z-348c59"]);
    expect(reportedRun.evidence_validity).toBe("valid_with_caveats");
    expect(reportedRun.role).toBe("reported");
    expect(data.source.reportable_run_id).toBe(reportedRun.run_id);
    expect(reportedRun.sample_count).toBe(1913);
  });

  it("keeps historical runs as audit trail only", () => {
    const audit = Object.fromEntries(data.runs.filter((r) => !r.reportable).map((r) => [r.run_id.slice(-6), r]));
    expect(audit["5a0d87"].evidence_validity).toBe("invalid");
    expect(audit["3f87ca"].evidence_validity).toBe("incomplete");
    expect(audit["3f87ca"].execution_status).toBe("interrupted");
    for (const r of Object.values(audit)) {
      expect(r.role).toBe("audit_trail");
      expect(r.superseded_by).toEqual([reportedRun.run_id]);
    }
  });

  it("marks both 7B parallel=1 configs incomplete (stopped), not failed", () => {
    for (const id of ["mlx-7b-4bit", "llama-7b-q4km"]) {
      const c = configById.get(id)!;
      expect(c.complete).toBe(false);
      expect(c.safety_stop).toEqual({ scenario: "concurrency", reason: "safety stop: 3 timeouts" });
      expect(c.scenarios.concurrency.status).toBe("stopped");
      expect(c.scenarios.quality?.status).toBe("not_attempted");
      expect(Object.values(c.scenarios).some((s) => s.status === "failed")).toBe(false);
    }
    expect(data.configs.filter((c) => !c.complete).map((c) => c.id).sort()).toEqual(["llama-7b-q4km", "mlx-7b-4bit"]);
  });

  it("shows 7B quality as not collected and never ranks it", () => {
    for (const id of ["mlx-7b-4bit", "llama-7b-q4km"]) {
      const q = data.quality.rows.find((r) => r.config_id === id)!;
      expect(q.collected).toBe(false);
      expect(q.display).toBe("Not collected — 24 items");
      expect(q.greedy_pass_rate).toBeNull();
      expect(q.accounting.not_collected).toBe(24);
      expect(q.accounting.missing).toBe(0);
      expect(data.quality.ranking.ranked.some((r) => r.config_id === id)).toBe(false);
    }
  });

  it("carries the four measured quality scores with the automatic-checks label", () => {
    expect(data.quality.label).toBe("Automatic strict checks — human review pending.");
    expect(data.quality.human_review).toBe("pending");
    expect(data.quality.ranking.ranked.map((r) => `${r.config_id} ${r.passed}/${r.of}`)).toEqual([
      "llama-1.5b-q8 18/24",
      "llama-1.5b-q4km 17/24",
      "mlx-1.5b-8bit 17/24",
      "mlx-1.5b-4bit 13/24",
    ]);
    for (const r of data.quality.rows) expect(r.accounting.reconciles).toBe(true);
  });

  it("keeps MLX allocator peak and llama.cpp static buffers in separate blocks", () => {
    const backend = (id: string) => configById.get(id)!.backend;
    expect(data.memory.mlx_allocator_peak.rows.every((r) => backend(r.config_id) === "mlx")).toBe(true);
    expect(data.memory.llama_static_buffers.rows.every((r) => backend(r.config_id) === "llama.cpp")).toBe(true);
  });

  it("flags every comparison that involves an incomplete config", () => {
    for (const c of data.comparisons) {
      const incomplete = [c.a, c.b].filter((id) => !configById.get(id)!.complete);
      expect(c.involves_incomplete_config).toEqual(incomplete);
    }
  });

  it("measured only the four published quantization formats", () => {
    const formats = new Set(data.configs.map((c) => `${c.format} ${c.quantization.bits}-bit ${c.quantization.method}`));
    expect([...formats].sort()).toEqual([
      "gguf 4-bit gguf Q4_K_M (mixed 4/6-bit k-quant)",
      "gguf 8-bit gguf Q8_0",
      "mlx-safetensors 4-bit mlx affine",
      "mlx-safetensors 8-bit mlx affine",
    ]);
  });

  it("contains no private details", () => {
    expect(scan(bytes.toString("utf8"), { hexAllow: allowedDigests(data), credentials: true })).toEqual([]);
  });
});

describe("privacy scan", () => {
  it("catches paths, private repo links, commit hashes and credentials", () => {
    const found = scan(
      'see /Users/someone/x and https://github.com/someone/inferencelab-ai commit 1a2b3c4 token=abc123',
      { hexAllow: new Set(), credentials: true },
    );
    expect(found.map((p) => p.split(":")[0]).sort()).toEqual([
      "credential-like text",
      "link to the private source repository",
      "local path",
      "unlisted hex string",
    ]);
  });

  it("allows the public site repo and plain numbers", () => {
    expect(scan("github.com/someone/inferencelab-ai-site 1913 20261124", { hexAllow: new Set() })).toEqual([]);
  });
});

import rerun from "../../data/rerun.json";

describe("rerun record", () => {
  it("is kept separate from documented figures and has no failures", () => {
    expect(rerun.release).toBe(data.release);
    for (const s of rerun.suites) expect(s.failed).toBe(0);
    const documented = data.project_facts.map((f) => f.id);
    expect(rerun.suites.filter((s) => documented.includes(s.id)).length).toBeGreaterThan(0);
    expect(JSON.stringify(data)).not.toContain("rerun");
  });
});
