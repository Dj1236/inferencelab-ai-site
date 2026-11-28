import { Section } from "@/components/Section";
import { data, reportedRun } from "@/lib/data";
import { configLabel, facts, fmtInt } from "@/lib/derive";

export function Overview() {
  const incomplete = facts.incomplete.map(configLabel).join(" and ");
  const audit = data.runs.filter((r) => !r.reportable);
  const points = [
    {
      term: "What was built",
      body: "An OpenAI-compatible inference server for Apple Silicon with two real backends: MLX-LM running in-process, and llama.cpp running as a supervised child process on Metal. A scheduler admits, queues, times out and cancels requests. A benchmark harness runs frozen suites and stores results that cannot be edited afterwards.",
    },
    {
      term: "Why it matters",
      body: "Serving a model well is an infrastructure problem before it is a model problem: admission control, queueing, cancellation, memory and process supervision decide what a user actually experiences. This project builds each of those at small scale and shows its work.",
    },
    {
      term: "Engineering problems solved",
      body: "Bounded queues with backpressure, cancellation while a backend is silently prefilling, crash detection for a child process, a single thread owning the MLX runtime, and an evidence trail where failed and invalid runs stay visible instead of disappearing.",
    },
    {
      term: "What was measured",
      body: `${facts.models} models (Qwen2.5 ${facts.modelSizes}) in ${facts.configs} benchmark configurations across ${facts.formats} quantization formats: ${fmtInt(facts.samples)} samples in one reportable run, covering latency, decode and prefill rates, cold loads, concurrency, quality and memory.`,
    },
    {
      term: "Limits",
      body: `Everything ran on one ${data.machine.chip} machine, so none of it generalises to CUDA. ${incomplete} stopped early under concurrency, so their quality was not collected. Quality scores come from automatic checks; human review is still pending.`,
    },
    {
      term: "Where the numbers come from",
      body: `Every benchmark result on this page is generated from run ${data.source.reportable_run_short}, graded ${reportedRun.evidence_validity}. The ${audit.length} earlier attempts (${audit.map((r) => `${r.run_id.slice(-6)}: ${r.evidence_validity}`).join(", ")}) are kept as an audit trail and never charted.`,
    },
  ];
  const figures = [
    { value: fmtInt(facts.samples), label: "benchmark samples in the reportable run" },
    { value: String(facts.configs), label: "configurations, " + facts.completeConfigs + " complete" },
    { value: String(facts.formats), label: "quantization formats measured" },
    ...facts.smoke.map((s) => ({
      value: `${s.checks_passed}/${s.checks_total}`,
      label: `real-model checks on ${s.runtime === "mlx" ? "MLX" : "llama.cpp"}`,
    })),
  ];

  return (
    <Section
      id="overview"
      title="A small, complete LLM serving stack that shows its evidence"
      intro="Two inference backends on one laptop, a scheduler in front of them, and a benchmark harness that grades its own runs before reporting a number."
    >
      <dl className="grid gap-x-12 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
        {points.map((p) => (
          <div key={p.term} className={p.term === "Limits" ? "border-l-2 border-amber/70 pl-5" : "border-l-2 border-line pl-5"}>
            <dt className="text-[1.0625rem] font-semibold">{p.term}</dt>
            <dd className="mt-2 leading-relaxed text-muted">{p.body}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-16 grid grid-cols-2 border-t border-line sm:grid-cols-3 lg:grid-cols-5" aria-label="Key figures">
        {figures.map((f) => (
          <li key={f.label} className="border-b border-line py-6 pr-4">
            <span className="block font-mono text-[1.75rem] leading-none tracking-[-0.02em]">{f.value}</span>
            <span className="mt-2 block text-sm text-muted">{f.label}</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
