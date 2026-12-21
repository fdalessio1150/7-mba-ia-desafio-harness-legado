import { z } from 'zod'

// Lê process.env tratando string vazia como ausente, como o `||` fazia antes.
export function readEnv<T extends z.ZodRawShape>(shape: T) {
  const values = Object.fromEntries(
    Object.keys(shape).map((key) => [key, process.env[key] === '' ? undefined : process.env[key]]),
  )
  return z.object(shape).parse(values)
}
