"use server";

import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { serverEnv } from "@/env";
import { customerForEmail, signInMethods, startCustomerSession } from "@/lib/customer-auth";
import { sendSignInCode } from "@/lib/email";
import { prisma } from "@/lib/prisma";

/**
 * Email sign-in: we email a 6-digit code, the customer types it in. A code
 * rather than a link, so it also works inside Instagram's and WhatsApp's
 * in-app browsers and when the email is read on another device.
 */
const CODE_MINUTES = 10;
const MAX_TRIES = 5;
/** One email per address per minute, so the form can't be used to flood an inbox. */
const RESEND_AFTER_SECONDS = 60;

const emailField = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address"));

const hash = (email: string, code: string) =>
  createHmac("sha256", serverEnv().CUSTOMER_SESSION_SECRET ?? "").update(`${email}:${code}`).digest("hex");

export type SendCodeResult = { ok: true; email: string } | { ok: false; error: string };

export async function sendCode(input: string): Promise<SendCodeResult> {
  if (!signInMethods().email) return { ok: false, error: "Email sign-in isn't open yet. Please continue with Google." };
  const parsed = emailField.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const email = parsed.data;

  const existing = await prisma.loginCode.findUnique({ where: { email } });
  if (existing && existing.expiresAt > new Date() && Date.now() - existing.createdAt.getTime() < RESEND_AFTER_SECONDS * 1000) {
    // One was sent moments ago; it still works.
    return { ok: true, email };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const data = { codeHash: hash(email, code), attempts: 0, expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000), createdAt: new Date() };
  await prisma.loginCode.upsert({ where: { email }, create: { email, ...data }, update: data });

  if ((await sendSignInCode(email, code)) !== "sent") {
    await prisma.loginCode.delete({ where: { email } }).catch(() => {});
    return { ok: false, error: "We couldn't send the email just now. Please try again, or continue with Google." };
  }
  return { ok: true, email };
}

export type VerifyCodeResult = { ok: true } | { ok: false; error: string; expired?: boolean };

export async function verifyCode(emailInput: string, codeInput: string): Promise<VerifyCodeResult> {
  if (!signInMethods().email) return { ok: false, error: "Email sign-in isn't open yet." };
  const email = emailField.safeParse(emailInput);
  const code = String(codeInput ?? "").replace(/\s/g, "");
  if (!email.success) return { ok: false, error: "Please start again with your email.", expired: true };
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "The code is the 6 numbers in the email." };

  // Use up one try before checking, in one step, so guesses sent at the same time can't get extra tries.
  const counted = await prisma.loginCode.updateMany({
    where: { email: email.data, attempts: { lt: MAX_TRIES }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count === 0) {
    await prisma.loginCode.deleteMany({ where: { email: email.data } });
    return { ok: false, error: "That code has expired. Please ask for a new one.", expired: true };
  }

  const saved = await prisma.loginCode.findUnique({ where: { email: email.data } });
  const expected = Buffer.from(saved?.codeHash ?? "");
  const given = Buffer.from(hash(email.data, code));
  if (!saved || expected.length !== given.length || !timingSafeEqual(expected, given)) {
    const left = MAX_TRIES - (saved?.attempts ?? MAX_TRIES);
    return left > 0
      ? { ok: false, error: `That code isn't right. Please check the email and try again.` }
      : { ok: false, error: "Too many wrong tries. Please ask for a new code.", expired: true };
  }

  await prisma.loginCode.delete({ where: { email: email.data } }).catch(() => {});
  const customer = await customerForEmail(email.data);
  await startCustomerSession(customer.id);
  return { ok: true };
}
