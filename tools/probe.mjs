// node tools/probe.mjs <outdir> <script.js>  — 手动推进逻辑并按需截图；脚本可用 step(js) / shot(name)
import { createRequire } from 'module'; import { readFileSync } from 'fs';
const { chromium } = createRequire('/')('playwright'); const [dir, script, q = 'seed=7', w = 540] = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: +w, height: Math.round(w * 16 / 9) } });
p.on('console', m => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(t)) console.log(t.slice(0, 1800)); }); p.on('pageerror', e => console.log('PAGEERR', e.stack.slice(0, 900)));
await p.goto('http://localhost:5199/?manual&clean&' + q); await p.waitForFunction(() => document.title === 'ok', null, { timeout: 90000 }).catch(() => console.log('timeout'));
const step = (js, a) => p.evaluate(js, a), shot = async (n) => { await p.evaluate(() => { window.__G.draw(); }); await p.screenshot({ path: `${dir}/${n}.png` }); };
await new (Object.getPrototypeOf(async function () {}).constructor)('step', 'shot', 'page', readFileSync(script, 'utf8'))(step, shot, p); await b.close();
