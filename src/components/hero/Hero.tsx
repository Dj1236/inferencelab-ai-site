import { Provenance } from "@/components/Provenance";
import { data } from "@/lib/data";
import { decodeLanes, fmtTps } from "@/lib/derive";
import { ComputeDie } from "./ComputeDie";

const ctas = [
  { href: "#benchmarks", label: "Explore benchmarks", primary: true },
  { href: "#architecture", label: "Explore architecture" },
  { href: "#methodology", label: "View methodology" },
];

export function Hero() {
  const lanes = decodeLanes();
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="grid-field pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-[1200px] gap-12 px-4 pt-14 pb-20 sm:px-6 md:pt-20 lg:grid-cols-12 lg:gap-10 lg:pt-28 lg:pb-28">
        <div className="lg:col-span-6 lg:pt-4">
          <ul className="flex flex-wrap gap-2 text-[0.8125rem]" aria-label="Release and backends">
            <li className="rounded-full border border-violet/50 px-3 py-1 text-text">
              Release <span className="font-mono">{data.release}</span>
            </li>
            <li className="rounded-full border border-cyan/45 px-3 py-1 text-text">MLX</li>
            <li className="rounded-full border border-blue/50 px-3 py-1 text-text">llama.cpp on Metal</li>
          </ul>
          <h1 id="hero-title" className="mt-8">
            <span className="block text-xl font-medium tracking-[-0.01em] text-muted">
              InferenceLab AI<span className="sr-only"> — </span>
            </span>
            <span className="mt-3 block text-[2.6rem] leading-[1.03] font-semibold tracking-[-0.035em] sm:text-[3.4rem] lg:text-[2.9rem] xl:text-[3.15rem]">
              <span className="block">Measure Intelligence.</span>{" "}
              <span className="block">Engineer Inference.</span>
            </span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-muted">
            A local serving platform for open-weight LLMs that compares MLX with Metal-accelerated llama.cpp on
            Apple Silicon. It measures latency, throughput, quantization, memory and reliability, and grades its own
            evidence before reporting a number.
          </p>
          <div className="mt-9 flex flex-wrap gap-2.5">
            {ctas.map((c) => (
              <a
                key={c.href}
                href={c.href}
                className={
                  c.primary
                    ? "rounded-md bg-text px-4 py-3 text-[0.9375rem] font-medium text-bg transition-colors hover:bg-cyan"
                    : "rounded-md border border-line-strong px-4 py-3 text-[0.9375rem] font-medium text-text transition-colors hover:border-text"
                }
              >
                {c.label}
              </a>
            ))}
          </div>
        </div>

        <figure className="lg:col-span-6">
          <ComputeDie lanes={lanes} />
          <figcaption className="mt-6">
            <p className="max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted">
              Each lane is one measured configuration. Packets move at a speed proportional to its measured decode rate
              (p50, 256-token generation), so the fastest lane runs about {Math.round(lanes[0].tps / lanes.at(-1)!.tps)}×
              faster than the slowest. Dashed lanes belong to configurations that stopped early.
            </p>
            <table className="mt-5 w-full text-left text-[0.875rem]">
              <caption className="sr-only">Measured decode rate per configuration</caption>
              <thead className="text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 font-normal">Configuration</th>
                  <th scope="col" className="py-2 text-right font-normal">Decode, tok/s</th>
                  <th scope="col" className="hidden py-2 pl-4 text-right font-normal sm:table-cell">Config status</th>
                </tr>
              </thead>
              <tbody>
                {lanes.map((l) => (
                  <tr key={l.id} className="border-b border-line/60">
                    <th scope="row" className="py-2 font-normal">
                      <span
                        aria-hidden="true"
                        className={`mr-2.5 inline-block size-2 rounded-[2px] align-middle ${l.backend === "mlx" ? "bg-cyan" : "bg-blue"}`}
                      />
                      {l.label}
                    </th>
                    <td className="py-2 text-right font-mono">{fmtTps(l.tps)}</td>
                    <td className={`hidden py-2 pl-4 text-right sm:table-cell ${l.complete ? "text-muted" : "text-amber"}`}>
                      {l.complete ? "complete" : "incomplete"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Provenance configuration="Latency scenario, generate@256, server decode rate, p50 of 5 repetitions" />
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
