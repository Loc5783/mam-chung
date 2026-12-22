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
import { TrainingBodyMetric, TrainingRun, trainingModels } from "../models";
import { MongoProgressRepository } from "../progress.repository";
import { ProgressService } from "../progress.service";
import { trainingRoutes } from "../routes";
import { MongoRunRepository } from "../run.repository";
import { RunService } from "../run.service";
import { MongoWorkoutRepository } from "../workout.repository";
import { WorkoutService } from "../workout.service";

let replica: MongoMemoryReplSet;
let userA: string;
let userB: string;
let tokenA: string;

const fixedNow = new Date("2026-12-21T05:00:00.000Z"); // 2026-12-21 Asia/Ho_Chi_Minh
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
  const runRepo = new MongoRunRepository();
  const bodyWeightRepo = new MongoBodyWeightRepository();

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
  return { app, runs, bodyWeight };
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
      email: "minh@runs.local",
      passwordHash: "unused",
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      name: "Lan",
      email: "lan@runs.local",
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
});

describe("B1.2 Runs and body weight", () => {
  it("computes paceSecondsPerKm = Math.round(durationSeconds / distanceKm), validates decimals/bounds, and enforces revision and ownership", async () => {
    const { app, runs } = buildTestApp();

    const createRes = await request(app)
      .post("/api/training/runs")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: "2026-12-21",
        distanceKm: 5,
        durationSeconds: 1500,
        notes: "Chạy công viên",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      kind: "run",
      date: "2026-12-21",
      distanceKm: 5,
      durationSeconds: 1500,
      paceSecondsPerKm: 300,
      notes: "Chạy công viên",
      revision: 0,
    });

    // IEEE-754 tricky 2-decimal values like 1.13 and 19.99 must succeed
    const tricky = await runs.create(userA, {
      date: "2026-12-20",
      distanceKm: 1.13,
      durationSeconds: 340,
    });
    expect(tricky.paceSecondsPerKm).toBe(Math.round(340 / 1.13));

    // Invalid distances, durations, future dates
    for (const invalid of [
      { date: "2026-12-21", distanceKm: 5.123, durationSeconds: 1500 },
      { date: "2026-12-21", distanceKm: 0, durationSeconds: 1500 },
      { date: "2026-12-21", distanceKm: 0.009, durationSeconds: 100 },
      { date: "2026-12-21", distanceKm: 500.01, durationSeconds: 1500 },
      { date: "2026-12-21", distanceKm: 5, durationSeconds: 0 },
      { date: "2026-12-21", distanceKm: 5, durationSeconds: 172801 },
      { date: "2026-12-21", distanceKm: 5, durationSeconds: 100.5 },
    ]) {
      const bad = await request(app)
        .post("/api/training/runs")
        .set("Authorization", `Bearer ${tokenA}`)
        .send(invalid);
      expect(bad.status).toBe(400);
    }

    await expect(
      runs.create(userA, {
        date: "2026-12-22",
        distanceKm: 5,
        durationSeconds: 1500,
      }),
    ).rejects.toMatchObject({ status: 400, code: "FUTURE_DATE" });

    // Update & revision checks
    const updated = await request(app)
      .put(`/api/training/runs/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: "2026-12-21",
        distanceKm: 10,
        durationSeconds: 2955,
        notes: "10K",
        revision: 0,
      });
    expect(updated.status).toBe(200);
    expect(updated.body).toMatchObject({
      distanceKm: 10,
      durationSeconds: 2955,
      paceSecondsPerKm: 296,
      revision: 1,
    });

    // Stale revision -> 409 TRAINING_CHANGED
    const stalePut = await request(app)
      .put(`/api/training/runs/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        date: "2026-12-21",
        distanceKm: 6,
        durationSeconds: 1800,
        revision: 0,
      });
    expect(stalePut.status).toBe(409);
    expect(stalePut.body.error.code).toBe("TRAINING_CHANGED");

    const staleDel = await request(app)
      .delete(`/api/training/runs/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 0 });
    expect(staleDel.status).toBe(409);
    expect(staleDel.body.error.code).toBe("TRAINING_CHANGED");

    // Foreign user -> 404
    await expect(
      runs.update(userB, createRes.body.id, {
        date: "2026-12-21",
        distanceKm: 6,
        durationSeconds: 1800,
        revision: 1,
      }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
    await expect(
      runs.remove(userB, createRes.body.id, { revision: 1 }),
    ).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });

    // Delete -> 204
    const delRes = await request(app)
      .delete(`/api/training/runs/${createRes.body.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ revision: 1 });
    expect(delRes.status).toBe(204);
    expect(
      await TrainingRun.countDocuments({
        _id: createRes.body.id,
        deletedAt: null,
      }),
    ).toBe(0);
  });

  it("upserts body weight on the same day, sorts oldest first by range, keeps every measurement of a day together, and deletes the day as a whole", async () => {
    const { app, bodyWeight } = buildTestApp();

    // Put weight twice on the same day -> updates single record
    const put1 = await request(app)
      .put("/api/training/body-weight/2026-12-21")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ weight: 68.5 });
    expect(put1.status).toBe(200);
    expect(put1.body).toEqual({ date: "2026-12-21", weight: 68.5 });

    const put2 = await request(app)
      .put("/api/training/body-weight/2026-12-21")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ weight: 68.2 });
    expect(put2.status).toBe(200);
    expect(put2.body).toEqual({ date: "2026-12-21", weight: 68.2 });

    expect(
      await TrainingBodyMetric.countDocuments({
        userId: userA,
        date: "2026-12-21",
        deletedAt: null,
      }),
    ).toBe(1);

    // Legacy record with both weight and waist
    await TrainingBodyMetric.create({
      userId: userA,
      date: "2026-12-10",
      weight: 69.0,
      waist: 76,
      notes: "Số đo cũ",
    });
    // Record outside 90d range (200 days ago)
    await bodyWeight.put(userA, "2026-06-01", { weight: 71.0 });

    const defaultRange = await request(app)
      .get("/api/training/body-weight")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(defaultRange.status).toBe(200);
    expect(defaultRange.body.items).toEqual([
      { date: "2026-12-10", weight: 69.0, waist: 76 },
      { date: "2026-12-21", weight: 68.2 },
    ]);

    const allRange = await request(app)
      .get("/api/training/body-weight?range=all")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(allRange.body.items).toEqual([
      { date: "2026-06-01", weight: 71.0 },
      { date: "2026-12-10", weight: 69.0, waist: 76 },
      { date: "2026-12-21", weight: 68.2 },
    ]);

    // Only the numbers sent change; null clears one
    const merged = await request(app)
      .put("/api/training/body-weight/2026-12-10")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ arm: 32.5, calf: 36, shoulders: 112, weight: null });
    expect(merged.status).toBe(200);
    expect(merged.body).toEqual({
      date: "2026-12-10",
      waist: 76,
      arm: 32.5,
      calf: 36,
      shoulders: 112,
    });

    // A day without weight is still listed
    const withoutWeight = await request(app)
      .get("/api/training/body-weight")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(withoutWeight.body.items[0]).toEqual(merged.body);

    // Deleting removes the whole day; deleting again -> 404
    for (const status of [204, 404]) {
      const del = await request(app)
        .delete("/api/training/body-weight/2026-12-10")
        .set("Authorization", `Bearer ${tokenA}`);
      expect(del.status).toBe(status);
    }

    // Deleting allows re-recording later
    const delWeightOnly = await request(app)
      .delete("/api/training/body-weight/2026-12-21")
      .set("Authorization", `Bearer ${tokenA}`);
    expect(delWeightOnly.status).toBe(204);
    expect(
      await TrainingBodyMetric.findOne({
        userId: userA,
        date: "2026-12-21",
        deletedAt: null,
      }),
    ).toBeNull();

    const rePut = await bodyWeight.put(userA, "2026-12-21", { weight: 67.9 });
    expect(rePut).toEqual({ date: "2026-12-21", weight: 67.9 });

    // Validation: future date -> 400 FUTURE_DATE, weight <= 0 or > 500 -> 400
    await expect(
      bodyWeight.put(userA, "2026-12-22", { weight: 68 }),
    ).rejects.toMatchObject({ status: 400, code: "FUTURE_DATE" });
    await expect(
      bodyWeight.put(userA, "2026-12-21", { weight: 0 }),
    ).rejects.toThrow();
    await expect(
      bodyWeight.put(userA, "2026-12-21", { weight: 501 }),
    ).rejects.toThrow();
    for (const bad of [{ waist: 301 }, { arm: 0 }, { waist: null }, {}])
      await expect(bodyWeight.put(userA, "2026-12-21", bad)).rejects.toThrow();
  });
});

describe("Edit marks on runs", () => {
  it("marks a run as edited only when its numbers change", async () => {
    const { app } = buildTestApp();
    const call = (method: "post" | "put", url: string) =>
      request(app)
        [method](`/api/training${url}`)
        .set("Authorization", `Bearer ${tokenA}`);
    const run = {
      date: "2026-12-20",
      distanceKm: 5,
      durationSeconds: 1500,
      notes: "Chạy công viên",
    };
    const created = await call("post", "/runs").send(run);
    expect(created.body.editedAt).toBeNull();
    const same = await call("put", `/runs/${created.body.id}`).send({
      ...run,
      notes: " Chạy công viên ",
      revision: 0,
    });
    expect(same.status).toBe(200);
    expect(same.body.editedAt).toBeNull();
    const edited = await call("put", `/runs/${created.body.id}`).send({
      ...run,
      distanceKm: 5.5,
      revision: 1,
    });
    expect(edited.body.editedAt).toBe(fixedNow.toISOString());
  });
});
