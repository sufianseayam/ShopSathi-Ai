import { Router } from "express";
import { createCustomerController } from "../controllers/customer.controller.js";
import { requireCustomer } from "../middleware/auth.js";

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
