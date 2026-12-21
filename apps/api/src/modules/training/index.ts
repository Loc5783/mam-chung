import { systemClock } from "../../core/clock";
import { mongoTransactions } from "../../core/transactions";
import { mongoUserAccess } from "../../core/users";
import { MongoBodyWeightRepository } from "./body-weight.repository";
import { BodyWeightService } from "./body-weight.service";
import { TrainingController } from "./controller";
import { MongoExerciseRepository } from "./exercise.repository";
import { ExerciseService } from "./exercise.service";
import { MongoTrainingHistoryRepository } from "./history.repository";
import { TrainingHistoryService } from "./history.service";
import { MongoProgressRepository } from "./progress.repository";
import { ProgressService } from "./progress.service";
import { trainingRoutes } from "./routes";
import { MongoRunRepository } from "./run.repository";
import { RunService } from "./run.service";
import { MongoWorkoutRepository } from "./workout.repository";
import { WorkoutService } from "./workout.service";

export function createTrainingRouter() {
  const exerciseRepository = new MongoExerciseRepository();
  const workoutRepository = new MongoWorkoutRepository();
  const runRepository = new MongoRunRepository();
  const bodyWeightRepository = new MongoBodyWeightRepository();
  const historyRepository = new MongoTrainingHistoryRepository();
  const progressRepository = new MongoProgressRepository();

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
  const runService = new RunService(
    runRepository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const bodyWeightService = new BodyWeightService(
    bodyWeightRepository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const historyService = new TrainingHistoryService(
    historyRepository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const progressService = new ProgressService(
    progressRepository,
    mongoUserAccess,
    mongoTransactions,
    systemClock,
  );
  const controller = new TrainingController(
    exerciseService,
    workoutService,
    runService,
    bodyWeightService,
    historyService,
    progressService,
  );
  return trainingRoutes(controller);
}

export { trainingModels } from "./models";
export { trainingPaths, trainingSchemas } from "./openapi";
export { seedTrainingExercises } from "./seed";
