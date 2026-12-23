import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { ContactForm } from "@/components/content/contact-form";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Kemikouture about an order or sizing.",
};

export default async function ContactPage() {
  const s = await getSiteSettings();
  const channels = [
    s.whatsapp && { label: "WhatsApp", value: "Chat with us", href: `https://wa.me/${s.whatsapp}` },
    s.contactEmail && { label: "Email", value: s.contactEmail, href: `mailto:${s.contactEmail}` },
    s.phone && { label: "Phone", value: s.phone, href: `tel:${s.phone.replace(/\s/g, "")}` },
  ].filter(Boolean) as { label: string; value: string; href: string }[];
  const socials = [
    s.instagram && { label: "Instagram", href: s.instagram },
    s.tiktok && { label: "TikTok", href: s.tiktok },
    s.facebook && { label: "Facebook", href: s.facebook },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <section className="container-page py-12 sm:py-16">
      <PageHeader title="Contact" />
      <div className="mt-12 grid gap-14 lg:grid-cols-[1fr_1.4fr]">
        <div>
          {channels.length > 0 && (
            <ul className="space-y-5">
              {channels.map((c) => (
                <li key={c.label}>
                  <p className="label text-ink-soft">{c.label}</p>
                  <a href={c.href} className="mt-1 inline-block text-lg underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink" {...(c.href.startsWith("https") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                    {c.value}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {socials.length > 0 && (
            <div className="mt-10">
              <p className="label text-ink-soft">Follow us</p>
              <ul className="mt-3 flex gap-6">
                {socials.map((x) => (
                  <li key={x.label}><a href={x.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{x.label}</a></li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
