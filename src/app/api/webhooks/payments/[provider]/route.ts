import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getProviderByName } from "@/lib/payments";
import { applyRefundEvent } from "@/lib/orders/refunds";
import { applyVerifiedPayment } from "@/lib/orders/service";

// Payment webhooks (TRD §7.3, §8). The webhook only tells us which reference
// changed; the result is always re-verified server-to-server before use.
export async function POST(request: Request, ctx: RouteContext<"/api/webhooks/payments/[provider]">) {
  const { provider: name } = await ctx.params;
  const provider = getProviderByName(name);
  if (!provider) return new Response("Unknown provider", { status: 404 });

  const rawBody = await request.text();
  if (!provider.verifyWebhook(rawBody, request.headers)) {
    return new Response("Invalid signature", { status: 401 });
  }

  const event = provider.parseWebhook(rawBody);
  let stored;
  try {
    stored = await db.webhookEvent.create({
      data: { provider: provider.name, eventId: event.eventId, type: event.type, payload: event.raw as object },
    });
  } catch (err) {
    // Duplicate delivery: already recorded, acknowledge without reprocessing.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return Response.json({ received: true, duplicate: true });
    }
    throw err;
  }

  try {
    if ((event.type === "refund.processed" || event.type === "refund.failed") && event.reference) {
      await applyRefundEvent(event.reference, event.type === "refund.processed" ? "succeeded" : "failed");
    } else if (event.type !== "other" && event.reference) {
      const verified = await provider.verify(event.reference);
      await applyVerifiedPayment(verified);
    }
    await db.webhookEvent.update({ where: { id: stored.id }, data: { processedAt: new Date() } });
    return Response.json({ received: true });
  } catch (err) {
    console.error("webhook processing failed", err);
    // Allow the provider to retry: remove the record so the retry isn't treated as a duplicate.
    await db.webhookEvent.delete({ where: { id: stored.id } });
    return new Response("Processing failed", { status: 500 });
  }
}
