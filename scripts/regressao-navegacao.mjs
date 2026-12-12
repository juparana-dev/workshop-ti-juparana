/**
 * Regressão de navegação da apresentação (rodada 06: sequência operacional, sem narrativa financeira;
 * rodada 07: retorno animado e reversível; rodada 08: frase entre o filme e as dificuldades).
 *
 *   node scripts/regressao-navegacao.mjs
 *
 * Variáveis: JUP_PREVIEW_URL (padrão http://127.0.0.1:5190/), JUP_PLAYWRIGHT_MODULE (caminho do
 * playwright-core), JUP_EVIDENCE_DIR (relatório JSON).
 *
 * Cada etapa tem uma "impressão" do palco: visibilidade, opacidade, transformação, recorte e
 * atributos geométricos de todos os elementos, mais o estado da mídia. A mesma etapa precisa ter
 * a mesma impressão por entrada direta, avanço e retorno.
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.JUP_PLAYWRIGHT_MODULE
  ?? 'C:/Tools/node-v22.17.1-win-x64/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.JUP_PREVIEW_URL ?? 'http://127.0.0.1:5190/';
const OUT = process.env.JUP_EVIDENCE_DIR ?? '.evidencias-local/rodada-09/testes';
const STEPS = [
  'inicio', 'm1-video', 'frase', 'contexto-1', 'contexto-2', 'contexto-3', 'm2', 'm2-cruzar', 'm2-revisar',
  'territorio', 'tempo-manual', 'tempo-auto', 'tempo-reducao', 'm6',
];
/** Camadas de cena visíveis esperadas em cada etapa (sem camadas duplicadas ou residuais). */
const LAYERS = {
  inicio: ['cover'], 'm1-video': [], frase: ['quote'], 'contexto-1': ['context'], 'contexto-2': ['context'], 'contexto-3': ['context'],
  m2: ['fiscal', 'case-title'], 'm2-cruzar': ['fiscal', 'case-title'], 'm2-revisar': ['fiscal', 'case-title'],
  territorio: ['operation'], 'tempo-manual': ['operation'], 'tempo-auto': ['operation'], 'tempo-reducao': ['operation'], m6: ['close'],
};
/** Nomes completos das unidades: só nas notas do apresentador, nunca no palco. */
const NOMES_UNIDADES = ['Morro Alto', 'Boa Sorte', 'Cultivar', 'Alvorada', 'Comercial Agrícola', 'Juparanã Rondon', 'Juparanã - '];
const MUNICIPIOS = ['Tailândia', 'Paragominas', 'Dom Eliseu', 'Rondon do Pará', 'Açailândia', 'Santa Luzia', 'São Félix do Xingu', 'Redenção'];
/**
 * Cifras e termos da narrativa financeira removida na rodada 06. As cifras são dados internos e
 * não ficam no repositório público: vêm de `scripts/local/termos-restritos.json` (fora do Git).
 * Sem o arquivo, a checagem usa só os termos genéricos abaixo.
 */
const FINANCEIRO = ['R$', 'Alcance da TI', 'portfólio', 'Portfólio', 'ciclo', 'mil', 'anual',
  ...await readFile(new URL('./local/termos-restritos.json', import.meta.url), 'utf8').then(JSON.parse, () => [])];
