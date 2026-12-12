# Workshop de TI · Juparanã

Apresentação do workshop "Valor da TI". É um palco de 1920 × 1080 com 14 etapas, animações reversíveis e modo apresentador. Feita com Vite, TypeScript e GSAP, com publicação estática.

- Apresentação: https://juparana-dev.github.io/workshop-ti-juparana/
- Apresentador: https://juparana-dev.github.io/workshop-ti-juparana/presenter.html

> **Sem licença open source.** Todos os direitos reservados à Juparanã. Materiais de terceiros (filme, retrato, fontes, malha) seguem as condições de [`docs/inventario-assets.md`](docs/inventario-assets.md) e não podem ser reutilizados fora desta apresentação.

## Sequência

| # | Etapa (`?etapa=`) | Conteúdo |
| --- | --- | --- |
| 1 | `inicio` | Capa |
| 2 | `m1-video` | Filme (três recortes) |
| 3 | `frase` | Frase e retrato de Einstein |
| 4–6 | `contexto-1`, `contexto-2`, `contexto-3` | Dificuldades, oportunidades, processo e validação |
| 7–9 | `m2`, `m2-cruzar`, `m2-revisar` | Conciliação Fiscal |
| 10 | `territorio` | Mapa das unidades |
| 11–13 | `tempo-manual`, `tempo-auto`, `tempo-reducao` | Clímax do tempo |
| 14 | `m6` | Encerramento |

Entrada direta: acrescente `?etapa=<id>` ao endereço, por exemplo `…/workshop-ti-juparana/?etapa=territorio`. Para ver o painel de diagnóstico, acrescente `&diag` ou use **Shift+D**.

## Controles

| Ação | Teclado | Passador Logitech |
| --- | --- | --- |
| Avançar | → · ↓ · Page Down | botão avançar |
| Voltar (animação reversa) | ← · ↑ · Page Up | botão voltar |
| Tela preta | B · . · W · , | botão de tela preta |
| Pausar / retomar (inclui o filme) | P · K · Espaço | — |
| Tela cheia | F | — |
| Pular o filme (emergência) | Shift+→ | — |
| Abrir o apresentador | Shift+S | — |
| Voltar à capa | Shift+Home | — |

- **Proteção do passador:** F5, Esc, Tab, Enter, Backspace, F11, Home e End não recarregam nem saem da página.
- **Mesmo comando no meio de uma transição:** a transição termina sem pular etapa.
- **Comando contrário no meio de uma transição:** o movimento inverte dali mesmo.
- **Filme:** nunca toca sozinho nem ao contrário.

## Dois monitores e modo apresentador

1. Abra a apresentação no navegador (Chrome ou Edge) e arraste a janela para o projetor.
2. Clique no palco e pressione **F** para tela cheia.
3. Pressione **Shift+S**. A janela do apresentador abre e mostra a etapa, as notas, o cronômetro e a próxima etapa. Leve essa janela para o notebook.
4. Antes de usar o passador, clique uma vez no palco: o foco do teclado precisa estar nele. O apresentador também comanda o palco pelos próprios botões e teclas.

As duas janelas se sincronizam pelo próprio navegador, sem rede, e precisam ser do mesmo endereço e do mesmo navegador.

## Executar localmente

Requer Node 22 ou mais recente.

```
npm ci
npm run dev          # desenvolvimento em http://127.0.0.1:5190/
npm run build        # TypeScript + build de produção em dist/
npm run servir       # serve dist/ em http://127.0.0.1:4173/, sem internet
npm run verificar    # verifica o artefato (caminhos, recursos, conteúdo)
```

## Contingência do workshop (sem internet)

A apresentação não depende do GitHub Pages nem de conexão.

1. Use a pasta de contingência entregue com a release: `Iniciar.cmd` + `apresentacao/` + `node.exe`.
2. Dê dois cliques em `Iniciar.cmd`. O servidor local sobe e o navegador abre em http://127.0.0.1:4173/.
3. Sem a pasta, pelo repositório: `npm ci && npm run build && npm run servir`.

O servidor local responde com Range, então o filme pode ser buscado e retomado.

**Abrir `index.html` direto do disco (`file://`) não funciona:** o navegador bloqueia módulos JavaScript nesse caso. Use sempre o servidor local.

### Recuperação durante a apresentação

| Sintoma | O que fazer |
| --- | --- |
| Passador não responde | Clique uma vez no palco, para devolver o foco ao navegador. |
| Etapa errada ou estado estranho | Recarregue com a etapa na URL (`?etapa=<id>`). Ou use Shift+Home para voltar à capa e avançar. |
| Filme não toca | P retoma. Shift+→ pula o filme e segue para a frase. |
| Apresentador dessincronizado | Feche a janela e abra de novo com Shift+S, a partir do palco. |
| Sem internet | Use a contingência local acima. |
| Tela preta acidental | B de novo. |

## Publicação

- **Workflow:** [`.github/workflows/pages.yml`](.github/workflows/pages.yml) roda a cada push na `main`, nesta ordem:
  1. `npm ci`;
  2. `tsc --noEmit`;
  3. build;
  4. verificação do artefato (`scripts/verificar-dist.mjs`);
  5. teste de fumaça no mesmo subcaminho do Pages (`scripts/comparar-publicacao.mjs capturar`);
  6. deploy pelas actions oficiais do GitHub Pages.
- **Caminhos:** o build usa caminhos relativos (`base: './'`), então funciona no subcaminho do repositório, em servidor local e em qualquer pasta.

## Testes e ferramentas

| Script | Uso |
| --- | --- |
| `scripts/regressao-navegacao.mjs` | Regressão completa: estados, avanço e retorno, inversões, filme, P/B, apresentador, frase e retrato. `JUP_PREVIEW_URL=<url> node scripts/regressao-navegacao.mjs` |
| `scripts/comparar-publicacao.mjs` | Captura as 14 etapas em 1920, 2560 e 3840 e compara duas publicações pixel a pixel |
| `scripts/gravar-retorno.mjs` | Grava o percurso de ida e volta e gera folhas de quadros intermediários |
| `scripts/capturar-estados.mjs` | Capturas 1920 × 1080 por entrada direta |
| `scripts/gerar-territorio.py`, `scripts/gerar-einstein.py` | Geram `src/data/territorio.ts` e `src/data/einstein.ts` a partir das fontes originais (fora do repositório) |

Os scripts de navegador usam o `playwright-core` (`JUP_PLAYWRIGHT_MODULE=<caminho ou nome do módulo>`) com o Chrome instalado.

## Documentação

- [`docs/handoff-final.md`](docs/handoff-final.md): release v1.0.0.
- [`docs/inventario-assets.md`](docs/inventario-assets.md): origem, créditos e condições.
- `docs/handoff-rodada-07.md` a `09`: animações reversíveis, frase e retrato.
