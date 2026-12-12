export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K, attributes: Record<string, string | number>, parent: SVGElement | HTMLElement,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  parent.append(el);
  return el;
}

export function scene(stage: HTMLElement, name: string, markup = '') {
  const section = document.createElement('section');
  section.className = `scene-layer ${name}`;
  section.innerHTML = markup;
  stage.append(section);
  return section;
}

export function graphic(parent: HTMLElement, cls = '') {
  return svg('svg', { viewBox: '0 0 1920 1080', class: `graphic ${cls}`.trim(), 'aria-hidden': 'true' }, parent);
}

/**
 * Máscara contínua de borda curva, usada nas fronteiras do filme. A borda segue a direção das
 * linhas da capa: nasce embaixo, mais à esquerda, e sobe inclinada para a direita, em S suave.
 * `p` vai de 0 (borda inteira antes do quadro, à esquerda) a 1 (inteira depois, à direita).
 * `keep: 'left'` mostra o que ficou à esquerda da borda (revelação da cena de cima);
 * `keep: 'right'` mostra o que ainda está à direita (ocultação da cena que sai).
 * Função pura de `p`: entrada direta, avanço e retorno produzem o mesmo recorte.
 */
const LEAN = 640;
export function curvePath(p: number, keep: 'left' | 'right') {
  if (keep === 'left' && p >= 1) return 'none';
  if (keep === 'right' && p <= 0) return 'none';
  const n = (v: number) => v.toFixed(1);
  // A borda só percorre o trecho visível: entra pela esquerda e sai pela direita, sem tempo morto.
  const xb = -LEAN - 24 + p * (1920 + LEAN + 48);
  const top = `${n(xb + LEAN)} -40`;
  const bottom = `${n(xb)} 1120`;
  const c1 = `${n(xb + LEAN * 0.06)} 720`;
  const c2 = `${n(xb + LEAN * 0.94)} 360`;
  return keep === 'left'
    ? `path('M-40 -40L${top}C${c2} ${c1} ${bottom}L-40 1120Z')`
    : `path('M${top}L1960 -40L1960 1120L${bottom}C${c1} ${c2} ${top}Z')`;
}

/** Anima `curvePath` no recorte de `el` dentro da linha do tempo. */
export function curveTween(
  tl: gsap.core.Timeline, el: HTMLElement, keep: 'left' | 'right', at: number,
  { duration = 1.0, ease = 'sine.inOut' } = {},
) {
  const m = { p: 0 };
  el.style.clipPath = curvePath(0, keep);
  tl.to(m, { p: 1, duration, ease, onUpdate: () => { el.style.clipPath = curvePath(m.p, keep); } }, at);
  return at + duration;
}

