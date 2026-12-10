import { useState, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import {
  ArrowRight,
  Menu,
  X,
  Youtube,
  Instagram,
  MessageCircle,
  Eye,
  EyeOff,
  Lock,
  CreditCard,
  Download,
  Minus,
  Plus,
  Trash2,
  Package,
  ShoppingBag,
} from "lucide-react";
import { loadStripe } from "@stripe/stripe-js/pure";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
import { CookieBanner } from "@/components/CookieBanner";
import { DeviceMockup } from "@/components/DeviceMockup";
import { LazyExploded } from "@/components/Lazy3D";
import { ScopeScene } from "@/components/ScopeScene";
import { ChromeMark, ChromeText } from "@/components/ChromeMark";
import { RewindTimeline } from "@/components/RewindTimeline";
import { Reveal } from "@/components/Reveal";
import { ProductDescriptionPage } from "@/components/ProductDescriptionPage";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { images } from "@/assets/images";
import {
  PRIVACY_POLICY_INTRO,
  PRIVACY_POLICY_LAST_UPDATED,
  PRIVACY_POLICY_SECTIONS,
  PRIVACY_POLICY_SUMMARY,
} from "@/content/privacy-policy";
import {
  ACCESSIBILITY_LAST_UPDATED,
  ACCESSIBILITY_SECTIONS,
} from "@/content/accessibility-statement";
import { SOCIAL_LINKS } from "@/constants/social";
import { PRODUCTS, PRODUCT_IDS, type ProductId } from "@/constants/products";
import { STRYGONIA_EMAIL } from "@/config/env";
import { submitForm } from "@/lib/forms";
import { HONEYPOT } from "@/components/Honeypot";
import { ExamplesPage, ExamplesTeaser } from "@/components/ExamplesPage";
import { CostCompare, Faq, HowItWorks, OrderCTA, Reassurance, StickyOrderBar } from "@/components/Sales";
import { FoundersEdition } from "@/components/FoundersEdition";
import { useFounders } from "@/lib/founders";
import { useSmoothScroll, scrollToTop, scrollToId } from "@/lib/useSmoothScroll";
import { CasePage } from "@/components/CasePage";
import { CaseColourPicker } from "@/components/CaseColourPicker";
import { cart, useCart, type CartLine } from "@/lib/cart";
import { CASE_COLOURS, CASE_WITH_BLACKBOX_PRICE, CATALOG, FREE_US_SHIPPING, MAX_QTY, usd, type CaseColour, type Sku } from "@/constants/catalog";
import { DOMESTIC, SHIP_COUNTRIES, quoteShipping } from "../api/_shipping.js";
import { freeShipping } from "../api/_offers.js";

const { sidakProfile } = images;

// Stripe.js loads the first time checkout needs it, not on every page.
const STRIPE_KEY: string | undefined = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
let stripePromise: ReturnType<typeof loadStripe> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(STRIPE_KEY!));

/* ── Shared type tokens ───────────────────────────────────────────── */
const DISPLAY = "var(--ark-display)";
const BODY = "var(--ark-body)";
const NORDIC = "var(--ark-nordic)";
const WORDMARK = "var(--ark-wordmark)";

/* ── Primitives (shadcn wrappers) ────────────────────────────────── */
function Panel({
  className = "",
  children,
  style,
}: {
  className?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <Card className={`backdrop-blur-sm ${className}`} style={style}>
      {children}
    </Card>
  );
}

/* ── Social ───────────────────────────────────────────────────────── */
const SOCIAL_LINK_ICONS = {
  youtube: <Youtube size={15} />,
  instagram: <Instagram size={15} />,
  discord: <MessageCircle size={15} />,
} as const;

function SocialLinkButtons({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {SOCIAL_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          className="ark-focus inline-flex items-center gap-2 rounded-lg px-3 py-2 border transition-colors duration-200 hover:text-foreground/90 hover:border-white/20"
          style={{ borderColor: "var(--ark-line)", background: "rgba(255,255,255,0.03)", color: "var(--ark-muted)", fontFamily: BODY, fontSize: compact ? "0.78rem" : "0.84rem", textDecoration: "none" }}
        >
          {SOCIAL_LINK_ICONS[item.id]}
          {item.label}
        </a>
      ))}
    </div>
  );
}

/* ── Announcement bar (removed — visual weight, generic pattern) ──── */

/* ── Navbar ───────────────────────────────────────────────────────── */
type NavItem =
  | { label: string; kind: "section"; section: string }
  | { label: string; kind: "page"; page: "examples" | "specs" | "downloads" }
  | { label: string; kind: "product"; id: ProductId };

const NAV_LINKS: NavItem[] = [
  { label: "BlackBox", kind: "product", id: "blackbox" },
  { label: "Examples", kind: "page", page: "examples" },
  { label: "How it works", kind: "section", section: "how" },
  { label: "Specs", kind: "page", page: "specs" },
  { label: "Downloads", kind: "page", page: "downloads" },
];

const navHref = (link: NavItem) =>
  link.kind === "section" ? `/#${link.section}` : link.kind === "product" ? PATHS[link.id] : PATHS[link.page];

/* Real <a href> so crawlers can follow it. Plain left-clicks switch pages in place;
   modified clicks (new tab/window) fall through to the browser. */
function PageLink({
  href,
  onNavigate,
  ...rest
}: Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "onClick"> & { href: string; onNavigate: () => void }) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onNavigate();
      }}
    />
  );
}

