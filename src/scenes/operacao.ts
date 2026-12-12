import { gsap } from 'gsap';
import type { Director } from '../core/director';
import { DIVISAS, ESTADOS, MUNICIPIOS_UNIDADES } from '../data/territorio';
import { MIN_AUTO, MIN_DIFERENCA, MIN_MANUAL, REDUCAO, TESTES, fmtHoras, fmtPct } from '../data/tempo';
import { MUNICIPIOS, TOTAL_UNIDADES, UNIDADES, porMunicipio } from '../data/unidades';
import type { CaseRefs } from './conciliacao';
import { graphic, scene, svg } from './dom';

/**
 * Da operação ao tempo, num único desenho contínuo.
 *
 * - `territorio` (estado A): Pará e Maranhão desenhados a partir das malhas do IBGE; 14 unidades
 *   em 8 municípios; Paragominas se desdobra em 7. As conexões partem das unidades e se juntam
 *   num ponto comum, na origem da régua de tempo.
 * - `tempo-manual` (B): o mapa recua, as conexões entram no ponto comum e dele sai o feixe de
 *   6h39, com origem fixa e referência de comprimento.
 * - `tempo-auto` (C): o mesmo feixe se reorganiza e encolhe para 45 min, sem reescala.
 *   A extensão original fica como traço de referência.
 * - `tempo-reducao` (D): o trecho liberado, 354 min, vira dourado. 88,7% domina.
 *
 * Escala única: 1 min = SPAN / 399 px. 45 min ocupam 11,3% do comprimento de 6h39.
 * As linhas do feixe são textura (como na conciliação): não representam unidades. Os cortes
 * marcam o fim de cada um dos três testes, como na rodada 04.
 */
export interface OperacaoRefs {
  layer: HTMLElement;
  /** Feixe com automação (verde) e trecho liberado (dourado): continuam no encerramento. */
  green: SVGPathElement[];
  gold: SVGPathElement[];
  /** Tudo o que sai antes do encerramento. */
  outgoing: Element[];
}

export const X0 = 160;
export const SPAN = 1600;
export const END = X0 + SPAN;
export const PX = SPAN / MIN_MANUAL;
export const CUT = X0 + MIN_AUTO * PX;
const LINES = 7;
const LP = 16;
const BAND_TOP = 640;
export const lineY = (j: number) => BAND_TOP + 7 + j * LP;
const GAP = 4;
const DIM1_Y = 792;
const DIM2_Y = 880;
const TICK = 9;
/** Conexões: ficam retas a partir daqui até o ponto comum. */
const XB = 560;
const SLOT0 = 650;
const SLOT_P = 7;

const C = {
  ink: '#2E3A33',
  green: '#355F31',
  line: '#4F8448',
  gold: '#D49D1F',
  goldEdge: '#9A6C0B',
  guide: '#D3CDBF',
  ghost: '#CBC4B2',
  mute: '#5D665F',
  pa: '#ECE8DC',
  ma: '#E6E2D3',
  divisa: '#D6CFBC',
  highlight: '#D5E2CC',
  highlightEdge: '#6E9A62',
};

/** Roteamento e rótulo de cada município (coordenadas do palco). Rótulos ficam fora do caminho das conexões. */
const ROTA: Record<string, { a: number; b: number; label: [number, number, 'start' | 'middle' | 'end'] }> = {
  'Tailândia': { a: 200, b: 0, label: [0, -15, 'middle'] },
  'Paragominas': { a: 220, b: 0, label: [70, -22, 'start'] },
  'Dom Eliseu': { a: 200, b: 0, label: [13, 6, 'start'] },
  'Rondon do Pará': { a: 180, b: 0, label: [30, 27, 'end'] },
  'Açailândia': { a: 20, b: 110, label: [13, 6, 'start'] },
  'Santa Luzia': { a: -140, b: 120, label: [13, 6, 'start'] },
  'São Félix do Xingu': { a: 180, b: 0, label: [13, 6, 'start'] },
  'Redenção': { a: 180, b: 0, label: [13, 6, 'start'] },
};
/** Ordem de chegada ao ponto comum, de cima para baixo (sem cruzamentos). */
const ORDEM = ['Tailândia', 'Paragominas', 'Dom Eliseu', 'Rondon do Pará', 'Açailândia', 'Santa Luzia', 'São Félix do Xingu', 'Redenção'];

