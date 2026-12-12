import './styles/show.css';
import { Director } from './core/director';
import { Input } from './core/input';
import { diagnostics, fitStage, fullscreen, haloCursor, presenterLink } from './core/shell';
import { buildAbertura } from './scenes/abertura';
import { buildConciliacao } from './scenes/conciliacao';
import { buildContexto } from './scenes/contexto';
import { buildEncerramento } from './scenes/encerramento';
import { buildFrase } from './scenes/frase';
import { buildOperacao } from './scenes/operacao';

/**
 * Identificadores de rodadas anteriores que deixaram de existir e seguem aceitos em `?etapa=`.
 * As etapas financeiras (m4, m5-1, m5-2) saíram da sequência na rodada 06: levam ao clímax de tempo
 * ou ao encerramento, nunca a um valor.
 */
const ALIASES: Record<string, string> = {
  m3: 'm2', 'm3-cruzar': 'm2-cruzar', 'm3-revisar': 'm2-revisar',
  'm3-1': 'tempo-manual', 'm3-2': 'tempo-auto', 'm3-3': 'tempo-reducao', 'm3-4': 'tempo-reducao',
  'm4-0': 'tempo-manual', 'm4-1': 'tempo-manual', 'm4-2': 'tempo-auto', 'm4-3': 'tempo-reducao', 'm4-4': 'tempo-reducao',
  m4: 'tempo-reducao', 'm5-1': 'm6', 'm5-2': 'm6', 'm6-1': 'm6', 'm6-composicao': 'm6', 'm6-2': 'm6',
};

function decode(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
}

/** Primeiro quadro do filme decodificado antes de liberar a capa (com limite, para não prender o palco). */
function firstFrame(video: HTMLVideoElement) {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve();
  return new Promise<void>((done) => {
    video.addEventListener('loadeddata', () => done(), { once: true });
    video.addEventListener('error', () => done(), { once: true });
    setTimeout(done, 6000);
  });
}

async function boot() {
  const stage = document.getElementById('stage')!;
  fitStage(stage);
  haloCursor(document.getElementById('cursor')!);
  const director = new Director();
  const film = buildAbertura(director, stage);
  const quote = buildFrase(director, stage, film);
  const context = buildContexto(director, stage, quote);
  const conciliation = buildConciliacao(director, stage, context);
  const operation = buildOperacao(director, stage, conciliation);
  buildEncerramento(director, stage, operation);
  for (const [old, now] of Object.entries(ALIASES)) {
    if (!director.steps.some((s) => s.id === old)) director.aliases.set(old, now);
  }

  const input = new Input();
  const toggleDiag = diagnostics(input, director);
  const openPresenter = presenterLink(director, input);
  director.subscribe((state) => {
    stage.dataset.step = state.steps[state.index].id;
    stage.dataset.hold = String(state.paused || state.blackout);
    // Composição que ainda está saindo: seu movimento ambiente continua até ela deixar o palco.
    if (state.leaving) stage.dataset.leaving = state.leaving;
    else delete stage.dataset.leaving;
  });
  input.on((action) => {
    if (action === 'fullscreen') {
      void fullscreen().catch(() => director.report('Para entrar em tela cheia, pressione F na janela pública.'));
      return;
    }
    if (action === 'diagnostics') return void toggleDiag();
    if (action === 'presenter') return openPresenter();
    director.handle(action);
  });
  // Fontes e fotografias prontas antes de qualquer medida ou animação.
  await Promise.all([
    document.fonts.load('600 112px Montserrat'),
    document.fonts.load('700 228px Montserrat'),
    document.fonts.load('700 120px Manrope'),
    document.fonts.load('600 24px Manrope'),
    decode('photo/capa-3840.webp'),
    decode('video/fome-de-poder-ultimo-quadro.jpg'),
    firstFrame(stage.querySelector('video')!),
    decode('photo/juparana-noite-larga.webp'),
    decode('brand/logo-jup.svg'),
  ]);
  director.start();
  document.body.classList.add('ready');
}
boot().catch((err) => {
  const error = document.createElement('pre');
  error.className = 'fatal';
  error.textContent = String(err);
  document.body.replaceChildren(error);
  throw err;
});
