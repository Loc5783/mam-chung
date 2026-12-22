import { Request, Response } from "express";
import { BodyWeightService } from "./body-weight.service";
import { ExerciseService } from "./exercise.service";
import { TrainingHistoryService } from "./history.service";
import { ProgressService } from "./progress.service";
import { RunService } from "./run.service";
import { WorkoutService } from "./workout.service";

export class TrainingController {
  constructor(
    private readonly exercises: ExerciseService,
    private readonly workouts: WorkoutService,
    private readonly runs: RunService,
    private readonly bodyWeight: BodyWeightService,
    private readonly historyService: TrainingHistoryService,
    private readonly progressService: ProgressService,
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

  createRun = async (req: Request, res: Response) => {
    res.status(201).json(await this.runs.create(req.user!.id, req.body));
  };

  updateRun = async (req: Request, res: Response) => {
    res.json(await this.runs.update(req.user!.id, req.params.id, req.body));
  };

  deleteRun = async (req: Request, res: Response) => {
    await this.runs.remove(req.user!.id, req.params.id, req.body);
    res.sendStatus(204);
  };

  history = async (req: Request, res: Response) => {
    res.json(await this.historyService.history(req.user!.id, req.query));
  };

  strengthProgress = async (req: Request, res: Response) => {
    res.json(await this.progressService.strength(req.user!.id, req.query));
  };

  runningProgress = async (req: Request, res: Response) => {
    res.json(await this.progressService.running(req.user!.id, req.query));
  };

  weeklyProgress = async (req: Request, res: Response) => {
    res.json(await this.progressService.weekly(req.user!.id, req.query));
  };

  listBodyWeight = async (req: Request, res: Response) => {
    res.json(await this.bodyWeight.list(req.user!.id, req.query));
  };

  putBodyWeight = async (req: Request, res: Response) => {
    res.json(
      await this.bodyWeight.put(req.user!.id, req.params.date, req.body),
    );
  };

  deleteBodyWeight = async (req: Request, res: Response) => {
    await this.bodyWeight.remove(req.user!.id, req.params.date);
    res.sendStatus(204);
  };

  planLog = async (req: Request, res: Response) => {
    res.json(await this.historyService.planLog(req.user!.id, req.query));
  };

  summary = async (req: Request, res: Response) => {
    res.json(await this.historyService.summary(req.user!.id, req.query));
  };
}
