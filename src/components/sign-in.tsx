"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { sendCode, verifyCode } from "@/app/sign-in/actions";
import { GoogleButton } from "@/components/google-button";

type Props = {
  next: "/custom-order" | "/account" | "/checkout";
  methods: { google: boolean; email: boolean };
  failed?: boolean;
};

/** Google, or a 6-digit code sent to any email. Either way the page reloads signed in. */
export function SignIn({ next, methods, failed }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(failed ? "That sign-in didn't work. Please try again." : null);
  const codeInput = useRef<HTMLInputElement>(null);

  if (!methods.google && !methods.email) {
    return <p className="custom-sub">Sign-in opens soon. Until then, write to us at <a href="mailto:support@maithilika.com">support@maithilika.com</a>.</p>;
  }

  const askForCode = async (to: string) => {
    setBusy(true);
    setError(null);
    const result = await sendCode(to).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }));
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setSentTo(result.email);
    requestAnimationFrame(() => codeInput.current?.focus());
  };

  const checkCode = async (code: string) => {
    if (!sentTo) return;
    setBusy(true);
    setError(null);
    const result = await verifyCode(sentTo, code).catch(() => ({ ok: false as const, error: "Something went wrong. Please try again." }));
    if (result.ok) {
      // Same page, now signed in. Drop any ?signin=failed left from an earlier try.
      router.replace(pathname);
      router.refresh();
      return;
    }
    setBusy(false);
    setError(result.error);
    if ("expired" in result && result.expired) setSentTo(null);
    else if (codeInput.current) codeInput.current.value = "";
  };

  if (sentTo) {
    return (
      <form
        className="signin"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          checkCode(String(new FormData(e.currentTarget).get("code") ?? ""));
        }}
      >
        <p className="signin-sent">
          We emailed a 6-digit code to <strong>{sentTo}</strong>. It may take a minute, and can land in Spam.
        </p>
        <label className="field signin-code">
          <span>Code</span>
          <input
            ref={codeInput}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="••••••"
            disabled={busy}
            aria-invalid={!!error}
            onInput={(e) => {
              const v = e.currentTarget.value.replace(/\D/g, "");
              e.currentTarget.value = v;
              if (v.length === 6) checkCode(v);
            }}
          />
        </label>
        {error && <p role="alert" className="custom-note">{error}</p>}
        <button type="submit" className="btn btn-primary signin-go" disabled={busy}>{busy ? "Signing you in…" : "Sign in"}</button>
        <div className="signin-links">
          <button type="button" className="link-button" disabled={busy} onClick={() => askForCode(sentTo)}>Send a new code</button>
          <button type="button" className="link-button" disabled={busy} onClick={() => { setSentTo(null); setError(null); }}>Use another email</button>
        </div>
      </form>
    );
  }

  return (
    <div className="signin">
      {methods.google && <GoogleButton next={next} />}
      {methods.google && methods.email && <p className="signin-or"><span>or</span></p>}
      {methods.email && (
        <form
          className="signin-email"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            askForCode(email);
          }}
        >
          <label className="field">
            <span>Email address</span>
            <input
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
              aria-invalid={!!error}
            />
          </label>
          <button type="submit" className="btn btn-outline signin-go" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
        </form>
      )}
      {error && <p role="alert" className="custom-note">{error}</p>}
    </div>
  );
}
