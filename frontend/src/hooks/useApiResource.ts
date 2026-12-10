import { useCallback, useEffect, useState } from 'react';

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'empty'; data: T }
  | { status: 'data'; data: T };

function messageFromError(error: unknown): string {
  return error instanceof Error ? error.message : 'The request could not be completed.';
}

export function useApiResource<T>(
  load: () => Promise<T>,
  isEmpty: (data: T) => boolean,
): { resource: ResourceState<T>; retry: () => void } {
  const [resource, setResource] = useState<ResourceState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setResource({ status: 'loading' });

    load()
      .then((data) => {
        if (active) {
          setResource(isEmpty(data) ? { status: 'empty', data } : { status: 'data', data });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setResource({ status: 'error', message: messageFromError(error) });
        }
      });

    return () => {
      active = false;
    };
  }, [attempt, isEmpty, load]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return { resource, retry };
}
