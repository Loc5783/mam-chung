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

  router.post("/training/runs", asyncHandler(controller.createRun));
  router.put("/training/runs/:id", asyncHandler(controller.updateRun));
  router.delete("/training/runs/:id", asyncHandler(controller.deleteRun));

  router.get("/training/history", asyncHandler(controller.history));
  router.get("/training/plan-log", asyncHandler(controller.planLog));
  router.get(
    "/training/progress/strength",
    asyncHandler(controller.strengthProgress),
  );
  router.get(
    "/training/progress/running",
    asyncHandler(controller.runningProgress),
  );
  router.get(
    "/training/progress/weekly",
    asyncHandler(controller.weeklyProgress),
  );

  router.get("/training/body-weight", asyncHandler(controller.listBodyWeight));
  router.put(
    "/training/body-weight/:date",
    asyncHandler(controller.putBodyWeight),
  );
  router.delete(
    "/training/body-weight/:date",
    asyncHandler(controller.deleteBodyWeight),
  );

  router.get("/training/summary", asyncHandler(controller.summary));

  return router;
}