function Navbar({
  scrolled,
  onHome,
  onPurchase,
  onContact,
  onPage,
  onProduct,
  onSection,
}: {
  scrolled: boolean;
  onHome: () => void;
  onPurchase: () => void;
  onContact: () => void;
  onPage: (page: "examples" | "specs" | "downloads") => void;
  onProduct: (id: ProductId) => void;
  onSection: (section: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  const badge = count > 0 && (
    <span className="ml-1.5 inline-flex items-center justify-center rounded-full min-w-[1.25rem] h-5 px-1" style={{ background: "#fff", color: "var(--ark-signal)", fontSize: "0.7rem", fontWeight: 700 }}>{count}</span>
  );

  const handleNav = (link: NavItem) => {
    if (link.kind === "section") onSection(link.section);
    else if (link.kind === "product") onProduct(link.id);
    else onPage(link.page);
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50">
      <div
        className="w-full flex items-center justify-between px-6 lg:px-10 py-3 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(12,12,12,0.82)" : "transparent",
          backdropFilter: scrolled ? "blur(14px)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(14px)" : "none",
          borderBottom: scrolled ? "1px solid var(--ark-line)" : "1px solid transparent",
        }}
      >
        <PageLink href="/" onNavigate={onHome} className="ark-focus flex items-center gap-2.5" aria-label="Strygonia home">
          <ChromeMark className="flex-shrink-0 w-[35px] h-6" />
          <span style={{ fontFamily: WORDMARK, fontSize: "1rem", fontWeight: 600, letterSpacing: "0.02em", color: scrolled ? "var(--ark-ink)" : "#fff" }}>
            Strygonia
          </span>
        </PageLink>

        <nav aria-label="Main navigation" className="hidden md:block">
          <ul className="flex items-center gap-7">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <PageLink
                  href={navHref(link)}
                  onNavigate={() => handleNav(link)}
                  className="ark-focus transition-colors inline-block"
                  style={{ fontFamily: BODY, fontWeight: 400, fontSize: "0.85rem", color: scrolled ? "var(--ark-ink-dim)" : "rgba(255,255,255,0.7)" }}
                >
                  {link.label}
                </PageLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden md:flex items-center gap-6 lg:gap-7">
          <PageLink href={PATHS.contact} onNavigate={onContact} className="ark-focus text-sm transition-colors px-1 inline-block" style={{ fontFamily: BODY, color: scrolled ? "var(--ark-ink-dim)" : "rgba(255,255,255,0.7)" }}>
            Contact
          </PageLink>
          <Button size="sm" onClick={onPurchase} aria-label={count ? `Order, ${count} in cart` : "Order"}>
            Order{badge}
          </Button>
        </div>

        <div className="md:hidden flex items-center gap-4">
          {count > 0 && (
            <PageLink href={PATHS.purchase} onNavigate={onPurchase} className="ark-focus ark-hit relative inline-flex" aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`} style={{ color: scrolled ? "var(--ark-ink)" : "#fff" }}>
              <ShoppingBag size={20} />
              <span className="absolute -top-1.5 -right-2 inline-flex items-center justify-center rounded-full min-w-[1.1rem] h-[1.1rem] px-1" style={{ background: "var(--ark-signal)", color: "#fff", fontSize: "0.65rem", fontWeight: 700 }}>{count}</span>
            </PageLink>
          )}
          <button className="ark-focus ark-hit" style={{ color: scrolled ? "var(--ark-ink-dim)" : "#fff" }} onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <nav aria-label="Mobile navigation" className="ark-menu-drop md:hidden p-6 border-b" style={{ background: "rgba(12,12,12,0.97)", borderColor: "var(--ark-line)" }}>
          <ul className="flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <PageLink href={navHref(link)} onNavigate={() => { setOpen(false); handleNav(link); }} className="inline-block" style={{ fontFamily: BODY, color: "var(--ark-ink-dim)", fontSize: "0.95rem" }}>
                  {link.label}
                </PageLink>
              </li>
            ))}
          </ul>
          <div className="mt-5 pt-5 border-t flex flex-col gap-3" style={{ borderColor: "var(--ark-line-soft)" }}>
            <Button variant="outline" className="w-full" onClick={() => { setOpen(false); onContact(); }}>Contact</Button>
            <Button className="w-full" onClick={() => { setOpen(false); onPurchase(); }}>Order{badge}</Button>
          </div>
        </nav>
      )}
    </header>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────── */
/* An oscilloscope screen: the rail dies behind the headline, and the board that recorded it
   breaks into the type. The entrance is the page's one orchestrated moment. */
function Hero({ onHow, onBuy }: { onHow: () => void; onBuy: () => void }) {
  return (
    <section id="home" className="ark-dark relative w-full overflow-hidden" style={{ background: "var(--ark-bg)" }}>
      <div className="relative lg:min-h-[100svh]">
        <ScopeScene />
        <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 pt-36 lg:pt-44 pb-16 lg:pb-28">
          <h1 className="relative z-10" style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(3.3rem, 8.4vw, 8.6rem)", lineHeight: 0.86, letterSpacing: "-0.025em", color: "#fff" }}>
            <span className="ark-rise block"><ChromeText>Rewind</ChromeText> the moment</span>{" "}
            <span className="ark-rise block" style={{ animationDelay: "0.08s" }}>your board died.</span>
          </h1>
          <img
            src="/hero/blackbox-angle-1800.webp"
            srcSet="/hero/blackbox-angle-1000.webp 1000w, /hero/blackbox-angle-1800.webp 1800w"
            sizes="(min-width: 1024px) 56vw, 118vw"
            width={1800}
            height={1355}
            alt="The BlackBox board"
            fetchPriority="high"
            className="ark-board relative z-20 block max-w-none w-[118%] -ml-[8%] -mt-[1.75rem] sm:-mt-[3rem] pointer-events-none lg:absolute lg:m-0 lg:w-[min(58vw,900px)] lg:right-[-3.5rem] lg:top-[10rem]"
            style={{ rotate: "-5deg", viewTransitionName: "blackbox" }}
          />
          <div className="ark-rise relative z-30 max-w-[30rem] lg:mt-10" style={{ animationDelay: "0.45s" }}>
            <p style={{ fontFamily: BODY, fontSize: "clamp(1rem, 1.4vw, 1.12rem)", color: "rgba(255,255,255,0.62)", lineHeight: 1.7 }}>
              Clip BlackBox onto your board and leave it running. When it crashes, resets or freezes, rewind and watch exactly what happened: power, current and the serial log, side by side.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Button size="lg" onClick={onBuy}>
                Order BlackBox | {usd(CATALOG.blackbox.price)} <ArrowRight size={17} />
              </Button>
              <Button variant="light" size="lg" onClick={onHow}>How it works</Button>
            </div>
            <Reassurance className="mt-5" />
          </div>
        </div>
      </div>
      <div className="relative z-10 max-w-2xl mx-auto px-6 pb-28">
        <RewindTimeline />
      </div>
    </section>
  );
}

/* ── "Works next to" strip — static, no scroll animation ──────────── */
function ToolMarquee() {
  const tools = ["STM32", "ESP32", "Raspberry Pi", "Arduino", "KiCad", "Custom PCBs", "Breadboards", "Rigol scopes", "Saleae"];
  return (
    <section className="ark-dark relative py-10 px-6 border-y" style={{ background: "var(--ark-bg-2)", borderColor: "var(--ark-line-soft)" }}>
      <div className="max-w-6xl mx-auto flex flex-wrap items-baseline gap-x-6 gap-y-2 justify-center">
        <span style={{ fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ark-faint)" }}>
          Compatible with
        </span>
        {tools.map((t) => (
          <span key={t} style={{ fontFamily: BODY, fontWeight: 400, fontSize: "0.9rem", color: "var(--ark-muted)" }}>
            {t}
          </span>
        ))}
      </div>
    </section>
  );
}

/* ── Product rows ─────────────────────────────────────────────────── */
function ProductRow({
  id,
  index,
  onExplore,
  onReserve,
}: {
  id: ProductId;
  index: number;
  onExplore: (id: ProductId) => void;
  onReserve: () => void;
}) {
  const product = PRODUCTS[id];
  const flip = index % 2 === 1;

  /* Deliberately uneven: the copy column is wider, the instrument column
     overlaps it, and each row hangs at a different height. */
  return (
    <div
      className={`grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-0 items-start ${
        flip ? "lg:pt-24" : ""
      }`}
    >
      <div className={`relative z-10 ${flip ? "lg:order-2 lg:pl-16 lg:pt-10" : "lg:pr-16"}`}>
        <h3 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(1.9rem, 3.4vw, 2.8rem)", lineHeight: 0.98, letterSpacing: "0", color: "var(--ark-ink)", marginBottom: "1rem" }}>
          {product.name}
        </h3>
        <p style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-muted)", marginBottom: "1rem" }}>{product.tagline}</p>
        <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.75, maxWidth: "34rem", marginBottom: "2rem" }}>{product.shortSummary}</p>
        <div className="flex flex-wrap gap-4">
          <Button size="lg" onClick={() => onExplore(id)}>
            Explore {product.name} <ArrowRight size={17} />
          </Button>
          <Button variant="light" size="lg" onClick={onReserve}>{product.reserveLabel}</Button>
        </div>
      </div>

      {/* The real board, photographed (cut out of our own footage), out of its box. */}
      <div className={flip ? "lg:order-1 lg:-mr-10" : "lg:-ml-10 lg:mt-4"}>
        <img
          src="/footage/board-real-1100.webp"
          srcSet="/footage/board-real-640.webp 640w, /footage/board-real-1100.webp 1100w"
          sizes="(min-width: 1024px) 40vw, 90vw"
          width={1100}
          height={1182}
          loading="lazy"
          alt="The real BlackBox Rev C board"
          className="block w-full max-w-[520px] mx-auto h-auto"
          style={{ filter: "drop-shadow(0 30px 50px rgba(0,0,0,0.65))" }}
        />
      </div>
    </div>
  );
}

function CaseRow({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="grid lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-16 items-center">
      <PageLink href={PATHS.case} onNavigate={onOpen} className="ark-focus block">
        <img src="/products/case/black-front-right-cutout.webp" alt="BlackBox Case in Stealth Black" width={1200} height={711} loading="lazy" className="block w-full h-auto" style={{ filter: "drop-shadow(0 30px 50px rgba(0,0,0,0.65))" }} />
      </PageLink>
      <div>
        <h3 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(1.9rem, 3.4vw, 2.8rem)", lineHeight: 0.98, color: "var(--ark-ink)", marginBottom: "1rem" }}>BlackBox Case</h3>
        <p style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-muted)", marginBottom: "1rem" }}>A snug two-piece case for BlackBox. {usd(CATALOG["case-black"].price)}, or {usd(CASE_WITH_BLACKBOX_PRICE)} with a BlackBox.</p>
        <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.75, maxWidth: "34rem", marginBottom: "2rem" }}>
          In Arctic White or Stealth Black. Every port, all four LEDs and the TRIGGER button still work with it on, and it's held together by BlackBox's own four mounting holes.
        </p>
        <Button size="lg" onClick={onOpen}>Explore the case <ArrowRight size={17} /></Button>
      </div>
    </div>
  );
}

function Products({ onProduct, onReserve, onCase }: { onProduct: (id: ProductId) => void; onReserve: () => void; onCase: () => void }) {
  return (
    <section id="products" className="ark-dark relative py-28 px-6 overflow-hidden" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto relative z-10">
        <Reveal className="max-w-2xl mb-20">
          <h2 className="ark-heading" style={{ marginBottom: "1.2rem" }}>
            What we make
          </h2>
          <p style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.8 }}>
            One instrument so far, and a case for it. BlackBox watches your board's power rail, serial output, and GPIO lines continuously, keeping a rolling record so you can see exactly what happened when something goes wrong.
          </p>
        </Reveal>

        <div className="flex flex-col gap-32">
          {PRODUCT_IDS.map((id, i) => (
            <ProductRow key={id} id={id} index={i} onExplore={onProduct} onReserve={onReserve} />
          ))}
          <CaseRow onOpen={onCase} />
        </div>
      </div>
    </section>
  );
}

/* ── Team ─────────────────────────────────────────────────────────── */
function Team() {
  return (
    <section id="team" className="relative py-28 px-6 overflow-hidden" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-3xl mx-auto text-center">
        <h2 className="ark-heading" style={{ marginBottom: "3.5rem" }}>
          Leadership
        </h2>
        <div className="flex flex-col items-center gap-6">
          <div className="w-28 h-28 rounded-2xl overflow-hidden" style={{ border: "1px solid var(--ark-line)" }}>
            <img src={sidakProfile} alt="Sidak Mann, Founder and CEO of Strygonia" loading="lazy" className="w-full h-full object-cover" style={{ objectPosition: "center 32%" }} />
          </div>
          <div>
            <h3 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.5rem", color: "var(--ark-ink)" }}>Sidak Mann</h3>
            <span style={{ fontFamily: BODY, fontSize: "0.82rem", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ark-signal)" }}>Founder & CEO</span>
          </div>
          <p style={{ fontFamily: BODY, fontSize: "1rem", color: "var(--ark-ink-dim)", lineHeight: 1.85, maxWidth: "34rem" }}>
            Sidak founded Strygonia to solve a problem he kept hitting firsthand: embedded failures that vanish the moment you try to reproduce them. He architected the BlackBox from board-level hardware design through firmware to the desktop replay application, owning the full stack from schematic capture to shipped product.
          </p>
          <p style={{ fontFamily: BODY, fontSize: "1rem", color: "var(--ark-ink-dim)", lineHeight: 1.85, maxWidth: "34rem" }}>
            Before Strygonia, Sidak built and led engineering teams across firmware, systems software, and product development. He brings deep technical fluency in real-time embedded systems, analog signal acquisition, and cross-platform tooling, combined with the product instinct to know what engineers actually need on their bench and the operational discipline to ship it.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ── CTA ──────────────────────────────────────────────────────────── */
function CTA({ onReserve, onContact }: { onReserve: () => void; onContact: () => void }) {
  return <FoundersEdition onReserve={onReserve} onContact={onContact} />;
}

/* ── Purchase page (cart + checkout) ─────────────────────────────── */
const FORM_LABEL_STYLE: React.CSSProperties = { fontFamily: BODY, fontSize: "0.78rem", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ark-muted)" };
const FORM_FIELD_CLASS = "ark-focus w-full rounded-lg px-4 py-3 outline-none border";
const FORM_FIELD_STYLE: React.CSSProperties = { background: "rgba(255,255,255,0.04)", borderColor: "var(--ark-line)", color: "var(--ark-ink)", fontFamily: BODY };

function CheckoutForm({ amount }: { amount: number }) {
  const stripe = useStripe();
  const elements = useElements();
  const [status, setStatus] = useState<"idle" | "processing" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setStatus("processing");
    setErrorMsg("");

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}${PATHS.purchase}` },
    });

    if (error) {
      setErrorMsg(error.message || "Payment failed.");
      setStatus("error");
    } else {
      setStatus("success");
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement options={{ layout: "tabs" }} />
      <Button
        type="submit"
        className="w-full mt-6"
        size="lg"
        disabled={!stripe || status === "processing"}
      >
        {status === "processing" ? "Processing..." : <><Lock size={14} /> Pay {usd(amount / 100)}</>}
      </Button>
      {status === "error" && (
        <div className="mt-4 rounded-lg px-4 py-3 border" style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.14)", color: "#fca5a5", fontFamily: BODY, fontSize: "0.85rem" }}>
          {errorMsg}
        </div>
      )}
    </form>
  );
}

const FIELD_ERROR_STYLE: React.CSSProperties = { fontFamily: BODY, fontSize: "0.78rem", color: "var(--ark-fault)", marginTop: "4px" };

function validate(form: { name: string; line1: string; city: string; state: string; postal_code: string; country: string }) {
  const e: Record<string, string> = {};
  const name = form.name.trim();
  if (!name || name.split(/\s+/).length < 2) e.name = "Enter your first and last name.";
  const line1 = form.line1.trim();
  if (!line1 || line1.length < 5 || !/\d/.test(line1)) e.line1 = "Enter a street address (e.g. 123 Main St).";
  const city = form.city.trim();
  if (!city || city.length < 2 || /^\d+$/.test(city)) e.city = "Enter a valid city name.";
  // State is required for US addresses only, and a ZIP wherever USPS uses ZIP codes; plenty of countries have neither.
  const country = form.country;
  const state = form.state.trim();
  if (country === "US" && state.length < 2) e.state = "Enter a state (e.g. CA).";
  const zip = form.postal_code.trim();
  if (DOMESTIC.has(country) ? !/^\d{5}(-\d{4})?$/.test(zip) : zip !== "" && !/^[A-Za-z0-9\s-]{3,10}$/.test(zip)) e.postal_code = "Enter a valid postal code.";
  if (!SHIP_COUNTRIES.includes(country)) e.country = "Choose a country.";
  return e;
}

type ShippingAddress = { name: string; line1: string; line2: string; city: string; state: string; postal_code: string; country: string };
type ShipTo = { country: string; postal_code: string };

const countryName = (code: string) => new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
// United States first, then everywhere else A to Z.
const COUNTRY_OPTIONS = SHIP_COUNTRIES.map((code) => ({ code, name: countryName(code) })).sort((a, b) => (a.code === "US" ? -1 : b.code === "US" ? 1 : a.name.localeCompare(b.name)));

