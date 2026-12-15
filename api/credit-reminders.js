import { stripe } from "./_founders.js";
import { activeCredits, CREDIT_DAYS, DAY, isStoreOrder, issueCredit, markReminded, spendCredit, unsubscribeToken, view } from "./_credit.js";

/* Daily (vercel.json "crons"). First catches up any paid order whose buyer never reached the
   thank-you page (issues its credit, settles credit it used). Then sends one reminder per
   credit, two days after the order, while money is left on it.
   Email goes through Resend and needs, in Vercel's environment variables:
     RESEND_API_KEY    from resend.com, with strygonia.com verified there
     BUSINESS_ADDRESS  Strygonia's postal address; US law (CAN-SPAM) requires it in promotional email
   Optional: EMAIL_FROM (default "Sidak at Strygonia <contact@strygonia.com>"), and CRON_SECRET,
   which Vercel then sends with each run so nobody else can trigger it. */
const SITE = "https://www.strygonia.com";
const CONTACT = process.env.VITE_STRYGONIA_EMAIL || "contact@strygonia.com";
const REMIND_AFTER = 2 * DAY;

const money = (cents) => `$${(cents / 100).toFixed(2)}`;
const day = (sec) => new Date(sec * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function optedOut(email) {
  const q = `email:'${email.toLowerCase().replace(/'/g, "\\'")}' AND metadata['no_reminders']:'1'`;
  return (await stripe.customers.search({ query: q, limit: 1 })).data.length > 0;
}

export function reminderEmail(promo) {
  const { code, cents, expiresAt } = view(promo);
  const name = promo.metadata.name;
  const email = promo.metadata.email;
  const link = `${SITE}/purchase?credit=${code}`;
  const unsubscribe = `${SITE}/api/unsubscribe?e=${encodeURIComponent(email)}&t=${unsubscribeToken(email)}`;
  const by = day(expiresAt);
  const subject = `Your ${money(cents)} Strygonia credit expires ${by.replace(/, \d{4}$/, "")}`;
  const text = [
    `Hi${name ? ` ${name}` : ""},`,
    "",
    `Thanks again for your order. A quick note so it doesn't slip by: you have ${money(cents)} in Strygonia store credit, and it's yours to use until ${by}.`,
    "",
    `Code: ${code}`,
    `Use it here: ${link}`,
    "",
    "It comes off anything in the store, like a BlackBox Case for your board. After that date it's gone.",
    "",
    "Sidak Mann",
    "Founder, Strygonia",
    "",
    "--",
    `This is a one-time reminder about the credit from your order. To stop reminders like this: ${unsubscribe}`,
    `Strygonia LLC, ${process.env.BUSINESS_ADDRESS}`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;padding:0;background:#000000;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000000;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;font-family:'Helvetica Neue',Arial,sans-serif;color:#f0e9dc;">
<tr><td style="padding:0 8px 28px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:#f0e9dc;">Strygonia</td></tr>
<tr><td style="padding:0 8px;font-size:16px;line-height:1.7;color:#d9d2c6;">
<p style="margin:0 0 16px;">Hi${name ? ` ${esc(name)}` : ""},</p>
<p style="margin:0 0 24px;">Thanks again for your order. A quick note so it doesn't slip by: you have store credit waiting, and it's yours to use until <strong style="color:#f0e9dc;">${esc(by)}</strong>.</p>
</td></tr>
<tr><td style="padding:0 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:18px;background:#22406b;background-image:radial-gradient(circle at 50% 40%,#2a4d80 0%,#13253f 55%,#05080d 100%);border:1px solid rgba(240,233,220,0.18);">
<tr><td style="padding:30px 28px;">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:44px;line-height:1;color:#f0e9dc;">${money(cents)}</div>
<div style="font-size:15px;color:#c9c1b4;margin-top:8px;">Strygonia store credit</div>
<div style="margin-top:22px;font-family:'Courier New',monospace;font-size:18px;letter-spacing:2px;color:#f0e9dc;">${code}</div>
<div style="font-size:13px;color:#a8a194;margin-top:6px;">Use it by ${esc(by)}</div>
</td></tr></table>
</td></tr>
<tr><td style="padding:28px 8px 8px;">
<a href="${link}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 26px;border-radius:999px;">Use my credit</a>
</td></tr>
<tr><td style="padding:20px 8px 0;font-size:16px;line-height:1.7;color:#d9d2c6;">
<p style="margin:0 0 24px;">It comes off anything in the store, like a BlackBox Case for your board. After that date it's gone.</p>
<p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#f0e9dc;">Sidak Mann</p>
<p style="margin:2px 0 0;font-size:14px;color:#a8a194;">Founder, Strygonia</p>
</td></tr>
<tr><td style="padding:40px 8px 0;font-size:12px;line-height:1.6;color:#77716a;">
This is a one-time reminder about the credit from your order. <a href="${unsubscribe}" style="color:#9a938a;">Stop reminders like this</a>.<br>
Strygonia LLC, ${esc(process.env.BUSINESS_ADDRESS)}
</td></tr>
</table></td></tr></table></body></html>`;
  return {
    from: process.env.EMAIL_FROM || `Sidak at Strygonia <${CONTACT}>`,
    to: [email],
    reply_to: CONTACT,
    subject,
    text,
    html,
    headers: { "List-Unsubscribe": `<${unsubscribe}>` },
  };
}

async function send(mail, key) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(mail),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).id;
}

/* ?test=<token>: one sample reminder to our own inbox, to check sending works. It never goes to
   anyone else, and the token can only be made with the Stripe secret key. */
async function sendTest(req, res, now) {
  if (req.query.test !== unsubscribeToken(`test:${CONTACT}`)) return res.status(401).end();
  if (!process.env.RESEND_API_KEY || !process.env.BUSINESS_ADDRESS) return res.status(200).json({ sent: false, error: "RESEND_API_KEY or BUSINESS_ADDRESS isn't set." });
  const sample = { id: "test", code: "THANKS-TEST-MAIL", active: true, expires_at: now + CREDIT_DAYS * DAY, metadata: { email: CONTACT, name: "Sidak", remaining_cents: "2000" } };
  const mail = reminderEmail(sample);
  try {
    const id = await send({ ...mail, subject: `[Test] ${mail.subject}` }, `credit-reminder-test-${now}`);
    return res.status(200).json({ sent: true, to: CONTACT, id });
  } catch (err) {
    return res.status(200).json({ sent: false, error: err.message });
  }
}

export default async function handler(req, res) {
  if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}` && !req.query?.test) return res.status(401).end();
  const now = Math.floor(Date.now() / 1000);
  if (req.query?.test) return sendTest(req, res, now);
  const report = { caughtUp: 0, sent: 0, skipped: 0, errors: [] };

  // 1. Orders from the last month the thank-you page never finalized.
  for await (const pi of stripe.paymentIntents.search({ query: `status:'succeeded' AND created>${now - (CREDIT_DAYS + 1) * DAY}`, limit: 100 })) {
    if (!isStoreOrder(pi) || (pi.metadata.credit_code && (!pi.metadata.credit_applied_code || pi.metadata.credit_spent))) continue;
    try {
      await spendCredit(pi);
      if (await issueCredit(pi)) report.caughtUp++;
    } catch (err) {
      report.errors.push(`${pi.id}: ${err.message}`);
    }
  }

  // 2. Reminders.
  const canSend = process.env.RESEND_API_KEY && process.env.BUSINESS_ADDRESS;
  report.emailReady = Boolean(canSend); // yes/no only, never the values
  for (const promo of await activeCredits()) {
    const { usable } = view(promo);
    const orderedAt = Number(promo.metadata.ordered_at ?? 0);
    if (!usable || promo.metadata.reminded_at || !promo.metadata.email || now < orderedAt + REMIND_AFTER) continue;
    if (!canSend) {
      report.skipped++;
      continue;
    }
    try {
      if (!(await optedOut(promo.metadata.email))) {
        await send(reminderEmail(promo), `credit-reminder-${promo.id}`);
        report.sent++;
      }
      await markReminded(promo);
    } catch (err) {
      report.errors.push(`${promo.code}: ${err.message}`);
    }
  }
  if (report.skipped) console.warn(`credit-reminders: ${report.skipped} reminder(s) waiting; set RESEND_API_KEY and BUSINESS_ADDRESS to send them.`);
  if (report.errors.length) console.error("credit-reminders:", report.errors.join("; "));
  return res.status(200).json(report);
}
