import Link from "next/link";
import { Logo, Masthead } from "@/components/layout/logo";

// Sign-in and sign-up stand apart from the shop: no site navigation or footer,
// just the masthead and a way back.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-svh f-lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between gap-12 overflow-hidden bg-pink p-10 text-ink [container-type:inline-size] f-lg:flex">
        <Link href="/" className="label hover:underline">← Back to shop</Link>
        <div>
          <Logo className="size-24" />
          <Masthead className="mt-8 [font-size:clamp(3rem,15cqi,9rem)]" />
          <p className="cover-line mt-4 text-2xl">Affordable clothings, worth more than the price.</p>
        </div>
      </aside>

      <div className="flex flex-col">
        <header className="flex items-center justify-between px-4 py-5 f-sm:px-8 f-lg:justify-end">
          <span className="f-lg:hidden"><Logo /></span>
          <Link href="/" className="label text-muted hover:text-ink f-lg:hidden">Back to shop</Link>
        </header>
        <main id="main" className="flex flex-1 items-center justify-center px-4 pb-16 pt-4 f-sm:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
