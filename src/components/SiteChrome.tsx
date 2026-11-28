import { data, reportedRun } from "@/lib/data";
import { dataSha256 } from "@/lib/data-hash";

const nav = [
  { href: "#overview", label: "Overview" },
  { href: "#architecture", label: "Architecture" },
  { href: "#benchmarks", label: "Benchmarks" },
  { href: "#reliability", label: "Reliability" },
  { href: "#journey", label: "Journey" },
];

function Mark() {
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
      <rect x="2.5" y="2.5" width="15" height="15" rx="3" fill="none" stroke="var(--color-line-strong)" strokeWidth="1.5" />
      <rect x="6" y="7" width="8" height="1.6" rx="0.8" fill="var(--color-cyan)" />
      <rect x="6" y="11.4" width="5" height="1.6" rx="0.8" fill="var(--color-blue)" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header id="top" className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur-md">
      <a
        href="#content"
        className="sr-only rounded-md bg-text px-3 py-2 text-sm text-bg focus:not-sr-only focus:absolute focus:top-2 focus:left-4"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-6 px-4 sm:px-6">
        <a href="#top" className="flex min-h-6 items-center gap-2.5 font-semibold tracking-[-0.01em]">
          <Mark />
          InferenceLab AI
        </a>
        <nav aria-label="Sections" className="hidden md:block">
          <ul className="flex gap-7 text-sm text-muted">
            {nav.map((n) => (
              <li key={n.href}>
                <a href={n.href} className="inline-flex min-h-6 items-center transition-colors hover:text-text">
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <span className="font-mono text-sm text-muted">{data.release}</span>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 text-sm text-muted sm:px-6 md:grid-cols-2">
        <p className="max-w-[52ch] leading-relaxed">
          InferenceLab AI {data.release}. The inference project&rsquo;s source is private. This site publishes summaries
          generated from its committed evidence; it does not run a model or connect to the project.{" "}
          <a
            className="text-text underline decoration-line-strong underline-offset-4 hover:decoration-text"
            href="https://github.com/Dj1236/inferencelab-ai-site"
          >
            Website source
          </a>
          .
        </p>
        <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1.5">
          <dt>Reportable run</dt>
          <dd className="font-mono break-all text-text">{reportedRun.run_id}</dd>
          <dt>Evidence status</dt>
          <dd className="font-mono text-text">{reportedRun.evidence_validity}</dd>
          <dt>Data SHA-256</dt>
          <dd className="font-mono break-all text-text">{dataSha256}</dd>
          <dt>Generated</dt>
          <dd className="font-mono text-text">{data.generated_at}</dd>
        </dl>
      </div>
    </footer>
  );
}
