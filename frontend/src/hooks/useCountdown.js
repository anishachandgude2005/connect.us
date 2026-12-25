import { useEffect, useState } from 'react';

const TICK_MS = 1000;

export function useCountdown() {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (endsAt <= Date.now()) return undefined;
    const intervalId = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) clearInterval(intervalId);
    }, TICK_MS);
    return () => clearInterval(intervalId);
  }, [endsAt]);

  function start(seconds) {
    const current = Date.now();
    setNow(current);
    setEndsAt(current + seconds * TICK_MS);
  }

  return { secondsLeft: Math.max(0, Math.ceil((endsAt - now) / TICK_MS)), start };
}
