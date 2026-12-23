"use client";

import { useState } from "react";
import { COLOUR_PRESETS, SIZE_PRESETS, encodeChoice } from "@/lib/admin/option-presets";

// Tap-to-pick sizes and colours for the product editor. Each picked choice is a
// checkbox named `${prefix}.pick` (read on the server by readChoices).

const chip =
  "flex cursor-pointer select-none items-center gap-2 rounded-full border border-rule bg-white px-3.5 py-2 text-sm transition-colors hover:border-ink has-checked:border-ink has-checked:bg-ink has-checked:text-on-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink";

const Swatch = ({ hex }: { hex: string }) => (
  <span aria-hidden className="size-4 shrink-0 rounded-full border border-black/15" style={{ background: hex }} />
);

export function SizeChoices({ prefix = "size", exclude = [] }: { prefix?: string; exclude?: string[] }) {
  const taken = new Set(exclude.map((v) => v.toLowerCase()));
  const presets = SIZE_PRESETS.filter((s) => !taken.has(s.toLowerCase()));
  return (
    <div className="space-y-3">
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {presets.map((s) => (
            <label key={s} className={chip}>
              <input type="checkbox" name={`${prefix}.pick`} value={s} className="sr-only" />
              {s}
            </label>
          ))}
        </div>
      )}
      <label className="block max-w-md">
        <span className="label mb-2 block text-ink-soft">Other sizes</span>
        <input name={`${prefix}.extra`} placeholder="e.g. 8, 10, 12 or 38, 40, 42" className="input text-sm" />
        <span className="mt-1.5 block text-xs text-muted">Separate them with commas.</span>
      </label>
    </div>
  );
}

export function ColourChoices({ prefix = "colour", exclude = [] }: { prefix?: string; exclude?: string[] }) {
  const taken = new Set(exclude.map((v) => v.toLowerCase()));
  const presets = COLOUR_PRESETS.filter((c) => !taken.has(c.name.toLowerCase()));
  const [custom, setCustom] = useState<{ name: string; hex: string }[]>([]);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#c8a27a");

  const addCustom = () => {
    const n = name.trim().slice(0, 40);
    if (!n || taken.has(n.toLowerCase()) || custom.some((c) => c.name.toLowerCase() === n.toLowerCase())) return;
    setCustom((list) => [...list, { name: n, hex }]);
    setName("");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {presets.map((c) => (
          <label key={c.name} className={chip}>
            <input type="checkbox" name={`${prefix}.pick`} value={encodeChoice(c.name, c.hex)} className="sr-only" />
            <Swatch hex={c.hex} />
            {c.name}
          </label>
        ))}
        {custom.map((c) => (
          <label key={c.name} className={chip}>
            <input type="checkbox" name={`${prefix}.pick`} value={encodeChoice(c.name, c.hex)} defaultChecked className="sr-only" />
            <Swatch hex={c.hex} />
            {c.name}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Another colour</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="e.g. Wine, Olive, Zebra print"
            className="input w-56 text-sm"
          />
        </label>
        <label className="block">
          <span className="label mb-2 block text-ink-soft">Its colour</span>
          <input type="color" value={hex} onChange={(e) => setHex(e.target.value)} aria-label="Swatch colour" className="h-[2.875rem] w-16 cursor-pointer rounded-none border border-rule bg-white p-1" />
        </label>
        <button type="button" onClick={addCustom} className="btn-secondary px-4 py-2.5" disabled={!name.trim()}>
          Add this colour
        </button>
      </div>
    </div>
  );
}
