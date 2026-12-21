import { httpConfig } from './config/http'
import { createApp } from './http/app'
import { attachmentRepository } from './repositories/attachment-repository'
import { healthRepository } from './repositories/health-repository'
import { replyRepository } from './repositories/reply-repository'
import { statsRepository } from './repositories/stats-repository'
import { ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { HealthService } from './services/health-service'
import { ReplySuggestionService } from './services/reply-suggestion-service'
import { StatsService } from './services/stats-service'
import { TicketService } from './services/ticket-service'

// Raiz de composição: liga os repositórios aos services e entrega os services à camada HTTP.
const tickets = new TicketService(ticketRepository, replyRepository)

const app = createApp({
  auth: new AuthService(userRepository),
  tickets,
  attachments: new AttachmentService(attachmentRepository, tickets),
  suggestions: new ReplySuggestionService(tickets, userRepository),
  stats: new StatsService(statsRepository),
  health: new HealthService(healthRepository),
})

const port = httpConfig.port

app.listen(port, () => {
  console.log(`API rodando na porta ${port}`)
})
