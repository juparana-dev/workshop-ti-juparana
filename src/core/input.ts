/**
 * Camada de abstração de entrada.
 *
 * Logitech Spotlight sem Logi Options+ (plug-and-play):
 *   Next    → keydown ArrowRight (keyCode 39)
 *   Back    → keydown ArrowLeft  (keyCode 37)
 *   Pointer → clique simples = botão esquerdo do mouse; segurar = move o cursor do sistema
 *   Segurar Next/Back → nenhum evento útil sem software
 * Com Logi Options+ os botões podem ser remapeados (ex.: segurar Back = "Blank screen" do próprio
 * Options+, ou um atalho de teclado). Por isso aceitamos as teclas de clickers genéricos também
 * (PageDown/PageUp) e as convenções do PowerPoint (B / . para tela preta).
 *
 * O mapeamento real deve ser confirmado no modo diagnóstico (Shift+D ou ?diag) com o aparelho físico.
 */

export type Action =
  | 'next'
  | 'back'
  | 'blackout'
  | 'pause'
  | 'fullscreen'
  | 'diagnostics'
  | 'presenter'
  | 'skip' // emergência: pular vídeo (somente teclado)
  | 'reset';

interface Binding {
  action: Action;
  keys: string[]; // KeyboardEvent.key
  shift?: boolean;
}

export const BINDINGS: Binding[] = [
  { action: 'next', keys: ['ArrowRight', 'PageDown', 'ArrowDown'] },
  { action: 'back', keys: ['ArrowLeft', 'PageUp', 'ArrowUp'] },
  { action: 'blackout', keys: ['b', 'B', '.', 'w', 'W', ','] },
  { action: 'pause', keys: ['p', 'P', 'k', 'K', ' '] },
  { action: 'fullscreen', keys: ['f', 'F'] },
  { action: 'diagnostics', keys: ['D'], shift: true },
  { action: 'presenter', keys: ['S'], shift: true },
  { action: 'skip', keys: ['ArrowRight'], shift: true },
  { action: 'reset', keys: ['Home'], shift: true },
];

/** Teclas que nunca devem produzir efeito do navegador durante a apresentação. */
const SWALLOW = new Set(['F5', 'Tab', 'Enter', 'Escape', 'Backspace', 'F1', 'F3', 'F6', 'F7', 'F11', 'Home', 'End']);

export interface RawEvent {
  t: number;
  kind: string;
  detail: string;
  action: Action | null;
  note?: string;
}

type Listener = (a: Action) => void;
type RawListener = (e: RawEvent) => void;

/** Intervalo mínimo entre duas ações iguais. Clique duplo acidental vira um só. */
const MIN_INTERVAL_MS = 220;

export class Input {
  private listeners: Listener[] = [];
  private rawListeners: RawListener[] = [];
  private last = new Map<Action, number>();

  constructor(target: Window = window) {
    target.addEventListener('keydown', this.onKey, { capture: true });
    // Pointer do Spotlight = mouse. Nenhum clique, roda ou menu deve navegar nem acionar elementos.
    for (const type of ['pointerdown', 'pointerup', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel'] as const) {
      target.addEventListener(type, this.onPointer, { capture: true, passive: false });
    }
  }

  on(fn: Listener) {
    this.listeners.push(fn);
  }
  onRaw(fn: RawListener) {
    this.rawListeners.push(fn);
  }

  /** Permite injetar ações vindas da janela do apresentador. */
  dispatch(action: Action, origin = 'remote') {
    this.emit(action, { t: performance.now(), kind: origin, detail: action, action });
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const binding = BINDINGS.find((b) => b.keys.includes(e.key) && !!b.shift === e.shiftKey);
    const raw: RawEvent = {
      t: performance.now(),
      kind: 'keydown',
      detail: `key="${e.key}" code=${e.code} keyCode=${e.keyCode} shift=${e.shiftKey} ctrl=${e.ctrlKey} alt=${e.altKey} repeat=${e.repeat}`,
      action: binding?.action ?? null,
    };
    if (binding || SWALLOW.has(e.key)) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!binding) return this.raw(raw);
    if (e.repeat) return this.raw({ ...raw, action: null, note: 'repetição ignorada' });
    this.emit(binding.action, raw);
  };

  private onPointer = (e: Event) => {
    const me = e as MouseEvent;
    // Controles explícitos (painel diagnóstico, apresentador) podem receber clique.
    const el = e.target as Element | null;
    if (el?.closest?.('[data-allow-pointer]')) return;
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    if (e.type === 'pointerdown' || e.type === 'wheel' || e.type === 'contextmenu') {
      this.raw({
        t: performance.now(),
        kind: e.type,
        detail: `button=${me.button ?? '-'} x=${Math.round(me.clientX)} y=${Math.round(me.clientY)}`,
        action: null,
        note: 'ignorado: ponteiro não navega',
      });
    }
  };

  private emit(action: Action, raw: RawEvent) {
    const now = performance.now();
    const prev = this.last.get(action) ?? -Infinity;
    if (now - prev < MIN_INTERVAL_MS) return this.raw({ ...raw, note: `ignorado: < ${MIN_INTERVAL_MS} ms` });
    this.last.set(action, now);
    this.raw(raw);
    for (const l of this.listeners) l(action);
  }

  private raw(r: RawEvent) {
    for (const l of this.rawListeners) l(r);
  }
}
