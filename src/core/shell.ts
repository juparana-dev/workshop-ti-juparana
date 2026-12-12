import type { Director, DirectorState } from './director';
import type { Action, Input, RawEvent } from './input';
import { BINDINGS } from './input';

export const W = 1920;
export const H = 1080;

/** Palco fixo 1920×1080, escalado para caber na tela com letterbox. */
export function fitStage(stage: HTMLElement) {
  const fit = () => {
    const s = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
  };
  addEventListener('resize', fit);
  fit();
}

/**
 * Cursor próprio: o ponteiro do Spotlight (sem Options+) move o cursor do sistema.
 * Escondemos a seta e mostramos um halo discreto que some sozinho. Nada no palco é clicável.
 */
export function haloCursor(el: HTMLElement) {
  let timer = 0;
  addEventListener('pointermove', (e) => {
    el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    el.classList.add('on');
    clearTimeout(timer);
    timer = window.setTimeout(() => el.classList.remove('on'), 1600);
  });
}

export function fullscreen() {
  if (document.fullscreenElement) return document.exitFullscreen();
  return document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => {
    // Chrome: com Keyboard Lock, um Esc acidental não derruba a tela cheia (é preciso segurar Esc).
    (navigator as any).keyboard?.lock?.(['Escape']).catch(() => {});
  });
}

/** Painel de diagnóstico: mostra cada evento bruto e a ação mapeada. */
export function diagnostics(input: Input, director: Director) {
  const panel = document.createElement('aside');
  panel.id = 'diag';
  panel.setAttribute('data-allow-pointer', '');
  panel.innerHTML = `
    <header><strong>Diagnóstico de entrada</strong><span>Shift+D fecha</span></header>
    <p class="diag-state"></p>
    <ol class="diag-log"></ol>
    <details><summary>Mapeamento atual</summary><dl>${BINDINGS.map(
      (b) => `<dt>${b.action}</dt><dd>${b.shift ? 'Shift + ' : ''}${b.keys.map((k) => (k === ' ' ? 'Espaço' : k)).join(' · ')}</dd>`,
    ).join('')}</dl></details>
    <button type="button" class="diag-copy">Copiar registro</button>`;
  document.body.append(panel);
  const log = panel.querySelector('.diag-log')!;
  const stateEl = panel.querySelector('.diag-state')!;
  const lines: string[] = [];
  const add = (r: RawEvent) => {
    const line = `${(r.t / 1000).toFixed(2)}s  ${r.kind}  ${r.detail}  →  ${r.action ?? '—'}${r.note ? `  (${r.note})` : ''}`;
    lines.push(line);
    const li = document.createElement('li');
    li.textContent = line;
    if (r.action) li.className = 'mapped';
    log.prepend(li);
    while (log.children.length > 18) log.lastChild?.remove();
  };
  input.onRaw(add);
  director.log = (msg) => add({ t: performance.now(), kind: 'diretor', detail: msg, action: null });
  director.subscribe((s) => {
    stateEl.textContent = `etapa ${s.index + 1}/${s.total} · ${s.steps[s.index].id}${s.busy ? ' · animando' : ''}${s.video ? ` · vídeo ${s.video}` : ''}${s.paused ? ' · pausado' : ''}${s.blackout ? ' · tela preta' : ''}`;
  });
  panel.querySelector('.diag-copy')!.addEventListener('click', () => navigator.clipboard?.writeText(lines.join('\n')));
  const toggle = (on = !panel.classList.contains('on')) => panel.classList.toggle('on', on);
  if (new URLSearchParams(location.search).has('diag')) toggle(true);
  return toggle;
}

/** Ligação com a janela do apresentador (mesma origem, sem rede). */
export const CHANNEL = 'jup-valor-ti';
export const ACTIVE_STAGE_KEY = 'jup-valor-ti:janela-publica';
export type LinkMsg =
  | { type: 'state'; stage: string; state: DirectorState }
  | { type: 'action'; stage: string; action: Action }
  | { type: 'hello'; stage: string | null };

export function presenterLink(director: Director, input: Input) {
  const id = sessionStorage.getItem(ACTIVE_STAGE_KEY)
    ?? Array.from(crypto.getRandomValues(new Uint32Array(2)), (value) => value.toString(36)).join('-');
  sessionStorage.setItem(ACTIVE_STAGE_KEY, id);
  const bc = new BroadcastChannel(CHANNEL);
  const share = (state = director.state()) => bc.postMessage({ type: 'state', stage: id, state } satisfies LinkMsg);
  const activate = () => {
    localStorage.setItem(ACTIVE_STAGE_KEY, id);
    share();
  };
  localStorage.setItem(ACTIVE_STAGE_KEY, id);
  addEventListener('focus', activate);

  director.subscribe(share);
  bc.onmessage = (e: MessageEvent<LinkMsg>) => {
    const message = e.data;
    if (message.type === 'action' && message.stage === id) input.dispatch(message.action, 'apresentador');
    if (message.type === 'hello' && (message.stage ?? localStorage.getItem(ACTIVE_STAGE_KEY)) === id) share();
  };

  return () => {
    activate();
    window.open(`presenter.html?palco=${id}`, 'jup-apresentador', 'width=1280,height=760');
  };
}
