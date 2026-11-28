import { Provenance } from "@/components/Provenance";
import { Section } from "@/components/Section";
import { data } from "@/lib/data";
import { fmtMs, fmtTps, label, latencyStat } from "@/lib/derive";
import { ArchExplorer, type Backend, type Stage } from "./ArchExplorer";

// Representative pair for the measured lines: the two 1.5B 4-bit configs, plus llama.cpp parallel=4.
const PAIR: Record<Backend, string> = { mlx: "mlx-1.5b-4bit", llama: "llama-1.5b-q4km" };
const PARALLEL = "llama-1.5b-q4km-p4";

const s = data.machine.server_settings;
const sat = (id: string) => data.saturation.find((r) => r.config_id === id)!;
const conc = (id: string, clients: number) =>
  data.concurrency.find((r) => r.config_id === id)!.levels.find((l) => l.clients === clients)!;
const cancel = (id: string) => data.cancellation.find((r) => r.config_id === id)!.cancel_to_stream_end_ms.p50;
const p50 = (id: string, cell: string, metric: string) => latencyStat(id, cell, metric)!.p50;
const promptTokens = (id: string, cell: string) =>
  (data.latency.rows.find((r) => r.config_id === id)!.cells as Record<string, { prompt_tokens: number }>)[cell]
    .prompt_tokens;

function admitLine(id: string) {
  const r = sat(id);
  const counts = r.http_status_counts as Record<string, number>;
  return `Measured: a burst of ${r.burst} simultaneous requests at ${label(id)} got ${counts["200"]} admitted and ${counts["429"]} rejected with 429, exactly the configured bound of ${r.expected_admitted}.`;
}

function stages(): Stage[] {
  const per = (f: (id: string) => string) => ({ mlx: f(PAIR.mlx), llama: f(PAIR.llama) });
  return [
    {
      name: "Receive",
      nodes: ["client", "edge"],
      body: {
        mlx: "A client (the OpenAI SDK, curl or the dashboard) sends POST /v1/chat/completions. Middleware checks the Host header, rejects cross-origin and non-JSON POSTs, caps the body size, and stamps the receive time every server-side timing starts from. An optional bearer token is compared in constant time.",
        llama:
          "Identical for both backends: the client never knows which runtime will serve it. Middleware checks the Host header, rejects cross-origin and non-JSON POSTs, caps the body size and stamps the receive time.",
      },
      measured: { mlx: null, llama: null },
    },
    {
      name: "Validate and tokenize",
      nodes: ["api"],
      body: {
        mlx: `The body is validated strictly (unknown fields are rejected). The chat template is rendered and encoded by the model's own tokenizer, so the prompt token count is exact, then checked against the ${s.max_context_tokens}-token context limit before any slot is taken.`,
        llama: `Same path: strict validation, the model's chat template and tokenizer for an exact token count, and the ${s.max_context_tokens}-token context check, all before admission.`,
      },
      measured: { mlx: null, llama: null },
    },
    {
      name: "Admit or reject",
      nodes: ["admit"],
      body: {
        mlx: `Admission is a hard bound: when active plus queued requests reach the slot count plus a queue of ${s.max_queue}, the next request gets 429 instead of waiting forever. While a benchmark job runs, requests without its key get 503, so live traffic cannot contaminate a run.`,
        llama: `The same bound, with the llama.cpp slot count: slots plus a queue of ${s.max_queue}, then 429. Benchmark isolation (503 without the job key) is identical.`,
      },
      measured: { mlx: admitLine(PAIR.mlx), llama: admitLine(PARALLEL) },
    },
    {
      name: "Queue for a slot",
      nodes: ["sched", "records"],
      body: {
        mlx: `Requests wait FIFO for a slot. MLX always has exactly one: MLX-LM generates one sequence at a time, so the server never claims parallelism for it. A queued request times out after ${s.queue_timeout_s} s and receives heartbeats while it waits. Records carry timings, never prompt or output text.`,
        llama: `llama.cpp can be loaded with parallel=N slots; llama-server then batches the active sequences into shared forward passes. With parallel=1 it queues exactly like MLX. Queue timeout ${s.queue_timeout_s} s, heartbeats while waiting, records without text.`,
      },
      measured: {
        mlx: `Measured at 8 closed-loop clients on one slot (${label(PAIR.mlx)}): queue wait p50 ${fmtMs(conc(PAIR.mlx, 8).queue_wait_ms.p50)}.`,
        llama: `Measured at 8 closed-loop clients: queue wait p50 ${fmtMs(conc(PAIR.llama, 8).queue_wait_ms.p50)} with one slot, ${fmtMs(conc(PARALLEL, 8).queue_wait_ms.p50)} with parallel=4.`,
      },
    },
    {
      name: "Prefill",
      nodes: ["runtime", "gpu"],
      body: {
        mlx: "MLX runs in-process on a single dedicated thread that owns the MLX runtime: load, warm-up, generate and unload all happen there. The prompt is prefilled on the Metal GPU in unified memory.",
        llama:
          "The request is forwarded over loopback HTTP to a supervised llama-server child: a port chosen by the OS, a random per-process key passed in its environment (never on the command line), a minimal environment, and every layer on Metal or the load is refused.",
      },
      measured: per(
        (id) =>
          `Measured time to first token after the slot is acquired, p50: ${fmtMs(p50(id, "short@64", "server_ttft_after_start_ms"))} for a ${promptTokens(id, "short@64")}-token prompt, ${fmtMs(p50(id, "long@64", "server_ttft_after_start_ms"))} for ${promptTokens(id, "long@64")} tokens (${label(id)}).`,
      ),
    },
    {
      name: "Decode and stream",
      nodes: ["runtime", "gpu", "bridge", "client"],
      body: {
        mlx: "Each token event crosses from the runtime thread to the event loop through a credit-based bridge. The thread needs a credit per event, so a slow client stalls decoding instead of growing memory. Tokens stream to the client as server-sent events. A cancel sets an event the runtime checks after every decode step.",
        llama:
          "llama-server streams tokens back to the service, which pushes them through the same credit-based bridge and out as server-sent events. A cancel stops the stream after the current step; if a runtime ignores it past a grace period, the model is marked failed rather than letting generations overlap.",
      },
      measured: per(
        (id) =>
          `Measured decode rate p50 for a 256-token generation: ${fmtTps(p50(id, "generate@256", "server_decode_tps"))} tok/s. Cancel to end of stream, p50: ${fmtMs(cancel(id))} (${label(id)}).`,
      ),
    },
    {
      name: "Finish",
      nodes: ["sched", "records", "client"],
      body: {
        mlx: `Every request ends in exactly one terminal state: completed, failed, cancelled, timed out or rejected. The slot is released only after the runtime thread has actually returned, so generations never overlap. Inference is capped at ${s.inference_timeout_s} s.`,
        llama:
          "Same single terminal state and slot release. If llama-server dies, the health check fails the request as runtime_crashed and the model goes to failed; reloading starts a fresh process. A watchdog stops the child if the parent dies.",
      },
      measured: per(
        (id) => `Measured end-to-end p50 for a 256-token generation: ${fmtMs(p50(id, "generate@256", "server_e2e_ms"))} (${label(id)}).`,
      ),
    },
  ];
}

