# Balcão

Central de chamados. Clientes abrem chamados, uma IA faz a triagem (categoria e prioridade) em segundo plano, atendentes assumem, respondem e resolvem, e o admin acompanha as estatísticas.

- `api/`: API em Express + Prisma (Postgres) e o worker de triagem, que roda como processo separado.
- `web/`: front em React + Vite.
- `blackbox/`: testes caixa-preta da API, o contrato que não pode mudar.
- `gates/`, `scripts/`, `.githooks/`: o harness (verificações, subida do ambiente e hook do Git).

Agentes de código começam pelo [AGENTS.md](AGENTS.md).

## Como rodar

### Pré-requisitos

- Linux ou macOS (no Windows, use o WSL).
- Docker com `docker compose`, rodando.
- Git.
- Node.js 22 ou superior (LTS).

Não é preciso instalar mais nada: as dependências e as ferramentas de verificação vêm pelo npm.

### Subir e derrubar

Na raiz do repositório:

```bash
npm run up     # sobe o Balcão inteiro desta cópia
npm run down   # derruba tudo o que o npm run up desta cópia subiu
```

O `npm run up` funciona a partir de um clone limpo e faz tudo sozinho:

1. Confere o Docker e o Node.
2. Instala as dependências da raiz, de `api/` e de `web/` com `npm ci`, que respeita os lockfiles. Só reinstala quando um lockfile muda.
3. Escolhe portas livres para a API (a partir de 4000), o front (a partir de 5173) e o Postgres (a partir de 5432), e as reaproveita nas próximas subidas.
4. Gera a configuração da cópia: `api/.env`, criado a partir do `api/.env.example`, e `web/.env.local`.
5. Sobe um Postgres só desta cópia, num projeto próprio do `docker compose`.
6. Roda as migrations e a seed. A seed pode rodar quantas vezes for preciso.
7. Sobe a API, o worker de triagem e o front em background e espera cada um responder.
8. Ativa o hook de pre-commit do Git.

No fim, ele informa os endereços e os caminhos da cópia:

```
Balcão no ar (cópia /caminho/da/copia)
  API:     http://localhost:4000
  Front:   http://localhost:5173
  Banco:   postgresql://balcao:balcao@localhost:5432/balcao (projeto docker compose balcao-copia-1234567890)
  Anexos:  /caminho/da/copia/.balcao/uploads
  Logs:    /caminho/da/copia/.balcao/logs
  Hook:    pre-commit ativo (.githooks/pre-commit roda npm run gates)
```

Rodar `npm run up` de novo, sem derrubar antes, reinicia os serviços da cópia com o código atual, sem duplicar a seed. O `npm run down` encerra a API, o worker, o front e o Postgres desta cópia, e não toca em outras cópias. O banco e os anexos ficam guardados para a próxima subida. Para começar do zero, rode `npm run down` e apague o volume `<projeto>_pgdata`, com o nome de projeto que a subida informou: `docker volume rm <projeto>_pgdata`.

Os logs de cada serviço ficam em `.balcao/logs/` (`api.log`, `worker.log`, `web.log`, `db.log`, `prisma.log` e `install.log`).

### Duas cópias ao mesmo tempo

Cada clone ou worktree é uma cópia independente, com as próprias portas, o próprio Postgres, a própria pasta de anexos e o próprio worker:

```bash
git worktree add ../copia-b
cd ../copia-b
npm run up
```

O front de cada cópia conversa com a API da mesma cópia.

### Gates

```bash
npm run gates            # todas as regras
npm run gates -- G1 G2   # só as regras informadas
```

O comando roda todas as verificações, sem parar na primeira falha, e termina com uma linha por violação: o ID da regra e o arquivo e, quando é dependência sem uso, também o nome dela. Por exemplo, `G4 api/src/http/routes/stats.ts` ou `G10 api/package.json left-pad`. Sai com código diferente de zero se qualquer regra falhar. O hook de pre-commit roda esse mesmo comando e bloqueia o commit quando ele falha.

### Testes

- Unitários da API, que não precisam de banco: `cd api && npm test`.
- Caixa-preta, com a cópia no ar: `cd blackbox && npm ci && API_URL=<API> npm test`, em que `<API>` é o endereço da linha `API:` da subida.
- Integração: usam o banco `balcao_test` no Postgres da cópia, que precisa ser criado e migrado na primeira vez. O `<projeto>` é o nome que a subida informou:

  ```bash
  docker compose -p <projeto> exec db psql -U balcao -c "CREATE DATABASE balcao_test"
  cd api
  DATABASE_URL=$(grep ^DATABASE_URL_TEST= .env | cut -d= -f2-) npx prisma migrate deploy
  npm run test:integration
  ```

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| admin | `admin@balcao.dev` | `Admin@123` |
| atendente | `agente@balcao.dev` | `Agente@123` |
| cliente | `cliente@balcao.dev` | `Cliente@123` |

