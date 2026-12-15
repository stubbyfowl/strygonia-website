import { stripe, assignEditions, blackboxUnits, FOUNDERS_CAP } from "./_founders.js";
import { issueCredit, isStoreOrder, spendCredit } from "./_credit.js";

// Called by the thank-you page right after Stripe redirects back. Labels the order (Founder's
// Edition numbers for its BlackBox units, or standard), settles any store credit it used,
// issues its thank-you credit, and tells the buyer. It hands out a credit code, so it needs the
// payment's client secret (in the return URL), not just its id.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const id = String(req.body?.paymentIntent ?? "");
  const secret = String(req.body?.secret ?? "");
  if (!/^pi_[A-Za-z0-9]+$/.test(id) || !secret) return res.status(400).json({ error: "Missing order reference." });

  try {
    const pi = await stripe.paymentIntents.retrieve(id);
    if (!isStoreOrder(pi) || pi.client_secret !== secret) return res.status(404).json({ error: "Order not found." });
    if (pi.status !== "succeeded") return res.status(200).json({ status: pi.status });

    const buyer = { name: (pi.shipping?.name ?? "").trim().split(/\s+/)[0], email: pi.receipt_email ?? "" };
    const cases = Number(pi.metadata.case_black_qty ?? 0);
    const creditUsed = Number(pi.metadata.credit_applied_cents ?? 0);
    // Credit never blocks the confirmation: if Stripe hiccups, the daily job catches the order up.
    let credit = null;
    try {
      await spendCredit(pi);
      credit = await issueCredit(pi);
    } catch (err) {
      console.error("finalize-order credit:", err.message);
    }
    const order = { status: pi.status, ...buyer, cases, credit, creditUsed, cap: FOUNDERS_CAP };
    if (pi.metadata.product === "case") return res.status(200).json({ ...order, blackbox: 0, numbers: [] });

    const { labels } = await assignEditions(stripe, pi);
    const label = labels.get(pi.id) ?? { edition: pi.metadata.edition, numbers: [] };
    return res.status(200).json({ ...order, edition: label.edition, numbers: label.numbers, blackbox: blackboxUnits(pi.metadata) });
  } catch (err) {
    console.error("finalize-order:", err.message);
    return res.status(404).json({ error: "Order not found." });
  }
}
