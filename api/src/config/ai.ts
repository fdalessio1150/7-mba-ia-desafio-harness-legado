import { z } from 'zod'

// OPENAI_API_KEY vazia continua sendo repassada como está, igual ao código anterior.
const parsed = z
  .object({
    AI_MODE: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
  })
  .parse(process.env)

export const aiConfig = {
  useOpenAI: parsed.AI_MODE === 'openai',
  openaiApiKey: parsed.OPENAI_API_KEY,
}
