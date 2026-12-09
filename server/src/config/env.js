import "dotenv/config";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const port = Number(process.env.PORT || 5001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const betterAuthSecret = required("BETTER_AUTH_SECRET");
if (betterAuthSecret.length < 32) {
  throw new Error("BETTER_AUTH_SECRET must be at least 32 characters long.");
}

const mongodbUri = required("MONGODB_URI");
if (!mongodbUri.startsWith("mongodb://") && !mongodbUri.startsWith("mongodb+srv://")) {
  throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://.");
}

const betterAuthUrl = required("BETTER_AUTH_URL");
let authUrl;
try {
  authUrl = new URL(betterAuthUrl);
} catch {
  throw new Error("BETTER_AUTH_URL must be a valid absolute URL.");
}

const authPort = Number(authUrl.port || (authUrl.protocol === "https:" ? 443 : 80));
if (!process.env.VERCEL && authPort !== port) {
  throw new Error(`BETTER_AUTH_URL port (${authPort}) must match PORT (${port}).`);
}

const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
const stripeLiveMode = process.env.STRIPE_LIVE_MODE === "true";
if (stripeSecretKey && !stripeSecretKey.startsWith("sk_test_") && !stripeSecretKey.startsWith("sk_live_")) {
  throw new Error("STRIPE_SECRET_KEY must be a Stripe secret key.");
}
if (stripeSecretKey.startsWith("sk_live_") !== stripeLiveMode) {
  throw new Error("Set STRIPE_LIVE_MODE=true only when using a live Stripe secret key.");
}

export const env = {
  port,
  mongodbUri,
  betterAuthSecret,
  betterAuthUrl,
  clientUrl: required("CLIENT_URL"),
  imgbbApiKey: process.env.IMGBB_API_KEY?.trim() || "",
  stripeSecretKey,
  stripeLiveMode,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || "",
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || "",
  // gemini-2.5-flash is no longer available to new API users.
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  geminiMaxProducts: 50,
  stripeShippingCountries: (process.env.STRIPE_SHIPPING_COUNTRIES || "BD,US")
    .split(",")
    .map((country) => country.trim().toUpperCase())
    .filter(Boolean),
};

if (env.stripeShippingCountries.some((country) => !/^[A-Z]{2}$/.test(country))) {
  throw new Error("STRIPE_SHIPPING_COUNTRIES must be a comma-separated list of ISO 3166-1 alpha-2 country codes.");
}
