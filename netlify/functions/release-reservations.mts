// Scheduled job: calls the app's own cron route with the shared secret, so the
// work stays in the Next.js code (src/app/api/cron/release-reservations). Netlify runs
// scheduled functions on the published production deploy only.
// Stock in an unpaid checkout is held for 30 minutes; this frees it within 15
// more, so a one-off piece in a drop goes back on sale quickly.
export default async () => {
  const res = await fetch(`${process.env.URL}/api/cron/release-reservations`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  if (!res.ok) throw new Error(`release-reservations answered ${res.status}`);
  console.log(await res.text());
};

export const config = { schedule: "*/15 * * * *" };
