import pkg from "../../package.json";
import rerun from "../../data/rerun.json";
import { Section } from "@/components/Section";
import { data, reportedRun } from "@/lib/data";
import { fmtInt, projectFact } from "@/lib/derive";

const kindNote: Record<string, string> = {
  documented: "Documented in the source project at v1.0.0.",
  counted_in_source: "Counted from the source test files at v1.0.0.",
};

/** Independent rerun for this site, kept apart from the documented figure it checks. */
function rerunNote(id: string) {
  const s = rerun.suites.find((x) => x.id === id);
  if (!s) return undefined;
  const cov = "coverage_percent" in s ? `, ${s.coverage_percent}% coverage` : "";
  return `Rerun for this site on ${rerun.date}: ${s.passed} passed, ${s.failed} failed${cov}.`;
}

// Inference engine stack as recorded in the source project (not derivable from public files).
const engine = [
  ["Python", "service, scheduler, benchmark harness"],
  ["FastAPI", "OpenAI-compatible API and middleware"],
  ["MLX", "in-process Metal inference (MLX-LM)"],
  ["llama.cpp", "supervised llama-server child on Metal"],
  ["SQLite", "immutable benchmark runs and samples"],
  ["Pytest", "backend tests"],
  ["TypeScript", "dashboard"],
  ["React", "dashboard UI"],
  ["Vite", "dashboard build and dev proxy"],
  ["Tailwind", "dashboard styling"],
  ["Recharts", "dashboard charts"],
  ["Playwright", "browser and accessibility tests"],
];

const dep = (name: string) => {
  const all = { ...pkg.dependencies, ...pkg.devDependencies } as Record<string, string>;
  return all[name]?.replace(/^\^/, "");
};

// This website's stack, versions read from its own package.json.
const site = [
  ["Next.js", dep("next"), "static export, no server"],
  ["React", dep("react"), "components"],
  ["TypeScript", dep("typescript"), "types over the generated data"],
  ["Tailwind CSS", dep("tailwindcss"), "design tokens and layout"],
  ["SVG and CSS animation", undefined, "compute die and motion, no 3D library"],
  ["Vitest", dep("vitest"), "data integrity and evidence invariants"],
  ["Python generator", undefined, "runs the source project's own assessment logic"],
] as const;

export function Metrics() {
  const smoke = data.reliability.real_model_smoke;
  const figures = [
    { value: fmtInt(projectFact("backend_tests").value), label: "backend tests", note: kindNote.documented, rerun: rerunNote("backend_tests") },
    { value: `${projectFact("backend_branch_coverage_percent").value}%`, label: "backend branch coverage", note: kindNote.documented, rerun: rerunNote("backend_tests") },
    { value: String(projectFact("frontend_unit_tests").value), label: "dashboard unit tests", note: kindNote.counted_in_source, rerun: rerunNote("frontend_unit_tests") },
    { value: String(projectFact("playwright_tests").value), label: "browser tests with axe", note: kindNote.documented, rerun: rerunNote("playwright_tests") },
    ...smoke.map((s) => ({
      value: `${s.checks_passed}/${s.checks_total}`,
      label: `real-model checks, ${s.runtime === "mlx" ? "MLX" : "llama.cpp"}`,
      note: `From committed evidence for ${s.model_id}.`,
    })),
    {
      value: fmtInt(reportedRun.sample_count),
      label: "benchmark samples",
      note: `From run ${data.source.reportable_run_short} (${reportedRun.evidence_validity}).`,
    },
    { value: data.release, label: "release", note: "Tagged release of the source project." },
  ];

  return (
    <Section
      id="metrics"
      title="Verified figures and the technology behind them"
      intro="Each figure states where it comes from. Test counts are documented by the source project; the line beneath each is an independent rerun of that suite for this site, from a clean copy of the v1.0.0 tag with the fake runtime. Real-model and benchmark figures come from committed evidence."
    >
      <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-4">
        {figures.map((f) => (
          <li key={f.label} className="border-b border-line py-7 pr-6">
            <span className="block font-mono text-[2rem] leading-none tracking-[-0.02em]">{f.value}</span>
            <span className="mt-3 block font-medium">{f.label}</span>
            <span className="mt-1 block text-sm leading-snug text-muted">{f.note}</span>
            {"rerun" in f && f.rerun && <span className="mt-1.5 block text-sm leading-snug text-text">{f.rerun}</span>}
          </li>
        ))}
      </ul>

      <div className="mt-20 grid gap-14 lg:grid-cols-2 [&>*]:min-w-0 lg:gap-16">
        <div>
          <h3 className="text-xl font-semibold">Inference engine</h3>
          <p className="mt-2 text-muted">What the private v1.0.0 project is built with.</p>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {engine.map(([name, role]) => (
              <li key={name} className="flex items-baseline justify-between gap-6 py-3">
                <span className="font-medium">{name}</span>
                <span className="text-right text-sm text-muted">{role}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xl font-semibold">This website</h3>
          <p className="mt-2 text-muted">Used only to present the evidence. None of it runs inference.</p>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {site.map(([name, version, role]) => (
              <li key={name} className="flex items-baseline justify-between gap-6 py-3">
                <span className="font-medium">
                  {name}
                  {version && <span className="ml-2 font-mono text-sm text-muted">{version}</span>}
                </span>
                <span className="text-right text-sm text-muted">{role}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
