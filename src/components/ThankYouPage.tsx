import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, Mail, Package, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChromeText } from "@/components/ChromeMark";
import { STRYGONIA_EMAIL } from "@/config/env";
import { cart } from "@/lib/cart";
import { creditDate, money, rememberCredit, type Credit } from "@/lib/credit";

const BODY = "var(--ark-body)";
const DISPLAY = "var(--ark-display)";
const MONO = "var(--ark-mono)";
const CREAM = "#f0e9dc";
const INK = "#1f1b16";

type Order = {
  status?: string;
  name?: string;
  email?: string;
  numbers?: number[];
  blackbox?: number;
  cases?: number;
  cap?: number;
  credit?: (Credit & { usable: boolean }) | null;
  creditUsed?: number;
};

const listNumbers = (ns: number[]) => {
  const tags = ns.map((n) => `#${n}`);
  return tags.length < 2 ? tags.join("") : `${tags.slice(0, -1).join(", ")} and ${tags[tags.length - 1]}`;
};

/* Stripe sends the buyer here after paying, with ?payment_intent=…&payment_intent_client_secret=…&redirect_status=… */
function useReturn() {
  const [r] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("payment_intent");
    return id ? { id, secret: q.get("payment_intent_client_secret") ?? "", status: q.get("redirect_status") ?? "" } : null;
  });
  return r;
}

export function ThankYouPage({ onHome, onShop }: { onHome: () => void; onShop: () => void }) {
  const ret = useReturn();
  const [order, setOrder] = useState<Order | null>(null);
  const paid = ret?.status === "succeeded";
  const processing = ret?.status === "processing";

  useEffect(() => {
    if (!ret) return;
    if (paid || processing) cart.clear();
    if (!paid) return;
    fetch("/api/finalize-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentIntent: ret.id, secret: ret.secret }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((o: Order | null) => {
        setOrder(o);
        if (o?.credit?.usable) rememberCredit(o.credit.code);
      }, () => {});
  }, [ret, paid, processing]);

  if (!paid) return <NotPaid processing={processing} hasOrder={!!ret} onHome={onHome} onShop={onShop} />;

  const name = order?.name;
  const numbers = order?.numbers ?? [];
  const standard = Math.max(0, (order?.blackbox ?? 0) - numbers.length);
  const cases = order?.cases ?? 0;
  const caseOnly = order ? !order.blackbox : false;

  return (
    <main className="ark-dark relative overflow-hidden" style={{ background: "#000" }}>
      {/* The brand's navy, glowing from behind the board and fading to black. */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-[64rem] pointer-events-none" style={{ background: "radial-gradient(60% 50% at 62% 34%, rgba(42,77,128,0.85) 0%, rgba(19,37,63,0.6) 42%, rgba(0,0,0,0) 78%)" }} />

      <section className="relative max-w-6xl mx-auto px-6 pt-36 lg:pt-44">
        <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-6 lg:gap-10 items-center">
          <div>
            <h1 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(3.2rem, 8vw, 7rem)", lineHeight: 0.9, letterSpacing: "-0.025em", color: "#fff" }}>
              <span className="ark-rise block">
                <ChromeText>Thank you</ChromeText>
                {name ? "," : "."}
              </span>
              {name && (
                <span className="ark-rise block" style={{ animationDelay: "0.08s" }}>
                  {name}.
                </span>
              )}
            </h1>
            <p className="ark-rise mt-7 max-w-[32rem]" style={{ animationDelay: "0.2s", fontFamily: BODY, fontSize: "clamp(1.05rem, 1.5vw, 1.2rem)", color: "rgba(255,255,255,0.72)", lineHeight: 1.7 }}>
              Your order is in, and it's in good hands. Your receipt is on its way to {order?.email ? <strong style={{ color: "#fff", fontWeight: 600 }}>{order.email}</strong> : "your inbox"}.
            </p>
            {numbers.length > 0 && (
              <p className="ark-rise mt-6 inline-flex items-center gap-2 rounded-full px-4 py-2" style={{ animationDelay: "0.3s", fontFamily: BODY, fontWeight: 600, fontSize: "1rem", color: CREAM, background: "rgba(240,233,220,0.08)", border: "1px solid rgba(240,233,220,0.28)" }}>
                You're Founder's Edition {listNumbers(numbers)} of {order?.cap ?? 10}.
              </p>
            )}
            {standard > 0 && (
              <p className="mt-4 max-w-[32rem]" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>
                {numbers.length > 0
                  ? `The other ${standard === 1 ? "BlackBox is a" : `${standard} BlackBoxes are`} standard edition: that order used up the last Founder's Edition units.`
                  : `${standard === 1 ? "Your BlackBox is a" : `Your ${standard} BlackBoxes are`} standard edition. All 10 Founder's Edition units were already claimed.`}
              </p>
            )}
            {(order?.creditUsed ?? 0) > 0 && (
              <p className="mt-4" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "#86efac" }}>
                You saved {money(order!.creditUsed!)} with store credit on this order.
              </p>
            )}
          </div>
          <img
            src={caseOnly ? "/products/case/black-front-right-cutout.webp" : "/hero/blackbox-angle-1000.webp"}
            alt=""
            width={1000}
            height={753}
            className="ark-float block w-[92%] sm:w-[70%] lg:w-full max-w-[34rem] h-auto mx-auto"
            style={{ rotate: "-6deg", filter: "drop-shadow(0 40px 50px rgba(0,0,0,0.7))", viewTransitionName: caseOnly ? undefined : "blackbox" }}
          />
        </div>
      </section>

      <section className="relative max-w-6xl mx-auto px-6 pt-14 lg:pt-20 pb-28 grid lg:grid-cols-[1.05fr_0.95fr] gap-6 items-start">
        <Letter name={name} />
        <div className="grid gap-6">
          {order?.credit?.usable && <CreditGift credit={order.credit} onShop={onShop} />}
          <NextSteps cases={cases} />
        </div>
      </section>
    </main>
  );
}

