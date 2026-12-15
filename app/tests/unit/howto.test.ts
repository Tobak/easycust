import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { el } from '@/lib/el';
import { TOPICS } from '@/lib/howto';
// What to do when one of these fails: .claude/skills/update-how-to/SKILL.md

const folders = (dir: string) => readdirSync(dir, { withFileTypes: true }).filter(f => f.isDirectory()).map(f => f.name);

test('every page is explained, and no page that is gone', () => {
  const pages = [...folders('src/app').filter(f => f !== '(app)'), ...folders('src/app/(app)').filter(f => f !== 'howto'), '(today)'];
  expect([...new Set(TOPICS.flatMap(x => x.pages))].sort()).toEqual(pages.sort());
});
test('the labels it names are in the app, the same ones in both languages', () => {
  const labels = (s: string) => [...s.matchAll(/\[\[(.+?)\]\]/g)].map(m => m[1]).sort();
  for (const x of TOPICS) for (const s of [x.title, x.intro, ...x.steps]) {
    for (const key of labels(s.en)) expect(Object.keys(el), `${x.id}: ${s.en}`).toContain(key);
    expect(labels(s.el), `${x.id}: ${s.en}`).toEqual(labels(s.en));
  }
});
test('every topic has its picture in both languages, and there are no others', () => {
  const wanted = TOPICS.map(x => `${x.id}.webp`).sort();
  for (const lang of ['el', 'en']) expect(existsSync(`public/howto/${lang}`) ? readdirSync(`public/howto/${lang}`).sort() : [], `npm run howto (${lang})`).toEqual(wanted);
});
