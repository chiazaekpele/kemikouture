// Only allow same-site relative paths after sign-in (no "//host" or absolute URLs).
export function safeRedirect(value: string | null | undefined, fallback = "/account") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
