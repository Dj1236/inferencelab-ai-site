import { describe, expect, it } from "vitest";
import { configById, data } from "./data";
import { configLabel, decodeLanes, facts } from "./derive";

describe("derived display values", () => {
  it("labels configurations from their metadata", () => {
    expect(configLabel(configById.get("mlx-1.5b-4bit")!)).toBe("MLX 1.5B 4-bit");
    expect(configLabel(configById.get("llama-7b-q4km")!)).toBe("llama.cpp 7B Q4_K_M");
    expect(configLabel(configById.get("llama-1.5b-q8")!)).toBe("llama.cpp 1.5B Q8_0");
    expect(configLabel(configById.get("llama-1.5b-q4km-p4")!)).toBe("llama.cpp 1.5B Q4_K_M ×4 parallel");
  });

  it("derives one lane per config with a measured decode rate, fastest first, values unchanged", () => {
    const lanes = decodeLanes();
    const withRate = data.latency.rows.filter((r) => r.cells["generate@256"].server_decode_tps?.p50 != null);
    expect(lanes).toHaveLength(withRate.length);
    expect([...lanes].sort((a, b) => b.tps - a.tps)).toEqual(lanes);
    for (const l of lanes) {
      const row = data.latency.rows.find((r) => r.config_id === l.id)!;
      expect(l.tps).toBe(row.cells["generate@256"].server_decode_tps!.p50);
      expect(l.complete).toBe(row.config_complete);
    }
  });

  it("counts facts from the data", () => {
    expect(facts.samples).toBe(1913);
    expect(facts.formats).toBe(4);
    expect(facts.backends).toBe(2);
    expect(facts.models).toBe(6);
    expect(facts.modelSizes).toBe("1.5B and 7B");
    expect(facts.incomplete.map((c) => c.id).sort()).toEqual(["llama-7b-q4km", "mlx-7b-4bit"]);
  });
});
