import { images } from "@/assets/images";
import { CASE_WITH_BLACKBOX, FREE_US_SHIPPING_WITH_BLACKBOX } from "../../api/_offers.js";

// "case-black" is the case's id from when it came in two colours. There's one case now;
// the id stays so saved carts and past orders still match.
export type Sku = "blackbox" | "case-black";

/* Display prices only. The charge itself comes from the server's own price list in
   api/create-payment-intent.js, so a visitor can't change what they pay. */
export const CATALOG: Record<Sku, { name: string; price: number; image: string }> = {
  blackbox: { name: "BlackBox", price: 199, image: images.blackboxThumb },
  "case-black": { name: "BlackBox Case", price: 25, image: "/products/case/black-front-right.jpg" },
};

export const MAX_QTY = 10;

/* The offers (api/_offers.js), in dollars for display. */
export const CASE_WITH_BLACKBOX_PRICE = CASE_WITH_BLACKBOX / 100;
export const FREE_US_SHIPPING = FREE_US_SHIPPING_WITH_BLACKBOX;

export const usd = (dollars: number) => `$${Number.isInteger(dollars) ? dollars : dollars.toFixed(2)}`;
