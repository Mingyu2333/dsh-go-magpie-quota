import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSections } from '../lib/index.js'

function windowFor(window, locale = 'zh-CN') {
  const [section] = buildSections([{ name: 'Fixture account', windows: [{ name: 'Fixture window', ...window }] }], locale)
  return { title: section.label, nodes: section.children.find((node) => node.type === 'stack').children }
}

test('progress caption keeps the exact vendor amount, total and unit', () => {
  const { nodes } = windowFor({ used: 30, remaining: 70, amount: 30.125, limit: 100, unit: '点' })
  assert.deepEqual(nodes[0], {
    type: 'progress', value: 30, max: 100, label: 'Fixture window',
    caption: '已用 / 总额：30.125 / 100 点 · 剩余 70%',
  })
  assert.equal(windowFor({ used: 0, amount: 0, limit: 12, unit: 'credits' }, 'en-US').nodes[0].caption,
    'Used / total: 0 / 12 credits · Remaining 100%')
})

test('percent-only windows use the percentage scale and do not invent absolute amounts', () => {
  const { nodes } = windowFor({ remaining: 72, limit: 9000, unit: 'credits', display: 'Vendor reading' }, 'en-US')
  assert.equal(nodes[0].value, 28)
  assert.equal(nodes[0].caption, 'Used / total: 28% / 100% · Remaining 72% · Vendor reading')
  assert.equal(windowFor({ used: 0, limit: 9000, unit: 'credits' }).nodes[0].caption,
    '已用 / 总额：0% / 100% · 剩余 100%')
})

test('wallet, text-only and unlimited readings do not turn upstream zeroes into percentages', () => {
  const wallet = windowFor({ used: 0, remaining: 100, balance: 0, unit: 'credits' }, 'en-US')
  assert.equal(wallet.nodes[0].text, 'Fixture window · 0 credits')
  assert.match(wallet.title, /0 credits/)
  assert.equal(wallet.nodes.some(({ type }) => type === 'progress'), false)
  assert.equal(windowFor({ used: 0, remaining: 100, text: true, display: 'Fixture vendor text' }).nodes[0].text,
    'Fixture window · Fixture vendor text')
  assert.equal(windowFor({ used: 0, remaining: 100, unlimited: true }).nodes[0].text,
    'Fixture window · 不限量')
})

test('out-of-range readings and missing totals keep textual counts with no fabricated progress', () => {
  const text = windowFor({ used: 130, remaining: 0, amount: 130, limit: 100, unit: '点' })
  assert.equal(text.nodes[0].type, 'text')
  assert.equal(text.nodes[0].text, 'Fixture window · 已用 / 总额：130 / 100 点')
  assert.equal(windowFor({ amount: 6.25, limit: 0, unit: '点' }).nodes[0].text, 'Fixture window · 6.25 点')
  assert.equal(windowFor({}).nodes[0].text, 'Fixture window · 未提供可显示的额度字段')
})
