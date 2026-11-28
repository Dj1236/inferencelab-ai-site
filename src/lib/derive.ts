// Display values derived from the generated data. Components format these; they never type numbers.
import { configById, data, reportedRun, type Config } from "./data";

export { fmtGB, fmtInt, fmtMs, fmtTps } from "./format";

/** "MLX 1.5B 4-bit" / "llama.cpp 7B Q4_K_M", plus "×4 parallel" for batched configs. */
export function configLabel(c: Config): string {
  const size = c.base_model.match(/-([\d.]+B)-/)?.[1] ?? "";
  const quant =
    c.format === "gguf"
      ? (c.quantization.method.match(/Q\d_[A-Z0-9_]+/)?.[0] ?? c.quantization.method)
      : `${c.quantization.bits}-bit`;
  const backend = c.backend === "mlx" ? "MLX" : "llama.cpp";
  return `${backend} ${size} ${quant}${c.parallel > 1 ? ` ×${c.parallel} parallel` : ""}`;
}

export type Lane = {
  id: string;
  label: string;
  backend: string;
  tps: number;
  n: number;
  complete: boolean;
};

/** One lane per configuration with a measured decode rate (generate@256, p50), fastest first. */
export function decodeLanes(): Lane[] {
  return data.latency.rows
    .flatMap((r) => {
      const s = r.cells["generate@256"].server_decode_tps;
      const c = configById.get(r.config_id)!;
      return s?.p50 == null
        ? []
        : [{ id: c.id, label: configLabel(c), backend: c.backend, tps: s.p50, n: s.n, complete: r.config_complete }];
    })
    .sort((a, b) => b.tps - a.tps);
}

export const facts = {
  samples: reportedRun.sample_count,
  configs: data.configs.length,
  completeConfigs: data.configs.filter((c) => c.complete).length,
  backends: new Set(data.configs.map((c) => c.backend)).size,
  models: data.configs.filter((c) => c.parallel === 1).length,
  formats: new Set(data.configs.map((c) => `${c.format}:${c.quantization.bits}`)).size,
  modelSizes: [...new Set(data.configs.map((c) => c.base_model.match(/-([\d.]+B)-/)?.[1]))].join(" and "),
  smoke: data.reliability.real_model_smoke,
  incomplete: data.configs.filter((c) => !c.complete),
};

export const projectFact = (id: string) => data.project_facts.find((f) => f.id === id)!;

export type Stat = { n: number; mean: number; p50: number; p95: number; min: number; max: number; cv: number };

/** p50 of one latency-scenario metric for one config and cell, or null when not measured. */
export function latencyStat(configId: string, cell: string, metric: string): Stat | null {
  const row = data.latency.rows.find((r) => r.config_id === configId);
  const v = (row?.cells as Record<string, Record<string, unknown>> | undefined)?.[cell]?.[metric];
  return v && typeof v === "object" ? (v as Stat) : null;
}


export const backendName = (b: string) => (b === "mlx" ? "MLX" : "llama.cpp");

export const label = (id: string) => configLabel(configById.get(id)!);

// Series styling: hue = backend, lightness = model/format, dash = stopped early ("6 5") or batched ("2 3").
const SHADES: Record<string, string> = {
  "mlx:1.5B:4": "#2bd4e8",
  "mlx:1.5B:8": "#9beef7",
  "mlx:7B:4": "#1aa5b6",
  "llama.cpp:1.5B:4": "#4c8dff",
  "llama.cpp:1.5B:8": "#a9c6ff",
  "llama.cpp:7B:4": "#2f6fe0",
};
export function seriesStyle(id: string): { color: string; dash?: string } {
  const c = configById.get(id)!;
  const size = c.base_model.match(/-([\d.]+B)-/)?.[1];
  const color = SHADES[`${c.backend}:${size}:${c.quantization.bits}`] ?? (c.backend === "mlx" ? "#2bd4e8" : "#4c8dff");
  return { color, dash: !c.complete ? "6 5" : c.parallel > 1 ? "2 3" : undefined };
}
