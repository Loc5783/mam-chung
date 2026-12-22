process.env.NODE_ENV = "test";
process.env.MONGODB_URI = "mongodb://127.0.0.1/test?replicaSet=rs0";
process.env.JWT_SECRET = "test-secret-longer-than-thirty-two-characters";

import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import request from "supertest";
import { env } from "../../../config/env";
import { Clock } from "../../../core/clock";
import { mongoTransactions } from "../../../core/transactions";
import { mongoUserAccess } from "../../../core/users";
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
import { Run, Workout } from "../types";
import { MongoWorkoutRepository } from "../workout.repository";
import { WorkoutService } from "../workout.service";

let replica: MongoMemoryReplSet;
let userA: string;
let userB: string;
let tokenA: string;
let benchId: string;
let pullupId: string;

let currentNow = new Date("2026-12-21T05:00:00.000Z"); // 2026-12-21 12:00 Asia/Ho_Chi_Minh
const mutableClock: Clock = { now: () => currentNow };

const signToken = (userId: string, family: string) =>
  jwt.sign({ version: 0, family }, env.JWT_SECRET, {
    subject: userId,
    issuer: "mam-chung",
    audience: "mam-chung-web",
    expiresIn: "15m",
  });

function buildTestApp(clock: Clock = mutableClock) {
  const exerciseRepo = new MongoExerciseRepository();
  const workoutRepo = new MongoWorkoutRepository();
  const runRepo = new MongoRunRepository();
  const bodyWeightRepo = new MongoBodyWeightRepository();
  const historyRepo = new MongoTrainingHistoryRepository();
  const progressRepo = new MongoProgressRepository();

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
    runRepo,
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const bodyWeight = new BodyWeightService(
    bodyWeightRepo,
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const history = new TrainingHistoryService(
    historyRepo,
    mongoUserAccess,
    mongoTransactions,
    clock,
  );
  const progress = new ProgressService(
    progressRepo,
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
  return { app, exercises, workouts, runs, history, progress };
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
  currentNow = new Date("2026-12-21T05:00:00.000Z");
  for (const m of [User, RefreshToken, ...trainingModels]) {
    await m.collection.deleteMany({});
  }
  const created = await User.create([
    {
      name: "Minh",
      email: "minh@progress.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      name: "Lan",
      email: "lan@progress.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
  ]);
  [userA, userB] = created.map((u) => u.id as string);
  await RefreshToken.create({
    userId: userA,
    tokenHash: "a".repeat(64),
    family: "fa",
    securityVersion: 0,
    expiresAt: new Date(Date.now() + 86400000),
  });
  tokenA = signToken(userA, "fa");

  await seedTrainingExercises();
  benchId = (await TrainingExercise.findOne({ systemKey: "bench" }))!
    .id as string;
  pullupId = (await TrainingExercise.findOne({ systemKey: "pullup" }))!
    .id as string;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("B1.3 Training history and progress", () => {
  it("paginates mixed strength workouts and runs newest-first in MongoDB without duplicates, omissions, or full-table loads", async () => {
    const { app, workouts, runs } = buildTestApp();

    // Create 6 workouts and 6 runs across overlapping and distinct dates
    const wDates = [
      "2026-12-10",
      "2026-12-12",
      "2026-12-14",
      "2026-12-16",
      "2026-12-18",
      "2026-12-20",
    ];
    const rDates = [
      "2026-12-11",
      "2026-12-12",
      "2026-12-15",
      "2026-12-16",
      "2026-12-19",
      "2026-12-21",
    ];

    for (const d of wDates) {
      await workouts.create(userA, {
        date: d,
        exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
      });
    }
    for (const d of rDates) {
      await runs.create(userA, {
        date: d,
        distanceKm: 5,
        durationSeconds: 1500,
      });
    }
    // Foreign user's data must not appear
    await runs.create(userB, {
      date: "2026-12-21",
      distanceKm: 8,
      durationSeconds: 2400,
    });

    // Verify MongoDB-side pagination: fetching page 2 with limit 3 only loads sets for the workouts on page 2 (<= 3), not all 6 workouts
    const setFindSpy = jest.spyOn(TrainingSet, "find");

    const allPages: (Workout | Run)[] = [];
    for (let page = 1; page <= 4; page++) {
      const res = await request(app)
        .get(`/api/training/history?page=${page}&limit=3`)
        .set("Authorization", `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(12);
      expect(res.body.page).toBe(page);
      expect(res.body.limit).toBe(3);
      expect(res.body.items).toHaveLength(3);
      allPages.push(...res.body.items);
    }

    // Check that every TrainingSet.find query filtered by bounded sessionId $in of size <= 3
    for (const call of setFindSpy.mock.calls) {
      const filter = (call as unknown[])[0] as {
        sessionId?: { $in?: unknown[] };
      };
      expect(filter.sessionId?.$in).toBeDefined();
      expect(filter.sessionId!.$in!.length).toBeLessThanOrEqual(3);
    }

    // Verify zero duplicates, zero omissions, and newest-first date ordering
    const seenKeys = new Set(allPages.map((item) => `${item.kind}:${item.id}`));
    expect(seenKeys.size).toBe(12);
    for (let i = 1; i < allPages.length; i++) {
      expect(allPages[i - 1].date >= allPages[i].date).toBe(true);
    }

    // On a shared date the item saved last comes first, whatever its kind
    expect(
      allPages
        .filter((item) => ["2026-12-12", "2026-12-16"].includes(item.date))
        .map((item) => item.kind),
    ).toEqual(["run", "strength", "run", "strength"]);

    // Out-of-range page returns empty items with accurate total
    const emptyPage = await request(app)
      .get("/api/training/history?page=10&limit=3")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(emptyPage.body).toEqual({
      items: [],
      total: 12,
      page: 10,
      limit: 3,
    });
  });

  it("computes strength best sets & all-time PR (60x8 > 60x6, 62.5x1 > 60x8, ignores warmup/undone, 0kg by reps, outside range PR) and running progress", async () => {
    const { app, workouts, runs, exercises } = buildTestApp();

    // Outside 30d range (120 days ago): all-time record 65 x 2
    await workouts.create(userA, {
      date: "2026-08-10",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 65, reps: 2 }] }],
    });

    // Inside 30d range:
    // Day 1 (2026-12-05): 60x6 and 60x8 -> daily best is 60x8
    await workouts.create(userA, {
      date: "2026-12-05",
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 60, reps: 6 },
            { weight: 60, reps: 8 },
          ],
        },
      ],
    });

    // Day 2 (2026-12-10): 60x8 and 62.5x1 -> 62.5x1 beats 60x8
    await workouts.create(userA, {
      date: "2026-12-10",
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 60, reps: 8 },
            { weight: 62.5, reps: 1 },
          ],
        },
      ],
    });

    // Day 3 (2026-12-15): legacy session with warmup 120x5 and undone 150x5 -> both must be ignored!
    const [legacy] = await TrainingSession.create([
      { userId: userA, date: "2026-12-15", durationMinutes: 30 },
    ]);
    await TrainingSet.create([
      {
        userId: userA,
        sessionId: legacy._id,
        exerciseId: benchId,
        exerciseName: "Bench Press",
        muscleGroup: "Ngực",
        setNumber: 1,
        weight: 120,
        reps: 5,
        done: true,
        setType: "warmup",
      },
      {
        userId: userA,
        sessionId: legacy._id,
        exerciseId: benchId,
        exerciseName: "Bench Press",
        muscleGroup: "Ngực",
        setNumber: 2,
        weight: 150,
        reps: 5,
        done: false,
        setType: "working",
      },
    ]);

    const strength30d = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${benchId}&range=30d`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(strength30d.status).toBe(200);
    expect(strength30d.body).toEqual({
      exerciseId: benchId,
      name: "Bench Press",
      // weight and reps stay the heaviest set; e1rm is the day's best estimate
      points: [
        { date: "2026-12-05", weight: 60, reps: 8, e1rm: 76 },
        { date: "2026-12-10", weight: 62.5, reps: 1, e1rm: 76 },
      ],
      record: { date: "2026-08-10", weight: 65, reps: 2 },
      // 65x2 estimates 69.3 kg; the earlier of two 60x8 sets wins the tie
      bestE1rm: { date: "2026-12-05", weight: 60, reps: 8, e1rm: 76 },
    });

    // When 62.5x1 vs 60x8 is the all-time comparison (test on a custom exercise + tie-break earliest date)
    const dip = await exercises.create(userA, {
      name: "Weighted Dip",
      muscleGroup: "Ngực",
    });
    await workouts.create(userA, {
      date: "2026-12-01",
      exercises: [{ exerciseId: dip.id, sets: [{ weight: 60, reps: 6 }] }],
    });
    await workouts.create(userA, {
      date: "2026-12-03",
      exercises: [{ exerciseId: dip.id, sets: [{ weight: 60, reps: 8 }] }],
    });
    const dipAfter60x8 = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${dip.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(dipAfter60x8.body.record).toEqual({
      date: "2026-12-03",
      weight: 60,
      reps: 8,
    });

    await workouts.create(userA, {
      date: "2026-12-06",
      exercises: [{ exerciseId: dip.id, sets: [{ weight: 62.5, reps: 1 }] }],
    });
    await workouts.create(userA, {
      date: "2026-12-09",
      exercises: [{ exerciseId: dip.id, sets: [{ weight: 62.5, reps: 1 }] }],
    });
    const dipAfter625 = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${dip.id}`)
      .set("Authorization", `Bearer ${tokenA}`);
    // 62.5x1 beats 60x8, and tie between 12-06 and 12-09 picks earlier date 2026-12-06
    expect(dipAfter625.body.record).toEqual({
      date: "2026-12-06",
      weight: 62.5,
      reps: 1,
    });

    // 0 kg bodyweight exercise ranks by reps
    await workouts.create(userA, {
      date: "2026-12-08",
      exercises: [{ exerciseId: pullupId, sets: [{ weight: 0, reps: 10 }] }],
    });
    await workouts.create(userA, {
      date: "2026-12-12",
      exercises: [{ exerciseId: pullupId, sets: [{ weight: 0, reps: 14 }] }],
    });
    const pullupProgress = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${pullupId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(pullupProgress.body.record).toEqual({
      date: "2026-12-12",
      weight: 0,
      reps: 14,
    });
    expect(pullupProgress.body.bestE1rm).toBeNull();
    expect(pullupProgress.body.points[0].e1rm).toBe(0);

    // The best estimate is all-time, like the record, and rounds to 0.1 kg
    const front = await exercises.create(userA, {
      name: "Front Squat",
      muscleGroup: "Chân",
    });
    await workouts.create(userA, {
      date: "2026-08-01",
      exercises: [{ exerciseId: front.id, sets: [{ weight: 100, reps: 5 }] }],
    });
    await workouts.create(userA, {
      date: "2026-12-15",
      exercises: [{ exerciseId: front.id, sets: [{ weight: 90, reps: 5 }] }],
    });
    const front30d = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${front.id}&range=30d`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(front30d.body.points).toEqual([
      { date: "2026-12-15", weight: 90, reps: 5, e1rm: 105 },
    ]);
    expect(front30d.body.bestE1rm).toEqual({
      date: "2026-08-01",
      weight: 100,
      reps: 5,
      e1rm: 116.7,
    });

    // Running progress within selected range
    await runs.create(userA, {
      date: "2026-07-01",
      distanceKm: 21.1,
      durationSeconds: 6330,
    }); // outside 30d
    await runs.create(userA, {
      date: "2026-12-10",
      distanceKm: 5.1,
      durationSeconds: 1530,
    });
    const longRun = await runs.create(userA, {
      date: "2026-12-18",
      distanceKm: 10.2,
      durationSeconds: 3060,
    });

    const run30d = await request(app)
      .get("/api/training/progress/running?range=30d")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(run30d.status).toBe(200);
    expect(run30d.body).toEqual({
      points: [
        { date: "2026-12-10", distanceKm: 5.1, paceSecondsPerKm: 300 },
        { date: "2026-12-18", distanceKm: 10.2, paceSecondsPerKm: 300 },
      ],
      longest: longRun,
      totalRuns: 2,
      totalDistanceKm: 15.3,
    });

    // Missing exerciseId on strength progress -> 404 NOT_FOUND
    const missingId = new mongoose.Types.ObjectId().toString();
    const missingStrength = await request(app)
      .get(`/api/training/progress/strength?exerciseId=${missingId}`)
      .set("Authorization", `Bearer ${tokenA}`);
    expect(missingStrength.status).toBe(404);
  });

  it("treats Sunday night and Monday morning in Vietnam time (Asia/Ho_Chi_Minh) as two different weeks in summary", async () => {
    const { app, workouts, runs } = buildTestApp();

    // Sunday 2026-12-20 23:30 in Vietnam = 2026-12-20T16:30:00Z
    currentNow = new Date("2026-12-20T16:30:00.000Z");

    await workouts.create(userA, {
      date: "2026-12-14", // Monday of that week
      exercises: [{ exerciseId: benchId, sets: [{ weight: 60, reps: 8 }] }],
    });
    const sundayRun = await runs.create(userA, {
      date: "2026-12-20", // Sunday of that week
      distanceKm: 6,
      durationSeconds: 1800,
    });

    const sundaySummary = await request(app)
      .get("/api/training/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(sundaySummary.status).toBe(200);
    expect(sundaySummary.body).toEqual({
      sessionsThisWeek: 2,
      last: sundayRun,
    });

    // Advance 1 hour -> Monday 2026-12-21 00:30 in Vietnam = 2026-12-20T17:30:00Z (still Sunday in UTC!)
    currentNow = new Date("2026-12-20T17:30:00.000Z");

    const mondayMorningSummary = await request(app)
      .get("/api/training/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(mondayMorningSummary.status).toBe(200);
    expect(mondayMorningSummary.body).toEqual({
      sessionsThisWeek: 0,
      last: sundayRun,
    });

    // Log a Monday morning workout -> counts in the new week
    const mondayWorkout = await workouts.create(userA, {
      date: "2026-12-21",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 62.5, reps: 8 }] }],
    });
    const afterMondayLog = await request(app)
      .get("/api/training/summary")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(afterMondayLog.body).toEqual({
      sessionsThisWeek: 1,
      last: mondayWorkout,
    });

    // Direct service calls with default query parameters
    const { history, progress } = buildTestApp();
    expect((await history.history(userA)).total).toBe(3);
    expect((await history.summary(userA)).sessionsThisWeek).toBe(1);
    expect((await progress.running(userA)).totalRuns).toBe(1);
  });

  it("adds up sets and volume per muscle group by week", async () => {
    const { app, workouts, progress } = buildTestApp();
    const empty = await progress.weekly(userB, { range: "all" });
    expect(empty.weeks).toEqual([
      { week: "2026-12-21", sessions: 0, sets: 0, volume: 0, groups: [] },
    ]);

    // Before the 30-day range, but in the same week as its first day:
    // that week is counted whole.
    await workouts.create(userA, {
      date: "2026-11-18",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 40, reps: 10 }] }],
    });
    // A week earlier still: outside the 30-day view.
    await workouts.create(userA, {
      date: "2026-11-10",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 40, reps: 10 }] }],
    });
    // Sunday night and Monday in Vietnam belong to two weeks.
    await workouts.create(userA, {
      date: "2026-12-20",
      exercises: [
        {
          exerciseId: benchId,
          sets: [
            { weight: 50, reps: 10 },
            { weight: 50, reps: 10 },
          ],
        },
      ],
    });
    await workouts.create(userA, {
      date: "2026-12-21",
      exercises: [
        { exerciseId: benchId, sets: [{ weight: 50, reps: 10 }] },
        {
          exerciseId: pullupId,
          sets: [
            { weight: 0, reps: 8 },
            { weight: 0, reps: 8 },
            { weight: 0, reps: 8 },
          ],
        },
      ],
    });
    const removed = await workouts.create(userA, {
      date: "2026-12-21",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 100, reps: 5 }] }],
    });
    await workouts.remove(userA, removed.id, { revision: 0 });
    const [warmupOnly] = await TrainingSession.create([
      { userId: userA, date: "2026-12-21" },
    ]);
    await TrainingSet.create({
      userId: userA,
      sessionId: warmupOnly._id,
      exerciseId: benchId,
      exerciseName: "Bench Press",
      muscleGroup: "Ngực",
      setNumber: 1,
      weight: 40,
      reps: 10,
      setType: "warmup",
    });
    await workouts.create(userB, {
      date: "2026-12-21",
      exercises: [{ exerciseId: benchId, sets: [{ weight: 80, reps: 5 }] }],
    });

    const res = await request(app)
      .get("/api/training/progress/weekly?range=30d")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(res.status).toBe(200);
    expect(res.body.weeks.map((w: { week: string }) => w.week)).toEqual([
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
    ]);
    expect(res.body.weeks[0]).toEqual({
      week: "2026-11-16",
      sessions: 1,
      sets: 1,
      volume: 400,
      groups: [{ group: "Ngực", sets: 1, volume: 400 }],
    });
    expect(res.body.weeks[1]).toEqual({
      week: "2026-11-23",
      sessions: 0,
      sets: 0,
      volume: 0,
      groups: [],
    });
    expect(res.body.weeks[4]).toEqual({
      week: "2026-12-14",
      sessions: 1,
      sets: 2,
      volume: 1000,
      groups: [{ group: "Ngực", sets: 2, volume: 1000 }],
    });
    expect(res.body.weeks[5]).toEqual({
      week: "2026-12-21",
      sessions: 1,
      sets: 4,
      volume: 500,
      groups: [
        { group: "Lưng", sets: 3, volume: 0 },
        { group: "Ngực", sets: 1, volume: 500 },
      ],
    });
    const all = await progress.weekly(userA, { range: "all" });
    expect(all.weeks.map((w) => w.week)).toEqual([
      "2026-11-09",
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
    ]);
    expect(
      (
        await request(app)
          .get("/api/training/progress/weekly?range=7d")
          .set("Authorization", `Bearer ${tokenA}`)
      ).status,
    ).toBe(400);
  });
});
