// The admin panel: manages the accounts of Easycust. It runs on this computer only.
//   npm start         the live project (needs the key file, see README.md)
//   npm run local     the local emulators
// The key file can do anything to the project, so it stays out of this folder: htdocs may be served to others.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

const ADMIN = 'gostantin@msn.com'; // the only account that may use this
const PORT = Number(process.env.ADMIN_PORT ?? 4700);
const KEY_FILE = join(homedir(), '.easycust', 'service-account.json');
const HOURS = 8; // then sign in again
const here = name => new URL(name, import.meta.url);
const local = process.argv.includes('--local');

// Before firebase-admin is loaded: these two decide whether it talks to the emulators.
if (local) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
} else {
  delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  delete process.env.FIRESTORE_EMULATOR_HOST;
}
const stop = message => { console.error(`\n${message}\n`); process.exit(1); };

const site = local ? { project: 'demo-easycust', key: 'demo', url: process.env.APP_URL ?? 'http://localhost:3000' } : (() => {
  const file = here('../app/.env.production.local');
  if (!existsSync(file)) stop('app/.env.production.local is missing: it says which project is the live one.');
  const env = parseEnv(readFileSync(file, 'utf8'));
  const project = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  return { project, key: env.NEXT_PUBLIC_FIREBASE_API_KEY, url: process.env.APP_URL ?? `https://${project}.web.app` };
})();

const { initializeApp, cert } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
const { FieldValue, getFirestore } = await import('firebase-admin/firestore');
const app = local ? initializeApp({ projectId: site.project }) : (() => {
  if (!existsSync(KEY_FILE)) {
    stop(`The key file is missing.\n1. Open https://console.firebase.google.com/project/${site.project}/settings/serviceaccounts/adminsdk\n2. Press "Generate new private key".\n3. Save the file as ${KEY_FILE}\nNever share it or put it in this project's folder.`);
  }
  const key = JSON.parse(readFileSync(KEY_FILE, 'utf8'));
  if (key.project_id !== site.project) stop(`The key file is for "${key.project_id}", but the live app is "${site.project}".`);
  return initializeApp({ credential: cert(key), projectId: site.project });
})();
const auth = getAuth(app);
const db = getFirestore(app);

/** A refusal whose words are meant for the person at the screen. */
class Say extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const CODES = {
  'auth/email-already-exists': 'There is already an account with that email.',
  'auth/invalid-email': 'That does not look like an email address.',
  'auth/invalid-password': 'Choose a password of at least 8 characters.',
  'auth/user-not-found': 'That account no longer exists. Refresh the list.',
};
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strong = p => { if (typeof p !== 'string' || p.length < 8) throw new Say(CODES['auth/invalid-password']); return p; };

// ── Who is at the screen ─────────────────────────────────────────────────
const sessions = new Map(); // token → when it ends
const tokenOf = q => /(?:^|;\s*)easycust_admin=([\w-]+)/.exec(q.headers.cookie ?? '')?.[1];
const signedIn = q => (sessions.get(tokenOf(q)) ?? 0) > Date.now();
const adminExists = () => auth.getUserByEmail(ADMIN).then(() => true, e => { if (e.code === 'auth/user-not-found') return false; throw e; });

