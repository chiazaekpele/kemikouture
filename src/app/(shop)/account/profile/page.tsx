import type { Metadata } from "next";
import { Suspense } from "react";
import { AddressManager, DeleteAccountForm, ProfileForm } from "@/components/account/profile-forms";
import { listAddresses } from "@/lib/account/queries";
import { requireCustomer } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Profile & addresses", robots: { index: false } };

export default function ProfilePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse bg-wash" />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { user, customer } = await requireCustomer("/account/profile");
  const addresses = await listAddresses(customer.id);
  return (
    <div className="space-y-16">
      <section aria-labelledby="profile">
        <h2 id="profile" className="title-card">Personal details</h2>
        <div className="mt-6">
          <ProfileForm
            name={customer.fullName || (user.name ?? "")}
            email={user.email}
            phone={customer.phone}
            state={customer.state}
            lga={customer.lga}
            marketingConsent={customer.marketingConsent}
          />
        </div>
      </section>

      <section aria-labelledby="addresses">
        <h2 id="addresses" className="title-card">Delivery addresses</h2>
        <div className="mt-6">
          <AddressManager addresses={addresses} />
        </div>
      </section>

      <section aria-labelledby="danger" className="border-t border-rule pt-10">
        <h2 id="danger" className="title-card">Delete account</h2>
        <div className="mt-6">
          <DeleteAccountForm />
        </div>
      </section>
    </div>
  );
}
