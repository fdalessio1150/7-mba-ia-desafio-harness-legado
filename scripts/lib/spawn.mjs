// Uso: node spawn.mjs <arquivo-pid> <arquivo-log> <pasta> <comando> [args...]
// Sobe o comando em background, numa sessão e num grupo de processos próprios
// (detached), e grava o PID, que também é o ID do grupo. O npm run down encerra
// o grupo inteiro, e não só o processo do npm (ver docs/incidentes.md, entrada 1).
import { spawn } from 'node:child_process'
import { openSync, writeFileSync } from 'node:fs'

const [pidFile, logFile, cwd, command, ...args] = process.argv.slice(2)
const log = openSync(logFile, 'a')
const child = spawn(command, args, { cwd, detached: true, stdio: ['ignore', log, log] })
writeFileSync(pidFile, String(child.pid))
child.unref()
