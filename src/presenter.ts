import './styles/presenter.css';
import type { DirectorState } from './core/director';
import { Input } from './core/input';
import { ACTIVE_STAGE_KEY, CHANNEL, type LinkMsg } from './core/shell';

/**
 * Janela do apresentador (tela do notebook). Mostra etapa atual, próxima etapa, progresso e tempo.
 * O Spotlight funciona com qualquer uma das duas janelas em foco: aqui os comandos são repassados
 * à janela pública, que é a única dona do estado.
 */
const root = document.getElementById('presenter')!;
const bc = new BroadcastChannel(CHANNEL);
const input = new Input();
const explicitStage = new URLSearchParams(location.search).get('palco');
const activeStage = () => explicitStage ?? localStorage.getItem(ACTIVE_STAGE_KEY);
input.on((action) => {
  const stage = activeStage();
  if (stage) bc.postMessage({ type: 'action', action, stage } satisfies LinkMsg);
});

let state: DirectorState | null = null;
bc.onmessage = (e: MessageEvent<LinkMsg>) => {
  if (e.data.type === 'state' && e.data.stage === activeStage()) {
    state = e.data.state;
    render();
  }
};
bc.postMessage({ type: 'hello', stage: activeStage() } satisfies LinkMsg);

const LIMIT_S = 5 * 60;

function render() {
  if (!state) return;
  const cur = state.steps[state.index];
  const nxt = state.steps[state.index + 1];
  const flags = [
    state.busy && 'animando',
    state.video && `vídeo ${state.video}`,
    state.paused && 'pausado',
    state.blackout && 'tela preta',
  ].filter(Boolean);
  root.innerHTML = `
    <section class="now">
      <p class="position">Etapa ${state.index + 1} de ${state.total}</p>
      <p class="scene">${cur.scene}</p>
      <h1>${cur.cue}</h1>
      ${cur.notes ? `<p class="notes">${cur.notes}</p>` : ''}
      <p class="flags">${flags.join(' · ') || '&nbsp;'}</p>
      ${state.notice ? `<p class="notice">${state.notice}</p>` : ''}
    </section>
    <section class="next">
      <p class="scene">Próxima${nxt ? ` · ${nxt.scene}` : ''}</p>
      <h2>${nxt ? nxt.cue : 'Fim'}</h2>
    </section>
    <footer>
      <ol class="track">${state.steps
        .map((s, i) => `<li class="${i < state!.index ? 'done' : i === state!.index ? 'cur' : ''}" title="${s.id}"></li>`)
        .join('')}</ol>
      <p class="clock" id="clock"></p>
      <p class="keys">Setas, PageUp e PageDown · B tela preta · P pausa · F tela cheia na janela pública</p>
    </footer>`;
  tick();
}

function tick() {
  const el = document.getElementById('clock');
  if (!el || !state) return;
  const s = state.startedAt ? Math.floor((Date.now() - state.startedAt) / 1000) : 0;
  el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} de 5:00`;
  el.classList.toggle('over', s > LIMIT_S);
}
setInterval(tick, 500);
