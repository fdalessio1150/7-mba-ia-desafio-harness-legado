import { prisma } from './prisma'

type Count = { value: string | null; count: number }

export type TicketCounts = { byStatus: Count[]; byCategory: Count[]; byPriority: Count[] }

export interface StatsRepository {
  countTickets(): Promise<TicketCounts>
}

class PrismaStatsRepository implements StatsRepository {
  async countTickets() {
    const [statusRows, categoryRows, priorityRows] = await Promise.all([
      prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } }),
    ])
    return {
      byStatus: statusRows.map((row) => ({ value: row.status, count: row._count._all })),
      byCategory: categoryRows.map((row) => ({ value: row.category, count: row._count._all })),
      byPriority: priorityRows.map((row) => ({ value: row.priority, count: row._count._all })),
    }
  }
}

export const statsRepository = new PrismaStatsRepository()
