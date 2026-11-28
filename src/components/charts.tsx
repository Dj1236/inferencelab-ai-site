// Chart primitives. Pure and data-free, so they render on the server and inside client explorers alike.
// Every chart is paired with a DataTable; SVGs carry a role="img" summary.
import type { ReactNode } from "react";

export type Series = {
  id: string;
  label: string;
  color: string;
  dash?: string; // "6 5" = configuration stopped early, "2 3" = llama.cpp parallel>1
  values: (number | null)[];
  flags?: (string | null)[]; // per-point caveat, drawn as a hollow amber marker
};

function niceMax(v: number) {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v) ?? v;
}

export function LineChart({
  x,
  series,
  fmt,
  summary,
  yTitle,
}: {
  x: string[];
  series: Series[];
  fmt: (v: number) => string;
  summary: string;
  yTitle: string;
}) {
  const W = 640, H = 300, L = 64, R = 20, T = 28, B = 40;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const max = niceMax(Math.max(1, ...all));
  const px = (i: number) => L + (x.length === 1 ? 0.5 : i / (x.length - 1)) * (W - L - R);
  const py = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={summary}>
      <text x={4} y={12} className="fill-muted text-[12px] max-sm:text-[22px]">{yTitle}</text>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={py(t)} y2={py(t)} stroke="var(--color-line)" strokeWidth="1" />
          <text x={L - 8} y={py(t) + 4} textAnchor="end" className="fill-muted font-mono text-[12px] max-sm:text-[22px]">
            {t === 0 ? "0" : fmt(t)}
          </text>
        </g>
      ))}
      {x.map((lab, i) => (
        <text key={lab} x={px(i)} y={H - 12} textAnchor="middle" className="fill-muted font-mono text-[12px] max-sm:text-[22px]">
          {lab}
        </text>
      ))}
      {series.map((s) => {
        const pts = s.values.map((v, i) => (v == null ? null : ([px(i), py(v)] as const)));
        const d = pts
          .map((p, i) => (p ? `${i === 0 || !pts[i - 1] ? "M" : "L"}${p[0].toFixed(1)} ${p[1].toFixed(1)}` : ""))
          .join(" ");
        return (
          <g key={s.id}>
            <path d={d} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
            {pts.map((p, i) =>
              p ? (
                s.flags?.[i] ? (
                  <circle key={i} cx={p[0]} cy={p[1]} r="5" fill="var(--color-bg)" stroke="var(--color-amber)" strokeWidth="2" />
                ) : (
                  <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill={s.color} />
                )
              ) : null,
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Accessible table alternative for a chart. Collapsed by default; always in the DOM. */
export function DataTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: { key: string; cells: ReactNode[]; flag?: boolean }[];
}) {
  return (
    <details className="group mt-4">
      <summary className="min-h-6 cursor-pointer list-none py-1 text-[0.8125rem] text-muted underline decoration-line-strong underline-offset-4 hover:text-text [&::-webkit-details-marker]:hidden">
        <span className="group-open:hidden">Show data table</span>
        <span className="hidden group-open:inline">Hide data table</span>
      </summary>
      <div tabIndex={0} className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left text-[0.8125rem]">
          <caption className="sr-only">{caption}</caption>
          <thead className="text-muted">
            <tr className="border-b border-line">
              {head.map((h, i) => (
                <th key={h} scope="col" className={`py-2 pr-3 font-normal ${i ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-line/60">
                {r.cells.map((c, i) =>
                  i === 0 ? (
                    <th key={i} scope="row" className={`py-1.5 pr-3 font-normal ${r.flag ? "text-amber" : ""}`}>
                      {c}
                    </th>
                  ) : (
                    <td key={i} className="py-1.5 pr-3 text-right font-mono">
                      {c}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Swatch({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg width="18" height="8" aria-hidden="true" className="shrink-0">
      <line x1="1" x2="17" y1="4" y2="4" stroke={color} strokeWidth="2.5" strokeDasharray={dash} />
    </svg>
  );
}

/** Horizontal bars with the value printed; the printed values double as the accessible text. */
export function Bars({
  rows,
  max,
  caption,
}: {
  rows: {
    key: string;
    label: ReactNode;
    value: number | null;
    display: string;
    color: string;
    dashed?: boolean;
  }[];
  max?: number;
  caption: string;
}) {
  const top = max ?? Math.max(...rows.map((r) => r.value ?? 0));
  return (
    <ul className="space-y-2.5" aria-label={caption}>
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
          <span className="text-[0.875rem]">{r.label}</span>
          <span className="flex min-w-0 items-center gap-3">
            {r.value != null && (
              <span
                className="h-3 shrink-0 rounded-[2px]"
                style={{
                  width: `${Math.max(1, (r.value / top) * 68)}%`,
                  background: r.dashed ? `repeating-linear-gradient(90deg, ${r.color} 0 6px, transparent 6px 9px)` : r.color,
                }}
              />
            )}
            <span className={`font-mono text-[0.8125rem] ${r.value == null ? "text-amber" : ""}`}>{r.display}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Ratio with bootstrap 95% CI on a log axis, reference line at 1×. */
export function RatioRows({
  rows,
  caption,
}: {
  rows: { key: string; label: ReactNode; ratio: number; lo: number; hi: number; flag?: boolean; distinguishable: boolean }[];
  caption: string;
}) {
  const lo = Math.min(0.5, ...rows.map((r) => r.lo)) / 1.1;
  const hi = Math.max(2, ...rows.map((r) => r.hi)) * 1.1;
  const pos = (v: number) => ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100;
  return (
    <div>
      <ul className="space-y-2 sm:space-y-1" aria-label={caption}>
        {rows.map((r) => (
          <li
            key={r.key}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[13rem_minmax(0,1fr)_10rem]"
          >
            <span className={`text-[0.8125rem] ${r.flag ? "text-amber" : ""}`}>{r.label}</span>
            <span className="relative col-span-2 row-start-2 h-6 sm:col-span-1 sm:row-start-auto" aria-hidden="true">
              <span className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${pos(1)}%` }} />
              <span
                className="absolute top-1/2 h-px -translate-y-1/2 bg-text/60"
                style={{ left: `${pos(r.lo)}%`, width: `${pos(r.hi) - pos(r.lo)}%` }}
              />
              <span
                className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                  r.distinguishable ? "bg-text" : "border border-text bg-bg"
                }`}
                style={{ left: `${pos(r.ratio)}%` }}
              />
            </span>
            <span className="text-right font-mono text-[0.8125rem]">
              {r.ratio.toFixed(2)}× <span className="text-muted">{r.lo.toFixed(2)}–{r.hi.toFixed(2)}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="relative mt-1 hidden h-5 sm:mr-[10.75rem] sm:ml-[13.75rem] sm:block" aria-hidden="true">
        {[0.5, 1, 2].map((t) => (
          <span key={t} className="absolute -translate-x-1/2 font-mono text-[0.6875rem] text-muted" style={{ left: `${pos(t)}%` }}>
            {t}×
          </span>
        ))}
      </div>
    </div>
  );
}
