// Pure formatters, safe to import from client components (no data import).
export const fmtInt = (v: number) => v.toLocaleString("en-US");
export const fmtTps = (v: number) => v.toFixed(1);
export const fmtGB = (bytes: number) => `${(bytes / 1e9).toFixed(2)} GB`;
export const fmtMB = (mb: number) => `${mb.toFixed(1)} MB`;
export const fmtRatio = (v: number) => `${v.toFixed(2)}×`;

/** Milliseconds as "0.5 ms", "87 ms" or "7.1 s". */
export function fmtMs(v: number): string {
  if (v < 10) return `${v.toFixed(1)} ms`;
  if (v < 1000) return `${Math.round(v)} ms`;
  return `${(v / 1000).toFixed(1)} s`;
}

export const fmtUnit = (unit: string, v: number) => (unit === "ms" ? fmtMs(v) : unit === "tok/s" ? fmtTps(v) : String(v));
