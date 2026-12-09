import { Router } from "express";
import { createCustomerController } from "../controllers/customer.controller.js";
import { requireCustomer } from "../middleware/auth.js";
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
  router.get("/shops/:shopId", controller.getShop);
  router.get("/shops/:shopId/products", controller.listProducts);
  router.get("/shops/:shopId/products/:productId", controller.getProduct);
  router.get("/orders", controller.listOrders);
  router.post("/orders", controller.createOrder);
  router.get("/orders/:orderId", controller.getOrder);
  router.patch("/orders/:orderId", controller.updateOrder);
  router.delete("/orders/:orderId", controller.deleteOrder);
  router.post("/checkout", controller.createCheckout);
  router.get("/checkout/:sessionId", controller.checkoutStatus);
  router.post("/shops/:shopId/conversations", conversations.openCustomerConversation);
  router.get("/shops/:shopId/conversations/:conversationId", conversations.getCustomerConversation);
  router.post("/shops/:shopId/conversations/:conversationId/messages", conversations.sendCustomerMessage);

  return router;
}