const results = [];
let failures = 0;

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${name}${detail ? ` · ${detail}` : ''}`);
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required'] });

async function open(query) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(`${BASE}?${query}&diag`);
  await page.waitForFunction(() => document.body.classList.contains('ready'));
  return page;
}

const status = (page) => page.evaluate(() => document.querySelector('.diag-state')?.textContent ?? '');
async function settled(page, id, timeout = 15000) {
  await page.waitForFunction((want) => {
    const s = document.querySelector('.diag-state')?.textContent ?? '';
    return s.split(' · ')[1] === want && !s.includes('animando');
  }, id, { timeout });
  await page.waitForTimeout(330); // intervalo de repouso do passador
}

/** Impressão do palco. Ignora o movimento ambiente da capa e do encerramento (CSS em laço). */
function fingerprint(page) {
  return page.evaluate(() => {
    const round = (s) => String(s).replace(/-?\d+\.\d+/g, (n) => (Math.round(parseFloat(n) * 10) / 10).toString()).replace(/-0(?![.\d])/g, '0');
    const out = [];
    const all = document.querySelectorAll('#stage *');
    all.forEach((el, i) => {
      if (el.matches('.cover-photo-img, .close-photo-img')) return;
      // Dentro do filme, espera (capa → filme) e último quadro (retorno) diferem por desenho.
      if (el.closest('.film-layer') && el.matches('.film-layer *')) return;
      const cs = getComputedStyle(el);
      const attrs = ['points', 'transform', 'stroke-dashoffset', 'opacity', 'stroke', 'fill', 'stroke-width']
        .map((a) => el.getAttribute(a)).filter((v) => v !== null).join('|');
      const transform = cs.transform === 'matrix(1, 0, 0, 1, 0, 0)' ? 'none' : cs.transform;
      out.push(`${i}:${el.tagName}.${el.getAttribute('class') ?? ''}:${cs.visibility}:${round(cs.opacity)}:${round(transform)}:${round(cs.clipPath)}:${cs.display}:${round(attrs)}`);
    });
    const film = document.querySelector('.film-layer');
    const video = document.querySelector('video');
    out.push(`film:${film?.dataset.mode}:${video?.paused}`);
    return out;
  });
}
function publicText() {
  const parts = [document.title];
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) parts.push(walker.currentNode.nodeValue);
  for (const el of document.querySelectorAll('*')) {
    for (const a of ['alt', 'title', 'aria-label', 'aria-description', 'content', 'data-label']) {
      const v = el.getAttribute(a);
      if (v) parts.push(v);
    }
  }
  return parts.join(' ');
}
function diff(a, b) {
  const lines = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) lines.push(`${a[i]}\n    ≠ ${b[i]}`);
  return lines;
}

/** Elementos visíveis (opacidade efetiva > 0.02) que pertencem a outra camada de cena. */
function visibleLayers(page) {
  return page.evaluate(() => [...document.querySelectorAll('#stage > .scene-layer')]
    .filter((el) => getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).display !== 'none')
    .map((el) => el.classList[1]));
}

/** Pares de textos visíveis cujas caixas se cruzam (HTML e SVG). */
/**
 * Textos sobrepostos. 1ª etapa: caixas de texto (Range) que se cruzam. As caixas incluem a altura
 * inteira da fonte, maior que os glifos nos números grandes; por isso, 2ª etapa: a tinta real.
 * Cada texto é fotografado isolado (o outro com opacidade 0) e os pixels de tinta são cruzados,
 * com 1 px de folga. Só há sobreposição se a tinta de um texto encostar na do outro.
 */
async function textOverlaps(page) {
  const pairs = await page.evaluate(() => {
    const els = [...document.querySelectorAll('#stage p, #stage h1, #stage text')]
      .filter((e) => !e.closest('.film-layer') && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.textContent.trim());
    const leaf = els.filter((e) => !els.some((o) => o !== e && e.contains(o)));
    const boxes = leaf.map((e) => {
      const r = (e.tagName === 'text' ? e : (() => { const g = document.createRange(); g.selectNodeContents(e); return g; })()).getBoundingClientRect();
      return { name: e.textContent.trim().slice(0, 24), r };
    });
    const out = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i].r; const b = boxes[j].r;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 2 && h > 2) {
        leaf[i].dataset.ov = i; leaf[j].dataset.ov = j;
        const x = Math.max(0, Math.floor(Math.min(a.left, b.left)) - 4);
        const y = Math.max(0, Math.floor(Math.min(a.top, b.top)) - 4);
        out.push({ name: `${boxes[i].name} × ${boxes[j].name}`, i, j, clip: { x, y, width: Math.ceil(Math.max(a.right, b.right)) + 4 - x, height: Math.ceil(Math.max(a.bottom, b.bottom)) + 4 - y } });
      }
    }
    return out;
  });
  const out = [];
  try {
    for (const pr of pairs) {
      const ink = await inkOverlap(page, pr);
      if (ink > 0) out.push(`${pr.name} (${ink} px de tinta)`);
    }
  } finally {
    await page.evaluate(() => document.querySelectorAll('[data-ov]').forEach((e) => delete e.dataset.ov));
  }
  return out;
}

async function inkOverlap(page, { i, j, clip }) {
  // Opacidade inline original guardada e restaurada (o GSAP também escreve opacidade inline).
  const only = (keep) => page.evaluate(([i, j, keep]) => {
    document.getAnimations().forEach((a) => a.pause());
    for (const k of [i, j]) {
      const e = document.querySelector(`[data-ov="${k}"]`);
      if (!('ovOpacity' in e.dataset)) e.dataset.ovOpacity = e.style.opacity;
      e.style.opacity = keep.includes(k) ? e.dataset.ovOpacity : '0';
    }
  }, [i, j, keep]);
  await only([]);
  const none = await page.screenshot({ clip });
  await only([i]);
  const a = await page.screenshot({ clip });
  await only([j]);
  const b = await page.screenshot({ clip });
  await page.evaluate(([i, j]) => {
    for (const k of [i, j]) {
      const e = document.querySelector(`[data-ov="${k}"]`);
      e.style.opacity = e.dataset.ovOpacity; delete e.dataset.ovOpacity;
    }
    document.getAnimations().forEach((a) => a.play());
  }, [i, j]);
  return page.evaluate(async (urls) => {
    const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = src; });
    const [n, x, y] = await Promise.all(urls.map(load));
    const W = n.width; const H = n.height;
    const c = new OffscreenCanvas(W, H); const g = c.getContext('2d', { willReadFrequently: true });
    const px = (im) => { g.clearRect(0, 0, W, H); g.drawImage(im, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const [p0, pa, pb] = [px(n), px(x), px(y)];
    const ink = (p) => { const m = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) { const q = k * 4; m[k] = Math.max(Math.abs(p[q] - p0[q]), Math.abs(p[q + 1] - p0[q + 1]), Math.abs(p[q + 2] - p0[q + 2])) > 24 ? 1 : 0; } return m; };
    const A = ink(pa); const B = ink(pb);
    let hit = 0;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      if (!A[yy * W + xx]) continue;
      let near = 0;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1 && !near; dx++) {
        const u = xx + dx; const v = yy + dy;
        if (u >= 0 && v >= 0 && u < W && v < H && B[v * W + u]) near = 1;
      }
      hit += near;
    }
    return hit;
  }, [none, a, b].map((buf) => `data:image/png;base64,${buf.toString('base64')}`));
}

async function press(page, key, wait = 0) {
  await page.keyboard.press(key);
  if (wait) await page.waitForTimeout(wait);
}

/** Avança da capa até `target`, pulando o filme pelo comando de emergência. */
async function forward(page, prints, rotulo) {
  await settled(page, 'inicio');
  for (let i = 1; i < STEPS.length; i++) {
    const id = STEPS[i];
    if (id === 'frase') {
      await press(page, 'Shift+ArrowRight');
      await page.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'));
      await page.waitForTimeout(330);
    }
    await press(page, 'PageDown');
    await settled(page, id);
    if (prints) {
      const fp = await fingerprint(page);
      const d = diff(prints[id], fp).filter((l) => !(id === 'm1-video' && l.includes('film:')));
      check(`${rotulo} avanço = entrada direta · ${id}`, d.length === 0, d.slice(0, 3).join(' / '));
    }
  }
}

async function backward(page, prints, rotulo, until = 'inicio') {
  for (let i = STEPS.indexOf(until) < 0 ? 0 : STEPS.length - 1; i > STEPS.indexOf(until); i--) {
    const id = STEPS[i - 1];
    await press(page, 'PageUp');
    await settled(page, id);
    if (prints) {
      const fp = await fingerprint(page);
      // No retorno ao filme o último quadro fica em espera (modo "ended"), por desenho.
      const d = diff(prints[id], fp).filter((l) => !l.includes('film:') && !(id === 'm1-video'));
      check(`${rotulo} retorno = entrada direta · ${id}`, d.length === 0, d.slice(0, 3).join(' / '));
    }
  }
}

// Versão única. A variante com cifras foi removida na rodada 05 (backup em .evidencias-local).
{
  const rotulo = 'fluxo';
  // 1. Impressões por entrada direta.
  const prints = {};
  for (const id of STEPS) {
    const page = await open(`etapa=${id}`);
    await settled(page, id);
    prints[id] = await fingerprint(page);
    const layers = (await visibleLayers(page)).filter((l) => l !== 'film-layer');
    check(`${rotulo} camadas visíveis em ${id}`, layers.join() === LAYERS[id].join(), layers.join());
    const overlaps = await textOverlaps(page);
    check(`${rotulo} textos sem sobreposição em ${id}`, overlaps.length === 0, overlaps.slice(0, 2).join(' / '));
    await page.close();
  }

  // 2. Três percursos completos, ida e volta.
  const page = await open('reset');
  for (let lap = 1; lap <= 3; lap++) {
    await forward(page, lap === 1 ? prints : null, rotulo);
    await backward(page, lap === 1 ? prints : null, rotulo);
    const end = diff(prints.inicio, await fingerprint(page));
    check(`${rotulo} percurso ${lap}: capa restaurada`, end.length === 0, end.slice(0, 2).join(' / '));
  }
  // Depois de três voltas, o estado de cada etapa continua igual ao da entrada direta.
  await forward(page, prints, `${rotulo} (após 3 voltas)`);
  check(`${rotulo} sem erros de página`, page.errors.length === 0, page.errors.join(' | '));
  await page.close();

  // 3. Narrativa financeira fora da sequência pública; nomes das unidades só nas notas.
  for (const id of STEPS) {
    const p = await open(`etapa=${id}`);
    await settled(p, id);
    // Todo texto do documento (inclusive oculto) e atributos que leitores de tela ou dicas exibem.
    const html = await p.evaluate(publicText);
    const leaks = FINANCEIRO.filter((t) => new RegExp(`(^|[^\\p{L}])${t.replace(/[$.]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(html));
    check(`sem narrativa financeira · ${id}`, leaks.length === 0, leaks.join(','));
    const names = NOMES_UNIDADES.filter((t) => html.includes(t));
    check(`sem nomes de unidades no palco · ${id}`, names.length === 0, names.join(','));
    await p.close();
  }
}