/** Feixe segmentado pelos três testes. `mins` são as durações; `scale` 0 colapsa tudo na origem. */
function bandD(y: number, mins: readonly number[], from = X0) {
  const bounds = mins.reduce<number[]>((acc, m) => [...acc, acc[acc.length - 1] + m], [0]);
  let d = '';
  for (let k = 0; k < mins.length; k++) {
    const x1 = from + bounds[k] * PX + (k ? GAP : 0);
    const x2 = from + bounds[k + 1] * PX - (k < mins.length - 1 ? GAP : 0);
    d += `M${x1.toFixed(1)} ${y}H${Math.max(x1, x2).toFixed(1)}`;
  }
  return d;
}

export function buildOperacao(d: Director, stage: HTMLElement, caseRefs: CaseRefs): OperacaoRefs {
  const layer = scene(stage, 'operation', `
    <div class="terr-type">
      <p class="terr-num">${TOTAL_UNIDADES}</p>
      <p class="terr-unit">unidades</p>
      <p class="terr-sub">em ${MUNICIPIOS.length} municípios<br>do Pará e do Maranhão</p>
    </div>
    <p class="t-eyebrow">Tempo de conferência</p>
    <p class="t-big t-manual">${fmtHoras(MIN_MANUAL)}</p>
    <p class="t-cap t-manual-cap">Conferência manual</p>
    <p class="t-big t-auto">${MIN_AUTO}<span class="unit">min</span></p>
    <p class="t-cap t-auto-cap">Com automação</p>
    <div class="t-red"><p class="t-red-num">${fmtPct(REDUCAO)}<span class="pct">%</span></p><p class="t-red-label">Redução do tempo de conferência</p></div>
    <p class="t-saved"><strong>${fmtHoras(MIN_DIFERENCA)}</strong> a menos</p>`);
  const board = graphic(layer, 'operation-board');
  layer.prepend(board);
  const q = <T extends HTMLElement>(sel: string) => layer.querySelector<T>(sel)!;
  const typeLines = [...layer.querySelectorAll<HTMLElement>('.terr-type > p')];
  const eyebrow = q('.t-eyebrow');
  const manual = q('.t-manual');
  const manualCap = q('.t-manual-cap');
  const auto = q('.t-auto');
  const autoCap = q('.t-auto-cap');
  const red = q('.t-red');
  const saved = q('.t-saved');

  // ── Mapa ──────────────────────────────────────────────────────────────────
  const map = svg('g', { class: 'map' }, board);
  const surfaces = ESTADOS.map((e) => svg('path', { d: e.d, fill: e.uf === 'PA' ? C.pa : C.ma, stroke: 'none' }, map));
  const divisas = svg('path', { d: DIVISAS.PA + DIVISAS.MA, fill: 'none', stroke: C.divisa, 'stroke-width': 0.8 }, map);
  const highlights = MUNICIPIOS_UNIDADES.map((m) =>
    svg('path', { class: 'muni-area', d: m.d, fill: C.highlight, stroke: C.highlightEdge, 'stroke-width': 1, 'stroke-linejoin': 'round' }, map));
  const outlines = ESTADOS.map((e) => svg('path', {
    d: e.d, fill: 'none', stroke: C.ink, 'stroke-width': 1.6, 'stroke-linejoin': 'round',
    pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100,
  }, map));
  const stateLabels = ([['PARÁ', 905, 470], ['MARANHÃO', 1702, 712]] as const).map(([t, x, y]) => {
    const el = svg('text', { x, y, class: 'map-state', 'text-anchor': 'middle' }, map);
    el.textContent = t;
    return el;
  });

  // ── Conexões, marcadores e rótulos ───────────────────────────────────────
  const where = new Map<string, (typeof MUNICIPIOS_UNIDADES)[number]>(MUNICIPIOS_UNIDADES.map((m) => [m.nome, m]));
  const links = svg('g', { fill: 'none', stroke: C.line, 'stroke-width': 1.8 }, board);
  const marks = svg('g', {}, board);
  const labels = svg('g', {}, board);
  const draw = { pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100 };
  const connections: SVGPathElement[] = [];
  const unitMarks: SVGRectElement[] = [];
  /** Marcas do leque de Paragominas, na ordem dos raios; e marcas de município com uma unidade. */
  const fanMarks: SVGRectElement[] = [];
  const soloMarks: SVGRectElement[] = [];
  const spokes: { el: SVGLineElement; x: number; y: number; x1: number; y1: number }[] = [];
  const muniLabels: SVGTextElement[] = [];
  let hub: SVGCircleElement | null = null;
  let slot = 0;
  for (const nome of ORDEM) {
    const m = where.get(nome)!;
    const r = ROTA[nome];
    const units = porMunicipio(nome);
    const route = (sy: number) => `M${m.x} ${m.y}C${m.x - r.a} ${m.y + r.b} ${XB + 420} ${sy} ${XB} ${sy}H${X0}`;
    if (units.length > 1) {
      // Paragominas: o ponto do município abre um leque com uma marca por unidade.
      const R = 54;
      units.forEach((_, i) => {
        const a = ((-112 + i * 15) * Math.PI) / 180;
        const x = m.x + R * Math.cos(a);
        const y = m.y + R * Math.sin(a);
        spokes.push({ el: svg('line', { x1: m.x, y1: m.y, x2: m.x, y2: m.y, stroke: C.green, 'stroke-width': 1.2 }, marks), x, y, x1: m.x, y1: m.y });
        fanMarks.push(svg('rect', { class: 'unit-mark', x: x - 5, y: y - 5, width: 10, height: 10, fill: C.green, stroke: '#F4F1E8', 'stroke-width': 1.5 }, marks));
      });
      hub = svg('circle', { class: 'muni-hub', cx: m.x, cy: m.y, r: 6.5, fill: C.gold, stroke: '#F4F1E8', 'stroke-width': 2 }, marks);
    } else {
      soloMarks.push(svg('rect', { class: 'unit-mark', x: m.x - 6, y: m.y - 6, width: 12, height: 12, fill: C.green, stroke: '#F4F1E8', 'stroke-width': 1.5 }, marks));
    }
    for (let i = 0; i < units.length; i++) {
      connections.push(svg('path', { class: 'unit-link', d: route(SLOT0 + slot * SLOT_P), ...draw }, links));
      slot++;
    }
    const [dx, dy, anchor] = r.label;
    const label = svg('text', { x: m.x + dx, y: m.y + dy, 'text-anchor': anchor, class: 'map-label' }, labels);
    label.textContent = nome;
    if (units.length > 1) {
      const n = svg('tspan', { class: 'map-count', dx: 8 }, label);
      n.textContent = String(units.length);
    }
    muniLabels.push(label);
  }

  unitMarks.push(...soloMarks, ...fanMarks);

  // ── Régua de tempo ───────────────────────────────────────────────────────
  const ruler = svg('g', {}, board);
  const guides = svg('g', { stroke: C.guide, 'stroke-width': 1, 'stroke-opacity': 0.4 }, ruler);
  for (const x of [X0, END]) svg('line', { x1: x, y1: -10, x2: x, y2: 1090 }, guides);
  // Ponto comum = origem fixa da régua.
  const origin = svg('line', { class: 't-origin', x1: X0 - 1, y1: BAND_TOP - 12, x2: X0 - 1, y2: BAND_TOP + 122, stroke: C.ink, 'stroke-width': 2 }, ruler);
  const endTick = svg('line', { class: 't-end', x1: END + 1, y1: BAND_TOP - 12, x2: END + 1, y2: BAND_TOP + 122, stroke: C.ink, 'stroke-width': 2 }, ruler);
  const ghost = svg('path', {
    class: 't-ghost',
    d: Array.from({ length: LINES }, (_, j) => `M${X0} ${lineY(j)}H${END}`).join(''),
    fill: 'none', stroke: C.ghost, 'stroke-width': 1.5,
  }, ruler);
  const band = svg('g', { fill: 'none', 'stroke-width': 6 }, ruler);
  const manualMins = TESTES.map((t) => t.manual);
  const autoMins = TESTES.map((t) => t.auto);
  const zeroMins = TESTES.map(() => 0);
  const bandLines = Array.from({ length: LINES }, (_, j) => svg('path', { class: 't-band', d: bandD(lineY(j), zeroMins), stroke: C.ink }, band));
  const goldStart = CUT + 6;
  const goldLines = Array.from({ length: LINES }, (_, j) =>
    svg('path', { class: 't-gold', d: `M${goldStart.toFixed(1)} ${lineY(j)}H${goldStart.toFixed(1)}`, fill: 'none', stroke: C.gold, 'stroke-width': 3 }, ruler));
  // Cotas: o trecho liberado (5h54) e a extensão original (6h39), em cadeia.
  const dim = (y: number, x1: number, x2: number, color: string, cls: string) => {
    const g = svg('g', { class: cls, stroke: color, 'stroke-width': 2 }, ruler);
    const line = svg('line', { x1: x2, y1: y, x2, y2: y }, g);
    const ticks = [x1, x2].map((x) => svg('line', { x1: x, y1: y, x2: x, y2: y }, g));
    return { g, line, ticks, x1, y };
  };
  const dimSaved = dim(DIM1_Y, CUT, END, C.goldEdge, 't-dim-saved');
  const dimTotal = dim(DIM2_Y, X0, END, C.mute, 't-dim-total');
  const growDim = (tl: gsap.core.Timeline, dm: ReturnType<typeof dim>, at: number) => {
    tl.to(dm.line, { attr: { x1: dm.x1 }, duration: 0.8, ease: 'power2.inOut' }, at);
    dm.ticks.forEach((t, n) => tl.to(t, { attr: { y1: dm.y - TICK, y2: dm.y + TICK }, duration: 0.25, ease: 'power2.out' }, at + (n ? 0 : 0.7)));
  };

  // ── Estado inicial explícito ────────────────────────────────────────────
  gsap.set([...surfaces, divisas, ...highlights, ...stateLabels, ...muniLabels, guides, ghost], { autoAlpha: 0 });
  const dots: SVGElement[] = hub ? [...unitMarks, hub] : [...unitMarks];
  gsap.set(dots, { scale: 0, transformOrigin: '50% 50%' });
  gsap.set([origin, endTick], { scaleY: 0, transformOrigin: '50% 50%' });
  // Texto recortado também fica oculto: nada invisível ocupa o palco.
  gsap.set(typeLines, { clipPath: 'inset(0 0 100% 0)', y: 40, visibility: 'hidden' });
  gsap.set([eyebrow, manualCap, autoCap], { autoAlpha: 0 });
  gsap.set([manual, auto], { clipPath: 'inset(0 0 100% 0)', y: 50, visibility: 'hidden' });
  gsap.set(red, { clipPath: 'inset(0 100% 0 0)', visibility: 'hidden' });
  gsap.set(saved, { autoAlpha: 0, xPercent: -50, y: -8 });

  const OPEN = 'inset(-20% -4% -30% -4%)';
  const SHUT_UP = 'inset(-20% -4% 130% -4%)';
  const unitNotes = MUNICIPIOS.map((m) => {
    const us = porMunicipio(m);
    return `${m} (${us[0].uf}${us.length > 1 ? `, ${us.length}` : ''}): ${us.map((u) => u.nome).join(', ')}`;
  }).join('. ');

  d.step({
    id: 'territorio', scene: 'Operação', cue: `${TOTAL_UNIDADES} unidades · ${MUNICIPIOS.length} municípios · PA e MA`,
    notes: `A conciliação vale para a operação inteira: ${TOTAL_UNIDADES} unidades em ${MUNICIPIOS.length} municípios do Pará e do Maranhão (${UNIDADES.filter((u) => u.uf === 'PA').length} no PA, ${UNIDADES.filter((u) => u.uf === 'MA').length} no MA). ${unitNotes}. O mapa mostra a localização municipal, não o endereço. A medição de tempo a seguir veio de três testes de conferência do relatório diário: não afirme que as ${TOTAL_UNIDADES} unidades participaram dos testes.`,
  }, (tl) => {
    const at = tl.duration();
    // A conciliação sai no sentido do fluxo: as linhas seguem para a direita e deixam o quadro.
    tl.to(caseRefs.title, { autoAlpha: 0, y: -24, duration: 0.35, ease: 'power2.in' }, at);
    tl.to(caseRefs.flow, { attr: { 'stroke-dashoffset': -100 }, duration: 0.75, ease: 'power2.in', stagger: 0.008 }, at);
    tl.to(caseRefs.solids, { autoAlpha: 0, duration: 0.3, ease: 'power1.in' }, at + 0.1);
    tl.to(caseRefs.marks, { attr: { opacity: 0 }, duration: 0.3, ease: 'power1.in' }, at + 0.1);
    tl.set(layer, { visibility: 'visible' }, at + 0.3);
    tl.set([caseRefs.fiscal, caseRefs.caseLayer], { visibility: 'hidden' }, at + 1.0);
    // Contorno real dos dois estados, desenhado; depois as superfícies e a malha municipal.
    tl.to(outlines, { attr: { 'stroke-dashoffset': 0 }, duration: 1.7, ease: 'power1.inOut', stagger: 0.25 }, at + 0.45);
    tl.to(surfaces, { autoAlpha: 1, duration: 0.8, ease: 'power1.out' }, at + 1.3);
    tl.to(divisas, { autoAlpha: 1, duration: 0.8, ease: 'power1.out' }, at + 1.5);
    tl.to(stateLabels, { autoAlpha: 1, duration: 0.5 }, at + 1.8);
    tl.to(highlights, { autoAlpha: 1, duration: 0.45, stagger: 0.05 }, at + 1.9);
    // Quantidade confirmada.
    tl.set(typeLines, { visibility: 'visible' }, at + 0.7);
    tl.to(typeLines, { clipPath: OPEN, y: 0, duration: 0.85, ease: 'power3.out', stagger: 0.14 }, at + 0.7);
    // Unidades: uma marca por unidade; Paragominas se desdobra em leque.
    tl.to(soloMarks, { scale: 1, duration: 0.3, ease: 'power2.out', stagger: 0.05 }, at + 2.25);
    if (hub) tl.to(hub, { scale: 1, duration: 0.3, ease: 'power2.out' }, at + 2.3);
    spokes.forEach((s, i) => {
      tl.to(s.el, { attr: { x2: s.x, y2: s.y }, duration: 0.45, ease: 'power2.out' }, at + 2.5 + i * 0.04);
      tl.to(fanMarks[i], { scale: 1, duration: 0.25, ease: 'power2.out' }, at + 2.8 + i * 0.04);
    });
    tl.to(muniLabels, { autoAlpha: 1, duration: 0.4, stagger: 0.04 }, at + 2.7);
    // As conexões começam a formar o sistema comum.
    tl.to(origin, { scaleY: 1, duration: 0.4, ease: 'power2.out' }, at + 3.0);
    tl.to(connections, { attr: { 'stroke-dashoffset': 0 }, duration: 1.3, ease: 'power2.inOut', stagger: 0.035 }, at + 3.0);
  });

  d.step({
    id: 'tempo-manual', scene: 'Tempo de conferência', cue: `Conferência manual · ${fmtHoras(MIN_MANUAL)}`,
    notes: `${fmtHoras(MIN_MANUAL)}: soma dos tempos registrados nos três testes de conferência do relatório diário, feitos manualmente (2h45, 2h30 e 1h24). É o trabalho de conferência linha a linha que a equipe Fiscal fazia. A régua parte de uma origem fixa; o comprimento é o tempo.`,
  }, (tl) => {
    const at = tl.duration();
    // O mapa recua; as conexões entram no ponto comum.
    tl.to([...muniLabels, ...stateLabels], { autoAlpha: 0, duration: 0.3 }, at);
    tl.to(typeLines, { clipPath: SHUT_UP, y: -30, duration: 0.5, ease: 'power2.in', stagger: 0.06 }, at);
    tl.set(typeLines, { visibility: 'hidden' }, at + 0.65);
    spokes.forEach((s) => tl.to(s.el, { attr: { x2: s.x1, y2: s.y1 }, duration: 0.35, ease: 'power2.in' }, at));
    tl.to(dots, { scale: 0, duration: 0.3, ease: 'power2.in', stagger: 0.01 }, at + 0.1);
    tl.to(connections, { attr: { 'stroke-dashoffset': -100 }, duration: 1.0, ease: 'power2.inOut', stagger: 0.02 }, at + 0.15);
    tl.to(outlines, { attr: { 'stroke-dashoffset': 100 }, duration: 0.9, ease: 'power1.in' }, at + 0.1);
    tl.to([...highlights, divisas, ...surfaces], { autoAlpha: 0, duration: 0.6, ease: 'power1.in' }, at + 0.2);
    // Do ponto comum sai o feixe de 6h39, com origem fixa e referência de comprimento.
    tl.to(guides, { autoAlpha: 1, duration: 0.6 }, at + 0.9);
    bandLines.forEach((l, j) => tl.to(l, { attr: { d: bandD(lineY(j), manualMins) }, duration: 1.3, ease: 'power3.inOut' }, at + 1.0 + j * 0.04));
    tl.to(endTick, { scaleY: 1, duration: 0.35, ease: 'power2.out' }, at + 2.2);
    gsap.set(eyebrow, { autoAlpha: 0, x: -12 });
    tl.to(eyebrow, { autoAlpha: 1, x: 0, duration: 0.5, ease: 'power2.out' }, at + 1.0);
    tl.set(manual, { visibility: 'visible' }, at + 1.7);
    tl.to(manual, { clipPath: OPEN, y: 0, duration: 0.9, ease: 'power3.out' }, at + 1.7);
    gsap.set(manualCap, { autoAlpha: 0, y: 10 });
    tl.to(manualCap, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at + 2.0);
  });

  d.step({
    id: 'tempo-auto', scene: 'Tempo de conferência', cue: `Com automação · ${MIN_AUTO} min`,
    notes: `Os mesmos três testes com automação: 5, 30 e 10 minutos, ${MIN_AUTO} no total. A escala não muda: o feixe passa a ocupar 11,3% do comprimento manual. O traço claro mantém a extensão original como referência.`,
  }, (tl) => {
    const at = tl.duration();
    tl.set(ghost, { autoAlpha: 1 }, at);
    bandLines.forEach((l, j) => tl.to(l, {
      attr: { d: bandD(lineY(j), autoMins), stroke: C.green }, duration: 1.35, ease: 'power3.inOut',
    }, at + 0.1 + (LINES - 1 - j) * 0.05));
    // 6h39 recua para a referência da extensão original.
    tl.to(manualCap, { autoAlpha: 0, y: -8, duration: 0.3, ease: 'power1.in' }, at);
    tl.to(manual, { scale: 30 / 240, y: DIM2_Y + 14 - 300, duration: 1.2, ease: 'power3.inOut' }, at + 0.25);
    growDim(tl, dimTotal, at + 0.6);
    tl.set(auto, { visibility: 'visible' }, at + 1.05);
    tl.to(auto, { clipPath: OPEN, y: 0, duration: 0.9, ease: 'power3.out' }, at + 1.05);
    gsap.set(autoCap, { autoAlpha: 0, y: 10 });
    tl.to(autoCap, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at + 1.35);
  });

  d.step({
    id: 'tempo-reducao', scene: 'Tempo de conferência', cue: `${fmtPct(REDUCAO)}% de redução`,
    notes: `${MIN_DIFERENCA} minutos a menos sobre ${MIN_MANUAL}: ${fmtPct(REDUCAO)}% de redução do tempo de conferência nos testes. A análise das divergências continua com a equipe Fiscal. Não extrapolar para ano, valores, pessoas ou unidades.`,
  }, (tl) => {
    const at = tl.duration();
    goldLines.forEach((l, j) => tl.to(l, {
      attr: { d: `M${goldStart.toFixed(1)} ${lineY(j)}H${END}` }, duration: 1.2, ease: 'power2.inOut',
    }, at + 0.05 + j * 0.05));
    tl.to(autoCap, { autoAlpha: 0, y: -8, duration: 0.3, ease: 'power1.in' }, at);
    tl.to(auto, { scale: 0.34, y: 80, duration: 1.0, ease: 'power3.inOut' }, at + 0.1);
    tl.set(red, { visibility: 'visible' }, at + 0.7);
    tl.to(red, { clipPath: 'inset(-10% -3% -10% 0%)', duration: 1.0, ease: 'power3.out' }, at + 0.7);
    growDim(tl, dimSaved, at + 0.8);
    tl.to(saved, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at + 1.4);
  });

  return {
    layer,
    green: bandLines,
    gold: goldLines,
    outgoing: [eyebrow, manual, auto, red, saved, guides, origin, endTick, ghost, dimSaved.g, dimTotal.g],
  };
}
