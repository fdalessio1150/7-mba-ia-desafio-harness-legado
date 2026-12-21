import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

type SampleTicket = Parameters<typeof prisma.ticket.create>[0]

// A seed roda a cada subida: o chamado de exemplo só é criado se o cliente ainda não tiver um com o mesmo título.
async function createSampleTicket(args: SampleTicket & { data: { title: string; customerId: string } }) {
  const existing = await prisma.ticket.findFirst({
    where: { title: args.data.title, customerId: args.data.customerId },
  })
  if (!existing) await prisma.ticket.create(args)
}

async function main() {
  const admin = await prisma.user.upsert({
    where: { email: 'admin@balcao.dev' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@balcao.dev',
      passwordHash: await bcrypt.hash('Admin@123', 10),
      role: 'admin',
    },
  })

  const agent = await prisma.user.upsert({
    where: { email: 'agente@balcao.dev' },
    update: {},
    create: {
      name: 'Ana Atendente',
      email: 'agente@balcao.dev',
      passwordHash: await bcrypt.hash('Agente@123', 10),
      role: 'agent',
    },
  })

  const customer = await prisma.user.upsert({
    where: { email: 'cliente@balcao.dev' },
    update: {},
    create: {
      name: 'Carlos Cliente',
      email: 'cliente@balcao.dev',
      passwordHash: await bcrypt.hash('Cliente@123', 10),
      role: 'customer',
    },
  })

  await createSampleTicket({
    data: {
      title: 'Não consigo emitir a segunda via do boleto',
      description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
      customerId: customer.id,
    },
  })

  await createSampleTicket({
    data: {
      title: 'Erro ao salvar o perfil',
      description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
      status: 'in_progress',
      category: 'technical',
      priority: 'medium',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
      },
    },
  })

  await createSampleTicket({
    data: {
      title: 'Dúvida sobre troca de senha',
      description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
      status: 'resolved',
      category: 'account',
      priority: 'low',
      triageStatus: 'done',
      customerId: customer.id,
      assigneeId: agent.id,
      replies: {
        create: [
          { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
          { authorId: customer.id, body: 'Obrigado!' },
        ],
      },
    },
  })

  console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
