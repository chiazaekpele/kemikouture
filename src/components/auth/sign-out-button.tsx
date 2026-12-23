"use client";

import { useTransition } from "react";
import { authClient } from "@/lib/auth/client";

export function SignOutButton({ redirectTo = "/", className = "btn-secondary" }: { redirectTo?: string; className?: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await authClient.signOut();
          // Full navigation drops any signed-in pages cached by the client router.
          window.location.assign(redirectTo);
        })
      }
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
