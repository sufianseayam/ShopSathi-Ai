import { z } from "zod";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/async-handler.js";
import { HttpError } from "../utils/http-error.js";
import { parseObjectId, parseOrThrow } from "../utils/validation.js";

const checkoutSchema = z.object({
  shopId: z.string().regex(/^[a-f\d]{24}$/i),
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().int().min(1).max(10).default(1),
});

function amountInCents(product) {
  const amount = Math.round(Number(product.discountPrice ?? product.price) * 100);
  if (!Number.isSafeInteger(amount) || amount < 50) {
    throw new HttpError(400, "Stripe requires a USD payment of at least $0.50.");
  }
  return amount;
}

export function createCustomerController({ database, stripe }) {
  const shops = database.collection("shops");
  const products = database.collection("products");
  const orders = database.collection("orders");

  async function restoreStock(productId, shopId, quantity) {
    await products.updateOne(
      { _id: productId, shopId },
      { $inc: { stockQuantity: quantity }, $set: { updatedAt: new Date() } },
    );
  }

  return {
    listShops: asyncHandler(async (request, response) => {
      const results = await shops.find({ deleting: { $ne: true } })
        .project({ name: 1, description: 1, logo: 1, slug: 1 })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      response.json({ shops: results });
    }),

    listProducts: asyncHandler(async (request, response) => {
      const shopId = parseObjectId(request.params.shopId, "Shop ID");
      const shop = await shops.findOne(
        { _id: shopId, deleting: { $ne: true } },
        { projection: { _id: 1 } },
      );
      if (!shop) throw new HttpError(404, "Shop not found.");

      const results = await products.find({
        shopId,
        stockQuantity: { $gt: 0 },
        availability: { $ne: "unavailable" },
      })
        .project({ name: 1, description: 1, images: 1, category: 1, price: 1, discountPrice: 1, stockQuantity: 1 })
        .sort({ createdAt: -1 })
        .limit(100)
        .toArray();
      response.json({ products: results });
    }),

    getProduct: asyncHandler(async (request, response) => {
      const shopId = parseObjectId(request.params.shopId, "Shop ID");
      const productId = parseObjectId(request.params.productId, "Product ID");
      const shop = await shops.findOne(
        { _id: shopId, deleting: { $ne: true } },
        { projection: { _id: 1 } },
      );
      if (!shop) throw new HttpError(404, "Shop not found.");

      const product = await products.findOne({
        _id: productId,
        shopId,
        stockQuantity: { $gt: 0 },
        availability: { $ne: "unavailable" },
      });
      if (!product) throw new HttpError(404, "Product not found or unavailable.");

      response.json({ product });
    }),

    createCheckout: asyncHandler(async (request, response) => {
      if (!stripe || !env.stripeWebhookSecret) {
        throw new HttpError(503, "Stripe payments require both API and webhook secrets on the server.");
      }

      const values = parseOrThrow(checkoutSchema, request.body);
      const shopId = parseObjectId(values.shopId, "Shop ID");
      const productId = parseObjectId(values.productId, "Product ID");
      const shop = await shops.findOne({ _id: shopId, deleting: { $ne: true } });
      if (!shop) throw new HttpError(404, "Shop not found.");

      const product = await products.findOne({ _id: productId, shopId });
      if (!product || product.availability === "unavailable" || product.stockQuantity < values.quantity) {
        throw new HttpError(409, "This product is no longer available in the requested quantity.");
      }

      const reservedProduct = await products.findOneAndUpdate(
        {
          _id: productId,
          shopId,
          availability: { $ne: "unavailable" },
          stockQuantity: { $gte: values.quantity },
        },
        { $inc: { stockQuantity: -values.quantity }, $set: { updatedAt: new Date() } },
        { returnDocument: "after" },
      );
      if (!reservedProduct) {
        throw new HttpError(409, "This product just sold out. Please refresh the catalog.");
      }

      let orderId;
      let sessionCreated = false;
      try {
        const unitAmount = amountInCents(reservedProduct);
        const order = {
          buyerId: request.authUser.id,
          buyerEmail: request.authUser.email || "",
          shopId,
          shopName: shop.name,
          productId,
          productName: reservedProduct.name,
          quantity: values.quantity,
          unitAmount,
          currency: "usd",
          status: "checkout_pending",
          createdAt: new Date(),
        };
        const inserted = await orders.insertOne(order);
        orderId = inserted.insertedId;

        const baseUrl = env.clientUrl.replace(/\/$/, "");
        const session = await stripe.checkout.sessions.create({
          mode: "payment",
          allowed_payment_method_types: ["card"],
          client_reference_id: request.authUser.id,
          ...(request.authUser.email ? { customer_email: request.authUser.email } : {}),
          line_items: [{
            price_data: {
              currency: "usd",
              product_data: {
                name: reservedProduct.name,
                ...(reservedProduct.description ? { description: reservedProduct.description.slice(0, 500) } : {}),
                ...(reservedProduct.images?.[0]?.url ? { images: [reservedProduct.images[0].url] } : {}),
              },
              unit_amount: unitAmount,
            },
            quantity: values.quantity,
          }],
          shipping_address_collection: { allowed_countries: env.stripeShippingCountries },
          expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
          success_url: `${baseUrl}/customer/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${baseUrl}/customer/checkout/cancel`,
          metadata: {
            orderId: orderId.toString(),
            buyerId: request.authUser.id,
            shopId: shopId.toString(),
            productId: productId.toString(),
          },
        });
        sessionCreated = true;
        response.status(201).json({ url: session.url });
      } catch (error) {
        if (!sessionCreated) {
          if (orderId) await orders.deleteOne({ _id: orderId, status: "checkout_pending" });
          await restoreStock(productId, shopId, values.quantity);
        }
        throw error;
      }
    }),

    checkoutStatus: asyncHandler(async (request, response) => {
      if (!stripe) throw new HttpError(503, "Stripe payments are not configured on the server.");
      const sessionId = request.params.sessionId;
      if (!/^cs_(?:test_|live_)[A-Za-z0-9]+$/.test(sessionId)) {
        throw new HttpError(400, "Invalid checkout session ID.");
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.client_reference_id !== request.authUser.id) {
        throw new HttpError(404, "Checkout session not found.");
      }
      response.json({ paymentStatus: session.payment_status });
    }),
  };
}