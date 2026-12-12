import { gsap } from 'gsap';
import type { Action } from './input';

export interface StepDef {
  id: string;
  scene: string;
  cue: string;
  notes?: string;
  video?: VideoGate;
}

export interface VideoGate {
  el: HTMLVideoElement;
  show(mode: 'waiting' | 'playing' | 'ended' | 'hidden' | 'unavailable'): void;
}

export type VideoMode = 'pronto' | 'tocando' | 'pausado' | 'terminado' | 'indisponível';

export interface DirectorState {
  index: number;
  total: number;
  steps: Pick<StepDef, 'id' | 'scene' | 'cue' | 'notes'>[];
  busy: boolean;
  blackout: boolean;
  paused: boolean;
  video: VideoMode | null;
  notice: string | null;
  startedAt: number | null;
  /** Etapa cuja composição ainda está saindo (durante uma transição), ou `null`. */
  leaving: string | null;
}

interface Transition {
  anim: gsap.core.Animation;
  from: number;
  to: number;
  dir: 1 | -1;
  /** Estado da mídia na etapa de origem: restaurado se a transição mudar de sentido no meio. */
  origin: VideoMode | null;
}

const STORAGE_KEY = 'jup-valor-ti:etapa';
const SETTLE_MS = 280;
/**
 * Intervalo morto antes e depois de cada rótulo. Nenhuma animação começa nem termina exatamente
 * no instante de uma etapa: assim o estado de cada etapa não depende do sentido em que o GSAP
 * chega a ele (entrada direta, avanço e retorno chegam ao mesmo quadro).
 */
const PAD = 0.08;
/** Comando repetido no mesmo sentido: a transição corrente acelera e termina neste tempo, sem salto. */
const HURRY = 0.3;

/**
 * Duração do retorno. O retorno percorre a mesma coreografia da ida, quadro a quadro, ao contrário:
 * cada linha refaz o caminho inverso, cada máscara recua pela mesma borda, cada número acompanha o
 * seu desenho. Só o andamento muda: um pouco mais curto que a ida e limitado nos trechos longos
 * (o mapa), sem deixar de mostrar cada passo.
 */
function backDuration(span: number) {
  return Math.max(Math.min(span, 0.3), Math.min(span * 0.8, 1.0 + span * 0.35));
}

export class Director {
  readonly tl = gsap.timeline({ paused: true, defaults: { lazy: false } });
  readonly steps: StepDef[] = [];
  /** Identificadores de rodadas anteriores que continuam aceitos em `?etapa=`. */
  readonly aliases = new Map<string, string>();
  private index = 0;
  private transition: Transition | null = null;
  private settledAt = -Infinity;
  private blackout = false;
  private paused = false;
  private video: VideoMode | null = null;
  private playbackRequest = 0;
  private resumeAfterBlackout = false;
  private notice: string | null = null;
  private startedAt: number | null = null;
  private subscribers: ((s: DirectorState) => void)[] = [];
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  log: (msg: string) => void = () => {};

  constructor() {
    this.tl.to({}, { duration: PAD });
  }

  step(def: StepDef, build?: (tl: gsap.core.Timeline) => void) {
    if (this.steps.some((s) => s.id === def.id)) throw new Error(`Etapa duplicada: ${def.id}`);
    if (build) {
      build(this.tl);
      this.tl.to({}, { duration: PAD });
    }
    this.tl.addLabel(def.id);
    this.tl.to({}, { duration: PAD });
    this.steps.push(def);
  }

  start() {
    const params = new URLSearchParams(location.search);
    const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const resume = !params.has('reset') && (visit?.type === 'reload' || params.has('retomar'));
    let wanted = params.get('etapa') ?? (resume ? localStorage.getItem(STORAGE_KEY) : null);
    if (wanted && this.aliases.has(wanted)) wanted = this.aliases.get(wanted)!;
    this.jump(Math.max(0, this.steps.findIndex((step) => step.id === wanted)));
    this.settledAt = -Infinity;
  }

  subscribe(fn: (s: DirectorState) => void) {
    this.subscribers.push(fn);
    fn(this.state());
  }

  handle(action: Action) {
    if (this.blackout && (action === 'next' || action === 'back')) return this.setBlackout(false);
    switch (action) {
      case 'next': return this.next();
      case 'back': return this.back();
      case 'blackout': return this.setBlackout(!this.blackout);
      case 'pause': return this.togglePause();
      case 'skip': return this.skipVideo();
      case 'reset':
        this.startedAt = null;
        return this.jump(0);
    }
  }

  report(message: string) {
    this.notice = message;
    this.log(message);
    this.publish();
  }

  private get held() {
    return this.paused || this.blackout;
  }