/** Posição do elemento no palco (1920 × 1080), pela diagramação: sem transformações nem escala. */
function stagePos(el: HTMLElement) {
  let x = 0;
  let y = 0;
  for (let e: HTMLElement | null = el; e && e.id !== 'stage'; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  return { x, y };
}

const ruler = document.createElement('canvas').getContext('2d')!;
/**
 * Medidas do texto de `el`: faixa ocupada pelas letras (do topo das ascendentes ou maiúsculas à
 * linha de base) dentro da caixa, e largura das primeiras `count` letras sem o espaçamento do CSS.
 */
function glyphs(el: HTMLElement, count?: number) {
  const cs = getComputedStyle(el);
  const raw = (el.textContent ?? '').trim();
  const text = (cs.textTransform === 'uppercase' ? raw.toUpperCase() : raw).slice(0, count);
  ruler.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const m = ruler.measureText(text);
  const lh = parseFloat(cs.lineHeight) || el.offsetHeight;
  const baseline = (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  const top = baseline - m.actualBoundingBoxAscent;
  return { h: baseline - top, mid: (top + baseline) / 2, width: m.width, n: text.length, tracking: parseFloat(cs.letterSpacing) || 0 };
}

/**
 * Uma palavra vira um rótulo. As duas caixas fazem o mesmo trajeto, com a mesma razão de escala:
 * a palavra encolhe até a altura das letras do rótulo e o rótulo parte do tamanho da palavra, então
 * as duas coincidem em todo o caminho. No percurso, a palavra abre o espaçamento até cada letra
 * cair sobre a letra correspondente do rótulo; só então trocam de opacidade (o plural entra nessa
 * troca). Em retorno, o rótulo cresce de volta até ser a palavra. As medidas são feitas na primeira
 * renderização (depois das fontes) e não dependem da escala do palco.
 */
export function wordToLabel(
  tl: gsap.core.Timeline, word: HTMLElement, label: HTMLElement, at: number,
  { duration = 1.1, ease = 'power3.inOut', swap = 0.76, fade = 0.26 } = {},
) {
  let m: { dx: number; dy: number; s: number; ls: number; ow: string; ol: string } | null = null;
  const measure = () => {
    if (m) return m;
    const a = glyphs(word);
    const b = glyphs(label, a.n);
    const pw = stagePos(word);
    const pl = stagePos(label);
    const s = b.h / a.h;
    // Espaçamento da palavra (em px, antes da escala) para ocupar a largura das mesmas letras do rótulo.
    const ls = ((b.width + b.n * b.tracking) / s - a.width) / a.n;
    m = { dx: pl.x - pw.x, dy: pl.y + b.mid - (pw.y + a.mid), s, ls, ow: `0px ${a.mid}px`, ol: `0px ${b.mid}px` };
    return m;
  };
  tl.to(word, {
    x: () => measure().dx, y: () => measure().dy, scale: () => measure().s, letterSpacing: () => `${measure().ls}px`,
    transformOrigin: () => measure().ow, duration, ease,
  }, at);
  tl.fromTo(label, {
    x: () => -measure().dx, y: () => -measure().dy, scale: () => 1 / measure().s, transformOrigin: () => measure().ol,
  }, {
    x: 0, y: 0, scale: 1, transformOrigin: () => measure().ol, duration, ease, immediateRender: false,
  }, at);
  const t = at + duration * swap;
  tl.to(word, { autoAlpha: 0, duration: fade, ease: 'none' }, t);
  tl.to(label, { autoAlpha: 1, duration: fade, ease: 'none' }, t);
  return Math.max(at + duration, t + fade);
}

/**
 * Máscara em faixas horizontais, como as fachadas ripadas das estruturas verdes da planta.
 * Cada faixa é uma variável CSS (0 = fechada, 1 = aberta) dentro de um único polígono,
 * então o GSAP anima propriedades comuns: o estado é reversível e idêntico em entrada direta.
 */
export interface Slats {
  el: HTMLElement;
  vars: string[];
}

export function slats(el: HTMLElement, count: number, anchor: 'left' | 'right', open: 0 | 1): Slats {
  const vars = Array.from({ length: count }, (_, i) => `--slat-${i}`);
  const edge = anchor === 'left' ? '0%' : '100%';
  const x = (v: string) => (anchor === 'left' ? `calc(var(${v}) * 100%)` : `calc(100% - var(${v}) * 100%)`);
  const points = [`${edge} 0%`];
  vars.forEach((v, i) => {
    // Sobreposição mínima entre faixas evita fio de luz entre elas durante o movimento.
    const top = i === 0 ? 0 : (i / count) * 100 - 0.05;
    const bottom = ((i + 1) / count) * 100;
    points.push(`${x(v)} ${top}%`, `${x(v)} ${bottom}%`);
  });
  points.push(`${edge} 100%`);
  el.style.clipPath = `polygon(${points.join(', ')})`;
  for (const v of vars) el.style.setProperty(v, String(open));
  return { el, vars };
}

/** Anima as faixas para `to`, com defasagem a partir do centro ou de cima. */
export function slatTween(
  tl: gsap.core.Timeline, s: Slats, to: 0 | 1, at: number,
  { duration = 0.62, each = 0.045, ease = 'power3.inOut', from = 'start' as 'start' | 'center' | 'end' } = {},
) {
  const n = s.vars.length;
  s.vars.forEach((v, i) => {
    const order = from === 'center' ? Math.abs(i - (n - 1) / 2) : from === 'end' ? n - 1 - i : i;
    tl.to(s.el, { [v]: to, duration, ease }, at + order * each);
  });
  const last = from === 'center' ? Math.ceil((n - 1) / 2) : n - 1;
  return at + last * each + duration;
}
