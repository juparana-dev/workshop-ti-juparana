/**
 * Rodada 07 · animações reversíveis. Grava, em 1920×1080, o percurso completo nos dois sentidos e as
 * interrupções, e gera folhas de quadros intermediários de cada passagem para inspeção visual.
 *
 *   node scripts/gravar-retorno.mjs [saida]
 *
 * 1. ida-e-volta.webm: capa → filme (fim) → … → encerramento → … → capa, um comando por etapa.
 * 2. interrupcoes.webm: Next/Back/Next, Back no meio da ida, Next no meio da volta, comando repetido,
 *    P e B no meio de um retorno, Back durante o filme e retorno à capa.
 * 3. quadros/: cada passagem (ida e volta) amostrada em instantes fixos com o relógio do navegador
 *    controlado (sem depender da velocidade da máquina), em folhas 4 × 3.
 */
import { createRequire } from 'node:module';
import { mkdir, readdir, rename, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.JUP_PREVIEW_URL ?? 'http://127.0.0.1:5190/';
const OUT = process.argv[2] ?? '.evidencias-local/rodada-07/gravacoes';
const ONLY = process.env.JUP_ONLY ?? 'gravar,quadros';
/** Filtro opcional das passagens amostradas (expressão regular sobre o nome da folha). */
const PICK = new RegExp(process.env.JUP_PICK ?? '.');
const STEPS = [
  'inicio', 'm1-video', 'frase', 'contexto-1', 'contexto-2', 'contexto-3', 'm2', 'm2-cruzar', 'm2-revisar',
  'territorio', 'tempo-manual', 'tempo-auto', 'tempo-reducao', 'm6',
];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const status = (page) => page.evaluate(() => document.querySelector('.diag-state')?.textContent ?? '');
const settled = (page, id, timeout = 20000) => page.waitForFunction((want) => {
  const s = document.querySelector('.diag-state')?.textContent ?? '';
  return s.split(' · ')[1] === want && !s.includes('animando');
}, id, { timeout });

async function boot(page, query) {
  await page.goto(`${BASE}?${query}&diag`);
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  await page.locator('#diag').evaluate((e) => { e.style.visibility = 'hidden'; });
}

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
  await rm(dir, { recursive: true, force: true });
  return { marks, errors };
}

const report = {};

