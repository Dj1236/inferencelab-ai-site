// S1 placeholder: proves the static export renders from generated data only.
// The designed sections replace this in S3+.
import { data, reportedRun } from "@/lib/data";
import { dataSha256 } from "@/lib/data-hash";

export default function Home() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-20">
      <h1 className="text-3xl font-semibold tracking-tight">InferenceLab AI</h1>
      <p className="mt-2 text-muted">Site in development. Data provenance:</p>
      <dl className="mt-8 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 font-mono text-sm">
        <dt className="text-muted">Release</dt>
        <dd>{data.release}</dd>
        <dt className="text-muted">Source run</dt>
        <dd>{reportedRun.run_id}</dd>
        <dt className="text-muted">Evidence status</dt>
        <dd>{reportedRun.evidence_validity}</dd>
        <dt className="text-muted">Samples</dt>
        <dd>{reportedRun.sample_count.toLocaleString("en-US")}</dd>
        <dt className="text-muted">Data SHA-256</dt>
        <dd className="break-all">{dataSha256}</dd>
        <dt className="text-muted">Generated</dt>
        <dd>{data.generated_at}</dd>
      </dl>
    </main>
  );
}
