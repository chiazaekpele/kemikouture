import Link from "next/link";
import { Logo } from "@/components/layout/logo";

// Focused checkout chrome: no shop navigation to distract from paying.
export default function CheckoutLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="border-b-2 border-ink">
        <div className="container-page flex h-16 items-center justify-between">
          <Logo />
          <Link href="/cart" className="label hover:text-ink">Back to bag</Link>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
    </>
  );
}
