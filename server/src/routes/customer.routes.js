import { Router } from "express";
import { createCustomerController } from "../controllers/customer.controller.js";
import { requireCustomer } from "../middleware/auth.js";
<<<<<<< HEAD
import { createConversationController } from "../controllers/conversation.controller.js";
import { env } from "../config/env.js";

export function createCustomerRoutes({ database, requireAuth, stripe, gemini }) {
  const router = Router();
  const controller = createCustomerController({ database, stripe });
  const conversations = createConversationController({
    database,
    gemini,
    geminiModel: env.geminiModel,
    geminiMaxProducts: env.geminiMaxProducts,
  });

  router.use(requireAuth, requireCustomer);
  router.get("/shops", controller.listShops);
  router.get("/shops/:shopId/products", controller.listProducts);
  router.get("/shops/:shopId/products/:productId", controller.getProduct);
  router.post("/checkout", controller.createCheckout);
  router.get("/checkout/:sessionId", controller.checkoutStatus);
  router.post("/shops/:shopId/conversations", conversations.openCustomerConversation);
  router.get("/shops/:shopId/conversations/:conversationId", conversations.getCustomerConversation);
  router.post("/shops/:shopId/conversations/:conversationId/messages", conversations.sendCustomerMessage);

  return router;
}
=======

export function createCustomerRoutes({ database, requireAuth }) {
  const router = Router();
  const controller = createCustomerController({ database });

  router.use(requireAuth, requireCustomer);
  router.get("/shops", controller.listShops);
  router.get("/shops/:shopId", controller.getShop);
  router.get("/shops/:shopId/products", controller.listProducts);
  router.get("/shops/:shopId/products/:productId", controller.getProduct);
  router.post("/orders", controller.createOrder);

  return router;
}
>>>>>>> dc7e696134eec716d9ecde8e5b30454191905176
