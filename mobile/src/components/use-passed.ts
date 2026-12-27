import { useEffect, useState } from "react";

/** How many of these moments have come. The earliest is first. */
export function useCountPassed(moments: number[]) {
  const [now, setNow] = useState(Date.now);
  const count = moments.filter((at) => at <= now).length;
  const next = moments.at(count);
  useEffect(() => {
    if (next === undefined) return;
    const timer = setTimeout(
      () => setNow(Math.max(next, Date.now())),
      Math.max(0, next - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [next]);
  return count;
}

/** Whether the moment has come. */
export const usePassed = (at?: number) => useCountPassed(at === undefined ? [] : [at]) > 0;
