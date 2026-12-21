// Uso: node set-env.mjs <arquivo> CHAVE=valor [CHAVE=valor...]
// Troca (ou acrescenta) as chaves informadas e mantém o resto do arquivo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const [file, ...pairs] = process.argv.slice(2)
const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []
if (lines.at(-1) === '') lines.pop()

for (const pair of pairs) {
  const key = pair.slice(0, pair.indexOf('='))
  const index = lines.findIndex((line) => line.startsWith(`${key}=`))
  if (index >= 0) lines[index] = pair
  else lines.push(pair)
}
writeFileSync(file, lines.join('\n') + '\n')
