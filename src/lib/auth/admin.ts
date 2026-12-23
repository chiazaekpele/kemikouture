import "server-only";

// Deletes a Neon Auth user through the Neon management API (the same call as
// `neon neon-auth user delete`). Managed Auth's self-service delete-user
// endpoint is not enabled, so account deletion (PRD A-8) uses this instead.
// Requires a project-scoped NEON_API_KEY.

export async function deleteAuthUser(authUserId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const key = process.env.NEON_API_KEY;
  const project = process.env.NEON_PROJECT_ID;
  const branch = process.env.NEON_BRANCH_ID;
  if (!key || !project || !branch) return { ok: false, reason: "NEON_API_KEY, NEON_PROJECT_ID or NEON_BRANCH_ID not set" };

  const res = await fetch(
    `https://console.neon.tech/api/v2/projects/${project}/branches/${branch}/auth/users/${encodeURIComponent(authUserId)}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }, cache: "no-store" },
  );
  if (res.ok || res.status === 404) return { ok: true };
  return { ok: false, reason: `Neon API ${res.status}: ${(await res.text()).slice(0, 200)}` };
}
