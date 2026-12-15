// A build without keys talks to the local emulators: never let one out.
import { loadEnvFile } from 'node:process';
for (const f of ['.env.production.local', '.env.local', '.env.production', '.env']) { try { loadEnvFile(f); } catch { /* not there */ } }
const missing = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID'].filter(k => !process.env[`NEXT_PUBLIC_FIREBASE_${k}`]);
if (missing.length || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID.startsWith('demo-')) {
  console.error(`Not deploying: fill in .env.local first (see .env.example). Missing: ${missing.join(', ') || 'a real project id'}.`);
  process.exit(1);
}
