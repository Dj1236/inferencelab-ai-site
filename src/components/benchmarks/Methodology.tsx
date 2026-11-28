import { data } from "@/lib/data";
import { dataSha256 } from "@/lib/data-hash";
import { fmtInt } from "@/lib/derive";

const short = (id: string) => id.slice(-6);

export function Methodology() {
  const order = data.configs[0].planned_scenarios.join(", then ");
  const steps = [
    ["Freeze the suite", "The procedure lives in a versioned suite file whose hash is stored with every run. Changing anything needs a new suite name, so results from different procedures cannot be mixed."],
    ["Isolate the server", "A fresh, dedicated server runs the job. While it runs, an exclusive key is required: any other request gets 503 and a second job is refused."],
    ["Watch the machine", "Each scenario records power source, thermal and performance warnings, memory pressure, swap and background CPU before and after. Any violation marks the run unstable; it is never hidden."],
    ["Run in a fixed order", `Configurations alternate between backends to spread thermal drift. Within each one: ${order}.`],
    ["Keep every request", "Errors, 429s, timeouts and cancellations all become samples. Warm-up requests are stored and flagged, and excluded from statistics."],
    ["Grade the evidence", "After a run, its execution status, evidence validity and any superseding run are derived separately. Corrections are added as annotations; a finished run is never edited."],
    ["Generate this page", "This site's data file is produced by the source project's own selection and assessment code, then checked byte for byte against the project's report tables before it is published."],
  ];

  return (
    <div id="methodology" className="mt-24 scroll-mt-20 border-t border-line pt-16">
      <h3 className="text-[1.6rem] leading-tight font-semibold tracking-[-0.015em]">Methodology</h3>
      <p className="mt-3 max-w-[64ch] text-lg leading-relaxed text-muted">
        How a number earns a place on this page: a frozen procedure, an isolated machine, nothing dropped, and a grade
        on the evidence before anything is reported.
      </p>

      <div className="mt-10 grid gap-14 lg:grid-cols-12">
        <ol className="space-y-6 lg:col-span-7">
          {steps.map(([t, b], i) => (
            <li key={t} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
              <span className="pt-0.5 font-mono text-[0.8125rem] text-muted">{i + 1}</span>
              <div>
                <p className="font-medium">{t}</p>
                <p className="mt-1 leading-relaxed text-muted">{b}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="space-y-8 lg:col-span-5">
          <div>
            <h4 className="font-medium">Sampling</h4>
            <p className="mt-2 leading-relaxed text-muted">
              Greedy decoding with a fixed seed everywhere except the quality scenario&apos;s seeded pass. llama.cpp
              is sent settings that disable its extra samplers and prompt cache, so both backends sample the same way
              and a repeated prompt never skips prefill.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Not measured</h4>
            <p className="mt-2 leading-relaxed text-muted">
              GPU utilisation and package power need root, so they were not collected. Thermal state is limited to the
              warning levels macOS records. The page cache cannot be flushed without root, so a cold load is a fresh
              runtime load, not a cold disk read.
            </p>
          </div>
          <div>
            <h4 className="font-medium">Statistics</h4>
            <p className="mt-2 leading-relaxed text-muted">
              Per cell: n, mean, percentiles and coefficient of variation over successful samples, with status counts
              beside them. Comparisons use the ratio of medians with a seeded bootstrap 95% interval.
            </p>
          </div>
        </div>
      </div>

      <h4 className="mt-16 font-medium">Every run, including the ones that are not reported</h4>
      <p className="mt-2 max-w-[68ch] leading-relaxed text-muted">
        Three runs of the same suite exist. Only one is reportable; the other two are kept as an audit trail and never
        charted.
      </p>
      <div tabIndex={0} className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[44rem] text-left text-[0.8125rem]">
          <caption className="sr-only">Benchmark runs of the frozen suite</caption>
          <thead className="text-muted">
            <tr className="border-b border-line">
              <th scope="col" className="py-2 pr-3 font-normal">Run</th>
              <th scope="col" className="py-2 pr-3 font-normal">Execution</th>
              <th scope="col" className="py-2 pr-3 font-normal">Evidence validity</th>
              <th scope="col" className="py-2 pr-3 text-right font-normal">Samples</th>
              <th scope="col" className="py-2 font-normal">Why</th>
            </tr>
          </thead>
          <tbody>
            {[...data.runs].reverse().map((r) => (
              <tr key={r.run_id} className="border-b border-line/60 align-top">
                <th scope="row" className="py-2 pr-3 font-mono font-normal">
                  {short(r.run_id)}
                  <span className="mt-0.5 block font-sans text-[0.75rem] text-muted">{r.reportable ? "reported" : "audit trail"}</span>
                </th>
                <td className="py-2 pr-3 font-mono">{r.execution_status}</td>
                <td className={`py-2 pr-3 font-mono ${r.reportable ? "text-amber" : "text-muted"}`}>{r.evidence_validity}</td>
                <td className="py-2 pr-3 text-right font-mono">{fmtInt(r.sample_count)}</td>
                <td className="py-2 leading-relaxed text-muted">{r.annotations.map((a) => a.reason).join(" ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h4 className="mt-14 font-medium">Inputs, by SHA-256</h4>
      <p className="mt-2 max-w-[68ch] leading-relaxed text-muted">
        The committed evidence files this page was generated from. Regenerating from them reproduces the data file
        byte for byte.
      </p>
      <dl className="mt-5 grid gap-x-6 gap-y-2 text-[0.8125rem] md:grid-cols-[max-content_minmax(0,1fr)]">
        {data.source.evidence_files.map((f) => (
          <div key={f.file} className="contents">
            <dt className="text-muted">{f.file.replace(/\.json$/, "")}</dt>
            <dd className="mb-2 font-mono break-all md:mb-0">{f.sha256}</dd>
          </div>
        ))}
        <dt className="font-medium">Generated data file</dt>
        <dd className="font-mono break-all">{dataSha256}</dd>
      </dl>
    </div>
  );
}
