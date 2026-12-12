# Handoff · Rodada 07 · Animações reversíveis

Data: 11/12/2026. Escopo: só o movimento de retorno. Direção visual, textos, tipografia e estrutura não mudaram.

## O problema

Todo Back usava o mesmo recurso. Um véu marfim cobria o palco, o estado da etapa anterior era aplicado de uma vez (`seek`) e o véu saía. O retorno parecia a restauração de uma fotografia. Nenhuma etapa usava o modo `reverse`, que existia no diretor mas ficava desligado.

## A solução

A linha do tempo mestre já era determinística: cada etapa é um rótulo e cada passagem é um trecho de tweens puros. Por isso o Back passou a percorrer o mesmo trecho ao contrário.

- **Retorno.** `tweenTo` do rótulo anterior, com tempo linear. É a mesma coreografia da ida, quadro a quadro, ao contrário:
  - linhas refazem o caminho inverso;
  - máscaras recuam pela mesma borda;
  - números acompanham o desenho;
  - o mapa se reconstrói em ordem inversa;
  - os feixes recuperam as proporções.
- **Andamento.** Um pouco mais curto que a ida (`backDuration` em `src/core/director.ts`). Exemplos: 45 min → 6h39 em 1,7 s; território → conciliação em 2,75 s (a ida leva 4,9 s).
- **Inversão no meio.** Back no meio de uma ida, ou Next no meio de uma volta, faz a timeline mudar de sentido a partir do quadro em que está. O movimento desacelera antes de voltar (`sine.inOut`).
- **Mesmo sentido repetido.** Termina a transição corrente em 0,3 s, sem salto. Nunca pula etapa.
- **Margem morta** de 0,08 s antes e depois de cada rótulo. Nenhum `set` cai no instante exato de uma etapa, e o estado final é o mesmo vindo de qualquer sentido.
- **O véu foi removido.** Saíram também `.veil`, `dip()` e a opção `back` das etapas.

## Filme

- Nunca toca ao contrário.
- Na volta para a capa, a mídia para no quadro em que está e a capa recobre o filme pela mesma borda curva.
- Ao ser ocultado, o filme volta ao início. Assim, a próxima entrada mostra o primeiro quadro, sem troca de imagem quando a reprodução começa. Isso corrige um salto que já existia.
- Na inversão de volta ao filme, o estado anterior é restaurado (pausado, terminado ou pronto). Não há reprodução involuntária.

## Encerramento

O movimento lento da panorâmica continua enquanto a composição sai (`data-leaving` no palco). Antes, a escala saltava no primeiro quadro do retorno.

## Pausa e tela preta

Sem mudança. P e B congelam o retorno em curso. Ao retomar, ele conclui. Navegar com P ativo aplica a etapa sem animação, como antes.

## Validação

- **Folhas de quadros** de todas as passagens nos dois sentidos, com o relógio do navegador parado: `.evidencias-local/rodada-07/iter1/quadros/`.
- **Gravações em tempo real:** `ida-e-volta.webm` e `interrupcoes.webm`, com as marcas em `marcas.txt`.
- **Regressão:** a mesma suíte da rodada 06, mais as seções 9 a 11 (retorno animado, inversões, comando repetido, P e B no retorno, filme e apresentador). Resultado final, já com a rodada 08: 234/240, sem nenhuma falha nova.
- **Falhas que já existiam antes desta rodada** (baseline de 163/169, em `.evidencias-local/rodada-07/baseline/`). São do próprio teste, não do palco:
  - sobreposição de caixas de linha nos números grandes;
  - `textContent` sem espaço no `<br>` e em "88,7%Redução".

## Arquivos

- Código: `src/core/director.ts`, `src/main.ts`, `src/styles/show.css`.
- Testes e gravação: `scripts/regressao-navegacao.mjs`, `scripts/gravar-retorno.mjs` (novo).
- Backup anterior: `.evidencias-local/rodada-07/backup-antes/`.
