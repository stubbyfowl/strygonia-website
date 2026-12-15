// Self-check for Founder's Edition labelling and cart parsing. Run: node scripts/check-founders.mjs
import assert from "node:assert/strict";

process.env.STRIPE_SECRET_KEY ||= "sk_test_dummy";
const { assignEditions, describeOrder } = await import("../api/_founders.js");
const { parseItems, priceCart } = await import("../api/create-payment-intent.js");

function fakeStripe(pis) {
  return {
    store: pis,
    paymentIntents: {
      search: () => ({
        async *[Symbol.asyncIterator]() {
          for (const p of pis) if (p.status === "succeeded" && p.metadata.product === "blackbox" && !p.notYetSearchable) yield structuredClone(p);
        },
      }),
      async update(id, { description, metadata }) {
        const p = pis.find((x) => x.id === id);
        p.description = description;
        for (const [k, v] of Object.entries(metadata)) v === "" ? delete p.metadata[k] : (p.metadata[k] = v);
        return p;
      },
    },
  };
}
const order = (id, created, meta = {}, extra = {}) => ({
  id, created, status: "succeeded",
  metadata: { product: "blackbox", blackbox_qty: "1", case_black_qty: "0", ...meta },
  ...extra,
});
const get = (s, id) => s.store.find((x) => x.id === id);

// Launch rush: 12 single-unit orders paid out of order -> the 10 oldest are #1-10, the rest standard.
const rush = fakeStripe([7, 3, 11, 1, 9, 12, 2, 5, 10, 4, 8, 6].map((n) => order(`pi_${n}`, 1000 + n)));
let r = await assignEditions(rush);
assert.equal(r.claimed, 10);
for (let n = 1; n <= 10; n++) {
  assert.equal(get(rush, `pi_${n}`).metadata.edition, "founders");
  assert.equal(get(rush, `pi_${n}`).metadata.founders_numbers, String(n));
  assert.equal(get(rush, `pi_${n}`).description, `BlackBox: Founder's Edition (#${n} of 10)`);
}
for (const id of ["pi_11", "pi_12"]) {
  assert.equal(get(rush, id).metadata.edition, "standard");
  assert.equal(get(rush, id).description, "BlackBox");
}

// Running again changes nothing.
const snapshot = JSON.stringify(rush.store);
r = await assignEditions(rush);
assert.equal(r.claimed, 10);
assert.equal(JSON.stringify(rush.store), snapshot);

// Units, not orders: a 3-unit order takes three numbers; one straddling unit 10 is "mixed";
// cases in a mixed order never count, and case-only orders aren't even searched.
const units = fakeStripe([
  order("pi_a", 1, { blackbox_qty: "3", case_black_qty: "2" }),
  order("pi_caseonly", 2, { product: "case", blackbox_qty: "0", case_black_qty: "4" }),
  order("pi_b", 3, { blackbox_qty: "6" }),
  order("pi_c", 4, { blackbox_qty: "3", case_black_qty: "1" }),
  order("pi_unpaid", 5, { blackbox_qty: "2" }, { status: "requires_payment_method" }),
  order("pi_lag", 6, { blackbox_qty: "1" }, { notYetSearchable: true }),
]);
r = await assignEditions(units, structuredClone(get(units, "pi_lag")));
assert.equal(r.claimed, 10);
assert.deepEqual(r.labels.get("pi_a").numbers, [1, 2, 3]);
assert.equal(get(units, "pi_a").description, "BlackBox: Founder's Edition (#1, #2, #3 of 10) + 2 × BlackBox Case");
assert.deepEqual(r.labels.get("pi_b").numbers, [4, 5, 6, 7, 8, 9]);
assert.equal(get(units, "pi_c").metadata.edition, "mixed");
assert.deepEqual(r.labels.get("pi_c").numbers, [10]);
assert.equal(get(units, "pi_c").description, "BlackBox: Founder's Edition (#10 of 10) + 2 × BlackBox + BlackBox Case");
assert.equal(get(units, "pi_lag").metadata.edition, "standard");
assert.equal(get(units, "pi_caseonly").metadata.edition, undefined);
assert.equal(get(units, "pi_unpaid").metadata.edition, undefined);

// Descriptions for case-only orders.
assert.equal(describeOrder({ product: "case", blackbox_qty: "0", case_black_qty: "1" }), "BlackBox Case");

