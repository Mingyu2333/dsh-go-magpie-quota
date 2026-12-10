import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply, buildSections, normalizeMagpieResponse, resetStateForTest } from '../lib/index.js'

// 这些只是单元测试夹具，不会进入插件运行时或被显示成真实额度。
test('manual refresh starts one GET, updates the panel, and retains cache on failure', { timeout: 10_000 }, async (t) => {
  resetStateForTest()
  const originalGateway = process.env.MAGPIE_GATEWAY_URL
  const originalFetch = globalThis.fetch
  const originalHome = process.env.DSH_HOME
  const home = await mkdtemp(join(tmpdir(), 'magpie-quota-test-'))
  process.env.DSH_HOME = home
  let cancel
  t.after(async () => {
    cancel?.()
    globalThis.fetch = originalFetch
    if (originalGateway === undefined) delete process.env.MAGPIE_GATEWAY_URL
    else process.env.MAGPIE_GATEWAY_URL = originalGateway
    if (originalHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = originalHome
    resetStateForTest()
    await rm(home, { recursive: true, force: true })
  })
  process.env.MAGPIE_GATEWAY_URL = 'http://127.0.0.1:3425'
  const registrations = { panels: new Map(), strips: new Map() }
  const host = { inject(_deps, callback) { callback({ dshGo: { on() {}, strip(id, definition) { registrations.strips.set(id, definition) }, panel(id, definition) { registrations.panels.set(id, definition) } } }) } }
  apply(host)
  const panel = registrations.panels.get('magpie-quota-panel')
  const history = []
  let resolveDone, resolveFailure, releaseResponse, resolveFetchStarted
  const completed = new Promise(resolve => { resolveDone = resolve })
  const failed = new Promise(resolve => { resolveFailure = resolve })
  const responseGate = new Promise(resolve => { releaseResponse = resolve })
  const fetchStarted = new Promise(resolve => { resolveFetchStarted = resolve })
  const scope = { sessionId: 'fixture-session' }
  cancel = panel.data(scope, value => { history.push(value); if (value.status === '已读取 1 项。') resolveDone(); if (value.status.startsWith('读取失败')) resolveFailure(value) }, { locale: 'zh-CN' })
  let fetchedUrl, fetchCalls = 0
  globalThis.fetch = async (url, options) => { fetchCalls++; fetchedUrl = String(url); assert.equal(options.method, 'GET'); resolveFetchStarted(); await responseGate; return { ok: true, status: 200, headers: { get: name => name === 'content-type' ? 'application/json' : null }, text: async () => JSON.stringify([{ provider: 'fixture-provider', name: 'Fixture account', balance: 'fixture credits' }]) } }
  const first = await panel.actions.refresh(scope, { locale: 'zh-CN' })
  const second = await panel.actions.refresh(scope, { locale: 'zh-CN' })
  assert.equal(first.toast, '正在读取 Magpie…')
  assert.equal(second.toast, '正在读取 Magpie…')
  await fetchStarted
  assert.equal(fetchCalls, 1)
  releaseResponse()
  await completed
  assert.match(fetchedUrl, /\/v1\/magpie\/quotas$/)
  assert.equal(history.some(value => value.status.includes('正在读取')), true)
  assert.equal(history.at(-1).sections[0].label.includes('Fixture account'), true)
  assert.equal(history.at(-1).status, '已读取 1 项。')
  globalThis.fetch = async (_url, options) => { fetchCalls++; assert.equal(options.method, 'GET'); throw Object.assign(new Error('fixture-network-error'), { code: 'ECONNREFUSED' }) }
  const failureToast = await panel.actions.refresh(scope, { locale: 'en-US' })
  assert.equal(failureToast.toast, 'Reading Magpie…')
  const failureData = await failed
  assert.equal(fetchCalls, 2)
  assert.match(failureData.status, /读取失败/)
  assert.equal(failureData.sections[0].label.includes('Fixture account'), true)
})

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
    name: 'Fixture account',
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
