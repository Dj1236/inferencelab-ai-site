"""Generate data/benchmarks.json from the InferenceLab AI v1.0.0 committed evidence.

Run inside the source project's own environment so the project's real logic is used, not a copy:

    INFERENCELAB_SRC=../inferencelab-ai npm run data:generate   # write
    INFERENCELAB_SRC=../inferencelab-ai npm run data:verify     # regenerate and diff, write nothing

Inputs (read-only): the source repo at tag v1.0.0, clean tree. Run selection comes from
`report.select` (validity derivation over the append-only annotation ledger), completeness and
quality accounting from `completeness.assess_export`, and the source's own `report.check()` must
pass. Before anything is written, the generated values are rendered back into the source report's
tables and compared byte for byte with `report.sections()`.

Output is an allowlist of aggregate fields: no samples, outputs, request ids, local paths, model
revisions or source-repository commit hashes. Output bytes are deterministic: sorted keys, fixed
indentation, and `generated_at` is the release commit's time (UTC), not the wall clock.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import itertools
import json
import os
import re
import statistics
import subprocess
import sys
from pathlib import Path
from typing import Any

RELEASE_TAG = "v1.0.0"
SCHEMA_VERSION = 1
QUALITY_LABEL = "Automatic strict checks — human review pending."
PROMPT_SWEEP = ["short@64", "medium@64", "long@64", "xlong@64"]
OUTPUT_SWEEP = ["generate@64", "generate@256", "generate@512"]
RATIO_CELLS = ("generate@256", "long@64", "short@64")
RELIABILITY_FILES = {
    "llama_prefill_cancel": "docs/evidence/m3/llama-prefill-cancel-qwen2.5-1.5b-instruct-q8_0.json",
    "mlx_unload_memory": "docs/evidence/m3/mlx-unload-memory-qwen2.5-1.5b-instruct-4bit.json",
    "smoke_mlx": "docs/evidence/m3/smoke-qwen2.5-1.5b-instruct-4bit.json",
    "smoke_llama": "docs/evidence/m3/smoke-qwen2.5-1.5b-instruct-q4_k_m.json",
}
# Documented figures: each must appear verbatim in the named source file at the release tag.
DOCUMENTED = [
    ("backend_tests", 251, "README.md", "251 tests at 96% branch coverage"),
    ("backend_branch_coverage_percent", 96, "README.md", "251 tests at 96% branch coverage"),
    ("playwright_tests", 13, "docs/TESTING.md", "# 13 tests; starts a fake backend"),
]
FRONTEND_TESTS_DIR = "frontend/src/__tests__"


class GenerateError(RuntimeError):
    pass


# ------------------------------------------------------------------ helpers


def _git(src: Path, *args: str) -> str:
    # git from PATH is intended: this is a local developer tool reading a local checkout
    cmd = ["git", "-C", str(src), *args]
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout.strip()


def _iso(epoch: float | None) -> str | None:
    if epoch is None:
        return None
    return dt.datetime.fromtimestamp(epoch, dt.UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _stat(d: dict[str, Any] | None) -> dict[str, Any] | None:
    """Keep only what the site shows; unmeasured stays None, never 0."""
    if not d or not d.get("n"):
        return None
    return {k: d.get(k) for k in ("n", "mean", "p50", "p95", "min", "max", "cv")}


def _p50(d: dict[str, Any] | None) -> float | None:
    return None if not d else d.get("p50")


def _median(xs: list[float]) -> float | None:
    return statistics.median(xs) if xs else None


# ------------------------------------------------------------------ source checks


def check_source(src: Path) -> str:
    if _git(src, "status", "--porcelain"):
        raise GenerateError("source tree is not clean")
    if _git(src, "rev-parse", "HEAD") != _git(src, "rev-parse", f"{RELEASE_TAG}^{{commit}}"):
        raise GenerateError(f"source HEAD is not {RELEASE_TAG}")
    return _iso(int(_git(src, "log", "-1", "--format=%ct", RELEASE_TAG))) or ""


def documented_facts(src: Path) -> list[dict[str, Any]]:
    out = []
    for fid, value, rel, quote in DOCUMENTED:
        if quote not in (src / rel).read_text():
            raise GenerateError(f"documented figure {fid}: {quote!r} not found in {rel}")
        out.append({"id": fid, "value": value, "kind": "documented", "source": rel, "quote": quote})
    n = sum(
        len(re.findall(r"^\s*(?:it|test)\(", p.read_text(), re.M))
        for p in sorted((src / FRONTEND_TESTS_DIR).glob("*.test.*"))
    )
    out.append(
        {
            "id": "frontend_unit_tests",
            "value": n,
            "kind": "counted_in_source",
            "source": FRONTEND_TESTS_DIR,
            "quote": "static count of it()/test() cases at the release tag",
        }
    )
    return out


# ------------------------------------------------------------------ build


def build(src: Path) -> dict[str, Any]:
    generated_at = check_source(src)
    from inferencelab.bench import completeness, report  # the source project's real logic

    if Path(report.REPO_ROOT).resolve() != src.resolve():
        raise GenerateError("imported inferencelab package does not belong to the given source tree")
    if problems := report.check():
        raise GenerateError(f"source report.check() failed: {problems}")
    exports = report.load_evidence()
    manifest = json.loads(report.MANIFEST.read_text())
    report.verify_manifest(manifest, exports)
    final, views = report.select(exports)
    a = completeness.assess_export(final)

    run = final["run"]
    rid = run["id"]
    stored = run["summary"]["configs"]
    env = run["environment"]
    cfg_ids = [c["id"] for c in run["suite"]["configs"]]
    meta = {cid: env["configs"][cid] for cid in cfg_ids}
    acfg = a["configs"]
    samples = final["samples"]
    if set(stored["mlx-1.5b-4bit"]["latency"]) != set(PROMPT_SWEEP + OUTPUT_SWEEP):
        raise GenerateError("latency cells differ from the expected sweep")

    def loads(cid: str) -> list[dict[str, Any]]:
        return [
            s["extra"]
            for s in samples
            if s["config_id"] == cid
            and s["scenario"] == "cold_load"
            and s["cell"] == "load"
            and s["status"] == "ok"
        ]

    # -- runs (all three; only the reportable one is ever charted)
    runs = []
    for e in sorted(exports, key=lambda e: e["run"]["id"]):
        r, v = e["run"], views[e["run"]["id"]]
        m = manifest["evidence"][r["id"]]
        runs.append(
            {
                "run_id": r["id"],
                "role": "reported" if v["reportable"] else "audit_trail",
                "suite": r["suite_name"],
                "suite_sha256": r["suite_sha256"],
                "execution_status": v["execution_status"],
                "evidence_validity": v["evidence_validity"],
                "reportable": v["reportable"],
                "superseded_by": v["superseded_by"],
                "invalid_reason": v["invalid_reason"],
                "caveats": v["caveats"],
                "sample_count": len(e["samples"]),
                "started_at": _iso(r.get("created_at")),
                "finished_at": _iso(r.get("finished_at")),
                "evidence_file": Path(m["file"]).name,
                "evidence_file_sha256": m["file_sha256"],
                "samples_sha256": e["samples_sha256"],
                "annotations": [
                    {k: x[k] for k in ("seq", "kind", "reason", "superseded_by", "created_at")}
                    for x in v["annotations"]
                ],
            }
        )

    # -- configurations
    base_of = {cid: (meta[cid]["model"]["id"], meta[cid]["config"]["parallel"]) for cid in cfg_ids}
    configs = []
    for cid in cfg_ids:
        md, c = meta[cid]["model"], acfg[cid]
        parallel = meta[cid]["config"]["parallel"]
        twin = next((o for o in cfg_ids if base_of[o] == (md["id"], 1) and o != cid), None)
        configs.append(
            {
                "id": cid,
                "display_name": md["display_name"],
                "base_model": md["base_model"],
                "license": md["license"],
                "backend": md["runtime"],
                "format": md["format"],
                "parameters_billion": md["parameters_billion"],
                "quantization": md["quantization"],
                "parallel": parallel,
                "weights_bytes": _median([x["weights_bytes"] for x in loads(cid)]),
                "shares_weights_with": twin if parallel > 1 else None,
                "planned_scenarios": c["planned"],
                "scenarios": {
                    n: {"status": x["status"], "reason": x.get("reason")} for n, x in c["scenarios"].items()
                },
                "complete": c["complete"],
                "incomplete_reason": c["incomplete_reason"],
                "safety_stop": c["safety_stop"],
            }
        )

    # -- latency
    lat_metrics = (
        "server_ttft_after_start_ms",
        "server_decode_tps",
        "runtime_prefill_tps",
        "runtime_decode_tps",
        "server_e2e_ms",
        "completion_tokens",
    )
    latency = []
    for cid in cfg_ids:
        lat = stored[cid].get("latency")
        if not lat:
            continue
        cells = {}
        for cell in PROMPT_SWEEP + OUTPUT_SWEEP:
            x = lat[cell]
            pt = sorted(set(x["prompt_tokens"]))
            cells[cell] = {"prompt_tokens": pt[0] if len(pt) == 1 else pt, "n": x["n"]} | {
                m: _stat(x[m]) for m in lat_metrics
            }
        latency.append(
            {
                "config_id": cid,
                "config_complete": acfg[cid]["complete"],
                "scenario_status": acfg[cid]["scenarios"]["latency"]["status"],
                "cells": cells,
            }
        )

    # -- cold vs warm
    cold = []
    for cid in cfg_ids:
        cl = stored[cid].get("cold_load")
        if cl:
            cold.append(
                {
                    "config_id": cid,
                    "config_complete": acfg[cid]["complete"],
                    "load_wall_ms": _stat(cl["load_wall_ms"]),
                    "checksum_ms": _stat(cl["checksum_ms"]),
                    "runtime_load_ms": _stat(cl["runtime_load_ms"]),
                    "first_request_ttft_ms": _stat(cl["first_request"]["server_ttft_after_start_ms"]),
                    "warm_request_ttft_ms": _stat(cl["warm_request"]["server_ttft_after_start_ms"]),
                }
            )

    # -- concurrency, saturation, sustained, cancellation
    concurrency: list[dict[str, Any]] = []
    saturation: list[dict[str, Any]] = []
    sustained: list[dict[str, Any]] = []
    cancellation: list[dict[str, Any]] = []
    for cid in cfg_ids:
        s = stored[cid]
        status = acfg[cid]["scenarios"]
        if s.get("concurrency"):
            concurrency.append(
                {
                    "config_id": cid,
                    "parallel": meta[cid]["config"]["parallel"],
                    "backend": meta[cid]["model"]["runtime"],
                    "scenario_status": status["concurrency"]["status"],
                    "levels": [
                        {
                            "clients": lv["level"],
                            "aggregate_output_tps": lv["aggregate_output_tps"],
                            "completed_rps": lv["completed_rps"],
                            "status_counts": lv["status_counts"],
                            "queue_wait_ms": _stat(lv["server_queue_wait_ms"]),
                        }
                        for lv in sorted(s["concurrency"].values(), key=lambda x: x["level"])
                    ],
                }
            )
        for name, block in (s.get("saturation") or {}).items():
            saturation.append(
                {
                    "config_id": cid,
                    "cell": name,
                    "burst": block["burst"],
                    "expected_admitted": block["expected_admitted"],
                    "http_status_counts": block["http_status_counts"],
                }
            )
        for name, block in (s.get("sustained") or {}).items():
            sustained.append(
                {
                    "config_id": cid,
                    "cell": name,
                    "aggregate_output_tps": block["aggregate_output_tps"],
                    "completed_rps": block["completed_rps"],
                    "error_rate": block["error_rate"],
                }
            )
        if s.get("cancellation"):
            x = s["cancellation"]
            cancellation.append(
                {
                    "config_id": cid,
                    "status_counts": x["status_counts"],
                    "cancel_to_stream_end_ms": _stat(x["cancel_to_stream_end_ms"]),
                    "tokens_after_cancel": _stat(x["tokens_after_cancel_request"]),
                    "next_request_queue_wait_ms": _stat(x["next_request_queue_wait_ms"]),
                }
            )

    # -- quality (assessment accounting; the label travels with the data)
    quality_rows = []
    for cid in cfg_ids:
        q = acfg[cid]["quality"]
        if q is None:
            continue
        o, acc = q["original"], q["accounting"]
        collected = q["scenario_status"] == "completed"
        sq = stored[cid].get("quality") or {}
        quality_rows.append(
            {
                "config_id": cid,
                "scenario_status": q["scenario_status"],
                "collected": collected,
                "display": f"{o['greedy_passed']}/{o['items']}"
                if collected
                else f"Not collected — {acc['not_collected']} items",
                "items": o["items"],
                "greedy_passed": o["greedy_passed"],
                "greedy_pass_rate": o["greedy_pass_rate"],
                "accounting": acc,
                "by_category": sq.get("by_category") if collected else None,
                "json_fenced_outputs": sq.get("json_fenced_outputs") if collected else None,
                "json_correct_if_unfenced": sq.get("json_correct_if_unfenced") if collected else None,
            }
        )

    # -- qualified comparisons: backend pairs (same base + bits), quantization pairs (same backend + base)
    comparisons = []
    for c in a["comparisons"]:
        ma, mb = meta[c["a"]]["model"], meta[c["b"]]["model"]
        if ma["base_model"] != mb["base_model"] or c["cell"] not in RATIO_CELLS:
            continue
        ba, bb = (ma.get("quantization") or {}).get("bits"), (mb.get("quantization") or {}).get("bits")
        if ba == bb and ma["runtime"] != mb["runtime"]:
            kind = "backend"
        elif ma["runtime"] == mb["runtime"] and ba != bb:
            kind = "quantization"
        else:
            continue
        comparisons.append(
            {
                "kind": kind,
                "a": c["a"],
                "b": c["b"],
                "cell": c["cell"],
                "metric": c["metric"],
                "n_a": c["n_a"],
                "n_b": c["n_b"],
                "ratio": c["ratio"],
                "ci95": c["ci95"],
                "ci_excludes_1": c["distinguishable"],
                "supported": c["supported"],
                "scope": c["scope"],
                "involves_incomplete_config": c["involves_incomplete_config"],
            }
        )
    comparisons.sort(key=lambda c: (c["kind"], c["a"], c["b"], c["cell"], c["metric"]))

    # -- memory: two different measurements, never on one axis
    mlx_rows, llama_rows = [], []
    buffer_keys = (
        "metal_model_bytes",
        "metal_kv_bytes",
        "metal_compute_bytes",
        "cpu_model_bytes",
        "process_rss_bytes",
    )
    for cid in cfg_ids:
        rt = meta[cid]["model"]["runtime"]
        lat = stored[cid].get("latency")
        if rt == "mlx" and lat:
            mlx_rows.append(
                {
                    "config_id": cid,
                    "cells": {
                        cell: _p50(lat[cell]["peak_memory_bytes"]) for cell in PROMPT_SWEEP + OUTPUT_SWEEP
                    },
                }
            )
        elif rt == "llama.cpp":
            mem = [x["runtime_memory_after_load"] for x in loads(cid)]
            if mem:
                llama_rows.append(
                    {"config_id": cid, "n_loads": len(mem)}
                    | {k: _median([m[k] for m in mem if m.get(k) is not None]) for k in buffer_keys}
                    | {
                        "metal_total_bytes": _median(
                            [
                                m["metal_model_bytes"] + m["metal_kv_bytes"] + m["metal_compute_bytes"]
                                for m in mem
                            ]
                        )
                    }
                )
    memory = {
        "note": "MLX reports a live allocator peak; llama.cpp reports static Metal buffers allocated "
        "at load. Different measurements: never plotted on one axis or compared directly. Unified memory: "
        "never summed with RSS.",
        "mlx_allocator_peak": {
            "measurement": "MLX Metal allocator peak during a request, weights included "
            "(p50 over measured repetitions)",
            "source_field": "summary.configs.<id>.latency.<cell>.peak_memory_bytes",
            "rows": mlx_rows,
        },
        "llama_static_buffers": {
            "measurement": "Metal model, KV and compute buffer sizes reported by llama-server at load "
            "(p50 over cold loads); static allocations, not a live peak",
            "source_field": "cold_load samples: extra.runtime_memory_after_load",
            "rows": llama_rows,
        },
    }

    reliability = build_reliability(src)
    reliability_files = reliability.pop("_files")

    out = {
        "schema_version": SCHEMA_VERSION,
        "release": RELEASE_TAG,
        "generated_at": generated_at,
        "generated_at_note": "time of the release state the data was generated from (fixed, so regeneration "
        "is byte-identical)",
        "generator": {
            "script": "scripts/generate_data.py",
            "logic": "source project's bench.report.select, bench.validity.derive, "
            "bench.completeness.assess_export",
            "assessment_version": a["assessment_version"],
            "export_schema_version": final["export_schema_version"],
        },
        "source": {
            "reportable_run_id": rid,
            "reportable_run_short": rid[-6:],
            "evidence_files": [
                {"run_id": r["run_id"], "file": r["evidence_file"], "sha256": r["evidence_file_sha256"]}
                for r in runs
            ]
            + [{"run_id": None, "file": f["file"], "sha256": f["sha256"]} for f in reliability_files],
        },
        "machine": {
            "chip": env["host"]["chip"],
            "cpu_count": env["host"]["cpu_count"],
            "memory_total_bytes": env["host"]["memory_total_bytes"],
            "os": env["host"]["os"],
            "runtimes": {
                "mlx": env["runtimes"]["mlx"],
                "mlx-lm": env["runtimes"]["mlx-lm"],
                "llama.cpp": re.sub(r",? commit [0-9a-f]+", "", env["runtimes"]["llama.cpp"]),
            },
            "server_settings": {
                k: env["server_settings"][k]
                for k in ("max_queue", "queue_timeout_s", "inference_timeout_s", "max_context_tokens")
            },
        },
        "runs": runs,
        "configs": configs,
        "latency": {"prompt_sweep": PROMPT_SWEEP, "output_sweep": OUTPUT_SWEEP, "rows": latency},
        "cold_warm": cold,
        "concurrency": concurrency,
        "saturation": saturation,
        "sustained": sustained,
        "cancellation": cancellation,
        "quality": {
            "label": QUALITY_LABEL,
            "human_review": "pending",
            "dataset": run["suite"]["scenarios"]["quality"]["dataset"],
            "rows": quality_rows,
            "ranking": a["quality_ranking"],
        },
        "comparisons": comparisons,
        "memory": memory,
        "reliability": reliability,
        "project_facts": documented_facts(src),
    }
    validate_against_report(out, report, report.sections(exports))
    return out


def build_reliability(src: Path) -> dict[str, Any]:
    files = {k: src / v for k, v in RELIABILITY_FILES.items()}
    j = {k: json.loads(p.read_text()) for k, p in files.items()}
    c = j["llama_prefill_cancel"]
    reps = [
        {
            "rep": r["rep"],
            "client_cancel_latency_ms": r["client_cancel_latency_ms"],
            "events_after_cancel": r["events_after_cancel"],
            "server_slot_idle_at_ms": r["server_slot_idle_at_ms"],
            "server_busy_after_client_return_ms": round(
                r["server_slot_idle_at_ms"] - r["client_returned_ms"], 1
            ),
            "next_request_ok": r["next_request_ok"],
            "healthy_after": r["healthy_after"],
        }
        for r in c["reps"]
    ]
    u = j["mlx_unload_memory"]
    cycles = [
        {
            "cycle": x["cycle"],
            "uss_mb_after_unload": x["after_unload"]["uss_mb"],
            "mlx_active_mb_after_unload": x["after_unload"]["mlx_active_mb"],
            "mlx_active_mb_loaded": x["loaded"]["mlx_active_mb"],
        }
        for x in u["cycles"]
    ]
    growth = [
        round(b["uss_mb_after_unload"] - a["uss_mb_after_unload"], 1) for a, b in itertools.pairwise(cycles)
    ]
    smoke = []
    for k in ("smoke_mlx", "smoke_llama"):
        checks = j[k]["checks"]
        smoke.append(
            {
                "model_id": j[k]["model_id"],
                "runtime": j[k]["runtime"],
                "checks_total": len(checks),
                "checks_passed": sum(
                    1 for v in checks.values() if isinstance(v, dict) and v.get("passed") is True
                ),
                "generated_at": j[k]["generated_at"],
            }
        )
    return {
        "llama_prefill_cancel": {
            "model_id": c["model_id"],
            "prompt_tokens": c["prompt_tokens"],
            "cancel_at_ms": sorted({r["cancel_at_ms"] for r in c["reps"]}),
            "uncancelled_time_to_first_event_ms": c["uncancelled_time_to_first_event_ms"],
            "leftover_processes": len(c["leftover_processes"]),
            "reps": reps,
        },
        "mlx_unload_memory": {"model_id": u["model_id"], "cycles": cycles, "uss_growth_mb_per_cycle": growth},
        "real_model_smoke": smoke,
        "_files": [{"file": Path(p).name, "sha256": _sha(files[k])} for k, p in RELIABILITY_FILES.items()],
    }


# ------------------------------------------------------------------ validation against the source report


def validate_against_report(out: dict[str, Any], report: Any, expected: dict[str, str]) -> None:
    """Render the generated values back into the source report's tables; they must match byte for byte."""
    ms, tps, table = report._ms, report._tps, report._table

    def p50(s: dict[str, Any] | None) -> float | None:
        return None if s is None else s["p50"]

    got: dict[str, str] = {}
    got["latency"] = table(
        [
            "Config",
            "TTFT short",
            "TTFT long",
            "TTFT xlong",
            "Prefill @long (tok/s, runtime)",
            "Decode @256 (tok/s)",
            "Decode @512 (tok/s)",
            "E2E generate@512",
            "n (latency scenario)",
        ],
        [
            [
                r["config_id"] + ("" if r["config_complete"] else " (config incomplete)"),
                ms(p50(r["cells"]["short@64"]["server_ttft_after_start_ms"])),
                ms(p50(r["cells"]["long@64"]["server_ttft_after_start_ms"])),
                ms(p50(r["cells"]["xlong@64"]["server_ttft_after_start_ms"])),
                tps(p50(r["cells"]["long@64"]["runtime_prefill_tps"])),
                tps(p50(r["cells"]["generate@256"]["server_decode_tps"])),
                tps(p50(r["cells"]["generate@512"]["server_decode_tps"])),
                ms(p50(r["cells"]["generate@512"]["server_e2e_ms"])),
                f"{r['cells']['generate@256']['server_decode_tps']['n']} ({r['scenario_status']})",
            ]
            for r in out["latency"]["rows"]
        ],
    )
    got["cold"] = table(
        [
            "Config",
            "Load wall (p50)",
            "sha256 check",
            "Runtime load",
            "First request TTFT",
            "Warm TTFT",
            "n loads",
        ],
        [
            [
                r["config_id"],
                ms(p50(r["load_wall_ms"])),
                ms(p50(r["checksum_ms"])),
                ms(p50(r["runtime_load_ms"])),
                ms(p50(r["first_request_ttft_ms"])),
                ms(p50(r["warm_request_ttft_ms"])),
                str(r["load_wall_ms"]["n"]),
            ]
            for r in out["cold_warm"]
        ],
    )

    def conc_cell(lv: dict[str, Any]) -> str:
        bad = sorted((k, n) for k, n in lv["status_counts"].items() if k != "ok")
        return tps(lv["aggregate_output_tps"]) + (
            f" ({', '.join(f'{n} {k}' for k, n in bad)})" if bad else ""
        )

    got["concurrency"] = table(
        ["Config", "1 client (tok/s)", "2", "4", "8", "Queue wait p95 at 8", "Scenario status"],
        [
            [
                r["config_id"],
                *(conc_cell(lv) for lv in r["levels"]),
                ms(r["levels"][-1]["queue_wait_ms"]["p95"]),
                r["scenario_status"],
            ]
            for r in out["concurrency"]
        ],
    )
    q_rows = []
    for r in out["quality"]["rows"]:
        acc = r["accounting"]
        rate = (
            f"{r['greedy_passed']}/{r['items']} = {r['greedy_pass_rate']:.3f}"
            if r["items"]
            else "not collected"
        )
        scored = "—" if acc["pass_rate_scored_only"] is None else f"{acc['pass_rate_scored_only']:.3f}"
        q_rows.append(
            [
                r["config_id"],
                r["scenario_status"],
                str(acc["passed"]),
                str(acc["failed"]),
                str(acc["missing"]),
                str(acc["not_collected"]),
                rate,
                scored,
                "yes" if acc["reconciles"] else "**NO**",
            ]
        )
    rk = out["quality"]["ranking"]
    got["quality"] = (
        table(
            [
                "Config",
                "Quality scenario",
                "Passed",
                "Failed",
                "Missing",
                "Not collected",
                "Original pass rate (greedy_passed / items)",
                "New: passed / (passed + failed)",
                "Reconciles",
            ],
            q_rows,
        )
        + "\nRanked (complete quality only): "
        + ", ".join(f"{r['config_id']} {r['passed']}/{r['of']}" for r in rk["ranked"])
        + ".\n\nNot ranked: "
        + "; ".join(f"{r['config_id']} ({r['reason']})" for r in rk["not_ranked"])
        + ".\n"
    )
    pairs = sorted(
        (c for c in out["comparisons"] if c["kind"] == "backend"),
        key=lambda c: (c["a"], c["b"], c["cell"], c["metric"]),
    )
    got["backend-ratios"] = table(
        [
            "A / B (same base model and bits)",
            "Cell",
            "Metric",
            "Median ratio",
            "Bootstrap 95% CI",
            "CI excludes 1",
            "Latency supported",
            "Incomplete config involved",
        ],
        [
            [
                f"{c['a']} / {c['b']}",
                c["cell"],
                c["metric"],
                f"{c['ratio']:.2f}",
                f"[{c['ci95'][0]:.2f}, {c['ci95'][1]:.2f}]",
                "yes" if c["ci_excludes_1"] else "no",
                "yes" if c["supported"] else "no",
                ", ".join(c["involves_incomplete_config"]) or "—",
            ]
            for c in pairs
        ],
    )
    stops = [
        f"- `{c['id']}`: {c['safety_stop']['scenario']} stopped ({c['safety_stop']['reason']}); "
        "not attempted: " + ", ".join(n for n, x in c["scenarios"].items() if x["status"] == "not_attempted")
        for c in out["configs"]
        if c["safety_stop"]
    ]
    got["stops"] = "\n".join(stops) + "\n" if stops else "- none\n"
    for name, text in got.items():
        if text != expected[name]:
            raise GenerateError(f"generated data does not reproduce the source report section {name!r}")


