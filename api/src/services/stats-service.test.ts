import { describe, expect, it } from 'vitest'
import { StatsService } from './stats-service'
import { TicketCounts } from '../repositories/stats-repository'

function serviceWith(counts: TicketCounts) {
  return new StatsService({ countTickets: async () => counts })
}

describe('StatsService', () => {
  it('preenche com zero o que não tem chamado', async () => {
    const stats = await serviceWith({ byStatus: [], byCategory: [], byPriority: [] }).ticketStats()
    expect(stats).toEqual({
      byStatus: { open: 0, in_progress: 0, resolved: 0 },
      byCategory: { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 },
      byPriority: { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 },
    })
  })

  it('conta chamado sem triagem como untriaged', async () => {
    const stats = await serviceWith({
      byStatus: [{ value: 'open', count: 3 }],
      byCategory: [
        { value: 'billing', count: 2 },
        { value: null, count: 1 },
      ],
      byPriority: [{ value: null, count: 3 }],
    }).ticketStats()
    expect(stats.byStatus.open).toBe(3)
    expect(stats.byCategory).toMatchObject({ billing: 2, untriaged: 1 })
    expect(stats.byPriority.untriaged).toBe(3)
  })
})
