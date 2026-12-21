// Regras de dependência do Balcão (gates G4, G6, G7, G8 e G9).
// O nome de cada regra começa com o ID do gate; o gates/run.mjs usa esse prefixo.
//
// tsPreCompilationDeps: true faz o dependency-cruiser enxergar os imports só de
// tipo (`import type`), que o TypeScript apaga ao compilar. Um import só de tipo
// de um pacote aponta para o @types dele (ex.: node_modules/@types/express).

// Pacote resolvido em node_modules (com ou sem @types) ou não resolvido (só o nome).
const npmPackage = (names) => `(^|/)node_modules/(@types/)?(${names})(/|$)|^(${names})(/|$)`

module.exports = {
  forbidden: [
    {
      name: 'G4-http-sem-prisma-nem-repositorio',
      comment: 'Nada em api/src/http/ importa @prisma/client nem módulos de api/src/repositories/.',
      severity: 'error',
      from: { path: '^api/src/http/' },
      to: { path: [npmPackage('@prisma/client|\\.prisma'), '^api/src/repositories/'] },
    },
    {
      name: 'G6-servico-sem-express-multer-http',
      comment: 'Nada em api/src/services/ importa express, multer ou api/src/http/, inclusive só de tipo.',
      severity: 'error',
      from: { path: '^api/src/services/' },
      to: { path: [npmPackage('express|express-serve-static-core|multer'), '^api/src/http/'] },
    },
    {
      name: 'G7-openai-so-em-integrations',
      comment: 'O pacote openai só é importado em api/src/integrations/.',
      severity: 'error',
      from: { pathNot: '^api/src/integrations/' },
      to: { path: npmPackage('openai') },
    },
    {
      name: 'G8-front-sem-api',
      comment: 'Nada em web/ importa arquivos de api/, inclusive só de tipo.',
      severity: 'error',
      from: { path: '^web/' },
      to: { path: '^api/' },
    },
    {
      name: 'G9-sem-ciclo',
      comment: 'Nenhum import circular em api/src/ nem em web/src/.',
      severity: 'error',
      from: { path: '^(api|web)/src/' },
      to: { circular: true },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    // Não use exclude para node_modules: ele tira os pacotes do grafo e as regras de pacote param de disparar.
    exclude: { path: '(^|/)dist/' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['types', 'typings', 'module', 'main'],
      extensions: ['.ts', '.tsx', '.d.ts', '.mts', '.cts', '.js', '.mjs', '.cjs', '.json'],
    },
  },
}