// Cart parsing: the browser can choose items and quantities, never prices.
assert.deepEqual(parseItems([{ sku: "blackbox", qty: 1 }, { sku: "case-black", qty: 2 }]), { blackbox: 1, "case-black": 2 });
assert.deepEqual(parseItems(undefined), { blackbox: 1 });
for (const bad of [[], [{ sku: "blackbox", qty: 0 }], [{ sku: "blackbox", qty: 11 }], [{ sku: "blackbox", qty: 1.5 }], [{ sku: "toaster", qty: 1 }],
  [{ sku: "blackbox", qty: 1 }, { sku: "blackbox", qty: 1 }], [{ sku: "__proto__", qty: 1 }], "blackbox", [{ sku: "case-black", qty: "2", price: 1 }, null], [{ sku: "case-white", qty: 1 }]]) {
  assert.equal(parseItems(bad), null, `should reject ${JSON.stringify(bad)}`);
}

// Shipping: USPS postage from Phoenix, free in the US on orders with a BlackBox.
// One BlackBox packs to 10 oz (16 oz row), a lone case to 5 oz (8 oz row).
const ship = (qty, country, postal_code) => priceCart(qty, { country, postal_code })?.shipping ?? null;
assert.equal(ship({ blackbox: 1 }, "US", "85004"), 0); // free in the US with a BlackBox
assert.equal(ship({ blackbox: 1 }, "US", "10001"), 0);
assert.equal(ship({ blackbox: 1 }, "GU", "96910"), 0); // Guam is domestic mail
assert.equal(priceCart({ blackbox: 1 }, { country: "US", postal_code: "10001" }).postage, 1365); // what the label costs us
assert.equal(ship({ "case-black": 1 }, "US", "85004"), 840); // a case on its own pays postage
assert.equal(ship({ blackbox: 1 }, "CA", "M5V 2T6"), 2600); // Canada, price group 1
assert.equal(ship({ blackbox: 1 }, "NR"), 3835); // Nauru, price group 4
assert.equal(ship({ blackbox: 1 }, "AU", "2000"), 4125); // Australia, price group 12
assert.equal(ship({ blackbox: 1 }, "US", "8500"), null); // no 5-digit ZIP
for (const blocked of ["CU", "IR", "KP", "SY", "RU", "BY", "SO", "XX", ""]) assert.equal(ship({ blackbox: 1 }, blocked, "12345"), null, blocked);
// Case with a BlackBox: $10 instead of $25, one per BlackBox.
const us = { country: "US", postal_code: "85004" };
assert.equal(priceCart({ blackbox: 1, "case-black": 1 }, us).amount, 19900 + 1000);
assert.equal(priceCart({ blackbox: 1, "case-black": 2 }, us).amount, 19900 + 1000 + 2500);
assert.equal(priceCart({ blackbox: 2, "case-black": 2 }, us).amount, 2 * 19900 + 2 * 1000);
assert.equal(priceCart({ "case-black": 1 }, us).amount, 2500 + 840);
// Biggest cart abroad: 80 oz of items splits into two 44 oz packages (48 oz row); the case discount still applies.
assert.deepEqual(priceCart({ blackbox: 10, "case-black": 20 }, { country: "CA" }), { items: 249000, discount: 15000, credit: 0, shipping: 7700, postage: 7700, service: "USPS First-Class Package International, price group 1, 2 packages", amount: 249000 - 15000 + 7700 });
assert.equal(describeOrder({ product: "blackbox", blackbox_qty: "1", case_black_qty: "1", shipping_cents: "0", postage_cents: "1005", discount_cents: "1500" }, [4]), "BlackBox: Founder's Edition (#4 of 10) + BlackBox Case + Case with BlackBox (-$15.00) + Free US shipping");
assert.equal(describeOrder({ product: "case", blackbox_qty: "0", case_black_qty: "1", shipping_cents: "840" }), "BlackBox Case + Shipping ($8.40)");

// Store credit comes off the items (after the case discount), never shipping, and never below zero.
assert.equal(priceCart({ blackbox: 1 }, us, 2000).amount, 19900 - 2000);
assert.equal(priceCart({ blackbox: 1, "case-black": 1 }, us, 2000).amount, 19900 + 1000 - 2000);
assert.equal(priceCart({ "case-black": 1 }, us, 2000).amount, 2500 - 2000 + 840);
assert.deepEqual([priceCart({ "case-black": 1 }, us, 9999).credit, priceCart({ "case-black": 1 }, us, 9999).amount], [2500, 840]);
assert.equal(priceCart({ blackbox: 1 }, us, -500).credit, 0);
assert.equal(priceCart({ blackbox: 1 }, us, "junk").credit, 0);
assert.match(describeOrder({ product: "blackbox", blackbox_qty: "1", credit_applied_code: "THANKS-ABCD-EFGH", credit_applied_cents: "2000" }), /Store credit THANKS-ABCD-EFGH \(-\$20\.00\)/);

console.log("founders labelling + cart parsing + shipping + store credit: all checks passed");