  /**
   * Durante uma transição, o comando no mesmo sentido só acelera a transição corrente até o fim;
   * o comando no sentido oposto a faz voltar, a partir do quadro em que está, até a etapa de origem.
   * Nunca enfileira etapas.
   */
  private next() {
    if (this.paused) return this.togglePause();
    const t = this.transition;
    if (t) return t.dir === 1 ? this.hurry(t) : this.turn(t);
    if (performance.now() - this.settledAt < SETTLE_MS) return;
    const current = this.steps[this.index];
    if (current.video) {
      if (this.video === 'pronto' || this.video === 'pausado') return this.playVideo(current.video);
      if (this.video === 'tocando') return this.log('Avanço ignorado durante o filme');
    }
    if (this.index >= this.steps.length - 1) return;
    this.startedAt ??= Date.now();
    this.go(this.index + 1);
  }

  private back() {
    const t = this.transition;
    if (t) return t.dir === -1 ? this.hurry(t) : this.turn(t);
    if (performance.now() - this.settledAt < SETTLE_MS) return;
    const current = this.steps[this.index];
    if (current.video && this.video === 'tocando') return this.pauseVideo(current.video);
    if (!this.index) return;
    this.go(this.index - 1);
  }

  private go(to: number) {
    const from = this.index;
    const origin = this.video;
    this.leave(from, to);
    this.travel(from, to, origin);
  }

  /** Saída de uma etapa: interrompe a mídia que pertence a ela e prepara a de destino. */
  private leave(from: number, to: number) {
    const source = this.steps[from];
    const target = this.steps[to];
    this.notice = null;
    // A mídia para, mas continua no quadro: a composição de destino a cobre durante a transição.
    if (source.video) this.stopMedia(source.video);
    this.index = to;
    this.video = target.video ? 'pronto' : null;
    // No retorno, o filme reaparece no último quadro, em espera. Nunca é reproduzido ao contrário.
    if (target.video && to < from) this.finishVideo(target.video);
    // Na ida, o quadro do filme entra parado no primeiro quadro. A reprodução começa quando a
    // transição termina (ou quando um avanço a conclui): a primeira fala nunca corre escondida.
    if (target.video && to > from) target.video.show('waiting');
  }

  /**
   * Percorre a linha do tempo até a etapa `to`, no sentido que for, a partir do quadro atual.
   * Ida e volta são a mesma coreografia: a volta é a ida percorrida ao contrário.
   */
  private travel(from: number, to: number, origin: VideoMode | null, turning = false) {
    const dir = to > from ? 1 : -1;
    const id = this.steps[to].id;
    const span = Math.abs(this.tl.labels[id] - this.tl.time());
    if (this.held || this.reducedMotion.matches || span < 0.02) return this.settle(to, from);
    const anim = this.tl.tweenTo(id, {
      duration: dir === 1 ? span : backDuration(span),
      // Ao mudar de sentido no meio, o movimento desacelera e só então volta: sem tranco.
      ease: turning ? 'sine.inOut' : 'none',
      onComplete: () => this.complete(from, to),
    });
    this.transition = { anim, from, to, dir, origin };
    this.publish();
  }

  /** Mesmo sentido durante a transição: termina em `HURRY` segundos, no mesmo caminho. */
  private hurry(t: Transition) {
    const left = (t.anim.duration() - t.anim.time()) / t.anim.timeScale();
    this.log(`${t.dir === 1 ? 'Avanço' : 'Retorno'} durante a transição: conclui a etapa em curso`);
    if (left > HURRY) t.anim.timeScale((t.anim.timeScale() * left) / HURRY);
  }

  /** Sentido oposto durante a transição: a mesma coreografia volta até a etapa de origem. */
  private turn(t: Transition) {
    this.log(`${t.dir === 1 ? 'Retorno' : 'Avanço'} durante a transição: volta à etapa ${this.steps[t.from].id}`);
    t.anim.kill();
    this.transition = null;
    const from = t.to;
    const to = t.from;
    const left = this.steps[from];
    const back = this.steps[to];
    const current = this.video;
    this.notice = null;
    if (left.video) this.stopMedia(left.video);
    this.index = to;
    this.video = t.origin;
    if (back.video) this.present(back.video, t.origin);
    this.travel(from, to, current, true);
  }

  /** Mostra o filme no estado em que ele estava quando a etapa foi deixada. */
  private present(gate: VideoGate, mode: VideoMode | null) {
    if (mode === 'terminado') gate.show('ended');
    else if (mode === 'indisponível') gate.show('unavailable');
    else if (mode === 'pausado') gate.show('playing');
    else gate.show('waiting');
  }

  /** Aplica a etapa sem animação (pausa, tela preta ou movimento reduzido). */
  private settle(to: number, from = this.index) {
    this.tl.seek(this.steps[to].id, false);
    this.complete(from, to);
  }

  private complete(from: number, to: number) {
    this.transition = null;
    const source = this.steps[from];
    const target = this.steps[to];
    if (source.video && from !== to) this.hideMedia(source.video);
    if (target.video && to > from && this.video === 'pronto') this.playVideo(target.video, false);
    this.arrive();
  }

