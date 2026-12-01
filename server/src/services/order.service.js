import { HttpError } from "../utils/http-error.js";
import { findCustomerProduct } from "./product.service.js";
import { findCustomerShop } from "./shop.service.js";

export async function createCustomerOrder(database, user, values) {
  const shop = await findCustomerShop(database, values.shopId);
  const product = await findCustomerProduct(database, shop, values.productId);

  if (product.availability !== "preorder" && values.quantity > product.stockQuantity) {
    throw new HttpError(409, "Requested quantity exceeds the available stock.");
  }

  const productVariants = product.variants || [];
  if (values.selectedVariants.length !== productVariants.length) {
    throw new HttpError(400, "Select an option for every product variant.");
  }
  const selectedVariants = values.selectedVariants.map((selection) => {
    const variant = productVariants.find(({ name }) => name === selection.name);
    if (!variant || !variant.options.includes(selection.option)) {
      throw new HttpError(400, "One or more selected product options are invalid.");
    }
    return selection;
  });
  if (new Set(selectedVariants.map(({ name }) => name)).size !== selectedVariants.length) {
    throw new HttpError(400, "Each product option can only be selected once.");
  }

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
