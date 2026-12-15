// After `next build`: lists every file for the service worker, then hands the site
// to Firebase Hosting, which only publishes from inside its own folder.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const out = resolve('out');

// Built on Windows, Next leaves a page's navigation data in folders (__next.x/contacts/__PAGE__.txt)
// while the browser asks for it by a dotted name (__next.x.contacts.__PAGE__.txt). Give it that name.
(function flatten(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (!statSync(p).isDirectory() || f === '_next') continue;
    if (!f.startsWith('__next.')) { flatten(p); continue; }
    (function lift(from, name) {
      for (const g of readdirSync(from)) {
        const q = join(from, g);
        if (statSync(q).isDirectory()) lift(q, `${name}.${g}`); else renameSync(q, join(dir, `${name}.${g}`));
      }
    })(p, f);
    rmSync(p, { recursive: true });
  }
})(out);

const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p); else files.push('/' + relative(out, p).replaceAll('\\', '/'));
  }
})(out);
files.sort();
// Big files (the PDF maker) and source maps wait until they are asked for. So do the alphabets a page has no use for.
// And the pictures of the guide.
const first = files.filter(f => f !== '/sw.js' && !f.startsWith('/howto/') && !f.endsWith('.map') && !f.endsWith('.woff2') && statSync(join(out, f)).size < 700_000);
const hash = createHash('sha256');
for (const f of files.filter(f => f !== '/sw.js')) hash.update(f).update(readFileSync(join(out, f)));
const sw = join(out, 'sw.js');
writeFileSync(sw, readFileSync(sw, 'utf8').replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12))).replace("['__FILES__']", JSON.stringify(first)));

if (process.env.SITE_ONLY) process.exit(); // scripts/howto.mjs: for its own use, not for the host

const site = resolve('../firebase/public');
if (!existsSync(resolve('../firebase/firebase.json'))) throw new Error('No ../firebase/firebase.json: nowhere to put the site.');
rmSync(site, { recursive: true, force: true });
cpSync(out, site, { recursive: true });
const kb = Math.round(first.reduce((n, f) => n + statSync(join(out, f)).size, 0) / 1024);
console.log(`Site copied to firebase/public: ${files.length} files, ${first.length} of them (${kb} KB before compression) kept for offline use.`);
