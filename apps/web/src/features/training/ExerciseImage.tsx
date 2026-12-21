import { useState } from "react";
/** The pictures stay out of Git, so a copy without them shows none. */
export function ExerciseImage({ name, alt }: { name: string; alt: string }) {
  const [missing, setMissing] = useState(false);
  return missing ? null : (
    <img
      className="exercise-image"
      src={`/exercises/${name}.jpg`}
      alt={alt}
      loading="lazy"
      onError={() => setMissing(true)}
    />
  );
}