  private arrive() {
    this.settledAt = performance.now();
    localStorage.setItem(STORAGE_KEY, this.steps[this.index].id);
    this.publish();
  }

  jump(index: number) {
    this.transition?.anim.kill();
    this.transition = null;
    for (const { video } of this.steps) {
      if (video) this.hideMedia(video);
    }
    this.paused = false;
    this.setBlackout(false, false);
    this.applyHold();
    this.notice = null;
    this.index = index;
    const step = this.steps[this.index];
    this.video = step.video ? 'pronto' : null;
    this.tl.seek(step.id, false);
    if (step.video) {
      step.video.show('waiting');
      this.notice = 'Pressione avançar para reproduzir o filme desde o início.';
    }
    this.arrive();
  }

  private playVideo(gate: VideoGate, publish = true) {
    const request = ++this.playbackRequest;
    const resumed = this.video === 'pausado';
    const { el } = gate;
    this.notice = null;
    this.video = 'tocando';
    gate.show('playing');
    el.onended = () => {
      // O fim do filme mostra o último quadro em espera. Não autoriza a próxima revelação.
      if (this.steps[this.index].video === gate && this.video === 'tocando') this.finishVideo(gate, true);
    };
    const unavailable = () => {
      if (this.playbackRequest !== request) return;
      this.stopMedia(gate);
      this.video = 'indisponível';
      gate.show('unavailable');
      this.report('O navegador não conseguiu abrir o arquivo do filme. Avançar segue para a Juparanã.');
    };
    el.onerror = unavailable;
    if (!resumed && el.readyState > 0) el.currentTime = 0;
    el.play().catch((err: DOMException) => {
      if (this.playbackRequest !== request) return;
      if (err.name === 'NotAllowedError') {
        this.video = resumed ? 'pausado' : 'pronto';
        if (!resumed) gate.show('waiting');
        this.report('Ative a janela pública e pressione avançar para liberar o áudio do filme.');
      } else if (err.name !== 'AbortError') {
        unavailable();
      }
    });
    if (publish) this.publish();
  }

  private pauseVideo(gate: VideoGate) {
    this.playbackRequest++;
    gate.el.pause();
    this.video = 'pausado';
    this.publish();
  }

  private stopMedia(gate: VideoGate) {
    this.playbackRequest++;
    gate.el.onended = null;
    gate.el.onerror = null;
    gate.el.pause();
  }

  /**
   * Retira o filme do palco e o devolve ao início. Toda entrada pela capa reproduz desde o início:
   * assim o quadro em espera da próxima entrada já é o primeiro, sem troca de imagem ao tocar.
   */
  private hideMedia(gate: VideoGate) {
    this.stopMedia(gate);
    gate.show('hidden');
    if (gate.el.readyState > 0 && gate.el.currentTime !== 0) gate.el.currentTime = 0;
  }

  private finishVideo(gate: VideoGate, publish = false) {
    this.stopMedia(gate);
    this.video = 'terminado';
    gate.show('ended');
    if (publish) this.arrive();
  }

  private skipVideo() {
    const gate = this.steps[this.index].video;
    if (!gate || this.video === 'terminado' || this.transition) return;
    this.notice = null;
    this.finishVideo(gate, true);
  }

  /** P e B congelam toda a animação narrativa (GSAP) e o movimento ambiente (CSS). */
  private applyHold() {
    if (this.held) gsap.globalTimeline.pause();
    else gsap.globalTimeline.resume();
  }

  private togglePause() {
    if (this.blackout) return;
    const gate = this.steps[this.index].video;
    if (gate && !this.transition && this.video === 'tocando') return this.pauseVideo(gate);
    if (gate && !this.transition && this.video === 'pausado') return this.playVideo(gate);
    this.paused = !this.paused;
    this.applyHold();
    this.publish();
  }

  setBlackout(on: boolean, publish = true) {
    const gate = this.steps[this.index].video;
    this.blackout = on;
    document.getElementById('blackout')?.classList.toggle('on', on);
    if (on) {
      this.resumeAfterBlackout = !!gate && this.video === 'tocando';
      if (gate && this.resumeAfterBlackout) this.pauseVideo(gate);
    } else {
      if (publish && gate && this.resumeAfterBlackout) this.playVideo(gate);
      this.resumeAfterBlackout = false;
    }
    this.applyHold();
    if (publish) this.publish();
  }

  state(): DirectorState {
    return {
      index: this.index,
      total: this.steps.length,
      steps: this.steps.map(({ id, scene, cue, notes }) => ({ id, scene, cue, notes })),
      busy: !!this.transition,
      blackout: this.blackout,
      paused: this.paused,
      video: this.video,
      notice: this.notice,
      startedAt: this.startedAt,
      leaving: this.transition ? this.steps[this.transition.from].id : null,
    };
  }

  private publish() {
    const state = this.state();
    for (const fn of this.subscribers) fn(state);
  }
}
