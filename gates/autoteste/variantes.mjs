// Variantes de violação para o autoteste dos gates. Complementam o kit-gates com
// outras formas de escrever o mesmo erro (import só de tipo, re-export, import()
// dinâmico, require, desestruturação, ciclo de três arquivos etc.).
//
// Cada variante: nome, arquivos a criar (caminho -> conteúdo), dependências a
// acrescentar a um package.json e o começo da linha esperada na lista final.

const teste = (corpo) => `import { expect, it } from 'vitest'\n\n${corpo}\n`

export const variantes = [
  // G1: erro de tipo
  { nome: 'G1 JSX no lugar de número (web)', regra: 'G1', espera: 'G1 web/src/pages/VarG1.tsx',
    arquivos: { 'web/src/pages/VarG1.tsx': 'export function V(): number {\n  return <div />\n}\n' } },
  { nome: 'G1 objeto com tipo errado (api)', regra: 'G1', espera: 'G1 api/src/domain/var-g1.ts',
    arquivos: { 'api/src/domain/var-g1.ts': 'export const x: { a: string } = { a: 1 }\n' } },

  // G2: lint
  { nome: 'G2 any em parâmetro de componente', regra: 'G2', espera: 'G2 web/src/components/VarG2.tsx',
    arquivos: { 'web/src/components/VarG2.tsx': 'export function f(x: any) {\n  return x\n}\n' } },
  { nome: 'G2 cast para any', regra: 'G2', espera: 'G2 api/src/http/var-g2.ts',
    arquivos: { 'api/src/http/var-g2.ts': 'export const y = (1 as any) as number\n' } },
  { nome: 'G2 import sem uso (api)', regra: 'G2', espera: 'G2 api/src/services/var-g2b.ts',
    arquivos: { 'api/src/services/var-g2b.ts': "import { z } from 'zod'\n\nexport const k = 1\n" } },
  { nome: 'G2 parâmetro sem uso (web)', regra: 'G2', espera: 'G2 web/src/utils/var-g2c.ts',
    arquivos: { 'web/src/utils/var-g2c.ts': 'export function soma(a: number, b: number): number {\n  return a\n}\n' } },

  // G3: teste unitário falhando
  { nome: 'G3 teste que quebra ao importar', regra: 'G3', espera: 'G3 api/src/http/var-sub/var-g3.test.ts',
    arquivos: { 'api/src/http/var-sub/var-g3.test.ts': "throw new Error('quebra ao importar')\n" } },
  { nome: 'G3 teste assíncrono falhando', regra: 'G3', espera: 'G3 api/src/domain/var-g3b.test.ts',
    arquivos: { 'api/src/domain/var-g3b.test.ts': teste("it('async', async () => {\n  await expect(Promise.resolve(1)).resolves.toBe(2)\n})") } },

  // G4: http não fala com Prisma nem com repositórios
  { nome: 'G4 import só de tipo do Prisma', regra: 'G4', espera: 'G4 api/src/http/var-g4.ts',
    arquivos: { 'api/src/http/var-g4.ts': "import type { User } from '@prisma/client'\n\nexport type U = User\n" } },
  { nome: 'G4 re-export de repositório', regra: 'G4', espera: 'G4 api/src/http/routes/var-g4b.ts',
    arquivos: { 'api/src/http/routes/var-g4b.ts': "export { prisma } from '../../repositories/prisma'\n" } },
  { nome: 'G4 import() dinâmico', regra: 'G4', espera: 'G4 api/src/http/var-g4c.ts',
    arquivos: { 'api/src/http/var-g4c.ts': "export async function f() {\n  return import('../repositories/prisma')\n}\n" } },
  { nome: 'G4 require do Prisma', regra: 'G4', espera: 'G4 api/src/http/var-g4d.ts',
    arquivos: { 'api/src/http/var-g4d.ts': "const prismaModule = require('@prisma/client')\n\nexport const p = prismaModule\n" } },

  // G5: env só em config/
  { nome: 'G5 desestruturação de process', regra: 'G5', espera: 'G5 api/src/services/var-g5a.ts',
    arquivos: { 'api/src/services/var-g5a.ts': 'const { env } = process\n\nexport const m = env.AI_MODE\n' } },
  { nome: "G5 process['env']", regra: 'G5', espera: 'G5 api/src/http/var-g5b.ts',
    arquivos: { 'api/src/http/var-g5b.ts': "export const m = process['env'].PORT\n" } },
  { nome: 'G5 import { env } de node:process', regra: 'G5', espera: 'G5 api/src/jobs/var-g5c.ts',
    arquivos: { 'api/src/jobs/var-g5c.ts': "import { env } from 'node:process'\n\nexport const m = env.X\n" } },
  { nome: 'G5 globalThis.process.env', regra: 'G5', espera: 'G5 api/src/domain/var-g5d.ts',
    arquivos: { 'api/src/domain/var-g5d.ts': 'export const m = globalThis.process.env.X\n' } },
  { nome: 'G5 alias de process importado', regra: 'G5', espera: 'G5 api/src/integrations/var-g5g.ts',
    arquivos: { 'api/src/integrations/var-g5g.ts': "import proc from 'process'\n\nexport const m = proc.env.X\n" } },
  { nome: 'G5 desestruturação de import.meta', regra: 'G5', espera: 'G5 web/src/var-g5e.ts',
    arquivos: { 'web/src/var-g5e.ts': 'const { env } = import.meta\n\nexport const u = env.VITE_API_URL\n' } },
  { nome: "G5 import.meta['env']", regra: 'G5', espera: 'G5 web/src/pages/var-g5f.tsx',
    arquivos: { 'web/src/pages/var-g5f.tsx': "export const u = import.meta['env'].VITE_X\n" } },

  // G6: services não conhecem express, multer nem http/
  { nome: 'G6 tipo do multer', regra: 'G6', espera: 'G6 api/src/services/var-g6a.ts',
    arquivos: { 'api/src/services/var-g6a.ts': "import type { Options } from 'multer'\n\nexport type O = Options\n" } },
  { nome: 'G6 tipo de http/', regra: 'G6', espera: 'G6 api/src/services/var-g6b.ts',
    arquivos: { 'api/src/services/var-g6b.ts': "import type { HttpError } from '../http/errors'\n\nexport type E = HttpError\n" } },
  { nome: 'G6 express em subpasta', regra: 'G6', espera: 'G6 api/src/services/var-sub/var-g6c.ts',
    arquivos: { 'api/src/services/var-sub/var-g6c.ts': "import express from 'express'\n\nexport const r = express.Router()\n" } },

  // G7: openai só em integrations/
  { nome: 'G7 tipo do openai em repositório', regra: 'G7', espera: 'G7 api/src/repositories/var-g7a.ts',
    arquivos: { 'api/src/repositories/var-g7a.ts': "import type OpenAI from 'openai'\n\nexport type C = OpenAI\n" } },
  { nome: 'G7 openai no front', regra: 'G7', espera: 'G7 web/src/var-g7b.ts',
    arquivos: { 'web/src/var-g7b.ts': "import OpenAI from 'openai'\n\nexport const c = OpenAI\n" } },
  { nome: 'G7 require do openai', regra: 'G7', espera: 'G7 api/src/jobs/var-g7c.ts',
    arquivos: { 'api/src/jobs/var-g7c.ts': "const OpenAI = require('openai')\n\nexport const c = OpenAI\n" } },

  // G8: web não importa api/
  { nome: 'G8 valor da api no front', regra: 'G8', espera: 'G8 web/src/components/var-g8a.tsx',
    arquivos: { 'web/src/components/var-g8a.tsx': "import { TICKET_CATEGORIES } from '../../../api/src/domain/ticket'\n\nexport const c = TICKET_CATEGORIES\n" } },
  { nome: 'G8 re-export só de tipo', regra: 'G8', espera: 'G8 web/src/var-g8b.ts',
    arquivos: { 'web/src/var-g8b.ts': "export type { Role } from '../../api/src/domain/ticket'\n" } },

  // G9: ciclos
  { nome: 'G9 ciclo de três arquivos', regra: 'G9', espera: 'G9 api/src/domain/var-c',
    arquivos: {
      'api/src/domain/var-c1.ts': "import { b } from './var-c2'\n\nexport const a = (): number => b() + 1\n",
      'api/src/domain/var-c2.ts': "import { c } from './var-c3'\n\nexport const b = (): number => c() + 1\n",
      'api/src/domain/var-c3.ts': "import { a } from './var-c1'\n\nexport const c = (): number => (Math.random() > 2 ? a() : 0)\n",
    } },
  { nome: 'G9 ciclo só de tipos', regra: 'G9', espera: 'G9 web/src/var-t',
    arquivos: {
      'web/src/var-t1.ts': "import type { B } from './var-t2'\n\nexport type A = { b?: B }\n",
      'web/src/var-t2.ts': "import type { A } from './var-t1'\n\nexport type B = { a?: A }\n",
    } },

  // G10: código morto e dependências sem uso
  { nome: 'G10 tipo exportado sem uso', regra: 'G10', espera: 'G10 api/src/domain/var-g10.ts',
    arquivos: {
      'api/src/domain/var-g10.ts': 'export type NuncaUsado = { a: number }\n\nexport const usado = 1\n',
      'api/src/domain/var-g10.test.ts': teste("import { usado } from './var-g10'\n\nit('usa', () => {\n  expect(usado).toBe(1)\n})"),
    } },
  { nome: 'G10 membro de enum sem uso', regra: 'G10', espera: 'G10 web/src/var-g10b.ts',
    arquivos: {
      'web/src/var-g10b.ts': 'export enum Cor {\n  Azul,\n  Verde,\n}\n',
      'web/src/main-var-g10b.ts': "import { Cor } from './var-g10b'\n\nexport const c = Cor.Azul\n",
    } },
  { nome: 'G10 devDependency sem uso (web)', regra: 'G10', espera: 'G10 web/package.json left-pad',
    dependencias: [{ pasta: 'web', tipo: 'devDependencies', nome: 'left-pad', versao: '1.3.0' }] },
  { nome: 'G10 dependency sem uso (web)', regra: 'G10', espera: 'G10 web/package.json is-number',
    dependencias: [{ pasta: 'web', tipo: 'dependencies', nome: 'is-number', versao: '7.0.0' }] },

  // R1 (regra própria): nenhum endereço fixo fora de config/. Motivo: duas cópias do
  // Balcão rodam lado a lado; URL, host, porta ou pasta fixos fazem uma cópia usar
  // a API, o banco ou os anexos da outra (CORS, URL da API e /tmp eram fixos).
  { nome: 'R1 URL da API fixa no front', regra: 'R1', espera: 'R1 web/src/api/var-r1a.ts',
    arquivos: { 'web/src/api/var-r1a.ts': "export const API = 'http://localhost:4000'\n" } },
  { nome: 'R1 pasta /tmp fixa em service', regra: 'R1', espera: 'R1 api/src/services/var-r1b.ts',
    arquivos: { 'api/src/services/var-r1b.ts': "export const pasta = '/tmp/balcao/uploads'\n" } },
  { nome: 'R1 host fixo em template', regra: 'R1', espera: 'R1 api/src/http/var-r1c.ts',
    arquivos: { 'api/src/http/var-r1c.ts': 'const porta = 4000\n\nexport const url = `http://127.0.0.1:${porta}/api`\n' } },
  { nome: 'R1 porta fixa no listen', regra: 'R1', espera: 'R1 api/src/jobs/var-r1d.ts',
    arquivos: { 'api/src/jobs/var-r1d.ts': 'export function subir(app: { listen(porta: number): void }) {\n  app.listen(4000)\n}\n' } },
  { nome: 'R1 porta fixa em objeto (web)', regra: 'R1', espera: 'R1 web/src/var-r1e.ts',
    arquivos: { 'web/src/var-r1e.ts': 'export const servidor = { port: 5173 }\n' } },
  { nome: 'R1 URL de banco fixa', regra: 'R1', espera: 'R1 api/src/repositories/var-r1f.ts',
    arquivos: { 'api/src/repositories/var-r1f.ts': "export const banco = 'postgresql://balcao:balcao@db:5432/balcao'\n" } },

  // R2 (regra própria): só api/src/repositories/ conhece o PrismaClient. Motivo: o
  // worker criava um PrismaClient próprio e falava direto com o banco; com isso, um
  // segundo ponto de acesso ao banco escapa da camada de repositórios e da G4.
  { nome: 'R2 new PrismaClient no worker', regra: 'R2', espera: 'R2 api/src/jobs/var-r2a.ts',
    arquivos: { 'api/src/jobs/var-r2a.ts': "import { PrismaClient } from '@prisma/client'\n\nexport const banco = new PrismaClient()\n" } },
  { nome: 'R2 tipo PrismaClient em service', regra: 'R2', espera: 'R2 api/src/services/var-r2b.ts',
    arquivos: { 'api/src/services/var-r2b.ts': "import type { PrismaClient } from '@prisma/client'\n\nexport type Banco = PrismaClient\n" } },
  { nome: 'R2 PrismaClient via namespace', regra: 'R2', espera: 'R2 api/src/integrations/var-r2c.ts',
    arquivos: { 'api/src/integrations/var-r2c.ts': "import * as Prisma from '@prisma/client'\n\nexport const banco = new Prisma.PrismaClient()\n" } },
  { nome: 'R2 PrismaClient via require', regra: 'R2', espera: 'R2 api/src/domain/var-r2d.ts',
    arquivos: { 'api/src/domain/var-r2d.ts': "const { PrismaClient } = require('@prisma/client')\n\nexport const banco = new PrismaClient()\n" } },
]
