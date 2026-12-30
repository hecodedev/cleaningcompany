import { useCallback, useEffect, useRef, useState } from "react";

export interface Query<T> { data: T | undefined; error: boolean; retry: () => void }

/** Carrega dados assíncronos do repositório sempre que `key` muda. */
export function useQuery<T>(key: string, load: () => Promise<T>): Query<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error: boolean } | null>(null);
  const loader = useRef(load);
  useEffect(() => { loader.current = load; });
  const fullKey = `${key}#${attempt}`;

  useEffect(() => {
    let alive = true;
    loader.current().then(
      (data) => alive && setResult({ key: fullKey, data, error: false }),
      () => alive && setResult({ key: fullKey, error: true }),
    );
    return () => { alive = false; };
  }, [fullKey]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return result?.key === fullKey ? { data: result.data, error: result.error, retry } : { data: undefined, error: false, retry };
}
