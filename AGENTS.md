# AGENTS.md: Balcão

Central de chamados: API (Express + Prisma + Postgres), worker de triagem por IA (modo fake, sem chave) e front (React + Vite). Responda em português.

## Comandos (na raiz)

| Para | Comando |
|---|---|
| Subir tudo (Postgres, dependências, migrations, seed, API, worker e front) | `npm run up` |
| Derrubar o que esta cópia subiu | `npm run down` |
| Rodar todos os gates | `npm run gates` |
| Rodar só algumas regras | `npm run gates -- G1 G2` |
| Conferir se os gates barram violações | `npm run gates:autoteste` |
| Testes unitários da API (sem banco) | `cd api && npm test` |
| Caixa-preta da API (precisa da cópia no ar) | `cd blackbox && npm ci && API_URL=<API> npm test` |

- `<API>` é o endereço da linha `API:` que o `npm run up` imprime (ex.: `http://localhost:4000`).
- `npm run up` pode rodar de novo sem `npm run down`. Cada cópia (clone ou worktree) tem portas, Postgres, pasta de anexos e worker próprios; estado e logs ficam em `.balcao/`.
- Não suba serviço à mão, não mate processo por porta e não fixe porta: use `npm run down` e `npm run up`.
- O hook `.githooks/pre-commit` roda os gates antes de cada commit; o `npm run up` o ativa.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

## Regras de camada (os gates barram)

- `api/src/http/` fala com `api/src/services/`; nunca com `api/src/repositories/` nem `@prisma/client` (G4).
- `api/src/services/` não importa `express`, `multer` nem `api/src/http/`, nem só de tipo (G6). Erro de regra é `AppError` (`api/src/domain/errors.ts`).
- Só `api/src/repositories/` usa `PrismaClient` (R2). `api/src/main.ts` liga repositórios, services e o app.
- `openai` só em `api/src/integrations/` (G7). `web/` não importa nada de `api/` (G8).
- `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` (G5).
- Nenhum endereço fixo (URL, host, porta, `/tmp`) fora de `config/` (R1).
- Sem erro de tipo (G1), sem `any` e sem variável ou import sem uso (G2), testes passando (G3), sem ciclo (G9), sem arquivo, export ou dependência sem uso (G10).

## Ao mudar o código

- Corrija o código: nada de `eslint-disable`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` nem arquivo excluído das ferramentas.
- A API HTTP não muda (rotas, corpos, status e códigos de erro): a caixa-preta é o contrato.
- Teste unitário fica ao lado do código (`api/src/**/*.test.ts`).
- Dependências: instale com `npm ci`. Ao adicionar ou remover uma, confira o `git diff` do `package-lock.json`; se o npm mexer em pacotes que você não tocou (ex.: `"peer": true`), restaure o lockfile e deixe só a mudança da dependência.
- Mudou `api/prisma/schema.prisma`? Com a cópia no ar, `cd api && npx prisma migrate dev --name <nome>` (`<nome>` descreve a mudança, ex.: `prioridade-no-chamado`). Nunca edite migration aplicada.
- Mexeu em `eslint.config.mjs`, `gates/` ou `api/knip.json`/`web/knip.json`? Rode `npm run gates:autoteste`: uma opção errada desliga regra sem aviso.
- Errou de um jeito que o harness não pegou? Registre em `docs/incidentes.md` e mude o harness.

## Onde está o detalhe

- `README.md`: como rodar, o que a subida informa, gates (ferramenta de cada regra, R1, R2 e exemplos) e decisões.
- `docs/incidentes.md`: erros de agentes e a mudança no harness que impede a repetição.
- `gates/`: orquestrador (`run.mjs`), regras de ESLint (`eslint-rules.mjs`), dependency-cruiser e `autoteste/`.
- `scripts/`: `up.sh`, `down.sh` e utilitários (`lib/`).
