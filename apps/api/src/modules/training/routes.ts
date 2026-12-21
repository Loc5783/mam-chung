import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { asyncHandler } from "../../utils/asyncHandler";
import { TrainingController } from "./controller";

export function trainingRoutes(controller: TrainingController): Router {
  const router = Router();
  router.use("/training", auth);

  router.get("/training/exercises", asyncHandler(controller.listExercises));
  router.post("/training/exercises", asyncHandler(controller.createExercise));
  router.delete(
    "/training/exercises/:id",
    asyncHandler(controller.deleteExercise),
  );
  router.get(
    "/training/exercises/:id/last",
    asyncHandler(controller.lastExercise),
  );

  router.post("/training/workouts", asyncHandler(controller.createWorkout));
  router.get("/training/workouts/:id", asyncHandler(controller.getWorkout));
  router.put("/training/workouts/:id", asyncHandler(controller.updateWorkout));
  router.delete(
    "/training/workouts/:id",
    asyncHandler(controller.deleteWorkout),
  );

  return router;
}
