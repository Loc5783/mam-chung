import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { TodoController } from "./controller";

export function todoRoutes(controller: TodoController): Router {
  const router = Router();
  router.use("/todos", auth);

  router.get("/todos/summary", asyncHandler(controller.summary));
  router.get("/todos/stats", asyncHandler(controller.stats));
  router.get("/todos", asyncHandler(controller.list));
  router.put("/todos/order", asyncHandler(controller.order));
  router.post("/todos", asyncHandler(controller.create));
  router.patch("/todos/:id", asyncHandler(controller.update));
  router.post("/todos/:id/time", asyncHandler(controller.addTime));
  router.post("/todos/:id/complete", asyncHandler(controller.complete));
  router.post("/todos/:id/reopen", asyncHandler(controller.reopen));
  router.delete("/todos/:id", asyncHandler(controller.remove));

  return router;
}
