# Registro de incidentes

Erros reais cometidos por agentes durante a instalação do harness. Cada entrada diz o que aconteceu, qual mudança no harness impede a repetição e o commit dessa mudança.

## 1. Reinício da API e do worker deixou processos órfãos

- **Quando:** 2026-12-21, Fase 1 (configuração centralizada).
- **Agente:** Claude Code (Claude Opus 5.5).
- **O que aconteceu:** para reiniciar a API e o worker, o agente encerrou o PID do `npm run dev` e do `npm run worker`. O `npm` morreu, mas os processos filhos (`tsx` e `node`) ficaram órfãos. A API antiga continuou com a porta 4000, então a nova caiu com `EADDRINUSE`. O worker antigo continuou rodando ao lado do novo, e dois workers passaram a disputar o mesmo banco. O agente só percebeu porque o log da API nova terminava em erro, embora o `/api/health` respondesse.
- **Mudança no harness:** pendente. O `npm run down` (Fase 2) vai encerrar o grupo de processos inteiro de cada serviço, e não só o PID do `npm`.
- **Commit:** pendente.
