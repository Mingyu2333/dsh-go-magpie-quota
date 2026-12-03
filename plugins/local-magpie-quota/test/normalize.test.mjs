import assert from 'node:assert/strict'
import test from 'node:test'
import { buildSections, normalizeMagpieResponse } from '../lib/index.js'

// 这些只是单元测试夹具，不会进入插件运行时或被显示成真实额度。
test('accepts Magpie quota response envelopes', () => {
  const row = { provider: 'fixture-provider', name: 'Fixture' }
  assert.deepEqual(normalizeMagpieResponse({ object: 'list', data: [row] }), [row])
  assert.deepEqual(normalizeMagpieResponse([row]), [row])
})

test('turns usage windows into collapsed details with progress and expiry', () => {
  const sections = buildSections([{
    provider: 'fixture-provider',
    name: 'Fixture account',
    balance: 'fixture credits',
    windows: [{
      name: 'Fixture window',
      used: 20,
      remaining: 80,
      runsOut: 2,
      runsOutAt: '2030-01-02T03:04:05Z',
      unit: 'credits',
    }],
  }])

  assert.equal(sections.length, 1)
  assert.match(sections[0].label, /fixture credits/i)
  assert.equal(sections[0].children.some((child) => child.type === 'stack'
    && child.children.some((nested) => nested.type === 'progress')), true)
  assert.equal(sections[0].children.some((child) => child.type === 'stack'
    && child.children.some((nested) => nested.type === 'callout')), true)
})

test('keeps out-of-range counters as raw values, not percentage progress', () => {
  const sections = buildSections([{
    provider: 'fixture-provider',
    name: 'Fixture token window',
    windows: [{ name: 'Fixture token window', used: 150, remaining: -50, display: '150 / 100 tokens', unit: 'tokens' }],
  }])
  const windowStack = sections[0].children.find((child) => child.type === 'stack')
  assert.equal(windowStack.children.some((child) => child.type === 'progress'), false)
  assert.equal(windowStack.children.some((child) => child.type === 'text' && child.text.includes('150 / 100 tokens')), true)
})

test('marks past expiry timestamps as expired', () => {
  const sections = buildSections([{
    provider: 'fixture-provider',
    name: 'Fixture account',
    windows: [{ name: 'Fixture credits', runsOut: 1, runsOutAt: '2000-01-01T00:00:00Z', unit: 'credits' }],
  }])
  const windowStack = sections[0].children.find((child) => child.type === 'stack')
  const expiry = windowStack.children.find((child) => child.type === 'callout')
  assert.equal(expiry.tone, 'bad')
  assert.match(expiry.text, /已到期/)
})

test('keeps eight quota entries visible without an omission row', () => {
  const entries = Array.from({ length: 8 }, (_, index) => ({
    provider: 'fixture-provider',
    name: `Fixture ${index + 1}`,
  }))
  const sections = buildSections(entries)

  assert.equal(sections.length, 8)
  assert.match(sections[7].label, /Fixture 8/)
})

test('caps accordion groups at eight and reports omitted entries', () => {
  const entries = Array.from({ length: 9 }, (_, index) => ({
    provider: 'fixture-provider',
    name: `Fixture ${index + 1}`,
  }))
  const sections = buildSections(entries)

  assert.equal(sections.length, 8)
  assert.match(sections[6].label, /Fixture 7/)
  assert.match(sections[7].label, /2 项/)
})

test('rejects unrecognized response shapes instead of silently showing zero', () => {
  assert.throws(() => normalizeMagpieResponse({ data: { rows: [] } }), /unsupported-response/)
})
