"use client";
// The compute die: one lane per measured configuration. Packets cross each lane at a speed
// proportional to that configuration's measured decode rate, so relative speeds are real.
// Decorative for assistive tech: the same values are in the adjacent table.
import { useEffect, useRef } from "react";
import type { Lane } from "@/lib/derive";

const TRACK_X0 = 132;
const TRACK_X1 = 588;
const GAP = 36; // viewBox px between packets
const PX_PER_TOKEN = 1.1; // packet speed in viewBox px/s = measured tok/s × this
const LANE_TOP = 112;
const LANE_SPAN = 256;

const color = (backend: string) => (backend === "mlx" ? "var(--color-cyan)" : "var(--color-blue)");

export function ComputeDie({ lanes }: { lanes: Lane[] }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.setAttribute("data-live", "");
    // Pause when off-screen; browsers already throttle hidden tabs.
    const io = new IntersectionObserver(([e]) => el.toggleAttribute("data-paused", !e.isIntersecting));
    io.observe(el);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.transform = reduce.matches ? "" : `translateY(${Math.min(window.scrollY * 0.06, 24)}px)`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  const step = lanes.length > 1 ? LANE_SPAN / (lanes.length - 1) : 0;
  const pins = Array.from({ length: 26 }, (_, i) => 60 + i * 24);
  const sidePins = Array.from({ length: 16 }, (_, i) => 60 + i * 24);

  return (
    <svg
      ref={ref}
      viewBox="0 0 720 480"
      className="h-auto w-full will-change-transform"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id="die-tiles" width="16" height="16" patternUnits="userSpaceOnUse">
          <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" fill="none" stroke="var(--color-line)" strokeWidth="0.75" />
        </pattern>
        {lanes.map((l, i) => (
          <clipPath key={l.id} id={`lane-clip-${i}`}>
            <rect x={TRACK_X0} y={LANE_TOP + i * step - 6} width={TRACK_X1 - TRACK_X0} height="12" rx="6" />
          </clipPath>
        ))}
      </defs>

      {/* package substrate and pins */}
      <g stroke="var(--color-line-strong)" strokeWidth="2" strokeLinecap="round">
        {pins.map((x) => (
          <g key={x}>
            <line x1={x} y1="10" x2={x} y2="22" />
            <line x1={x} y1="458" x2={x} y2="470" />
          </g>
        ))}
        {sidePins.map((y) => (
          <g key={y}>
            <line x1="10" y1={y} x2="22" y2={y} />
            <line x1="698" y1={y} x2="710" y2={y} />
          </g>
        ))}
      </g>
      <rect x="24" y="24" width="672" height="432" rx="18" fill="var(--color-surface)" stroke="var(--color-line)" />

      {/* die */}
      <rect x="72" y="64" width="576" height="352" rx="8" fill="url(#die-tiles)" opacity="0.55" />
      <rect
        className="die-draw"
        pathLength="1"
        x="72"
        y="64"
        width="576"
        height="352"
        rx="8"
        fill="none"
        stroke="var(--color-line-strong)"
        strokeWidth="1.5"
      />
      <circle cx="92" cy="84" r="4" fill="var(--color-violet)" />

      {lanes.map((l, i) => {
        const y = LANE_TOP + i * step;
        const c = color(l.backend);
        const dur = GAP / (l.tps * PX_PER_TOKEN);
        const count = Math.ceil((TRACK_X1 - TRACK_X0) / GAP) + 2;
        const packets = Array.from({ length: count }, (_, k) => TRACK_X0 - GAP + k * GAP);
        return (
          <g key={l.id} className="lane" style={{ ["--i" as string]: i }}>
            <rect x="100" y={y - 8} width="16" height="16" rx="3" fill="none" stroke={c} strokeWidth="1.5" />
            <rect
              x={TRACK_X0}
              y={y - 6}
              width={TRACK_X1 - TRACK_X0}
              height="12"
              rx="6"
              fill="var(--color-bg)"
              stroke={l.complete ? "var(--color-line)" : "var(--color-amber)"}
              strokeOpacity={l.complete ? 1 : 0.7}
              strokeDasharray={l.complete ? undefined : "4 4"}
            />
            <g clipPath={`url(#lane-clip-${i})`}>
              <g
                className="lane-packets"
                style={{ ["--gap" as string]: `${GAP}px`, ["--dur" as string]: `${dur.toFixed(3)}s` }}
              >
                {packets.map((x) => (
                  <rect key={x} x={x} y={y - 2.5} width="7" height="5" rx="1.5" fill={c} />
                ))}
              </g>
            </g>
            <rect
              x="604"
              y={y - 8}
              width="16"
              height="16"
              rx="3"
              fill={c}
              fillOpacity="0.18"
              stroke={c}
              strokeWidth="1.5"
            />
          </g>
        );
      })}
    </svg>
  );
}