// 3b. Território: 14 unidades, 8 municípios, Paragominas com 7, sem antecipar o tempo.
{
  const p = await open('etapa=territorio');
  await settled(p, 'territorio');
  const t = await p.evaluate(() => {
    const vis = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const q = (s) => [...document.querySelectorAll(s)];
    return {
      marks: q('.unit-mark').filter(vis).length,
      links: q('.unit-link').length,
      areas: q('.muni-area').filter(vis).length,
      labels: q('.map-label').filter(vis).map((e) => e.firstChild.nodeValue.trim()),
      count: q('.map-count').map((e) => e.textContent),
      big: document.querySelector('.terr-num').textContent,
      // innerText: o texto como aparece (o <br> vira quebra; textContent juntava "municípiosdo").
      sub: document.querySelector('.terr-sub').innerText.replace(/\s+/g, ' ').trim(),
      spoilers: q('.t-manual, .t-auto, .t-red, .t-saved').filter(vis).length,
    };
  });
  check('território: 14 marcas de unidade e 14 conexões', t.marks === 14 && t.links === 14, `${t.marks}/${t.links}`);
  check('território: 8 municípios destacados e rotulados', t.areas === 8 && t.labels.length === 8 && MUNICIPIOS.every((m) => t.labels.includes(m)), t.labels.join(','));
  check('território: Paragominas desdobrado em 7', t.count.join() === '7', t.count.join());
  check('território: 14 unidades em 8 municípios do Pará e do Maranhão', t.big === '14' && t.sub === 'em 8 municípios do Pará e do Maranhão', `${t.big} · ${t.sub}`);
  check('território: nenhum tempo antecipado', t.spoilers === 0, String(t.spoilers));
  await p.close();
}

// 3c. Proporções do tempo: mesma escala, mesma origem, 45/399 = 11,3% do comprimento.
{
  const measure = async (id) => {
    const p = await open(`etapa=${id}`);
    await settled(p, id);
    const m = await p.evaluate(() => {
      const xs = (sel) => [...document.querySelectorAll(sel)].flatMap((e) => (e.getAttribute('d').match(/[MH]\s*-?[\d.]+/g) ?? []).map((t) => parseFloat(t.slice(1))));
      const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((e) => e.className.baseVal || e.className);
      const line = (sel) => { const l = document.querySelector(sel); return [+l.getAttribute('x1'), +l.getAttribute('x2')]; };
      const band = xs('.t-band');
      const gold = xs('.t-gold');
      const dimSaved = [...document.querySelectorAll('.t-dim-saved line')][0];
      return {
        band: [Math.min(...band), Math.max(...band)], gold: [Math.min(...gold), Math.max(...gold)],
        origin: line('.t-origin')[0], end: line('.t-end')[0],
        dimSaved: [+dimSaved.getAttribute('x1'), +dimSaved.getAttribute('x2')],
        visible: vis('.t-manual, .t-auto, .t-red, .t-saved, .t-ghost'),
      };
    });
    await p.close();
    return m;
  };
  const manual = await measure('tempo-manual');
  const auto = await measure('tempo-auto');
  const red = await measure('tempo-reducao');
  const span = manual.band[1] - manual.band[0];
  const fracAuto = (auto.band[1] - auto.band[0]) / span;
  const fracSaved = (red.dimSaved[1] - red.dimSaved[0]) / span;
  check('tempo: origem e referência fixas entre B, C e D', [auto, red].every((m) => m.origin === manual.origin && m.end === manual.end && m.band[0] === manual.band[0]), `${manual.origin}/${manual.end}`);
  check('tempo: 6h39 ocupa a régua inteira', Math.abs(manual.band[1] - (manual.end - 1)) < 0.6 && span > 1500, `${manual.band.join('→')}`);
  check('tempo: 45 min = 11,3% do comprimento de 6h39 (sem reescala)', Math.abs(fracAuto - 45 / 399) < 0.0005, `${(fracAuto * 100).toFixed(2)}%`);
  check('tempo: trecho liberado = 354/399 = 88,7%', Math.abs(fracSaved - 354 / 399) < 0.0005, `${(fracSaved * 100).toFixed(2)}%`);
  check('tempo: dourado preenche só o trecho liberado', red.gold[0] > auto.band[1] && red.gold[0] - auto.band[1] < 8 && Math.abs(red.gold[1] - (manual.end - 1)) < 0.6, `${red.gold.join('→')}`);
  check('tempo B: só 6h39', manual.visible.join() === 't-big t-manual', manual.visible.join());
  check('tempo C: 45 min protagonista, 6h39 como referência', auto.visible.join() === 't-ghost,t-big t-manual,t-big t-auto' || auto.visible.sort().join() === ['t-ghost', 't-big t-manual', 't-big t-auto'].sort().join(), auto.visible.join());
  check('tempo D: 88,7% e 5h54', red.visible.includes('t-red') && red.visible.includes('t-saved'), red.visible.join());
  const fonts = await (async () => {
    const p = await open('etapa=tempo-reducao');
    await settled(p, 'tempo-reducao');
    const r = await p.evaluate(() => {
      const size = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.height; };
      return { red: size('.t-red-num'), saved: size('.t-saved strong'), auto: size('.t-auto'), text: document.querySelector('.t-red').innerText.replace(/\s+/g, ' ').trim() }; // número e rótulo são dois parágrafos
    });
    await p.close();
    return r;
  })();
  check('tempo D: 88,7% domina; 5h54 complementar', fonts.red > 3 * fonts.saved && fonts.red > fonts.auto && fonts.text === '88,7% Redução do tempo de conferência', JSON.stringify(fonts));
}

// 4. Identificadores antigos levam a etapas operacionais, nunca a valores; recarga retoma a etapa salva.
{
  for (const [old, now] of [['m3-1', 'tempo-manual'], ['m3-4', 'tempo-reducao'], ['m4', 'tempo-reducao'], ['m5-1', 'm6'], ['m5-2', 'm6']]) {
    const p = await open(`versao=cifras&etapa=${old}`);
    await settled(p, now);
    const html = await p.evaluate(publicText);
    check(`?etapa=${old} leva a ${now}, sem cifras`, (await status(p)).includes(now) && !FINANCEIRO.some((t) => /\d/.test(t) && html.includes(t)) && !html.includes('R$'));
    if (old === 'm5-2') {
      await p.reload();
      await p.waitForFunction(() => document.body.classList.contains('ready'));
      check('recarga retoma a etapa salva', (await status(p)).includes('m6'));
    }
    await p.close();
  }
}

