import { Request, Response } from "express";
import { ExerciseService } from "./exercise.service";
import { WorkoutService } from "./workout.service";

export class TrainingController {
  constructor(
    private readonly exercises: ExerciseService,
    private readonly workouts: WorkoutService,
  ) {}

  listExercises = async (req: Request, res: Response) => {
    res.json(await this.exercises.list(req.user!.id, req.query));
  };

  createExercise = async (req: Request, res: Response) => {
    res.status(201).json(await this.exercises.create(req.user!.id, req.body));
  };

  deleteExercise = async (req: Request, res: Response) => {
    await this.exercises.remove(req.user!.id, req.params.id);
    res.sendStatus(204);
  };

  lastExercise = async (req: Request, res: Response) => {
    res.json(await this.exercises.last(req.user!.id, req.params.id, req.query));
  };

  createWorkout = async (req: Request, res: Response) => {
    res.status(201).json(await this.workouts.create(req.user!.id, req.body));
  };

  getWorkout = async (req: Request, res: Response) => {
    res.json(await this.workouts.get(req.user!.id, req.params.id));
  };

  updateWorkout = async (req: Request, res: Response) => {
    res.json(await this.workouts.update(req.user!.id, req.params.id, req.body));
  };

  deleteWorkout = async (req: Request, res: Response) => {
    await this.workouts.remove(req.user!.id, req.params.id, req.body);
    res.sendStatus(204);
  };
}
