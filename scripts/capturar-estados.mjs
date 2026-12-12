/**
 * Captura estados estabilizados em 1920×1080 por entrada direta.
 *   node scripts/capturar-estados.mjs <saida> [ids separados por vírgula]
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.JUP_PREVIEW_URL ?? 'http://127.0.0.1:5190/';
const [out, only] = process.argv.slice(2);
const ids = (only ?? 'inicio,frase,contexto-1,contexto-2,contexto-3,m2,m2-cruzar,m2-revisar,territorio,tempo-manual,tempo-auto,tempo-reducao,m6').split(',');
await mkdir(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
for (const id of ids) {
  await p.goto(`${BASE}?etapa=${id}`);
  await p.waitForFunction(() => document.body.classList.contains('ready'));
  await p.waitForTimeout(450);
  await p.screenshot({ path: `${out}/${id}.png` });
}
console.log(errs.join('\n') || 'sem erros');
await b.close();
