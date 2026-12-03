import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildLogLines,
  buildLogStatus,
  gatewayEndpoint,
  markRefreshRequest,
  name,
  pendingRefreshCount,
  resetStateForTest,
  takeRefreshRequest,
  version,
} from '../lib/index.js'
import {
  cleanDetail,
  clearLog,
  log,
  logCapacity,
  logCount,
  logEntries,
  logText,
} from '../lib/log.js'

// 日志与刷新标记都是进程内的诊断状态，测试只用虚构代码串，不接触真实网关。

test('plugin identifies its demo version', () => {
  assert.equal(name, 'local-magpie-quota')
  assert.equal(version, '0.0.2')
})

test('log ring drops the oldest entries at capacity', () => {
  clearLog()
  for (let index = 1; index <= logCapacity() + 5; index++) {
    log('info', `evt-${index}`)
  }
  assert.equal(logCount(), logCapacity())
  const entries = logEntries()
  assert.equal(entries[0].code, 'evt-6')
  assert.equal(entries.at(-1).code, `evt-${logCapacity() + 5}`)
  clearLog()
})

test('log details are single line, trimmed and bounded', () => {
  assert.equal(cleanDetail('a\nb\tc   d'), 'a b c d')
  assert.equal(cleanDetail('x'.repeat(500)).length, 140)
  assert.equal(cleanDetail(undefined), '')

  clearLog()
  const entry = log('info', 'with\nnewline', 'detail\u0000with\u0007controls')
  assert.equal(entry.code, 'with newline')
  assert.equal(entry.detail, 'detail with controls')
  clearLog()
})

test('copied log text stays inside the copy effect limit', () => {
  clearLog()
  for (let index = 0; index < logCapacity(); index++) {
    log('info', 'evt', 'd'.repeat(140))
  }
  const text = logText()
  assert.ok(text.length > 0)
  assert.ok(text.length <= 7000, `log text was ${text.length} chars`)
  // 最新的一条在末尾，便于从剪贴板里读到最近发生的事。
  assert.match(text.trimEnd().split('\n').at(-1), /evt/)
  clearLog()
})

test('log panel renders newest-first accordion items with level tones', () => {
  clearLog()
  log('info', 'fetch.ok', 'status=200 items=2')
  log('warn', 'cache.retained', 'reason=http-500')
  log('error', 'fetch.failed', 'code=ECONNREFUSED')

  const lines = buildLogLines('zh')
  assert.equal(lines.length, 3)
  assert.match(lines[0].label, /fetch.failed/)
  assert.equal(lines[0].children[0].type, 'callout')
  assert.equal(lines[0].children[0].tone, 'bad')
  assert.equal(lines[1].children[0].tone, 'warn')
  assert.equal(lines[2].children[0].type, 'text')
  assert.ok(lines.every((line) => line.label.length <= 190))

  const status = buildLogStatus('zh')
  assert.match(status, /^v0\.0\.2/)
  assert.match(status, /error 1/)
  assert.match(status, /gateway=/)
  clearLog()
})

test('a pending refresh request is consumed once and expires on its own', () => {
  resetStateForTest()
  const now = Date.now()
  markRefreshRequest('session:fixture', now)
  assert.equal(pendingRefreshCount(), 1)
  assert.equal(takeRefreshRequest('session:fixture', now + 1000), 'fresh')
  assert.equal(takeRefreshRequest('session:fixture', now + 1000), 'none')

  // 超过 TTL 的标记会被丢弃，避免 App 未重建订阅时留下幽灵刷新。
  markRefreshRequest('features', now)
  assert.equal(takeRefreshRequest('features', now + 10 * 60 * 1000), 'expired')
  assert.equal(pendingRefreshCount(), 0)

  // 新标记会顺带清理过期标记。
  markRefreshRequest('stale', now)
  markRefreshRequest('fresh', now + 5 * 60 * 1000)
  assert.equal(pendingRefreshCount(), 1)
  resetStateForTest()
})

test('gateway endpoint reports its source without echoing credentials', () => {
  const previous = process.env.MAGPIE_GATEWAY_URL
  delete process.env.MAGPIE_GATEWAY_URL
  const fallback = gatewayEndpoint()
  assert.equal(fallback.source, 'default')
  assert.equal(fallback.origin, 'http://127.0.0.1:3425')
  assert.equal(fallback.path, '/v1/magpie/quotas')

  process.env.MAGPIE_GATEWAY_URL = 'http://user:secret@127.0.0.1:9999/gw'
  const custom = gatewayEndpoint()
  assert.equal(custom.source, 'env')
  assert.ok(custom.path.endsWith('/v1/magpie/quotas'))
  assert.equal(custom.origin, 'http://127.0.0.1:9999')
  assert.ok(!custom.origin.includes('secret'))
  assert.ok(!custom.origin.includes('user'))

  process.env.MAGPIE_GATEWAY_URL = 'not a url'
  assert.equal(gatewayEndpoint().source, 'invalid')

  if (previous === undefined) delete process.env.MAGPIE_GATEWAY_URL
  else process.env.MAGPIE_GATEWAY_URL = previous
})
