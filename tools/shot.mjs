// node tools/shot.mjs <url> <out.png> [w] [h]  — 开发用截图
import { createRequire } from 'module';
const { chromium } = createRequire('/')('playwright');
const [url, out, w = 1500, h = 1000] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 1500)));
p.on('pageerror', e => console.log('PAGEERR', e.stack));
await p.goto(url); await p.waitForFunction(() => document.title === 'ok', null, { timeout: 60000 }).catch(() => console.log('timeout'));
await p.screenshot({ path: out }); await b.close();
