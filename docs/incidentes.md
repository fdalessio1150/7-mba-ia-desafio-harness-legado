# Registro de incidentes

Erros reais cometidos por agentes durante a instalação do harness. Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o commit dessa mudança.

## 1. Reinício da API e do worker deixou processos órfãos

- **Quando:** 2026-12-21, Fase 1 (configuração centralizada).
- **Agente:** Claude Code (Claude Opus 5.5).
- **O que aconteceu:** para reiniciar a API e o worker, o agente encerrou o PID do `npm run dev` e do `npm run worker`. O `npm` morreu, mas os processos filhos (`tsx` e `node`) ficaram órfãos. A API antiga continuou com a porta 4000, então a nova caiu com `EADDRINUSE`. O worker antigo continuou rodando ao lado do novo, e dois workers passaram a disputar o mesmo banco. O agente só percebeu porque o log da API nova terminava em erro, embora o `/api/health` respondesse.
- **Mudança no harness:** os serviços passaram a ser iniciados pelo `npm run up` por meio de `scripts/lib/spawn.mjs`, cada um num grupo de processos próprio. O `npm run down` (e o próprio `up`, ao subir de novo) encerra o grupo inteiro e só depois de conferir que ele pertence àquela cópia (`scripts/lib/common.sh`). Reiniciar serviço na mão deixou de ser necessário.
- **Commit:** `b550b35`

## 2. Opção do dependency-cruiser desligou as regras de pacote sem aviso

- **Quando:** 2026-12-21, Fase 3 (gates).
- **Agente:** Claude Code (Claude Opus 5.5).
- **O que aconteceu:** ao configurar o dependency-cruiser, o agente pôs `node_modules` em `options.exclude` para não analisar as dependências. O `exclude` tira os pacotes do grafo inteiro. Por isso, as regras que apontam para pacote (G4 com `@prisma/client`, G6 com `express`/`multer` e G7 com `openai`) pararam de disparar sem nenhum erro: o `import type { Request } from 'express'` do `attachment-service.ts` e o `import OpenAI from 'openai'` da rota de chamados sumiram da lista. O agente só percebeu porque conferiu a lista de dependências de um arquivo que sabia estar errado.
- **Mudança no harness:** `gates/dependency-cruiser.cjs` usa só `doNotFollow` para `node_modules`, e um comentário junto do `exclude` explica por que ele não pode incluir `node_modules`. O orquestrador (`gates/run.mjs`) também passou a tratar como violação qualquer ferramenta que falhe sem produzir resultado, para que um gate quebrado nunca passe em silêncio.
- **Commit:** `f88eb52`

## 3. npm uninstall reescreveu metadados do lockfile

- **Quando:** 2026-12-21, Fase 4 (correção das violações).
- **Agente:** Claude Code (Claude Opus 5.5).
- **O que aconteceu:** para tirar o `lodash` sem uso (G10), o agente rodou `npm uninstall lodash` em `api/`. Além de remover as 7 linhas do `lodash`, a versão local do npm acrescentou `"peer": true` em dezenas de pacotes do `api/package-lock.json`, que ninguém tinha tocado. O diff ficou com 37 linhas novas e 15 removidas para uma mudança que deveria só remover linhas. O agente só percebeu porque conferiu o `git diff --stat` do lockfile: os gates passavam do mesmo jeito.
- **Mudança no harness:** o `AGENTS.md` passou a dizer como mexer em dependência: instalar sempre com `npm ci`, que é o que o `npm run up` faz, e, ao adicionar ou remover uma dependência, conferir o `git diff` do `package-lock.json` e restaurar o lockfile se o npm mexer em pacotes não relacionados.
- **Commit:** `56a26ba`
