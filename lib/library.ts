import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { fetchLibraryIds, setLibrary, type LibTable } from './api';
import { useAuth } from './auth';

/** Watchlist / favourites membership with optimistic toggling. Sends guests to sign-in. */
export function useLibrary(table: LibTable) {
  const { session } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const key = ['lib-ids', table, session?.user.id];

  const { data } = useQuery({
    queryKey: key,
    queryFn: () => fetchLibraryIds(table),
    enabled: !!session,
  });
  const ids = new Set(data ?? []);

  const mutation = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => setLibrary(table, id, on),
    onMutate: async ({ id, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<string[]>(key) ?? [];
      qc.setQueryData<string[]>(key, on ? [...new Set([...prev, id])] : prev.filter((x) => x !== id));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx && qc.setQueryData(key, ctx.prev),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['lib-ids', table] });
      qc.invalidateQueries({ queryKey: ['lib-titles', table] });
    },
  });

  const toggle = useCallback(
    (id: string) => {
      if (!session) {
        router.push('/auth');
        return;
      }
      mutation.mutate({ id, on: !ids.has(id) });
    },
    [session, router, mutation, ids]
  );

  return { has: (id: string) => ids.has(id), toggle };
}
