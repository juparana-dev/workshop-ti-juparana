import { gsap } from 'gsap';
import type { Director } from '../core/director';
import type { OperacaoRefs } from './operacao';
import { CUT, lineY } from './operacao';
import { scene, slats, slatTween } from './dom';

/**
 * Encerramento aprovado (fotografia, marca e composição preservadas). A passagem vem do clímax:
 * o feixe verde e o dourado atravessam o quadro de ponta a ponta e as faixas da fotografia
 * entram na mesma direção horizontal.
 */
export function buildEncerramento(d: Director, stage: HTMLElement, op: OperacaoRefs) {
  const close = scene(stage, 'close', `
    <div class="close-photo"><div class="close-photo-img"></div></div>
    <img class="close-logo" src="brand/logo-jup.svg" alt="Juparanã" width="520" height="105">`);
  const closeSlats = slats(close, 9, 'right', 0);
  const closeLogo = close.querySelector<HTMLElement>('.close-logo')!;
  const closePhoto = close.querySelector<HTMLElement>('.close-photo')!;
  gsap.set(closeLogo, { autoAlpha: 0, y: 24 });
  // A panorâmica desce como um horizonte e pousa; a marca entra no campo claro abaixo.
  gsap.set(closePhoto, { clipPath: 'inset(0 0 100% 0)' });

  d.step({
    id: 'm6', scene: 'Encerramento', cue: 'Fotografia e marca',
    notes: 'Encerramento sem texto adicional. Deixe a tela estável enquanto conclui a fala.',
  }, (tl) => {
    const at = tl.duration();
    // Números, cotas e referências saem; as linhas verdes e douradas seguem até as bordas.
    tl.to(op.outgoing, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' }, at);
    op.green.forEach((l, j) => tl.to(l, {
      attr: { d: `M-20 ${lineY(j)}H${CUT.toFixed(1)}M${CUT.toFixed(1)} ${lineY(j)}H${CUT.toFixed(1)}M${CUT.toFixed(1)} ${lineY(j)}H${CUT.toFixed(1)}` },
      duration: 0.7, ease: 'power2.inOut',
    }, at + 0.15 + j * 0.03));
    op.gold.forEach((l, j) => tl.to(l, { attr: { d: `M${(CUT + 6).toFixed(1)} ${lineY(j)}H1940` }, duration: 0.7, ease: 'power2.inOut' }, at + 0.15 + j * 0.03));
    tl.set(close, { visibility: 'visible' }, at + 0.55);
    const open = slatTween(tl, closeSlats, 1, at + 0.55, { duration: 0.75, each: 0.04 });
    tl.set(op.layer, { visibility: 'hidden' }, open);
    tl.to(closePhoto, { clipPath: 'inset(0 0 0% 0)', duration: 1.3, ease: 'power3.inOut' }, at + 0.9);
    tl.to(closeLogo, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'power3.out' }, at + 1.45);
  });
}