async function login(password, r) {
  const base = local ? `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/` : 'https://';
  const answer = await fetch(`${base}identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${site.key}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: ADMIN, password: String(password ?? ''), returnSecureToken: true }),
  });
  const json = await answer.json();
  if (!answer.ok) {
    const why = json.error?.message ?? '';
    if (/^INVALID_|^EMAIL_NOT_FOUND|^MISSING_PASSWORD/.test(why)) throw new Say('That password is not right.', 401);
    if (why.startsWith('TOO_MANY')) throw new Say('Too many attempts. Wait a few minutes and try again.', 429);
    throw new Say(`Firebase refused the sign-in: ${why}`, 401);
  }
  const who = await auth.verifyIdToken(json.idToken);
  if (who.email?.toLowerCase() !== ADMIN) throw new Say('That account is not the administrator.', 403);
  const token = randomBytes(32).toString('base64url');
  sessions.set(token, Date.now() + HOURS * 36e5);
  r.setHeader('Set-Cookie', `easycust_admin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${HOURS * 3600}`);
}

// ── The accounts ─────────────────────────────────────────────────────────
const memberships = async uid => (await db.collectionGroup('members').get()).docs.filter(d => d.id === uid);

async function list() {
  const accounts = [];
  for (let page; ;) {
    const got = await auth.listUsers(1000, page);
    accounts.push(...got.users);
    if (!(page = got.pageToken)) break;
  }
  const [orgs, members, founders] = await Promise.all([
    db.collection('orgs').select('name').get(), db.collectionGroup('members').get(), db.collection('founders').select().get()]);
  const names = new Map(orgs.docs.map(d => [d.id, d.data().name]));
  const inOrg = new Map();
  const of = new Map();
  for (const d of members.docs) {
    const org = d.ref.parent.parent.id;
    inOrg.set(org, (inOrg.get(org) ?? 0) + 1);
    of.set(d.id, [...(of.get(d.id) ?? []), { org, role: d.data().role }]);
  }
  const may = new Set(founders.docs.map(d => d.id));
  return accounts.map(u => ({
    uid: u.uid, email: u.email ?? '', name: u.displayName ?? '', disabled: u.disabled, founder: may.has(u.uid),
    created: u.metadata.creationTime, seen: u.metadata.lastSignInTime ?? null, admin: u.email?.toLowerCase() === ADMIN,
    businesses: (of.get(u.uid) ?? []).map(b => ({ name: names.get(b.org) ?? '(deleted business)', role: b.role, people: inOrg.get(b.org) })),
  })).sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
}
/** The account to act on. The administrator's own is never disabled or deleted from here. */
async function target(uid) {
  const user = await auth.getUser(text(uid, 128));
  if (user.email?.toLowerCase() === ADMIN) throw new Say('The administrator’s own account cannot be changed here.');
  return user;
}

const ACTIONS = {
  async create({ email, name, password, founder }) {
    const user = await auth.createUser({ email: text(email, 200), displayName: text(name, 120) || undefined, password: strong(password) });
    if (founder === true) await db.doc(`founders/${user.uid}`).set({});
  },
  async disable({ uid, on }) {
    const user = await target(uid);
    await auth.updateUser(user.uid, { disabled: on === true });
    if (on === true) await auth.revokeRefreshTokens(user.uid);
  },
  /** Who may start a business: see mayFound() in firestore.rules. */
  async founder({ uid, on }) {
    const { uid: id } = await auth.getUser(text(uid, 128));
    await (on === true ? db.doc(`founders/${id}`).set({}) : db.doc(`founders/${id}`).delete());
  },
  async reset({ uid }) {
    const user = await auth.getUser(text(uid, 128));
    if (!user.email) throw new Say('That account has no email address.');
    return { link: await auth.generatePasswordResetLink(user.email) };
  },
  /** The app takes the token from the address (session.tsx). `support` makes it say whose account this is. */
  async enter({ uid }) {
    const user = await target(uid);
    if (user.disabled) throw new Say('That account is disabled. Enable it first.');
    return { url: `${site.url}/?enter#enter=${await auth.createCustomToken(user.uid, { support: true })}` };
  },
  /** The sign-in goes last: if anything before it fails, the account is still listed and can be deleted again. */
  async delete({ uid, email, business }) {
    const user = await target(uid);
    if (text(email, 200).toLowerCase() !== (user.email ?? user.uid).toLowerCase()) throw new Say('The email typed is not the one of this account.');
    for (const member of await memberships(user.uid)) {
      const org = member.ref.parent.parent;
      if (business === true && member.data().role === 'owner') {
        const others = (await org.collection('members').get()).docs.filter(d => d.id !== user.uid);
        for (const o of others) await db.doc(`users/${o.id}`).set({ orgs: FieldValue.arrayRemove(org.id) }, { merge: true });
        // This membership goes after the rest, so that a second try still knows whose business it was.
        const parts = (await org.listCollections()).filter(c => c.id !== 'members');
        for (const c of parts) await db.recursiveDelete(c);
        await db.doc(`publicForms/${org.id}`).delete();
        for (const o of others) await o.ref.delete();
        await org.delete();
      }
      await member.ref.delete();
    }
    await db.doc(`founders/${user.uid}`).delete();
    await db.recursiveDelete(db.doc(`users/${user.uid}`));
    await auth.deleteUser(user.uid);
  },
};