// 5. Pressões rápidas, tecla mantida, retorno durante animação.
{
  const direct = {};
  for (const id of ['contexto-3', 'm2', 'm2-cruzar', 'm2-revisar', 'territorio', 'tempo-manual', 'tempo-auto', 'tempo-reducao']) {
    const p = await open(`etapa=${id}`);
    await settled(p, id);
    direct[id] = await fingerprint(p);
    await p.close();
  }
  const p = await open(`etapa=m2`);
  await settled(p, 'm2');

  await press(p, 'PageDown', 250);
  await press(p, 'PageDown');
  await settled(p, 'm2-cruzar');
  await p.waitForTimeout(600);
  check('duas pressões rápidas: só uma etapa', (await status(p)).includes('m2-cruzar'));
  check('duas pressões rápidas: estado completo', diff(direct['m2-cruzar'], await fingerprint(p)).length === 0);

  await p.goto(`${BASE}?etapa=tempo-manual&diag`);
  await settled(p, 'tempo-manual');
  await p.keyboard.down('PageDown');
  for (let i = 0; i < 12; i++) { await p.keyboard.down('PageDown'); await p.waitForTimeout(35); }
  await p.keyboard.up('PageDown');
  await p.waitForTimeout(2500);
  check('tecla mantida avança uma etapa', (await status(p)).includes('tempo-auto'), await status(p));

  await p.goto(`${BASE}?etapa=tempo-manual&diag`);
  await settled(p, 'tempo-manual');
  await press(p, 'PageDown', 300);
  await press(p, 'PageUp');
  await settled(p, 'tempo-manual');
  await p.waitForTimeout(1500);
  const d1 = diff(direct['tempo-manual'], await fingerprint(p));
  check('retorno durante animação restaura a etapa anterior', d1.length === 0, d1.slice(0, 2).join(' / '));

  // Next, Back e Next durante as passagens entre cenas e dentro do clímax.
  for (const [from, to] of [['contexto-3', 'm2'], ['m2', 'm2-cruzar'], ['m2-revisar', 'territorio'], ['territorio', 'tempo-manual'], ['tempo-manual', 'tempo-auto'], ['tempo-auto', 'tempo-reducao']]) {
    await p.goto(`${BASE}?etapa=${from}&diag`);
    await settled(p, from);
    await press(p, 'PageDown', 260);
    await press(p, 'PageUp', 260);
    await press(p, 'PageDown');
    // A segunda inversão percorre a passagem inteira de novo: espera assentar (até 15 s).
    await p.waitForFunction(() => !(document.querySelector('.diag-state')?.textContent ?? '').includes('animando'), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(400);
    const s = await status(p);
    const id = s.split(' · ')[1];
    const okId = id === from || id === to;
    const d = okId ? diff(direct[id], await fingerprint(p)) : ['etapa inesperada'];
    check(`Next/Back/Next em ${from}: termina em etapa completa`, okId && !s.includes('animando') && d.length === 0, `${s} ${d.slice(0, 1)}`);
  }

  // Retorno do clímax (redução → automação → manual) e da Conciliação para o contexto.
  for (const [from, to] of [['tempo-reducao', 'tempo-auto'], ['tempo-auto', 'tempo-manual'], ['tempo-manual', 'territorio'], ['m2', 'contexto-3']]) {
    await p.goto(`${BASE}?etapa=${from}&diag`);
    await settled(p, from);
    await press(p, 'PageUp');
    await settled(p, to);
    const d2 = diff(direct[to], await fingerprint(p));
    check(`retorno ${from} → ${to} = entrada direta`, d2.length === 0, d2.slice(0, 2).join(' / '));
  }

  // P e B preservam etapa e posição.
  await p.goto(`${BASE}?etapa=tempo-auto&diag`);
  await settled(p, 'tempo-auto');
  await press(p, 'PageDown', 450);
  await press(p, 'p', 50);
  const gold = () => p.evaluate(() => document.querySelector('.t-gold').getAttribute('d'));
  const t1 = await gold();
  await p.waitForTimeout(800);
  const t2 = await gold();
  check('P congela a transição em curso', t1 === t2 && (await status(p)).includes('pausado'), t1);
  await press(p, 'p');
  await settled(p, 'tempo-reducao');
  check('P retoma e conclui a mesma etapa', diff(direct['tempo-reducao'], await fingerprint(p)).length === 0);
  await press(p, 'b', 300);
  check('B ativa a tela preta sem mudar de etapa', (await status(p)).includes('tempo-reducao · tela preta'));
  await press(p, 'PageDown', 400);
  const s = await status(p);
  check('avançar na tela preta só remove a tela preta', s.includes('tempo-reducao') && !s.includes('tela preta'), s);
  check('sem erros de página (navegação rápida)', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
}

// 6. Filme: reprodução, pausa, retomada, fim em espera, saída sem áudio residual.
{
  const p = await open('reset');
  await settled(p, 'inicio');
  await press(p, 'PageDown');
  await p.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
  await p.waitForTimeout(1500);
  const t0 = await p.evaluate(() => document.querySelector('video').currentTime);
  check('primeiro avanço toca o filme com áudio', t0 > 0.5 && !(await p.evaluate(() => document.querySelector('video').muted)), `t=${t0.toFixed(2)}`);
  await press(p, 'PageDown', 400);
  check('avançar durante o filme não muda de etapa', (await status(p)).includes('m1-video · vídeo tocando'));
  await press(p, 'PageUp', 400);
  const paused = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('video').currentTime]);
  check('Back pausa o filme na posição', paused[0] && paused[1] >= t0);
  await press(p, 'b', 300);
  await press(p, 'b', 300);
  check('B e retorno mantêm o filme pausado', await p.evaluate(() => document.querySelector('video').paused));
  await press(p, 'p', 800);
  const resumed = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('video').currentTime]);
  check('P retoma da mesma posição', !resumed[0] && resumed[1] >= paused[1], `t=${resumed[1].toFixed(2)}`);
  await press(p, 'b', 300);
  check('B pausa o filme', await p.evaluate(() => document.querySelector('video').paused));
  await press(p, 'b', 600);
  check('desligar B retoma o filme', !(await p.evaluate(() => document.querySelector('video').paused)));
  // Fim natural: posiciona perto do fim e espera o evento ended.
  await p.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 0.6; });
  await p.waitForFunction(() => document.querySelector('.diag-state')?.textContent.includes('vídeo terminado'), null, { timeout: 6000 });
  await p.waitForTimeout(1200);
  check('fim do filme fica em espera no último quadro', (await status(p)).includes('m1-video · vídeo terminado'));
  await press(p, 'PageDown');
  await settled(p, 'frase');
  const after = await p.evaluate(() => [document.querySelector('video').paused, getComputedStyle(document.querySelector('.film-layer')).display]);
  check('fora do filme: mídia pausada e camada removida', after[0] && after[1] === 'none', after.join());
  await p.close();
}

// 7. Janela do apresentador: um comando, um avanço. Troca de foco.
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const pub = await ctx.newPage();
  await pub.goto(`${BASE}?etapa=territorio&diag`);
  await pub.waitForFunction(() => document.body.classList.contains('ready'));
  await settled(pub, 'territorio');
  const pres = await ctx.newPage();
  await pres.goto(`${BASE}presenter.html`);
  await pres.waitForSelector('.position');
  check('apresentador mostra a posição, sem seletor de versão', (await pres.textContent('.position')).includes('Etapa 10 de 14') && !(await pres.content()).includes('ersão'));
  const notes = await pres.textContent('.now .notes');
  const NOMES = ['Juparanã Morro Alto', 'Juparanã,', 'Boa Sorte', 'Cultivar Progresso - Juparanã', 'Cultivar Juparanã', 'Cultivar Luiza - Juparanã', 'Unidade Cultivar Alvorada',
    'Juparanã Comercial Agrícola - Açailândia', 'Juparanã Comercial Agrícola - Dom Eliseu', 'Juparanã - Rondon', 'Juparanã - São Félix do Xingu',
    'Juparanã Comercial Agrícola - Tailândia', 'Juparanã - Redenção', 'Juparanã - Santa Luzia'];
  const missing = NOMES.filter((n) => !notes.includes(n));
  check('notas do território: 14 unidades nomeadas e ressalva dos testes', missing.length === 0 && notes.includes('três testes') && notes.includes('não afirme'), missing.join(','));
  await pres.bringToFront();
  await pres.keyboard.press('PageDown');
  await settled(pub, 'tempo-manual');
  await pub.waitForTimeout(800);
  check('comando do apresentador processado uma vez', (await status(pub)).includes('tempo-manual'));
  await pub.bringToFront();
  await pub.keyboard.press('PageDown');
  await settled(pub, 'tempo-auto');
  check('foco de volta à janela pública continua o fluxo', (await status(pub)).includes('tempo-auto'));
  await ctx.close();
}

