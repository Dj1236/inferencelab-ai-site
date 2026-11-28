import type { ReactNode } from "react";

/** Shared section frame: one heading level, one intro measure, one vertical rhythm. */
export function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-line">
      <div className="reveal mx-auto max-w-[1200px] px-4 py-20 sm:px-6 md:py-28">
        <h2
          id={`${id}-title`}
          className="max-w-3xl text-[1.95rem] leading-tight font-semibold tracking-[-0.02em] md:text-[2.45rem]"
        >
          {title}
        </h2>
        {intro && <p className="mt-4 max-w-[62ch] text-lg leading-relaxed text-muted">{intro}</p>}
        {children && <div className="mt-12 md:mt-16">{children}</div>}
      </div>
    </section>
  );
}

/** Frame for a section whose interactive content is built in a later milestone. Shows no results. */
export function Pending({
  id,
  title,
  intro,
  milestone,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  milestone: string;
  children?: ReactNode;
}) {
  return (
    <Section id={id} title={title} intro={intro}>
      <p className="rounded-md border border-dashed border-line-strong px-5 py-6 text-sm text-muted">
        Built in milestone {milestone}. No results are shown here yet.
      </p>
      {children}
    </Section>
  );
}
