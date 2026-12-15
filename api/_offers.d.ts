/* Types for the browser side of api/_offers.js. */
type Qty = Record<string, number>;
export const PRICES: Record<"blackbox" | "case-black", number>;
export const FREE_US_SHIPPING_WITH_BLACKBOX: boolean;
export const CASE_WITH_BLACKBOX: number;
export function itemsTotal(qty: Qty): number;
export function bundleDiscount(qty: Qty): number;
export function freeShipping(qty: Qty, address: { country: string; postal_code?: string } | null | undefined): boolean;
export function creditOff(creditCents: number, itemsAfterDiscount: number): number;