// 8. Capa e filme (rodada 05). Navegador com a política de autoplay padrão: o áudio depende do gesto.
{
  const gesture = await chromium.launch({ channel: 'chrome' });
  const page = async (query, viewport = { width: 1920, height: 1080 }) => {
    const p = await gesture.newPage({ viewport });
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(String(e)));
    await p.goto(`${BASE}?${query}&diag`);
    await p.waitForFunction(() => document.body.classList.contains('ready'));
    return p;
  };
  const chapterText = (p) => p.evaluate(() => document.querySelector('.film-chapter').textContent.replace(/\s+/g, ' ').trim());
  const waitChapter = (p, n) => p.waitForFunction((want) => {
    const el = document.querySelector('.film-chapter');
    return el.dataset.capitulo === String(want) && !el.classList.contains('swap');
  }, n, { timeout: 4000 }).then(() => true, () => false);

  // Capa: três camadas, SVG oficial, título em HTML no campo claro.
  const geometry = async (viewport) => {
    const p = await page('reset', viewport);
    await settled(p, 'inicio');
    const g = await p.evaluate(() => {
      const stage = document.getElementById('stage').getBoundingClientRect();
      const box = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return [(r.x - stage.x) / stage.width, (r.y - stage.y) / stage.height, r.width / stage.width, r.height / stage.height]; };
      const bg = getComputedStyle(document.querySelector('.cover-bg')).backgroundImage;
      const logo = document.querySelector('.cover-logo');
      return { title: box('.cover-title'), logo: box('.cover-logo'), bg, logoSrc: logo.getAttribute('src'), logoOk: logo.naturalWidth > 0, text: document.querySelector('.cover-title').textContent.replace(/\s+/g, ' ').trim() };
    });
    await p.close();
    return g;
  };
  const g1 = await geometry({ width: 1920, height: 1080 });
  check('capa: imagem aprovada, SVG oficial e título em HTML', g1.bg.includes('capa-3840.webp') && g1.logoSrc === 'brand/logo-jup.svg' && g1.logoOk && g1.text === 'Tecnologia que transforma processos', JSON.stringify([g1.bg.slice(-30), g1.logoSrc, g1.text]));
  const right = g1.title[0] + g1.title[2];
  const bottom = g1.title[1] + g1.title[3];
  check('capa: título no campo claro (à esquerda de 50% e acima de 60%)', right < 0.5 && bottom < 0.6, `direita ${(right * 1920).toFixed(0)} px · base ${(bottom * 1080).toFixed(0)} px`);
  for (const vp of [{ width: 1366, height: 768 }, { width: 1280, height: 900 }, { width: 3840, height: 2160 }]) {
    const g = await geometry(vp);
    const same = [...g.title, ...g.logo].every((v, i) => Math.abs(v - [...g1.title, ...g1.logo][i]) < 0.003);
    check(`capa: mesmas proporções em ${vp.width}×${vp.height}`, same, JSON.stringify(g.title.map((v) => v.toFixed(3))));
  }

  // Entrada: um comando; sem som enquanto o filme está escondido; áudio audível depois.
  {
    const p = await page('reset');
    await settled(p, 'inicio');
    await p.keyboard.press('PageDown');
    await p.waitForTimeout(250);
    const during = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('.film-layer').dataset.mode]);
    check('entrada: filme parado enquanto a máscara corre', during[0] === true && during[1] === 'waiting', during.join());
    await settled(p, 'm1-video');
    await p.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 5000 });
    const audio = await p.evaluate(async () => {
      const v = document.querySelector('video');
      const ctx = new AudioContext();
      const src = ctx.createMediaStreamSource(v.captureStream());
      const an = ctx.createAnalyser();
      src.connect(an);
      const buf = new Float32Array(an.fftSize);
      let peak = 0;
      for (let i = 0; i < 25; i++) {
        await new Promise((r) => setTimeout(r, 60));
        an.getFloatTimeDomainData(buf);
        peak = Math.max(peak, Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length));
      }
      return { peak, muted: v.muted, volume: v.volume, state: ctx.state };
    });
    check('entrada: um comando reproduz o filme com áudio audível', audio.peak > 0.005 && !audio.muted && audio.volume > 0, JSON.stringify(audio));
    check('entrada: marcador 01/03 e fonte visíveis', (await chapterText(p)) === '01/03 Desenhar o processo' && await p.evaluate(() => getComputedStyle(document.querySelector('.film-meta')).opacity === '1'));

    // Capítulos pelo tempo efetivo da mídia, antes e depois de cada corte.
    for (const [t, n, label] of [[30.85, 1, '01/03 Desenhar o processo'], [31.1, 2, '02/03 Testar e identificar'], [59.9, 2, '02/03 Testar e identificar'], [60.15, 3, '03/03 Ajustar o fluxo e testar de novo'], [12, 1, '01/03 Desenhar o processo']]) {
      await p.evaluate((time) => { document.querySelector('video').currentTime = time; }, t);
      const ok = await waitChapter(p, n);
      check(`capítulo em ${t.toFixed(2)} s: ${label}`, ok && (await chapterText(p)) === label, await chapterText(p));
    }
    // Pausa perto do corte e retomada atravessando-o.
    await p.evaluate(() => { document.querySelector('video').currentTime = 30.4; });
    await waitChapter(p, 1);
    await press(p, 'PageUp', 300);
    const paused = await p.evaluate(() => document.querySelector('video').paused);
    await p.waitForTimeout(900);
    check('pausa antes do corte mantém 01/03', paused && (await chapterText(p)) === '01/03 Desenhar o processo');
    await press(p, 'p');
    check('retomada atravessa o corte e troca para 02/03', await waitChapter(p, 2) && (await chapterText(p)) === '02/03 Testar e identificar');

    // Fim: quadro final e 03/03 em espera; sem avanço automático.
    await p.evaluate(() => { const v = document.querySelector('video'); v.currentTime = v.duration - 0.5; });
    await p.waitForFunction(() => document.querySelector('.film-layer').dataset.mode === 'ended', null, { timeout: 5000 });
    await p.waitForTimeout(1500);
    check('fim: 03/03 no quadro final, aguardando o apresentador', (await status(p)).includes('m1-video · vídeo terminado') && (await chapterText(p)) === '03/03 Ajustar o fluxo e testar de novo');

    // Saída: marcador e fonte saem antes; mídia pausada e oculta; Conciliação igual à entrada direta.
    await p.keyboard.press('PageDown');
    await p.waitForTimeout(330);
    const early = await p.evaluate(() => [+getComputedStyle(document.querySelector('.film-meta')).opacity, document.querySelector('video').paused]);
    check('saída: marcador e fonte já fora aos 330 ms; vídeo pausado', early[0] < 0.05 && early[1], early.join());
    await settled(p, 'frase');
    const after = await p.evaluate(() => {
      const film = document.querySelector('.film-layer');
      return [getComputedStyle(film).display, document.querySelector('video').paused, [...document.querySelectorAll('#stage *')].filter((e) => e.textContent.includes('Fome de Poder') && e.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })).length];
    });
    check('saída: filme oculto, sem áudio e sem crédito residual', after[0] === 'none' && after[1] && after[2] === 0, after.join());
    const direct = await page('etapa=frase');
    await settled(direct, 'frase');
    const dm2 = diff(await fingerprint(direct), await fingerprint(p));
    check('saída: frase igual à entrada direta', dm2.length === 0, dm2.slice(0, 2).join(' / '));
    await direct.close();
    // Retorno ao filme: quadro final e 03/03; depois capa íntegra.
    await press(p, 'PageUp');
    await settled(p, 'm1-video');
    check('retorno ao filme: quadro final e 03/03', await p.evaluate(() => document.querySelector('.film-layer').dataset.mode === 'ended') && (await chapterText(p)) === '03/03 Ajustar o fluxo e testar de novo');
    await press(p, 'PageUp');
    await settled(p, 'inicio');
    const cover = await page('etapa=inicio');
    await settled(cover, 'inicio');
    const dc = diff(await fingerprint(cover), await fingerprint(p));
    check('retorno à capa igual à entrada direta', dc.length === 0, dc.slice(0, 2).join(' / '));
    check('capa/filme sem erros de página', p.errors.length === 0, p.errors.join(' | '));
    await cover.close();
    await p.close();
  }

  // Interrupções: Back durante a entrada cancela sem som; Next durante a entrada conclui e toca.
  {
    const p = await page('reset');
    await settled(p, 'inicio');
    await press(p, 'PageDown', 300);
    await press(p, 'PageUp');
    await settled(p, 'inicio');
    await p.waitForTimeout(500);
    const r = await p.evaluate(() => [document.querySelector('video').paused, getComputedStyle(document.querySelector('.film-layer')).display, getComputedStyle(document.querySelector('.cover')).clipPath]);
    check('Back durante a entrada: capa íntegra, filme oculto e mudo', r[0] && r[1] === 'none' && r[2] === 'none', r.join());
    await press(p, 'PageDown', 250);
    await press(p, 'PageDown');
    await settled(p, 'm1-video');
    await p.waitForTimeout(400);
    check('Next durante a entrada: conclui e toca uma vez', !(await p.evaluate(() => document.querySelector('video').paused)) && (await status(p)).includes('vídeo tocando'));
    await press(p, 'b', 300);
    check('B durante o filme pausa o áudio', await p.evaluate(() => document.querySelector('video').paused));
    await press(p, 'b', 600);
    await p.close();
  }
  await gesture.close();
}

