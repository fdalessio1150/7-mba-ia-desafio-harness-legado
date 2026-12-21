import { describe, expect, it } from 'vitest'
import { ReplySuggestionService } from './reply-suggestion-service'
import { TicketService } from './ticket-service'
import { AppError } from '../domain/errors'
import { User } from '../domain/user'
import { UserRepository } from '../repositories/user-repository'

const ticket = { id: 't1', title: 'Erro no login', description: 'Não consigo entrar', customerId: 'c1' }
const tickets = { getById: async () => ticket } as unknown as TicketService
const maria: User = { id: 'c1', name: 'Maria', email: 'maria@x.com', passwordHash: 'x', role: 'customer', createdAt: new Date() }

function users(found: User | null): UserRepository {
  return { findById: async () => found, findByEmail: async () => found, create: async () => maria }
}

describe('ReplySuggestionService', () => {
  it('não deixa cliente pedir sugestão', async () => {
    const service = new ReplySuggestionService(tickets, users(maria))
    const err = await service.suggest({ id: 'c1', role: 'customer' }, 't1').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(AppError)
    expect(err).toMatchObject({ status: 403, code: 'forbidden' })
  })

  it('usa o nome do cliente na sugestão (IA fake)', async () => {
    const service = new ReplySuggestionService(tickets, users(maria))
    expect(await service.suggest({ id: 'a1', role: 'agent' }, 't1')).toBe(
      'Olá, Maria! Recebemos o seu chamado "Erro no login" e a nossa equipe já está analisando.',
    )
  })

  it('chama de "cliente" quando não acha o usuário', async () => {
    const service = new ReplySuggestionService(tickets, users(null), async (input) => input.customerName)
    expect(await service.suggest({ id: 'adm', role: 'admin' }, 't1')).toBe('cliente')
  })
})
