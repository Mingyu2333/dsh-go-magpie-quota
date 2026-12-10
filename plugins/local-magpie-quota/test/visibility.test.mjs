import assert from 'node:assert/strict'
import test from 'node:test'
import { access, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { apply, resetStateForTest } from '../lib/index.js'
import { createVisibilityStore, entryVisibilityKey, visibilityFile, visibilityPage } from '../lib/visibility.js'

const alice = { provider: 'fixture-provider', kind: 'subscription', name: 'Fixture project', user: 'Fixture A' }
const bob = { ...alice, user: 'Fixture B' }
const keyA = entryVisibilityKey(alice)
const keyB = entryVisibilityKey(bob)
const session = { sessionId: 'fixture-session' }

async function fixtureHome(t) {
  const home = await mkdtemp(join(tmpdir(), 'magpie-visibility-test-'))
  t.after(() => rm(home, { recursive: true, force: true, maxRetries: 4, retryDelay: 50 }))
  return home
}

test('visibility distinguishes accounts, kind and origin without using changing values', () => {
  assert.match(keyA, /^[a-f0-9]{64}$/)
  assert.notEqual(keyA, keyB)
  assert.notEqual(keyA, entryVisibilityKey({ ...alice, kind: 'plan' }))
  assert.notEqual(keyA, entryVisibilityKey({ ...alice, from: 'fixture-remote' }))
  assert.equal(keyA, entryVisibilityKey({ ...alice, balance: 'fixture-balance', plan: 'New plan', alias: 'New label' }))
  assert.equal(entryVisibilityKey({ provider: 'fixture-provider' }), null)
  const { rows } = visibilityPage([bob, alice, { ...alice, plan: 'New plan' }, {}], 0)
  assert.deepEqual(rows.map(({ key, count }) => [key, count]), [[keyB, 1], [keyA, 2], [null, 1]])
})

test('visibility stores only stable hashes and preserves concurrent independent updates', async (t) => {
  const file = visibilityFile(await fixtureHome(t))
  const first = createVisibilityStore(file)
  assert.equal(await first.load(), true)
  await assert.rejects(access(file), { code: 'ENOENT' })
  assert.deepEqual(await Promise.all([first.setHidden(keyA, true), first.setHidden(keyB, true),
    first.setHidden(keyA, true)]), ['ok', 'ok', 'ok'])
  const saved = JSON.parse(await readFile(file, 'utf8'))
  assert.deepEqual(saved, { version: 1, hiddenKeys: [keyA, keyB].sort() })
  const reopened = createVisibilityStore(file)
  assert.equal(await reopened.load(), true)
  assert.equal(reopened.isHidden(keyA), true)
  assert.equal(await reopened.setHidden(keyA, false), 'ok')
  assert.equal(reopened.isHidden(keyB), true)
  assert.equal(await reopened.showAll(), 'ok')
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { version: 1, hiddenKeys: [] })
})

test('malformed visibility settings stay untouched and a failed save keeps the old state', async (t) => {
  const file = visibilityFile(await fixtureHome(t))
  const badFile = join(dirname(file), 'malformed.json')
  const store = createVisibilityStore(file)
  assert.equal(await store.setHidden(keyA, true), 'ok')
  await writeFile(badFile, '{invalid', 'utf8')
  const bad = createVisibilityStore(badFile)
  assert.equal(await bad.load(), false)
  assert.equal(await bad.showAll(), 'read-error')
  assert.equal(await readFile(badFile, 'utf8'), '{invalid')

  await rename(file, file + '.original')
  await mkdir(file)
  assert.equal(await store.setHidden(keyB, true), 'write-error')
  assert.equal(store.isHidden(keyA), true)
  assert.equal(store.isHidden(keyB), false)
  assert.equal((await readdir(dirname(file))).some((name) => name.endsWith('.tmp')), false)
})

function mountPanels() {
  const panels = new Map()
  apply({ inject(_deps, callback) { callback({ dshGo: {
    on() {},
    strip() {},
    panel(id, definition) { panels.set(id, definition) },
  } }) } })
  return { quota: panels.get('magpie-quota-panel'), manager: panels.get('magpie-quota-visibility') }
}

function watchPanel(t, panel, scope = session, locale = 'zh-CN') {
  let last
  const waiters = new Set()
  const dispose = panel.data(scope, (data) => {
    last = data
    for (const waiter of waiters) {
      if (waiter.matches(data)) { waiters.delete(waiter); waiter.resolve(data) }
    }
  }, { locale })
  t.after(dispose)
  return {
    close: dispose,
    get current() { return last },
    until(matches) {
      if (last && matches(last)) return Promise.resolve(last)
      return new Promise((resolve) => waiters.add({ matches, resolve }))
    },
  }
}

