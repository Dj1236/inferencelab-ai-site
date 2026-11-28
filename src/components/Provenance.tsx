import { data, reportedRun } from "@/lib/data";
import { dataSha256 } from "@/lib/data-hash";

/** Source line required under every chart and table: run, configuration, status, data hash, generation time. */
export function Provenance({ configuration }: { configuration: string }) {
  return (
    <details className="group mt-4 text-[0.8125rem] text-muted">
      <summary className="min-h-6 cursor-pointer list-none py-1 select-none hover:text-text [&::-webkit-details-marker]:hidden">
        Source: run <span className="font-mono text-text">{data.source.reportable_run_short}</span>,{" "}
        <span className="font-mono text-amber">{reportedRun.evidence_validity}</span>.{" "}
        <span className="underline decoration-line-strong underline-offset-4 group-open:hidden">Show provenance</span>
        <span className="hidden underline decoration-line-strong underline-offset-4 group-open:inline">Hide provenance</span>
      </summary>
      <dl className="mt-3 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1.5">
        <dt>Source run</dt>
        <dd className="font-mono break-all text-text">{reportedRun.run_id}</dd>
        <dt>Configuration</dt>
        <dd className="text-text">{configuration}</dd>
        <dt>Evidence status</dt>
        <dd className="font-mono text-text">{reportedRun.evidence_validity}</dd>
        <dt>Data SHA-256</dt>
        <dd className="font-mono break-all text-text">{dataSha256}</dd>
        <dt>Generated</dt>
        <dd className="font-mono text-text">{data.generated_at}</dd>
      </dl>
    </details>
  );
}
