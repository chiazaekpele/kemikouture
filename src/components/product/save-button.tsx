"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ensureSaved, toggleSaved } from "@/lib/account/actions";

export function SaveButton({ productId, initialSaved, signedIn }: { productId: string; initialSaved: boolean; signedIn: boolean }) {
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const completed = useRef(false);

  // Finish a save started while signed out (?save=1 after sign-in).
  useEffect(() => {
    if (!signedIn || params.get("save") !== "1" || completed.current) return;
    completed.current = true;
    startTransition(async () => {
      const r = await ensureSaved(productId);
      setSaved(r.saved);
      router.replace(pathname, { scroll: false });
    });
  }, [signedIn, params, productId, pathname, router]);

  return (
    <button
      type="button"
      aria-pressed={saved}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const r = await toggleSaved(productId);
          if ("signIn" in r) {
            router.push(`/auth/sign-in?redirectTo=${encodeURIComponent(`${pathname}?save=1`)}`);
            return;
          }
          setSaved(r.saved);
        })
      }
      className="btn-secondary w-full"
    >
      <span aria-hidden>{saved ? "♥" : "♡"}</span>
      {saved ? "In your wishlist" : "Add to wishlist"}
    </button>
  );
}
