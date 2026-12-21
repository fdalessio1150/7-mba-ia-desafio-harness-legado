// Gates do Balcão: roda todas as verificações (sem parar na primeira falha) e
// termina com a lista de violações, uma por linha: "<ID> <arquivo> [dependência]".
//
// Uso: npm run gates            (todas as regras)
//      npm run gates -- G1 G2   (só as regras informadas; usado pelo hook de pre-commit)
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ruleGateIds } from './eslint-rules.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ORDER = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8', 'G9', 'G10', 'R1', 'R2']
const requested = process.argv.slice(2).map((id) => id.toUpperCase())
for (const id of requested) {
  if (!ORDER.includes(id)) {
    console.error(`Regra desconhecida: ${id}. Regras: ${ORDER.join(', ')}`)
    process.exit(2)
  }
}
const wanted = (ids) => requested.length === 0 || ids.some((id) => requested.includes(id))

const tmp = mkdtempSync(path.join(tmpdir(), 'balcao-gates-'))
const rel = (file) => path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join('/')
const bin = (dir, name) => path.join(ROOT, dir, 'node_modules', '.bin', name)

function run(command, args, cwd = ROOT) {
  return new Promise((resolve) => {
    if (!existsSync(command)) {
      resolve({ code: 127, stdout: '', stderr: `${rel(command)} não encontrado (rode npm run up para instalar as dependências)` })
      return
    }
    const child = spawn(command, args, { cwd, env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (d) => (stdout += d))
    child.stderr.on('data', (d) => (stderr += d))
    child.on('close', (code) => resolve({ code, stdout, stderr }))
    child.on('error', (err) => resolve({ code: 127, stdout, stderr: String(err) }))
  })
}

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

// Cada verificação devolve violações { id, file, extra?, detail }.
const checks = [
  ...['api', 'web'].map((dir) => ({
    name: `tipos (${dir})`,
    ids: ['G1'],
    async exec() {
      const r = await run(bin(dir, 'tsc'), ['--noEmit', '--pretty', 'false', '-p', `${dir}/tsconfig.json`])
      const violations = []
      for (const line of r.stdout.split('\n')) {
        const m = line.match(/^(.+?)\((\d+),\d+\): error (TS\d+: .*)$/)
        if (m) violations.push({ id: 'G1', file: rel(m[1]), detail: `${rel(m[1])}:${m[2]} ${m[3]}` })
        else if (/^error TS/.test(line)) violations.push({ id: 'G1', file: `${dir}/tsconfig.json`, detail: line })
      }
      return { r, violations }
    },
  })),
  {
    name: 'lint (api e web)',
    ids: ['G2', 'G5', 'R1', 'R2'],
    async exec() {
      const r = await run(bin('.', 'eslint'), ['api', 'web', '--format', 'json', '--max-warnings', '0'])
      const violations = []
      for (const file of parseJson(r.stdout) ?? []) {
        for (const m of file.messages) {
          const id = ruleGateIds[m.ruleId] ?? 'G2'
          violations.push({ id, file: rel(file.filePath), detail: `${rel(file.filePath)}:${m.line} ${m.message} (${m.ruleId ?? 'parser'})` })
        }
      }
      return { r, violations, parsed: parseJson(r.stdout) !== undefined }
    },
  },
  {
    name: 'testes unitários (api)',
    ids: ['G3'],
    async exec() {
      const out = path.join(tmp, 'vitest.json')
      const r = await run(bin('api', 'vitest'), ['run', '--reporter=json', `--outputFile=${out}`], path.join(ROOT, 'api'))
      const report = existsSync(out) ? parseJson(readFileSync(out, 'utf8')) : undefined
      const violations = []
      for (const suite of report?.testResults ?? []) {
        if (suite.status === 'passed') continue
        const failed = suite.assertionResults?.filter((a) => a.status === 'failed').map((a) => a.fullName) ?? []
        const reason = failed.length ? failed.join('; ') : (suite.message || 'o arquivo de teste não rodou').split('\n')[0]
        violations.push({ id: 'G3', file: rel(suite.name), detail: `${rel(suite.name)}: ${reason}` })
      }
      return { r, violations, parsed: report !== undefined }
    },
  },
  ...['api', 'web'].map((dir) => ({
    name: `dependências e ciclos (${dir})`,
    ids: ['G4', 'G6', 'G7', 'G8', 'G9'],
    async exec() {
      const r = await run(bin('.', 'depcruise'), [
        dir,
        '--config', 'gates/dependency-cruiser.cjs',
        '--ts-config', `${dir}/tsconfig.json`,
        '--output-type', 'json',
      ])
      const report = parseJson(r.stdout)
      const violations = (report?.summary.violations ?? []).map((v) => {
        const id = v.rule.name.split('-')[0]
        const to = v.cycle ? v.cycle.map((c) => c.name ?? c).join(' -> ') : v.to
        return { id, file: rel(v.from), detail: `${rel(v.from)} -> ${to} (${v.rule.name})` }
      })
      return { r, violations, parsed: report !== undefined }
    },
  })),
  ...['api', 'web'].map((dir) => ({
    name: `código morto e dependências sem uso (${dir})`,
    ids: ['G10'],
    async exec() {
      const r = await run(bin('.', 'knip'), ['--directory', dir, '--reporter', 'json', '--no-progress'])
      const report = parseJson(r.stdout)
      const violations = []
      const dependencyKinds = ['dependencies', 'devDependencies', 'optionalPeerDependencies', 'unlisted', 'binaries', 'unresolved']
      for (const issue of report?.issues ?? []) {
        const file = `${dir}/${issue.file}`
        for (const [kind, items] of Object.entries(issue)) {
          if (!Array.isArray(items)) continue
          for (const item of items) {
            const name = item.name ?? String(item)
            if (dependencyKinds.includes(kind)) {
              violations.push({ id: 'G10', file, extra: name, detail: `${file}: ${kind} sem uso ou fora do package.json: ${name}` })
            } else if (kind === 'files') {
              violations.push({ id: 'G10', file, detail: `${file}: arquivo sem uso` })
            } else {
              violations.push({ id: 'G10', file, detail: `${file}: ${kind} sem uso: ${name}` })
            }
          }
        }
      }
      return { r, violations, parsed: report !== undefined }
    },
  })),
]

const selected = checks.filter((c) => wanted(c.ids))
const results = await Promise.all(
  selected.map(async (check) => {
    const { r, violations, parsed = true } = await check.exec()
    // Ferramenta que falhou sem produzir resultado legível nunca passa em silêncio.
    if (r.code !== 0 && (violations.length === 0 || !parsed)) {
      const reason = (r.stderr || r.stdout).trim().split('\n').slice(0, 5).join(' | ')
      for (const id of check.ids) violations.push({ id, file: '(ferramenta)', detail: `${check.name} falhou (código ${r.code}): ${reason}` })
    }
    return { check, violations: violations.filter((v) => wanted([v.id])) }
  }),
)
rmSync(tmp, { recursive: true, force: true })

for (const { check, violations } of results) {
  console.log(`${violations.length === 0 ? 'ok    ' : 'FALHOU'} ${check.ids.join('/')} ${check.name}`)
  for (const v of violations) console.log(`         ${v.detail}`)
}

const lines = new Set()
const all = results.flatMap((r) => r.violations)
all.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id) || a.file.localeCompare(b.file))
for (const v of all) lines.add([v.id, v.file, v.extra].filter(Boolean).join(' '))

console.log('')
if (lines.size === 0) {
  console.log(`Gates: nenhuma violação (${requested.length ? requested.join(', ') : 'todas as regras'}).`)
  process.exit(0)
}
console.log(`Violações (${lines.size}):`)
for (const line of lines) console.log(line)
process.exit(1)
