import { useCallback, useEffect, useState } from "react";

// One continuous clock drives both canvases. React only samples it for text and charts.
export function usePlayback(duration, initial) {
  const [clock] = useState(() => ({
    value: initial.cursor,
    listeners: new Set(),
  }));
  const [cursor, setCursor] = useState(initial.cursor),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(initial.speed);
  const publish = useCallback(
    (value) => {
      clock.value = Math.max(0, Math.min(1, value));
      for (const draw of clock.listeners) draw(clock.value);
    },
    [clock],
  );
  const seek = useCallback(
    (value) => {
      setPlaying(false);
      publish(value);
      setCursor(clock.value);
    },
    [clock, publish],
  );
  function toggle() {
    if (playing) {
      seek(clock.value);
      return;
    }
    if (clock.value >= 1) {
      publish(0);
      setCursor(0);
    }
    setPlaying(true);
  }
  useEffect(() => {
    if (!playing) return;
    const start = performance.now(),
      origin = clock.value;
    let handle,
      lastReadout = start;
    function tick(now) {
      publish(origin + ((now - start) * speed) / (1000 * duration));
      if (now - lastReadout >= 125 || clock.value >= 1) {
        setCursor(clock.value);
        lastReadout = now;
      }
      if (clock.value >= 1) setPlaying(false);
      else handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [clock, playing, duration, speed, publish]);
  return { clock, cursor, playing, speed, setSpeed, seek, toggle };
}
