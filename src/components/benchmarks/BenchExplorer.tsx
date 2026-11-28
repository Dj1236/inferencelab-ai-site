"use client";
// Benchmark explorer: pick a view, toggle configurations. All values arrive as props from the server.
import { useState, type ReactNode } from "react";
import { DataTable, LineChart, Swatch, type Series } from "@/components/charts";
import { fmtUnit } from "@/lib/format";

export type View = {
  id: string;
  name: string;
  title: string;
  unit: "ms" | "tok/s";
  x: string[];
  xTitle: string;
  note: string;
  series: (Series & { complete: boolean })[];
};

export function BenchExplorer({ views, provenance }: { views: View[]; provenance: ReactNode }) {
  const [vid, setVid] = useState(views[0].id);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const view = views.find((v) => v.id === vid)!;
  const fmt = (v: number) => fmtUnit(view.unit, v);
  const shown = view.series.filter((s) => !hidden.has(s.id));
  const toggle = (id: string) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div>
      <div role="group" aria-label="Benchmark view" className="flex flex-wrap gap-1.5">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={v.id === vid}
            onClick={() => setVid(v.id)}
            className={`rounded-md border px-3 py-2 text-[0.875rem] font-medium transition-colors ${
              v.id === vid ? "border-text bg-raised text-text" : "border-line text-muted hover:text-text"
            }`}
          >
            {v.name}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <h3 className="text-lg font-semibold">{view.title}</h3>
          <p className="mt-2 max-w-[68ch] text-[0.9375rem] leading-relaxed text-muted">{view.note}</p>
          <div className="mt-5">
            <LineChart
              x={view.x}
              series={shown}
              fmt={fmt}
              yTitle={`${view.unit === "ms" ? "milliseconds" : "tokens per second"}, p50`}
              summary={`${view.title}. ${shown.length} configurations plotted against ${view.xTitle}. Values are in the data table below.`}
            />
            <p className="text-center text-[0.8125rem] text-muted">{view.xTitle}</p>
          </div>
        </div>
        <div className="lg:col-span-4">
          <p className="text-[0.8125rem] text-muted" id="bench-series-label">
            Configurations (select to hide or show)
          </p>
          <ul className="mt-3 space-y-1" aria-labelledby="bench-series-label">
            {view.series.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={!hidden.has(s.id)}
                  onClick={() => toggle(s.id)}
                  className={`flex min-h-8 w-full items-center gap-3 rounded px-2 py-1 text-left text-[0.875rem] transition-colors hover:bg-raised ${
                    hidden.has(s.id) ? "text-muted line-through decoration-line-strong" : "text-text"
                  }`}
                >
                  <Swatch color={s.color} dash={s.dash} />
                  <span>{s.label}</span>
                  {!s.complete && <span className="ml-auto text-[0.75rem] text-amber">stopped early</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.8125rem] leading-relaxed text-muted">
            Dashed lines: configurations that stopped early in a later scenario. Dotted: llama.cpp with 4 parallel
            slots. Hollow amber points: the level where a safety stop fired.
          </p>
        </div>
      </div>

      <DataTable
        caption={`${view.title}, p50 per cell`}
        head={["Configuration", ...view.x]}
        rows={view.series.map((s) => ({
          key: s.id,
          flag: !s.complete,
          cells: [
            s.complete ? s.label : `${s.label} (stopped early)`,
            ...s.values.map((v, i) => (v == null ? "—" : s.flags?.[i] ? `${fmt(v)} (${s.flags[i]})` : fmt(v))),
          ],
        }))}
      />
      {provenance}
    </div>
  );
}
