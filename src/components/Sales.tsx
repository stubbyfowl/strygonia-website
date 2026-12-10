import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATALOG, CASE_WITH_BLACKBOX_PRICE, usd } from "@/constants/catalog";

const BODY = "var(--ark-body)";
const DISPLAY = "var(--ark-display)";

/* What makes ordering feel safe, said next to every order button. Every line must stay true. */
const REASSURANCE = ["Free shipping in the US", "Ships from Phoenix, Arizona", "Secure checkout with Stripe"];

export function Reassurance({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1.5 ${className}`}>
      {REASSURANCE.map((line) => (
        <li key={line} className="inline-flex items-center gap-1.5" style={{ fontFamily: BODY, fontSize: "0.86rem", color: "var(--ark-ink-dim)" }}>
          <Check size={14} aria-hidden style={{ color: "#93c5fd" }} /> {line}
        </li>
      ))}
    </ul>
  );
}

/* The order button that ends a section, with the reassurance under it. */
export function OrderCTA({ onOrder, children, className = "mt-12" }: { onOrder: () => void; children?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" onClick={onOrder}>
          Order BlackBox | {usd(CATALOG.blackbox.price)} <ArrowRight size={17} />
        </Button>
        {children}
      </div>
      <Reassurance className="mt-4" />
    </div>
  );
}

/* Once the hero's order button has scrolled away, a slim bar keeps one at hand. */
export function StickyOrderBar({ onOrder }: { onOrder: () => void }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div
      role="region"
      aria-label="Order BlackBox"
      aria-hidden={!show}
      className="fixed inset-x-0 bottom-0 z-40 transition-transform duration-300"
      style={{
        transform: show ? "none" : "translateY(110%)",
        background: "rgba(12,12,12,0.9)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        borderTop: "1px solid var(--ark-line)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
        <p style={{ fontFamily: BODY, lineHeight: 1.3 }}>
          <span style={{ fontWeight: 700, color: "var(--ark-ink)" }}>BlackBox, {usd(CATALOG.blackbox.price)}</span>
          <span className="block sm:inline sm:ml-3" style={{ fontSize: "0.85rem", color: "var(--ark-ink-dim)" }}>Free shipping in the US</span>
        </p>
        <Button onClick={onOrder} tabIndex={show ? 0 : -1}>
          Order now <ArrowRight size={15} />
        </Button>
      </div>
    </div>
  );
}

const SECTION = "relative py-24 lg:py-28 px-6 border-t";
const SECTION_STYLE = { background: "var(--ark-bg)", borderColor: "var(--ark-line-soft)" };

/* ── How it works: the three things a customer actually does. ── */
const STEPS = [
  {
    title: "Clip it on",
    body: "Push the colour-coded leads onto your board: power, ground, the serial pin, reset, and any pins you want to watch. Breadboards, Raspberry Pi headers and test points all work.",
  },
  {
    title: "Leave it running",
    body: "BlackBox records everything to its microSD card, all the time. It only needs power from its USB-C cable, not a running computer. A 4 GB card holds about the last 40 hours, so it's still recording when the fault finally shows up.",
  },
  {
    title: "Rewind",
    body: "When the board crashes, resets or freezes, plug BlackBox into the free app and play back what happened: power, current, the serial log and your pins, lined up on one clock, with the problem moments already flagged.",
  },
];

export function HowItWorks({ onOrder, onExamples }: { onOrder: () => void; onExamples?: () => void }) {
  return (
    <section id="how" className={SECTION} style={SECTION_STYLE}>
      <div className="max-w-6xl mx-auto">
        <h2 className="ark-heading max-w-3xl">How it works.</h2>
        <p className="mt-5 max-w-2xl" style={{ fontFamily: BODY, fontSize: "1.08rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
          Think of the flight recorder on a plane. It doesn't stop the crash. It tells you exactly why it happened, so you only have to fix it once.
        </p>
        <ol className="mt-14 grid md:grid-cols-3 gap-10 md:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span aria-hidden style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "3.2rem", lineHeight: 1, color: "var(--ark-signal)" }}>{i + 1}</span>
              <h3 className="mt-3" style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.7rem", color: "var(--ark-ink)" }}>{step.title}</h3>
              <p className="mt-3" style={{ fontFamily: BODY, fontSize: "1rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>{step.body}</p>
            </li>
          ))}
        </ol>
        <OrderCTA onOrder={onOrder}>
          {onExamples && (
            <Button variant="light" size="lg" onClick={onExamples}>
              See it catch real bugs
            </Button>
          )}
        </OrderCTA>
      </div>
    </section>
  );
}

/* ── What it costs: honest anchoring against the tools engineers already know. ── */
const TOOLS: { name: string; example: string; price: string; bestAt: string; unattended: string; us?: boolean }[] = [
  { name: "BlackBox", example: "", price: "$199", bestAt: "Power, current, serial, resets and your pins, together on one clock", unattended: "Yes. About 40 hours on a 4 GB card, no computer needed", us: true },
  { name: "Oscilloscope", example: "Rigol DHO804", price: "$373 to $439", bestAt: "Fast waveforms you're looking at right now", unattended: "No. It keeps a short window around a trigger you set up in advance" },
  { name: "Logic analyzer", example: "Saleae Logic 8", price: "$499", bestAt: "Decoding digital buses in detail", unattended: "Only while a computer is capturing" },
  { name: "Power profiler", example: "Nordic PPK2", price: "About $100", bestAt: "Current draw", unattended: "Only while a computer is capturing" },
];

export function CostCompare({ onOrder }: { onOrder: () => void }) {
  return (
    <section id="cost" className={SECTION} style={SECTION_STYLE}>
      <div className="max-w-6xl mx-auto">
        <h2 className="ark-heading max-w-3xl">A fifth of the price of three instruments.</h2>
        <p className="mt-5 max-w-2xl" style={{ fontFamily: BODY, fontSize: "1.08rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
          Seeing the power rail, the current and the serial log at the same moment usually takes three instruments, about $970 together, and you have to be watching when it happens. BlackBox records all of it, on its own, for {usd(CATALOG.blackbox.price)}.
        </p>

        {/* Phones: one card per tool, so the last column isn't scrolled out of sight. */}
        <ul className="mt-10 md:hidden space-y-3" style={{ fontFamily: BODY }}>
          {TOOLS.map((t) => (
            <li
              key={t.name}
              className="rounded-xl p-5"
              style={{ border: t.us ? "1px solid rgba(96,165,250,0.45)" : "1px solid var(--ark-line)", background: t.us ? "rgba(37,99,235,0.10)" : undefined }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <p style={{ fontWeight: 600, color: "var(--ark-ink)" }}>
                  {t.name}
                  {t.example && <span className="block" style={{ fontWeight: 400, fontSize: "0.85rem", color: "var(--ark-muted)" }}>{t.example}</span>}
                </p>
                <p className="ark-num whitespace-nowrap" style={{ color: t.us ? "#93c5fd" : "var(--ark-ink)", fontWeight: t.us ? 700 : 400, fontSize: t.us ? "1.2rem" : "1rem" }}>{t.price}</p>
              </div>
              <p className="mt-3" style={{ fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>Best at: {t.bestAt.charAt(0).toLowerCase() + t.bestAt.slice(1)}.</p>
              <p className="mt-1.5" style={{ fontSize: "0.95rem", color: t.us ? "var(--ark-ink)" : "var(--ark-ink-dim)", lineHeight: 1.6 }}>Records for days on its own: {t.unattended.charAt(0).toLowerCase() + t.unattended.slice(1)}.</p>
            </li>
          ))}
        </ul>

        <div className="mt-12 hidden md:block">
          <table className="ark-num w-full border-collapse text-left" style={{ fontFamily: BODY }}>
            <thead>
              <tr style={{ color: "var(--ark-muted)", fontSize: "0.8rem", letterSpacing: "0.04em", textTransform: "uppercase" }}>
                <th scope="col" className="py-3 pr-6 font-semibold">Tool</th>
                <th scope="col" className="py-3 pr-6 font-semibold">Price</th>
                <th scope="col" className="py-3 pr-6 font-semibold">Best at</th>
                <th scope="col" className="py-3 font-semibold">Records for days on its own</th>
              </tr>
            </thead>
            <tbody>
              {TOOLS.map((t) => (
                <tr key={t.name} style={{ borderTop: "1px solid var(--ark-line)", background: t.us ? "rgba(37,99,235,0.10)" : undefined }}>
                  <th scope="row" className="py-4 pr-6 align-top" style={{ fontWeight: 600, color: "var(--ark-ink)", paddingLeft: t.us ? "0.9rem" : 0 }}>
                    {t.name}
                    {t.example && <span className="block" style={{ fontWeight: 400, fontSize: "0.85rem", color: "var(--ark-muted)" }}>{t.example}</span>}
                  </th>
                  <td className="py-4 pr-6 align-top whitespace-nowrap" style={{ color: t.us ? "#93c5fd" : "var(--ark-ink)", fontWeight: t.us ? 700 : 400, fontSize: t.us ? "1.15rem" : "1rem" }}>{t.price}</td>
                  <td className="py-4 pr-6 align-top" style={{ color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>{t.bestAt}</td>
                  <td className="py-4 align-top" style={{ color: t.us ? "var(--ark-ink)" : "var(--ark-ink-dim)", lineHeight: 1.6 }}>{t.unattended}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-5 max-w-3xl" style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-muted)", lineHeight: 1.7 }}>
          Keep your scope and logic analyzer for the fast, detailed work. BlackBox is the one you leave running. Prices are typical US prices in December 2026 for the models named.
        </p>
        <OrderCTA onOrder={onOrder} />
      </div>
    </section>
  );
}

/* ── FAQ: the questions people ask before they buy, answered plainly. ── */
const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "What does it actually do?",
    a: "It records your board's power, current, serial output, resets and pins, all the time. When something goes wrong, you rewind and watch the moments before it, instead of trying to make the bug happen again.",
  },
  {
    q: "Will it work with my board?",
    a: "If you can reach its pins, yes: Arduino, ESP32, STM32, Raspberry Pi, custom PCBs and breadboards. It measures rails up to 25 V and reads serial from 1,200 baud to 3 Mbaud, working out the speed on its own.",
  },
  {
    q: "Do I need a scope, or any experience?",
    a: "No. The leads are colour-coded and labelled, and the app says what happened in plain words, like \"5 V dipped\" or \"Board was reset\", before you look at a single graph.",
  },
  {
    q: "How far back can I rewind?",
    a: "It records continuously to a microSD card and keeps the newest history: about 40 hours on a 4 GB card. The app pulls the last 1 to 60 minutes over USB, or opens longer stretches straight from the card.",
  },
  {
    q: "Will it change how my board behaves?",
    a: "It listens without talking back: the serial lines and pins are inputs only. To measure current, you power your board through BlackBox's power pass-through.",
  },
  {
    q: "What software do I need?",
    a: "The free BlackBox Desktop App for Mac, Windows and Linux. You can open its demo recording before you buy, no hardware needed.",
  },
  {
    q: "What's in the box?",
    a: "BlackBox, the colour-coded wiring harness, and a USB-C cable. The app is a free download.",
  },
  {
    q: "How much is shipping?",
    a: `Free in the US with a BlackBox. Everywhere else it's USPS postage from Phoenix, Arizona, shown at checkout before you pay. Add the case for ${usd(CASE_WITH_BLACKBOX_PRICE)} when you order it with a BlackBox.`,
  },
  {
    q: "Can I return it?",
    a: "All sales are final. If it arrives damaged, or we sent the wrong thing, we repair or replace it. Not sure it fits your setup? Email contact@strygonia.com before you order and we'll check with you.",
  },
  {
    q: "What's the Founder's Edition?",
    a: "The first 10 BlackBox units sold, numbered in the order they're paid for. Same $199. Every unit after that is the standard edition.",
  },
];

export function Faq({ onOrder }: { onOrder: () => void }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className={SECTION} style={SECTION_STYLE}>
      <div className="max-w-4xl mx-auto">
        <h2 className="ark-heading">Questions, answered.</h2>
        <div className="mt-10" style={{ borderTop: "1px solid var(--ark-line)" }}>
          {FAQ.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={item.q} style={{ borderBottom: "1px solid var(--ark-line)" }}>
                <h3>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-${i}`}
                    className="ark-focus w-full flex items-center justify-between gap-6 py-5 text-left"
                    style={{ fontFamily: BODY, fontSize: "1.08rem", fontWeight: 600, color: "var(--ark-ink)" }}
                  >
                    {item.q}
                    <Plus size={18} aria-hidden className="flex-shrink-0 transition-transform duration-200" style={{ transform: isOpen ? "rotate(45deg)" : "none", color: "var(--ark-muted)" }} />
                  </button>
                </h3>
                <div id={`faq-${i}`} hidden={!isOpen} className="pb-6 pr-10" style={{ fontFamily: BODY, fontSize: "1rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>
                  {item.a}
                </div>
              </div>
            );
          })}
        </div>
        <OrderCTA onOrder={onOrder} />
      </div>
    </section>
  );
}
