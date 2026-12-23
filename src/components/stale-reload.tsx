"use client";

import { useEffect } from "react";

// After a new version of the site goes live, a page opened before it can call
// code that no longer exists ("Failed to find Server Action", missing chunks).
// Reloading fixes it, so the error screen does that once by itself.
const STALE = /server action|older or newer deployment|chunkloaderror|loading chunk|failed to fetch dynamically imported module/i;
const KEY = "jj:stale-reload";

export function useReloadIfStale(error: Error) {
  useEffect(() => {
    if (!STALE.test(error.message ?? "")) return;
    try {
      const last = Number(sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < 30_000) return; // already tried; show the screen instead of looping
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // storage blocked: still reload once
    }
    window.location.reload();
  }, [error]);
}
