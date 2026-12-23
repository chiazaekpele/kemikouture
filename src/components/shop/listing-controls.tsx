"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type Facets = { sizes: string[]; colours: string[]; priceRange: [number, number] | null };

function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(mutate: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }
  return { params, update, pending };
}

function toggleInList(p: URLSearchParams, key: string, value: string) {
  const values = new Set((p.get(key) ?? "").split(",").filter(Boolean));
  if (values.has(value)) values.delete(value);
  else values.add(value);
  if (values.size) p.set(key, [...values].join(","));
  else p.delete(key);
}

export function SearchBox() {
  const { params, update } = useUpdateParams();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        update((p) => (q ? p.set("q", q) : p.delete("q")));
      }}
      className="flex w-full max-w-md"
    >
      <label htmlFor="shop-search" className="sr-only">
        Search products
      </label>
      <input
        id="shop-search"
        name="q"
        type="search"
        defaultValue={params.get("q") ?? ""}
        placeholder="Search dresses, tees, sweatpants…"
        className="input rounded-l-full rounded-r-none pl-6"
      />
      <button type="submit" className="btn-primary rounded-l-none px-6">
        Search
      </button>
    </form>
  );
}

export function SortSelect() {
  const { params, update } = useUpdateParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="label text-ink-soft">Sort</span>
      <select
        value={params.get("sort") ?? "newest"}
        onChange={(e) =>
          update((p) => (e.target.value === "newest" ? p.delete("sort") : p.set("sort", e.target.value)))
        }
        className="rounded-full border border-rule bg-white px-4 py-2"
      >
        <option value="newest">Newest</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
      </select>
    </label>
  );
}

export function Filters({ facets }: { facets: Facets }) {
  const { params, update, pending } = useUpdateParams();
  const selected = (key: string) => new Set((params.get(key) ?? "").split(",").filter(Boolean));
  const sizes = selected("size");
  const colours = selected("colour");
  const active = ["size", "colour", "min", "max", "stock"].some((k) => params.has(k));

  return (
    <div aria-busy={pending} className={`space-y-8 ${pending ? "opacity-60" : ""}`}>
      {facets.sizes.length > 0 && (
        <fieldset>
          <legend className="label mb-3 text-ink-soft">Size</legend>
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sizes.has(s)}
                onClick={() => update((p) => toggleInList(p, "size", s))}
                className={`min-w-11 rounded-full border px-4 py-2 text-sm ${sizes.has(s) ? "border-ink bg-ink text-paper" : "border-rule bg-white hover:border-ink"}`}
              >
                {s}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {facets.colours.length > 0 && (
        <fieldset>
          <legend className="label mb-3 text-ink-soft">Colour</legend>
          <ul className="space-y-2">
            {facets.colours.map((c) => (
              <li key={c}>
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={colours.has(c)}
                    onChange={() => update((p) => toggleInList(p, "colour", c))}
                    className="size-4 accent-ink"
                  />
                  {c}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {facets.priceRange && facets.priceRange[0] !== facets.priceRange[1] && (
        <fieldset>
          <legend className="label mb-3 text-ink-soft">Price (₦)</legend>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              update((p) => {
                for (const k of ["min", "max"]) {
                  const v = String(fd.get(k) ?? "").trim();
                  if (v) p.set(k, v);
                  else p.delete(k);
                }
              });
            }}
          >
            <input name="min" inputMode="numeric" placeholder={String(facets.priceRange[0] / 100)} defaultValue={params.get("min") ?? ""} aria-label="Minimum price" className="input min-w-0 px-2 py-2 text-sm" />
            <span aria-hidden>–</span>
            <input name="max" inputMode="numeric" placeholder={String(facets.priceRange[1] / 100)} defaultValue={params.get("max") ?? ""} aria-label="Maximum price" className="input min-w-0 px-2 py-2 text-sm" />
            <button type="submit" className="btn-secondary px-4 py-2">
              Go
            </button>
          </form>
        </fieldset>
      )}

      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={params.get("stock") === "1"}
          onChange={(e) => update((p) => (e.target.checked ? p.set("stock", "1") : p.delete("stock")))}
          className="size-4 accent-ink"
        />
        In stock only
      </label>

      {active && (
        <button
          type="button"
          onClick={() => update((p) => ["size", "colour", "min", "max", "stock"].forEach((k) => p.delete(k)))}
          className="label border-b border-ink pb-0.5"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
