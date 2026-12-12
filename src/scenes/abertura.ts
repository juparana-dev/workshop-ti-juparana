import { gsap } from 'gsap';
import type { Director, VideoGate } from '../core/director';
import { CAPITULOS, FILME, RESUMO_CAPITULOS, capituloEm } from '../data/filme';
import { curveTween, scene } from './dom';

export interface FilmRefs {
  /** Camada do filme (quadro, marcador e fonte). */
  film: HTMLElement;
  /** Marcador do recorte e fonte: saem antes da cena seguinte. */
  filmMeta: HTMLElement;
}

export function buildAbertura(d: Director, stage: HTMLElement): FilmRefs {
  // ── Filme ────────────────────────────────────────────────────────────────
  // O filme fica num quadro do sistema: campo claro, margens da apresentação e duas faixas de
  // apoio. Marcador do recorte acima e fonte abaixo, alinhados à borda direita do quadro.
  const Q = FILME.quadro;
  const k = Q.w / FILME.arquivo.w;
  const media = `width:${Q.w}px;height:${FILME.arquivo.h * k}px;top:${-FILME.util.y * k}px`;
  const film = scene(stage, 'film-layer', `
    <div class="film-frame" style="left:${Q.x}px;top:${Q.y}px;width:${Q.w}px;height:${Q.h}px">
      <video class="film" playsinline preload="auto" src="${FILME.src}" style="${media}"></video>
      <img class="film-still" src="${FILME.quadroFinal}" alt="" fetchpriority="high" style="${media}">
      <p class="film-error">Filme indisponível</p>
    </div>
    <div class="film-meta">
      <p class="film-chapter" style="top:${Q.y - 62}px;right:${1920 - Q.x - Q.w}px"><span class="ch-num"></span> <span class="ch-name"></span></p>
      <p class="film-source" style="top:${Q.y + Q.h + 26}px;right:${1920 - Q.x - Q.w}px">${FILME.fonte}</p>
    </div>`);
  const el = film.querySelector('video')!;
  const filmMeta = film.querySelector<HTMLElement>('.film-meta')!;
  const chapter = film.querySelector<HTMLElement>('.film-chapter')!;
  const chNum = chapter.querySelector<HTMLElement>('.ch-num')!;
  const chName = chapter.querySelector<HTMLElement>('.ch-name')!;

  // Capítulo ativo: depende só do tempo efetivo da mídia (e do quadro final em espera).
  let filmMode = 'hidden';
  let shown = -1;
  let swap = 0;
  const syncChapter = () => {
    const i = filmMode === 'ended' ? CAPITULOS.length - 1 : capituloEm(el.currentTime);
    if (i === shown) return;
    const animate = shown >= 0 && filmMode === 'playing' && !el.seeking;
    shown = i;
    chapter.dataset.capitulo = String(i + 1);
    const apply = () => {
      chNum.textContent = CAPITULOS[i].numero;
      chName.textContent = CAPITULOS[i].nome;
      chapter.classList.remove('swap');
    };
    clearTimeout(swap);
    if (!animate) return apply();
    chapter.classList.add('swap');
    swap = window.setTimeout(apply, 240);
  };
  for (const type of ['timeupdate', 'seeked', 'seeking', 'loadedmetadata', 'emptied', 'play', 'pause']) {
    el.addEventListener(type, syncChapter);
  }
  const video: VideoGate = {
    el,
    show(mode) {
      filmMode = mode;
      film.dataset.mode = mode;
      if (mode === 'hidden') film.setAttribute('aria-hidden', 'true');
      else film.removeAttribute('aria-hidden');
      syncChapter();
    },
  };
  video.show('hidden');

  // ── Capa ─────────────────────────────────────────────────────────────────
  // Três camadas independentes: imagem aprovada, SVG oficial completo (com o slogan) e título.
  const cover = scene(stage, 'cover', `
    <div class="cover-bg"></div>
    <img class="cover-logo" src="brand/logo-jup.svg" alt="Juparanã" width="360" height="73">
    <h1 class="cover-title"><span class="ct-lead">Tecnologia que</span> <span class="ct-verb">transforma</span> <span class="ct-noun">processos</span></h1>`);
  const coverLogo = cover.querySelector<HTMLElement>('.cover-logo')!;
  const coverTitle = cover.querySelector<HTMLElement>('.cover-title')!;

  gsap.set(filmMeta, { autoAlpha: 0 });

  // ── Etapas ───────────────────────────────────────────────────────────────
  d.step({
    id: 'inicio', scene: 'Capa', cue: 'Capa em espera',
    notes: 'A capa fica em espera enquanto o público se acomoda. F na janela pública alterna a tela cheia. O primeiro avanço abre o quadro do filme; a reprodução, com áudio, começa quando o quadro está inteiro na tela. Shift+S abre esta janela vinculada.',
  });

  d.step({
    id: 'm1-video', scene: 'Filme', cue: 'Fome de Poder · a cena da quadra',
    notes: `${FILME.referencia}. Recortes de 78,4 s, em reprodução contínua: ${RESUMO_CAPITULOS}. O marcador acompanha o tempo do filme. Ao terminar, o último quadro fica em espera. P ou Back pausam; P ou avançar retomam. Se o navegador bloquear o áudio, ative a janela pública e avance de novo.`,
    video,
  }, (tl) => {
    const at = tl.duration();
    // Marca e título saem curtos; a máscara curva leva ao campo claro do filme.
    tl.to([coverTitle, coverLogo], { autoAlpha: 0, x: -16, duration: 0.3, ease: 'power2.in', stagger: 0.04 }, at);
    const end = curveTween(tl, cover, 'right', at + 0.12);
    tl.to(filmMeta, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, end - 0.3);
    tl.set(cover, { visibility: 'hidden' }, end);
  });

  return { film, filmMeta };
}
