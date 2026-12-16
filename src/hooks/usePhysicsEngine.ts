import { useState, useEffect, useRef, useCallback } from 'react';

export type EngineOptions = {
  onStep: (dt: number) => void;
  onReset: () => void;
  maxDt?: number;
  initialRunning?: boolean;
  fixedDt?: number;
  maxSubSteps?: number;
};

export function usePhysicsEngine({
  onStep,
  onReset,
  maxDt = 0.05,
  initialRunning = false,
  fixedDt,
  maxSubSteps = 10,
}: EngineOptions) {
  const [isRunning, setIsRunning] = useState(initialRunning);
  const requestRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const accumulatorRef = useRef<number>(0);

  useEffect(() => {
    if (!isRunning) {
      lastTimeRef.current = null;
      accumulatorRef.current = 0;
      if (requestRef.current != null) {
        cancelAnimationFrame(requestRef.current);
      }
      return;
    }

    const tick = (time: number) => {
      if (lastTimeRef.current != null) {
        const deltaTime = (time - lastTimeRef.current) / 1000;
        const clampedDt = Math.min(deltaTime, maxDt);

        if (fixedDt && fixedDt > 0) {
          accumulatorRef.current += clampedDt;
          let subSteps = 0;
          while (accumulatorRef.current >= fixedDt && subSteps < maxSubSteps) {
            onStep(fixedDt);
            accumulatorRef.current -= fixedDt;
            subSteps++;
          }
          if (accumulatorRef.current > fixedDt * 2) {
            accumulatorRef.current = 0;
          }
        } else {
          onStep(clampedDt);
        }
      }
      lastTimeRef.current = time;
      requestRef.current = requestAnimationFrame(tick);
    };

    requestRef.current = requestAnimationFrame(tick);
    return () => {
      if (requestRef.current != null) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [isRunning, onStep, maxDt, fixedDt, maxSubSteps]);

  const toggle = useCallback(() => setIsRunning((prev) => !prev), []);

  const reset = useCallback(() => {
    setIsRunning(false);
    lastTimeRef.current = null;
    accumulatorRef.current = 0;
    onReset();
  }, [onReset]);

  const stepForward = useCallback(
    (dt = 0.05) => {
      setIsRunning(false);
      lastTimeRef.current = null;
      accumulatorRef.current = 0;
      onStep(dt);
    },
    [onStep]
  );

  const start = useCallback(() => setIsRunning(true), []);
  const pause = useCallback(() => setIsRunning(false), []);

  return { isRunning, toggle, reset, stepForward, start, pause };
}
