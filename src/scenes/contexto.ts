import { gsap } from 'gsap';
import type { Director } from '../core/director';
import { RULE_Y, type FraseRefs } from './frase';
import { graphic, scene, svg, wordToLabel } from './dom';

/**
 * Dificuldades, oportunidades e validação: um único desenho vetorial, revelado em três comandos.
 *
 * Cada rótulo tem uma trajetória. As três dificuldades começam quebradas (lacunas, um desvio até
 * uma dependência externa, fragmentos dispersos). As oportunidades fecham essas quebras: cada par
 * se encontra, as seis linhas assumem uma direção comum e, no terceiro comando, atravessam o
 * processo de ponta a ponta. Essas seis linhas organizadas viram a origem dos feixes XML e ERP.
 */
export interface ContextoRefs {
  layer: HTMLElement;
  /** Linhas organizadas, uma por rótulo. `k` é o par (0 a 2). */
  lines: { el: SVGPathElement; kind: 'dificuldade' | 'oportunidade'; k: number }[];
  /** Textos e detalhes que saem antes da passagem para a Conciliação Fiscal. */
  outgoing: Element[];
}

const C = { grey: '#6A7268', green: '#5E9154', deep: '#355F31', edge: '#2E3A33', guide: '#D3CDBF' };
const X0 = 560;
const XJ = 900;
const XR = 1380;
/** Onde o feixe comum fica reto: os pares se encontram aqui. */
const XF = 1300;
const XE = 1800;
const ROWS_D = [280, 344, 408];
const ROWS_O = [640, 704, 768];
const YB = 524;
const PB = 14;
const yb = (j: number) => YB + (j - 2.5) * PB;
/** Linha organizada: segue o rótulo, curva e corre no feixe comum até o fim do processo. */
const organized = (y: number, j: number) => `M${X0} ${y}H${XJ}C1120 ${y} 1160 ${yb(j)} ${XF} ${yb(j)}H${XE}`;

/** Porcentagem do comprimento de `path` em que ele atinge a abscissa `x` (caminho monotônico em x). */
function fractionAtX(path: SVGPathElement, x: number) {
  const total = path.getTotalLength();
  let lo = 0;
  let hi = total;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (path.getPointAtLength(mid).x < x) lo = mid;
    else hi = mid;
  }
  return (lo / total) * 100;
}

const SHUT_UP = 'inset(-20% -4% 130% -4%)';

