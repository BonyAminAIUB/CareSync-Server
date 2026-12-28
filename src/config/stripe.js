import Stripe from "stripe";

let stripeInstance = null;

/**
 * Lazy Stripe singleton. The secret key is read on the server only and is
 * never exposed to client bundles.
 */
export function getStripe() {
  if (stripeInstance) return stripeInstance;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || key.trim() === "" || key === "sk_test_..." || key.includes("your_")) {
    const err = new Error("Stripe is not configured on the server. Set STRIPE_SECRET_KEY.");
    err.status = 503;
    throw err;
  }
  stripeInstance = new Stripe(key.trim());
  return stripeInstance;
}
