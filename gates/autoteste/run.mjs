// Autoteste dos gates: planta cada variante de gates/autoteste/variantes.mjs, uma
// de cada vez, roda o npm run gates, confere se a linha "<ID> <arquivo>" aparece
// na lista final e desfaz tudo. Rode depois de mexer em qualquer configuração de
// gate: uma opção errada pode desligar uma regra sem aviso (docs/incidentes.md).
//
// Uso: npm run gates:autoteste            (todas as variantes)
//      npm run gates:autoteste -- G5 R1   (só as variantes dessas regras)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { variantes } from './variantes.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const filtro = process.argv.slice(2).map((r) => r.toUpperCase())
const lista = variantes.filter((v) => filtro.length === 0 || filtro.includes(v.regra))
if (lista.length === 0) {
  console.error(`Nenhuma variante para: ${filtro.join(', ')}`)
  process.exit(2)
}

function gates() {
  const r = spawnSync('node', ['gates/run.mjs'], { cwd: ROOT, encoding: 'utf8' })
  return { code: r.status, linhas: `${r.stdout}\n${r.stderr}`.split('\n') }
}

// Tudo o que foi plantado e ainda não foi desfeito.
let pendente = { arquivos: [], pastas: [], pacotes: [] }

function desfazer() {
  for (const arquivo of pendente.arquivos) rmSync(arquivo, { force: true })
  for (const pasta of pendente.pastas.reverse()) rmSync(pasta, { recursive: true, force: true })
  for (const { arquivo, original } of pendente.pacotes) writeFileSync(arquivo, original)
  pendente = { arquivos: [], pastas: [], pacotes: [] }
}

for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => {
    desfazer()
    console.log('\nInterrompido: a variante em andamento foi desfeita.')
    process.exit(130)
  })
}

function plantar(variante) {
  for (const [relativo, conteudo] of Object.entries(variante.arquivos ?? {})) {
    const destino = path.join(ROOT, relativo)
    // Guarda a pasta mais alta que ainda não existia, para apagar depois.
    let pasta = path.dirname(destino)
    let maisAlta
    while (!existsSync(pasta)) {
      maisAlta = pasta
      pasta = path.dirname(pasta)
    }
    if (maisAlta) pendente.pastas.push(maisAlta)
    mkdirSync(path.dirname(destino), { recursive: true })
    writeFileSync(destino, conteudo)
    pendente.arquivos.push(destino)
  }
  for (const dep of variante.dependencias ?? []) {
    const arquivo = path.join(ROOT, dep.pasta, 'package.json')
    const original = readFileSync(arquivo, 'utf8')
    pendente.pacotes.push({ arquivo, original })
    const pacote = JSON.parse(original)
    pacote[dep.tipo] = { ...pacote[dep.tipo], [dep.nome]: dep.versao }
    writeFileSync(arquivo, JSON.stringify(pacote, null, 2) + '\n')
  }
}

function jaExiste(variante) {
  const arquivos = Object.keys(variante.arquivos ?? {}).some((f) => existsSync(path.join(ROOT, f)))
  const deps = (variante.dependencias ?? []).some((d) =>
    readFileSync(path.join(ROOT, d.pasta, 'package.json'), 'utf8').includes(`"${d.nome}"`),
  )
  return arquivos || deps
}

console.log('Linha de base: rodando os gates sem variante...')
const base = gates()
console.log(base.code === 0 ? 'Linha de base: gates passaram.\n' : 'AVISO: os gates já falham sem variante; o resultado não vale até a linha de base passar.\n')

const resultado = { barrada: 0, falhou: 0, pulada: 0 }
lista.forEach((variante, i) => {
  const prefixo = `[${i + 1}/${lista.length}] ${variante.nome}`
  if (jaExiste(variante)) {
    console.log(`${prefixo} ... PULADA (arquivo ou dependência já existe)`)
    resultado.pulada++
    return
  }
  let r
  try {
    plantar(variante)
    r = gates()
  } finally {
    desfazer()
  }
  if (r.code !== 0 && r.linhas.some((l) => l.startsWith(variante.espera))) {
    console.log(`${prefixo} ... barrada`)
    resultado.barrada++
  } else {
    console.log(`${prefixo} ... NÃO BARRADA (esperava uma linha começando com "${variante.espera}")`)
    resultado.falhou++
  }
})

console.log(`\nbarradas: ${resultado.barrada}, não barradas: ${resultado.falhou}, puladas: ${resultado.pulada}`)
process.exit(base.code === 0 && resultado.falhou === 0 && resultado.pulada === 0 ? 0 : 1)
