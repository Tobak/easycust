// Takes the pictures of the guide (/howto) in Greek and English, into public/howto.
//   npm run howto                     all of them
//   npm run howto -- calendar deals   only these topics
// It works on emulators of its own (../firebase/howto.json) with demo data, so it touches neither
// your local data nor a real project. It ends with a normal build. Needs Edge or Chrome, and Java.
import { execFileSync, execSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { el } from '../src/lib/el.ts';
import { TOPICS } from '../src/lib/howto.ts';
import { SHOTS } from './howto-shots.mjs';

const { auth, firestore } = JSON.parse(readFileSync('../firebase/howto.json', 'utf8')).emulators;
const PORTS = { AUTH_PORT: String(auth.port), FIRESTORE_PORT: String(firestore.port) };
const WIDTH = 1200, HEIGHT = 760; // also in src/app/(app)/howto/page.tsx

const inside = process.argv.includes('--inside');
const asked = process.argv.slice(2).filter(a => !a.startsWith('--'));
const ids = asked.length ? asked : TOPICS.map(x => x.id);
for (const id of ids) {
  const topic = TOPICS.find(x => x.id === id);
  if (!topic || !SHOTS[id]) throw new Error(`"${id}" has to be in both src/lib/howto.ts and scripts/howto-shots.mjs.`);
}
if (inside) await shoot();
else {
  // A site that can only reach these emulators. It stays in out/; ../firebase/public is not touched.
  const env = { ...process.env, NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-easycust', NEXT_PUBLIC_AUTH_PORT: PORTS.AUTH_PORT, NEXT_PUBLIC_FIRESTORE_PORT: PORTS.FIRESTORE_PORT, SITE_ONLY: '1' };
  const run = (cmd, e = process.env) => execSync(cmd, { stdio: 'inherit', env: e });
  run('npm run build', env);
  try {
    run(`firebase emulators:exec --config ../firebase/howto.json --project demo-easycust --only auth,firestore "node scripts/howto.mjs --inside ${ids.join(' ')}"`);
  } finally {
    run('npm run build');
  }
}

async function shoot() {
  const { chromium } = await import('playwright-core');
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain' };
  const server = createServer((q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const file = [path === '/' ? '/index.html' : path, `${path}.html`].map(f => join(resolve('out'), f)).find(f => existsSync(f) && statSync(f).isFile());
    if (!file) { r.writeHead(404).end(); return; }
    r.writeHead(200, { 'Content-Type': `${TYPES[extname(file)] ?? 'application/octet-stream'}; charset=utf-8` });
    createReadStream(file).pipe(r);
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const baseURL = `http://127.0.0.1:${server.address().port}`;

  // Always a Wednesday morning, the last one that was: a week half done, whatever day this is run.
  const now = new Date();
  now.setDate(now.getDate() - ((now.getDay() + 4) % 7 || 7));
  now.setHours(10, 20, 0, 0);

  let browser;
  for (const channel of ['msedge', 'chrome']) browser ??= await chromium.launch({ channel }).catch(() => undefined);
  if (!browser) throw new Error('Neither Edge nor Chrome could be started.');
  const context = await browser.newContext({ baseURL, viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1.5, locale: 'el-GR', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const failed = [];
  try {
    await page.goto('/');
    await page.getByRole('button', { name: el['Create an account'], exact: true }).click();
    await page.getByLabel(el['Your name']).fill('Όλγα Νικολάου');
    await page.getByLabel(el['Email']).fill('olga@example.com');
    await page.getByLabel(el['Password']).fill('only-for-pictures');
    await page.getByRole('button', { name: el['Create account'], exact: true }).click();
    await page.getByLabel(el['Business name']).fill('Ξυλουργείο Νικολάου');
    await page.getByRole('button', { name: el['Create business'], exact: true }).click();
    await page.locator('.page h1').waitFor();
    execFileSync(process.execPath, ['scripts/seed.mjs'], { stdio: 'inherit', env: { ...process.env, ...PORTS, SEED_NOW: now.toISOString() } });
    await page.clock.setFixedTime(now);

    const blank = await context.newPage(); // turns a PNG into a WebP, a fifth of the size
    for (const lang of ['el', 'en']) {
      const L = key => { if (!(key in el)) throw new Error(`"${key}" is not a label in el.ts.`); return lang === 'el' ? el[key] : key; };
      mkdirSync(`public/howto/${lang}`, { recursive: true });
      await page.evaluate(l => localStorage.setItem('easycust:lang', l), lang);
      for (const id of ids) {
        try {
          await SHOTS[id].go(page, L);
          await page.waitForTimeout(700);
          const marks = SHOTS[id].marks(page, L);
          const steps = TOPICS.find(x => x.id === id).steps.length;
          if (marks.length !== steps) throw new Error(`${marks.length} marks for ${steps} steps.`);
          for (const [i, m] of marks.entries()) if (m) await (m.of ?? m).evaluate(draw, { n: i + 1, edge: m.edge });
          const png = (await page.screenshot()).toString('base64');
          const webp = await blank.evaluate(async data => {
            const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
            const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
            c.getContext('2d').drawImage(img, 0, 0);
            return c.toDataURL('image/webp', 0.82).split(',')[1];
          }, png);
          writeFileSync(`public/howto/${lang}/${id}.webp`, Buffer.from(webp, 'base64'));
          console.log(`${lang}/${id}.webp`);
        } catch (e) { failed.push(`${lang}/${id}: ${e.message.split('\n').slice(0, 4).join(' ')}`); }
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failed.length) { console.error(`\nNot taken:\n${failed.join('\n')}`); process.exitCode = 1; }
}

/** Runs in the page: a ring around the thing and its number at the corner. */
function draw(target, { n, edge }) {
  const r = target.getBoundingClientRect();
  if (!r.width || r.bottom < 0 || r.top > innerHeight || r.left > innerWidth) throw new Error(`Step ${n} is not in the picture.`);
  const host = target.closest('dialog') ?? document.body; // an open dialog lies over everything else
  const add = css => { const d = document.createElement('div'); d.style.cssText = `position:fixed;z-index:99999;pointer-events:none;box-sizing:border-box;${css}`; host.append(d); return d; };
  const gap = 4;
  if (edge === 'bottom') add(`left:${r.left}px;top:${r.bottom - 4}px;width:${r.width}px;height:6px;border-radius:3px;background:#f2ae2e`);
  else add(`left:${r.left - gap}px;top:${r.top - gap}px;width:${r.width + 2 * gap}px;height:${r.height + 2 * gap}px;border:3px solid #f2ae2e;border-radius:9px`);
  const x = Math.min(innerWidth - 28, Math.max(2, r.right - (edge === 'bottom' ? 13 : 9)));
  const y = Math.max(2, edge === 'bottom' ? r.bottom - 14 : r.top - 17);
  const badge = add(`left:${x}px;top:${y}px;width:26px;height:26px;border-radius:13px;background:#f2ae2e;color:#2c1d00;font:700 15px/26px 'Commissioner Variable',sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`);
  badge.textContent = n;
}
