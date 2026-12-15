import { useCallback, useEffect, useState } from "react";

/* Thank-you store credit on the browser side. The server (api/_credit.js) owns the balance;
   this remembers the buyer's code on this device and asks the server what it's worth. */
export type Credit = { code: string; cents: number; expiresAt: number };

const KEY = "strygonia-credit";
export const rememberCredit = (code: string) => {
  try { localStorage.setItem(KEY, code); } catch {}
};
const forgetCredit = () => {
  try { localStorage.removeItem(KEY); } catch {}
};

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
/* Credit runs to the end of its last day in Arizona, where the business is. */
export const creditDate = (sec: number) =>
  new Date(sec * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });

async function check(code: string): Promise<Credit | { error: string }> {
  try {
    const r = await fetch(`/api/credit?code=${encodeURIComponent(code.trim())}`);
    const data = await r.json().catch(() => ({}));
    return r.ok ? data : { error: data.error || "We couldn't check that code. Try again in a moment." };
  } catch {
    return { error: "We couldn't check that code. Check your connection and try again." };
  }
}

/* The credit for this cart: a code from the link in the reminder email (?credit=), or the one
   saved on this device, applied without the buyer doing anything. */
export function useStoreCredit() {
  const [credit, setCredit] = useState<Credit | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const apply = useCallback(async (code: string, typed = true) => {
    if (!code.trim()) return;
    setBusy(true);
    setError("");
    const result = await check(code);
    setBusy(false);
    if ("error" in result) {
      if (typed) setError(result.error);
      else forgetCredit(); // a saved code that's spent or expired just goes away
      return;
    }
    setCredit(result);
    rememberCredit(result.code);
  }, []);

  const remove = useCallback(() => {
    setCredit(null);
    forgetCredit();
  }, []);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    const code = new URLSearchParams(window.location.search).get("credit") || saved;
    if (code) apply(code, !saved || code !== saved);
  }, [apply]);

  return { credit, error, busy, apply, remove };
}
