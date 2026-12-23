import "server-only";
import { db } from "@/lib/db";

/** Drops for the product editor's picker, newest first. */
export async function dropChoices() {
  const drops = await db.drop.findMany({ orderBy: { number: "desc" }, select: { id: true, number: true, title: true, releasedAt: true } });
  return drops.map((d) => ({ id: d.id, number: d.number, title: d.title, released: Boolean(d.releasedAt) }));
}
