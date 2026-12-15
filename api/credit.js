import { findCredit } from "./_credit.js";

// GET /api/credit?code=THANKS-XXXX-XXXX: what a store credit code is worth right now, so the
// cart can show it. create-payment-intent checks it again before charging.
export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  res.setHeader("Cache-Control", "no-store");
  try {
    const credit = await findCredit(req.query?.code);
    if (!credit) return res.status(404).json({ error: "We couldn't find that code. Check it and try again." });
    if (!credit.usable) return res.status(410).json({ error: credit.cents > 0 ? "That code has expired." : "That code has been used up." });
    return res.status(200).json(credit);
  } catch (err) {
    console.error("credit:", err.message);
    return res.status(500).json({ error: "Couldn't check that code right now. Try again in a moment." });
  }
}
