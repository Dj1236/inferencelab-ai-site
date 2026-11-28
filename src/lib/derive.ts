// Display values derived from the generated data. Components format these; they never type numbers.
import { configById, data, reportedRun, type Config } from "./data";

export const fmtInt = (v: number) => v.toLocaleString("en-US");
export const fmtTps = (v: number) => v.toFixed(1);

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
