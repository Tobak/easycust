import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth } from 'firebase/auth';
import { CACHE_SIZE_UNLIMITED, connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'demo-easycust';
/** A "demo-" project exists only in the emulators: nothing here can reach a real one. */
export const isLocal = projectId.startsWith('demo-');

export const app = initializeApp({
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'demo',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  projectId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || 'demo',
});

const inBrowser = typeof window !== 'undefined'; // the build renders these pages too, where there is no IndexedDB

if (inBrowser && process.env.NEXT_PUBLIC_RECAPTCHA_KEY && !isLocal) {
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(process.env.NEXT_PUBLIC_RECAPTCHA_KEY),
    isTokenAutoRefreshEnabled: true,
  });
}

export const auth = initializeAuth(app, inBrowser
  ? { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }
  : {});

// The whole CRM works from this cache (lib/store.ts). Nothing may be dropped from it
// behind the store's back, hence no size limit: records are text, a few MB at most.
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  ...(inBrowser ? {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager(), cacheSizeBytes: CACHE_SIZE_UNLIMITED }),
  } : {}),
});

if (isLocal && inBrowser) {
  connectAuthEmulator(auth, `http://127.0.0.1:${process.env.NEXT_PUBLIC_AUTH_PORT || 9099}`, { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', Number(process.env.NEXT_PUBLIC_FIRESTORE_PORT || 8080));
}
