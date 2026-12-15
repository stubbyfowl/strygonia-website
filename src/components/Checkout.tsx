import { Component, useRef, useState, type ReactNode } from "react";
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Appearance, LineItem, ShippingRate, StripeExpressCheckoutElementConfirmEvent, StripeExpressCheckoutElementShippingAddressChangeEvent } from "@stripe/stripe-js";
import { AddressElement, Elements, ExpressCheckoutElement, LinkAuthenticationElement, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Check, Lock } from "lucide-react";
import { quoteShipping, SHIP_COUNTRIES } from "../../api/_shipping.js";
import { CASE_WITH_BLACKBOX, PRICES, freeShipping } from "../../api/_offers.js";

/* One-page checkout: wallets (Apple Pay, Google Pay, Link) up top, then email, address and card
   on one screen. Stripe Elements runs in deferred mode, so nothing is created on Stripe until
   the buyer presses Pay; the server prices the order (api/create-payment-intent.js) and its
   amount is what's charged. */

const BODY = "var(--ark-body)";
const DISPLAY = "var(--ark-display)";
const STRIPE_KEY: string | undefined = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
let stripePromise: ReturnType<typeof loadStripe> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(STRIPE_KEY!));

export type ShipTo = { country: string; postal_code: string };
type Qty = Record<string, number>;
type Shipping = { name: string; address: { line1: string; line2?: string | null; city: string; state: string; postal_code: string; country: string } };

const RETURN_URL = () => `${window.location.origin}/thank-you`;

const APPEARANCE: Appearance = {
  theme: "night",
  labels: "floating",
  variables: {
    colorPrimary: "#3b82f6",
    colorBackground: "#141414",
    colorText: "#f5f5f4",
    colorTextSecondary: "rgba(255,255,255,0.6)",
    colorDanger: "#f87171",
    fontFamily: '"Source Sans 3", "Helvetica Neue", Arial, sans-serif',
    fontSizeBase: "16px",
    borderRadius: "10px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": { backgroundColor: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "none" },
    ".Input:focus": { borderColor: "#3b82f6", boxShadow: "0 0 0 3px rgba(59,130,246,0.25)" },
    ".Label": { fontWeight: "600", color: "rgba(255,255,255,0.62)" },
    ".Tab": { backgroundColor: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "none" },
    ".Tab--selected": { borderColor: "#3b82f6", boxShadow: "0 0 0 1px #3b82f6" },
  },
};
const FONTS = [{ cssSrc: "https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap" }];

/* What the Apple Pay / Google Pay sheet lists. Cases bought with a BlackBox show at their $10 price,
   and store credit comes off the lines in order, so they add up to what the server charges
   (items less the bundle discount and the credit). */
const WALLET_LABEL: Record<string, string> = { blackbox: "BlackBox", "case-black": "BlackBox Case" };
function walletLines(qty: Qty, creditCents = 0): LineItem[] {
  let paired = Math.min(qty["case-black"] ?? 0, qty.blackbox ?? 0);
  const lines: LineItem[] = [];
  for (const sku of Object.keys(PRICES)) {
    const n = qty[sku] ?? 0;
    if (!n) continue;
    let amount = PRICES[sku as keyof typeof PRICES] * n;
    let name = n > 1 ? `${n} × ${WALLET_LABEL[sku]}` : WALLET_LABEL[sku];
    if (sku !== "blackbox" && paired > 0) {
      const d = Math.min(n, paired);
      paired -= d;
      amount -= d * (PRICES[sku as keyof typeof PRICES] - CASE_WITH_BLACKBOX);
      name += ", with BlackBox";
    }
    const off = Math.min(creditCents, amount);
    if (off > 0) {
      creditCents -= off;
      amount -= off;
      name += `, less ${money(off)} store credit`;
    }
    lines.push({ name, amount });
  }
  return lines;
}
function walletRate(qty: Qty, to: ShipTo): ShippingRate | null {
  const quote = quoteShipping(qty, to);
  if (!quote) return null;
  return freeShipping(qty, to)
    ? { id: "free-us", displayName: "Free shipping (USPS)", amount: 0 }
    : { id: "usps", displayName: "USPS from Phoenix, Arizona", amount: quote.cents };
}
const sum = (lines: LineItem[]) => lines.reduce((s, l) => s + l.amount, 0);
// Apple Pay and Google Pay can't take these US territories as a shipping country (Stripe rejects
// them); buyers there pay by card below instead.
const NO_WALLET = new Set(["VI", "AS", "MP", "FM", "MH", "PW"]);
const WALLET_COUNTRIES = SHIP_COUNTRIES.filter((c) => !NO_WALLET.has(c));

type StoreCredit = { code: string; cents: number } | null;

