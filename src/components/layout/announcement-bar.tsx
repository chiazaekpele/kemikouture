import { getSiteCopy } from "@/lib/content/site-copy";

/** One line above the header, printed on her pink. */
export async function AnnouncementBar() {
  const { bannerEnabled, bannerText } = await getSiteCopy();
  if (!bannerEnabled || !bannerText) return null;
  return (
    <div className="bg-pink px-4 py-2 text-ink" role="region" aria-label="Announcement">
      <p className="truncate text-center text-[0.8125rem] font-bold">{bannerText}</p>
    </div>
  );
}
