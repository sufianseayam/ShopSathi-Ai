import { HttpError } from "../utils/http-error.js";
import { parseObjectId } from "../utils/validation.js";
import { findCustomerProduct } from "./product.service.js";
import { findCustomerShop } from "./shop.service.js";

export function validateSelectedVariants(product, selectedVariants = []) {
  const productVariants = product.variants || [];
  if (selectedVariants.length !== productVariants.length) {
    throw new HttpError(400, "Select an option for every product variant.");
  }
  const validatedVariants = selectedVariants.map((selection) => {
    const variant = productVariants.find(({ name }) => name === selection.name);
    if (!variant || !variant.options.includes(selection.option)) {
      throw new HttpError(400, "One or more selected product options are invalid.");
    }
    return selection;
  });
  if (new Set(validatedVariants.map(({ name }) => name)).size !== validatedVariants.length) {
    throw new HttpError(400, "Each product option can only be selected once.");
  }
  return validatedVariants;
}

export async function createCustomerOrder(database, user, values) {
  const shop = await findCustomerShop(database, values.shopId);
  const product = await findCustomerProduct(database, shop, values.productId);

  if (product.availability !== "preorder" && values.quantity > product.stockQuantity) {
    throw new HttpError(409, "Requested quantity exceeds the available stock.");
  }

  const selectedVariants = validateSelectedVariants(product, values.selectedVariants);

  const unitPrice = product.discountPrice ?? product.price;
  const now = new Date();
  const order = {
    customerId: user.id,
    shopId: shop._id,
    productId: product._id,
    shopName: shop.name,
    product: {
      name: product.name,
      sku: product.sku,
      image: product.images?.[0]?.url || "",
      unitPrice,
    },
    quantity: values.quantity,
    selectedVariants,
    subtotal: unitPrice * values.quantity,
    customer: {
      name: values.name,
      phone: values.phone,
      address: values.address,
      notes: values.notes,
    },
    status: "pending",
    paymentStatus: "not_started",
    createdAt: now,
    updatedAt: now,
  };
  const result = await database.collection("orders").insertOne(order);
  return { ...order, _id: result.insertedId };
}

export async function listCustomerOrders(database, userId) {
  const id = String(userId);
  return database.collection("orders")
    .find({ $or: [{ customerId: id }, { buyerId: id }] })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
}

export async function findCustomerOrder(database, userId, orderId) {
  const id = String(userId);
  const order = await database.collection("orders").findOne({
    _id: parseObjectId(orderId, "Order ID"),
    $or: [{ customerId: id }, { buyerId: id }],
  });
  if (!order) throw new HttpError(404, "Order not found.");
  return order;
}

export async function updateCustomerOrder(database, userId, orderId, values) {
  const id = String(userId);
  const updates = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [`customer.${key}`, value]),
  );
  const order = await database.collection("orders").findOneAndUpdate(
    {
      _id: parseObjectId(orderId, "Order ID"),
      customerId: id,
      status: "pending",
    },
    { $set: { ...updates, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (order) return order;

  const existing = await findCustomerOrder(database, userId, orderId);
  throw new HttpError(409, existing.status === "pending"
    ? "Only order requests can be edited."
    : "Only pending order requests can be edited.");
}

export async function deleteCustomerOrder(database, userId, orderId) {
  const existing = await findCustomerOrder(database, userId, orderId);
  if (!existing.customerId || existing.status !== "pending") {
    throw new HttpError(409, "Only pending order requests can be cancelled.");
  }

  const result = await database.collection("orders").deleteOne({
    _id: existing._id,
    customerId: String(userId),
    status: "pending",
  });
  if (result.deletedCount !== 1) {
    throw new HttpError(409, "This order request has already changed and cannot be cancelled.");
  }
  return { deleted: true };
}
