/**
 * Equivalência visual entre duas publicações (ex.: prévia local × GitHub Pages).
 *
 *   node scripts/comparar-publicacao.mjs capturar <url-base> <pasta>
 *   node scripts/comparar-publicacao.mjs comparar <pasta-a> <pasta-b> <pasta-saida>
 *
 * capturar: entrada direta em todas as etapas, em 1920×1080, 2560×1440 e 3840×2160. O movimento
 * ambiente (CSS em laço) é congelado no instante 0 dos dois lados, para a comparação ser exata.
 * Registra erros de console, requisições com falha, fontes carregadas e o tempo até o palco pronto.
 * comparar: diferença pixel a pixel (canal máximo > 8 em 0–255) e imagem de diferença quando houver.
 *
 * Variáveis: JUP_PLAYWRIGHT_MODULE (caminho do playwright-core), JUP_ETAPAS e JUP_TELAS (listas separadas
 * por vírgula). capturar sai com código 1 se houver erro de página, requisição com falha, fonte não
 * carregada ou apresentador sem conteúdo (serve de teste de fumaça no CI).
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');

const ETAPAS = (process.env.JUP_ETAPAS ?? 'inicio,m1-video,frase,contexto-1,contexto-2,contexto-3,m2,m2-cruzar,m2-revisar,territorio,tempo-manual,tempo-auto,tempo-reducao,m6').split(',');
const TELAS = (process.env.JUP_TELAS ?? '1920x1080,2560x1440,3840x2160').split(',').map((t) => t.split('x').map(Number));
const [mode, ...args] = process.argv.slice(2);

if (mode === 'capturar') {
  const [base, out] = args;
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const report = { base, quando: new Date().toISOString(), telas: {} };
  for (const [w, h] of TELAS) {
    // Mesmo contexto para palco e apresentador: é assim que as duas janelas se sincronizam.
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const log = { erros: [], falhas: [], midiaInterrompida: 0, fontes: null, prontoMs: {} };
    page.on('pageerror', (e) => log.erros.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && log.erros.push(m.text()));
    page.on('requestfailed', (r) => {
      // Trocar de etapa cancela o carregamento do vídeo em curso: esperado, contado à parte.
      if (r.failure()?.errorText === 'net::ERR_ABORTED' && r.resourceType() === 'media') log.midiaInterrompida++;
      else log.falhas.push(`${r.failure()?.errorText} ${r.url()}`);
    });
    page.on('response', (r) => r.status() >= 400 && log.falhas.push(`${r.status()} ${r.url()}`));
    for (const id of ETAPAS) {
      const t0 = Date.now();
      await page.goto(new URL(`?etapa=${id}`, base).href);
      await page.waitForFunction(() => document.body.classList.contains('ready'));
      log.prontoMs[id] = Date.now() - t0;
      if (id === 'm1-video') await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
      await page.waitForTimeout(500);
      await page.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; }));
      await page.waitForTimeout(100);
      await page.screenshot({ path: join(out, `${w}x${h}-${id}.png`) });
    }
    log.fontes = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`);
    });
    // O modo apresentador também precisa carregar sem falhas.
    const pres = await ctx.newPage();
    await pres.setViewportSize({ width: 1280, height: 760 });
    pres.on('pageerror', (e) => log.erros.push(`apresentador: ${e}`));
    pres.on('response', (r) => r.status() >= 400 && log.falhas.push(`apresentador ${r.status()} ${r.url()}`));
    await pres.goto(new URL('presenter.html', base).href);
    await pres.waitForTimeout(1200);
    log.apresentador = await pres.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 160));
    await pres.close();
    report.telas[`${w}x${h}`] = log;
    await ctx.close();
  }
  await browser.close();
  await writeFile(join(out, 'relatorio.json'), JSON.stringify(report, null, 2));
  for (const [k, v] of Object.entries(report.telas)) {
    console.log(`${k}: ${v.erros.length} erros, ${v.falhas.length} falhas, ${v.midiaInterrompida} cargas de vídeo canceladas pela troca de etapa, fontes ${v.fontes.join(' | ')}; apresentador: ${v.apresentador.slice(0, 70)}`);
  }
  const bad = Object.entries(report.telas).filter(([, v]) => v.erros.length || v.falhas.length
    || !v.fontes.length || !v.fontes.every((f) => f.endsWith('loaded')) || !v.apresentador.trim());
  if (bad.length) {
    for (const [k, v] of bad) console.error(`FALHA ${k}: ${[...v.erros, ...v.falhas].slice(0, 5).join(' | ')}`);
    process.exit(1);
  }
} else if (mode === 'comparar') {
  const [a, b, out] = args;
  await mkdir(out, { recursive: true });
  const files = (await readdir(a)).filter((f) => f.endsWith('.png')).sort();
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  const rows = [];
  for (const f of files) {
    const [ia, ib] = await Promise.all([readFile(join(a, f)), readFile(join(b, f)).catch(() => null)]);
    if (!ib) { rows.push({ f, falta: true }); continue; }
    const r = await page.evaluate(async ([da, db]) => {
      const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
      const [x, y] = await Promise.all([load(da), load(db)]);
      if (x.width !== y.width || x.height !== y.height) return { tamanho: `${x.width}x${x.height} ≠ ${y.width}x${y.height}` };
      const c = new OffscreenCanvas(x.width, x.height);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(x, 0, 0); const p = g.getImageData(0, 0, x.width, x.height).data;
      g.clearRect(0, 0, x.width, x.height); g.drawImage(y, 0, 0); const q = g.getImageData(0, 0, x.width, x.height).data;
      const d = g.createImageData(x.width, x.height);
      let n = 0, max = 0;
      for (let i = 0; i < p.length; i += 4) {
        const m = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
        if (m > max) max = m;
        if (m > 8) { n++; d.data[i] = 255; d.data[i + 3] = 255; }
      }
      let diff = null;
      if (n) { g.putImageData(d, 0, 0); const blob = await c.convertToBlob(); diff = await new Promise((ok) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); }); }
      return { px: n, pct: (100 * n) / (x.width * x.height), max, diff };
    }, [`data:image/png;base64,${ia.toString('base64')}`, `data:image/png;base64,${ib.toString('base64')}`]);
    if (r.diff) await writeFile(join(out, `diff-${f}`), Buffer.from(r.diff.split(',')[1], 'base64'));
    delete r.diff;
    rows.push({ f, ...r });
  }
  await browser.close();
  const lines = rows.map((r) => `${r.f.padEnd(34)} ${r.falta ? 'FALTA' : r.tamanho ? `TAMANHO ${r.tamanho}` : `${r.px} px (${r.pct.toFixed(4)}%), Δmáx ${r.max}`}`);
  const iguais = rows.filter((r) => r.px === 0).length;
  lines.push(`\n${iguais}/${rows.length} capturas idênticas (limiar 8/255)`);
  await writeFile(join(out, 'comparacao.txt'), lines.join('\n'));
  console.log(lines.join('\n'));
} else {
  console.error('uso: capturar <url-base> <pasta> | comparar <pasta-a> <pasta-b> <pasta-saida>');
  process.exit(2);
}