function ShippingForm({ onComplete, onDraft, initial }: { onComplete: (data: ShippingAddress) => void; onDraft: (to: ShipTo) => void; initial: ShippingAddress | null }) {
  const [form, setForm] = useState(initial ?? { name: "", line1: "", line2: "", city: "", state: "", postal_code: "", country: "US" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  // The cart quotes shipping as soon as there's a country and ZIP.
  useEffect(() => onDraft({ country: form.country, postal_code: form.postal_code }), [form.country, form.postal_code]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const next = { ...form, [k]: e.target.value };
    setForm(next);
    if (touched) setErrors(validate(next));
  };

  const handleSubmit = () => {
    const e = validate(form);
    setErrors(e);
    setTouched(true);
    if (Object.keys(e).length === 0) onComplete(form);
  };

  const fieldStyle = (k: string) => errors[k] ? { ...FORM_FIELD_STYLE, borderColor: "var(--ark-fault)" } : FORM_FIELD_STYLE;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor="ship-name" style={FORM_LABEL_STYLE}>Full name</label>
        <input id="ship-name" autoComplete="name" className={FORM_FIELD_CLASS} style={fieldStyle("name")} placeholder="First and last name" value={form.name} onChange={set("name")} />
        {errors.name && <p style={FIELD_ERROR_STYLE}>{errors.name}</p>}
      </div>
      <div>
        <label htmlFor="ship-line1" style={FORM_LABEL_STYLE}>Address line 1</label>
        <input id="ship-line1" autoComplete="address-line1" className={FORM_FIELD_CLASS} style={fieldStyle("line1")} placeholder="123 Main St" value={form.line1} onChange={set("line1")} />
        {errors.line1 && <p style={FIELD_ERROR_STYLE}>{errors.line1}</p>}
      </div>
      <div>
        <label htmlFor="ship-line2" style={FORM_LABEL_STYLE}>Address line 2</label>
        <input id="ship-line2" autoComplete="address-line2" className={FORM_FIELD_CLASS} style={FORM_FIELD_STYLE} placeholder="Apt, suite, etc. (optional)" value={form.line2} onChange={set("line2")} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="ship-city" style={FORM_LABEL_STYLE}>City</label>
          <input id="ship-city" autoComplete="address-level2" className={FORM_FIELD_CLASS} style={fieldStyle("city")} placeholder="City" value={form.city} onChange={set("city")} />
          {errors.city && <p style={FIELD_ERROR_STYLE}>{errors.city}</p>}
        </div>
        <div>
          <label htmlFor="ship-state" style={FORM_LABEL_STYLE}>State / Province</label>
          <input id="ship-state" autoComplete="address-level1" className={FORM_FIELD_CLASS} style={fieldStyle("state")} placeholder="CA" value={form.state} onChange={set("state")} />
          {errors.state && <p style={FIELD_ERROR_STYLE}>{errors.state}</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="ship-postal_code" style={FORM_LABEL_STYLE}>ZIP / Postal code</label>
          <input id="ship-postal_code" autoComplete="postal-code" className={FORM_FIELD_CLASS} style={fieldStyle("postal_code")} placeholder="90210" value={form.postal_code} onChange={set("postal_code")} />
          {errors.postal_code && <p style={FIELD_ERROR_STYLE}>{errors.postal_code}</p>}
        </div>
        <div>
          <label htmlFor="ship-country" style={FORM_LABEL_STYLE}>Country</label>
          <select id="ship-country" autoComplete="country" className={FORM_FIELD_CLASS} style={fieldStyle("country")} value={form.country} onChange={set("country")}>
            {COUNTRY_OPTIONS.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
          {errors.country && <p style={FIELD_ERROR_STYLE}>{errors.country}</p>}
        </div>
      </div>
      <Button className="w-full mt-2" size="lg" onClick={handleSubmit}>
        Continue to payment <ArrowRight size={14} />
      </Button>
    </div>
  );
}

function StripeCheckout({ items, total, onDraft }: { items: CartLine[]; total: number; onDraft: (to: ShipTo) => void }) {
  const [step, setStep] = useState<"shipping" | "payment">("shipping");
  const [shipping, setShipping] = useState<ShippingAddress | null>(null);
  const [clientSecret, setClientSecret] = useState("");
  const [amount, setAmount] = useState(0);
  const [error, setError] = useState("");

  // The payment is created for one exact cart. If the cart changes, start the payment step over.
  const itemsKey = JSON.stringify(items);
  useEffect(() => {
    setClientSecret("");
    setError("");
    setStep((s) => (s === "payment" ? "shipping" : s));
  }, [itemsKey]);

  const handleShippingComplete = (data: ShippingAddress) => {
    setShipping(data);
    setStep("payment");
    fetch("/api/create-payment-intent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map(({ sku, qty }) => ({ sku, qty })),
        shipping: { name: data.name, address: { line1: data.line1, line2: data.line2, city: data.city, state: data.state, postal_code: data.postal_code, country: data.country } },
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.clientSecret) {
          setClientSecret(d.clientSecret);
          setAmount(d.amount);
        } else setError(d.error || "Could not initialize checkout.");
      })
      .catch(() => setError("Could not connect to payment server."));
  };

  return (
    <Panel className="ark-num p-7">
      <div className="flex items-center justify-between mb-5">
        <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.25rem", color: "var(--ark-ink)" }}>
          {step === "shipping" ? "Shipping" : "Payment"}
        </span>
        <span className="inline-flex items-center gap-1.5" style={{ fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--ark-muted)" }}>
          <Lock size={12} /> {step === "shipping" ? "Step 1 of 2" : "Step 2 of 2"}
        </span>
      </div>

      {step === "shipping" ? (
        <ShippingForm onComplete={handleShippingComplete} onDraft={onDraft} initial={shipping} />
      ) : error ? (
        <div className="rounded-lg px-4 py-3 border" style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.14)", color: "#fca5a5", fontFamily: BODY, fontSize: "0.85rem" }}>
          {error}
          <div className="mt-2">
            <button onClick={() => { setError(""); setStep("shipping"); }} style={{ fontFamily: BODY, fontSize: "0.78rem", color: "var(--ark-signal)", background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: "2px" }}>
              Edit address and try again
            </button>
          </div>
        </div>
      ) : clientSecret && STRIPE_KEY ? (
        <>
          {shipping && (
            <div className="mb-5 rounded-lg px-4 py-3" style={{ background: "rgba(255,255,255,0.04)", fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-ink-dim)" }}>
              <span style={{ fontWeight: 600, color: "var(--ark-ink)" }}>{shipping.name}</span>
              <br />{shipping.line1}{shipping.line2 ? `, ${shipping.line2}` : ""}
              <br />{shipping.city}, {shipping.state} {shipping.postal_code}{shipping.country !== "US" && `, ${countryName(shipping.country)}`}
              <div className="mt-2">
                <button onClick={() => { setStep("shipping"); setClientSecret(""); }} style={{ fontFamily: BODY, fontSize: "0.78rem", color: "var(--ark-signal)", background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: "2px" }}>
                  Edit address
                </button>
              </div>
            </div>
          )}
          <Elements stripe={getStripe()} options={{ clientSecret, appearance: { theme: "night", variables: { colorPrimary: "#3b82f6", colorBackground: "#161616", borderRadius: "8px" } } }}>
            <CheckoutForm amount={amount} />
          </Elements>
        </>
      ) : (
        <div className="flex items-center justify-center py-10" style={{ color: "var(--ark-muted)", fontFamily: BODY, fontSize: "0.9rem" }}>
          Loading payment form...
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {/* Stripe's official badge, from stripe.com/newsroom/brand-assets */}
        <img src="/powered-by-stripe.svg" alt="Powered by Stripe" width={190} height={43} />
        <span style={{ fontFamily: BODY, fontSize: "0.78rem", color: "var(--ark-faint)" }}>{usd(total)} USD</span>
      </div>
    </Panel>
  );
}

const listNumbers = (ns: number[]) => {
  const tags = ns.map((n) => `#${n}`);
  return tags.length < 2 ? tags.join("") : `${tags.slice(0, -1).join(", ")} and ${tags[tags.length - 1]}`;
};

function OrderConfirmation({ id, status }: { id: string; status: string }) {
  const [label, setLabel] = useState<{ numbers?: number[]; blackbox?: number; cases?: number; cap?: number } | null>(null);
  const paid = status === "succeeded";
  const processing = status === "processing";

  useEffect(() => {
    if (paid || processing) cart.clear();
    if (!paid) return;
    fetch("/api/finalize-order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentIntent: id }) })
      .then((r) => (r.ok ? r.json() : null))
      .then(setLabel, () => {});
  }, [id, paid, processing]);

  const heading = paid ? "Order confirmed" : processing ? "Payment processing" : "Payment didn't go through";
  const body = paid
    ? "Thank you. Your payment went through, and we'll be in touch about shipping."
    : processing
      ? "Your payment is processing. We'll confirm your order as soon as it clears."
      : "Your payment didn't go through, and you haven't been charged. Your cart is still here, so you can try again.";
  const numbers = label?.numbers ?? [];
  const standard = Math.max(0, (label?.blackbox ?? 0) - numbers.length);
  const cases = label?.cases ?? 0;

  return (
    <Panel className="p-7">
      {paid && <ChromeMark className="w-24 aspect-[604/412] mb-5" />}
      <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.6rem", color: "var(--ark-ink)", marginBottom: "0.8rem" }}>{heading}</h2>
      <p style={{ fontFamily: BODY, fontSize: "0.98rem", color: "var(--ark-ink-dim)", lineHeight: 1.7 }}>{body}</p>
      {numbers.length > 0 && (
        <p className="mt-5 inline-flex items-center rounded-full px-4 py-2" style={{ fontFamily: BODY, fontWeight: 600, fontSize: "0.95rem", color: "var(--ark-signal)", background: "var(--ark-signal-soft)", border: "1px solid var(--ark-signal-glow)" }}>
          You're Founder's Edition {listNumbers(numbers)} of {label?.cap ?? 10}.
        </p>
      )}
      {standard > 0 && (
        <p className="mt-4" style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink)", lineHeight: 1.6 }}>
          {numbers.length > 0
            ? `The other ${standard === 1 ? "BlackBox is a" : `${standard} BlackBoxes are`} standard edition: that order used up the last Founder's Edition units.`
            : `${standard === 1 ? "Your BlackBox is a" : `Your ${standard} BlackBoxes are`} standard edition. All 10 Founder's Edition units were already claimed.`}
        </p>
      )}
      {cases > 0 && (
        <p className="mt-4" style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>
          {cases === 1 ? "Your case is" : "Your cases are"} 3D printed to order, so allow a few extra days.
        </p>
      )}
      {paid || processing ? (
        <p className="mt-5" style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-muted)" }}>Questions about your order? Email <a href={`mailto:${STRYGONIA_EMAIL}`} className="ark-focus" style={{ color: "var(--ark-signal)" }}>{STRYGONIA_EMAIL}</a>.</p>
      ) : (
        <Button size="lg" className="mt-6" onClick={() => { window.location.href = PATHS.purchase; }}>Try again <ArrowRight size={14} /></Button>
      )}
    </Panel>
  );
}

const ICON_BTN: React.CSSProperties = { border: "1px solid var(--ark-line)", background: "transparent", color: "var(--ark-ink)", cursor: "pointer" };

function QtyStepper({ sku, qty }: { sku: Sku; qty: number }) {
  const item = CATALOG[sku];
  return (
    <div className="inline-flex items-center gap-2" role="group" aria-label={`Quantity of ${item.name}${item.variant ? `, ${item.variant}` : ""}`}>
      <button type="button" className="ark-focus ark-hit inline-flex items-center justify-center w-8 h-8 rounded-full" style={{ ...ICON_BTN, opacity: qty <= 1 ? 0.4 : 1 }} disabled={qty <= 1} onClick={() => cart.step(sku, -1)} aria-label="One fewer">
        <Minus size={14} />
      </button>
      <span aria-live="polite" style={{ fontFamily: BODY, fontWeight: 600, minWidth: "1.5rem", textAlign: "center", color: "var(--ark-ink)" }}>{qty}</span>
      <button type="button" className="ark-focus ark-hit inline-flex items-center justify-center w-8 h-8 rounded-full" style={{ ...ICON_BTN, opacity: qty >= MAX_QTY ? 0.4 : 1 }} disabled={qty >= MAX_QTY} onClick={() => cart.step(sku, 1)} aria-label="One more">
        <Plus size={14} />
      </button>
    </div>
  );
}

const SKU_ORDER = Object.keys(CATALOG) as Sku[];

/* shipping: cents, undefined until there's an address, null if we can't ship there. */
function CartPanel({ shipping }: { shipping: number | null | undefined }) {
  const { lines, subtotal, discount, has } = useCart();
  const total = subtotal - discount + (shipping ?? 0) / 100;
  const row = (label: string, value: string) => (
    <div className="flex items-baseline justify-between py-1">
      <span style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-muted)" }}>{label}</span>
      <span style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink)" }}>{value}</span>
    </div>
  );
  return (
    <Panel className="ark-num p-6">
      <ul>
        {[...lines].sort((a, b) => SKU_ORDER.indexOf(a.sku) - SKU_ORDER.indexOf(b.sku)).map(({ sku, qty }) => {
          const item = CATALOG[sku];
          return (
            <li key={sku} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4 first:pt-0 border-b last:border-b-0" style={{ borderColor: "var(--ark-line-soft)" }}>
              <img src={item.image} alt="" width={80} height={45} className="w-20 h-[45px] object-cover rounded-md flex-shrink-0" style={{ border: "1px solid var(--ark-line)" }} />
              <div className="min-w-0 flex-1">
                <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.05rem", color: "var(--ark-ink)" }}>{item.name}</div>
                <div style={{ fontFamily: BODY, fontSize: "0.82rem", color: "var(--ark-muted)" }}>{item.variant ? `${item.variant} · ` : ""}{usd(item.price)} each</div>
              </div>
              <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                <QtyStepper sku={sku} qty={qty} />
                <span style={{ fontFamily: BODY, fontWeight: 600, color: "var(--ark-ink)", minWidth: "3.5rem", textAlign: "right" }}>{usd(item.price * qty)}</span>
                <button type="button" onClick={() => cart.remove(sku)} className="ark-focus ark-hit" aria-label={`Remove ${item.name}${item.variant ? ` (${item.variant})` : ""}`} style={{ color: "var(--ark-muted)", background: "none", border: "none", cursor: "pointer", padding: 4 }}>
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-2 pt-3" style={{ borderTop: "1px solid var(--ark-line)" }}>
        {row("Subtotal", usd(subtotal))}
        {discount > 0 && row("Case with BlackBox", `-${usd(discount)}`)}
        {row("Shipping", shipping === undefined ? "Enter your address" : shipping === null ? "Not available" : shipping === 0 ? "Free" : usd(shipping / 100))}
      </div>
      <div className="mt-3 pt-3 flex items-baseline justify-between" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
        <span style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-muted)" }}>{typeof shipping === "number" ? "Total" : "Total before shipping"}</span>
        <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.5rem", color: "var(--ark-ink)" }}>{usd(total)}</span>
      </div>
      <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", marginTop: "0.4rem" }}>
        {has("blackbox") && FREE_US_SHIPPING
          ? "Free shipping in the US. Everywhere else, it's USPS postage from Phoenix, Arizona."
          : "Shipping is USPS postage from Phoenix, Arizona, worked out from your address."}
      </p>
    </Panel>
  );
}

const addCase = (c: CaseColour | null) => {
  if (c) cart.add(CASE_COLOURS[c].sku);
};

function CaseUpsell({ onCase }: { onCase: () => void }) {
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-4">
        <img src="/products/case/black-front-right.jpg" alt="" width={96} height={54} className="w-24 h-[54px] object-cover rounded-md flex-shrink-0" style={{ border: "1px solid var(--ark-line)" }} />
        <div className="min-w-0">
          <div style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.1rem", color: "var(--ark-ink)" }}>
            Add the case for {usd(CASE_WITH_BLACKBOX_PRICE)}{" "}
            <s style={{ fontFamily: BODY, fontWeight: 400, fontSize: "0.9rem", color: "var(--ark-muted)" }}>{usd(CATALOG["case-black"].price)}</s>
          </div>
          <div style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-ink-dim)", lineHeight: 1.5 }}>
            {usd(CASE_WITH_BLACKBOX_PRICE)} because it ships with your BlackBox. Every port and LED still works with it on.{" "}
            <button type="button" onClick={onCase} className="ark-focus" style={{ color: "var(--ark-signal)", textDecoration: "underline", textUnderlineOffset: "2px", background: "none", border: "none", padding: 0, cursor: "pointer" }}>See the case</button>
          </div>
        </div>
      </div>
      <div className="mt-4">
        <CaseColourPicker value={null} onChange={addCase} priceSuffix={`+${usd(CASE_WITH_BLACKBOX_PRICE)}`} />
      </div>
    </Panel>
  );
}

function EmptyCart({ onCase }: { onCase: () => void }) {
  return (
    <div className="grid sm:grid-cols-2 gap-4">
      <Panel className="p-5 flex flex-col">
        <img src={CATALOG.blackbox.image} alt="BlackBox Rev C board" width={320} height={180} className="w-full aspect-[16/9] object-cover rounded-md" style={{ border: "1px solid var(--ark-line)" }} />
        <div className="mt-4 flex items-baseline justify-between">
          <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.15rem", color: "var(--ark-ink)" }}>BlackBox</span>
          <span style={{ fontFamily: BODY, fontWeight: 600, color: "var(--ark-ink)" }}>{usd(CATALOG.blackbox.price)}</span>
        </div>
        <Button className="w-full mt-4" onClick={() => cart.add("blackbox")}>Add to cart</Button>
      </Panel>
      <Panel className="p-5">
        <img src="/products/case/black-front-right.jpg" alt="BlackBox Case in Stealth Black" width={320} height={180} className="w-full aspect-[16/9] object-cover rounded-md" style={{ border: "1px solid var(--ark-line)" }} />
        <div className="mt-4 flex items-baseline justify-between">
          <span style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.15rem", color: "var(--ark-ink)" }}>BlackBox Case</span>
          <span style={{ fontFamily: BODY, fontWeight: 600, color: "var(--ark-ink)" }}>{usd(CATALOG["case-black"].price)}</span>
        </div>
        <p style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-ink-dim)", margin: "0.3rem 0 0.8rem" }}>Or {usd(CASE_WITH_BLACKBOX_PRICE)} with a BlackBox.</p>
        <CaseColourPicker value={null} onChange={addCase} />
        <button type="button" onClick={onCase} className="ark-focus mt-3" style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-signal)", textDecoration: "underline", textUnderlineOffset: "2px", background: "none", border: "none", padding: 0, cursor: "pointer" }}>See the case</button>
      </Panel>
    </div>
  );
}

