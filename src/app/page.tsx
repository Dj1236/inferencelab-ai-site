import { Cta } from "@/components/Cta";
import { Hero } from "@/components/hero/Hero";
import { Journey } from "@/components/Journey";
import { Metrics } from "@/components/Metrics";
import { Overview } from "@/components/Overview";
import { Pending } from "@/components/Section";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <Hero />
        <Overview />
        <Pending
          id="architecture"
          title="How a request moves through the system"
          intro="From the client through authentication, validation and a bounded queue to MLX or a supervised llama.cpp process, and back as a stream."
          milestone="S4"
        />
        <Pending
          id="benchmarks"
          title="Benchmark laboratory"
          intro="Latency, decode and prefill, cold starts, concurrency and quality from the single reportable run, with run validity and configuration completeness shown alongside."
          milestone="S5"
        >
          <div id="methodology" className="mt-10 scroll-mt-20">
            <h3 className="text-xl font-semibold">Methodology</h3>
            <p className="mt-2 max-w-[62ch] text-muted">
              How runs are executed, validated and selected for reporting. Built in milestone S5.
            </p>
          </div>
        </Pending>
        <Pending
          id="quantization"
          title="Quantization explorer"
          intro="The four measured formats: MLX 4-bit and 8-bit, GGUF Q4_K_M and Q8_0."
          milestone="S5"
        />
        <Pending
          id="reliability"
          title="Reliability engineering and measured limits"
          intro="Process supervision, bounded execution, cancellation, crash detection and evidence validity, with the measured limitations stated plainly."
          milestone="S6"
        />
        <Metrics />
        <Journey />
        <Cta />
      </main>
      <SiteFooter />
    </>
  );
}
