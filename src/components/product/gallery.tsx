"use client";

import { useCallback, useRef, useState } from "react";
import type { ProductDetail } from "@/lib/catalogue/product";
import { ProductPhoto } from "@/components/motion";
import { ProductImage } from "./product-image";
import { useSelection } from "./selection-context";

type Img = ProductDetail["images"][number];

export function Gallery({ images, name, slug }: { images: Img[]; name: string; slug: string }) {
  const { selection } = useSelection();
  const chosen = new Set(Object.values(selection));
  // Show images for the chosen colour/style, plus untagged ones; fall back to all.
  const tagged = images.filter((i) => i.optionValueId && chosen.has(i.optionValueId));
  const shown = tagged.length ? [...tagged, ...images.filter((i) => !i.optionValueId)] : images;
  const list = shown.length ? shown : [{ id: "none", publicId: "", alt: name, optionValueId: null }];
  // Keyed by the chosen colour, so picking one starts its photos from the first.
  return <Carousel key={tagged.map((i) => i.id).join() || "all"} list={list} name={name} slug={slug} />;
}

/**
 * One photo at a time: swipe on phones, side arrows and the keyboard
 * everywhere, a counter and thumbnails to jump straight to any photo.
 * Built on native scroll snapping, so swiping feels like the phone's own.
 */
function Carousel({ list, name, slug }: { list: Img[]; name: string; slug: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const many = list.length > 1;

  const go = useCallback(
    (i: number) => {
      const el = track.current;
      if (!el) return;
      const next = Math.max(0, Math.min(list.length - 1, i));
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left: next * el.clientWidth, behavior: still ? "auto" : "smooth" });
      setIndex(next);
    },
    [list.length],
  );

  const onScroll = () => {
    const el = track.current;
    if (el && el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  const arrow =
    "absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-paper/90 text-ink shadow-[0_4px_14px_rgb(10_10_10/0.18)] backdrop-blur-sm transition-opacity hover:bg-paper disabled:pointer-events-none disabled:opacity-0";

  return (
    <div aria-roledescription="carousel" aria-label={`${name} photos`}>
      <div className="relative -mx-4 sm:mx-0">
        <ul
          ref={track}
          onScroll={onScroll}
          tabIndex={many ? 0 : undefined}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") {
              e.preventDefault();
              go(index + 1);
            }
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              go(index - 1);
            }
          }}
          aria-label={`${name} images`}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-offset-4 sm:rounded-none [&::-webkit-scrollbar]:hidden"
        >
          {list.map((img, i) => (
            <li key={img.id} aria-roledescription="slide" aria-label={`${i + 1} of ${list.length}`} className="w-full shrink-0 snap-center snap-always">
              {i === 0 ? (
                // The first photo is the one the product card showed; it morphs in from the grid.
                <ProductPhoto slug={slug}>
                  <ProductImage publicId={img.publicId} alt={img.alt || name} sizes="(min-width: 1024px) 55vw, 100vw" priority />
                </ProductPhoto>
              ) : (
                <ProductImage publicId={img.publicId} alt={img.alt || name} sizes="(min-width: 1024px) 55vw, 100vw" />
              )}
            </li>
          ))}
        </ul>

        {many && (
          <>
            <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous photo" className={`${arrow} left-3`}>
              <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12.5 4.5 7 10l5.5 5.5" />
              </svg>
            </button>
            <button type="button" onClick={() => go(index + 1)} disabled={index === list.length - 1} aria-label="Next photo" className={`${arrow} right-3`}>
              <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7.5 4.5 13 10l-5.5 5.5" />
              </svg>
            </button>
            <p aria-live="polite" className="absolute bottom-3 right-3 rounded-full bg-body/60 px-2.5 py-1 text-xs figures text-paper backdrop-blur-sm">
              {index + 1} / {list.length}
            </p>
          </>
        )}
      </div>

      {many && (
        <ul aria-label="Choose a photo" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {list.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className={`block w-16 overflow-hidden rounded-lg border-2 transition-[border-color,opacity] sm:w-20 ${i === index ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                <ProductImage publicId={img.publicId} alt="" sizes="80px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