/* A note from the founder, on the cream of the Strygonia mark. */
function Letter({ name }: { name?: string }) {
  const p = { fontFamily: BODY, fontSize: "1.06rem", lineHeight: 1.8, color: "#3a342c", margin: "0 0 1.05rem" } as const;
  return (
    <article aria-label="A note from Sidak Mann, founder of Strygonia" className="ark-rise relative rounded-2xl px-7 py-9 sm:px-11 sm:py-12" style={{ animationDelay: "0.35s", background: CREAM, boxShadow: "0 50px 90px -40px rgba(0,0,0,0.9), 0 0 0 1px rgba(240,233,220,0.4)" }}>
      <img src="/strygonia-mark.webp" alt="" width={604} height={412} className="w-12 h-auto mb-7" style={{ filter: "brightness(0)", opacity: 0.8 }} />
      <p style={{ ...p, fontFamily: DISPLAY, fontSize: "1.55rem", color: INK, marginBottom: "1.2rem" }}>{name ? `${name},` : "Hello,"}</p>
      <p style={p}>Thank you. Strygonia is a small company, and every order means more to us than you'd guess. Yours tells us we're building something worth building.</p>
      <p style={p}>We'll pack it in Phoenix and get it on its way to you. If anything about it isn't right, email <a href={`mailto:${STRYGONIA_EMAIL}`} className="ark-focus" style={{ color: INK, fontWeight: 600 }}>{STRYGONIA_EMAIL}</a>. It comes straight to me, and I'll help you sort it out.</p>
      <p style={p}>I hope it saves you a long night.</p>
      <p style={{ fontFamily: DISPLAY, fontStyle: "italic", fontSize: "2.6rem", lineHeight: 1, color: INK, margin: "1.8rem 0 0.4rem" }}>Sidak</p>
      <p style={{ fontFamily: BODY, fontSize: "0.92rem", color: "#6b6357" }}>Sidak Mann, Founder of Strygonia</p>
    </article>
  );
}

