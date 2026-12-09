import { Router } from "express";
import { createAuthMiddleware } from "../middleware/auth.js";
import { createCustomerRoutes } from "./customer.routes.js";
import { createDashboardRoutes } from "./dashboard.routes.js";
import { createProductRoutes } from "./product.routes.js";
import { createShopRoutes } from "./shop.routes.js";
import { createCustomerRoutes } from "./customer.routes.js";
import healthRoutes from "./health.routes.js";

export default function apiRoutes({ auth, database, client, stripe, gemini }) {
  const router = Router();
  const requireAuth = createAuthMiddleware(auth);

  router.use(healthRoutes);
<<<<<<< HEAD
  router.use("/customer", createCustomerRoutes({ database, requireAuth, stripe, gemini }));
  router.use("/dashboard", createDashboardRoutes({ database, requireAuth, gemini }));
=======
  router.use("/dashboard", createDashboardRoutes({ database, requireAuth }));
  router.use("/customer", createCustomerRoutes({ database, requireAuth }));
>>>>>>> dc7e696134eec716d9ecde8e5b30454191905176
  router.use("/shops", createShopRoutes({ database, client, requireAuth }));
  router.use("/shops/:shopId/products", createProductRoutes({ database, requireAuth }));

  return router;
}
