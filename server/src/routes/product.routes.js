import { Router } from "express";
import { createProductController } from "../controllers/product.controller.js";
import { createImageUploadController } from "../controllers/upload.controller.js";
import { requireShopOwner } from "../middleware/auth.js";
import { createUploadMiddleware } from "../middleware/upload.js";

export function createProductRoutes({ database, requireAuth }) {
<<<<<<< HEAD
  // The router is mounted below /shops/:shopId/products. Inherit shopId from
  // that parent path so every product CRUD and image upload handler can use it.
=======
>>>>>>> dc7e696134eec716d9ecde8e5b30454191905176
  const router = Router({ mergeParams: true });
  const controller = createProductController({ database });
  const upload = createImageUploadController();

  router.use(requireAuth, requireShopOwner);
  router.post("/images", createUploadMiddleware(1), upload.productImages(database));
  router.post("/", controller.create);
  router.get("/", controller.list);
  router.get("/:productId", controller.get);
  router.patch("/:productId", controller.update);
  router.delete("/:productId", controller.remove);

  return router;
}
