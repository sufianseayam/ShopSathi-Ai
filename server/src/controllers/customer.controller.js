import { z } from "zod";
import { asyncHandler } from "../utils/async-handler.js";
import { parseOrThrow } from "../utils/validation.js";
import {
  findCustomerProduct,
  listCustomerProducts,
} from "../services/product.service.js";
import {
  findCustomerShop,
  listCustomerShops,
} from "../services/shop.service.js";
import { createCustomerOrder } from "../services/order.service.js";

const querySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  search: z.string().max(100).optional(),
  category: z.string().max(100).optional(),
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

export function createCustomerController({ database }) {
  return {
    listShops: asyncHandler(async (request, response) => {
      response.json({ shops: await listCustomerShops(database) });
    }),

    getShop: asyncHandler(async (request, response) => {
      response.json({ shop: await findCustomerShop(database, request.params.shopId) });
    }),

    listProducts: asyncHandler(async (request, response) => {
      const query = parseOrThrow(querySchema, request.query);
      const shop = await findCustomerShop(database, request.params.shopId);
      response.json(await listCustomerProducts(database, shop, query));
    }),

    getProduct: asyncHandler(async (request, response) => {
      const shop = await findCustomerShop(database, request.params.shopId);
      const product = await findCustomerProduct(database, shop, request.params.productId);
      response.json({ product });
    }),

    createOrder: asyncHandler(async (request, response) => {
      const values = parseOrThrow(orderSchema, request.body);
      const order = await createCustomerOrder(database, request.authUser, values);
      response.status(201).json({ order });
    }),
  };
}
