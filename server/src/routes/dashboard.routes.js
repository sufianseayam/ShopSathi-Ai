import { Router } from "express";
import { createDashboardController } from "../controllers/dashboard.controller.js";
import { requireShopOwner } from "../middleware/auth.js";
import { createConversationController } from "../controllers/conversation.controller.js";
import { env } from "../config/env.js";

export function createDashboardRoutes({ database, requireAuth, gemini }) {
  const router = Router();
  const controller = createDashboardController(database);
  const conversations = createConversationController({
    database,
    gemini,
    geminiModel: env.geminiModel,
    geminiMaxProducts: env.geminiMaxProducts,
  });

  router.use(requireAuth, requireShopOwner);
  router.get("/summary", controller.summary);
  router.get("/conversations", conversations.listAllOwnerConversations);
  router.get("/shops/:shopId/conversations", conversations.listOwnerConversations);
  router.get("/shops/:shopId/conversations/:conversationId", conversations.getOwnerConversation);
  router.post("/shops/:shopId/conversations/:conversationId/summary", conversations.summarizeOwnerConversation);

  return router;
}
