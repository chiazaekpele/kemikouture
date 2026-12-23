import Link from "next/link";
import { getNavCategories } from "@/lib/catalogue/queries";

export async function CategoryNav({ current }: { current?: string }) {
  const categories = await getNavCategories();
  if (categories.length === 0) return null;
  const item = (active: boolean) =>
    `label inline-block whitespace-nowrap rounded-full border px-5 py-2.5 transition-colors ${active ? "border-ink bg-ink text-paper" : "border-rule text-body hover:border-ink hover:text-ink"}`;
  return (
    <nav aria-label="Categories" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-2 pb-1">
        <li>
          <Link href="/shop" className={item(!current)} aria-current={!current ? "page" : undefined}>
            All
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.id}>
            <Link href={`/shop/${c.slug}`} className={item(current === c.slug)} aria-current={current === c.slug ? "page" : undefined}>
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
