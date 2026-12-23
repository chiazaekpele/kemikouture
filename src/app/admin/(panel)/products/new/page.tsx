import Link from "next/link";
import { Suspense } from "react";
import { ProductDetailsForm } from "@/components/admin/product-editor";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { dropChoices } from "@/lib/admin/drops";

export const metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <>
      <Link href="/admin/products" className="text-sm text-muted hover:text-body">← Products</Link>
      <PageHeader title="Add a product" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <NewProduct />
      </Suspense>
    </>
  );
}

async function NewProduct() {
  await requireOwner();
  const [categories, drops] = await Promise.all([
    db.category.findMany({ where: { archivedAt: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    dropChoices(),
  ]);
  return (
    <Card>
      <p className="mb-6 text-sm text-muted">Start with the basics. Next you’ll add photos and how many you have, then put it on sale. Nothing shows in the shop until you do.</p>
      <ProductDetailsForm categories={categories} drops={drops} />
    </Card>
  );
}
