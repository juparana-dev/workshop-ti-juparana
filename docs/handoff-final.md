# Handoff final · Release v1.0.0

Data: 12/12/2026. A versão local aprovada foi versionada e publicada sem mudança visual ou funcional. Não houve nova rodada de design.

## Endereços

- Repositório (público): https://github.com/juparana-dev/workshop-ti-juparana
- Apresentação: https://juparana-dev.github.io/workshop-ti-juparana/
- Apresentador: https://juparana-dev.github.io/workshop-ti-juparana/presenter.html
- Entrada direta: `…/workshop-ti-juparana/?etapa=<id>`, com diagnóstico em `&diag`.

## O que mudou em relação à versão aprovada

Nada no palco. O bundle publicado é o mesmo do build local aprovado: o mesmo `main-DsDeymaV.js`, com hash de conteúdo idêntico. As mudanças ficaram em infraestrutura, testes e documentação:

- **Publicação:**
  - `.github/workflows/pages.yml`;
  - `scripts/verificar-dist.mjs`, a verificação do artefato;
  - `scripts/comparar-publicacao.mjs`, que faz capturas, a fumaça do CI e a comparação pixel a pixel;
  - `scripts/servir.mjs`, o servidor local sem dependências.
- **Testes** (`scripts/regressao-navegacao.mjs`): as seis falhas antigas eram defeitos do próprio teste, comprovados. Foram corrigidas, sem remover nenhuma verificação:
  - **Quatro "sobreposições" nos números grandes** (14 × unidades, 6h39, 45 min, 88,7%). O teste cruzava as caixas de linha da fonte, que são maiores que os glifos. As capturas mostram folga clara entre número e rótulo. Agora, quando as caixas se cruzam, o teste mede a tinta real: fotografa cada texto isolado e cruza os pixels. O teste negativo confirma que ele ainda pega sobreposição real: o rótulo deslocado sobre "6h39" acusa 37 px de tinta.
  - **Território e tempo D.** O teste comparava `textContent`, que ignora a quebra `<br>` e a separação entre parágrafos ("municípiosdo", "88,7%Redução"). Agora usa `innerText`, que é o texto como aparece.
  - **Cifras financeiras.** As cifras da narrativa removida, usadas para detectar vazamento, saíram do repositório público. Agora vêm de `scripts/local/termos-restritos.json`, só local e fora do Git.
- **Comentários sem efeito no bundle:**
  - `src/data/tempo.ts` deixou de citar o nome da planilha interna;
  - o cabeçalho de `src/data/einstein.ts` foi regenerado pelo próprio gerador, com geometria idêntica.
- **Documentação:**
  - `README.md` operacional;
  - `docs/inventario-assets.md` reescrito para a v1.0.0;
  - histórico das rodadas e versões descontinuadas movidos para `docs/historico/`, só local.

## Conteúdo do repositório público

São 52 arquivos: código, configuração, lockfile, assets aprovados, fontes com licença, malha cartográfica, scripts de geração, testes, documentação e workflow. Fica de fora:

- `node_modules` e `dist`;
- evidências e backups;
- originais em alta resolução;
- o STL do retrato;
- cópias brutas do filme e da malha;
- documentos e handoffs antigos com cifras financeiras;
- prompts;
- a lista local de termos restritos.

Os commits usam o e-mail `noreply` do GitHub.

**Sem licença open source:** todos os direitos reservados. Os terceiros seguem as condições do inventário.

## Autorizações (decisões do solicitante, 12/12/2026)

- **Filme *Fome de Poder*:** distribuição pública autorizada pelo solicitante.
- **Retrato de Einstein:** licença do modelo STL (uso não comercial) e distribuição da geometria derivada confirmadas pelo solicitante. O STL não vai para o repositório.
- **Frase:** mantida "Albert Einstein", como aprovado. A ressalva da atribuição (Wheeler, 1979) está nas notas e no inventário.

## Validação

Todas as checagens rodaram no Chrome, com Playwright. As evidências ficam na cópia local, em `.evidencias-local/release-v1/`, fora do Git.

| Verificação | Onde | Resultado |
|---|---|---|
| GitHub Actions: lockfile, TypeScript, build, artefato, fumaça no subcaminho, deploy | CI | sucesso |
| Arquivos publicados × `dist` local (SHA-256) | Pages | 17/17 idênticos |
| Capturas das 14 etapas em 1920×1080, 2560×1440 e 3840×2160 × baseline local | Pages | 42/42 idênticas (limiar 8/255) |
| Erros de página, falhas de rede, fontes, apresentador | Pages, 3 resoluções | 0 erros, 0 falhas, Montserrat 100–900 e Manrope 200–800 carregadas, apresentador preenchido |
| Regressão completa de navegação | Pages | 251/251 |
| Regressão completa | Vite local e build sob subcaminho local | 251/251 e 251/251 |
| Gravação da ida e volta, das interrupções e da frase | Pages | 0 erros |
| Desempenho, 22 transições de ida e volta | Pages, 1920×1080 | 60 fps, p95 de 16,8 a 16,9 ms, nenhum quadro acima de 50 ms |
| Tela cheia (F), apresentador (Shift+S) no subcaminho, comando pelo apresentador, troca de foco, B e P remotos | Pages, duas janelas | 6/6 |

**Leitura dos números**

- **Mídia cancelada.** As capturas por etapa abrem cada etapa direto pelo endereço. A troca de página cancela 13 cargas de vídeo em andamento, e esses cancelamentos são contados à parte: não são falhas.
- **Quadros intermediários.** As 26 folhas de quadros de transição foram comparadas entre o local e o Pages. A diferença total (313 mil px) é da mesma ordem de um controle local contra local (304 mil px). É a fase do relógio de captura, não diferença de conteúdo. A inspeção visual não mostra sobreposição, salto nem antecipação.
- **Proteção contra toque duplo.** Um comando nos 280 ms seguintes ao fim de uma transição é ignorado de propósito (`SETTLE_MS`), para que o duplo toque do passador não pule etapa. Em teste automatizado, espere esse intervalo entre comandos.

## Contingência local

Pasta `workshop-ti-juparana-contingencia/`, entregue fora do repositório e também em `.zip`:

- `Iniciar.cmd`;
- `apresentacao/`, o mesmo build publicado;
- `servir.mjs`;
- `node.exe` portátil;
- `LEIA-ME.txt`;
- `INVENTARIO-ASSETS.md`.

Dois cliques em `Iniciar.cmd` sobem o servidor em http://127.0.0.1:4173/, sem internet. Testada com o `node.exe` empacotado: 14 de 14 capturas idênticas à baseline.

## Pendências

- **Crédito do autor do modelo STL:** a completar no inventário. A licença foi confirmada pelo solicitante, mas a fonte exata não foi informada.
- **Ensaio presencial:** projetor, resolução real do monitor, passador Logitech e áudio da sala.
- **Visibilidade:** o site e o repositório são públicos, por decisão do solicitante. O GitHub Pages de um repositório público é sempre acessível a qualquer pessoa com o endereço.