function PurchasePage({ onHome, onCase }: { onHome: () => void; onCase: () => void }) {
  const { lines, qty, subtotal, discount, count, has } = useCart();
  const hasCase = has("case-white") || has("case-black");
  const [shipTo, setShipTo] = useState<ShipTo | null>(null);
  // No quote until a ZIP is in for US addresses; the server prices the same way when the order is placed.
  // Free in the US with a BlackBox (US is the form's default country), so that shows before the ZIP.
  const shipping = freeShipping(qty, shipTo ?? { country: "US" })
    ? 0
    : !shipTo || (DOMESTIC.has(shipTo.country) && !/^\d{5}/.test(shipTo.postal_code.trim()))
      ? undefined
      : quoteShipping(qty, shipTo)?.cents ?? null;
  // Stripe redirects back here after payment with ?payment_intent=…&redirect_status=…
  const [returned] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const id = q.get("payment_intent");
    return id ? { id, status: q.get("redirect_status") ?? "" } : null;
  });
  const [nuke, setNuke] = useState(false);

  useEffect(() => {
    let buf = "";
    const onKey = (e: KeyboardEvent) => {
      // Physical key, so Shift doesn't add "shift" to the buffer or turn 1 into "!".
      const ch = e.code.startsWith("Key") ? e.code.slice(3) : e.code.startsWith("Digit") ? e.code.slice(5) : "";
      if (!ch) return;
      buf = (buf + ch.toLowerCase()).slice(-9);
      if (buf.endsWith("destroy1")) setNuke(true);
      if (buf.endsWith("lazyjones")) window.open("https://c64.krissz.hu/lazy-jones/play-online/", "_blank");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-10 items-start">
          <Reveal>
            <h1 className="ark-title">
              Order
            </h1>
            {!returned && (
              <p style={{ fontFamily: BODY, fontSize: "1.05rem", color: "var(--ark-ink-dim)", lineHeight: 1.8, maxWidth: "36rem" }}>
                {count ? "Review your cart, then check out securely with Stripe." : "Your cart is empty. Add something to get started."}
              </p>
            )}
            {!returned &&
              (count ? (
                <div className="mt-8 grid gap-5 max-w-xl">
                  <CartPanel shipping={shipping} />
                  {has("blackbox") && !hasCase && <CaseUpsell onCase={onCase} />}
                  {hasCase && (
                    <p className="inline-flex items-center gap-2" style={{ fontFamily: BODY, fontSize: "0.88rem", color: "var(--ark-muted)" }}>
                      <Package size={15} /> Cases are 3D printed to order, so allow a few extra days.
                    </p>
                  )}
                  {has("blackbox") && <FoundersEdition compact />}
                </div>
              ) : (
                <div className="mt-8 max-w-xl">
                  <EmptyCart onCase={onCase} />
                </div>
              ))}
          </Reveal>

          <Reveal delay={0.1}>
            {returned ? <OrderConfirmation id={returned.id} status={returned.status} /> : count > 0 ? <StripeCheckout items={lines} total={subtotal - discount + (shipping ?? 0) / 100} onDraft={setShipTo} /> : null}
          </Reveal>
        </div>
      </div>
      {nuke && (
        <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999, animation: "ark-pulse 1.9s ease-in-out infinite" }}>
          <a href="https://destroy.spritefusion.com/?from=badge" target="_blank" rel="noopener noreferrer">
            <img src="https://destroy.spritefusion.com/badge.svg" alt="Destroy this website" width={180} height={40} />
          </a>
        </div>
      )}
    </main>
  );
}

/* `required` counts "   " as filled. Clear blank fields so the browser's own
   "Please fill out this field" prompt shows instead of sending an empty message. */
function rejectBlankRequired(form: HTMLFormElement) {
  for (const el of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[required]")) {
    if (!el.value.trim()) {
      el.value = "";
      el.reportValidity();
      return true;
    }
  }
  return false;
}

/* ── Contact page ─────────────────────────────────────────────────── */
function ContactPage({ onHome }: { onHome: () => void }) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const fields = [
    ["name", "Full name", "Your name", "text", true],
    ["email", "Email", "you@example.com", "email", true],
    ["company", "Company / team", "Organization or handle", "text", false],
    ["subject", "Subject", "Partnership, support, press...", "text", false],
  ] as const;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rejectBlankRequired(event.currentTarget)) return;
    setStatus("submitting");
    setErrorMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]));
    try {
      await submitForm("contact", fields);
      setStatus("success");
      form.reset();
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : `Something went wrong. Email ${STRYGONIA_EMAIL} directly.`);
    }
  };

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-10 items-start">
          <Reveal>
            <h1 className="ark-title">
              Get in touch
            </h1>
            <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.8, maxWidth: "34rem", marginTop: "1.4rem" }}>
              Questions about BlackBox, partnership inquiries, or anything else. Send us a message and we'll reply within a day.
            </p>
            <Panel className="mt-8 p-6 max-w-md">
              <p style={{ ...FORM_LABEL_STYLE, marginBottom: "0.6rem" }}>Direct email</p>
              <a href={`mailto:${STRYGONIA_EMAIL}`} className="ark-focus" style={{ fontFamily: BODY, fontSize: "1rem", color: "var(--ark-signal)", textDecoration: "none" }}>{STRYGONIA_EMAIL}</a>
            </Panel>
            <Panel className="mt-4 p-6 max-w-md">
              <p style={{ ...FORM_LABEL_STYLE, marginBottom: "0.75rem" }}>Community</p>
              <SocialLinkButtons />
            </Panel>
          </Reveal>

          <Reveal delay={0.1}>
            <Panel className="p-7">
              <form className="grid gap-4" onSubmit={handleSubmit}>
                {HONEYPOT}
                <div className="grid sm:grid-cols-2 gap-4">
                  {fields.map(([name, label, placeholder, type, required]) => (
                    <label key={name} className={`grid gap-2 ${name === "subject" ? "sm:col-span-2" : ""}`}>
                      <span style={FORM_LABEL_STYLE}>{label}</span>
                      <input name={name} type={type} required={required} placeholder={placeholder} className={FORM_FIELD_CLASS} style={FORM_FIELD_STYLE} />
                    </label>
                  ))}
                </div>
                <label className="grid gap-2">
                  <span style={FORM_LABEL_STYLE}>Message</span>
                  <textarea name="message" required placeholder="Tell us what you're working on and how we can help." className={`${FORM_FIELD_CLASS} min-h-32 resize-none`} style={FORM_FIELD_STYLE} />
                </label>
                <Button type="submit" disabled={status === "submitting"} className="w-full mt-2">
                  {status === "submitting" ? "Sending..." : "Send message"} {status !== "submitting" && <ArrowRight size={14} />}
                </Button>
                {status === "success" && (
                  <div className="rounded-lg px-4 py-3 border" style={{ background: "rgba(37,99,235,0.06)", borderColor: "rgba(37,99,235,0.18)", color: "var(--ark-signal)", fontFamily: BODY }}>Thanks for reaching out. We'll reply to your email soon.</div>
                )}
                {status === "error" && (
                  <div className="rounded-lg px-4 py-3 border" style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.14)", color: "#fca5a5", fontFamily: BODY }}>{errorMessage}</div>
                )}
                <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-faint)", lineHeight: 1.6 }}>You can email us at {STRYGONIA_EMAIL}</p>
              </form>
            </Panel>
          </Reveal>
        </div>
      </div>
    </main>
  );
}

