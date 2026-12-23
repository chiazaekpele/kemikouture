import { Suspense } from "react";
import { CategoryForm, CategoryRow } from "@/components/admin/catalogue-forms";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";

export const metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader title="Categories" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Categories /></Suspense>
    </>
  );
}

async function Categories() {
  await requireOwner();
  const categories = await db.category.findMany({
    where: { archivedAt: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-rule overflow-hidden rounded-none border border-rule bg-white">
        {categories.map((c) => (
          <CategoryRow key={c.id} category={c} productCount={c._count.products} />
        ))}
        {categories.length === 0 && <li className="p-4 text-sm text-muted">No categories yet.</li>}
      </ul>
      <Card title="Add a category"><CategoryForm /></Card>
    </div>
  );
}
