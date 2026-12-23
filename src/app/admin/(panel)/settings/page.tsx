import { Suspense } from "react";
import { ChangePasswordForm, SettingsForm } from "@/components/admin/content-forms";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/auth/session";
import { getSiteSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <Suspense fallback={<p className="text-muted">Loading…</p>}><Settings /></Suspense>
    </>
  );
}

async function Settings() {
  await requireOwner();
  return (
    <div className="space-y-6">
      <Card><SettingsForm settings={await getSiteSettings()} /></Card>
      <Card>
        <h2 className="title-card mb-4">Change your password</h2>
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