async function createIntent(qty: Qty, email: string, shipping: Shipping, credit: StoreCredit): Promise<{ clientSecret?: string; amount?: number; error?: string }> {
  try {
    const r = await fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: Object.entries(qty).filter(([, n]) => n > 0).map(([sku, n]) => ({ sku, qty: n })),
        email,
        shipping: { name: shipping.name, address: { ...shipping.address, line2: shipping.address.line2 || "" } },
        ...(credit && { credit: credit.code }),
      }),
    });
    return await r.json();
  } catch {
    return { error: "Couldn't reach the payment server. Check your connection and try again." };
  }
}

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="flex items-center gap-3 mb-3.5" style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.3rem", color: "var(--ark-ink)" }}>
        <span
          aria-hidden
          className={`ark-step inline-flex items-center justify-center w-7 h-7 rounded-full flex-shrink-0 ${done ? "is-done" : ""}`}
          style={{ fontFamily: BODY, fontSize: "0.85rem", fontWeight: 700 }}
        >
          {done ? <Check size={15} strokeWidth={3} /> : n}
        </span>
        {title}
        {done && <span className="sr-only">(done)</span>}
      </h3>
      {children}
    </section>
  );
}

function CheckoutForm({ qty, totalCents, credit, canShip, onAddress }: { qty: Qty; totalCents: number; credit: StoreCredit; canShip: boolean; onAddress: (to: ShipTo) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [express, setExpress] = useState<boolean | null>(null);
  const [email, setEmail] = useState("");
  const [done, setDone] = useState({ email: false, address: false, payment: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const walletTotal = useRef(0); // what the Apple Pay / Google Pay sheet is showing

  // Card (and Klarna, Cash App, ...) path: validate, price on the server, then confirm.
  const pay = async () => {
    if (!stripe || !elements) return;
    setError("");
    setBusy(true);
    const { error: invalid } = await elements.submit();
    if (invalid) return setBusy(false); // Stripe shows the message next to the field
    const address = await elements.getElement("address")?.getValue();
    if (!address?.complete) {
      setBusy(false);
      return setError("Enter your shipping address.");
    }
    const intent = await createIntent(qty, email.trim(), address.value, credit);
    if (!intent.clientSecret) {
      setBusy(false);
      return setError(intent.error || "Couldn't start the payment. Please try again.");
    }
    // The server's price is the real one; never charge a total the buyer didn't see.
    if (intent.amount !== totalCents) {
      setBusy(false);
      return setError(`Your total is ${money(intent.amount ?? 0)}. Check your order, then press Pay again.`);
    }
    const { error: failed } = await stripe.confirmPayment({ elements, clientSecret: intent.clientSecret, confirmParams: { return_url: RETURN_URL() } });
    // Only reached if the payment didn't go through; on success Stripe redirects to the return URL.
    setBusy(false);
    setError(failed.message || "Your payment didn't go through. You haven't been charged.");
  };

  // Wallet path: the sheet collects email and address, we price each address as it changes.
  const lines = walletLines(qty, credit?.cents ?? 0);
  const onWalletAddress = (e: StripeExpressCheckoutElementShippingAddressChangeEvent) => {
    const rate = walletRate(qty, { country: e.address.country, postal_code: e.address.postal_code ?? "" });
    if (!rate) return e.reject();
    walletTotal.current = sum(lines) + rate.amount;
    elements?.update({ amount: walletTotal.current });
    e.resolve({ shippingRates: [rate], lineItems: lines });
  };
  const onWalletConfirm = async (e: StripeExpressCheckoutElementConfirmEvent) => {
    if (!stripe || !elements) return;
    setError("");
    const { error: invalid } = await elements.submit();
    if (invalid) return e.paymentFailed({ reason: "fail" });
    const to = e.shippingAddress;
    const intent = to && e.billingDetails?.email ? await createIntent(qty, e.billingDetails.email, { name: to.name, address: to.address }, credit) : { error: "We need an email and shipping address." };
    if (!intent.clientSecret) {
      e.paymentFailed({ reason: "fail" });
      return setError(intent.error || "Couldn't start the payment. Please try again.");
    }
    if (intent.amount !== walletTotal.current) {
      e.paymentFailed({ reason: "fail" });
      return setError(`Your total is ${money(intent.amount ?? 0)}. Check your order, then try again.`);
    }
    const { error: failed } = await stripe.confirmPayment({ elements, clientSecret: intent.clientSecret, confirmParams: { return_url: RETURN_URL() } });
    if (failed) setError(failed.message || "Your payment didn't go through. You haven't been charged.");
  };

  return (
    <div>
      {/* Hidden until Stripe says a wallet is available on this device. */}
      <div style={{ display: express ? "block" : "none" }}>
        <p className="mb-3" style={{ fontFamily: BODY, fontSize: "0.95rem", fontWeight: 600, color: "var(--ark-ink)" }}>Pay in one tap</p>
        <ExpressCheckoutElement
          options={{
            buttonHeight: 50,
            buttonTheme: { applePay: "white", googlePay: "white" },
            emailRequired: true,
            shippingAddressRequired: true,
            allowedShippingCountries: WALLET_COUNTRIES,
            // "always": Apple Pay also shows in Chrome, Edge and Firefox (Stripe only allows that with "always"),
            // and both show before the buyer has set them up, with a sign-in step in the sheet.
            paymentMethods: { applePay: "always", googlePay: "always", link: "auto", amazonPay: "never", paypal: "never", klarna: "never" },
          }}
          onReady={(e) => setExpress(!!e.availablePaymentMethods && Object.values(e.availablePaymentMethods).some(Boolean))}
          onClick={(e) => {
            // Priced to Phoenix until the sheet hands over the buyer's address a moment later.
            const rate = walletRate(qty, { country: "US", postal_code: "85004" })!;
            walletTotal.current = sum(lines) + rate.amount;
            elements?.update({ amount: walletTotal.current });
            e.resolve({ shippingRates: [rate], lineItems: lines });
          }}
          onShippingAddressChange={onWalletAddress}
          onCancel={() => elements?.update({ amount: totalCents })}
          onConfirm={onWalletConfirm}
        />
        <div className="flex items-center gap-3 mt-6" style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-muted)" }}>
          <span className="h-px flex-1" style={{ background: "var(--ark-line)" }} />
          or pay with card
          <span className="h-px flex-1" style={{ background: "var(--ark-line)" }} />
        </div>
      </div>

      <Step n={1} title="Email" done={done.email}>
        <LinkAuthenticationElement
          onChange={(e) => {
            setEmail(e.value.email);
            setDone((d) => ({ ...d, email: e.complete }));
          }}
        />
        <p className="mt-2" style={{ fontFamily: BODY, fontSize: "0.82rem", color: "var(--ark-muted)" }}>For your receipt and shipping updates.</p>
      </Step>

      <Step n={2} title="Shipping address" done={done.address && canShip}>
        <AddressElement
          options={{ mode: "shipping", allowedCountries: SHIP_COUNTRIES, autocomplete: { mode: "automatic" }, fields: { phone: "never" } }}
          onChange={(e) => {
            onAddress({ country: e.value.address.country, postal_code: e.value.address.postal_code ?? "" });
            setDone((d) => ({ ...d, address: e.complete }));
          }}
        />
        {!canShip && (
          <p className="mt-2" role="alert" style={{ fontFamily: BODY, fontSize: "0.88rem", color: "#fca5a5" }}>
            We can't ship to that address. Check the country and postal code, or email contact@strygonia.com.
          </p>
        )}
      </Step>

      <Step n={3} title="Payment" done={done.payment}>
        <PaymentElement
          options={{ layout: "tabs", wallets: { applePay: "never", googlePay: "never" } }}
          onChange={(e) => setDone((d) => ({ ...d, payment: e.complete }))}
        />
      </Step>

      <button
        type="button"
        onClick={pay}
        disabled={!stripe || busy || !canShip}
        className={`ark-pay ark-focus mt-8 w-full inline-flex items-center justify-center gap-2.5 rounded-full ${done.email && done.address && done.payment ? "is-ready" : ""}`}
        style={{ fontFamily: BODY, fontWeight: 700, fontSize: "1.08rem", height: 58, color: "#fff" }}
      >
        <Lock size={16} />
        {busy ? "Processing..." : `Pay ${money(totalCents)}`}
      </button>
      {error && (
        <p role="alert" className="mt-4 rounded-lg px-4 py-3" style={{ fontFamily: BODY, fontSize: "0.9rem", color: "#fca5a5", background: "rgba(220,38,38,0.08)", border: "1px solid rgba(248,113,113,0.3)" }}>
          {error}
        </p>
      )}
    </div>
  );
}

/* If Stripe throws (a bad option, a blocked script), show a way to order instead of a blank page. */
class CheckoutGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error("checkout:", err);
  }
  render() {
    return this.state.failed ? (
      <p role="alert" style={{ fontFamily: BODY, color: "var(--ark-ink-dim)", lineHeight: 1.7 }}>
        Checkout didn't load. Refresh the page to try again, or email contact@strygonia.com and we'll take your order directly.
      </p>
    ) : (
      this.props.children
    );
  }
}

export function Checkout({ qty, totalCents, credit, canShip, onAddress }: { qty: Qty; totalCents: number; credit: StoreCredit; canShip: boolean; onAddress: (to: ShipTo) => void }) {
  if (!STRIPE_KEY) {
    return <p style={{ fontFamily: BODY, color: "var(--ark-muted)" }}>Checkout isn't available right now. Email contact@strygonia.com to order.</p>;
  }
  return (
    <CheckoutGuard>
      <Elements stripe={getStripe()} options={{ mode: "payment", amount: totalCents, currency: "usd", appearance: APPEARANCE, fonts: FONTS }}>
        <CheckoutForm qty={qty} totalCents={totalCents} credit={credit} canShip={canShip} onAddress={onAddress} />
      </Elements>
    </CheckoutGuard>
  );
}
