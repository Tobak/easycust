import type { NextConfig } from 'next';

// A static export: the free Firebase plan has no server to run Next.js on.
const config: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  turbopack: { root: __dirname },
};
export default config;
