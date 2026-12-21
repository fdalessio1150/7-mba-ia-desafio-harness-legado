import { z } from 'zod'
import { readEnv } from './read-env'

export const uploadsConfig = {
  dir: readEnv({ UPLOAD_DIR: z.string().default('/tmp/balcao/uploads') }).UPLOAD_DIR,
}
