import crypto from "node:crypto";
import { stripe } from "./_founders.js";

/* Thank-you store credit. Every paid order (except one that used credit itself, so it can't
   chain) gets CREDIT_CENTS off the items of a later order, good for CREDIT_DAYS from purchase.
   Stripe is the ledger: each credit is a promotion code under one shared coupon, and its
   metadata holds the balance left, so every code can be seen, and switched off, in the
   Dashboard (Product catalog > Coupons). */
export const CREDIT_CENTS = 2000;
export const CREDIT_DAYS = 30;
export const DAY = 86400;
// Orders paid before the credit existed don't earn one (the daily job would otherwise backfill them).
const CREDIT_SINCE = Date.parse("2026-12-14T00:00:00Z") / 1000;
// Credit lasts to the end of its last day in Arizona (UTC-7 all year, no daylight saving),
// so "use it by January 13" means all of January 13.
const AZ = 7 * 3600;
const expiryFor = (paidAt) => Math.floor((paidAt - AZ) / DAY) * DAY + (CREDIT_DAYS + 1) * DAY - 1 + AZ;
const COUPON = "strygonia-thank-you-credit";
const CODE = /^THANKS-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const isStoreOrder = (pi) => pi.metadata?.product === "blackbox" || pi.metadata?.product === "case";

/* The same order always gets the same code, so a reload of the thank-you page can't mint a second one. */
function codeFor(orderId) {
  const h = crypto.createHmac("sha256", process.env.STRIPE_SECRET_KEY).update(orderId).digest();
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 characters, no 0/O or 1/I
  const s = Array.from({ length: 8 }, (_, i) => A[h[i] % 32]).join("");
  return `THANKS-${s.slice(0, 4)}-${s.slice(4)}`;
}

async function couponId() {
  try {
    return (await stripe.coupons.retrieve(COUPON)).id;
  } catch (err) {
    if (err.code !== "resource_missing") throw err;
  }
  const coupon = await stripe.coupons.create(
    { id: COUPON, name: "Thank-you store credit", amount_off: CREDIT_CENTS, currency: "usd", duration: "once" },
    { idempotencyKey: COUPON },
  );
  return coupon.id;
}

const byCode = async (code) => (await stripe.promotionCodes.list({ code, limit: 1 })).data[0] ?? null;

/* What the buyer sees. `usable`: active, money left, not expired. */
export function view(promo) {
  const cents = Math.max(0, Number(promo.metadata?.remaining_cents ?? 0));
  return { code: promo.code, cents, expiresAt: promo.expires_at, usable: promo.active && cents > 0 && promo.expires_at > Date.now() / 1000 };
}

export async function findCredit(code) {
  const c = String(code ?? "").trim().toUpperCase();
  if (!CODE.test(c)) return null;
  const promo = await byCode(c);
  return promo ? view(promo) : null;
}

/* Gives a paid order its credit (once), and returns it. Null for orders that don't earn one. */
export async function issueCredit(pi) {
  if (!isStoreOrder(pi) || pi.status !== "succeeded" || pi.metadata.credit_applied_code || pi.created < CREDIT_SINCE) return null;
  if (pi.metadata.credit_code) {
    const promo = await byCode(pi.metadata.credit_code);
    if (promo) return view(promo);
  }
  const code = codeFor(pi.id);
  let promo;
  try {
    promo = await stripe.promotionCodes.create(
      {
        promotion: { type: "coupon", coupon: await couponId() },
        code,
        expires_at: expiryFor(pi.created),
        metadata: {
          order: pi.id,
          ordered_at: String(pi.created),
          email: pi.receipt_email ?? "",
          name: (pi.shipping?.name ?? "").trim().split(/\s+/)[0].slice(0, 40),
          remaining_cents: String(CREDIT_CENTS),
        },
      },
      { idempotencyKey: `credit-${pi.id}` },
    );
  } catch (err) {
    // Already made by an earlier call (a concurrent one, or one more than a day ago).
    promo = await byCode(code);
    if (!promo) throw err;
  }
  await stripe.paymentIntents.update(pi.id, { metadata: { credit_code: code } });
  return view(promo);
}

/* Takes the credit a paid order used off its code's balance (once), and switches the code off at zero. */
export async function spendCredit(pi) {
  const code = pi.metadata.credit_applied_code;
  const cents = Number(pi.metadata.credit_applied_cents ?? 0);
  if (pi.status !== "succeeded" || !code || !(cents > 0) || pi.metadata.credit_spent) return;
  const promo = await byCode(code);
  if (!promo) return;
  const left = Math.max(0, Number(promo.metadata.remaining_cents ?? 0) - cents);
  try {
    await stripe.promotionCodes.update(promo.id, { active: left > 0, metadata: { remaining_cents: String(left) } }, { idempotencyKey: `spend-${pi.id}` });
  } catch (err) {
    // A concurrent call for this order already took it off.
    if (err.type !== "StripeIdempotencyError") throw err;
  }
  await stripe.paymentIntents.update(pi.id, { metadata: { credit_spent: "1" } });
}

/* Every live credit code (the reminder job walks these). */
export async function activeCredits() {
  const out = [];
  for await (const promo of stripe.promotionCodes.list({ coupon: COUPON, active: true, limit: 100 })) out.push(promo);
  return out;
}

/* Signs an unsubscribe link, so nobody can unsubscribe someone else. */
export const unsubscribeToken = (email) =>
  crypto.createHmac("sha256", process.env.STRIPE_SECRET_KEY).update(`unsubscribe:${email.toLowerCase()}`).digest("hex").slice(0, 32);

export async function markReminded(promo) {
  await stripe.promotionCodes.update(promo.id, { metadata: { reminded_at: new Date().toISOString() } });
}
