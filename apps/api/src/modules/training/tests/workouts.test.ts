process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";

import express from "express";
import jwt from "jsonwebtoken";
import mongoose, { ClientSession } from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { env } from "../../../config/env";
import { Clock } from "../../../core/clock";
import {
  mongoTransactions,
  TransactionRunner,
} from "../../../core/transactions";
import { mongoUserAccess, UserAccess } from "../../../core/users";
import { errorHandler } from "../../../middlewares/errorHandler";
import { RefreshToken } from "../../auth/model";
import { User } from "../../users/model";
import { MongoBodyWeightRepository } from "../body-weight.repository";
import { BodyWeightService } from "../body-weight.service";
import { TrainingController } from "../controller";
import { MongoExerciseRepository } from "../exercise.repository";
import { ExerciseService } from "../exercise.service";
import { MongoTrainingHistoryRepository } from "../history.repository";
import { TrainingHistoryService } from "../history.service";
import { createTrainingRouter } from "../index";
import {
  TrainingExercise,
  TrainingSession,
  TrainingSet,
  trainingModels,
} from "../models";
import { MongoProgressRepository } from "../progress.repository";
import { ProgressService } from "../progress.service";
import { trainingRoutes } from "../routes";
import { MongoRunRepository } from "../run.repository";
import { RunService } from "../run.service";
import { seedTrainingExercises } from "../seed";
import {
  ExerciseLookup,
  ExerciseRepository,
  WorkoutRepository,
} from "../types";
import { MongoWorkoutRepository } from "../workout.repository";
import { WorkoutService } from "../workout.service";

let replica: MongoMemoryReplSet;
let userA: string;
let userB: string;
let tokenA: string;
let tokenB: string;
let benchId: string;
let squatId: string;

const fixedNow = new Date("2026-12-21T05:00:00.000Z"); // 2026-12-21 12:00 Asia/Ho_Chi_Minh
const fixedClock: Clock = { now: () => fixedNow };

const signToken = (userId: string, family: string) =>
  jwt.sign({ version: 0, family }, env.JWT_SECRET, {
    subject: userId,
    issuer: "mam-chung",
    audience: "mam-chung-web",
    expiresIn: "15m",
  });

