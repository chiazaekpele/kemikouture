import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { AccountNav, AccountNavFallback } from "@/components/account/account-nav";

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return (
    <section className="container-page py-12 f-sm:py-16">
      <PageHeader title="Your account" />
      <div className="mt-8">
        <Suspense fallback={<AccountNavFallback />}>
          <AccountNav />
        </Suspense>
      </div>
      <div className="mt-10">{children}</div>
    </section>
  );
}
