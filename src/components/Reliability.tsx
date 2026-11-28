import type { ReactNode } from "react";
import { Bars, DataTable } from "@/components/charts";
import { Provenance } from "@/components/Provenance";
import { Section } from "@/components/Section";
import { data } from "@/lib/data";
import { fmtMs, label } from "@/lib/derive";
import { fmtMB } from "@/lib/format";

const range = (xs: number[], f: (v: number) => string) => `${f(Math.min(...xs))}–${f(Math.max(...xs))}`;

function Limitation({ title, children, visual }: { title: string; children: ReactNode; visual: ReactNode }) {
  return (
    <article className="grid gap-8 border-t border-line pt-10 lg:grid-cols-12 lg:gap-12 [&>*]:min-w-0">
      <div className="lg:col-span-5">
        <h4 className="text-lg font-semibold">{title}</h4>
        <div className="mt-3 space-y-3 leading-relaxed text-muted">{children}</div>
      </div>
      <div className="lg:col-span-7">{visual}</div>
    </article>
  );
}

export function Reliability() {
  const r = data.reliability;
  const cancel = r.llama_prefill_cancel;
  const mem = r.mlx_unload_memory;
  const stopped = data.configs.filter((c) => !c.complete);
  const scenarios = data.configs[0].planned_scenarios;
  const m = data.machine;
  const clientMs = cancel.reps.map((x) => x.client_cancel_latency_ms);
  const busyMs = cancel.reps.map((x) => x.server_busy_after_client_return_ms);
  const busyMax = Math.max(...busyMs);

  return (
    <Section
      id="reliability"
      title="Reliability engineering and measured limits"
      intro="What the server guarantees, the measurement behind each guarantee, and the five limitations that remain. The limitations are findings, not footnotes."
    >
      <div className="grid gap-14 lg:grid-cols-2 [&>*]:min-w-0 lg:gap-12">
        <div>
          <h3 className="text-xl font-semibold">Admission is a hard bound</h3>
          <p className="mt-3 leading-relaxed text-muted">
            A burst larger than slots plus queue is answered with 429 for exactly the excess, on every configuration
            that reached this scenario.
          </p>
          <div tabIndex={0} className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[26rem] text-left text-[0.8125rem]">
              <caption className="sr-only">Saturation bursts per configuration</caption>
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-normal">Configuration</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">Burst</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">Bound</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">200</th>
                  <th scope="col" className="py-2 text-right font-normal">429</th>
                </tr>
              </thead>
              <tbody>
                {data.saturation.map((s) => {
                  const c = s.http_status_counts as Record<string, number>;
                  return (
                    <tr key={s.config_id} className="border-b border-line/60">
                      <th scope="row" className="py-1.5 pr-3 font-normal">{label(s.config_id)}</th>
                      <td className="py-1.5 pr-3 text-right font-mono">{s.burst}</td>
                      <td className="py-1.5 pr-3 text-right font-mono">{s.expected_admitted}</td>
                      <td className="py-1.5 pr-3 text-right font-mono">{c["200"]}</td>
                      <td className="py-1.5 text-right font-mono">{c["429"]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[0.8125rem] text-muted">
            The 7B parallel=1 configurations do not appear: they were stopped before this scenario.
          </p>
          <Provenance configuration="Saturation scenario: one simultaneous burst of slots + queue + 4 requests." />
        </div>
        <div>
          <h3 className="text-xl font-semibold">Cancellation frees the slot</h3>
          <p className="mt-3 leading-relaxed text-muted">
            A streaming request cancelled mid-generation stops after at most{" "}
            {Math.max(...data.cancellation.map((c) => c.tokens_after_cancel.max))} more token, and the next request
            starts without waiting.
          </p>
          <div tabIndex={0} className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[26rem] text-left text-[0.8125rem]">
              <caption className="sr-only">Cancellation during decoding, p50 over 3 cancels</caption>
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-normal">Configuration</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">Cancel to end</th>
                  <th scope="col" className="py-2 pr-3 text-right font-normal">Tokens after</th>
                  <th scope="col" className="py-2 text-right font-normal">Next queue wait</th>
                </tr>
              </thead>
              <tbody>
                {data.cancellation.map((c) => (
                  <tr key={c.config_id} className="border-b border-line/60">
                    <th scope="row" className="py-1.5 pr-3 font-normal">{label(c.config_id)}</th>
                    <td className="py-1.5 pr-3 text-right font-mono">{fmtMs(c.cancel_to_stream_end_ms.p50)}</td>
                    <td className="py-1.5 pr-3 text-right font-mono">{c.tokens_after_cancel.p50}</td>
                    <td className="py-1.5 text-right font-mono">{fmtMs(c.next_request_queue_wait_ms.p50)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[0.8125rem] text-muted">
            Real-model checks at release:{" "}
            {r.real_model_smoke.map((s) => `${s.checks_passed}/${s.checks_total} on ${s.runtime === "mlx" ? "MLX" : "llama.cpp"} (${s.model_id})`).join(", ")}.
          </p>
          <Provenance configuration="Cancellation scenario: cancel after 16 streamed chunks of a 512-token generation, p50 over 3." />
        </div>
      </div>

      <div className="mt-20">
        <h3 className="text-xl font-semibold">Configuration completeness</h3>
        <p className="mt-3 max-w-[68ch] leading-relaxed text-muted">
          Every planned scenario for every configuration. A stopped configuration is not a failed one: the safety stop
          fired as designed and the scenarios after it were not attempted.
        </p>
        <div tabIndex={0} className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-[0.8125rem]">
            <caption className="sr-only">Scenario status per configuration</caption>
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 pr-3 font-normal">Configuration</th>
                {scenarios.map((s) => (
                  <th key={s} scope="col" className="py-2 pr-2 font-mono font-normal">{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.configs.map((c) => (
                <tr key={c.id} className="border-b border-line/60">
                  <th scope="row" className={`py-1.5 pr-3 font-normal ${c.complete ? "" : "text-amber"}`}>{label(c.id)}</th>
                  {scenarios.map((s) => {
                    const st = (c.scenarios as Record<string, { status: string; reason: string | null } | undefined>)[s];
                    const status = st?.status ?? "not planned";
                    return (
                      <td
                        key={s}
                        title={st?.reason ?? undefined}
                        className={`py-1.5 pr-2 font-mono ${status === "completed" || status === "not planned" ? "text-muted" : "text-amber"}`}
                      >
                        {status}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Provenance configuration="Configuration completeness from the source project's assess_export." />
      </div>

      <div className="mt-20">
        <h3 className="text-xl font-semibold">Five documented limitations</h3>
        <div className="mt-8 space-y-14">
          <Limitation
            title="Cancelling llama.cpp during prefill frees the client, not the server"
            visual={
              <figure>
                <ul className="space-y-4" aria-label="Prefill cancel per repetition">
                  {cancel.reps.map((x) => (
                    <li key={x.rep}>
                      <p className="text-[0.8125rem] text-muted">Repetition {x.rep}</p>
                      <div className="mt-1.5 space-y-1">
                        <div className="flex items-center gap-3">
                          <span className="h-2.5 rounded-[2px] bg-blue" style={{ width: `${Math.max(0.6, (x.client_cancel_latency_ms / busyMax) * 70)}%` }} />
                          <span className="font-mono text-[0.8125rem]">{fmtMs(x.client_cancel_latency_ms)} client returns</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="h-2.5 rounded-[2px] bg-amber" style={{ width: `${(x.server_busy_after_client_return_ms / busyMax) * 70}%` }} />
                          <span className="font-mono text-[0.8125rem]">{fmtMs(x.server_busy_after_client_return_ms)} server still busy</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <DataTable
                  caption="llama.cpp prefill cancel per repetition"
                  head={["Repetition", "Client cancel latency", "Server busy after client return", "Events after cancel", "Next request ok"]}
                  rows={cancel.reps.map((x) => ({
                    key: String(x.rep),
                    cells: [x.rep, fmtMs(x.client_cancel_latency_ms), fmtMs(x.server_busy_after_client_return_ms), x.events_after_cancel, x.next_request_ok ? "yes" : "no"],
                  }))}
                />
                <Provenance configuration={`Prefill cancel evidence for ${cancel.model_id}: ${cancel.prompt_tokens}-token prompt, cancel at ${cancel.cancel_at_ms[0]} ms, ${cancel.reps.length} repetitions.`} />
              </figure>
            }
          >
            <p>
              Cancelling {cancel.cancel_at_ms[0]} ms into the prefill of a {cancel.prompt_tokens}-token prompt returned
              to the client in {range(clientMs, fmtMs)}, with no events after the cancel. But llama-server finishes the
              prefill it has started: it stayed busy for {range(busyMs, (v) => `${Math.round(v)}`)} ms more.
            </p>
            <p>
              The slot is healthy afterwards and the next request succeeds, with {cancel.leftover_processes} leftover
              processes. A server-side prefill abort is future work.
            </p>
          </Limitation>

          <Limitation
            title="MLX private memory grows on every reload"
            visual={
              <figure>
                <Bars
                  caption="Process private memory after each unload"
                  rows={mem.cycles.map((c) => ({
                    key: String(c.cycle),
                    label: `After unload ${c.cycle}`,
                    value: c.uss_mb_after_unload,
                    display: fmtMB(c.uss_mb_after_unload),
                    color: "var(--color-cyan)",
                  }))}
                />
                <DataTable
                  caption="MLX load and unload cycles"
                  head={["Cycle", "MLX active, loaded", "MLX active, after unload", "Private memory after unload"]}
                  rows={mem.cycles.map((c) => ({
                    key: String(c.cycle),
                    cells: [c.cycle, fmtMB(c.mlx_active_mb_loaded), fmtMB(c.mlx_active_mb_after_unload), fmtMB(c.uss_mb_after_unload)],
                  }))}
                />
                <Provenance configuration={`MLX unload evidence for ${mem.model_id}: ${mem.cycles.length} load and unload cycles.`} />
              </figure>
            }
          >
            <p>
              After each unload, MLX&apos;s own Metal allocation returns to{" "}
              {fmtMB(Math.max(...mem.cycles.map((c) => c.mlx_active_mb_after_unload)))}. The process&apos;s private
              memory does not: it grew by {mem.uss_growth_mb_per_cycle.map((v) => fmtMB(v)).join(", ")} across{" "}
              {mem.cycles.length} cycles of the {label("mlx-1.5b-4bit").replace("MLX ", "")} model.
            </p>
            <p>
              The cause has not been established and nothing has been fixed. The mitigation is to restart the server
              after many reloads. The 7B model was not re-measured.
            </p>
          </Limitation>

          <Limitation
            title="Both 7B parallel=1 configurations stopped early"
            visual={
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full min-w-[26rem] text-left text-[0.8125rem]">
                  <caption className="sr-only">What was and was not collected for the stopped configurations</caption>
                  <thead className="text-muted">
                    <tr className="border-b border-line">
                      <th scope="col" className="py-2 pr-3 font-normal">Configuration</th>
                      <th scope="col" className="py-2 pr-3 font-normal">At 8 clients</th>
                      <th scope="col" className="py-2 font-normal">Quality</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stopped.map((c) => {
                      const lvl = data.concurrency.find((x) => x.config_id === c.id)!.levels.at(-1)!;
                      const counts = Object.entries(lvl.status_counts).map(([k, v]) => `${v} ${k}`).join(", ");
                      return (
                        <tr key={c.id} className="border-b border-line/60">
                          <th scope="row" className="py-1.5 pr-3 font-normal text-amber">{label(c.id)}</th>
                          <td className="py-1.5 pr-3 font-mono">{counts}</td>
                          <td className="py-1.5 text-amber">{data.quality.rows.find((q) => q.config_id === c.id)!.display}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <Provenance configuration="Concurrency scenario at 8 clients and quality accounting for the stopped configurations." />
              </div>
            }
          >
            <p>
              {stopped.map((c) => label(c.id)).join(" and ")} hit the safety stop in the concurrency scenario (
              {stopped[0].safety_stop!.reason}): with one slot and 8 clients, queued requests exceeded the{" "}
              {m.server_settings.queue_timeout_s} s queue timeout. Saturation, sustained load and quality were therefore
              not collected for them.
            </p>
            <p>
              Their latency, cold-load and cancellation data is complete and shown. Their quality is recorded as not
              collected, never as zero or failed, and they are not ranked. The same 7B model with 4 parallel slots
              completed every scenario.
            </p>
          </Limitation>

          <Limitation
            title="One machine, so nothing here generalises to CUDA"
            visual={
              <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2.5 text-[0.9375rem]">
                <dt className="text-muted">Chip</dt>
                <dd>{m.chip}, {m.cpu_count} CPU cores</dd>
                <dt className="text-muted">Unified memory</dt>
                <dd className="font-mono">{(m.memory_total_bytes / 2 ** 30).toFixed(0)} GiB</dd>
                <dt className="text-muted">Operating system</dt>
                <dd className="font-mono">{m.os}</dd>
                {Object.entries(m.runtimes).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-muted">{k}</dt>
                    <dd className="font-mono">{v.replace(/^version:\s*/, "")}</dd>
                  </div>
                ))}
              </dl>
            }
          >
            <p>
              Every number comes from a single {m.chip} laptop. Nothing here says how these backends behave on NVIDIA,
              CUDA, other Apple chips or multi-GPU systems.
            </p>
            <p>GPU utilisation and package power were not measured, because both need root access.</p>
          </Limitation>

          <Limitation
            title="Human quality review is pending"
            visual={
              <p className="inline-block rounded border border-amber/60 px-3 py-1.5 text-[0.9375rem] text-amber">
                {data.quality.label}
              </p>
            }
          >
            <p>
              The quality scores come only from automatic strict checks on {data.quality.rows[0].accounting.planned_items}{" "}
              synthetic items. No person has reviewed the outputs yet, so the scores show relative behaviour between
              formats, not how useful the answers are.
            </p>
          </Limitation>
        </div>
      </div>
    </Section>
  );
}
