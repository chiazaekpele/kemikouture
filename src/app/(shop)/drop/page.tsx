import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getDropIssue } from "@/lib/catalogue/queries";

export const metadata = { title: "This drop" };

// A short link for social posts: always the latest released drop.
export default function ThisDropPage() {
  return (
    <Suspense fallback={<div className="container-page h-64" />}>
      <ToLatest />
    </Suspense>
  );
}

async function ToLatest() {
  const { drop } = await getDropIssue();
  redirect(drop ? `/drops/${drop.number}` : "/shop");
  return null;
}
