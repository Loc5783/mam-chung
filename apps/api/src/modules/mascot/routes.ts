import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { MascotController } from "./controller";

export function mascotRoutes(controller: MascotController): Router {
  const router = Router();
  router.use("/mascot", auth);
  router.post("/mascot/parse", asyncHandler(controller.parse));
  router.post("/mascot/icons", asyncHandler(controller.icons));
  return router;
}