/* The thank-you credit, as a gift card in the brand's navy and cream. */
function CreditGift({ credit, onShop }: { credit: Credit; onShop: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(credit.code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }, () => {});
  };
  return (
    <section
      aria-labelledby="gift-title"
      className="ark-rise ark-sheen relative overflow-hidden rounded-2xl p-7 sm:p-8"
      style={{ animationDelay: "0.45s", color: CREAM, background: "radial-gradient(120% 95% at 70% 0%, #2d5389 0%, #16294a 46%, #05080e 100%)", border: "1px solid rgba(240,233,220,0.2)", boxShadow: "0 40px 80px -40px rgba(37,99,235,0.55)" }}
    >
      <h2 id="gift-title" style={{ fontFamily: BODY, fontSize: "1.02rem", fontWeight: 600, color: "rgba(240,233,220,0.8)" }}>A thank-you, on us</h2>
      <p className="mt-2" style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "clamp(3.4rem, 7vw, 4.6rem)", lineHeight: 0.95, color: CREAM }}>{money(credit.cents)}</p>
      <p className="mt-2" style={{ fontFamily: BODY, fontSize: "1.02rem", color: "rgba(240,233,220,0.8)", lineHeight: 1.6 }}>in store credit, yours to spend on anything in the store. You've earned it.</p>

      <div className="mt-6 flex items-center justify-between gap-3 rounded-xl pl-4 pr-2 py-2" style={{ background: "rgba(0,0,0,0.32)", border: "1px dashed rgba(240,233,220,0.34)" }}>
        <code style={{ fontFamily: MONO, fontSize: "clamp(0.9rem, 3.8vw, 1.05rem)", letterSpacing: "0.08em", whiteSpace: "nowrap", color: CREAM }}>{credit.code}</code>
        <button type="button" onClick={copy} className="ark-focus inline-flex items-center gap-1.5 rounded-lg px-3 py-2" style={{ fontFamily: BODY, fontSize: "0.88rem", fontWeight: 600, color: CREAM, background: "rgba(240,233,220,0.1)", border: "none", cursor: "pointer" }}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <p className="mt-3" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "rgba(240,233,220,0.85)", lineHeight: 1.6 }}>
        Use it by <strong style={{ color: CREAM }}>{creditDate(credit.expiresAt)}</strong>. It's saved on this device, so it applies itself at checkout.
      </p>
      <Button size="lg" className="mt-6" onClick={onShop}>
        Spend it now <ArrowRight size={17} />
      </Button>
      <p className="mt-4" style={{ fontFamily: BODY, fontSize: "0.82rem", color: "rgba(240,233,220,0.6)", lineHeight: 1.6 }}>
        Comes off items, not shipping. Whatever you don't use stays on the code until it expires.
      </p>
    </section>
  );
}

function NextSteps({ cases }: { cases: number }) {
  const steps: [typeof Mail, string][] = [
    [Mail, "Your receipt from Stripe lands in your inbox in a minute or two."],
    [Package, "We pack your order in Phoenix, Arizona, and we'll be in touch about shipping."],
    ...(cases > 0 ? ([[Printer, `${cases === 1 ? "Your case is" : "Your cases are"} 3D printed to order, so allow a few extra days.`]] as [typeof Mail, string][]) : []),
  ];
  return (
    <section className="ark-rise rounded-2xl p-7" style={{ animationDelay: "0.55s", background: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))", border: "1px solid var(--ark-line)" }}>
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.5rem", color: "var(--ark-ink)" }}>What happens next</h2>
      <ol className="mt-4 grid gap-4">
        {steps.map(([Icon, text]) => (
          <li key={text} className="flex gap-3.5" style={{ fontFamily: BODY, fontSize: "0.98rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>
            <Icon size={18} className="flex-shrink-0 mt-0.5" style={{ color: "var(--ark-signal)" }} />
            {text}
          </li>
        ))}
      </ol>
      <p className="mt-5 pt-5" style={{ borderTop: "1px solid var(--ark-line)", fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-muted)" }}>
        Questions about your order? Email <a href={`mailto:${STRYGONIA_EMAIL}`} className="ark-focus" style={{ color: "var(--ark-signal)" }}>{STRYGONIA_EMAIL}</a>.
      </p>
    </section>
  );
}

function NotPaid({ processing, hasOrder, onHome, onShop }: { processing: boolean; hasOrder: boolean; onHome: () => void; onShop: () => void }) {
  const [title, body] = processing
    ? ["Payment processing", "Your payment is processing. We'll confirm your order as soon as it clears."]
    : hasOrder
      ? ["Payment didn't go through", "Your payment didn't go through, and you haven't been charged. Your cart is still here, so you can try again."]
      : ["Nothing to show yet", "This page shows your order once you've checked out."];
  return (
    <main className="ark-screen min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-2xl mx-auto">
        <h1 className="ark-title">{title}</h1>
        <p style={{ fontFamily: BODY, fontSize: "1.08rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>{body}</p>
        <div className="flex flex-wrap gap-3 mt-8">
          {processing ? (
            <Button size="lg" onClick={onHome}>Back to the homepage</Button>
          ) : (
            <Button size="lg" onClick={onShop}>{hasOrder ? "Try again" : "Go to your cart"} <ArrowRight size={17} /></Button>
          )}
        </div>
      </div>
    </main>
  );
}