# ------------------------------------------------------------------ privacy


FORBIDDEN = [
    (re.compile(r"/(?:Users|home|private|opt|var|tmp)/"), "local path"),
    (re.compile(r"chatcmpl-|request_id|output_sha256|local_dir|\"revision\""), "internal field"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "email address"),
    (re.compile(r"(?i)token\s*[:=]|bearer\s+\w|api[_-]?key"), "credential-like text"),
]
# 7+ hex chars containing at least one letter (plain decimal numbers are not hashes)
HEX = re.compile(r"(?<![0-9a-f])(?=[0-9]*[a-f])[0-9a-f]{7,}(?![0-9a-f])")


def privacy_problems(text: str, data: dict[str, Any]) -> list[str]:
    problems = [f"{why}: {m.group(0)!r}" for rx, why in FORBIDDEN for m in rx.finditer(text)]
    allowed = {f["sha256"] for f in data["source"]["evidence_files"]}
    allowed |= {r["samples_sha256"] for r in data["runs"]} | {r["suite_sha256"] for r in data["runs"]}
    problems += [
        f"unlisted hex string (possible commit hash or revision): {m.group(0)!r}"
        for m in HEX.finditer(text)
        if m.group(0) not in allowed
    ]
    return problems


# ------------------------------------------------------------------ main