A IA roda em modo fake por padrão (`AI_MODE=fake` no `api/.env`): ela classifica os chamados por palavras-chave e não precisa de chave nenhuma. Um chamado com `[falha-ia]` no título simula uma falha da triagem. Para usar a OpenAI, troque para `AI_MODE=openai`, preencha `OPENAI_API_KEY` e rode `npm run up` de novo.

## Gates

| ID | Regra | Ferramenta | Configuração |
|---|---|---|---|
| G1 | Zero erro de tipo em `api/` e `web/` | `tsc --noEmit` de cada pacote | `api/tsconfig.json`, `web/tsconfig.json` |
| G2 | Lint sem erro e sem warning em `api/` e `web/`, inclusive variável ou import sem uso e `any` explícito | ESLint + typescript-eslint (`recommended`) | `eslint.config.mjs` |
| G3 | Testes unitários da API (`api/src/**/*.test.ts`) passam | Vitest | `api/vitest.config.mts` |
| G4 | `api/src/http/` não importa `@prisma/client` nem `api/src/repositories/` | dependency-cruiser | `gates/dependency-cruiser.cjs` |
| G5 | `process.env` só em `api/src/config/`; `import.meta.env` só em `web/src/config/` | Regra local de ESLint | `gates/eslint-rules.mjs` |
| G6 | `api/src/services/` não importa `express`, `multer` nem `api/src/http/`, inclusive só de tipo | dependency-cruiser | `gates/dependency-cruiser.cjs` |
| G7 | `openai` só é importado em `api/src/integrations/` | dependency-cruiser | `gates/dependency-cruiser.cjs` |
| G8 | `web/` não importa arquivos de `api/`, inclusive só de tipo | dependency-cruiser | `gates/dependency-cruiser.cjs` |
| G9 | Nenhum import circular em `api/src/` nem em `web/src/` | dependency-cruiser | `gates/dependency-cruiser.cjs` |
| G10 | Nenhum arquivo, export (inclusive de tipo) ou dependência declarada sem uso em `api/` e `web/` | knip | `api/knip.json`, `web/knip.json` |
| R1 | Nenhum endereço fixo (URL, host, porta, `/tmp`) em `api/src/` e `web/src/` fora de `config/` | Regra local de ESLint | `gates/eslint-rules.mjs` |
| R2 | Só `api/src/repositories/` usa `PrismaClient` | Regra local de ESLint | `gates/eslint-rules.mjs` |

O orquestrador é o `gates/run.mjs`: ele roda as ferramentas em paralelo, lê a saída estruturada de cada uma e monta a lista final. Uma ferramenta que quebra sem produzir resultado também conta como violação, para nenhum gate passar em silêncio.

O TypeScript apaga os imports só de tipo (`import type`) ao compilar. Para que G6 e G8 os vejam, o dependency-cruiser roda com `tsPreCompilationDeps: true`, e as regras de pacote casam tanto o pacote quanto o `@types` dele (`import type { Request } from 'express'` aponta para `@types/express`).

Nenhuma violação foi escondida: não há comentários de supressão em `api/src/` e `web/src/`, e nenhum arquivo dessas pastas fica fora das ferramentas. As únicas exceções são as que definem a própria regra: `config/` na G5 e na R1, e `api/src/repositories/` na R2.

### Regras próprias

**R1: nenhum endereço fixo fora de `config/`.** O Balcão foi escrito como se fosse a única cópia no mundo. O CORS aceitava só `http://localhost:5173`, a URL `http://localhost:4000` da API estava repetida em três arquivos do front e os anexos iam para `/tmp/balcao/uploads`. Com duas worktrees no ar, uma cópia usaria a API, o banco ou os anexos da outra. A regra barra strings com `localhost`, `127.0.0.1`, `0.0.0.0`, URLs com esquema (`http://`, `postgresql://`…) e `/tmp`, além de porta numérica literal em `listen(...)` ou em propriedade `port`. Endereço e porta vêm da configuração da cópia, em `api/src/config/` e `web/src/config/`, que o `npm run up` preenche.

**R2: `PrismaClient` só em `api/src/repositories/`.** O worker criava o próprio `PrismaClient` e falava direto com o banco. Era um segundo ponto de acesso, fora da camada de repositórios e fora do alcance da G4, que só olha `api/src/http/`. A regra barra importar `PrismaClient`, inclusive só de tipo, e instanciá-lo (`new PrismaClient`, `new Prisma.PrismaClient`, `require`) em qualquer lugar de `api/src/` fora dos repositórios.

**Como aplicar os exemplos de violação.** Os exemplos ficam versionados em `gates/autoteste/variantes.mjs`, fora de `api/src` e `web/src`. Para aplicar:

```bash
npm run gates:autoteste -- R1 R2
```

O comando cria cada exemplo nas pastas fixas, roda os gates, confere a linha `R1 <arquivo>` ou `R2 <arquivo>` na lista final e desfaz tudo, inclusive se for interrompido. São 6 exemplos da R1 e 4 da R2.

### Conferir que os gates barram

