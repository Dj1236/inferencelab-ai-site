import { Architecture } from "@/components/architecture/Architecture";
import { Benchmarks } from "@/components/benchmarks/Benchmarks";
import { Cta } from "@/components/Cta";
import { Hero } from "@/components/hero/Hero";
import { Journey } from "@/components/Journey";
import { Metrics } from "@/components/Metrics";
import { Overview } from "@/components/Overview";
import { Quantization } from "@/components/Quantization";
import { Reliability } from "@/components/Reliability";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <Hero />
        <Overview />
        <Architecture />
        <Benchmarks />
        <Quantization />
        <Reliability />
        <Metrics />
        <Journey />
        <Cta />
      </main>
      <SiteFooter />
    </>
  );
}