function buildTestApp(clock: Clock = fixedClock) {
  const exerciseRepo = new MongoExerciseRepository();
  const workoutRepo = new MongoWorkoutRepository();
  const exercises = new ExerciseService(
    exerciseRepo,
    mongoUserAccess,
    mongoTransactions,
  );
  const workouts = new WorkoutService(
    workoutRepo,
    exerciseRepo,
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const runs = new RunService(
    new MongoRunRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const bodyWeight = new BodyWeightService(
    new MongoBodyWeightRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const history = new TrainingHistoryService(
    new MongoTrainingHistoryRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const progress = new ProgressService(
    new MongoProgressRepository(),
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const controller = new TrainingController(
    exercises,
    workouts,
    runs,
    bodyWeight,
    history,
    progress,
  );
  const app = express();
  app.use(express.json());
  app.use("/api", trainingRoutes(controller));
  app.use(errorHandler);
  return { app, exercises, workouts };
}

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({
    binary: { version: "7.0.14" },
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });
  await mongoose.connect(replica.getUri());
  for (const m of [User, RefreshToken, ...trainingModels]) {
    await m.init();
  }
}, 180000);

afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

beforeEach(async () => {
  for (const m of [User, RefreshToken, ...trainingModels]) {
    await m.collection.deleteMany({});
  }
  const created = await User.create([
    {
      name: "Minh",
      email: "minh@training.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      name: "Lan",
      email: "lan@training.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
  ]);
  [userA, userB] = created.map((u) => u.id as string);
  await RefreshToken.create([
    {
      userId: userA,
      tokenHash: "a".repeat(64),
      family: "fa",
      securityVersion: 0,
      expiresAt: new Date(Date.now() + 86400000),
    },
    {
      userId: userB,
      tokenHash: "b".repeat(64),
      family: "fb",
      securityVersion: 0,
      expiresAt: new Date(Date.now() + 86400000),
    },
  ]);
  tokenA = signToken(userA, "fa");
  tokenB = signToken(userB, "fb");

  await seedTrainingExercises();
  benchId = (await TrainingExercise.findOne({ systemKey: "bench" }))!
    .id as string;
  squatId = (await TrainingExercise.findOne({ systemKey: "squat" }))!
    .id as string;
});

describe("B1.1 Exercises and atomic strength workouts", () => {
  it("seeds default exercises idempotently, allows custom exercise CRUD, and blocks deleting system exercises with 403 SYSTEM_EXERCISE", async () => {
    await seedTrainingExercises();
    const { app } = buildTestApp();

    const listRes = await request(app)
      .get("/api/training/exercises")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(36);
    expect(
      listRes.body.items.every((e: { isSystem: boolean }) => e.isSystem),
    ).toBe(true);

    const createRes = await request(app)
      .post("/api/training/exercises")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ name: "  Hip Thrust  ", muscleGroup: "Chân" });
    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      name: "Hip Thrust",
      muscleGroup: "Chân",
      isSystem: false,
    });

    const otherList = await request(app)
      .get("/api/training/exercises")
      .set("Authorization", `Bearer ${tokenB}`);
    expect(otherList.body.items).toHaveLength(36);

    const systemDel = await request(app)
      .delete(`/api/training/exercises/${benchId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(systemDel.status).toBe(403);
    expect(systemDel.body.error.code).toBe("SYSTEM_EXERCISE");

    const foreignDel = await request(app)
      .delete(`/api/training/exercises/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenB}`);
    expect(foreignDel.status).toBe(404);

    const ownDel = await request(app)
      .delete(`/api/training/exercises/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(ownDel.status).toBe(204);

    const secondDel = await request(app)
      .delete(`/api/training/exercises/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(secondDel.status).toBe(404);
  });

  it("saves 2 exercises x 3 sets in exact sent order and rolls back completely when an exercise is invalid", async () => {
    const { workouts } = buildTestApp();
    // Pick order where first exerciseId > second exerciseId lexicographically to prove order is not sorted by ObjectId
    const [firstId, secondId] =
      squatId > benchId ? [squatId, benchId] : [benchId, squatId];

    const created = await workouts.create(userA, {
      date: "2026-12-21",
      durationMinutes: 55,
      notes: "Buổi tạ đầu tuần",
      exercises: [
        {
          exerciseId: firstId,
          sets: [
            { weight: 80, reps: 8 },
            { weight: 85, reps: 6 },
            { weight: 90, reps: 5 },
          ],
        },
        {
          exerciseId: secondId,
          sets: [
            { weight: 60, reps: 10 },
            { weight: 65, reps: 8 },
            { weight: 70, reps: 6 },
          ],
        },
      ],
    });

    expect(created).toMatchObject({
      kind: "strength",
      date: "2026-12-21",
      durationMinutes: 55,
      notes: "Buổi tạ đầu tuần",
      revision: 0,
    });
    expect(created.exercises.map((e) => e.exerciseId)).toEqual([
      firstId,
      secondId,
    ]);
    expect(created.exercises[0].sets).toEqual([
      { weight: 80, reps: 8 },
      { weight: 85, reps: 6 },
      { weight: 90, reps: 5 },
    ]);
    expect(created.exercises[1].sets).toEqual([
      { weight: 60, reps: 10 },
      { weight: 65, reps: 8 },
      { weight: 70, reps: 6 },
    ]);

    const loaded = await workouts.get(userA, created.id);
    expect(loaded).toEqual(created);

    // Clear DB and attempt saving a workout where the 2nd exercise is invalid
    await TrainingSession.collection.deleteMany({});
    await TrainingSet.collection.deleteMany({});

    const missingExerciseId = new mongoose.Types.ObjectId().toString();
    await expect(
      workouts.create(userA, {
        date: "2026-12-21",
        exercises: [
          {
            exerciseId: firstId,
            sets: [{ weight: 60, reps: 8 }],
          },
          {
            exerciseId: missingExerciseId,
            sets: [{ weight: 50, reps: 10 }],
          },
        ],
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
      message: "Không tìm thấy bài tập.",
    });

    expect(await TrainingSession.countDocuments({})).toBe(0);
    expect(await TrainingSet.countDocuments({})).toBe(0);
  });

  it("rejects duplicate exercises with 400 DUPLICATE_EXERCISE, future dates with 400 FUTURE_DATE, and invalid limits", async () => {
    const { workouts } = buildTestApp();

    await expect(
      workouts.create(userA, {
        date: "2026-12-21",
        exercises: [
          { exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] },
          { exerciseId: benchId, sets: [{ weight: 65, reps: 6 }] },
        ],
      }),
    ).rejects.toMatchObject({ status: 400, code: "DUPLICATE_EXERCISE" });

    await expect(
      workouts.create(userA, {
        date: "2026-12-22",
        exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
      }),
    ).rejects.toMatchObject({ status: 400, code: "FUTURE_DATE" });

    for (const invalid of [
      { date: "2026-12-21", exercises: [] },
      {
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [] }],
      },
      {
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [{ weight: -1, reps: 5 }] }],
      },
      {
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [{ weight: 1001, reps: 5 }] }],
      },
      {
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [{ weight: 50, reps: 0 }] }],
      },
      {
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [{ weight: 50, reps: 1.5 }] }],
      },
      {
        date: "2026-12-21",
        durationMinutes: 0,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 50, reps: 5 }] }],
      },
      {
        date: "2026-12-21",
        extraField: true,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 50, reps: 5 }] }],
      },
    ]) {
      await expect(workouts.create(userA, invalid)).rejects.toThrow();
    }
  });

  it("updates set count 3 -> 2 -> 4 without unique index collision, enforces revision 409 TRAINING_CHANGED, and isolates users with 404", async () => {
    const { workouts } = buildTestApp();

    const w0 = await workouts.create(userA, {
      date: "2026-12-20",
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 60, reps: 10 },
            { weight: 65, reps: 8 },
            { weight: 70, reps: 6 },
          ],
        },
      ],
    });
    expect(w0.revision).toBe(0);

    const w1 = await workouts.update(userA, w0.id, {
      date: "2026-12-20",
      revision: 0,
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 62.5, reps: 10 },
            { weight: 67.5, reps: 8 },
          ],
        },
      ],
    });
    expect(w1.revision).toBe(1);
    expect(w1.exercises[0].sets).toHaveLength(2);

    const w2 = await workouts.update(userA, w0.id, {
      date: "2026-12-20",
      durationMinutes: 45,
      notes: "Tăng lên 4 hiệp",
      revision: 1,
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 50, reps: 12 },
            { weight: 60, reps: 10 },
            { weight: 70, reps: 8 },
            { weight: 75, reps: 6 },
          ],
        },
      ],
    });
    expect(w2.revision).toBe(2);
    expect(w2.exercises[0].sets).toHaveLength(4);

    // Stale revision on update and delete -> 409 TRAINING_CHANGED
    await expect(
      workouts.update(userA, w0.id, {
        date: "2026-12-20",
        revision: 1,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
      }),
    ).rejects.toMatchObject({ status: 409, code: "TRAINING_CHANGED" });

    await expect(
      workouts.remove(userA, w0.id, { revision: 1 }),
    ).rejects.toMatchObject({ status: 409, code: "TRAINING_CHANGED" });

    // Foreign user -> 404 NOT_FOUND
    await expect(workouts.get(userB, w0.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    await expect(
      workouts.update(userB, w0.id, {
        date: "2026-12-20",
        revision: 2,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
      }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
    await expect(
      workouts.remove(userB, w0.id, { revision: 2 }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // Valid delete
    await workouts.remove(userA, w0.id, { revision: 2 });
    await expect(workouts.get(userA, w0.id)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
    expect(
      await TrainingSet.countDocuments({ sessionId: w0.id, deletedAt: null }),
    ).toBe(0);
  });

  it("preserves legacy rpe, setType, done on update, allows editing already-included deleted exercises, and supports last with excludeWorkoutId", async () => {
    const { exercises, workouts } = buildTestApp();

    const custom = await exercises.create(userA, {
      name: "Cable Fly",
      muscleGroup: "Ngực",
    });

    // Simulate legacy session and sets directly in collections (missing new fields, having rpe/setType/done)
    const [legacySession] = await TrainingSession.create([
      {
        userId: userA,
        date: "2026-12-18",
        notes: "Buổi cũ",
        revision: 3,
      },
    ]);
    await TrainingSet.create([
      {
        userId: userA,
        sessionId: legacySession._id,
        exerciseId: benchId,
        exerciseName: "Bench Press",
        muscleGroup: "Ngực",
        setNumber: 1,
        weight: 20,
        reps: 15,
        done: true,
        setType: "warmup",
        rpe: 6,
      },
      {
        userId: userA,
        sessionId: legacySession._id,
        exerciseId: benchId,
        exerciseName: "Bench Press",
        muscleGroup: "Ngực",
        setNumber: 2,
        weight: 70,
        reps: 8,
        done: false,
        setType: "dropset",
        rpe: 9.5,
      },
      {
        userId: userA,
        sessionId: legacySession._id,
        exerciseId: custom.id,
        exerciseName: "Cable Fly",
        muscleGroup: "Ngực",
        setNumber: 1,
        weight: 15,
        reps: 12,
        done: true,
        setType: "working",
        rpe: 8,
      },
    ]);

    // Soft-delete the custom exercise
    await exercises.remove(userA, custom.id);

    // Still readable
    const readLegacy = await workouts.get(userA, legacySession.id as string);
    expect(readLegacy.durationMinutes).toBeNull();
    expect(readLegacy.exercises).toHaveLength(2);

    // Still editable with the deleted exercise because it was already in this workout
    const updated = await workouts.update(userA, legacySession.id as string, {
      date: "2026-12-18",
      revision: 3,
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 25, reps: 12 },
            { weight: 72.5, reps: 8 },
            { weight: 75, reps: 6 },
          ],
        },
        {
          exerciseId: custom.id,
          sets: [{ weight: 17.5, reps: 12 }],
        },
      ],
    });
    expect(updated.revision).toBe(4);

    const activeSets = await TrainingSet.find({
      sessionId: legacySession._id,
      deletedAt: null,
    }).sort({ exerciseOrder: 1, setNumber: 1 });
    expect(activeSets).toHaveLength(4);
    expect(activeSets[0]).toMatchObject({
      weight: 25,
      reps: 12,
      setType: "warmup",
      rpe: 6,
      done: true,
    });
    expect(activeSets[1]).toMatchObject({
      weight: 72.5,
      reps: 8,
      setType: "dropset",
      rpe: 9.5,
      done: false,
    });
    expect(activeSets[2]).toMatchObject({
      weight: 75,
      reps: 6,
      setType: "working",
      rpe: null,
      done: true,
    });
    expect(activeSets[3]).toMatchObject({
      exerciseName: "Cable Fly",
      weight: 17.5,
      reps: 12,
      setType: "working",
      rpe: 8,
      done: true,
    });

    // Deleted exercise CANNOT be used in a brand new workout
    await expect(
      workouts.create(userA, {
        date: "2026-12-21",
        exercises: [
          { exerciseId: custom.id, sets: [{ weight: 15, reps: 12 }] },
        ],
      }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // Create a newer workout on 2026-12-21 for testing `last` and `excludeWorkoutId`
    const newer = await workouts.create(userA, {
      date: "2026-12-21",
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 80, reps: 5 },
            { weight: 82.5, reps: 5 },
          ],
        },
      ],
    });

    const latestPerf = await exercises.last(userA, benchId, {});
    expect(latestPerf).toEqual({
      date: "2026-12-21",
      sets: [
        { weight: 80, reps: 5 },
        { weight: 82.5, reps: 5 },
      ],
    });

    // Excluding newer workout falls back to 2026-12-18 and skips the set with done: false!
    const prevPerf = await exercises.last(userA, benchId, {
      excludeWorkoutId: newer.id,
    });
    expect(prevPerf).toEqual({
      date: "2026-12-18",
      sets: [
        { weight: 25, reps: 12 },
        { weight: 75, reps: 6 },
      ],
    });

    // Unused exercise returns { date: null, sets: [] }
    expect(await exercises.last(userA, squatId, {})).toEqual({
      date: null,
      sets: [],
    });
  });

  it("supports pure in-memory repositories and exposes createTrainingRouter for HTTP endpoints", async () => {
    const fakeSession = {} as ClientSession;
    const fakeTx: TransactionRunner = {
      run: (work) => work(fakeSession),
    };
    const fakeUsers: UserAccess = {
      read: async (id) => ({ id, name: "Test", timezone: "Asia/Ho_Chi_Minh" }),
      lock: async (id) => ({ id, name: "Test", timezone: "Asia/Ho_Chi_Minh" }),
    };
    const fakeLookup: ExerciseLookup = {
      findAccessibleByIds: async (_uid, ids) =>
        new Map(
          ids.map((id) => [id, { id, name: "Bench", muscleGroup: "Ngực" }]),
        ),
    };
    let createdCount = 0;
    const fakeWorkoutRepo: WorkoutRepository = {
      create: async (_uid, data) => {
        createdCount++;
        return {
          id: "507f1f77bcf86cd799439011",
          date: data.date,
          durationMinutes: data.durationMinutes,
          notes: data.notes,
          revision: 0,
          sets: data.sets.map((s) => ({
            ...s,
            done: true,
            setType: "working" as const,
            rpe: null,
          })),
        };
      },
      findById: async () => null,
      replace: async () => {
        throw new Error("not used");
      },
      softDelete: async () => undefined,
    };
    const pureService = new WorkoutService(
      fakeWorkoutRepo,
      fakeLookup,
      fakeUsers,
      fakeTx,
      fixedClock,
    );
    const res = await pureService.create("507f1f77bcf86cd799439012", {
      date: "2026-12-21",
      exercises: [
        {
          exerciseId: "507f1f77bcf86cd799439013",
          sets: [{ weight: 60, reps: 8 }],
        },
      ],
    });
    expect(createdCount).toBe(1);
    expect(res.exercises[0].name).toBe("Bench");

    // Also verify HTTP router created by createTrainingRouter()
    const httpApp = express();
    httpApp.use(express.json());
    httpApp.use("/api", createTrainingRouter());
    httpApp.use(errorHandler);

    const unauth = await request(httpApp).get("/api/training/exercises");
    expect(unauth.status).toBe(401);

    const postWorkout = await request(httpApp)
      .post("/api/training/workouts")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: "2026-12-21",
        exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
      });
    expect(postWorkout.status).toBe(201);

    const getWorkout = await request(httpApp)
      .get(`/api/training/workouts/${postWorkout.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(getWorkout.status).toBe(200);

    const putWorkout = await request(httpApp)
      .put(`/api/training/workouts/${postWorkout.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: "2026-12-21",
        revision: 0,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 65, reps: 8 }] }],
      });
    expect(putWorkout.status).toBe(200);

    const lastRes = await request(httpApp)
      .get(`/api/training/exercises/${benchId}/last`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(lastRes.status).toBe(200);
    expect(lastRes.body.sets).toEqual([{ weight: 65, reps: 8 }]);

    const delWorkout = await request(httpApp)
      .delete(`/api/training/workouts/${postWorkout.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 1 });
    expect(delWorkout.status).toBe(204);

    void (null as unknown as ExerciseRepository);
  });
});

describe("Programme slots and edit marks", () => {
  it("keeps the programme slot, marks only real edits, and lists programme sessions", async () => {
    const { app, workouts } = buildTestApp();
    const call = (method: "get" | "post" | "put" | "delete", url: string) =>
      request(app)
        [method](`/api/training${url}`)
        .set("Authorization", `Bearer ${tokenA}`);
    const workout = {
      date: "2026-12-21",
      durationMinutes: 60,
      notes: "ổn",
      exercises: [
        {
          exerciseId: squatId,
          sets: [
            { weight: 60, reps: 8 },
            { weight: 60, reps: 6 },
          ],
        },
      ],
    };

    const created = await call("post", "/workouts").send({
      ...workout,
      plan: { week: 1, day: 1 },
    });
    expect(created.status).toBe(201);
    expect(created.body.plan).toEqual({ week: 1, day: 1 });
    expect(created.body.editedAt).toBeNull();
    const id = created.body.id as string;

    // Same numbers, only spaces around the note and a new label: not an edit.
    const relabelled = await call("put", `/workouts/${id}`).send({
      ...workout,
      notes: "  ổn  ",
      plan: { week: 2, day: 1 },
      revision: 0,
    });
    expect(relabelled.status).toBe(200);
    expect(relabelled.body.plan).toEqual({ week: 2, day: 1 });
    expect(relabelled.body.editedAt).toBeNull();

    const edited = await call("put", `/workouts/${id}`).send({
      ...workout,
      exercises: [
        {
          exerciseId: squatId,
          sets: [
            { weight: 60, reps: 9 },
            { weight: 60, reps: 6 },
          ],
        },
      ],
      plan: { week: 2, day: 1 },
      revision: 1,
    });
    expect(edited.status).toBe(200);
    expect(edited.body.editedAt).toBe(fixedNow.toISOString());
    const history = await call("get", "/history");
    expect(history.body.items[0]).toMatchObject({
      id,
      plan: { week: 2, day: 1 },
      editedAt: fixedNow.toISOString(),
    });

    for (const plan of [
      { week: 6, day: 1 },
      { week: 1, day: 0 },
      { week: 1.5, day: 1 },
    ]) {
      const bad = await call("post", "/workouts").send({ ...workout, plan });
      expect(bad.status).toBe(400);
    }

    // Saved before programme slots existed, so the fields are missing.
    const { insertedId } = await TrainingSession.collection.insertOne({
      userId: new mongoose.Types.ObjectId(userA),
      date: "2026-12-01",
      durationMinutes: null,
      notes: "",
      deletedAt: null,
      revision: 0,
      createdAt: new Date("2026-12-01T10:00:00.000Z"),
      updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    });
    await TrainingSet.create({
      userId: userA,
      sessionId: insertedId,
      exerciseId: benchId,
      exerciseName: "Bench Press",
      muscleGroup: "Ngực",
      setNumber: 1,
      weight: 40,
      reps: 10,
    });
    const legacyId = insertedId.toString();
    const legacy = await call("get", `/workouts/${legacyId}`);
    expect(legacy.body).toMatchObject({ plan: null, editedAt: null });
    const labelled = await call("put", `/workouts/${legacyId}`).send({
      date: "2026-12-01",
      durationMinutes: null,
      notes: "",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 40, reps: 10 }] }],
      plan: { week: 1, day: 3 },
      revision: 0,
    });
    expect(labelled.body).toMatchObject({
      plan: { week: 1, day: 3 },
      editedAt: null,
    });

    const removed = await call("post", "/workouts").send({
      ...workout,
      date: "2026-12-14",
      plan: { week: 1, day: 5 },
    });
    expect(
      (
        await call("delete", `/workouts/${removed.body.id}`).send({
          revision: 0,
        })
      ).status,
    ).toBe(204);
    await call("post", "/workouts").send({ ...workout, date: "2026-12-10" });
    await workouts.create(userB, { ...workout, plan: { week: 1, day: 1 } });

    const log = await call("get", "/plan-log");
    expect(log.status).toBe(200);
    expect(log.body.items).toEqual([
      { workoutId: legacyId, date: "2026-12-01", week: 1, day: 3 },
      { workoutId: id, date: "2026-12-21", week: 2, day: 1 },
    ]);
  });
});
