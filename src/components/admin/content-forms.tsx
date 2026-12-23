"use client";

import { useActionState, useTransition } from "react";
import { markMessageHandled, savePage, updateSettings, updateSiteCopy, type ActionState } from "@/lib/admin/content-actions";
import type { SiteCopy } from "@/lib/content/site-copy";
import { changeAdminPassword } from "@/lib/auth/admin-actions";
import type { SiteSettings } from "@/lib/settings";
import { PhotoField } from "./photo-field";
import { Field } from "./ui";

function Result({ state }: { state: ActionState }) {
  if (state.error) return <p role="alert" className="text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="text-sm text-success">Saved.</p>;
  return null;
}

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const [state, action, pending] = useActionState(updateSettings, {});
  return (
    <form action={action} className="space-y-8">
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="label mb-3 text-ink-soft sm:col-span-3">Contact details (shown on the Contact page)</legend>
        <Field label="Email" name="contactEmail" type="email" defaultValue={settings.contactEmail} />
        <Field label="Phone" name="phone" type="tel" defaultValue={settings.phone} />
        <Field label="WhatsApp number" name="whatsapp" defaultValue={settings.whatsapp} hint="Digits with country code, e.g. 2348012345678. Customers send their payment receipts here." />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="label mb-3 text-ink-soft sm:col-span-3">Bank account for payments (shown at checkout; customers can’t check out until all three are filled in)</legend>
        <Field label="Bank" name="bankName" defaultValue={settings.bankName} placeholder="e.g. Moniepoint" />
        <Field label="Account number" name="accountNumber" inputMode="numeric" defaultValue={settings.accountNumber} hint="10 digits" />
        <Field label="Account name" name="accountName" defaultValue={settings.accountName} />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="label mb-3 text-ink-soft sm:col-span-3">Social links (footer and Contact page)</legend>
        <Field label="Instagram" name="instagram" type="url" defaultValue={settings.instagram} placeholder="https://instagram.com/…" />
        <Field label="TikTok" name="tiktok" type="url" defaultValue={settings.tiktok} placeholder="https://tiktok.com/@…" />
        <Field label="Facebook" name="facebook" type="url" defaultValue={settings.facebook} placeholder="https://facebook.com/…" />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="label mb-3 text-ink-soft sm:col-span-2">Notifications</legend>
        <Field label="Send owner alerts to" name="ownerAlertEmail" type="email" defaultValue={settings.ownerAlertEmail} hint="New orders, low stock and contact messages" />
        <label className="flex items-center gap-2 self-center text-sm">
          <input type="checkbox" name="lowStockAlerts" defaultChecked={settings.lowStockAlerts} className="size-4 accent-ink" /> Email me when an item runs low
        </label>
      </fieldset>
      <div className="flex items-center gap-4">
        <button className="btn-primary px-5 py-2.5" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function PageEditor({ slug, title, body, published }: { slug: string; title: string; body: string; published: boolean }) {
  const [state, action, pending] = useActionState(savePage, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="slug" value={slug} />
      <label className="block">
        <span className="label mb-2 block text-ink-soft">{title}</span>
        <textarea
          name="body"
          rows={12}
          defaultValue={body}
          className="input font-mono text-sm leading-relaxed"
          placeholder={"Write the policy in plain text.\n\nBlank lines start new paragraphs. Lines starting with ## become headings, and lines starting with - become bullet points."}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button name="publish" value="publish" className="btn-primary px-4 py-2" disabled={pending}>{published ? "Update published page" : "Publish"}</button>
        <button name="publish" value="draft" className="btn-secondary px-4 py-2" disabled={pending}>{published ? "Unpublish (save as draft)" : "Save draft"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function HandledToggle({ id, handled }: { id: string; handled: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => markMessageHandled(id, !handled))} className="text-xs underline">
      {handled ? "Mark as open" : "Mark as handled"}
    </button>
  );
}

function TextArea({ label, name, defaultValue, rows = 3, hint }: { label: string; name: string; defaultValue: string; rows?: number; hint?: string }) {
  return (
    <div className="sm:col-span-2">
      <label className="block">
        <span className="label mb-2 block text-ink-soft">{label}</span>
        <textarea
          name={name}
          rows={rows}
          defaultValue={defaultValue}
          aria-describedby={hint ? `${name}-hint` : undefined}
          className="input text-sm leading-relaxed"
        />
      </label>
      {hint && <p id={`${name}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-rule pt-6 first-of-type:border-t-0 first-of-type:pt-0 sm:grid-cols-2">
      <legend className="sr-only">{title}</legend>
      <div className="sm:col-span-2">
        <p className="title-card">{title}</p>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </fieldset>
  );
}

/** Admin → Site content: the storefront words and photos (empty fields are hidden on the site). */
export function SiteCopyForm({ copy }: { copy: SiteCopy }) {
  const [state, action, pending] = useActionState(updateSiteCopy, {});
  return (
    <form action={action} className="space-y-8">
      <Section title="Top banner" hint="The thin line above the menu on every shop page.">
        <Field label="Banner text" name="bannerText" defaultValue={copy.bannerText} className="sm:col-span-2" />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="bannerEnabled" defaultChecked={copy.bannerEnabled} className="size-4 accent-ink" /> Show the banner
        </label>
      </Section>

      <Section
        title="Home page: cover"
        hint="The cover is the star piece of your latest drop (tick “Star piece” on a product). Its photo, name, sizes and price fill in by themselves."
      >
        <TextArea label="Pink line beside the cover (under Contents)" name="heroTitle" defaultValue={copy.heroTitle} rows={2} />
        <TextArea label="Second cover line (only before your first drop)" name="heroSubtitle" defaultValue={copy.heroSubtitle} rows={2} />
        <PhotoField
          name="heroImage"
          label="Cover photo before your first drop"
          kind="site"
          initial={copy.heroImage}
          hint="Only shown while there are no pieces on sale yet. A tall (portrait) photo works best."
          className="sm:col-span-2"
        />
      </Section>

      <Section title="Home page: sections">
        <Field label="Categories title" name="categoriesTitle" defaultValue={copy.categoriesTitle} />
        <Field label="Drop pieces title" name="newInTitle" defaultValue={copy.newInTitle} />
        <TextArea label="About line: heading" name="aboutTitle" defaultValue={copy.aboutTitle} rows={2} />
        <TextArea label="About line: text" name="aboutText" defaultValue={copy.aboutText} rows={3} />
      </Section>

      <Section title="Home page: pink account box" hint="Near the bottom of the home page, inviting customers to make an account. The button opens sign-up.">
        <PhotoField name="featureImage" label="Photo (optional)" kind="site" initial={copy.featureImage} className="sm:col-span-2" />
        <TextArea label="Heading" name="featureTitle" defaultValue={copy.featureTitle} rows={2} />
        <TextArea label="Text" name="featureText" defaultValue={copy.featureText} rows={2} />
        <Field label="Button" name="featureButton" defaultValue={copy.featureButton} />
      </Section>

      <Section title="Our story" hint="The Our story page. Leave a blank line between paragraphs.">
        <PhotoField name="storyImage" label="Photo" kind="site" initial={copy.storyImage} hint="Shown beside your story. A portrait photo works best." className="sm:col-span-2" />
        <Field label="Title" name="storyTitle" defaultValue={copy.storyTitle} className="sm:col-span-2" />
        <TextArea label="Your story" name="storyBody" defaultValue={copy.storyBody} rows={12} />
      </Section>

      <Section title="Footer">
        <Field label="Tagline" name="footerTagline" defaultValue={copy.footerTagline} hint="Shown in pink under the logo at the bottom of every page." />
      </Section>

      <div className="flex items-center gap-4">
        <button className="btn-primary px-5 py-2.5" disabled={pending}>{pending ? "Saving…" : "Save site content"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changeAdminPassword, {});
  return (
    <form action={action} className="grid max-w-xl gap-4 sm:grid-cols-2">
      <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" className="sm:col-span-2" />
      <Field label="New password" name="newPassword" type="password" autoComplete="new-password" hint="At least 10 characters" />
      <Field label="Repeat new password" name="confirmPassword" type="password" autoComplete="new-password" />
      <div className="flex items-center gap-4 sm:col-span-2">
        <button className="btn-primary px-5 py-2.5" disabled={pending}>{pending ? "Saving…" : "Change password"}</button>
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state.ok && <p role="status" className="text-sm text-success">Password changed. Other devices have been signed out.</p>}
      </div>
    </form>
  );
}
