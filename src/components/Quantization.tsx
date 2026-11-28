import { RatioRows, Bars, DataTable } from "@/components/charts";
import { RatioTable, ratioRows } from "@/components/benchmarks/Benchmarks";
import { Provenance } from "@/components/Provenance";
import { Section } from "@/components/Section";
import { configById, data } from "@/lib/data";
import { fmtGB, fmtTps, label, latencyStat, seriesStyle } from "@/lib/derive";

const models = data.configs.filter((c) => c.parallel === 1);
const quality = (id: string) => data.quality.rows.find((r) => r.config_id === id)!;
const promptCells = data.latency.prompt_sweep;
const tokens = (cell: string) =>
  (data.latency.rows[0].cells as Record<string, { prompt_tokens: number }>)[cell].prompt_tokens;

function scheme(id: string) {
  const q = configById.get(id)!.quantization;
  return q.group_size ? `${q.method}, group ${q.group_size}` : q.method;
}

export function Quantization() {
  const decodeRows = ratioRows("quantization", "server_decode_tps");
  const ttftRows = ratioRows("quantization", "server_ttft_after_start_ms");
  const mlx = data.memory.mlx_allocator_peak;
  const llama = data.memory.llama_static_buffers;
  const llamaMax = Math.max(...llama.rows.map((r) => r.metal_total_bytes));
  const mlxMax = Math.max(...mlx.rows.flatMap((r) => Object.values(r.cells)));
  const parts = [
    ["metal_model_bytes", "model weights", "#4c8dff"],
    ["metal_kv_bytes", "KV cache", "#a9c6ff"],
    ["metal_compute_bytes", "compute", "#5d6876"],
  ] as const;

  return (
    <Section
      id="quantization"
      title="Quantization explorer"
      intro="Four formats were measured: MLX 4-bit and 8-bit, and GGUF Q4_K_M and Q8_0. Fewer bits mean smaller weights and, here, faster decoding; the quality and memory columns show what that costs."
    >
      <div tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[46rem] text-left text-[0.875rem]">
          <caption className="sr-only">Measured model files by format</caption>
          <thead className="text-muted">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-3 font-normal">Configuration</th>
              <th scope="col" className="py-2 pr-3 font-normal">Scheme</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Weights</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Decode, tok/s</th>
              <th scope="col" className="py-2 text-right font-normal">Strict quality</th>
            </tr>
          </thead>
          <tbody>
            {models.map((c) => {
              const q = quality(c.id);
              return (
                <tr key={c.id} className="border-b border-line/60">
                  <th scope="row" className="py-2 pr-3 font-normal">
                    <span aria-hidden="true" className="mr-2.5 inline-block size-2 rounded-[2px] align-middle" style={{ background: seriesStyle(c.id).color }} />
                    {label(c.id)}
                  </th>
                  <td className="py-2 pr-3 text-muted">{scheme(c.id)}</td>
                  <td className="py-2 pr-3 text-right font-mono">{c.weights_bytes ? fmtGB(c.weights_bytes) : "—"}</td>
                  <td className="py-2 pr-3 text-right font-mono">{fmtTps(latencyStat(c.id, "generate@256", "server_decode_tps")!.p50)}</td>
                  <td className={`py-2 text-right ${q.collected ? "font-mono" : "text-amber"}`}>{q.display}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[0.8125rem] text-muted">
        Decode: p50, 256-token generation. Quality: {data.quality.label}
      </p>
      <Provenance configuration="Configuration metadata, latency scenario generate@256 p50, quality scenario strict pass count." />

      <div className="mt-20">
        <h3 className="text-xl font-semibold">4-bit against 8-bit, same backend</h3>
        <p className="mt-3 max-w-[68ch] leading-relaxed text-muted">
          Ratio of medians, 4-bit ÷ 8-bit, with a bootstrap 95% interval. On both backends halving the bit width
          roughly doubles the decode rate and shortens time to first token. Within one backend this is close to a
          like-for-like comparison; across backends the schemes differ.
        </p>
        <div className="mt-8 grid gap-12 xl:grid-cols-2 [&>*]:min-w-0">
          <div>
            <h4 className="font-medium">Decode rate</h4>
            <div className="mt-4">
              <RatioRows rows={decodeRows} caption="Decode rate ratio, 4-bit divided by 8-bit" />
            </div>
            <RatioTable rows={decodeRows} caption="Decode rate ratio, 4-bit divided by 8-bit, with 95% CI" />
          </div>
          <div>
            <h4 className="font-medium">Time to first token after start</h4>
            <div className="mt-4">
              <RatioRows rows={ttftRows} caption="Time to first token ratio, 4-bit divided by 8-bit" />
            </div>
            <RatioTable rows={ttftRows} caption="Time to first token ratio, 4-bit divided by 8-bit, with 95% CI" />
          </div>
        </div>
        <Provenance configuration="Comparisons from the run summary, kind quantization: ratio of medians, bootstrap 95% CI." />
      </div>

      <div className="mt-20">
        <h3 className="text-xl font-semibold">Memory, measured two different ways</h3>
        <p className="mt-3 max-w-[68ch] leading-relaxed text-muted">{data.memory.note}</p>
        <div className="mt-10 grid gap-16 lg:grid-cols-2 lg:gap-12 [&>*]:min-w-0">
          <figure>
            <figcaption>
              <p className="font-medium">MLX: allocator peak during a request</p>
              <p className="mt-1 text-[0.875rem] text-muted">{mlx.measurement}.</p>
            </figcaption>
            <div className="mt-6 space-y-6">
              {mlx.rows.map((r) => (
                <div key={r.config_id}>
                  <p className={`text-[0.875rem] ${configById.get(r.config_id)!.complete ? "" : "text-amber"}`}>
                    {label(r.config_id)}
                    {!configById.get(r.config_id)!.complete && " (stopped early; latency data complete)"}
                  </p>
                  <div className="mt-2">
                    <Bars
                      caption={`${label(r.config_id)} allocator peak by prompt length`}
                      max={mlxMax}
                      rows={promptCells.map((cell) => ({
                        key: cell,
                        label: <span className="text-muted">{tokens(cell)}-token prompt</span>,
                        value: (r.cells as Record<string, number>)[cell],
                        display: fmtGB((r.cells as Record<string, number>)[cell]),
                        color: seriesStyle(r.config_id).color,
                      }))}
                    />
                  </div>
                </div>
              ))}
            </div>
            <DataTable
              caption="MLX allocator peak, p50, by latency cell"
              head={["Configuration", ...Object.keys(mlx.rows[0].cells)]}
              rows={mlx.rows.map((r) => ({
                key: r.config_id,
                cells: [label(r.config_id), ...Object.values(r.cells).map((v) => fmtGB(v))],
              }))}
            />
            <Provenance configuration={`MLX allocator peak per request (${mlx.source_field}), p50 per latency cell.`} />
          </figure>

          <figure>
            <figcaption>
              <p className="font-medium">llama.cpp: static Metal buffers at load</p>
              <p className="mt-1 text-[0.875rem] text-muted">{llama.measurement}.</p>
            </figcaption>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted" aria-label="Legend">
              {parts.map(([, name, color]) => (
                <li key={name} className="flex items-center gap-2">
                  <span aria-hidden="true" className="inline-block size-2.5 rounded-[2px]" style={{ background: color }} />
                  {name}
                </li>
              ))}
            </ul>
            <ul className="mt-5 space-y-5" aria-label="Static Metal buffers per configuration">
              {llama.rows.map((r) => (
                <li key={r.config_id}>
                  <p className={`flex justify-between gap-3 text-[0.875rem] ${configById.get(r.config_id)!.complete ? "" : "text-amber"}`}>
                    <span>{label(r.config_id)}</span>
                    <span className="font-mono">{fmtGB(r.metal_total_bytes)}</span>
                  </p>
                  <div className="mt-2 flex h-3 overflow-hidden rounded-[2px]" style={{ width: `${(r.metal_total_bytes / llamaMax) * 100}%` }} aria-hidden="true">
                    {parts.map(([k, name, color]) => (
                      <span key={name} style={{ width: `${(r[k] / r.metal_total_bytes) * 100}%`, background: color }} />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
            <DataTable
              caption="llama.cpp static Metal buffers at load, p50 over cold loads"
              head={["Configuration", "Model", "KV cache", "Compute", "Metal total", "Process RSS"]}
              rows={llama.rows.map((r) => ({
                key: r.config_id,
                cells: [label(r.config_id), fmtGB(r.metal_model_bytes), fmtGB(r.metal_kv_bytes), fmtGB(r.metal_compute_bytes), fmtGB(r.metal_total_bytes), fmtGB(r.process_rss_bytes)],
              }))}
            />
            <Provenance configuration={`llama-server load report (${llama.source_field}), p50 over 3 cold loads.`} />
          </figure>
        </div>
      </div>

      <aside className="mt-20 max-w-3xl rounded-md border border-dashed border-line-strong px-6 py-5" aria-labelledby="q5-title">
        <p id="q5-title" className="font-medium">
          What about 5-bit, such as Q5_K_M? <span className="text-amber">Not benchmarked in this project.</span>
        </p>
        <p className="mt-2 leading-relaxed text-muted">
          Q5_K_M is a GGUF k-quant format with more bits per weight than Q4_K_M and fewer than Q8_0, so its file size
          falls between the two. It is often chosen as a middle ground between quality and speed. This project measured
          only the four formats above, so this page makes no claim about its speed, memory or quality here.
        </p>
      </aside>
    </Section>
  );
}
