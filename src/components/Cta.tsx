const links = [
  { href: "#architecture", label: "Explore the architecture" },
  { href: "#methodology", label: "Read the methodology" },
  { href: "#benchmarks", label: "See the verified findings" },
];

export function Cta() {
  return (
    <section aria-labelledby="cta-title" className="border-t border-line">
      <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-6 md:py-32">
        <h2 id="cta-title" className="max-w-[18ch] text-[2.3rem] leading-[1.05] font-semibold tracking-[-0.03em] md:text-[3.4rem]">
          Explore the infrastructure behind the inference.
        </h2>
        <p className="mt-6 max-w-[56ch] text-lg leading-relaxed text-muted">
          Follow a request through the system, then check each number against how it was measured and what it does not
          claim.
        </p>
        <ul className="mt-10 flex flex-wrap gap-3">
          {links.map((l, i) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={
                  i === 0
                    ? "inline-block rounded-md bg-text px-5 py-3 font-medium text-bg transition-colors hover:bg-cyan"
                    : "inline-block rounded-md border border-line-strong px-5 py-3 font-medium transition-colors hover:border-text"
                }
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
