import { TrainingExercise } from "./models";

const defaults = [
  ["bench", "Bench Press", "Ngực"],
  ["incline", "Incline Press", "Ngực"],
  ["squat", "Squat", "Chân"],
  ["deadlift", "Deadlift", "Lưng"],
  ["pullup", "Pull Up", "Lưng"],
  ["shoulder", "Shoulder Press", "Vai"],
  ["row", "Barbell Row", "Lưng"],
  ["legpress", "Leg Press", "Chân"],
  ["curl", "Bicep Curl", "Tay"],
  ["triceps", "Triceps Pushdown", "Tay"],
  ["plank", "Plank", "Bụng"],
  // Exercises of the five-week programme shown by the web app.
  ["romanian-deadlift", "Romanian Deadlift", "Chân"],
  ["leg-extension", "Leg Extension", "Chân"],
  ["seated-leg-curl", "Seated Leg Curl", "Chân"],
  ["standing-calf-raise", "Standing Calf Raise", "Chân"],
  ["incline-db-press", "Incline DB Press", "Ngực"],
  ["high-low-cable-fly", "High-to-Low Cable Fly", "Ngực"],
  ["decline-db-press", "Decline DB Press", "Ngực"],
  ["standing-cable-fly", "Standing Cable Fly", "Ngực"],
  ["lat-pulldown", "Lat Pulldown", "Lưng"],
  ["lat-pulldown-narrow", "Lat Pulldown, tay hẹp", "Lưng"],
  ["machine-row", "Machine Row", "Lưng"],
  ["machine-row-wide", "Machine Row, khuỷu mở", "Lưng"],
  ["straight-arm-pulldown", "Straight Arm Pulldown", "Lưng"],
  ["db-lateral-raise", "DB Lateral Raise", "Vai"],
  ["cable-lateral-raise", "Cable Lateral Raise", "Vai"],
  ["db-reverse-fly", "DB Reverse Fly", "Vai"],
  ["seated-db-shoulder-press", "Seated DB Shoulder Press", "Vai"],
  ["overhead-extension", "Overhead Extension", "Tay"],
  ["rope-pushdown", "Rope Pushdown", "Tay"],
  ["incline-db-curl", "Incline DB Curl", "Tay"],
  ["hammer-curl", "Hammer Curl", "Tay"],
  ["barbell-curl", "Barbell Curl", "Tay"],
  ["pallof-press", "Pallof Press", "Bụng"],
  ["cable-crunch", "Cable Crunch", "Bụng"],
  ["hanging-knee-raise", "Hanging Knee Raise", "Bụng"],
] as const;

export async function seedTrainingExercises() {
  for (const [systemKey, name, muscleGroup] of defaults) {
    await TrainingExercise.updateOne(
      { systemKey },
      {
        $setOnInsert: {
          systemKey,
          name,
          muscleGroup,
          userId: null,
          deletedAt: null,
        },
      },
      { upsert: true },
    );
  }
}
