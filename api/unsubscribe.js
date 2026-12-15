import { stripe } from "./_founders.js";
import { unsubscribeToken } from "./_credit.js";

/* The "stop reminders" link in credit reminder emails. The opt-out is kept in Stripe as a
   customer record tagged no_reminders, which the reminder job checks before sending. */
const page = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Strygonia</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0c0c;color:#f5f5f4;font-family:'Helvetica Neue',Arial,sans-serif;padding:24px;">
<main style="max-width:30rem;text-align:center;"><h1 style="font-family:Georgia,serif;font-weight:400;font-size:2.2rem;margin:0 0 12px;">${title}</h1>
<p style="color:rgba(255,255,255,0.7);line-height:1.7;margin:0 0 24px;">${body}</p><a href="https://www.strygonia.com" style="color:#60a5fa;">Back to strygonia.com</a></main></body></html>`;

export default async function handler(req, res) {
  const email = String(req.query?.e ?? "").trim().toLowerCase();
  const token = String(req.query?.t ?? "");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (!email || email.length > 254 || token !== unsubscribeToken(email)) {
    return res.status(400).send(page("Link not valid", "This unsubscribe link looks incomplete. Email contact@strygonia.com and we'll take you off by hand."));
  }
  try {
    const q = `email:'${email.replace(/'/g, "\\'")}' AND metadata['no_reminders']:'1'`;
    if (!(await stripe.customers.search({ query: q, limit: 1 })).data.length) {
      await stripe.customers.create({ email, description: "Opted out of store credit reminder emails", metadata: { no_reminders: "1" } }, { idempotencyKey: `unsubscribe-${token}` });
    }
    return res.status(200).send(page("You're unsubscribed", "We won't send you store credit reminders again. Your credit itself is untouched, and receipts and shipping emails still come as usual."));
  } catch (err) {
    console.error("unsubscribe:", err.message);
    return res.status(500).send(page("Something went wrong", "We couldn't save that just now. Try the link again, or email contact@strygonia.com."));
  }
}