if (ONLY.includes('gravar')) {
  // 1. Percurso completo, ida e volta.
  report.percurso = await record('ida-e-volta', async (page, mark) => {
    await boot(page, 'reset');
    await page.waitForTimeout(1000);
    mark('PageDown · capa → filme');
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 1.5; });
    await page.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'), null, { timeout: 8000 });
    mark('filme terminado');
    await page.waitForTimeout(1000);
    for (let i = 2; i < STEPS.length; i++) {
      mark(`PageDown → ${STEPS[i]}`);
      await page.keyboard.press('PageDown');
      await settled(page, STEPS[i]);
      mark(`chegou ${STEPS[i]}`);
      await page.waitForTimeout(900);
    }
    await page.waitForTimeout(800);
    for (let i = STEPS.length - 2; i >= 0; i--) {
      mark(`PageUp → ${STEPS[i]}`);
      await page.keyboard.press('PageUp');
      await settled(page, STEPS[i]);
      mark(`chegou ${STEPS[i]}`);
      await page.waitForTimeout(900);
    }
  });

  // 2. Interrupções nos dois sentidos.
  report.interrupcoes = await record('interrupcoes', async (page, mark) => {
    const at = async (id) => { await boot(page, `etapa=${id}`); await settled(page, id); await page.waitForTimeout(700); };
    // Next, Back, Next.
    await at('tempo-manual');
    mark('tempo-manual: Next'); await page.keyboard.press('PageDown'); await page.waitForTimeout(700);
    mark('Back (meio da ida)'); await page.keyboard.press('PageUp'); await page.waitForTimeout(500);
    mark('Next (meio da volta)'); await page.keyboard.press('PageDown');
    await settled(page, 'tempo-auto'); mark('chegou tempo-auto'); await page.waitForTimeout(900);
    // Back e, no meio, Next: volta a 45 min.
    mark('tempo-auto: Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(600);
    mark('Next (meio da volta)'); await page.keyboard.press('PageDown');
    await settled(page, 'tempo-auto'); mark('chegou tempo-auto'); await page.waitForTimeout(900);
    // Back repetido: conclui sem salto.
    mark('tempo-auto: Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(400);
    mark('Back repetido (acelera)'); await page.keyboard.press('PageUp');
    await settled(page, 'tempo-manual'); mark('chegou tempo-manual'); await page.waitForTimeout(900);
    // Território: Back no meio do mapa recuando para a conciliação; Next no meio.
    await at('territorio');
    mark('territorio: Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(900);
    mark('Next (meio da volta)'); await page.keyboard.press('PageDown');
    await settled(page, 'territorio'); mark('chegou territorio'); await page.waitForTimeout(900);
    // P e B no meio de um retorno.
    await at('tempo-reducao');
    mark('tempo-reducao: Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(500);
    mark('P (pausa no meio do retorno)'); await page.keyboard.press('p'); await page.waitForTimeout(1200);
    mark('P (retoma)'); await page.keyboard.press('p');
    await settled(page, 'tempo-auto'); mark('chegou tempo-auto'); await page.waitForTimeout(700);
    mark('Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(500);
    mark('B (tela preta no meio do retorno)'); await page.keyboard.press('b'); await page.waitForTimeout(1200);
    mark('PageUp (só tira a tela preta)'); await page.keyboard.press('PageUp');
    await settled(page, 'tempo-manual'); mark('chegou tempo-manual'); await page.waitForTimeout(900);
    // Encerramento → clímax, com Next no meio.
    await at('m6');
    mark('m6: Back'); await page.keyboard.press('PageUp'); await page.waitForTimeout(900);
    mark('Next (meio da volta)'); await page.keyboard.press('PageDown');
    await settled(page, 'm6'); mark('chegou m6'); await page.waitForTimeout(700);
    mark('Back'); await page.keyboard.press('PageUp');
    await settled(page, 'tempo-reducao'); mark('chegou tempo-reducao'); await page.waitForTimeout(700);
    // Filme: Back pausa; Back de novo volta à capa sem tocar; Next no meio retoma a ida, sem tocar.
    await boot(page, 'reset'); await settled(page, 'inicio'); await page.waitForTimeout(600);
    mark('capa: Next'); await page.keyboard.press('PageDown');
    await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
    await page.waitForTimeout(2500);
    mark('Back (pausa o filme)'); await page.keyboard.press('PageUp'); await page.waitForTimeout(1000);
    mark('Back (volta à capa)'); await page.keyboard.press('PageUp'); await page.waitForTimeout(450);
    mark('Next (meio da volta: retoma a ida, filme pausado)'); await page.keyboard.press('PageDown');
    await settled(page, 'm1-video'); mark(`chegou m1-video · ${await status(page)}`); await page.waitForTimeout(900);
    mark('Back (volta à capa)'); await page.keyboard.press('PageUp');
    await settled(page, 'inicio'); mark('chegou inicio'); await page.waitForTimeout(900);
    mark('Next (filme desde o início)'); await page.keyboard.press('PageDown');
    await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
    await page.waitForTimeout(1500);
    mark(`tocando t=${await page.evaluate(() => document.querySelector('video').currentTime.toFixed(2))}`);
  });
  await writeFile(join(OUT, 'marcas.txt'), Object.entries(report).map(([k, v]) => `# ${k}\n${v.marks.join('\n')}\nerros: ${v.errors.join(' | ') || 'nenhum'}`).join('\n\n'));
}

if (ONLY.includes('frase')) {
  // Rodada 08: filme → frase → dificuldades, e o retorno pelo mesmo caminho.
  report.frase = await record('frase-ida-e-volta', async (page, mark) => {
    await boot(page, 'reset');
    await page.waitForTimeout(800);
    await page.keyboard.press('PageDown');
    await page.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 2.5; });
    await page.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'), null, { timeout: 8000 });
    mark('filme terminado (último quadro em espera)');
    await page.waitForTimeout(1500);
    for (const [key, id, hold] of [['PageDown', 'frase', 3000], ['PageDown', 'contexto-1', 2000], ['PageUp', 'frase', 2000], ['PageUp', 'm1-video', 1500]]) {
      mark(`${key} → ${id}`);
      await page.keyboard.press(key);
      await settled(page, id);
      mark(`chegou ${id}`);
      await page.waitForTimeout(hold);
    }
  });
  await writeFile(join(OUT, 'marcas-frase.txt'), `${report.frase.marks.join('\n')}\nerros: ${report.frase.errors.join(' | ') || 'nenhum'}`);
}

if (ONLY.includes('quadros')) {
  // 3. Quadros intermediários com relógio controlado: cada passagem nos dois sentidos.
  const dir = join(OUT, 'quadros');
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await ctx.newPage();
  await page.clock.install();
  const prepare = async (from, key) => {
    await page.goto(`${BASE}?etapa=${from}&diag`);
    for (let i = 0; i < 200 && !(await page.evaluate(() => document.body.classList.contains('ready'))); i++) {
      await page.clock.runFor(100);
      await page.waitForTimeout(30);
    }
    await page.locator('#diag').evaluate((e) => { e.style.visibility = 'hidden'; });
    // Relógio parado: o tempo só anda por runFor, nunca pelo tempo real das capturas.
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 50);
    await page.clock.runFor(1000);
    // Saída do filme: o avanço só deixa o filme depois do fim (aqui, pelo comando de emergência).
    if (from === 'm1-video' && key === 'PageDown') {
      await page.keyboard.press('Shift+ArrowRight');
      await page.clock.runFor(600);
    }
    await page.keyboard.press(key);
  };
  const sample = async (name, key, from, n = 12) => {
    if (!PICK.test(name)) return `${name}: omitida`;
    await prepare(from, key);
    // Duração total da transição: mede avançando em passos até sair de "animando".
    let total = 0;
    while ((await status(page)).includes('animando') && total < 8000) { await page.clock.runFor(50); total += 50; }
    // Volta ao início da mesma passagem e amostra em frações iguais.
    await prepare(from, key);
    const shots = [];
    for (let k = 0; k < n; k++) {
      const file = join(dir, `${name}-${String(k).padStart(2, '0')}.png`);
      await page.screenshot({ path: file });
      shots.push(file);
      await page.clock.runFor(Math.ceil(total / (n - 1)));
    }
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, `${name}-%02d.png`), '-vf', 'scale=640:360,tile=4x3:padding=6:color=0x888888', '-frames:v', '1', join(dir, `${name}.png`)]);
    for (const f of shots) await rm(f);
    return `${name}: ${total} ms`;
  };
  const lines = [];
  for (let i = 2; i < STEPS.length; i++) {
    lines.push(await sample(`ida-${String(i).padStart(2, '0')}-${STEPS[i - 1]}-para-${STEPS[i]}`, 'PageDown', STEPS[i - 1]));
    lines.push(await sample(`volta-${String(i).padStart(2, '0')}-${STEPS[i]}-para-${STEPS[i - 1]}`, 'PageUp', STEPS[i]));
  }
  // Capa ↔ filme: a ida toca o filme no fim; a volta parte do filme em espera.
  lines.push(await sample('ida-01-inicio-para-m1-video', 'PageDown', 'inicio'));
  lines.push(await sample('volta-01-m1-video-para-inicio', 'PageUp', 'm1-video'));
  await writeFile(join(dir, 'duracoes.txt'), lines.join('\n'));
  console.log(lines.join('\n'));
  await ctx.close();
}

await browser.close();
for (const [k, v] of Object.entries(report)) console.log(`${k}: ${v.marks.length} marcas · erros: ${v.errors.length}`);
