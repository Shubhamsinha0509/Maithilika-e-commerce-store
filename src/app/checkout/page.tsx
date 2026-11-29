import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/checkout-form";
import { SignIn } from "@/components/sign-in";
import { currentCustomer, signInMethods } from "@/lib/customer-auth";
import { paymentsEnabled } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Checkout" };

export default function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  return (
    <section className="wrap" style={{ paddingBlock: "clamp(28px, 4vw, 48px) 72px" }}>
      <Suspense fallback={<div className="custom-loading" />}>
        <Checkout query={searchParams} />
      </Suspense>
    </section>
  );
}

/** Buying needs an account, so every order belongs to a verified email. */
async function Checkout({ query }: { query: PageProps<"/checkout">["searchParams"] }) {
  const [customer, params] = await Promise.all([currentCustomer(), query]);

  if (!customer) {
    return (
      <div className="custom-step checkout-signin">
        <span className="eyebrow">Checkout</span>
        <h1 className="custom-question">Sign in to check out</h1>
        <p className="custom-sub">Your bag is saved. Sign in once, and we&apos;ll keep your details and orders together.</p>
        <SignIn next="/checkout" methods={signInMethods()} failed={params.signin === "failed"} />
      </div>
    );
  }

  return (
    <>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 28 }}>
        <span className="eyebrow">Checkout</span>
        <h1 className="section-title">Where should we send it?</h1>
      </div>
      <CheckoutForm
        paymentsEnabled={paymentsEnabled()}
        customer={{
          name: customer.name,
          email: customer.email,
          // Saved as +919876543210; shown the way people type it.
          phone: (customer.phone ?? "").replace(/^\+91(\d{5})(\d{5})$/, "$1 $2"),
          addressLine1: customer.addressLine1 ?? "",
          addressLine2: customer.addressLine2 ?? "",
          city: customer.city ?? "",
          state: customer.state ?? "",
          pincode: customer.pincode ?? "",
        }}
      />
    </>
  );
}
