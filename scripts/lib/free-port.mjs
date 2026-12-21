// Uso: node free-port.mjs <porta-preferida> [portas-a-evitar,separadas,por,vírgula]
// Imprime a primeira porta livre a partir da preferida, testando IPv4 e IPv6.
import net from 'node:net'

const preferred = Number(process.argv[2])
const avoid = new Set((process.argv[3] || '').split(',').filter(Boolean).map(Number))

function freeOn(port, host) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', (err) => resolve(err.code === 'EAFNOSUPPORT' || err.code === 'EADDRNOTAVAIL'))
    server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(true)))
  })
}

for (let port = preferred; port < preferred + 200; port++) {
  if (avoid.has(port)) continue
  if ((await freeOn(port, '127.0.0.1')) && (await freeOn(port, '::'))) {
    console.log(port)
    process.exit(0)
  }
}
console.error(`nenhuma porta livre entre ${preferred} e ${preferred + 199}`)
process.exit(1)