export function buildContexto(d: Director, stage: HTMLElement, frase: FraseRefs): ContextoRefs {
  const layer = scene(stage, 'context', `
    <p class="ctx-head ctx-head-d">Dificuldades</p>
    ${['Rotina a mapear', 'Aderência limitada', 'Regras dispersas'].map((t, k) => `<p class="ctx-item ctx-d" style="top:${ROWS_D[k] - 19}px">${t}</p>`).join('')}
    <p class="ctx-head ctx-head-o">Oportunidades</p>
    ${['Mapeamento conjunto', 'Integração própria', 'Regras documentadas'].map((t, k) => `<p class="ctx-item ctx-o" style="top:${ROWS_O[k] - 19}px">${t}</p>`).join('')}
    <p class="ctx-head ctx-head-p">Processo e validação</p>
    <p class="ctx-who">TI + Fiscal</p>
    <p class="ctx-span">Da gestão ao lançamento</p>`);
  const board = graphic(layer, 'trajectories');
  layer.prepend(board);
  const q = <T extends Element>(sel: string) => [...layer.querySelectorAll<T & HTMLElement>(sel)];
  const [headD, headO, headP] = q<HTMLElement>('.ctx-head');
  const itemsD = q<HTMLElement>('.ctx-d');
  const itemsO = q<HTMLElement>('.ctx-o');
  const who = layer.querySelector<HTMLElement>('.ctx-who')!;
  const span = layer.querySelector<HTMLElement>('.ctx-span')!;

  // Construção: o início das trajetórias e os limites do processo existem antes das linhas.
  // As guias nascem da régua da frase (recolhidas na altura dela até a passagem).
  const guides = svg('g', { stroke: C.guide, 'stroke-width': 1, 'stroke-opacity': 0.4 }, board);
  const [guide0, guideR, guideE] = [X0, XR, XE].map((x) => svg('line', { x1: x, y1: RULE_Y - 1, x2: x, y2: RULE_Y - 1 }, guides));

  const draw = { pathLength: 100, 'stroke-dasharray': '100 100', 'stroke-dashoffset': 100 };
  const scaffold = svg('g', { fill: 'none', stroke: C.grey, 'stroke-width': 2.4 }, board);
  // 1. Rotina a mapear: lacunas.
  const gaps = [[560, 650], [680, 760], [800, 840], [880, 935], [975, 1000]];
  const closed0 = [[560, 650], [650, 760], [760, 840], [840, 900], [900, 900]];
  const frag0 = gaps.map(([a]) => svg('line', { x1: a, y1: ROWS_D[0], x2: a, y2: ROWS_D[0] }, scaffold));
  // 2. Aderência limitada: o caminho para e depende de um nó externo, fora do eixo, por um elo tracejado.
  const y1 = ROWS_D[1];
  const detour = svg('path', { d: `M${X0} ${y1}H740`, ...draw }, scaffold);
  const extBack = svg('path', { d: `M752 ${y1}C800 ${y1} 812 ${y1 - 30} 860 ${y1 - 30}`, 'stroke-dasharray': '5 7', opacity: 0 }, scaffold);
  const extNode = svg('rect', { x: 862, y: y1 - 37, width: 14, height: 14, fill: '#F4F1E8', stroke: C.grey, 'stroke-width': 2 }, scaffold);
  // 3. Regras dispersas: fragmentos fora de linha.
  const scatter = [[560, 610, -14, -10], [640, 700, 12, 16], [730, 770, -6, -2], [800, 860, 18, 14], [890, 930, -12, -16], [960, 1000, 6, 8]];
  const closed2 = [[560, 610], [610, 700], [700, 770], [770, 860], [860, 900], [900, 900]];
  const y2 = ROWS_D[2];
  const frag2 = scatter.map(([a, , da]) => svg('line', { x1: a, y1: y2 + da, x2: a, y2: y2 + da }, scaffold));

  // Linhas organizadas (uma por rótulo): pares intercalados no feixe comum.
  const bundle = svg('g', { fill: 'none' }, board);
  const lines: ContextoRefs['lines'] = [];
  for (let k = 0; k < 3; k++) {
    lines.push({ el: svg('path', { d: organized(ROWS_D[k], 2 * k), stroke: C.grey, 'stroke-width': 2.4, ...draw }, bundle), kind: 'dificuldade', k });
    lines.push({ el: svg('path', { d: organized(ROWS_O[k], 2 * k + 1), stroke: C.green, 'stroke-width': 2.4, ...draw }, bundle), kind: 'oportunidade', k });
  }
  // Correspondência: cada par se prende no feixe comum.
  const clasps = svg('g', { stroke: C.deep, 'stroke-width': 3 }, board);
  const claspLines = [0, 1, 2].map((k) => svg('line', { x1: XF, y1: yb(2 * k) - 4, x2: XF, y2: yb(2 * k + 1) + 4, opacity: 0 }, clasps));
  // Ponta a ponta: limites do processo e cota.
  const proc = svg('g', { stroke: C.edge, 'stroke-width': 2 }, board);
  const ends = [XR, XE].map((x) => svg('line', { x1: x, y1: yb(0) - 12, x2: x, y2: yb(5) + 12, opacity: 0 }, proc));
  const DIM_Y = 598;
  const dim = svg('line', { x1: XR, y1: DIM_Y, x2: XR, y2: DIM_Y }, proc);
  const dimTicks = [XR, XE].map((x) => svg('line', { x1: x, y1: DIM_Y - 8, x2: x, y2: DIM_Y + 8, opacity: 0 }, proc));

  // Estado inicial explícito.
  gsap.set([headD, headO, headP, ...itemsD, ...itemsO, who, span], { autoAlpha: 0 });
  gsap.set(extNode, { opacity: 0 });

  const reach = (path: SVGPathElement, x: number) => 100 - fractionAtX(path, x);

  d.step({
    id: 'contexto-1', scene: 'Antes da automação', cue: 'Dificuldades · rotina, aderência, regras',
    notes: 'Como na quadra, o primeiro passo foi enxergar a rotina inteira. A rotina funcionava com o conhecimento da equipe e ainda precisava de um desenho ponta a ponta. O fornecedor avaliado tinha aderência limitada ao modelo da Juparanã, e o acesso aos dados dependia de uma API externa. Parte das regras estava registrada; outra parte era conhecida por quem executava a conferência.',
  }, (tl) => {
    const at = tl.duration();
    // Saída da frase: a atribuição sai primeiro, como a fonte do filme; o resto da frase recolhe para cima.
    tl.to(frase.credit, { autoAlpha: 0, duration: 0.25, ease: 'power1.in' }, at);
    tl.to(frase.rest, { clipPath: SHUT_UP, y: -30, duration: 0.5, ease: 'power2.in', stagger: 0.06 }, at);
    tl.set(layer, { visibility: 'visible' }, at);
    // "dificuldade" e "oportunidade" saem da frase e viram os dois grupos do desenho.
    const landed = Math.max(wordToLabel(tl, frase.dif, headD, at + 0.15), wordToLabel(tl, frase.opo, headO, at + 0.25));
    // A régua se recolhe na origem das trajetórias e, ao passar, levanta as guias da estrutura.
    const R = at + 0.2;
    tl.to(frase.rule, { attr: { x1: X0, x2: X0 }, duration: 1.0, ease: 'power2.inOut' }, R);
    const rise = (g: SVGLineElement, t: number) => tl.to(g, { attr: { y1: -10, y2: 1090 }, duration: 0.75, ease: 'power2.out' }, t);
    rise(guideE, R);
    rise(guideR, R + 0.41);
    rise(guide0, R + 0.92);
    tl.set(frase.rule, { attr: { opacity: 0 } }, R + 1.0);
    // O retrato recolhe com a régua: cada traço volta à ponta esquerda enquanto a ponta da régua o cruza.
    const tipFrom = Number(frase.rule.getAttribute('x2'));
    const sweep = gsap.parseEase('power2.inOut');
    const tipAt = (x: number) => {
      const p = (tipFrom - x) / (tipFrom - X0);
      let lo = 0, hi = 1;
      for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sweep(m) < p) lo = m; else hi = m; }
      return R + hi;
    };
    for (const a of frase.art) {
      const from = tipAt(a.r) - 0.08;
      tl.to(a.el, { attr: { 'stroke-dashoffset': 100 }, duration: Math.max(tipAt(a.x) + 0.04 - from, 0.16), ease: 'none' }, from);
    }
    tl.set(frase.layer, { visibility: 'hidden' }, landed);
    // Com os grupos no lugar, o conteúdo da etapa entra como antes.
    const t0 = at + 0.3;
    gsap.set(itemsD, { autoAlpha: 0, y: 12 });
    tl.to(itemsD, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' }, t0 + 0.85);
    // Três trajetórias distintas, cada uma interrompida à sua maneira.
    frag0.forEach((l, n) => tl.to(l, { attr: { x2: gaps[n][1] }, duration: 0.45, ease: 'power2.out' }, t0 + 1.0 + n * 0.12));
    tl.to(detour, { attr: { 'stroke-dashoffset': 0 }, duration: 0.6, ease: 'power2.out' }, t0 + 1.1);
    tl.to(extBack, { opacity: 1, duration: 0.35 }, t0 + 1.6);
    tl.to(extNode, { opacity: 1, duration: 0.2 }, t0 + 1.8);
    frag2.forEach((l, n) => tl.to(l, { attr: { x2: scatter[n][1], y2: y2 + scatter[n][3] }, duration: 0.35, ease: 'power2.out' }, t0 + 1.25 + n * 0.08));
  });

  d.step({
    id: 'contexto-2', scene: 'Antes da automação', cue: 'Oportunidades · as linhas se encontram',
    notes: 'O mapeamento com duas pessoas do Fiscal permitiu identificar conferências repetidas e pontos de retrabalho. As lacunas entre registros e prática ajudaram a definir o motor de conciliação. A API interna deu à Juparanã controle sobre a integração.',
  }, (tl) => {
    const at = tl.duration();
    // O grupo das oportunidades já está no lugar desde a frase: só os itens entram.
    gsap.set(itemsO, { autoAlpha: 0, y: 12 });
    tl.to(itemsO, { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power2.out' }, at + 0.15);
    // As quebras se fecham: lacunas preenchidas, desvio retificado, fragmentos alinhados.
    frag0.forEach((l, n) => tl.to(l, { attr: { x1: closed0[n][0], x2: closed0[n][1] }, duration: 0.7, ease: 'power3.inOut' }, at + 0.3));
    tl.to(extBack, { opacity: 0, duration: 0.25 }, at + 0.3);
    tl.to(extNode, { opacity: 0, duration: 0.25 }, at + 0.45);
    tl.to(detour, { attr: { d: `M${X0} ${y1}H${XJ}` }, duration: 0.8, ease: 'power3.inOut' }, at + 0.3);
    frag2.forEach((l, n) => tl.to(l, { attr: { x1: closed2[n][0], x2: closed2[n][1], y1: y2, y2 }, duration: 0.7, ease: 'power3.inOut' }, at + 0.3 + n * 0.03));
    // Direção comum: cada linha segue até o feixe; os pares se encontram lado a lado.
    lines.forEach((l) => {
      const start = l.kind === 'oportunidade' ? at + 0.45 + l.k * 0.06 : at + 1.0 + l.k * 0.06;
      tl.to(l.el, { attr: { 'stroke-dashoffset': reach(l.el, XF) }, duration: 1.1, ease: 'power2.inOut' }, start);
    });
    claspLines.forEach((c, k) => tl.to(c, { attr: { opacity: 1 }, duration: 0.25 }, at + 2.0 + k * 0.08));
    // A partir daqui as linhas organizadas cobrem os fragmentos, que deixam de existir.
    tl.set(scaffold, { autoAlpha: 0 }, at + 2.15);
  });

  d.step({
    id: 'contexto-3', scene: 'Antes da automação', cue: 'Processo e validação · TI + Fiscal, ponta a ponta',
    notes: 'O Fiscal participou desde a gerência e a supervisão até o lançamento de notas. Isso permitiu documentar a rotina do início ao fim, com a TI e o Fiscal validando juntos cada etapa.',
  }, (tl) => {
    const at = tl.duration();
    tl.to(lines.map((l) => l.el), { attr: { 'stroke-dashoffset': 0 }, duration: 1.1, ease: 'power2.inOut' }, at + 0.1);
    tl.to(lines.map((l) => l.el), { attr: { stroke: C.deep }, duration: 0.8 }, at + 0.3);
    ends.forEach((e, n) => tl.to(e, { attr: { opacity: 1 }, duration: 0.2 }, at + 0.35 + n * 0.75));
    tl.to(dim, { attr: { x2: XE }, duration: 0.9, ease: 'power2.inOut' }, at + 0.5);
    dimTicks.forEach((t, n) => tl.to(t, { attr: { opacity: 1 }, duration: 0.15 }, at + 0.5 + n * 0.9));
    gsap.set(headP, { autoAlpha: 0, x: -12 });
    tl.to(headP, { autoAlpha: 1, x: 0, duration: 0.45, ease: 'power2.out' }, at + 0.4);
    gsap.set(who, { autoAlpha: 0, clipPath: 'inset(0 0 100% 0)', y: 24 });
    tl.to(who, { autoAlpha: 1, clipPath: 'inset(-20% -4% -30% -4%)', y: 0, duration: 0.8, ease: 'power3.out' }, at + 0.55);
    gsap.set(span, { autoAlpha: 0, y: 10 });
    tl.to(span, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at + 1.3);
  });

  return {
    layer,
    lines,
    outgoing: [headD, headO, headP, ...itemsD, ...itemsO, who, span, guides, clasps, proc],
  };
}
