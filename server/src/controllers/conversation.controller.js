import { z } from "zod";
import { asyncHandler } from "../utils/async-handler.js";
import { HttpError } from "../utils/http-error.js";
import { parseObjectId, parseOrThrow } from "../utils/validation.js";
import { findOwnedShop, listShops } from "../services/shop.service.js";
import { createGeminiService } from "../services/gemini.service.js";
import {
  buildReplyPrompt,
  buildShopContext,
  buildSummaryPrompt,
  findConversation,
  getOrCreateConversation,
} from "../services/conversation.service.js";

const messageSchema = z.object({
  message: z.string().trim().min(1).max(2000),
});

export function createConversationController({ database, gemini, geminiModel, geminiMaxProducts }) {
  const conversations = database.collection("conversations");
  const shops = database.collection("shops");
  const products = database.collection("products");
  const ai = createGeminiService(gemini, geminiModel);

  async function refreshSummary(conversationId) {
    const current = await conversations.findOne({ _id: conversationId });
    if (!current) return;
    const transcript = current.messages.slice(-50);
    const summaryText = await ai.generate(buildSummaryPrompt(transcript, current.customer), 500);
    const updatedAt = new Date();
    await conversations.updateOne(
      { _id: current._id, updatedAt: current.updatedAt },
      { $set: { summary: { text: summaryText, stale: false, updatedAt } } },
    );
  }

  return {
    openCustomerConversation: asyncHandler(async (request, response) => {
      const shopId = parseObjectId(request.params.shopId, "Shop ID");
      const shop = await shops.findOne({ _id: shopId, deleting: { $ne: true } });
      if (!shop) throw new HttpError(404, "Shop not found.");

      const conversation = await getOrCreateConversation(database, shopId, request.authUser.id, {
        name: request.authUser.name,
        email: request.authUser.email,
      });
      response.json({ conversation });
    }),

    getCustomerConversation: asyncHandler(async (request, response) => {
      const shopId = parseObjectId(request.params.shopId, "Shop ID");
      const conversation = await findConversation(database, {
        shopId,
        customerId: request.authUser.id,
        conversationId: request.params.conversationId,
      });
      response.json({ conversation });
    }),

    sendCustomerMessage: asyncHandler(async (request, response) => {
      if (!gemini) throw new HttpError(503, "Gemini chat is not configured on the server.");

      const values = parseOrThrow(messageSchema, request.body);
      const shopId = parseObjectId(request.params.shopId, "Shop ID");
      const shop = await shops.findOne({ _id: shopId, deleting: { $ne: true } });
      if (!shop) throw new HttpError(404, "Shop not found.");

      const conversation = await findConversation(database, {
        shopId,
        customerId: request.authUser.id,
        conversationId: request.params.conversationId,
      });

      const now = new Date();
      await conversations.updateOne(
        { _id: conversation._id },
        {
          $push: { messages: { role: "user", content: values.message, createdAt: now } },
          $set: {
            updatedAt: now,
            summary: {
              ...(conversation.summary?.text ? { text: conversation.summary.text } : {}),
              ...(conversation.summary?.updatedAt ? { updatedAt: conversation.summary.updatedAt } : {}),
              stale: true,
            },
          },
        },
      );

      const availableProducts = await products.find({
        shopId,
        $or: [
          { availability: "available", stockQuantity: { $gt: 0 } },
          { availability: "preorder" },
          { availability: { $exists: false }, stockQuantity: { $gt: 0 } },
        ],
      })
        .project({ name: 1, description: 1, category: 1, brand: 1, price: 1, discountPrice: 1, stockQuantity: 1, availability: 1, sku: 1, variants: 1 })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(geminiMaxProducts)
        .toArray();

      const recentConversation = conversation.messages.slice(-20);
      const prompt = buildReplyPrompt({
        shopContext: buildShopContext(shop, availableProducts),
        recentMessages: recentConversation,
        customerMessage: values.message,
      });

      let reply;
      try {
        reply = await ai.generate(prompt, 700);
      } catch (error) {
        console.error("Gemini customer reply generation failed:", {
          name: error?.name,
          status: error?.status,
          message: error?.message,
        });
        throw new HttpError(503, "The assistant is temporarily unavailable. Please try again.");
      }

      const repliedAt = new Date();
      await conversations.updateOne(
        { _id: conversation._id },
        {
          $push: { messages: { role: "assistant", content: reply, createdAt: repliedAt } },
          $set: { updatedAt: repliedAt },
        },
      );

      // Await this update so the serverless runtime does not stop before the summary is saved.
      await refreshSummary(conversation._id).catch((error) => {
        console.error("Customer conversation summary update failed:", error);
      });

      response.json({
        message: { role: "assistant", content: reply, createdAt: repliedAt },
      });
    }),

    listOwnerConversations: asyncHandler(async (request, response) => {
      const shop = await findOwnedShop(database, request.params.shopId, request.authUser.id);
      const results = await conversations.find({ shopId: shop._id })
        .project({ customerId: 1, customer: 1, messages: { $slice: -1 }, summary: 1, createdAt: 1, updatedAt: 1 })
        .sort({ updatedAt: -1 })
        .limit(100)
        .toArray();
      response.json({ conversations: results });
    }),

    listAllOwnerConversations: asyncHandler(async (request, response) => {
      const shopsList = await listShops(database, request.authUser.id);
      if (!shopsList.length) {
        response.json({ conversations: [] });
        return;
      }

      const shopNames = new Map(shopsList.map((shop) => [shop._id.toString(), shop.name]));
      const results = await conversations.find({ shopId: { $in: shopsList.map((shop) => shop._id) } })
        .project({ shopId: 1, customerId: 1, customer: 1, messages: { $slice: -1 }, summary: 1, createdAt: 1, updatedAt: 1 })
        .sort({ updatedAt: -1 })
        .limit(100)
        .toArray();
      response.json({
        conversations: results.map((conversation) => ({
          ...conversation,
          shopName: shopNames.get(conversation.shopId.toString()) || "Shop",
        })),
      });
    }),

    getOwnerConversation: asyncHandler(async (request, response) => {
      const shop = await findOwnedShop(database, request.params.shopId, request.authUser.id);
      const conversation = await findConversation(database, {
        shopId: shop._id,
        conversationId: request.params.conversationId,
      });
      response.json({ conversation });
    }),

    summarizeOwnerConversation: asyncHandler(async (request, response) => {
      if (!gemini) throw new HttpError(503, "Gemini summaries are not configured on the server.");

      const shop = await findOwnedShop(database, request.params.shopId, request.authUser.id);
      const conversation = await findConversation(database, {
        shopId: shop._id,
        conversationId: request.params.conversationId,
      });

      const transcript = conversation.messages.slice(-50);
      let summary;
      try {
        summary = await ai.generate(buildSummaryPrompt(transcript, conversation.customer), 500);
      } catch (error) {
        throw new HttpError(503, "The summary could not be generated. Please try again.");
      }

      const updatedAt = new Date();
      await conversations.updateOne(
        { _id: conversation._id },
        {
          $set: {
            summary: { text: summary, stale: false, updatedAt },
            updatedAt,
          },
        },
      );
      response.json({ summary: { text: summary, stale: false, updatedAt } });
    }),
  };
}
