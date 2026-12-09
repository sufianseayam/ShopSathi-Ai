import { z } from "zod";
import { env } from "../config/env.js";
import { asyncHandler } from "../utils/async-handler.js";
import { HttpError } from "../utils/http-error.js";
import { parseObjectId, parseOrThrow } from "../utils/validation.js";
import {
  createCustomerOrder,
  deleteCustomerOrder,
  findCustomerOrder,
  listCustomerOrders,
  updateCustomerOrder,
  validateSelectedVariants,
} from "../services/order.service.js";
import { findCustomerShop, listCustomerShops } from "../services/shop.service.js";
import { findCustomerProduct, listCustomerProducts } from "../services/product.service.js";

const productQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().max(100).optional(),
  category: z.string().max(100).optional(),
});
const checkoutSchema = z.object({
  shopId: z.string().regex(/^[a-f\d]{24}$/i),
  productId: z.string().regex(/^[a-f\d]{24}$/i),
  quantity: z.number().int().min(1).max(10).default(1),
  selectedVariants: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    option: z.string().trim().min(1).max(80),
  })).max(30).default([]),
});
const orderSchema = z.object({
  shopId: z.string().length(24),
  productId: z.string().length(24),
  quantity: z.number().int().min(1).max(100),
  selectedVariants: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    option: z.string().trim().min(1).max(80),
  })).max(30).default([]),
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(3).max(40),
  address: z.string().trim().min(5).max(500),
  notes: z.string().trim().max(1000).default(""),
});
const updateOrderSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().min(3).max(40).optional(),
  address: z.string().trim().min(5).max(500).optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine((values) => Object.keys(values).length > 0, "Provide at least one field to update.");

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
      response.json({ shops: await listCustomerShops(database) });
    }),

    getShop: asyncHandler(async (request, response) => {
      response.json({ shop: await findCustomerShop(database, request.params.shopId) });
    }),

    listProducts: asyncHandler(async (request, response) => {
      const query = parseOrThrow(productQuerySchema, request.query);
      const shop = await findCustomerShop(database, request.params.shopId);
      response.json(await listCustomerProducts(database, shop, query));
    }),

    getProduct: asyncHandler(async (request, response) => {
      const shop = await findCustomerShop(database, request.params.shopId);
      const product = await findCustomerProduct(database, shop, request.params.productId);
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
      if (product?.availability === "preorder") {
        throw new HttpError(409, "Pre-orders are not available through online checkout yet. Send an order request instead.");
      }
      if (!product || product.availability === "unavailable" || product.stockQuantity < values.quantity) {
        throw new HttpError(409, "This product is no longer available in the requested quantity.");
      }
      const selectedVariants = validateSelectedVariants(product, values.selectedVariants);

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
          selectedVariants,
          quantity: values.quantity,
          unitAmount,
          currency: "usd",
          status: "checkout_pending",
          createdAt: new Date(),
        };
        const inserted = await orders.insertOne(order);
        orderId = inserted.insertedId;

        const checkoutDescription = [
          reservedProduct.description,
          selectedVariants.length
            ? `Options: ${selectedVariants.map(({ name, option }) => `${name}: ${option}`).join(", ")}`
            : "",
        ].filter(Boolean).join("\n").slice(0, 500);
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
                ...(checkoutDescription ? { description: checkoutDescription } : {}),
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

    createOrder: asyncHandler(async (request, response) => {
      const values = parseOrThrow(orderSchema, request.body);
      const order = await createCustomerOrder(database, request.authUser, values);
      response.status(201).json({ order });
    }),

    listOrders: asyncHandler(async (request, response) => {
      response.json({ orders: await listCustomerOrders(database, request.authUser.id) });
    }),

    getOrder: asyncHandler(async (request, response) => {
      const order = await findCustomerOrder(database, request.authUser.id, request.params.orderId);
      response.json({ order });
    }),

    updateOrder: asyncHandler(async (request, response) => {
      const values = parseOrThrow(updateOrderSchema, request.body);
      const order = await updateCustomerOrder(database, request.authUser.id, request.params.orderId, values);
      response.json({ order });
    }),

    deleteOrder: asyncHandler(async (request, response) => {
      await deleteCustomerOrder(database, request.authUser.id, request.params.orderId);
      response.status(204).end();
    }),
  };
}
