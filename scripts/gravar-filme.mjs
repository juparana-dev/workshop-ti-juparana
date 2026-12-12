/**
 * Grava a abertura em 1920×1080: capa → filme (entrada), fim do filme, saída para as dificuldades (contexto)
 * Fiscal e os retornos. Também salva capturas de cada recorte com o marcador e do quadro final.
 *   node scripts/gravar-filme.mjs [saida]
 * Usa a política de autoplay padrão do Chrome: o áudio depende do gesto do teclado.
 */
import { createRequire } from 'node:module';
import { mkdir, rename, readdir } from 'node:fs/promises';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.JUP_PREVIEW_URL ?? 'http://127.0.0.1:5190/';
const OUT = process.argv[2] ?? '.evidencias-local/rodada-06/gravacoes';
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const state = (page) => page.evaluate(() => document.querySelector('.diag-state')?.textContent ?? '');
const settled = (page, id) => page.waitForFunction((want) => {
  const s = document.querySelector('.diag-state')?.textContent ?? '';
  return s.split(' · ')[1] === want && !s.includes('animando');
}, id, { timeout: 15000 });

// 1. Gravação: entrada, fim, saída e retorno.
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } });
const page = await ctx.newPage();
await page.goto(`${BASE}?reset&diag`);
await page.waitForFunction(() => document.body.classList.contains('ready'));
await page.locator('#diag').evaluate((e) => { e.style.visibility = 'hidden'; });
await page.waitForTimeout(1500);
const t0 = Date.now();
const marks = [];
const mark = (label) => marks.push(`${((Date.now() - t0) / 1000 + 1.5).toFixed(2)}s ${label}`);
mark('PageDown → filme');
await page.keyboard.press('PageDown');
await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
mark('filme tocando');
await page.waitForTimeout(3500);
await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 2.2; });
mark('busca: 2,2 s antes do fim');
await page.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'), null, { timeout: 8000 });
mark('fim em espera');
await page.waitForTimeout(1800);
mark('PageDown → contexto-1');
await page.keyboard.press('PageDown');
await settled(page, 'contexto-1');
await page.waitForTimeout(2000);
mark('PageUp → filme');
await page.keyboard.press('PageUp');
await settled(page, 'm1-video');
await page.waitForTimeout(1500);
mark('PageUp → capa');
await page.keyboard.press('PageUp');
await settled(page, 'inicio');
await page.waitForTimeout(1200);
await ctx.close();
const files = (await readdir(OUT)).filter((f) => f.endsWith('.webm') && f.startsWith('page'));
if (files[0]) await rename(join(OUT, files[0]), join(OUT, 'abertura-entrada-saida.webm'));
console.log(marks.join(' | '));

// 2. Capturas: cada recorte com o marcador e o quadro final.
const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto(`${BASE}?reset`);
await p.waitForFunction(() => document.body.classList.contains('ready'));
await p.keyboard.press('PageDown');
await p.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
for (const [name, t] of [['recorte-01', 16], ['recorte-02', 45], ['recorte-03', 68]]) {
  await p.evaluate((time) => { document.querySelector('video').currentTime = time; }, t);
  await p.waitForFunction((time) => document.querySelector('video').currentTime > time + 0.6, t);
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(OUT, `${name}.png`) });
}
await p.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 0.5; });
await p.waitForFunction(() => document.querySelector('.film-layer')?.dataset.mode === 'ended', null, { timeout: 6000 });
await p.waitForTimeout(500);
await p.screenshot({ path: join(OUT, 'quadro-final.png') });
console.log(await state(p) || 'capturas ok');
await browser.close();
