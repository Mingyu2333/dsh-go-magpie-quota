import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { apply } from '../lib/index.js'

const chatA = { sessionId: 'fixture-chat-a' }
const chatB = { sessionId: 'fixture-chat-b' }
const stripId = 'magpie-quota-strip'
const toggleId = 'magpie-quota-toggle'

function fixture() {
  const strips = new Map()
  const taps = new Map()
  apply({ inject(_deps, callback) { callback({ dshGo: {
    strip(id, subscribe) { strips.set(id, subscribe) },
    on(id, handler) { taps.set(id, handler) },
    panel() {},
  } }) } })
  return {
    tap: (scope) => taps.get(toggleId)(scope),
    watch(scope, locale = 'zh-CN') {
      const history = []
      const dispose = strips.get(stripId)(scope, (value) => history.push(value), { locale })
      return { history, dispose, get text() { return history.at(-1)?.text } }
    },
  }
}

test('manifest puts a native capsule above the composer without a visible static strip fallback', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  const { contributes } = pkg.dshGo
  const [capsule] = contributes['composer.actions']
  const [strip] = contributes['composer.strip']
  assert.equal(capsule.id, toggleId)
  assert.equal(capsule.effect, undefined)
  assert.deepEqual(capsule.label, { zh: '余额', en: 'Balance' })
  assert.equal(strip.id, stripId)
  assert.equal(strip.text, undefined)
  assert.equal(strip.panel, 'magpie-quota-panel')
})

test('tap expands and collapses localized strips in the tapped session without any gateway calls', (t) => {
  const fetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = async () => { fetchCalls++; throw new Error('unexpected network call') }
  t.after(() => { globalThis.fetch = fetch })
  const host = fixture()
  const zh = host.watch(chatA)
  const en = host.watch(chatA, 'en-US')
  const other = host.watch(chatB)
  assert.equal(zh.text, '')
  assert.equal(en.text, '')
  host.tap(chatA)
  assert.equal(zh.text, 'Magpie余额')
  assert.equal(en.text, 'Magpie balance')
  assert.ok([...zh.text].length <= 24 && [...en.text].length <= 24)
  assert.equal(other.text, '')
  assert.equal(other.history.length, 1)
  host.tap(chatA)
  assert.equal(zh.text, '')
  assert.equal(en.text, '')
  host.tap(chatA)
  host.tap(chatA)
  assert.equal(zh.text, '')
  assert.equal(fetchCalls, 0)
})

test('late subscriptions and remounts restore state without publishing to disposed feeds', () => {
  const host = fixture()
  host.tap(chatA)
  const first = host.watch(chatA)
  const peer = host.watch(chatA)
  assert.equal(first.text, 'Magpie余额')
  first.dispose()
  host.tap(chatA)
  assert.equal(first.history.length, 1)
  assert.equal(peer.text, '')
  host.tap(chatA)
  assert.equal(host.watch(chatA, 'en-US').text, 'Magpie balance')
})

test('a new chat with no session ID and a fresh engine keep independent state', () => {
  const host = fixture()
  const newChat = host.watch({})
  const existing = host.watch(chatA)
  host.tap({})
  assert.equal(newChat.text, 'Magpie余额')
  assert.equal(existing.text, '')
  host.tap(chatA)
  const restarted = fixture()
  assert.equal(restarted.watch(chatA).text, '')
  assert.equal(restarted.watch({}).text, '')
})

test('remembered expanded sessions are bounded and eviction hides an old active strip', () => {
  const host = fixture()
  const oldest = host.watch(chatA)
  host.tap(chatA)
  assert.equal(oldest.text, 'Magpie余额')
  for (let i = 0; i < 128; i++) host.tap({ sessionId: 'fixture-extra-' + i })
  assert.equal(oldest.text, '')
  assert.equal(host.watch({ sessionId: 'fixture-extra-127' }).text, 'Magpie余额')
})
