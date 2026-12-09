import Stripe from "stripe";
import { createApp } from "./app.js";
import { createAuth } from "./config/auth.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { ensureIndexes } from "./services/database.service.js";
import { GoogleGenAI } from "@google/genai";

async function createServer() {
  const { client, database } = await connectDatabase(env.mongodbUri);
  await ensureIndexes(database);
  const auth = createAuth(database, client);
  const stripe = env.stripeSecretKey ? new Stripe(env.stripeSecretKey) : null;
  const gemini = env.geminiApiKey ? new GoogleGenAI({ apiKey: env.geminiApiKey }) : null;
  return createApp(auth, database, client, stripe, gemini);
}

const app = await createServer();

if (!process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`ShopSathi AI API listening on http://localhost:${env.port}`);
  });
}

export default app;