const load = (id: string) => data.cold_warm.find((r) => r.config_id === id)!;

export function Architecture() {
  return (
    <Section
      id="architecture"
      title="How a request moves through the system"
      intro="One API in front of two real runtimes. Pick a backend and step through the lifecycle of a single chat request; each step shows what the code does and what was measured there."
    >
      <ArchExplorer stages={stages()} />
      <Provenance
        configuration={`Measured lines: ${label(PAIR.mlx)} and ${label(PAIR.llama)}; admission and queue lines also ${label(PARALLEL)}. Latency, cancellation, concurrency, saturation and cold-load scenarios, p50.`}
      />

      <div className="mt-20 grid gap-14 lg:grid-cols-2 [&>*]:min-w-0 lg:gap-12">
        <div>
          <h3 className="text-xl font-semibold">Loading a model</h3>
          <ol className="mt-6 flex flex-wrap items-center gap-2 font-mono text-[0.8125rem]" aria-label="Model lifecycle states">
            {["not_loaded", "loading", "ready", "unloading"].map((st, i, all) => (
              <li key={st} className="flex items-center gap-2">
                <span className={`rounded border px-2.5 py-1 ${st === "ready" ? "border-cyan/60" : "border-line-strong"}`}>{st}</span>
                {i < all.length - 1 && <span aria-hidden="true" className="h-px w-4 bg-line-strong" />}
              </li>
            ))}
            <li className="rounded border border-amber/60 px-2.5 py-1 text-amber">failed</li>
          </ol>
          <p className="mt-6 leading-relaxed text-muted">
            One model is loaded at a time. A switch refuses while requests are in flight, unloads the current model,
            then checks that the weights, an fp16 KV cache for the full context of every slot and a free-memory margin
            all fit before loading. A failed load, or a llama-server that crashes, leaves the model in{" "}
            <span className="font-mono text-text">failed</span> until it is reloaded.
          </p>
          <table className="mt-6 w-full text-left text-[0.875rem]">
            <caption className="sr-only">Measured cold load for the representative configurations</caption>
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="py-2 font-normal">Configuration</th>
                <th scope="col" className="py-2 text-right font-normal">Load p50</th>
                <th scope="col" className="py-2 text-right font-normal">First TTFT</th>
                <th scope="col" className="py-2 text-right font-normal">Warm TTFT</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(PAIR).map((id) => {
                const r = load(id);
                return (
                  <tr key={id} className="border-b border-line/60">
                    <th scope="row" className="py-2 pr-2 font-normal">{label(id)}</th>
                    <td className="py-2 text-right font-mono">{fmtMs(r.load_wall_ms.p50)}</td>
                    <td className="py-2 text-right font-mono">{fmtMs(r.first_request_ttft_ms.p50)}</td>
                    <td className="py-2 text-right font-mono">{fmtMs(r.warm_request_ttft_ms.p50)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted">
            Cold load means a fresh runtime load with warm-up disabled. The OS page cache cannot be flushed without
            root, so the weights were probably still cached. All six configurations are in the benchmark section.
          </p>
        </div>
        <div>
          <h3 className="text-xl font-semibold">The benchmark harness uses the same front door</h3>
          <p className="mt-4 leading-relaxed text-muted">
            The runner drives the server through its own HTTP API over loopback, like any other client, so every
            measurement includes admission, queueing and streaming. A running job holds an exclusive key and a second
            job is refused. Every request becomes a sample, including errors, 429s, timeouts and cancellations.
            Finished runs are stored immutably and graded afterwards; corrections are added as annotations, never
            edits.
          </p>
          <dl className="mt-6 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-3 text-[0.9375rem]">
            <dt className="text-muted">Runtime protocol</dt>
            <dd>load, unload, warm-up, encode, generate, health and memory, implemented by both backends</dd>
            <dt className="text-muted">Observability</dt>
            <dd>Prometheus metrics and a resource sampler for process and MLX allocator memory</dd>
            <dt className="text-muted">Test double</dt>
            <dd>A deterministic fake runtime; CI never loads a real model</dd>
          </dl>
        </div>
      </div>
    </Section>
  );
}
