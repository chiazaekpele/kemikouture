import { ViewTransition } from "react";

/*
 * View transitions (React <ViewTransition>, animated by the browser). Motion is
 * kept to the moments that carry meaning: a product photo travelling from the
 * grid into its page, content arriving once it has loaded, and pieces being
 * added to or removed from a list. The CSS lives in globals.css; browsers
 * without view transitions simply skip it.
 */

/** Loaded content rising gently into place where its skeleton was. */
export function Reveal({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="reveal" default="none">
      {children}
    </ViewTransition>
  );
}

/** A loading skeleton that fades away quickly as its content arrives. */
export function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition exit="placeholder-out" default="none">
      {children}
    </ViewTransition>
  );
}

/** The same product photo on the grid and on its page, so one morphs into the other. */
export function ProductPhoto({ slug, children }: { slug: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={`product-${slug}`} share="morph" default="none">
      {children}
    </ViewTransition>
  );
}

/** One item in a list that grows and shrinks: it fades in, fades out, and the rest close the gap. */
export function ListItem({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="item-in" exit="item-out" update="auto" default="none">
      {children}
    </ViewTransition>
  );
}