// 9. Rodada 07 · retorno animado e reversível. O Back percorre a coreografia da ida ao contrário:
//    há quadros intermediários (sem véu nem restauração instantânea), e a inversão no meio volta
//    pelo mesmo caminho até a etapa de origem.
{
  const direct = {};
  for (const id of STEPS.slice(1)) {
    const p = await open(`etapa=${id}`);
    await settled(p, id);
    direct[id] = await fingerprint(p);
    await p.close();
  }
  const p = await open('etapa=m6');
  await settled(p, 'm6');
  check('retorno: sem véu no palco', await p.evaluate(() => !document.querySelector('.veil')));
  // Cada retorno anima: no meio, o palco não é a origem nem o destino, e chega igual à entrada direta.
  for (let i = STEPS.length - 1; i > 1; i--) {
    const from = STEPS[i];
    const to = STEPS[i - 1];
    await p.goto(`${BASE}?etapa=${from}&diag`);
    await settled(p, from);
    await p.keyboard.press('PageUp');
    await p.waitForTimeout(380);
    const mid = await fingerprint(p);
    const busy = (await status(p)).includes('animando');
    const dFrom = diff(direct[from], mid).length;
    const dTo = diff(direct[to], mid).filter((l) => !l.includes('film')).length;
    await settled(p, to);
    const end = diff(direct[to], await fingerprint(p)).filter((l) => !(to === 'm1-video'));
    check(`retorno animado ${from} → ${to}: quadros intermediários`, busy && dFrom > 0 && dTo > 0, `animando=${busy} Δorigem=${dFrom} Δdestino=${dTo}`);
    check(`retorno animado ${from} → ${to}: estado final = entrada direta`, end.length === 0, end.slice(0, 2).join(' / '));
  }

  // Inversões no meio: Back no meio da ida e Next no meio da volta terminam na etapa de origem, inteira.
  for (const [a, b] of [['frase', 'contexto-1'], ['contexto-3', 'm2'], ['m2-revisar', 'territorio'], ['territorio', 'tempo-manual'], ['tempo-manual', 'tempo-auto'], ['tempo-auto', 'tempo-reducao'], ['tempo-reducao', 'm6']]) {
    await p.goto(`${BASE}?etapa=${a}&diag`);
    await settled(p, a);
    await press(p, 'PageDown', 500);
    await press(p, 'PageUp', 120);
    const turning = (await status(p)).includes('animando');
    await settled(p, a);
    const d1 = diff(direct[a], await fingerprint(p));
    check(`inversão: Back no meio da ida ${a} → ${b} volta animado a ${a}`, turning && d1.length === 0, d1.slice(0, 2).join(' / '));
    await p.goto(`${BASE}?etapa=${b}&diag`);
    await settled(p, b);
    await press(p, 'PageUp', 450);
    await press(p, 'PageDown', 120);
    const back = (await status(p)).includes('animando');
    await settled(p, b);
    const d2 = diff(direct[b], await fingerprint(p));
    check(`inversão: Next no meio da volta ${b} → ${a} volta animado a ${b}`, back && d2.length === 0, d2.slice(0, 2).join(' / '));
  }

  // Comando repetido no mesmo sentido: acelera e conclui, sem salto e sem pular etapa.
  await p.goto(`${BASE}?etapa=tempo-auto&diag`);
  await settled(p, 'tempo-auto');
  await press(p, 'PageUp', 300);
  await press(p, 'PageUp', 120);
  const hurrying = (await status(p)).includes('animando');
  await settled(p, 'tempo-manual');
  await p.waitForTimeout(600);
  const dh = diff(direct['tempo-manual'], await fingerprint(p));
  check('Back repetido: conclui animado em tempo-manual, sem pular etapa', hurrying && (await status(p)).includes('tempo-manual') && dh.length === 0, dh.slice(0, 2).join(' / '));

  // Next, Back e Next consecutivos, várias vezes, sem acúmulo nem estado residual.
  await p.goto(`${BASE}?etapa=tempo-manual&diag`);
  await settled(p, 'tempo-manual');
  for (let k = 0; k < 3; k++) {
    await press(p, 'PageDown', 350);
    await press(p, 'PageUp');
    await settled(p, 'tempo-manual');
  }
  await press(p, 'PageDown');
  await settled(p, 'tempo-auto');
  const dn = diff(direct['tempo-auto'], await fingerprint(p));
  check('Next/Back repetidos: termina em tempo-auto, inteiro', dn.length === 0, dn.slice(0, 2).join(' / '));
  const counts = await p.evaluate(() => [document.querySelectorAll('.t-big, .t-red, .t-saved').length, document.querySelectorAll('#stage > .scene-layer').length]);
  check('Next/Back repetidos: sem elementos duplicados', counts.join() === '4,8', counts.join());

  // P e B no meio de um retorno: congelam; ao retomar, o retorno conclui.
  await p.goto(`${BASE}?etapa=tempo-reducao&diag`);
  await settled(p, 'tempo-reducao');
  await press(p, 'PageUp', 400);
  await press(p, 'p', 50);
  const g = () => p.evaluate(() => document.querySelector('.t-gold').getAttribute('d'));
  const g1 = await g();
  await p.waitForTimeout(700);
  check('P congela o retorno em curso', g1 === (await g()) && (await status(p)).includes('pausado'));
  await press(p, 'p');
  await settled(p, 'tempo-auto');
  check('P retoma e conclui o retorno', diff(direct['tempo-auto'], await fingerprint(p)).length === 0);
  await press(p, 'PageUp', 400);
  await press(p, 'b', 50);
  const g2 = await p.evaluate(() => document.querySelector('.t-band').getAttribute('d'));
  await p.waitForTimeout(700);
  check('B congela o retorno sob a tela preta', g2 === (await p.evaluate(() => document.querySelector('.t-band').getAttribute('d'))) && (await status(p)).includes('tela preta'));
  await press(p, 'PageUp');
  await settled(p, 'tempo-manual');
  check('sair da tela preta conclui o mesmo retorno', diff(direct['tempo-manual'], await fingerprint(p)).length === 0 && !(await status(p)).includes('tela preta'));

  // Encerramento: a panorâmica não salta de escala no início do retorno.
  await p.goto(`${BASE}?etapa=m6&diag`);
  await settled(p, 'm6');
  await p.waitForTimeout(1500);
  const scale = () => p.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('.close-photo-img')).transform).a);
  const s0 = await scale();
  await press(p, 'PageUp', 120);
  const s1 = await scale();
  check('retorno do encerramento: panorâmica continua o mesmo movimento', Math.abs(s1 - s0) < 0.01, `${s0.toFixed(3)} → ${s1.toFixed(3)}`);
  await settled(p, 'tempo-reducao');
  check('sem erros de página (retorno animado)', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
}