def render(data: dict[str, Any]) -> tuple[bytes, bytes]:
    body = (json.dumps(data, indent=2, sort_keys=True, ensure_ascii=False) + "\n").encode()
    return body, f"{hashlib.sha256(body).hexdigest()}  benchmarks.json\n".encode()


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate data/benchmarks.json from InferenceLab AI evidence.")
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "data")
    ap.add_argument("--check", action="store_true", help="regenerate and compare; write nothing")
    args = ap.parse_args()
    raw = os.environ.get("INFERENCELAB_SRC")
    src = Path(raw or ".").resolve()
    if not raw or not (src / "backend").is_dir():
        print("set INFERENCELAB_SRC to the source repository checkout", file=sys.stderr)
        return 2
    try:
        data = build(src)
    except GenerateError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    body, digest = render(data)
    if problems := privacy_problems(body.decode(), data):
        print("privacy scan failed:\n  " + "\n  ".join(problems), file=sys.stderr)
        return 1
    paths = (args.out / "benchmarks.json", args.out / "benchmarks.sha256")
    if args.check:
        stale = [
            p.name
            for p, b in zip(paths, (body, digest), strict=True)
            if not p.is_file() or p.read_bytes() != b
        ]
        if stale:
            print(f"data drift: {', '.join(stale)} differ from a fresh generation", file=sys.stderr)
            return 1
        print(f"ok: data matches a fresh generation ({digest.decode().split()[0]})")
        return 0
    args.out.mkdir(parents=True, exist_ok=True)
    for p, b in zip(paths, (body, digest), strict=True):
        p.write_bytes(b)
    print(f"wrote {paths[0].name} ({len(body):,} bytes), sha256 {digest.decode().split()[0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