/* ── Careers page ─────────────────────────────────────────────────── */
function CareersPage({ onHome }: { onHome: () => void }) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const fields = [
    ["name", "Full name", "Your name", "text", true],
    ["email", "Email", "you@example.com", "email", true],
    ["role", "Role of interest", "Firmware, mechanical, software...", "text", false],
  ] as const;
  const openRoles = ["Embedded firmware (STM32, C)", "Desktop software (Qt / C++, Python)", "Mechanical & CAD (enclosures, airflow)", "Community & builder relations"];

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rejectBlankRequired(event.currentTarget)) return;
    setStatus("submitting");
    setErrorMessage("");
    const form = event.currentTarget;
    const fields = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value)]));
    try {
      await submitForm("careers", fields);
      setStatus("success");
      form.reset();
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : `Something went wrong. Email ${STRYGONIA_EMAIL} directly.`);
    }
  };

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-10 items-start">
          <Reveal>
            <h1 className="ark-title">
              Work with us
            </h1>
            <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.8, maxWidth: "34rem", marginTop: "1.4rem" }}>
              We're a small team in the early stages. If you're good at any of the things listed below and want to work on bench instruments, reach out.
            </p>
            <Panel className="mt-8 p-6 max-w-md">
              <span style={{ ...FORM_LABEL_STYLE, display: "block", marginBottom: "0.75rem" }}>Open focus areas</span>
              <ul className="grid gap-2.5">
                {openRoles.map((r) => (
                  <li key={r} style={{ fontFamily: BODY, fontSize: "0.92rem", color: "var(--ark-ink-dim)" }}>{r}</li>
                ))}
              </ul>
            </Panel>
          </Reveal>

          <Reveal delay={0.1}>
            <Panel className="p-7">
              <form className="grid gap-4" onSubmit={handleSubmit}>
                {HONEYPOT}
                <div className="grid sm:grid-cols-2 gap-4">
                  {fields.map(([name, label, placeholder, type, required]) => (
                    <label key={name} className={`grid gap-2 ${name === "role" ? "sm:col-span-2" : ""}`}>
                      <span style={FORM_LABEL_STYLE}>{label}</span>
                      <input name={name} type={type} required={required} placeholder={placeholder} className={FORM_FIELD_CLASS} style={FORM_FIELD_STYLE} />
                    </label>
                  ))}
                </div>
                <label className="grid gap-2">
                  <span style={FORM_LABEL_STYLE}>Experience</span>
                  <textarea name="experience" required placeholder="Relevant work, projects, or skills you'd bring to Strygonia." className={`${FORM_FIELD_CLASS} min-h-28 resize-none`} style={FORM_FIELD_STYLE} />
                </label>
                <label className="grid gap-2">
                  <span style={FORM_LABEL_STYLE}>Why Strygonia</span>
                  <textarea name="why_join" required placeholder="What draws you here and what do you want to help build?" className={`${FORM_FIELD_CLASS} min-h-28 resize-none`} style={FORM_FIELD_STYLE} />
                </label>
                <Button type="submit" disabled={status === "submitting"} className="w-full mt-2">
                  {status === "submitting" ? "Sending..." : "Send application"} {status !== "submitting" && <ArrowRight size={14} />}
                </Button>
                {status === "success" && (
                  <div className="rounded-lg px-4 py-3 border" style={{ background: "rgba(37,99,235,0.06)", borderColor: "rgba(37,99,235,0.18)", color: "var(--ark-signal)", fontFamily: BODY }}>Thanks for applying. We'll review and get back to you soon.</div>
                )}
                {status === "error" && (
                  <div className="rounded-lg px-4 py-3 border" style={{ background: "rgba(255,255,255,0.06)", borderColor: "rgba(255,255,255,0.14)", color: "#fca5a5", fontFamily: BODY }}>{errorMessage}</div>
                )}
                <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-faint)", lineHeight: 1.6 }}>You can email us at {STRYGONIA_EMAIL}</p>
              </form>
            </Panel>
          </Reveal>
        </div>
      </div>
    </main>
  );
}

