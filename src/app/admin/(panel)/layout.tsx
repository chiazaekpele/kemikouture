import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminMenu } from "@/components/admin/admin-nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireOwner } from "@/lib/auth/session";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: { default: "Admin", template: `%s · Admin · ${site.name}` }, robots: { index: false } };

// Owner-only (PRD O-8). The layout guard is a first check; every admin page and
// Server Action calls requireOwner() again next to the data (TRD §8.2).
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper">
      <header className="border-b border-rule bg-ink text-paper">
        <div className="flex h-14 items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-4">
            <Suspense fallback={<span className="size-10" />}>
              <AdminMenu />
            </Suspense>
            <Link href="/admin" className="whitespace-nowrap font-display text-lg sm:text-xl">{site.name}<span className="hidden text-rule sm:inline"> admin</span></Link>
          </div>
          <div className="flex items-center gap-4 whitespace-nowrap sm:gap-5">
            <Link href="/" className="text-sm text-rule hover:text-paper">View shop<span className="hidden sm:inline"> →</span></Link>
            <SignOutButton redirectTo="/admin/sign-in" className="text-sm text-rule hover:text-paper" />
          </div>
        </div>
      </header>
      <Suspense fallback={<div className="p-10 text-muted">Loading…</div>}>
        <Guard>
          <main id="main" className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 lg:px-10">{children}</main>
        </Guard>
      </Suspense>
    </div>
  );
}

async function Guard({ children }: { children: React.ReactNode }) {
  await requireOwner();
  return <>{children}</>;
}
