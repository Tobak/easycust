'use client';
import { useSearchParams } from 'next/navigation';

/** The address's own parameters. Writing one replaces the entry, so Back leaves the page instead of undoing a filter. */
export function useQuery() {
  const params = useSearchParams();
  const go = (change: Record<string, string | null>) => {
    const next = new URLSearchParams(location.search); // not `params`: during a drag this is called between renders
    for (const [k, v] of Object.entries(change)) if (v) next.set(k, v); else next.delete(k);
    history.replaceState(null, '', next.size ? `?${next}` : location.pathname);
  };
  return { get: (k: string) => params.get(k) ?? '', go };
}
