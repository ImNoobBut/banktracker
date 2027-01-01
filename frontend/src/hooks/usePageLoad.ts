import { useCallback, useEffect, useState } from 'react';

export function usePageLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading((current) => current || data === null);
    try {
      const next = await loader();
      setData(next);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this page');
    } finally {
      setLoading(false);
    }
    // loader is recreated by callers; deps capture the inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
