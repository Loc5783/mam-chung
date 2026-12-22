import { Schema, model } from "mongoose";

const timestamps = { timestamps: true } as const;

const own = {
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  deletedAt: { type: Date, default: null },
};

const exerciseSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, default: null },
    systemKey: { type: String, default: null },
    name: { type: String, required: true },
    muscleGroup: { type: String, required: true },
    deletedAt: { type: Date, default: null },
  },
  timestamps,
);
exerciseSchema.index(
  { systemKey: 1 },
  { unique: true, partialFilterExpression: { systemKey: { $type: "string" } } },
);

export const TrainingExercise = model(
  "TrainingExercise",
  exerciseSchema,
  "exercises",
);

const sessionSchema = new Schema(
  {
    ...own,
    date: { type: String, required: true, index: true },
    durationMinutes: { type: Number, default: null },
    notes: { type: String, default: "" },
    startTime: { type: Date, default: null },
    endTime: { type: Date, default: null },
    mood: { type: Number, default: null },
    bodyWeight: { type: Number, default: null },
    /** The programme week (1 to 5) and day (1 is Monday) it follows. */
    planWeek: { type: Number, default: null },
    planDay: { type: Number, default: null },
    /** When its numbers were last changed. */
    editedAt: { type: Date, default: null },
    revision: { type: Number, default: 0 },
  },
  timestamps,
);

export const TrainingSession = model(
  "TrainingSession",
  sessionSchema,
  "workout_sessions",
);

const setSchema = new Schema(
  {
    ...own,
    sessionId: { type: Schema.Types.ObjectId, required: true, index: true },
    exerciseId: { type: Schema.Types.ObjectId, required: true, index: true },
    exerciseName: { type: String, required: true },
    muscleGroup: { type: String, required: true },
    exerciseOrder: { type: Number, default: null },
    setNumber: { type: Number, required: true },
    weight: { type: Number, required: true },
    reps: { type: Number, required: true },
    done: { type: Boolean, default: true },
    setType: {
      type: String,
      enum: ["warmup", "working", "dropset", "failure"],
      default: "working",
    },
    rpe: { type: Number, default: null },
    revision: { type: Number, default: 0 },
  },
  timestamps,
);
setSchema.index(
  { sessionId: 1, exerciseId: 1, setNumber: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);

export const TrainingSet = model("TrainingSet", setSchema, "workout_sets");

const bodyMetricSchema = new Schema(
  {
    ...own,
    date: { type: String, required: true },
    weight: { type: Number, default: null },
    waist: { type: Number, default: null },
    chest: { type: Number, default: null },
    shoulders: { type: Number, default: null },
    hips: { type: Number, default: null },
    arm: { type: Number, default: null },
    thigh: { type: Number, default: null },
    calf: { type: Number, default: null },
    notes: { type: String, default: "" },
    revision: { type: Number, default: 0 },
  },
  timestamps,
);
bodyMetricSchema.index(
  { userId: 1, date: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);

export const TrainingBodyMetric = model(
  "TrainingBodyMetric",
  bodyMetricSchema,
  "body_metrics",
);

const runSchema = new Schema(
  {
    ...own,
    date: { type: String, required: true, index: true },
    distanceKm: { type: Number, required: true },
    durationSeconds: { type: Number, required: true },
    paceSecondsPerKm: { type: Number, required: true },
    /** When its numbers were last changed. */
    editedAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    revision: { type: Number, default: 0 },
  },
  timestamps,
);
runSchema.index({ userId: 1, deletedAt: 1, date: -1, createdAt: -1 });

export const TrainingRun = model("TrainingRun", runSchema, "runs");

export const trainingModels = [
  TrainingExercise,
  TrainingSession,
  TrainingSet,
  TrainingBodyMetric,
  TrainingRun,
];