- `npm run gates:autoteste` aplica 43 variantes, uma de cada vez: as 33 de G1 a G10 e os 10 exemplos de R1 e R2. São outras formas de escrever os mesmos erros, como re-export, `import()` dinâmico, `require`, desestruturação de `process` e de `import.meta`, ciclo de três arquivos e ciclo só de tipos.
- `bash kit-gates/verificar.sh . "npm run gates"` roda o kit do repositório base. Ele exige `git status` limpo.

Rode os dois depois de mexer em qualquer configuração de gate: uma opção errada pode desligar uma regra sem aviso (veja o incidente 2).

## Decisões

### Como as cópias foram isoladas

- **Identidade da cópia:** é o caminho absoluto da pasta. O nome do projeto do `docker compose` junta o nome da pasta com um hash do caminho, então duas cópias com o mesmo nome de pasta não dividem o Postgres.
- **Banco:** um Postgres por cópia, com volume próprio, numa porta livre, que o `docker-compose.yml` recebe por `BALCAO_DB_PORT`. Escolhemos um Postgres por cópia, e não uma base por cópia num Postgres compartilhado, porque assim o `npm run down` pode derrubar tudo o que a cópia subiu sem afetar outra.
- **Portas:** a primeira livre a partir de 4000, 5173 e 5432, testada em IPv4 e IPv6, guardada em `.balcao/ports.env` e reaproveitada na próxima subida.
- **Configuração:**
  - a API lê porta, CORS, JWT, IA, pasta de anexos e intervalo do worker em `api/src/config/`;
  - o front lê a URL da API em `web/src/config/`;
  - o Vite lê a porta do `web/.env.local`;
  - o `npm run up` escreve esses valores em `api/.env` e `web/.env.local`, que o Git ignora.
- **Anexos:** em `.balcao/uploads/`, dentro da própria cópia.
- **Processos:** API, worker e front sobem cada um num grupo de processos próprio. O `npm run down` encerra o grupo inteiro, e não só o processo do `npm`, depois de conferir que o grupo pertence àquela cópia.
- **Seed idempotente:** os usuários usam `upsert` e os chamados de exemplo só são criados se ainda não existirem.

### Como as violações que já existiam foram corrigidas

O comportamento da API não mudou. A suíte caixa-preta continua passando, e uma comparação direta com o código original deu as mesmas respostas em 43 requisições, incluindo erros, upload, download, sugestão e triagem.

- **G5 e R1:** toda leitura de ambiente foi para `api/src/config/`, separada por assunto, para os testes unitários não exigirem `DATABASE_URL`, e para `web/src/config/`. O CORS, a URL da API e a pasta de anexos deixaram de ser fixos.
- **G4:**
  - as rotas viraram fábricas que recebem services;
  - quem liga repositórios, services e o app é o `api/src/main.ts`;
  - as consultas que estavam nas rotas viraram repositórios e services: `stats-repository` e `StatsService`, `health-repository` e `HealthService`.
- **G6:**
  - os services lançam `AppError` (`api/src/domain/errors.ts`), que o `http/errors.ts` converte em resposta, no lugar do `HttpError` de `http/`;
  - o upload recebe usuário e arquivo, não o `Request` do Express.
- **G7:** a sugestão de resposta foi para o `ReplySuggestionService`, que usa o `ai-client` em `integrations/`. O prompt do modo `openai` ficou o que a rota usava.
- **R2:** o worker usa o repositório de chamados em vez de um `PrismaClient` próprio.
- **G8:** o front declara os próprios tipos do contrato HTTP.
- **G9:** `formatTicketRef` foi para `domain/`, o que desfez o ciclo entre `ticket-service` e `notification-service`.
- **G2:** tipos no lugar de `any`. O handler de erro do Express precisa de 4 parâmetros; em vez de afrouxar a regra para parâmetros com `_`, ele usa o `next` quando a resposta já começou a sair.
- **G10:** saíram `api/src/utils/legacy-sla.ts`, as dependências `lodash` e `axios`, `formatCurrency` e exports que não eram usados fora do próprio arquivo.

### O que mudou na documentação para agentes

O `CLAUDE.md` antigo mentia. Ele citava:
- `npm run migrate`, que não existe;
- as pastas `api/src/controllers/` e `api/tests/`, que não existem;
- o axios, que o front não usava.

Além disso, mandava:
- usar `any` para "não travar a entrega";
- matar processos com `kill -9`;
- nunca mudar as portas 4000, 5173 e 5432;
- nunca rodar a seed duas vezes.

Com isso, cada agente aprendia o contrário do que o harness exige. Agora:

- o [AGENTS.md](AGENTS.md), com menos de 60 linhas, é a porta de entrada. Ele é um índice com os comandos, as contas, as regras de camada e onde está o detalhe, e todo comando e caminho citado nele existe;
- o `CLAUDE.md` só aponta para o `AGENTS.md`;
- este README traz o detalhe para humanos;
- cada erro de agente vira uma mudança no harness, registrada no registro de incidentes.

## Registro de incidentes

[docs/incidentes.md](docs/incidentes.md): erros reais de agentes durante a instalação do harness, a mudança que impede cada um de se repetir e o commit dessa mudança.
