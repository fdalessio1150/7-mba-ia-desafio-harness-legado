// Uso: node wait-http.mjs <url> <segundos>
// Espera a URL responder com status 2xx; sai com 1 se o tempo acabar.
const [url, seconds] = process.argv.slice(2)
const deadline = Date.now() + Number(seconds) * 1000

while (Date.now() < deadline) {
  try {
    const res = await fetch(url)
    if (res.ok) process.exit(0)
  } catch {
    // ainda subindo
  }
  await new Promise((resolve) => setTimeout(resolve, 500))
}
process.exit(1)
