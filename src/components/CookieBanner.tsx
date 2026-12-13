import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";

const CONSENT_KEY = "strygonia-cookie-consent";
const BODY = "var(--ark-body)";

/* Vercel Analytics checks this before every event (src/main.tsx), so "Decline" really turns it off. */
export function analyticsAllowed() {
  try {
    return localStorage.getItem(CONSENT_KEY) !== "declined";
  } catch {
    return true;
  }
}

export function CookieBanner({ onPrivacy }: { onPrivacy: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // localStorage throws when the browser blocks site data; an uncaught throw here would blank the whole site.
    let stored: string | null = null;
    try { stored = localStorage.getItem(CONSENT_KEY); } catch {}
    if (!stored) {
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  const choose = (choice: "accepted" | "declined") => {
    try { localStorage.setItem(CONSENT_KEY, choice); } catch {}
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="cookie-banner"
          role="region"
          aria-label="Cookies"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          // Bottom edge on phones (clear of the hero's Order button); the bottom-left corner on
          // wider screens, clear of the sticky bar's "Order now" on the right.
          className="fixed z-[9999] left-3 right-3 bottom-3 sm:bottom-5 sm:left-5 sm:right-auto sm:w-[23rem]"
        >
          <div
            className="ark-checkout relative overflow-hidden rounded-2xl p-5"
            style={{
              background: "rgba(14,14,14,0.92)",
              backdropFilter: "blur(16px)",
              WebkitBackdropFilter: "blur(16px)",
              border: "1px solid var(--ark-line)",
              boxShadow: "0 24px 60px rgba(0,0,0,0.6)",
            }}
          >
            <div className="flex items-start gap-3.5">
              <img src="/strygonia-mark.webp" alt="" width={604} height={412} className="w-9 h-auto mt-1 flex-shrink-0" style={{ filter: "brightness(0) invert(0.82)" }} />
              <p style={{ fontFamily: BODY, fontSize: "0.9rem", color: "var(--ark-ink-dim)", lineHeight: 1.55 }}>
                We count visits with cookie-free analytics, and Stripe uses cookies at checkout to stop fraud.{" "}
                <button
                  type="button"
                  onClick={onPrivacy}
                  className="ark-focus"
                  style={{ color: "var(--ark-ink)", textDecoration: "underline", textUnderlineOffset: "2px", font: "inherit", background: "none", border: "none", padding: 0, cursor: "pointer" }}
                >
                  Privacy policy
                </button>
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => choose("declined")}
                className="ark-focus rounded-full py-2.5 text-sm transition-colors duration-150 hover:bg-white/[0.06]"
                style={{ fontFamily: BODY, fontWeight: 600, color: "var(--ark-ink-dim)", background: "transparent", border: "1px solid var(--ark-line)", cursor: "pointer" }}
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => choose("accepted")}
                className="ark-focus rounded-full py-2.5 text-sm transition-colors duration-150 hover:bg-[var(--ark-btn-hover)]"
                style={{ fontFamily: BODY, fontWeight: 600, color: "var(--ark-btn-ink)", background: "var(--ark-btn)", border: "none", cursor: "pointer" }}
              >
                Accept
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
