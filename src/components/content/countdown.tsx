"use client";

import { useEffect, useState } from "react";

function left(target: number) {
  const ms = target - Date.now();
  if (ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m ${s}s` : `${m}m ${s}s`;
}

/** Time left until a drop goes live, ticking every second. Empty on the server, so it never mismatches. */
export function Countdown({ to }: { to: string }) {
  const target = new Date(to).getTime();
  const [text, setText] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const tick = () => setText(left(target));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);
  if (text === undefined) return null;
  return <span className="figures">{text ? `in ${text}` : "any minute now"}</span>;
}
