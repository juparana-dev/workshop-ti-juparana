/**
 * Gravações da rodada 06, em 1920×1080.
 *   node scripts/gravar-sequencia.mjs [saida]
 *
 * 1. sequencia-continua.webm: fim do filme → dificuldades → … → clímax de tempo → encerramento,
 *    um comando por etapa, com o tempo de fala simulado entre os comandos.
 * 2. retorno-e-interrupcoes.webm: retornos etapa a etapa do encerramento até o filme; depois
 *    Next/Back/Next, Back durante transições, P (pausa) e B (tela preta) no meio das passagens.
 * Também registra os instantes de cada comando (marcas.txt) e capturas intermediárias das passagens.
 */
import { createRequire } from 'node:module';
import { mkdir, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.JUP_PREVIEW_URL ?? 'http://127.0.0.1:5190/';
const OUT = process.argv[2] ?? '.evidencias-local/rodada-06/gravacoes';
const SEQ = ['contexto-1', 'contexto-2', 'contexto-3', 'm2', 'm2-cruzar', 'm2-revisar', 'territorio', 'tempo-manual', 'tempo-auto', 'tempo-reducao', 'm6'];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const status = (page) => page.evaluate(() => document.querySelector('.diag-state')?.textContent ?? '');
const settled = (page, id) => page.waitForFunction((want) => {
  const s = document.querySelector('.diag-state')?.textContent ?? '';
  return s.split(' · ')[1] === want && !s.includes('animando');
}, id, { timeout: 20000 });

async function record(name, run) {
  const dir = join(OUT, `_${name}`);
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir, size: { width: 1920, height: 1080 } } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const t0 = Date.now();
  const marks = [];
  const mark = (label) => marks.push(`${((Date.now() - t0) / 1000).toFixed(2)}s ${label}`);
  await run(page, mark);
  await ctx.close();
  const [file] = (await readdir(dir)).filter((f) => f.endsWith('.webm'));
  if (file) await rename(join(dir, file), join(OUT, `${name}.webm`));
  return { marks, errors };
}

async function boot(page, query) {
  await page.goto(`${BASE}?${query}&diag`);
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.locator('#diag').evaluate((e) => { e.style.visibility = 'hidden'; });
}

// 1. Sequência contínua: do fim do filme ao encerramento.
const seq = await record('sequencia-continua', async (page, mark) => {
  await boot(page, 'reset');
  await page.waitForTimeout(800);
  await page.keyboard.press('PageDown');
  await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
  await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 2.0; });
  await page.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'), null, { timeout: 8000 });
  mark('filme terminado (último quadro em espera)');
  await page.waitForTimeout(1200);
  for (const id of SEQ) {
    mark(`PageDown → ${id}`);
    await page.keyboard.press('PageDown');
    // Capturas intermediárias da passagem (aprox. 35% e 70% da animação de entrada).
    if (['contexto-1', 'contexto-2', 'contexto-3', 'm2', 'territorio', 'tempo-manual', 'tempo-auto', 'tempo-reducao', 'm6'].includes(id)) {
      await page.waitForTimeout(650);
      await page.screenshot({ path: join(OUT, `meio-${id}-a.png`) });
      await page.waitForTimeout(650);
      await page.screenshot({ path: join(OUT, `meio-${id}-b.png`) });
    }
    await settled(page, id);
    mark(`estável em ${id}`);
    await page.waitForTimeout(1500);
  }
});

// 2. Retorno completo e interrupções.
const back = await record('retorno-e-interrupcoes', async (page, mark) => {
  await boot(page, 'etapa=m6');
  await settled(page, 'm6');
  await page.waitForTimeout(800);
  for (const id of [...SEQ].reverse().slice(1).concat(['m1-video'])) {
    mark(`PageUp → ${id}`);
    await page.keyboard.press('PageUp');
    await settled(page, id);
    await page.waitForTimeout(900);
  }
  // Interrupções nas passagens novas.
  for (const [from, to] of [['contexto-3', 'm2'], ['m2-revisar', 'territorio'], ['tempo-manual', 'tempo-auto'], ['tempo-auto', 'tempo-reducao'], ['tempo-reducao', 'm6']]) {
    await boot(page, `etapa=${from}`);
    await settled(page, from);
    await page.waitForTimeout(600);
    mark(`${from}: PageDown, PageUp a 400 ms (cancela)`);
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(400);
    await page.keyboard.press('PageUp');
    await settled(page, from);
    await page.waitForTimeout(800);
    mark(`${from}: PageDown, PageDown a 300 ms (conclui)`);
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(300);
    await page.keyboard.press('PageDown');
    await settled(page, to);
    await page.waitForTimeout(800);
    mark(`${to}: retorno`);
    await page.keyboard.press('PageUp');
    await settled(page, from);
    await page.waitForTimeout(600);
  }
  // P e B no meio da passagem para a redução.
  await boot(page, 'etapa=tempo-auto');
  await settled(page, 'tempo-auto');
  await page.waitForTimeout(500);
  mark('tempo-auto: PageDown, P a 500 ms');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(500);
  await page.keyboard.press('p');
  await page.waitForTimeout(1200);
  mark('P retoma');
  await page.keyboard.press('p');
  await settled(page, 'tempo-reducao');
  await page.waitForTimeout(600);
  mark('B tela preta');
  await page.keyboard.press('b');
  await page.waitForTimeout(1000);
  mark('PageDown só remove a tela preta');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(1200);
  mark(`fim: ${await status(page)}`);
});

const report = [
  '# sequencia-continua.webm', ...seq.marks, seq.errors.length ? `ERROS: ${seq.errors.join(' | ')}` : 'sem erros de página', '',
  '# retorno-e-interrupcoes.webm', ...back.marks, back.errors.length ? `ERROS: ${back.errors.join(' | ')}` : 'sem erros de página',
].join('\n');
await writeFile(join(OUT, 'marcas.txt'), report);
console.log(report);
await browser.close();
