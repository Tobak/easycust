import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/commissioner';
import './globals.css';
import { LangSync } from '@/components/lang';

export const metadata: Metadata = {
  title: 'Easycust',
  description: 'Πελάτες, ραντεβού, συμφωνίες και τιμολόγια για μικρές επιχειρήσεις.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#123b63' };

export default function Root({ children }: { children: React.ReactNode }) {
  // Browser extensions (ColorZilla, Grammarly) put attributes of their own on body before React starts.
  return <html lang="el"><body suppressHydrationWarning><LangSync />{children}</body></html>;
}
