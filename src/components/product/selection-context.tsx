"use client";

import { createContext, useContext, useState } from "react";

// Shares the chosen option values between the gallery and the variant picker.
type Selection = Record<string, string>; // optionId → optionValueId

const SelectionContext = createContext<{
  selection: Selection;
  setSelection: (s: Selection) => void;
} | null>(null);

export function SelectionProvider({ initial, children }: { initial: Selection; children: React.ReactNode }) {
  const [selection, setSelection] = useState(initial);
  return <SelectionContext value={{ selection, setSelection }}>{children}</SelectionContext>;
}

export function useSelection() {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error("useSelection must be used inside SelectionProvider");
  return ctx;
}
