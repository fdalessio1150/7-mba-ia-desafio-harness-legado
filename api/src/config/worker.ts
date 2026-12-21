import { z } from 'zod'
import { readEnv } from './read-env'

export const workerConfig = {
  intervalMs: readEnv({ TRIAGE_INTERVAL_MS: z.coerce.number().default(2000) }).TRIAGE_INTERVAL_MS,
}