// 10. Filme no retorno: nunca toca ao contrário nem sozinho; a capa volta pela mesma máscara.
{
  const p = await open('reset');
  await settled(p, 'inicio');
  await press(p, 'PageDown');
  await p.waitForFunction(() => !document.querySelector('video').paused, null, { timeout: 8000 });
  await p.waitForTimeout(1500);
  await press(p, 'PageUp', 400);
  const t1 = await p.evaluate(() => document.querySelector('video').currentTime);
  await press(p, 'PageUp', 350);
  const mid = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('.film-layer').dataset.mode, getComputedStyle(document.querySelector('.cover')).clipPath]);
  check('filme → capa: mídia parada e quadro visível sob a máscara que volta', mid[0] && mid[1] === 'playing' && mid[2] !== 'none', mid.join(' | ').slice(0, 80));
  await press(p, 'PageDown');
  await settled(p, 'm1-video');
  await p.waitForTimeout(700);
  const back = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('video').currentTime]);
  check('Next no meio da volta ao filme: filme pausado na mesma posição, sem tocar sozinho', back[0] && Math.abs(back[1] - t1) < 0.05 && (await status(p)).includes('vídeo pausado'), `t=${back[1].toFixed(2)}`);
  await press(p, 'PageUp');
  await settled(p, 'inicio');
  const home = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('video').currentTime, getComputedStyle(document.querySelector('.film-layer')).display]);
  check('retorno à capa: filme oculto, mudo e de volta ao início', home[0] && home[1] === 0 && home[2] === 'none', home.join());
  await press(p, 'PageDown', 300);
  const waiting = await p.evaluate(() => [document.querySelector('video').paused, document.querySelector('video').currentTime]);
  check('nova entrada: quadro em espera é o primeiro', waiting[0] && waiting[1] === 0, waiting.join());
  await press(p, 'PageUp');
  await settled(p, 'inicio');
  await p.waitForTimeout(500);
  check('Back no meio da entrada: volta animado à capa, filme oculto', await p.evaluate(() => document.querySelector('video').paused && getComputedStyle(document.querySelector('.film-layer')).display === 'none'));
  // Volta ao filme a partir da frase: último quadro em espera, sem reprodução.
  await p.goto(`${BASE}?etapa=frase&diag`);
  await settled(p, 'frase');
  await press(p, 'PageUp', 400);
  const ctxMid = await p.evaluate(() => [document.querySelector('.film-layer').dataset.mode, document.querySelector('video').paused]);
  await settled(p, 'm1-video');
  check('frase → filme: quadro reabre sobre o último quadro, sem tocar', ctxMid.join() === 'ended,true' && await p.evaluate(() => document.querySelector('video').paused), ctxMid.join());
  check('sem erros de página (filme no retorno)', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
}

// 11. Apresentador: Back na janela do apresentador anima o retorno na janela pública.
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const pub = await ctx.newPage();
  await pub.goto(`${BASE}?etapa=tempo-auto&diag`);
  await settled(pub, 'tempo-auto');
  const pres = await ctx.newPage();
  await pres.goto(`${BASE}presenter.html`);
  await pres.waitForSelector('.position');
  await pres.bringToFront();
  await pres.keyboard.press('PageUp');
  await pub.waitForTimeout(250);
  const busy = (await status(pub)).includes('animando');
  await settled(pub, 'tempo-manual');
  check('Back do apresentador: retorno animado na janela pública', busy && (await status(pub)).includes('tempo-manual'));
  await ctx.close();
}

// 12. Rodada 08 · frase entre o filme e as dificuldades.
{
  const p = await open('etapa=frase');
  await settled(p, 'frase');
  const q = await p.evaluate(() => {
    const vis = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    return {
      text: document.querySelector('.q-text').textContent.replace(/\s+/g, ' ').trim(),
      credit: document.querySelector('.q-credit').textContent.trim(),
      creditVisible: vis(document.querySelector('.q-credit')),
      film: getComputedStyle(document.querySelector('.film-layer')).display,
      paused: document.querySelector('video').paused,
      fonte: [...document.querySelectorAll('#stage *')].filter((e) => e.textContent.includes('Fome de Poder') && vis(e)).length,
      ctx: [...document.querySelectorAll('.ctx-head, .ctx-item')].filter(vis).length,
    };
  });
  check('frase: texto e atribuição', q.text === 'No meio da dificuldade encontra-se a oportunidade' && q.credit === 'Albert Einstein' && q.creditVisible, `${q.text} · ${q.credit}`);
  check('frase: filme oculto e mudo, sem a fonte do filme', q.film === 'none' && q.paused && q.fonte === 0, JSON.stringify(q));
  check('frase: nada das dificuldades antecipado', q.ctx === 0, String(q.ctx));
  // Passagem: as palavras e os grupos coincidem durante o trajeto (mesma caixa, mesma escala).
  await press(p, 'PageDown', 650);
  const m = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const k = document.getElementById('stage').getBoundingClientRect().width / 1920;
    const pair = (a, b) => { const A = r(a); const B = r(b); return [Math.abs(A.left - B.left) / k, Math.abs((A.top + A.bottom) / 2 - (B.top + B.bottom) / 2) / k]; };
    return { dif: pair('.q-dif', '.ctx-head-d'), opo: pair('.q-opo', '.ctx-head-o') };
  });
  const near = (v) => v[0] < 6 && v[1] < 6;
  check('passagem: "dificuldade" e o grupo das dificuldades seguem juntos', near(m.dif), m.dif.map((v) => v.toFixed(1)).join(','));
  check('passagem: "oportunidade" e o grupo das oportunidades seguem juntos', near(m.opo), m.opo.map((v) => v.toFixed(1)).join(','));
  await settled(p, 'contexto-1');
  const end = await p.evaluate(() => {
    const vis = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    return {
      heads: [...document.querySelectorAll('.ctx-head')].filter(vis).map((e) => e.textContent.trim()),
      quote: getComputedStyle(document.querySelector('.quote')).visibility,
      items: [...document.querySelectorAll('.ctx-o')].filter(vis).length,
    };
  });
  check('contexto-1: os dois grupos vindos da frase, itens das oportunidades ainda fora', end.heads.join() === 'Dificuldades,Oportunidades' && end.quote === 'hidden' && end.items === 0, JSON.stringify(end));
  // Retorno: os grupos voltam a ser as palavras da frase.
  await press(p, 'PageUp');
  // A frase reaparece no meio do retorno, ainda em movimento (não no fim, de uma vez).
  const back = await p.waitForFunction(() => getComputedStyle(document.querySelector('.quote')).visibility === 'visible'
    && (document.querySelector('.diag-state')?.textContent ?? '').includes('animando'), null, { timeout: 3000 }).then(() => 'visible', () => 'oculta');
  await settled(p, 'frase');
  const direct = await open('etapa=frase');
  await settled(direct, 'frase');
  const d = diff(await fingerprint(direct), await fingerprint(p));
  check('retorno contexto-1 → frase: animado e igual à entrada direta', back === 'visible' && d.length === 0, d.slice(0, 2).join(' / '));
  await direct.close();
  check('sem erros de página (frase)', p.errors.length === 0, p.errors.join(' | '));
  await p.close();
}

