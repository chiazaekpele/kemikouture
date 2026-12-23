// Scheduled job: calls the app's own cron route with the shared secret, so the
// work stays in the Next.js code (src/app/api/cron/email-outbox). Netlify runs
// scheduled functions on the published production deploy only.
// Emails go out when the order changes; this hourly pass retries any that failed.
export default async () => {
  const res = await fetch(`${process.env.URL}/api/cron/email-outbox`, {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  if (!res.ok) throw new Error(`email-outbox answered ${res.status}`);
  console.log(await res.text());
};

export const config = { schedule: "7 * * * *" };
