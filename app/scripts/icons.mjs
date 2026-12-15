// Draws the PNG icons from icon.svg. Only needed again if the icon changes.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge' });
for (const size of [192, 512]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${readFileSync('public/icon.svg', 'utf8')}`);
  await p.screenshot({ path: `public/icon-${size}.png` });
}
await b.close();