async function fixtureGateway(t, entries) {
  resetStateForTest()
  const previousHome = process.env.DSH_HOME
  const previousGateway = process.env.MAGPIE_GATEWAY_URL
  const previousFetch = globalThis.fetch
  process.env.DSH_HOME = await fixtureHome(t)
  process.env.MAGPIE_GATEWAY_URL = 'http://127.0.0.1:3425'
  const mock = { entries, calls: 0 }
  globalThis.fetch = async () => {
    mock.calls++
    return new Response(JSON.stringify(mock.entries), { headers: { 'content-type': 'application/json' } })
  }
  t.after(() => {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousGateway === undefined) delete process.env.MAGPIE_GATEWAY_URL
    else process.env.MAGPIE_GATEWAY_URL = previousGateway
    globalThis.fetch = previousFetch
    resetStateForTest()
  })
  return mock
}

function setRow(manager, row) {
  assert.equal(row.action.id, 'setVisibility')
  return manager.actions.setVisibility(session, { locale: 'zh-CN', value: row.action.args })
}

function hasLabel(data, name) {
  return data.sections.some(({ label }) => label.includes(name))
}

test('hide, restore and refresh share preferences without querying on toggles or restart', { timeout: 10_000 }, async (t) => {
  const gateway = await fixtureGateway(t, [alice, bob])
  let { quota, manager } = mountPanels()
  const zh = watchPanel(t, quota)
  const en = watchPanel(t, quota, {}, 'en-US')
  const settings = watchPanel(t, manager)
  await settings.until((data) => data.status === '请先在额度面板手动刷新。')
  assert.equal(gateway.calls, 0)
  assert.deepEqual(quota.actions.openVisibility(), { open: 'panel:magpie-quota-visibility' })
  quota.actions.refresh(session, { locale: 'zh-CN' })
  await settings.until((data) => data.items.length === 2)
  assert.equal(gateway.calls, 1)
  assert.equal(hasLabel(zh.current, 'Fixture A'), true)
  await setRow(manager, settings.current.items[0])
  assert.equal(hasLabel(zh.current, 'Fixture A'), false)
  assert.equal(hasLabel(en.current, 'Fixture B'), true)
  assert.equal(hasLabel(en.current, 'Fixture A'), false)
  assert.equal(settings.current.items[0].trailing, '显示')
  await setRow(manager, settings.current.items[1])
  assert.match(zh.current.status, /所有项目已隐藏/)
  assert.equal(settings.current.items.length, 2)
  await setRow(manager, settings.current.items[1])
  assert.equal(hasLabel(zh.current, 'Fixture B'), true)
  assert.equal(gateway.calls, 1)

  gateway.entries = [bob, { ...alice, user: 'Fixture new account' }, alice]
  quota.actions.refresh(session, { locale: 'zh-CN' })
  await settings.until((data) => data.items.length === 3)
  assert.equal(hasLabel(zh.current, 'Fixture new account'), true)
  assert.equal(hasLabel(zh.current, 'Fixture A'), false)
  assert.equal(gateway.calls, 2)

  zh.close(); en.close(); settings.close()
  resetStateForTest()
  ;({ quota, manager } = mountPanels())
  const reopened = watchPanel(t, quota)
  const reopenedSettings = watchPanel(t, manager)
  await reopenedSettings.until((data) => data.status === '请先在额度面板手动刷新。')
  assert.equal(gateway.calls, 2)
  gateway.entries = [alice, bob]
  quota.actions.refresh(session, { locale: 'zh-CN' })
  await reopenedSettings.until((data) => data.items.length === 2)
  assert.equal(hasLabel(reopened.current, 'Fixture A'), false)
  assert.equal(hasLabel(reopened.current, 'Fixture B'), true)
  assert.deepEqual(await manager.actions.setVisibility(session, { value: { key: 'a'.repeat(64), hidden: true } }),
    { toast: '项目已变化，请重新打开显示管理。' })
  await manager.actions.showAll(session, { locale: 'zh-CN' })
  assert.equal(hasLabel(reopened.current, 'Fixture A'), true)
  assert.equal(gateway.calls, 3)
})

test('manage entries past the main panel limit and filter before truncating', { timeout: 10_000 }, async (t) => {
  const gateway = await fixtureGateway(t, Array.from({ length: 21 }, (_, i) => ({
    provider: 'fixture-provider', name: 'Fixture #' + String(i + 1).padStart(2, '0'),
  })))
  const { quota, manager } = mountPanels()
  const main = watchPanel(t, quota)
  const settings = watchPanel(t, manager)
  const features = watchPanel(t, manager, {}, 'en-US')
  quota.actions.refresh(session, { locale: 'zh-CN' })
  await settings.until((data) => data.items.length === 20)
  assert.equal(hasLabel(main.current, 'Fixture #08'), false)
  manager.actions.nextPage(session)
  assert.equal(settings.current.status, '第 2 / 2 页')
  assert.equal(settings.current.items[0].title, 'Fixture #21')
  assert.equal(features.current.status, 'Page 1 of 2')
  await setRow(manager, settings.current.items[0])
  assert.equal(settings.current.items[0].trailing, '显示')
  manager.actions.previousPage(session)
  await setRow(manager, settings.current.items[0])
  assert.equal(hasLabel(main.current, 'Fixture #01'), false)
  assert.equal(hasLabel(main.current, 'Fixture #08'), true)
  assert.equal(gateway.calls, 1)
})
