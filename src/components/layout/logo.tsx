import Image from "next/image";
import Link from "next/link";
import { site } from "@/lib/site";

/** The KK badge from her logo, linking home. */
export function Logo({ className = "size-11 lg:size-12" }: { className?: string }) {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center" aria-label={`${site.name} home`}>
      <Image src="/brand/badge.png" alt="" width={400} height={400} priority unoptimized className={className} />
    </Link>
  );
}

/** The name set as a magazine masthead. Scales with its container's width. */
export function Masthead({ as: Tag = "p", className = "" }: { as?: "h1" | "p"; className?: string }) {
  return (
    <Tag
      className={`font-display font-black uppercase leading-[0.8] tracking-[-0.035em] [font-size:12.4cqi] ${className}`}
    >
      {site.name}
    </Tag>
  );
}
