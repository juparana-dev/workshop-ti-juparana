import { gsap } from 'gsap';
import type { Director } from '../core/director';
import type { ContextoRefs } from './contexto';
import { graphic, scene, svg } from './dom';

export interface CaseRefs {
  title: HTMLElement;
  fiscal: HTMLElement;
  caseLayer: HTMLElement;
  /** Linhas desenhadas (pathLength 100): saem no sentido do fluxo. */
  flow: SVGPathElement[];
  /** Regras, guias e rótulos (visibilidade por CSS): saem junto. */
  solids: Element[];
  /** Marcas com opacidade no atributo: saem pelo atributo, para o retorno não deixar estilo residual. */
  marks: SVGElement[];
}
/** Pares que recebem as linhas organizadas do contexto (uma por rótulo). */
const SEED = [1, 4, 6];

/** Pares de linhas XML/ERP. São textura: não representam a quantidade de notas. */
const N = 8;
/** Pares com divergência: seguem para a revisão da equipe Fiscal. */
const EXCEPTIONS = new Set([2, 5]);
const PITCH = 13;
const XML_Y = 420;
const ERP_Y = 780;
const GATE = { x: 1150, half: 15, top: 546, slot0: 566, slotPitch: 24 };
const C = {
  xml: '#5E9154',
  erp: '#6A7268',
  matched: '#355F31',
  rest: '#C9D1C2',
  restOut: '#9DBB97',
  gold: '#D49D1F',
  goldEdge: '#9A6C0B',
  edge: '#2E3A33',
  guide: '#D3CDBF',
};

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildConciliacao(d: Director, stage: HTMLElement, ctx: ContextoRefs): CaseRefs {
  // ── Conciliação Fiscal: feixes de linhas ─────────────────────────────────
  const fiscal = scene(stage, 'fiscal', `
    <p class="col-tag xml-tag">XML</p>
    <p class="col-tag erp-tag">ERP</p>
    <p class="review-tag">Revisão fiscal</p>`);
  const board = graphic(fiscal, 'records');
  const slotY = (i: number) => GATE.slot0 + i * GATE.slotPitch;
  const gateBottom = slotY(N - 1) + (GATE.slot0 - GATE.top);
  // Estrutura: a posição das regras existe antes delas. Mesma opacidade das linhas de construção do clímax.
  const guides = svg('g', { class: 'guides', stroke: C.guide, 'stroke-width': 1, 'stroke-opacity': 0.4 }, board);
  svg('line', { x1: GATE.x, y1: -10, x2: GATE.x, y2: 1090 }, guides);
  for (const y of [GATE.top, gateBottom]) svg('line', { x1: -10, y1: y, x2: 1930, y2: y }, guides);

  const inputs = svg('g', { class: 'inputs', fill: 'none', 'stroke-width': 2.2 }, board);
  const outputs = svg('g', { class: 'outputs', fill: 'none', 'stroke-width': 3 }, board);
  const review = svg('g', { class: 'review', fill: 'none' }, board);
  const draw = { pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100 };
  const random = rng(7);
  const xIn = GATE.x - GATE.half;
  const xOut = GATE.x + GATE.half;
  // O trecho final nulo (H) mantém a mesma estrutura das linhas do contexto: permite a transformação contínua.
  const curve = (y0: number, y1: number) => `M-10 ${y0}H420C760 ${y0} 820 ${y1} ${xIn} ${y1}H${xIn}`;

  const pairs = Array.from({ length: N }, (_, i) => {
    const exception = EXCEPTIONS.has(i);
    const ys = slotY(i);
    // Divergência: o registro do ERP chega fora do par do XML.
    const xml = svg('path', { d: curve(XML_Y + i * PITCH, ys), stroke: C.xml, ...draw }, inputs);
    const erp = svg('path', { d: curve(ERP_Y + i * PITCH, exception ? ys + GATE.slotPitch / 2 : ys), stroke: C.erp, ...draw }, inputs);
    const out = exception ? null : svg('path', { d: `M${xOut} ${ys}H1940`, stroke: C.matched, ...draw }, outputs);
    const mark = exception
      ? svg('rect', { x: xOut + 6, y: ys - 7, width: 14, height: 14, fill: C.gold, opacity: 0 }, board)
      : null;
    return { i, exception, ys, xml, erp, out, mark, loose: [32 + random() * 26, 32 + random() * 26] };
  });
  const gate = svg('g', { class: 'rules-gate' }, board);
  svg('rect', { x: xIn, y: GATE.top, width: GATE.half * 2, height: gateBottom - GATE.top, fill: '#F4F1E8', stroke: C.edge, 'stroke-width': 2 }, gate);
  for (let i = 0; i < N; i++) svg('line', { x1: xIn + 7, y1: slotY(i), x2: xOut - 7, y2: slotY(i), stroke: C.edge, 'stroke-width': 2 }, gate);

  // Revisão: as divergências descem para a área da equipe Fiscal.
  const odd = pairs.filter((p) => p.exception);
  const matched = pairs.filter((p) => !p.exception);
  const REVIEW = { x: 1560, y: 914, pitch: 30, end: 1780 };
  const reviewPaths = odd.map((p, k) => {
    const ye = REVIEW.y + k * REVIEW.pitch;
    const path = svg('path', {
      d: `M${xOut} ${p.ys}H1250C1420 ${p.ys} 1400 ${ye} ${REVIEW.x} ${ye}H${REVIEW.end}`,
      stroke: C.gold, 'stroke-width': 3, ...draw,
    }, review);
    const end = svg('rect', { x: REVIEW.end, y: ye - 7, width: 14, height: 14, fill: C.goldEdge, opacity: 0 }, review);
    return { path, end };
  });

  const tags = fiscal.querySelectorAll<HTMLElement>('.col-tag');
  const reviewTag = fiscal.querySelector<HTMLElement>('.review-tag')!;

  // ── Título do case ───────────────────────────────────────────────────────
  const caseLayer = scene(stage, 'case-title', `
    <h1 class="case-name">Conciliação Fiscal</h1>`);
  const title = caseLayer.querySelector<HTMLElement>('.case-name')!;

  // Estado inicial explícito de tudo o que as etapas animam (igual ao `from` de cada entrada).
  gsap.set([gate, ...tags, reviewTag, guides], { autoAlpha: 0 });
  gsap.set(title, { clipPath: 'inset(0 0 100% 0)', y: 40 });

  d.step({
    id: 'm2', scene: 'Conciliação Fiscal', cue: 'Conciliação Fiscal · XML e ERP desencontrados',
    notes: 'Na quadra, o desenho permitiu testar o trabalho antes de mudar a operação. Na Juparanã, usamos a mesma lógica na conciliação fiscal. Fiscal e TI partiram da conferência das notas de entrada: XML de um lado, ERP do outro, confrontados manualmente.',
  }, (tl) => {
    const at = tl.duration();
    // Os textos do contexto saem; as seis linhas organizadas seguem e viram a origem dos feixes.
    tl.to(ctx.outgoing, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' }, at);
    tl.set([fiscal, caseLayer], { visibility: 'visible' }, at);
    const seeded = new Set<SVGPathElement>();
    ctx.lines.forEach((l, n) => {
      const p = pairs[SEED[l.k]];
      const xml = l.kind === 'oportunidade';
      const target = xml ? p.xml : p.erp;
      const off = 100 - p.loose[xml ? 0 : 1];
      const t = at + 0.1 + n * 0.05;
      seeded.add(target);
      tl.to(l.el, {
        attr: { d: target.getAttribute('d')!, 'stroke-dashoffset': off, stroke: xml ? C.xml : C.erp, 'stroke-width': 2.2 },
        duration: 1.2, ease: 'power3.inOut',
      }, t);
      // Mesma geometria, mesma cor: a troca pela linha do feixe não aparece.
      tl.set(target, { attr: { 'stroke-dashoffset': off } }, t + 1.2);
      tl.set(l.el, { autoAlpha: 0 }, t + 1.2);
    });
    tl.set(ctx.layer, { visibility: 'hidden' }, at + 1.65);
    tl.to(guides, { autoAlpha: 1, duration: 0.6 }, at + 0.7);
    gsap.set(title, { clipPath: 'inset(0 0 100% 0)', y: 40 });
    // O recorte final passa das bordas da caixa: acentos e o cedilha de "Conciliação" ficam inteiros.
    tl.to(title, { clipPath: 'inset(-25% -4% -32% -4%)', y: 0, duration: 0.85, ease: 'power3.out' }, at + 0.5);
    // As demais linhas das duas fontes entram pela esquerda e param em pontos diferentes: nada se corresponde ainda.
    pairs.forEach((p, k) => {
      if (!seeded.has(p.xml)) tl.to(p.xml, { attr: { 'stroke-dashoffset': 100 - p.loose[0] }, duration: 0.9, ease: 'power3.out' }, at + 0.8 + k * 0.035);
      if (!seeded.has(p.erp)) tl.to(p.erp, { attr: { 'stroke-dashoffset': 100 - p.loose[1] }, duration: 0.9, ease: 'power3.out' }, at + 0.88 + k * 0.035);
    });
    gsap.set(tags, { autoAlpha: 0, x: -12 });
    tl.to(tags, { autoAlpha: 1, x: 0, duration: 0.45, stagger: 0.1 }, at + 1.2);
  });

  d.step({
    id: 'm2-cruzar', scene: 'Automação', cue: 'Correspondência: as fontes se encontram nas regras',
    notes: 'A automação obtém os dados, confronta cada registro do ERP com o XML correspondente e aplica as regras fiscais configuradas. O trabalho repetitivo de cruzamento deixa de ser manual.',
  }, (tl) => {
    const at = tl.duration();
    gsap.set(gate, { autoAlpha: 0, scaleY: 0.1, transformOrigin: '50% 50%' });
    tl.to(gate, { autoAlpha: 1, scaleY: 1, duration: 0.6, ease: 'power3.out' }, at);
    pairs.forEach((p, k) => {
      const t = at + 0.25 + k * 0.05;
      tl.to([p.xml, p.erp], { attr: { 'stroke-dashoffset': 0 }, duration: 0.85, ease: 'power2.inOut' }, t);
      if (p.out) tl.to(p.out, { attr: { 'stroke-dashoffset': 0 }, duration: 0.7, ease: 'power2.out' }, t + 0.8);
      if (p.mark) tl.to(p.mark, { attr: { opacity: 1 }, duration: 0.15 }, t + 0.85);
    });
  });

  d.step({
    id: 'm2-revisar', scene: 'Revisão Fiscal', cue: 'O repetitivo se resolve, as divergências seguem para a equipe',
    notes: 'O relatório diário traz as divergências do dia anterior. Os pares que conferem saem da fila. A equipe Fiscal concentra a análise especializada nas ocorrências sinalizadas.',
  }, (tl) => {
    const at = tl.duration();
    // O que conferiu recua para o fundo pela cor, sem esmaecer.
    tl.to(pairs.flatMap((p) => [p.xml, p.erp]), { attr: { stroke: C.rest }, duration: 0.6 }, at);
    tl.to(matched.map((p) => p.out!), { attr: { stroke: C.restOut }, duration: 0.6 }, at);
    tl.to(tags, { autoAlpha: 0, duration: 0.3 }, at);
    reviewPaths.forEach((r, k) => {
      tl.to(r.path, { attr: { 'stroke-dashoffset': 0 }, duration: 1.0, ease: 'power2.inOut' }, at + 0.3 + k * 0.12);
      tl.to(r.end, { attr: { opacity: 1 }, duration: 0.15 }, at + 1.25 + k * 0.12);
    });
    gsap.set(reviewTag, { autoAlpha: 0, x: -16 });
    tl.to(reviewTag, { autoAlpha: 1, x: 0, duration: 0.5, ease: 'power2.out' }, at + 1.1);
  });

  return {
    title, fiscal, caseLayer,
    flow: [...pairs.flatMap((p) => (p.out ? [p.xml, p.erp, p.out] : [p.xml, p.erp])), ...reviewPaths.map((r) => r.path)],
    solids: [gate, guides, ...tags, reviewTag],
    marks: [...odd.map((p) => p.mark!), ...reviewPaths.map((r) => r.end)],
  };
}