/* ── Specs page (BlackBox reference) ──────────────────────────────── */
function SpecsPage({ onHome, onReserve }: { onHome: () => void; onReserve: () => void }) {
  const materials = [
    ["Processor", "STM32H743, a 480 MHz ARM Cortex-M7 that does nothing but record."],
    ["Power rails", "Two rails and one aux input, 0 to 25 V, sampled 20,000 times a second. Every millisecond keeps its minimum, maximum and average, so a 50 µs dip still shows."],
    ["Current", "INA226 with a 10 mΩ shunt on the power pass-through: 0.25 mA resolution, up to ±8 A."],
    ["Serial and pins", "Two listen-only serial inputs that find the baud rate on their own, from 1,200 to 3,000,000. Four digital inputs and reset, every edge timed to the microsecond."],
    ["Storage", "A microSD card written as a ring, so it always holds the newest history: about 40 hours on 4 GB. Safe to pull out while recording."],
    ["Power & link", "One USB-C cable for power and data: live view, rewind and firmware updates."],
    ["Case", "Sold separately: the BlackBox Case, 3D printed to order in Arctic White or Stealth Black."],
  ];
  const targets = [
    ["RAIL1, RAIL2 (red, orange)", "Power rails, 0 to 25 V"],
    ["AUX (yellow)", "Any other voltage, 0 to 25 V"],
    ["TX (green)", "Your board's TX: everything it prints"],
    ["RX (blue)", "Your board's RX: everything it receives"],
    ["RST (white)", "Reset: every reset, and how long it lasted"],
    ["G1 to G4", "Any digital pins: every edge, to the microsecond"],
    ["PWR THRU", "Your board's power, through BlackBox: current"],
    ["GND (black)", "Ground"],
  ];
  const roadmap = [
    { phase: "Phase 1", status: "Done", detail: "Custom PCB with universal pin header. Voltage, current, and UART recording to SD card." },
    { phase: "Phase 2", status: "Done", detail: "BlackBox Desktop App over USB-C: timeline, graphs, event markers, zoom, search." },
    { phase: "Phase 3", status: "In testing", detail: "GPIO recording, reset detection, trigger events, refined harness." },
    { phase: "Phase 4", status: "Next", detail: "Improved enclosure, expanded harness kit, field testing across breadboard, Pi, and PCB." },
  ];
  const stack = [["PCB design", "KiCad"], ["Firmware", "C · STM32 HAL, TinyUSB, FatFs"], ["BlackBox Desktop App", "Electron · React"], ["Prototyping", "Python"], ["Version control", "GitHub"]];

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <Reveal className="max-w-3xl mb-12">
          <h1 className="ark-title">
            Specifications
          </h1>
          <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.8 }}>
            What's in BlackBox V1, and what's coming next.
          </p>
        </Reveal>

        <div className="grid lg:grid-cols-2 gap-6">
          <Reveal>
            <Panel className="p-7">
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.2rem" }}>What's inside</h2>
              <div className="grid gap-0 divide-y" style={{ borderColor: "var(--ark-line-soft)" }}>
                {materials.map(([label, desc]) => (
                  <div key={label} className="grid sm:grid-cols-[0.7fr_1.3fr] gap-2 sm:gap-4 py-3.5 first:pt-0 items-baseline" style={{ borderColor: "var(--ark-line-soft)" }}>
                    <span style={{ fontFamily: BODY, fontSize: "0.8rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--ark-signal)" }}>{label}</span>
                    <span style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-ink-dim)", lineHeight: 1.6 }}>{desc}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </Reveal>

          <div className="grid gap-6">
            <Reveal delay={0.06}>
              <Panel className="p-7">
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.2rem" }}>What each lead does</h2>
                <div className="grid gap-0 divide-y" style={{ borderColor: "var(--ark-line-soft)" }}>
                  {targets.map(([conn, note]) => (
                    <div key={conn} className="flex justify-between gap-3 py-2.5 first:pt-0" style={{ borderColor: "var(--ark-line-soft)" }}>
                      <span style={{ fontFamily: BODY, fontSize: "0.88rem", color: "var(--ark-ink-dim)" }}>{conn}</span>
                      <span style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-faint)" }}>{note}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            </Reveal>
            <Reveal delay={0.12}>
              <Panel className="p-7">
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.2rem" }}>Software stack</h2>
                <div className="flex flex-wrap gap-2">
                  {stack.map(([k, v]) => (
                    <span key={k} className="inline-flex items-baseline gap-2 px-3 py-1.5 rounded-md" style={{ border: "1px solid var(--ark-line-soft)", background: "var(--ark-bg-2)" }}>
                      <span style={{ fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, color: "var(--ark-faint)" }}>{k}</span>
                      <span style={{ fontFamily: BODY, fontSize: "0.88rem", color: "var(--ark-ink)" }}>{v}</span>
                    </span>
                  ))}
                </div>
              </Panel>
            </Reveal>
          </div>
        </div>

        <Reveal className="mt-6">
          <Panel className="p-7">
            <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.4rem" }}>Development roadmap</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {roadmap.map((r) => (
                <div key={r.phase} className="p-5 rounded-lg" style={{ background: "var(--ark-bg-2)", border: "1px solid var(--ark-line-soft)" }}>
                  <div style={{ fontFamily: BODY, fontSize: "0.82rem", fontWeight: 600, letterSpacing: "0.04em", color: "var(--ark-signal)", marginBottom: "0.6rem" }}>{r.phase} · {r.status}</div>
                  <p style={{ fontFamily: BODY, fontSize: "0.85rem", color: "var(--ark-ink-dim)", lineHeight: 1.7 }}>{r.detail}</p>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>

        <div className="mt-8">
          <Button size="lg" onClick={onReserve}>Purchase a BlackBox <ArrowRight size={14} /></Button>
        </div>
      </div>
    </main>
  );
}

/* ── Legal ────────────────────────────────────────────────────────── */
/* ── Downloads ────────────────────────────────────────────────────── */
const APP_VERSION = "v6";
const FIRMWARE_VERSION = "1.0.1";
const FIRMWARE_BETA = true; // set to false once the firmware has passed every bench test (rails, inputs, UARTs, calibration)
const APP_RELEASE_URL = "https://github.com/stubbyfowl/strygonia-website/releases/download/app-v6";

type AppPlatform = "mac-arm64" | "mac-x64" | "windows" | "linux" | "linux-appimage";

const APP_DOWNLOADS: { id: AppPlatform; button: string; name: string; detail: string; file: string; size: string; sha256: string }[] = [
  { id: "mac-arm64", button: "Download for Mac (Apple silicon)", name: "Mac, Apple silicon", detail: "M1 and newer, macOS 13 or later", file: "BlackBox-App-v6-Mac-Apple-Silicon.dmg", size: "133 MB", sha256: "0c02834cdc5af623606409e9f12966fffa3e0bb65dfbe5e5756db14d903da193" },
  { id: "mac-x64", button: "Download for Mac (Intel)", name: "Mac, Intel", detail: "macOS 13 or later", file: "BlackBox-App-v6-Mac-Intel.dmg", size: "139 MB", sha256: "2059d5fc4c50d39a197dea185af13137aead9991f1d5ef425ab358896b411c8e" },
  { id: "windows", button: "Download for Windows", name: "Windows", detail: "Windows 10 and 11, 64-bit", file: "BlackBox-App-v6-Windows.exe", size: "116 MB", sha256: "d9ea2f45ef9fb5f33f2437e6f1daebf983b9fd5cf306a108e147079b2b949cc7" },
  { id: "linux", button: "Download for Linux (.deb)", name: "Linux, .deb", detail: "Ubuntu, Debian, Mint and Pop!_OS, 64-bit", file: "BlackBox-App-v6-Linux.deb", size: "104 MB", sha256: "6334225b727d1b68db14d00c58cb39ea91890b5791387f9ee5c685d621862c67" },
  { id: "linux-appimage", button: "Download for Linux (AppImage)", name: "Other Linux", detail: "64-bit AppImage", file: "BlackBox-App-v6-Linux.AppImage", size: "131 MB", sha256: "3d9e4f9d5d7180778ef4b346c7628de07679b1014ea1bc0b1316f5d9addf11d1" },
];

const FIRMWARE_FILE = { file: "blackbox-firmware-1.0.1.bin", size: "96 KB", sha256: "9468620b3461ee5e5c89e22a6bcf3210e22acc333787e8604a6a1daf63305fd7" };

const CHECKSUMS: [file: string, sha256: string][] = [
  ...APP_DOWNLOADS.map((d): [string, string] => [d.file, d.sha256]),
  [FIRMWARE_FILE.file, FIRMWARE_FILE.sha256],
  ["99-blackbox.rules", "1a778f2abb0a89cc384cee1050fa1435cd12b7956dcd1cd26446ccfe9a204202"],
];

/* Every download gets the same full-width blue pill; labels wrap on phones instead of overflowing. */
const DOWNLOAD_BTN = cn(buttonVariants({ size: "lg" }), "ark-pill w-full h-auto min-h-14 py-3 px-6 whitespace-normal text-center leading-snug");

/* Browsers report every Mac as "Intel", so Macs default to Apple silicon (what Apple has sold
   since 2020); Chromium's high-entropy hints correct that for Intel Macs below. */
function guessPlatform(): AppPlatform | null {
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod|CrOS/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return null;
  if (/Windows/.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/.test(ua)) return "mac-arm64";
  if (/Linux|X11/.test(ua)) return "linux";
  return null;
}

const SMALL_LABEL: React.CSSProperties = { fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--ark-faint)" };
const SUBHEAD: React.CSSProperties = { fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.15rem", color: "var(--ark-ink)", marginBottom: "0.6rem" };
const NOTE: React.CSSProperties = { fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-ink-dim)", lineHeight: 1.7 };
const TEXT_LINK: React.CSSProperties = { fontFamily: BODY, color: "var(--ark-signal)", textDecoration: "underline", textUnderlineOffset: "2px" };

function Cmd({ children }: { children: string }) {
  return (
    // pre-wrap + anywhere: long commands wrap on phones instead of widening the grid column.
    <code className="block rounded-md px-3 py-2 my-2" style={{ fontFamily: "var(--ark-mono)", fontSize: "0.76rem", lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: "var(--ark-bg-2)", border: "1px solid var(--ark-line-soft)", color: "var(--ark-ink)" }}>
      {children}
    </code>
  );
}

function DownloadsPage({ onHome, onReserve }: { onHome: () => void; onReserve: () => void }) {
  const [platform, setPlatform] = useState(guessPlatform);

  useEffect(() => {
    const uaData = (navigator as Navigator & { userAgentData?: { getHighEntropyValues(hints: string[]): Promise<{ architecture?: string }> } }).userAgentData;
    if (platform !== "mac-arm64" || !uaData) return;
    uaData.getHighEntropyValues(["architecture"]).then((v) => { if (v.architecture === "x86") setPlatform("mac-x64"); }, () => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const primary = APP_DOWNLOADS.find((d) => d.id === platform);
  const ordered = primary ? [primary, ...APP_DOWNLOADS.filter((d) => d !== primary)] : APP_DOWNLOADS;

  const screenshots = [
    ["1-welcome.png", "Welcome screen", "The welcome screen, where you connect a BlackBox or try the demo"],
    ["2-device.png", "Live device view", "The Device view: live power rails, board current, inputs and the serial console"],
    ["4-settings-light.png", "Settings, light mode", "Settings in light mode: names, alerts and firmware updates"],
  ];

  const appNotes = [
    "New in v6: works with real BlackBox boards. Fixes from bringing up the first boards: the app finds BlackBox and connects by itself, and reads its status correctly.",
    "Since v5: you choose where recordings are kept. The first time one is saved, BlackBox asks for a folder (Documents is suggested). The Recordings screen shows it, opens it, and can move it.",
    "For Mac (Apple silicon and Intel), Windows, and Linux (.deb and AppImage).",
    "Device view: live power rails, board current, the four inputs, reset and the serial console, with a plain-language \"What happened\" feed.",
    "Rewind pulls the last 1 to 60 minutes off the SD card. Mark this moment drops a marker.",
    "Timeline: every signal on one clock. Jump between events, zoom, scrub, and export to CSV.",
    "Recordings: every rewind is saved to your recordings folder, and a BlackBox SD card opens straight in the app.",
    "Settings: name your rails and inputs, choose what counts as a problem, update firmware, and pick light or dark.",
    "Try the demo works without any hardware.",
  ];
  const firmwareNotes = [
    "New in 1.0.1, from testing the first real boards: records on SD cards that already hold files (it used to need an empty card), SD problems now say exactly what went wrong, and a normal power-up no longer shows as a brown-out.",
    "1.0.0 was the first release for BlackBox Rev C.",
    "Records two power rails, AUX, board current, two serial ports (baud rate detected automatically), four GPIO and reset to the microSD card, all the time.",
    "Flags dips and surges, overcurrent, resets, stopped heartbeats, and serial lines with words like panic, error or watchdog.",
    "Safe to pull the card or the power while recording: at most the last half second is lost.",
    "Press the button to drop a marker. Hold it for 5 seconds for update mode.",
  ];

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-6xl mx-auto">
        <Reveal className="max-w-3xl mb-12">
          <h1 className="ark-title">
            Downloads
          </h1>
          <p style={{ fontFamily: BODY, fontSize: "1.02rem", color: "var(--ark-ink-dim)", lineHeight: 1.8 }}>
            The BlackBox Desktop App and firmware. Both are free. No BlackBox yet? Open the app and choose Try the demo to see it work without any hardware.
          </p>
        </Reveal>

        <Reveal>
          <div className="pt-10" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
            <div className="grid lg:grid-cols-[0.85fr_1.15fr] gap-8 items-start">
              <div>
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: "clamp(2.2rem, 4.2vw, 3.2rem)", lineHeight: 1, letterSpacing: "-0.01em", color: "var(--ark-ink)", marginBottom: "1rem" }}>BlackBox Desktop App</h2>
                <p style={{ ...NOTE, fontSize: "0.95rem", marginBottom: "1.5rem" }}>
                  See what your board is doing live, then rewind to the moment it failed. Every rewind is kept as a recording you can open later, and the app reads the BlackBox SD card directly, so long stretches of history open straight from the card.
                </p>

                {!primary && <p style={{ ...NOTE, marginBottom: "1.2rem" }}>BlackBox runs on Mac, Windows and Linux. Open this page on your computer, or pick a download below.</p>}
                <div className="grid gap-4">
                  {ordered.map((d) => (
                    <div key={d.id}>
                      <a href={`${APP_RELEASE_URL}/${d.file}`} className={DOWNLOAD_BTN} style={{ fontFamily: BODY, textDecoration: "none" }}>
                        <Download size={18} /> {d.button}
                      </a>
                      <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", marginTop: "0.45rem", textAlign: "center" }}>
                        {d === primary && <span style={{ color: "var(--ark-signal)", fontWeight: 600 }}>Best match for this computer · </span>}
                        {APP_VERSION} · {d.size} · {d.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <figure>
                <img src="/downloads/screenshots/3-timeline.png" width={2720} height={1760} alt="The BlackBox timeline: power rails, board current and the serial log lined up on one clock, rewound to the moment the board failed" className="block w-full h-auto rounded-lg" style={{ border: "1px solid var(--ark-line)" }} />
                <figcaption style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", marginTop: "0.6rem" }}>The timeline: every signal on one clock, rewound to the moment the board failed.</figcaption>
              </figure>
            </div>
          </div>
        </Reveal>

        <Reveal className="mt-6">
          <div className="grid sm:grid-cols-3 gap-4">
            {screenshots.map(([file, caption, alt]) => (
              <figure key={file}>
                <img src={`/downloads/screenshots/${file}`} width={2720} height={1760} loading="lazy" alt={alt} className="block w-full h-auto rounded-lg" style={{ border: "1px solid var(--ark-line)" }} />
                <figcaption style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", marginTop: "0.5rem" }}>{caption}</figcaption>
              </figure>
            ))}
          </div>
        </Reveal>

        <Reveal className="mt-6">
          <Panel className="p-7">
            <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)" }}>No BlackBox yet?</h2>
            <p className="mt-2 max-w-2xl" style={{ fontFamily: BODY, fontSize: "0.98rem", color: "var(--ark-ink-dim)", lineHeight: 1.7 }}>
              Open the app and choose Try the demo to see a real recording. When you want it watching your own board, it's {usd(CATALOG.blackbox.price)} with free US shipping.
            </p>
            <OrderCTA onOrder={onReserve} className="mt-6" />
          </Panel>
        </Reveal>

        <Reveal className="mt-6">
          <Panel className="p-7">
            <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.4rem" }}>Installing</h2>
            <div className="grid lg:grid-cols-3 gap-8">
              <div>
                <h3 style={SUBHEAD}>Mac</h3>
                <p style={NOTE}>Open the .dmg and drag BlackBox into Applications. The first time you open it, macOS says it "can't be opened because Apple cannot check it". Open System Settings &gt; Privacy &amp; Security and click Open Anyway. You only need to do this once.</p>
              </div>
              <div>
                <h3 style={SUBHEAD}>Windows</h3>
                <p style={NOTE}>Run the installer. Until the app is code-signed, Windows may show "Windows protected your PC". Click More info, then Run anyway.</p>
              </div>
              <div>
                <h3 style={SUBHEAD}>Linux</h3>
                <p style={NOTE}>On Ubuntu, Debian, Mint or Pop!_OS, double-click the .deb to install it. No Terminal needed: it also sets up USB access for BlackBox.</p>
                <p style={{ ...NOTE, marginTop: "0.9rem" }}>On other Linux, use the AppImage: right-click it, open Properties, tick "Allow executing as program", then double-click it. So the app can see BlackBox without root, install the USB rule, then unplug BlackBox and plug it back in:
                </p>
                <a href="/downloads/99-blackbox.rules" download className={cn(buttonVariants(), "ark-pill w-full mt-3")} style={{ fontFamily: BODY, textDecoration: "none" }}>
                  <Download size={15} /> Download USB rule
                </a>
                <Cmd>{"sudo cp 99-blackbox.rules /etc/udev/rules.d/ && sudo udevadm control --reload"}</Cmd>
                <p style={{ ...NOTE, fontSize: "0.84rem" }}>If the AppImage won't start, install FUSE 2 (usually a package called fuse2 or libfuse2).</p>
              </div>
            </div>
          </Panel>
        </Reveal>

        <div className="grid lg:grid-cols-2 gap-6 mt-6">
          <Reveal>
            <Panel className="p-7 h-full">
              <div className="flex items-center gap-3 mb-3">
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)" }}>Firmware</h2>
                {FIRMWARE_BETA && <Badge variant="outline" className="text-[0.72rem] tracking-[0.06em] uppercase font-semibold" style={{ fontFamily: BODY }}>Beta</Badge>}
              </div>
              <p style={{ ...NOTE, marginBottom: "1.2rem" }}>
                Firmware {FIRMWARE_VERSION} for BlackBox Rev C.{FIRMWARE_BETA && " It's in beta while we finish testing it on real boards."}
              </p>
              <a href={`/downloads/${FIRMWARE_FILE.file}`} download className={DOWNLOAD_BTN} style={{ fontFamily: BODY, textDecoration: "none" }}>
                <Download size={18} /> Download firmware {FIRMWARE_VERSION}
              </a>
              <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", marginTop: "0.45rem", textAlign: "center" }}>{FIRMWARE_FILE.file} · {FIRMWARE_FILE.size}</p>

              <h3 style={{ ...SUBHEAD, marginTop: "1.6rem" }}>How to update</h3>
              <p style={NOTE}>The easiest way is in the app: Settings &gt; Firmware &gt; Update… It uses dfu-util, so install that first.</p>
              <div className="grid sm:grid-cols-2 gap-x-4">
                <div><span style={SMALL_LABEL}>Mac</span><Cmd>brew install dfu-util</Cmd></div>
                <div><span style={SMALL_LABEL}>Linux</span><Cmd>sudo apt install dfu-util</Cmd></div>
              </div>
              <p style={NOTE}>Holding the button on BlackBox for 5 seconds also puts it into update mode.</p>
              <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-muted)", lineHeight: 1.6, marginTop: "1rem" }}>
                On Windows, firmware updates also need the STM32 DFU driver: open <a href="https://zadig.akeo.ie/" target="_blank" rel="noopener noreferrer" className="ark-focus" style={TEXT_LINK}>Zadig</a> with BlackBox in update mode and install WinUSB for it.
              </p>
            </Panel>
          </Reveal>

          <Reveal delay={0.06}>
            <Panel className="p-7 h-full">
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.4rem", color: "var(--ark-ink)", marginBottom: "1.2rem" }}>Release notes</h2>
              {[[`BlackBox Desktop App ${APP_VERSION}`, appNotes], [`Firmware ${FIRMWARE_VERSION}${FIRMWARE_BETA ? " (beta)" : ""}`, firmwareNotes]].map(([title, notes]) => (
                <div key={title as string} className="mb-6 last:mb-0">
                  <h3 style={SUBHEAD}>{title}</h3>
                  <ul className="grid gap-2.5">
                    {(notes as string[]).map((n) => (
                      <li key={n} className="pl-4" style={{ ...NOTE, fontSize: "0.88rem", borderLeft: "2px solid var(--ark-line)" }}>{n}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </Panel>
          </Reveal>
        </div>

        <div className="mt-8">
          <Button size="lg" onClick={onReserve}>Purchase a BlackBox <ArrowRight size={14} /></Button>
        </div>

        <section aria-label="SHA-256 checksums" className="mt-20 pt-4" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
          <p style={{ fontFamily: BODY, fontSize: "0.62rem", color: "var(--ark-faint)", marginBottom: "0.3rem" }}>
            SHA-256 checksums ·{" "}
            <a href="/downloads/SHA256SUMS.txt" download className="ark-focus" style={{ color: "var(--ark-muted)", textDecoration: "underline", textUnderlineOffset: "2px" }}>SHA256SUMS.txt</a>
          </p>
          <div style={{ fontFamily: "var(--ark-mono)", fontSize: "0.58rem", lineHeight: 1.7, color: "var(--ark-faint)", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {CHECKSUMS.map(([file, hash]) => <div key={file}>{hash}  {file}</div>)}
          </div>
        </section>
      </div>
    </main>
  );
}

function LegalPage({ type, onHome, a11y, onToggleA11y }: { type: "privacy" | "terms" | "accessibility" | "returns"; onHome: () => void; a11y: boolean; onToggleA11y: () => void }) {
  const isPrivacy = type === "privacy";
  const isAccessibility = type === "accessibility";
  const isReturns = type === "returns";
  const sections = isPrivacy
    ? PRIVACY_POLICY_SECTIONS
    : isAccessibility
      ? ACCESSIBILITY_SECTIONS
      : isReturns
        ? [
          { title: "All sales are final", body: "We don't accept returns or exchanges, and we don't refund orders for a change of mind, an item ordered by mistake, or an item you no longer need. This covers BlackBox, the BlackBox Case, and shipping. Please check your cart before you pay." },
          { title: "Damaged or wrong item", body: "If your order arrives damaged, or we sent you the wrong item, email contact@strygonia.com within 7 days of delivery with your name, what you ordered, and a photo. We'll repair or replace it at no cost to you." },
          { title: "Questions", body: "Not sure BlackBox will work with your setup? Email contact@strygonia.com before you order and we'll help you check." },
        ]
        : [
        { title: "Use of the site", body: "This site describes Strygonia products and lets you buy them. Specifications and features can change between hardware revisions." },
        { title: "Orders and payment", body: `Prices are in US dollars. Orders with a BlackBox ship free within the US. Other orders, and orders to other countries, pay USPS postage from Phoenix, Arizona, worked out from your address at checkout. The BlackBox Case is $25 on its own, or $10 when ordered with a BlackBox (one case per BlackBox). Payments are processed by Stripe: your card details go straight to Stripe, and we never see or store them. Your order is placed once your payment goes through, and we'll be in touch about shipping.` },
        { title: "Founder's Edition", body: "The first 10 BlackBox units paid for are the Founder's Edition, numbered in the order payments go through. Every unit after that is the standard edition at the same price. BlackBox Case orders don't count toward the 10." },
        { title: "Returns", body: "All sales are final. If your order arrives damaged, or we sent the wrong item, we'll repair or replace it. The full Return Policy is at strygonia.com/returns." },
        { title: "Software and firmware", body: "The BlackBox Desktop App and BlackBox firmware are free to download at strygonia.com/downloads. Firmware marked beta is still being tested on real boards." },
        { title: "Site content", body: "Strygonia names, graphics, product concepts, and site assets are presented for Strygonia and may not be reused as a competing product identity without permission." },
      ];

  return (
    <main className="ark-screen relative min-h-screen px-6 pt-36 lg:pt-44 pb-24" style={{ background: "var(--ark-bg)" }}>
      <div className="max-w-4xl mx-auto">
        <div>
          <h1 className="ark-title">
            {isPrivacy ? "Privacy Policy" : isAccessibility ? "Accessibility Statement" : isReturns ? "Return Policy" : "Terms of Service"}
          </h1>
          <p style={{ fontFamily: BODY, fontSize: "0.95rem", color: "var(--ark-ink-dim)", lineHeight: 1.75, maxWidth: "42rem", marginBottom: "2rem" }}>
            Last updated {isPrivacy ? PRIVACY_POLICY_LAST_UPDATED : isAccessibility ? ACCESSIBILITY_LAST_UPDATED : "December 9, 2026"}.
            {isPrivacy ? ` ${PRIVACY_POLICY_INTRO}` : isAccessibility ? " This statement describes how we approach accessibility on the Strygonia website." : isReturns ? " This policy applies to every order placed on strygonia.com." : " These terms cover use of strygonia.com and every order placed on it."}
          </p>

          {isAccessibility && (
            <div className="mb-8 p-5 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" style={{ background: "rgba(37,99,235,0.05)", border: "1px solid rgba(37,99,235,0.10)" }}>
              <div>
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.2rem", color: "var(--ark-ink)", marginBottom: "0.35rem" }}>Accessibility mode</h2>
                <p style={{ fontFamily: BODY, fontSize: "0.92rem", color: "var(--ark-ink-dim)", lineHeight: 1.65 }}>Turn on high-contrast reading mode across the site.</p>
              </div>
              <button onClick={onToggleA11y} className="ark-focus inline-flex items-center gap-2 px-5 py-2.5 rounded-lg transition-all" style={{ fontFamily: BODY, fontSize: "0.82rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", background: a11y ? "#fff" : "rgba(255,255,255,0.05)", border: a11y ? "1px solid #000" : "1px solid var(--ark-line)", color: a11y ? "#000" : "var(--ark-ink)" }} aria-pressed={a11y} aria-label="Toggle accessibility mode">
                {a11y ? <EyeOff size={14} /> : <Eye size={14} />}
                {a11y ? "Exit accessibility mode" : "Enable accessibility mode"}
              </button>
            </div>
          )}

          {isPrivacy && (
            <div className="mb-8 p-5 rounded-xl" style={{ background: "rgba(37,99,235,0.05)", border: "1px solid rgba(37,99,235,0.10)" }}>
              <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.2rem", color: "var(--ark-ink)", marginBottom: "0.75rem" }}>Summary of key points</h2>
              <ul className="grid gap-2" style={{ fontFamily: BODY, fontSize: "0.92rem", color: "var(--ark-ink-dim)", lineHeight: 1.7, paddingLeft: "1.1rem" }}>
                {PRIVACY_POLICY_SUMMARY.map((point) => (<li key={point.slice(0, 40)}>{point}</li>))}
              </ul>
            </div>
          )}

          <div className="grid gap-6">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 style={{ fontFamily: DISPLAY, fontWeight: 600, fontSize: "1.35rem", color: "var(--ark-ink)", marginBottom: "0.5rem" }}>{section.title}</h2>
                <p style={{ fontFamily: BODY, fontSize: "0.96rem", color: "var(--ark-ink-dim)", lineHeight: 1.75 }}>{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

/* ── Footer ───────────────────────────────────────────────────────── */
type FooterLinkItem = { label: string; href: string; action: () => void };
type FooterColumn = { title: string; links: FooterLinkItem[] };

function Footer({
  onLegalPage,
  onContact,
  onCareers,
  onProduct,
  onSpecs,
  onDownloads,
  onExamples,
  onPurchase,
  onCase,
  onSection,
}: {
  onLegalPage: (page: "privacy" | "terms" | "accessibility" | "returns") => void;
  onContact: () => void;
  onCareers: () => void;
  onProduct: (id: ProductId) => void;
  onSpecs: () => void;
  onDownloads: () => void;
  onExamples: () => void;
  onPurchase: () => void;
  onCase: () => void;
  onSection: (section: string) => void;
}) {
  const columns: FooterColumn[] = [
    { title: "Products", links: [{ label: "BlackBox", href: PATHS.blackbox, action: () => onProduct("blackbox") }, { label: "BlackBox Case", href: PATHS.case, action: onCase }, { label: "Order", href: PATHS.purchase, action: onPurchase }] },
    { title: "Explore", links: [{ label: "Examples", href: PATHS.examples, action: onExamples }, { label: "Specs", href: PATHS.specs, action: onSpecs }, { label: "Downloads", href: PATHS.downloads, action: onDownloads }, { label: "Team", href: "/#team", action: () => onSection("team") }] },
    { title: "Company", links: [{ label: "Contact", href: PATHS.contact, action: onContact }, { label: "Careers", href: PATHS.careers, action: onCareers }] },
    { title: "Legal", links: [{ label: "Privacy", href: PATHS.privacy, action: () => onLegalPage("privacy") }, { label: "Terms", href: PATHS.terms, action: () => onLegalPage("terms") }, { label: "Accessibility", href: PATHS.accessibility, action: () => onLegalPage("accessibility") }, { label: "Returns", href: PATHS.returns, action: () => onLegalPage("returns") }] },
  ];

  return (
    <footer className="ark-dark px-6 pt-14 pb-10 border-t relative" style={{ background: "var(--ark-bg)", borderColor: "var(--ark-line-soft)" }}>
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start gap-10 sm:gap-16 mb-10">
          <div className="flex-shrink-0">
            {/* Static silver: the Founder's Edition just above already carries the chrome. */}
            <img src="/strygonia-mark.webp" alt="" width={604} height={412} loading="lazy" className="block w-24 h-auto" style={{ filter: "brightness(0) invert(0.82)" }} />
            <p className="mt-3" style={{ fontFamily: WORDMARK, fontSize: "1.6rem", lineHeight: 1, color: "var(--ark-ink)" }}>Strygonia</p>
          </div>
          <div className="flex flex-wrap gap-x-10 gap-y-6">
            {columns.map((col) => (
              <div key={col.title} className="flex flex-col gap-2.5">
                <span style={{ fontFamily: BODY, fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ark-faint)" }}>{col.title}</span>
                {col.links.map((link) => (
                  <PageLink key={link.label} href={link.href} onNavigate={link.action} className="ark-focus transition-colors duration-200 text-left" style={{ fontFamily: BODY, fontSize: "0.84rem", color: "var(--ark-muted)" }}>
                    {link.label}
                  </PageLink>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" style={{ borderTop: "1px solid var(--ark-line-soft)" }}>
          <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-faint)" }}>© 2026 Strygonia LLC™</p>
          <p style={{ fontFamily: BODY, fontSize: "0.8rem", color: "var(--ark-faint)" }}>Bench instruments for embedded engineers</p>
        </div>
      </div>
    </footer>
  );
}

/* ── Root ─────────────────────────────────────────────────────────── */
type Page = "home" | "purchase" | "case" | "contact" | "examples" | "specs" | "downloads" | "careers" | "privacy" | "terms" | "accessibility" | "returns" | ProductId;

const SITE = "https://www.strygonia.com";

// Pages that keep an order button at hand once the hero has scrolled away.
const STICKY_ORDER_PAGES = new Set<string>(["home", "blackbox", "examples", "specs", "downloads"]);

const PATHS: Record<Page, string> = {
  home: "/",
  blackbox: "/products/blackbox",
  specs: "/specs",
  examples: "/examples",
  downloads: "/downloads",
  contact: "/contact",
  purchase: "/purchase",
  case: "/products/case",
  careers: "/careers",
  privacy: "/privacy",
  terms: "/terms",
  accessibility: "/accessibility",
  returns: "/returns",
};

const META: Record<Page, [title: string, description: string]> = {
  home: ["Strygonia | Bench Instruments for Embedded Engineers", "Strygonia builds precision bench instruments for hardware engineers. BlackBox is a hardware flight recorder that captures voltage, current, and serial data so you can rewind to the moment your board failed."],
  blackbox: ["BlackBox | Hardware Flight Recorder | Strygonia", "BlackBox clips onto your breadboard, Raspberry Pi, or PCB and continuously records voltage, current, UART, resets, and GPIO. When your board faults, scrub back through the timeline. $199."],
  specs: ["BlackBox Specifications | Strygonia", "BlackBox specifications: two rails and an aux input sampled 20,000 times a second, current to 0.25 mA, two serial inputs up to 3 Mbaud, four pins timed to the microsecond, and about 40 hours of history on microSD."],
  examples: ["Examples: see BlackBox catch real bugs | Strygonia", "Five common ways embedded boards fail, from ESP32 brownouts to I2C hangs: which leads to clip on, what BlackBox records, and the fix. Rewind each recording yourself."],
  downloads: ["Download the BlackBox Desktop App | Strygonia", "Download the BlackBox Desktop App for Mac, Windows and Linux, plus the latest BlackBox firmware. App v6, with install notes and checksums."],
  contact: ["Contact Strygonia", "Questions about BlackBox, partnership inquiries, or anything else. Email contact@strygonia.com or find us on Instagram."],
  purchase: ["Order BlackBox | Strygonia", "Order BlackBox for $199 with free US shipping. Add the BlackBox Case for $10 (Arctic White or Stealth Black). The first 10 units are the Founder's Edition."],
  case: ["BlackBox Case | Strygonia", "A snug two-piece case for BlackBox in Arctic White or Stealth Black. Every port stays usable, the four LEDs shine through, and it's held together by BlackBox's own mounting holes. $25, or $10 with a BlackBox."],
  careers: ["Careers | Strygonia", "Join Strygonia. We're building the next generation of bench instruments for embedded engineers."],
  privacy: ["Privacy Policy | Strygonia", "How Strygonia collects, uses, and protects your personal information."],
  terms: ["Terms of Service | Strygonia", "The terms that govern use of the Strygonia website and purchases of Strygonia products."],
  accessibility: ["Accessibility | Strygonia", "Strygonia's commitment to an accessible website, and how to reach us if something doesn't work for you."],
  returns: ["Return Policy | Strygonia", "All Strygonia sales are final: no returns or exchanges. If your order arrives damaged or wrong, we'll repair or replace it."],
};

const pageFromPath = (path: string): Page => {
  const clean = path.toLowerCase().replace(/\/+$/, "") || "/";
  if (clean === "/reserve" || clean === "/order") return "purchase"; // old name, and the short link for ads
  return (Object.keys(PATHS) as Page[]).find((p) => PATHS[p] === clean) ?? "home";
};

export default function App() {
  const [scrolled, setScrolled] = useState(false);
  const [page, setPage] = useState<Page>(() => pageFromPath(window.location.pathname));
  const [pendingSection, setPendingSection] = useState<string | null>(
    () => (pageFromPath(window.location.pathname) === "home" && window.location.hash.slice(1)) || null,
  );
  const [a11y, setA11y] = useState(false);

  useSmoothScroll();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("a11y-mode", a11y);
  }, [a11y]);

  useEffect(() => {
    const path = PATHS[page];
    if (window.location.pathname !== path) {
      // Same page under a different spelling (trailing slash, unknown path) is a fix-up, not a navigation.
      const fixUp = pageFromPath(window.location.pathname) === page;
      // A fix-up keeps ?utm_source=… and #hash so ad attribution survives.
      if (fixUp) window.history.replaceState(null, "", path + window.location.search + window.location.hash);
      else window.history.pushState(null, "", path);
    }
    const [title, description] = META[page];
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", SITE + path);
  }, [page]);

  useEffect(() => {
    const onPop = () => {
      setPage(pageFromPath(window.location.pathname));
      requestAnimationFrame(() => scrollToTop(true));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Pages crossfade, and the board morphs between pages that show it (browsers without
  // view transitions, or with reduced motion, just switch).
  // `anchor`: open the new page at that element instead of the top.
  const go = (next: Page, anchor?: string) => {
    // Anchors carry their own scroll-margin for the fixed header.
    const land = () => {
      if (!anchor) return scrollToTop(true);
      scrollToId(anchor, 0, true);
      // Keep #anchor in the URL so it can be shared; push only if the page's own entry isn't there yet.
      const url = PATHS[next] + "#" + anchor;
      if (window.location.pathname === PATHS[next]) window.history.replaceState(null, "", url);
      else window.history.pushState(null, "", url);
    };
    const swap = () => {
      flushSync(() => setPage(next));
      land();
    };
    if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(swap);
    else {
      setPage(next);
      requestAnimationFrame(land);
    }
  };
  const goHome = () => go("home");
  const goPurchase = () => go("purchase");
  const goCase = () => go("case");
  // "Buy" buttons put the item in the cart (once) and open the Purchase page.
  const buyBlackBox = (caseColour: CaseColour | null = null) => {
    cart.ensure("blackbox");
    if (caseColour) cart.ensure(CASE_COLOURS[caseColour].sku);
    goPurchase();
  };
  const goContact = () => go("contact");
  const goSpecs = () => go("specs");
  const goDownloads = () => go("downloads");
  const goExamples = () => go("examples");
  // Open the Examples page at one example.
  const goExample = (id: string) => go("examples", id);
  const goCareers = () => go("careers");
  const goLegal = (p: "privacy" | "terms" | "accessibility" | "returns") => go(p);
  const goProduct = (id: ProductId) => go(id);
  const goSection = (section: string) => {
    if (page !== "home") {
      // Switch to home first, then scroll once the home layout has mounted —
      // see the effect below. Scrolling synchronously here would target the
      // old page's DOM and land nowhere, forcing a second click.
      setPendingSection(section);
      setPage("home");
    } else {
      scrollToId(section);
    }
  };

  // A shared link to one example (/examples#pi-heater) opens at that example.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (page !== "examples" || !id) return;
    // After load: the browser's own load-time scroll handling would undo an earlier jump.
    const land = () => requestAnimationFrame(() => scrollToId(id, 0, true));
    if (document.readyState === "complete") land();
    else window.addEventListener("load", land, { once: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Runs after the home page has rendered following a section request from
  // another page, so the target element exists and the scroll lands first try.
  useEffect(() => {
    if (page !== "home" || !pendingSection) return;
    const section = pendingSection;
    setPendingSection(null);
    requestAnimationFrame(() => requestAnimationFrame(() => scrollToId(section)));
  }, [page, pendingSection]);

  return (
    <div className="relative" style={{ fontFamily: BODY, background: "var(--ark-bg)", color: "var(--ark-ink)" }}>
      <Navbar
        scrolled={scrolled || page !== "home"}
        onHome={goHome}
        onPurchase={goPurchase}
        onContact={goContact}
        onPage={go}
        onProduct={goProduct}
        onSection={goSection}
      />

      {page === "home" ? (
        <main>
          <Hero onHow={() => goSection("how")} onBuy={() => buyBlackBox()} />
          <ToolMarquee />
          <HowItWorks onOrder={() => buyBlackBox()} />
          <ExamplesTeaser onExample={goExample} onAll={goExamples} onOrder={() => buyBlackBox()} onContact={goContact} />
          <Products onProduct={goProduct} onReserve={() => buyBlackBox()} onCase={goCase} />
          <CostCompare onOrder={() => buyBlackBox()} />
          <div className="ark-dark">
            <LazyExploded
              title="Inside the V1"
              subtitle="All 105 parts lift off the board, then the board itself peels apart: silkscreen, solder mask, copper, and the FR4 core."
            />
          </div>
          <Faq onOrder={() => buyBlackBox()} />
          <Team />
          <CTA onReserve={() => buyBlackBox()} onContact={goContact} />
        </main>
      ) : page === "purchase" ? (
        <PurchasePage onHome={goHome} onCase={goCase} />
      ) : page === "case" ? (
        <CasePage onHome={goHome} onBlackBox={() => goProduct("blackbox")} onPurchase={goPurchase} onBuyBundle={(c) => buyBlackBox(c)} />
      ) : page === "contact" ? (
        <ContactPage onHome={goHome} />
      ) : page === "specs" ? (
        <SpecsPage onHome={goHome} onReserve={() => buyBlackBox()} />
      ) : page === "examples" ? (
        <ExamplesPage onOrder={() => buyBlackBox()} onContact={goContact} onDownloads={goDownloads} />
      ) : page === "downloads" ? (
        <DownloadsPage onHome={goHome} onReserve={() => buyBlackBox()} />
      ) : page === "careers" ? (
        <CareersPage onHome={goHome} />
      ) : page in PRODUCTS ? (
        <ProductDescriptionPage
          product={PRODUCTS[page as ProductId]}
          onHome={goHome}
          onBack={goHome}
          backLabel="All products"
          onBuy={buyBlackBox}
          onContact={goContact}
          onExample={goExample}
          onExamples={goExamples}
        />
      ) : (
        <LegalPage type={page as "privacy" | "terms" | "accessibility" | "returns"} onHome={goHome} a11y={a11y} onToggleA11y={() => setA11y((v) => !v)} />
      )}

      <Footer
        onLegalPage={goLegal}
        onContact={goContact}
        onCareers={goCareers}
        onProduct={goProduct}
        onSpecs={goSpecs}
        onDownloads={goDownloads}
        onExamples={goExamples}
        onPurchase={goPurchase}
        onCase={goCase}
        onSection={goSection}
      />
      {STICKY_ORDER_PAGES.has(page) && (
        <>
          {/* Room for the order bar, so it never covers the end of the footer. */}
          <div aria-hidden style={{ height: 72 }} />
          <StickyOrderBar onOrder={() => buyBlackBox()} />
        </>
      )}
      <CookieBanner onPrivacy={() => goLegal("privacy")} />
    </div>
  );
}
