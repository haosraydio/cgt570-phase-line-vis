import { interpolate } from "./field.js";

// The last slider position represents unlimited history.
export const allHistory = 61;

// Each pitch samples its own match clock, including after a clip is trimmed.
export function exposureSamples(data, duration, spacing) {
  return Array.from(
    { length: Math.ceil(duration / spacing - 1e-9) },
    (_, i) => {
      const seconds = i * spacing;
      const positions = [];
      interpolate(data, seconds / duration, positions);
      return { seconds, positions };
    },
  );
}

export function fadedOpacity(age, halfLife, floor, initial = 0.48) {
  return floor + (initial - floor) * 2 ** (-age / halfLife);
}
