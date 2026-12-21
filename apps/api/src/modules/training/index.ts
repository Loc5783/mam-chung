import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import { TrainingController } from "./controller";
import { MongoExerciseRepository } from "./exercise.repository";
import { ExerciseService } from "./exercise.service";
import { trainingRoutes } from "./routes";
import { MongoWorkoutRepository } from "./workout.repository";
import { WorkoutService } from "./workout.service";

export function createTrainingRouter() {
  const exerciseRepository = new MongoExerciseRepository();
  const workoutRepository = new MongoWorkoutRepository();
  const exerciseService = new ExerciseService(
    exerciseRepository,
    mongoUserAccess,
    mongoTransactions,
  );
  const workoutService = new WorkoutService(
    workoutRepository,
    exerciseRepository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const controller = new TrainingController(exerciseService, workoutService);
  return trainingRoutes(controller);
}

export { trainingModels } from "./models";
export { trainingPaths, trainingSchemas } from "./openapi";
export { seedTrainingExercises } from "./seed";
