import { gsap } from 'gsap';
import type { Director } from '../core/director';
import { EINSTEIN, TRACOS } from '../data/einstein';
import { FILME } from '../data/filme';
import type { FilmRefs } from './abertura';
import { graphic, scene, svg } from './dom';

/**
 * Ponte entre o filme e as dificuldades: "No meio da dificuldade encontra-se a oportunidade".
 *
 * O quadro do filme se fecha sobre a própria borda inferior e vira a régua em que a frase se
 * apoia; a fonte do filme dá lugar à atribuição, no mesmo lugar. Na passagem seguinte
 * (ver `contexto.ts`), "dificuldade" e "oportunidade" saem da frase e viram os dois grupos do
 * desenho, e a régua se recolhe na origem das trajetórias, levantando as guias da estrutura.
 *
 * Rodada 09: à direita, em escala secundária, o retrato de Einstein em linhas (traço central do
 * desenho em relevo fornecido; ver scripts/gerar-einstein.py). Ele se desenha de baixo para cima
 * junto com a subida da frase e, na passagem seguinte, recolhe com a régua.
 */
export interface FraseRefs {
  layer: HTMLElement;
  /** Palavras que viram os grupos da cena seguinte. */
  dif: HTMLElement;
  opo: HTMLElement;
  /** Trechos da frase que saem antes da passagem. */
  rest: HTMLElement[];
  credit: HTMLElement;
  rule: SVGLineElement;
  /** Traços do retrato; cada um começa na ponta esquerda (`x`) e termina perto de `r`. */
  art: { el: SVGPathElement; x: number; r: number; y: number }[];
}

/** Régua: a borda inferior do quadro do filme. */
export const RULE_Y = FILME.quadro.y + FILME.quadro.h;
const OPEN = 'inset(-20% -4% -30% -4%)';

export function buildFrase(d: Director, stage: HTMLElement, film: FilmRefs): FraseRefs {
  const Q = FILME.quadro;
  const layer = scene(stage, 'quote', `
    <p class="q-text" lang="pt-BR">
      <span class="q-part">No meio da</span>
      <span class="q-part q-key q-dif">dificuldade</span>
      <span class="q-part">encontra-se a</span>
      <span class="q-part q-key q-opo">oportunidade</span>
    </p>
    <p class="q-credit" style="top:${RULE_Y + 26}px;right:${1920 - Q.x - Q.w}px">Albert Einstein</p>`);
  const board = graphic(layer, 'quote-board');
  layer.prepend(board);
  // Retrato em linhas: cada traço com pathLength 100, recolhido por stroke-dashoffset.
  // O intervalo (101) é maior que o traço, para não sobrar ponto de terminação redonda quando recolhido.
  const portrait = svg('g', { class: 'q-art', fill: 'none', stroke: '#2E3A33', 'stroke-width': EINSTEIN.traco, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, board);
  const art = TRACOS.map((t) => ({ ...t, el: svg('path', { d: t.d, pathLength: 100, 'stroke-dasharray': '100 101', 'stroke-dashoffset': 100 }, portrait) }));
  const parts = [...layer.querySelectorAll<HTMLElement>('.q-part')];
  const dif = layer.querySelector<HTMLElement>('.q-dif')!;
  const opo = layer.querySelector<HTMLElement>('.q-opo')!;
  const credit = layer.querySelector<HTMLElement>('.q-credit')!;
  const rule = svg('line', { class: 'q-rule', x1: Q.x, y1: RULE_Y - 1, x2: Q.x + Q.w, y2: RULE_Y - 1, stroke: '#2E3A33', 'stroke-width': 2, opacity: 0 }, board);
  const frame = film.film.querySelector<HTMLElement>('.film-frame')!;

  // Estado inicial explícito (igual ao início de cada entrada).
  gsap.set(frame, { clipPath: 'inset(0px 0px 0px 0px)' });
  gsap.set(parts, { clipPath: 'inset(0 0 100% 0)', y: 40 });
  gsap.set(credit, { autoAlpha: 0, y: 8 });
  gsap.set(art.map((a) => a.el), { attr: { 'stroke-dashoffset': 100 } });

  d.step({
    id: 'frase', scene: 'Ponte', cue: 'No meio da dificuldade encontra-se a oportunidade',
    notes: 'Leia a frase e deixe o silêncio sustentar o momento. O próximo avanço transforma "dificuldade" e "oportunidade" nos dois grupos do desenho do processo. Atribuição popular: a formulação vem do físico John A. Wheeler (Newsweek, 1979), que a listou entre as "regras de trabalho" de Einstein; não há fonte primária do próprio Einstein. Se perguntarem, diga "atribuída a Einstein".',
  }, (tl) => {
    const at = tl.duration();
    // Marcador e fonte do filme saem primeiro, como na saída aprovada.
    tl.to(film.filmMeta, { autoAlpha: 0, duration: 0.25, ease: 'power1.in' }, at);
    tl.set(layer, { visibility: 'visible' }, at);
    // O quadro se fecha sobre a própria borda inferior: a imagem é recortada, nunca deformada.
    tl.to(frame, { clipPath: `inset(${Q.h - 2}px 0px 0px 0px)`, duration: 0.85, ease: 'power3.inOut' }, at + 0.1);
    // A última faixa do quadro vira a régua da frase.
    tl.set(rule, { attr: { opacity: 1 } }, at + 0.95);
    tl.set(film.film, { autoAlpha: 0 }, at + 0.95);
    // A frase sobe a partir da régua, linha a linha, no mesmo recorte dos números do clímax.
    tl.to(parts, { clipPath: OPEN, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.12 }, at + 0.8);
    // O retrato nasce junto com a frase: os traços se desenham em sequência, de baixo para cima.
    const rising = [...art].sort((a, b) => b.y - a.y).map((a) => a.el);
    tl.to(rising, { attr: { 'stroke-dashoffset': 0 }, duration: 0.5, ease: 'power1.inOut', stagger: { amount: 0.7 } }, at + 0.95);
    // A atribuição ocupa o lugar da fonte do filme.
    tl.to(credit, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, at + 1.55);
  });

  return { layer, dif, opo, rest: parts.filter((p) => !p.classList.contains('q-key')), credit, rule, art };
}
