/* Prices and the two offers. Shared by the cart (what the customer sees) and
   api/create-payment-intent.js (what they're charged), so the two can't disagree.
   Either offer turns off here. */
import { DOMESTIC } from "./_shipping.js";

// List prices, in cents.
// "case-black" is the one case (its id dates from when there were two colours).
export const PRICES = { blackbox: 19900, "case-black": 2500 };

// Orders with a BlackBox ship free anywhere USPS delivers as domestic mail (we pay the postage).
export const FREE_US_SHIPPING_WITH_BLACKBOX = true;

// A case bought with a BlackBox costs $10 instead of $25: one discounted case per BlackBox.
export const CASE_WITH_BLACKBOX = 1000;

export function itemsTotal(qty) {
  return Object.entries(qty).reduce((sum, [sku, n]) => sum + PRICES[sku] * n, 0);
}

export function bundleDiscount(qty) {
  const paired = Math.min(qty["case-black"] ?? 0, qty.blackbox ?? 0);
  return paired * (PRICES["case-black"] - CASE_WITH_BLACKBOX);
}

/* Store credit comes off the items (after the case discount), never shipping. */
export function creditOff(creditCents, itemsAfterDiscount) {
  return Math.max(0, Math.min(Math.floor(Number(creditCents) || 0), itemsAfterDiscount));
}

export function freeShipping(qty, address) {
  const country = String(address?.country ?? "").trim().toUpperCase();
  return FREE_US_SHIPPING_WITH_BLACKBOX && (qty.blackbox ?? 0) > 0 && DOMESTIC.has(country);
}
