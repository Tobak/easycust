'use client';
import { Suspense, useEffect, type ReactNode } from 'react';
import { SessionGate } from '@/components/session';
import { Shell } from '@/components/shell';

export default function AppLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') navigator.serviceWorker?.register('/sw.js').catch(() => undefined);
  }, []);
  return <SessionGate><Shell><Suspense>{children}</Suspense></Shell></SessionGate>;
}
