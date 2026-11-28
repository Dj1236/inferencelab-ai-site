"use client";
// Interactive request path. Receives precomputed text as props, so the benchmark JSON never ships to the client.
import { useEffect, useState } from "react";

export type Backend = "mlx" | "llama";
export type Stage = {
  name: string;
  nodes: string[];
  body: Record<Backend, string>;
  measured: Record<Backend, string | null>;
};

const ROWS = ["client", "edge", "api", "admit", "sched", "bridge", "runtime", "gpu"] as const;
const NODE: Record<string, [string, string]> = {
  client: ["Client", "OpenAI SDK, curl or the dashboard"],
  edge: ["Middleware", "host check, origin guard, body limit"],
  api: ["API", "validate, tokenize, check context"],
  admit: ["Admission", "slots plus queue, otherwise 429"],
  sched: ["Scheduler", "FIFO slots, timeouts, cancellation"],
  bridge: ["Stream bridge", "credit-based backpressure, SSE out"],
  mlx: ["MLX runtime", "one owning thread, in-process"],
  llama: ["llama-server", "supervised child, parallel=N"],
  gpu: ["Metal GPU", "unified memory"],
};
const UP = new Set(["Decode and stream", "Finish"]);
const ACCENT: Record<Backend, string> = { mlx: "var(--color-cyan)", llama: "var(--color-blue)" };

function Node({ id, on, other }: { id: string; on: boolean; other?: boolean }) {
  const [title, sub] = NODE[id];
  return (
    <div
      data-on={on || undefined}
      className={`arch-node rounded-md border bg-surface px-4 py-2.5 ${other ? "border-dashed border-line" : "border-line"}`}
    >
      <div className="text-[0.9375rem] font-medium">{title}</div>
      <div className="text-[0.8125rem] text-muted">{other ? "the other backend" : sub}</div>
    </div>
  );
}

/** A short wire between rows. `fork` draws the split to (or join from) the selected runtime column. */
function Wire({ on, dir, fork, backend }: { on: boolean; dir: "down" | "up"; fork?: "split" | "join"; backend: Backend }) {
  const x = backend === "mlx" ? 25 : 75;
  const d = !fork ? "M50 0 V24" : fork === "split" ? `M50 0 V10 H${x} V24` : `M${x} 0 V14 H50 V24`;
  const idle = !fork ? null : fork === "split" ? `M50 10 H${100 - x} V24` : `M${100 - x} 0 V14 H50`;
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="block h-5 w-full" aria-hidden="true">
      {idle && <path d={idle} fill="none" stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      <path
        d={d}
        fill="none"
        className={on ? `wire-on wire-${dir}` : undefined}
        stroke={on ? "var(--arch-accent)" : "var(--color-line-strong)"}
        strokeWidth={on ? 1.5 : 1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function ArchExplorer({ stages }: { stages: Stage[] }) {
  const [backend, setBackend] = useState<Backend>("mlx");
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = stages[i];

  useEffect(() => {
    if (!playing) return;
    const last = i >= stages.length - 1;
    const t = setTimeout(() => (last ? setPlaying(false) : setI(i + 1)), 2600);
    return () => clearTimeout(t);
  }, [playing, i, stages.length]);

  const active = new Set(stage.nodes);
  const idx = stage.nodes.map((n) => ROWS.indexOf(n as (typeof ROWS)[number])).filter((v) => v >= 0);
  let lo = Math.min(...idx);
  const hi = Math.max(...idx);
  if (lo === hi) lo = Math.max(0, lo - 1);
  const dir = UP.has(stage.name) ? "up" : "down";
  const wireOn = (k: number) => k >= lo && k < hi;

  const choose = (n: number) => {
    setPlaying(false);
    setI(n);
  };

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-12" style={{ ["--arch-accent" as string]: ACCENT[backend] }}>
      <div className="lg:order-2 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Serving backend" className="inline-flex rounded-md border border-line-strong p-1">
            {(["mlx", "llama"] as const).map((b) => (
              <button
                key={b}
                type="button"
                aria-pressed={backend === b}
                onClick={() => setBackend(b)}
                className={`rounded px-3.5 py-1.5 text-[0.9375rem] font-medium transition-colors ${
                  backend === b ? "bg-raised text-text" : "text-muted hover:text-text"
                }`}
              >
                <span aria-hidden="true" className={`mr-2 inline-block size-2 rounded-[2px] ${b === "mlx" ? "bg-cyan" : "bg-blue"}`} />
                {b === "mlx" ? "MLX path" : "llama.cpp path"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (playing) return setPlaying(false);
              setI(0);
              setPlaying(true);
            }}
            className="rounded-md border border-line-strong px-3.5 py-2 text-[0.9375rem] font-medium transition-colors hover:border-text"
          >
            {playing ? "Stop" : "Play the request"}
          </button>
        </div>

        <ol className="mt-6 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-4" aria-label="Request lifecycle steps">
          {stages.map((st, n) => (
            <li key={st.name}>
              <button
                type="button"
                aria-pressed={n === i}
                onClick={() => choose(n)}
                className={`flex w-full items-baseline gap-2 rounded-md border px-3 py-2 text-left text-[0.875rem] transition-colors ${
                  n === i ? "border-[var(--arch-accent)] bg-raised text-text" : "border-line text-muted hover:text-text"
                }`}
              >
                <span className="font-mono text-[0.75rem]">{n + 1}</span>
                {st.name}
              </button>
            </li>
          ))}
        </ol>

        <div aria-live="polite" className="mt-8 min-h-[15rem] border-l-2 border-[var(--arch-accent)] pl-5">
          <h3 className="text-xl font-semibold">
            <span className="sr-only">
              Step {i + 1} of {stages.length}, {backend === "mlx" ? "MLX" : "llama.cpp"}:{" "}
            </span>
            {stage.name}
          </h3>
          <p className="mt-3 max-w-[62ch] leading-relaxed text-muted">{stage.body[backend]}</p>
          {stage.measured[backend] && (
            <p className="mt-4 max-w-[62ch] text-[0.9375rem] leading-relaxed text-text">{stage.measured[backend]}</p>
          )}
        </div>
      </div>

      <div className="lg:order-1 lg:col-span-5" role="group" aria-label="Request path diagram">
        {ROWS.map((r, k) => (
          <div key={r}>
            {r === "runtime" ? (
              <div className="grid grid-cols-2 gap-3">
                <Node id="mlx" on={active.has("runtime") && backend === "mlx"} other={backend !== "mlx"} />
                <Node id="llama" on={active.has("runtime") && backend === "llama"} other={backend !== "llama"} />
              </div>
            ) : (
              <Node id={r} on={active.has(r)} />
            )}
            {k < ROWS.length - 1 && (
              <Wire
                on={wireOn(k)}
                dir={dir}
                backend={backend}
                fork={r === "bridge" ? "split" : r === "runtime" ? "join" : undefined}
              />
            )}
          </div>
        ))}
        <p className="mt-4 text-[0.8125rem] text-muted">
          Request records and Prometheus metrics are written alongside every step; they hold timings, never prompt or
          output text.
        </p>
      </div>
    </div>
  );
}