// 13. Rodada 09 · retrato de Einstein em linhas na frase.
{
  /** Estado do retrato: quantos traços inteiros, recolhidos e no meio do desenho. */
  const art = (page) => page.evaluate(() => {
    const paths = [...document.querySelectorAll('.q-art path')];
    const off = paths.map((e) => parseFloat(getComputedStyle(e).strokeDashoffset));
    return {
      n: paths.length,
      full: off.filter((v) => v < 0.5).length,
      gone: off.filter((v) => v > 99.5).length,
      layer: getComputedStyle(document.querySelector('.quote')).visibility,
      animating: (document.querySelector('.diag-state')?.textContent ?? '').includes('animando'),
    };
  });
  const shown = (a) => a.layer === 'visible' && a.n > 0 && a.full === a.n;
  const hidden = (a) => a.layer === 'hidden' || a.gone === a.n;
  const midway = (a) => a.layer === 'visible' && a.animating && a.full < a.n && a.gone < a.n;

  const p = await open('etapa=frase');
  await settled(p, 'frase');
  const a = await art(p);
  check('retrato: visível e inteiro na frase', shown(a), JSON.stringify(a));
  const box = await p.evaluate(() => {
    const k = document.getElementById('stage').getBoundingClientRect().width / 1920;
    const s = document.getElementById('stage').getBoundingClientRect();
    const r = (el) => { const b = el.getBoundingClientRect(); return [(b.left - s.left) / k, (b.top - s.top) / k, (b.right - s.left) / k, (b.bottom - s.top) / k]; };
    return { art: r(document.querySelector('.q-art')), text: r(document.querySelector('.q-text')), credit: r(document.querySelector('.q-credit')), rule: Number(document.querySelector('.q-rule').getAttribute('y1')) };
  });
  const [x0, y0, x1, y1] = box.art;
  const apart = (b) => x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3];
  check('retrato: na área à direita, acima da régua, sem tocar texto nem crédito',
    x0 >= 1100 && x1 <= 1800 && y0 >= 180 && y1 <= 860 && y1 < box.rule && apart(box.text) && apart(box.credit), box.art.map((v) => v.toFixed(0)).join(','));
  // Saída: o retrato recolhe durante a passagem e não sobra na etapa seguinte.
  await press(p, 'PageDown');
  const out = await p.waitForFunction(() => {
    const off = [...document.querySelectorAll('.q-art path')].map((e) => parseFloat(getComputedStyle(e).strokeDashoffset));
    return (document.querySelector('.diag-state')?.textContent ?? '').includes('animando') && off.some((v) => v > 99.5) && off.some((v) => v < 0.5);
  }, null, { timeout: 4000, polling: 'raf' }).then(() => true, () => false);
  check('retrato: recolhe com a régua na passagem para as dificuldades (quadros intermediários)', out);
  await settled(p, 'contexto-1');
  check('retrato: oculto em contexto-1', hidden(await art(p)));
  // Retorno: redesenha-se com a régua (quadros intermediários) e termina igual à entrada direta.
  await press(p, 'PageUp');
  const mid = await p.waitForFunction(() => {
    const paths = [...document.querySelectorAll('.q-art path')];
    const off = paths.map((e) => parseFloat(getComputedStyle(e).strokeDashoffset));
    const busy = (document.querySelector('.diag-state')?.textContent ?? '').includes('animando');
    return busy && getComputedStyle(document.querySelector('.quote')).visibility === 'visible'
      && off.some((v) => v < 0.5) && off.some((v) => v > 0.5);
  }, null, { timeout: 4000, polling: 'raf' }).then(() => true, () => false);
  check('retrato: Back contexto-1 → frase redesenha em quadros intermediários', mid);
  await settled(p, 'frase');
  check('retrato: inteiro de novo após o retorno', shown(await art(p)));
  // Back frase → filme: o retrato se desfaz enquanto a frase desce.
  await press(p, 'PageUp');
  const undo = await p.waitForFunction(() => {
    const off = [...document.querySelectorAll('.q-art path')].map((e) => parseFloat(getComputedStyle(e).strokeDashoffset));
    return off.some((v) => v > 0.5) && off.some((v) => v < 99.5);
  }, null, { timeout: 4000, polling: 'raf' }).then(() => true, () => false);
  check('retrato: Back frase → filme desfaz em quadros intermediários', undo);
  await settled(p, 'm1-video');
  check('retrato: oculto no filme após o retorno', hidden(await art(p)));
  check('sem erros de página (retrato)', p.errors.length === 0, p.errors.join(' | '));
  await p.close();

  // Entrada direta: o retrato só existe na frase.
  const q = await open('etapa=inicio');
  const leaks = [];
  for (const id of STEPS) {
    await q.goto(`${BASE}?etapa=${id}&diag`);
    await q.waitForFunction(() => document.body.classList.contains('ready'));
    await settled(q, id);
    const s = await art(q);
    if (id === 'frase' ? !shown(s) : !hidden(s)) leaks.push(`${id}:${s.layer}/${s.full}/${s.gone}`);
  }
  check('retrato: entrada direta mostra o retrato só na frase', leaks.length === 0, leaks.join(' '));
  check('sem erros de página (entrada direta)', q.errors.length === 0, q.errors.join(' | '));
  await q.close();
}

await browser.close();
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, 'regressao.json'), JSON.stringify({ when: new Date().toISOString(), failures, results }, null, 2));
console.log(`\n${results.length - failures}/${results.length} verificações aprovadas`);
process.exit(failures ? 1 : 0);
