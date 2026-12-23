import type { Metadata } from "next";
import Link from "next/link";
import { CoverImage } from "@/components/content/cover-image";
import { getSiteCopy, paragraphs } from "@/lib/content/site-copy";

export const metadata: Metadata = {
  title: "Our story",
  description: "Kemikouture makes fashion affordable: thrift and new women's clothing where the quality is worth more than the price.",
};

// Words and photo come from Admin → Site content.
export default async function OurStoryPage() {
  const copy = await getSiteCopy();
  const [lead, ...rest] = paragraphs(copy.storyBody);
  return (
    <section className="container-page pt-10 sm:pt-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-20">
        <div className="relative aspect-[4/5] overflow-hidden rounded-none bg-wash lg:sticky lg:top-28 lg:self-start">
          <CoverImage
            publicId={copy.storyImage}
            sizes="(min-width: 1024px) 45vw, 100vw"
            priority
            fallback="bg-pink"
          />
        </div>
        <div className="lg:py-10">
          <h1 className="title-hero border-b-2 border-ink pb-5">{copy.storyTitle || "Our story"}</h1>
          {lead && <p className="cover-line mt-8 text-[clamp(1.125rem,2.5vw,2.25rem)]">{lead}</p>}
          {rest.length > 0 && (
            <div className="mt-6 max-w-[65ch] space-y-5 text-lg leading-relaxed">
              {rest.map((p) => <p key={p}>{p}</p>)}
            </div>
          )}
          <Link href="/drop" className="btn-pink mt-10">Shop this drop</Link>
        </div>
      </div>
    </section>
  );
}
