// Regras de ESLint do Balcão. Cada uma tem o ID do gate que protege, e o
// gates/run.mjs usa esse ID na lista final de violações.

const PROCESS_MODULES = new Set(['process', 'node:process'])

function propertyName(node) {
  if (!node) return undefined
  if (node.type === 'Identifier') return node.name
  if (node.type === 'Literal') return String(node.value)
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked
  return undefined
}

function memberName(node) {
  return node.computed ? propertyName(node.property) : node.property.name
}

function destructures(pattern, key) {
  return (
    pattern?.type === 'ObjectPattern' &&
    pattern.properties.some((p) => p.type === 'Property' && propertyName(p.key) === key)
  )
}

// G5: em api/src só config/ lê process.env; em web/src só config/ lê import.meta.env.
const g5 = {
  meta: {
    type: 'problem',
    messages: {
      processEnv: 'G5: process.env só pode ser lido em api/src/config/. Exporte o valor de lá.',
      importMetaEnv: 'G5: import.meta.env só pode ser lido em web/src/config/. Exporte o valor de lá.',
    },
    schema: [],
  },
  create(context) {
    const processAliases = new Set(['process'])

    // process, globalThis.process, global.process, require('process') ou um alias importado.
    function isProcess(node) {
      if (node.type === 'Identifier') return processAliases.has(node.name)
      if (node.type === 'MemberExpression') return memberName(node) === 'process'
      if (node.type === 'CallExpression' && node.callee.name === 'require') {
        return PROCESS_MODULES.has(propertyName(node.arguments[0]))
      }
      return false
    }

    return {
      ImportDeclaration(node) {
        if (!PROCESS_MODULES.has(node.source.value)) return
        for (const spec of node.specifiers) {
          if (spec.type === 'ImportSpecifier' && propertyName(spec.imported) === 'env') {
            context.report({ node: spec, messageId: 'processEnv' })
          } else {
            processAliases.add(spec.local.name)
          }
        }
      },
      MemberExpression(node) {
        if (memberName(node) !== 'env') return
        if (node.object.type === 'MetaProperty') context.report({ node, messageId: 'importMetaEnv' })
        else if (isProcess(node.object)) context.report({ node, messageId: 'processEnv' })
      },
      VariableDeclarator(node) {
        if (!node.init || !destructures(node.id, 'env')) return
        if (node.init.type === 'MetaProperty') context.report({ node, messageId: 'importMetaEnv' })
        else if (isProcess(node.init)) context.report({ node, messageId: 'processEnv' })
      },
    }
  },
}

// R1: nenhum endereço fixo fora de config/. Duas cópias do Balcão rodam lado a lado
// (worktrees), então host, URL, porta e pasta temporária vêm da configuração da cópia.
const FIXED_ADDRESS = /\blocalhost\b|\b127\.0\.0\.1\b|\b0\.0\.0\.0\b|\[::1?\]|\b[a-z][a-z0-9+.-]*:\/\/|(^|[^\w.-])\/tmp(\/|\b)/i

const r1 = {
  meta: {
    type: 'problem',
    messages: {
      address: 'R1: endereço fixo ("{{text}}"). Leia host, URL e pasta da configuração da cópia (config/).',
      port: 'R1: porta fixa ({{text}}). Leia a porta da configuração da cópia (config/).',
    },
    schema: [],
  },
  create(context) {
    function checkText(node, text) {
      const match = typeof text === 'string' && text.match(FIXED_ADDRESS)
      if (match) context.report({ node, messageId: 'address', data: { text: match[0].trim() } })
    }
    function isPortNumber(node) {
      return node?.type === 'Literal' && typeof node.value === 'number' && node.value >= 1 && node.value <= 65535
    }
    return {
      Literal(node) {
        checkText(node, node.value)
      },
      TemplateElement(node) {
        checkText(node, node.value.cooked)
      },
      CallExpression(node) {
        const callee = node.callee
        const name = callee.type === 'MemberExpression' ? memberName(callee) : callee.name
        if (name === 'listen' && isPortNumber(node.arguments[0])) {
          context.report({ node: node.arguments[0], messageId: 'port', data: { text: node.arguments[0].value } })
        }
      },
      Property(node) {
        if (/^port$/i.test(propertyName(node.key) ?? '') && isPortNumber(node.value)) {
          context.report({ node: node.value, messageId: 'port', data: { text: node.value.value } })
        }
      },
    }
  },
}

// R2: só api/src/repositories/ conhece o PrismaClient. O resto da API fala com o
// banco pelos repositórios, inclusive o worker.
const r2 = {
  meta: {
    type: 'problem',
    messages: {
      prismaClient: 'R2: PrismaClient só pode ser usado em api/src/repositories/. Use um repositório.',
    },
    schema: [],
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (!String(node.source.value).startsWith('@prisma/client')) return
        for (const spec of node.specifiers) {
          if (spec.type === 'ImportSpecifier' && propertyName(spec.imported) === 'PrismaClient') {
            context.report({ node: spec, messageId: 'prismaClient' })
          }
        }
      },
      NewExpression(node) {
        const callee = node.callee
        const name = callee.type === 'MemberExpression' ? memberName(callee) : callee.name
        if (name === 'PrismaClient') context.report({ node, messageId: 'prismaClient' })
      },
      VariableDeclarator(node) {
        const init = node.init
        const fromPrisma =
          init?.type === 'CallExpression' &&
          init.callee.name === 'require' &&
          String(propertyName(init.arguments[0])).startsWith('@prisma/client')
        if (fromPrisma && destructures(node.id, 'PrismaClient')) {
          context.report({ node, messageId: 'prismaClient' })
        }
      },
    }
  },
}

export const balcaoPlugin = { rules: { g5, r1, r2 } }

// ID do gate de cada regra; qualquer outra regra de lint conta como G2.
export const ruleGateIds = { 'balcao/g5': 'G5', 'balcao/r1': 'R1', 'balcao/r2': 'R2' }
