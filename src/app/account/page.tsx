import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { signOut } from "@/app/account/actions";
import { AccountForm } from "@/components/account-form";
import { SignIn } from "@/components/sign-in";
import { formatDate } from "@/lib/admin";
import { currentCustomer, signInMethods } from "@/lib/customer-auth";
import { CUSTOMER_STATUS, type OrderItem } from "@/lib/orders";
import { prisma } from "@/lib/prisma";
import { inr } from "@/lib/store";

export const metadata: Metadata = { title: "My account" };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <section className="wrap custom-page">
      <Suspense fallback={<div className="custom-loading" />}>
        <Account query={searchParams} />
      </Suspense>
    </section>
  );
}

async function Account({ query }: { query: PageProps<"/account">["searchParams"] }) {
  const [customer, params] = await Promise.all([currentCustomer(), query]);

  if (!customer) {
    return (
      <div className="custom-step">
        <h1 className="custom-question">Welcome to Maithilika</h1>
        <p className="custom-sub">Sign in to shop, see your orders and send us your custom order ideas.</p>
        <SignIn next="/account" methods={signInMethods()} failed={params.signin === "failed"} />
      </div>
    );
  }

  const [orders, requests] = await Promise.all([
    // Orders are matched by email, which signing in has proved is theirs.
    // Orders never paid for are left out: they are only abandoned checkouts.
    prisma.order.findMany({
      where: { email: customer.email, status: { not: "PENDING_PAYMENT" } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.customRequest.findMany({ where: { customerId: customer.id }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="eyebrow">My account</span>
        <h1 className="section-title">Namaste{customer.name ? `, ${customer.name.split(/\s+/)[0]}` : ""}</h1>
        <p className="field-help">{customer.email}</p>
      </div>

      <div className="account-section">
        <h2 className="checkout-legend" style={{ margin: 0 }}>My profile</h2>
        <AccountForm
        email={customer.email}
        initial={{
          name: customer.name,
          phone: customer.phone ?? "",
          addressLine1: customer.addressLine1 ?? "",
          addressLine2: customer.addressLine2 ?? "",
          city: customer.city ?? "",
          state: customer.state ?? "",
          pincode: customer.pincode ?? "",
        }}
        />
      </div>

      <div className="account-section">
        <h2 className="checkout-legend" style={{ margin: 0 }}>My orders</h2>
        {orders.length === 0 ? (
          <p className="field-help">No orders yet. <Link href="/">Find your first piece</Link></p>
        ) : (
          orders.map((o) => {
            const items = o.items as OrderItem[];
            return (
              <Link key={o.id} href={`/order?n=${encodeURIComponent(o.orderNumber)}&e=${encodeURIComponent(o.email)}`} className="account-order">
                <span className="account-order-top">
                  <strong>{o.orderNumber}</strong>
                  <span className={`account-status status-${o.status.toLowerCase()}`}>{CUSTOMER_STATUS[o.status]?.label}</span>
                </span>
                <span>{items.map((i) => i.name).join(", ")}</span>
                <span className="field-help">{formatDate(o.createdAt)} · {inr(o.total)} · Track →</span>
              </Link>
            );
          })
        )}
      </div>

      <div className="account-section">
        <h2 className="checkout-legend" style={{ margin: 0 }}>My custom orders</h2>
        {requests.length === 0 ? (
          <p className="field-help">Nothing yet. <Link href="/custom-order">Tell us your idea</Link></p>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="account-request">
              <strong>{[r.type, r.fabric].filter(Boolean).join(" · ")}</strong>
              <span style={{ whiteSpace: "pre-wrap" }}>{r.description}</span>
              <span className="field-help">
                {formatDate(r.createdAt)} · {r.contactedAt ? "We have been in touch" : "We'll be in touch soon"}
              </span>
            </div>
          ))
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 20 }}>
        <form action={signOut}>
          <button type="submit" className="link-button">Sign out</button>
        </form>
      </div>
    </div>
  );
}
