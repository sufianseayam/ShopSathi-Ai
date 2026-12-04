import { Router } from "express";
import { createCustomerController } from "../controllers/customer.controller.js";
import { requireCustomer } from "../middleware/auth.js";

export function createCustomerRoutes({ database, requireAuth, stripe }) {
  const router = Router();
  const controller = createCustomerController({ database, stripe });

  router.use(requireAuth, requireCustomer);
  router.get("/shops", controller.listShops);
  router.get("/shops/:shopId/products", controller.listProducts);
  router.post("/checkout", controller.createCheckout);
  router.get("/checkout/:sessionId", controller.checkoutStatus);

  return router;
}