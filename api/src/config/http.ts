import { z } from 'zod'
import { readEnv } from './read-env'

const parsed = readEnv({
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().default('dev-secret'),
})

export const httpConfig = {
  port: parsed.PORT,
  corsOrigin: parsed.CORS_ORIGIN,
  jwtSecret: parsed.JWT_SECRET,
}
