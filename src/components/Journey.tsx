import { Section } from "@/components/Section";
import { data, reportedRun } from "@/lib/data";
import { facts, fmtInt } from "@/lib/derive";

const milestones = [
  {
    id: "M1",
    version: "v0.1.0",
    title: "Real local MLX serving and baseline measurements",
    accent: "bg-cyan",
    points: [
      "OpenAI-compatible chat completions, streamed and non-streamed, with strict validation.",
      "Admission control, a bounded queue, queue and inference timeouts, cooperative cancellation and backpressure.",
      "Per-request timing records, Prometheus metrics and resource sampling, with prompts and outputs never logged.",
      "A first real-model evidence run on a pinned, checksum-verified model.",
    ],
  },
  {
    id: "M2",
    version: "v0.2.0",
    title: "Metal-accelerated llama.cpp and comparative benchmarking",
    accent: "bg-blue",
    points: [
      "llama-server supervised as a child process: loopback only, per-process key, all layers on Metal, watchdog against orphans.",
      "A six-model registry with every file sha256-pinned, and live switching between models and backends.",
      "Frozen benchmark suites, SQLite storage with immutability triggers, machine-health gating, per-config safety stops and bootstrap confidence intervals.",
      `The final run: ${fmtInt(reportedRun.sample_count)} samples across ${facts.configs} configurations.`,
    ],
  },
  {
    id: "M3",
    version: data.release,
    title: "Evidence integrity, reliability and release",
    accent: "bg-violet",
    points: [
      "An append-only, hash-chained annotation ledger, with run validity derived separately from execution status.",
      "Planned-versus-executed completeness per configuration, and quality accounting that separates failed from not collected.",
      "Benchmark tables generated from committed evidence, with a CI gate against drift.",
      "Cancellation during a silent prefill, faster crash detection, shutdown during load, and a dashboard that shows validity and completeness.",
    ],
  },
];

export function Journey() {
  return (
    <Section
      id="journey"
      title="Three milestones, each building on measured evidence"
      intro="The project had exactly three milestones. Each one closed with real-model checks before the next began."
    >
      <ol className="relative">
        {milestones.map((m, i) => (
          <li key={m.id} className="relative grid gap-4 pb-14 pl-10 last:pb-0 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10 md:pl-0">
            {i < milestones.length - 1 && (
              <span aria-hidden="true" className="absolute top-3 bottom-0 left-[5px] w-px bg-line md:left-[calc(11rem+1.75rem)]" />
            )}
            <span
              aria-hidden="true"
              className={`absolute top-2 left-0 size-[11px] rounded-[3px] ${m.accent} md:left-[calc(11rem+1.75rem-5px)]`}
            />
            <div>
              <p className="font-mono text-lg">{m.id}</p>
              <p className="font-mono text-sm text-muted">{m.version}</p>
            </div>
            <div className="md:pl-10">
              <h3 className="text-xl font-semibold tracking-[-0.01em]">{m.title}</h3>
              <ul className="mt-4 max-w-[68ch] space-y-2.5 leading-relaxed text-muted">
                {m.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