// ── The server ───────────────────────────────────────────────────────────
const FILES = { '/': ['index.html', 'text/html'], '/panel.js': ['panel.js', 'text/javascript'], '/panel.css': ['panel.css', 'text/css'] };
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];

async function bodyOf(q) {
  let s = '';
  for await (const part of q) { s += part; if (s.length > 1e4) throw new Say('Too long.', 413); }
  try { return Object(JSON.parse(s || '{}')); } catch { throw new Say('Not understood.'); }
}
async function answer(q, r) {
  // Other websites open in the same browser can reach this port too: only this page's own requests count.
  if (!HOSTS.includes(q.headers.host)) throw new Say(`Open http://localhost:${PORT}`, 403);
  const path = q.url.split('?')[0];
  if (q.method === 'GET' && Object.hasOwn(FILES, path)) {
    r.setHeader('Content-Type', `${FILES[path][1]}; charset=utf-8`);
    return readFileSync(here(FILES[path][0]));
  }
  if (q.method === 'GET' && path === '/api/state') {
    return { signedIn: signedIn(q), admin: ADMIN, exists: await adminExists(), project: site.project, local };
  }
  if (q.method === 'GET' && path === '/api/users') {
    if (!signedIn(q)) throw new Say('Sign in again.', 401);
    return list();
  }
  if (q.method !== 'POST' || !path.startsWith('/api/')) throw new Say('Not found.', 404);
  if (q.headers.origin !== `http://${q.headers.host}`) throw new Say('Not allowed.', 403);
  const body = await bodyOf(q);
  const what = path.slice(5);
  if (what === 'login') { await login(body.password, r); return {}; }
  if (what === 'setup') { // the first time, when the administrator has no account yet
    if (await adminExists()) throw new Say('The administrator already has an account. Sign in.');
    await auth.createUser({ email: ADMIN, password: strong(body.password) });
    await login(body.password, r);
    return {};
  }
  if (!signedIn(q)) throw new Say('Sign in again.', 401);
  if (what === 'logout') { sessions.delete(tokenOf(q)); return {}; }
  if (!Object.hasOwn(ACTIONS, what)) throw new Say('Not found.', 404);
  const done = (await ACTIONS[what](body)) ?? {};
  console.log(`${new Date().toISOString()}  ${what}  ${body.email || body.uid || ''}${'on' in body ? `  ${body.on ? 'on' : 'off'}` : ''}`);
  return done;
}

createServer(async (q, r) => {
  r.setHeader('Cache-Control', 'no-store');
  r.setHeader('X-Content-Type-Options', 'nosniff');
  r.setHeader('Referrer-Policy', 'same-origin');
  r.setHeader('Content-Security-Policy', "default-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  try {
    const got = await answer(q, r);
    if (Buffer.isBuffer(got)) return r.end(got);
    r.setHeader('Content-Type', 'application/json');
    r.end(JSON.stringify(got));
  } catch (e) {
    const said = e instanceof Say ? e.message : CODES[e.code];
    if (!said) console.error(e);
    r.writeHead(e instanceof Say ? e.status : said ? 400 : 500, { 'Content-Type': 'application/json' });
    r.end(JSON.stringify({ error: said ?? `It did not work: ${e.message}` }));
  }
}).on('error', e => stop(e.code === 'EADDRINUSE' ? `Port ${PORT} is taken. Is the admin panel already open?` : e.message))
  .listen(PORT, '127.0.0.1', () => console.log(`Easycust admin for ${site.project}: http://localhost:${PORT}\nCtrl+C closes it.`));
