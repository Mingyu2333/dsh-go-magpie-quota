// Magpie 余额 Demo 0.0.4：只读 Magpie 网关，不直接访问供应商。
//
// 0.0.3 修复手动刷新：面板动作直接发起一次 GET，并更新当前面板订阅；
// 不再假定 `{ refresh: true }` 会重建 data feed。日志仍不含账户、额度或响应正文。

import {
  clearLog,
  entryLine,
  error,
  info,
  logCapacity,
  logCount,
  logCounts,
  logEntries,
  logText,
  warn,
} from './log.js'
import { createVisibilityStore, entryVisibilityKey, visibilityPage } from './visibility.js'

const VERSION = '0.0.4'
const DEFAULT_GATEWAY = 'http://127.0.0.1:3425'
const QUOTA_PATH = '/v1/magpie/quotas'
const MAX_RESPONSE_BYTES = 512 * 1024
const MAX_PANEL_DATA_BYTES = 24 * 1024
const MAX_PANEL_COMPONENTS = 100
// App 的 accordion 最多显示 8 组；若项目更多，最后一组留作省略提示。
const MAX_VISIBLE_ENTRIES = 8
const MAX_WINDOWS_PER_ENTRY = 6
const STALE_AFTER_MS = 5 * 60 * 1000
// 日志面板每次最多展示的条数（新→旧）。
const MAX_LOG_LINES = 16

// Demo 只使用进程内缓存；重启引擎后会重新从 Magpie 读取。
const cache = {
  entries: null,
  readAt: null,
  loading: false,
  failed: false,
  lastError: '',
}

// 同一引擎内合并并发刷新，避免多会话同时点击时重复请求 Magpie。
let inFlight = null
// 保留当前面板的数据推送回调，使手动刷新完成后能直接更新已打开的面板。
const panelSubscribers = new Set()

const words = {
  zh: {
    initial: '尚未读取额度；点按“手动刷新”查询 Magpie。',
    loading: '正在读取 Magpie…',
    failed: '读取失败；仍展示上次缓存（可能已过期），请手动刷新。',
    stale: '缓存已超过 5 分钟；仍显示旧数据，点按手动刷新获取最新结果。',
    empty: 'Magpie 返回了空项目列表。',
    count: (n) => `已读取 ${n} 项。`,
    omitted: (n) => `部分项目因面板容量未显示（${n} 项）。`,
    windowsOmitted: (n) => `部分额度窗口因面板容量未显示（${n} 个）。`,
    expired: '已到期',
    updated: '查询时间',
    refresh: '手动刷新',
    provider: '供应商',
    account: '账户',
    plan: '套餐',
    kind: '类型',
    balance: '余额／积分',
    used: '已用',
    usedTotal: (ratio) => '已用 / 总额：' + ratio,
    remaining: '剩余',
    reset: '额度重置',
    expires: '即将到期',
    expiryUnknownAmount: '到期数量未提供',
    unlimited: '不限量',
    noValue: '未提供可显示的额度字段',
    badEntry: 'Magpie 返回了无法识别的项目',
    noWindow: '没有额度窗口',
    gatewayError: '无法连接 Magpie 网关。请确认网关运行，并检查 MAGPIE_GATEWAY_URL。',
    formatError: 'Magpie 返回的数据格式暂不支持。',
    manageVisibility: '管理显示',
    visibilityLoading: '正在读取显示设置…',
    visibilityReadFailed: '显示设置读取失败；暂按全部显示。',
    visibilitySaveFailed: '未能保存显示设置，旧设置已保留。',
    visibilityLimit: '隐藏项已达上限，请先恢复部分项目。',
    visibilityMissing: '项目已变化，请重新打开显示管理。',
    visibilityInitial: '请先在额度面板手动刷新。',
    visibilityPage: (page, pages) => '第 ' + page + ' / ' + pages + ' 页',
    previousPage: '上一页',
    nextPage: '下一页',
    showAll: '显示全部',
    hideItem: '隐藏',
    showItem: '显示',
    itemHidden: '已隐藏',
    itemShown: '已显示',
    noIdentity: '项目标识缺失',
    sharedIdentity: (n) => n + ' 条记录共用设置',
    allHidden: '所有项目已隐藏；可在「管理显示」中恢复。',
    hiddenCount: (n) => '已隐藏 ' + n + ' 项',
    openLog: '运行日志',
    logTitle: 'Magpie 运行日志',
    logHint: '只含代码、计数与耗时，不含账户、额度或响应正文。时间为 UTC。',
    copyLog: '复制日志',
    clearLog: '清空',
    logEmpty: '暂无日志记录。',
    logCopied: '日志已复制',
    logCleared: '日志已清空',
    logNoDetail: '（无附加信息）',
    logCount: (n, cap) => `已记录 ${n}/${cap} 条`,
  },
  en: {
    initial: 'Not loaded yet. Tap “Refresh” to query Magpie.',
    loading: 'Reading Magpie…',
    failed: 'Read failed. Previously cached data, if any, is retained and may be stale; refresh manually.',
    stale: 'Cache is older than five minutes; old data remains visible. Tap refresh to update it.',
    empty: 'Magpie returned an empty list.',
    count: (n) => `${n} item(s) loaded.`,
    omitted: (n) => `${n} item(s) omitted to fit the panel limit.`,
    windowsOmitted: (n) => `${n} quota window(s) omitted to fit the panel limit.`,
    expired: 'Expired',
    updated: 'Queried',
    refresh: 'Refresh',
    provider: 'Provider',
    account: 'Account',
    plan: 'Plan',
    kind: 'Kind',
    balance: 'Balance / credits',
    used: 'Used',
    usedTotal: (ratio) => 'Used / total: ' + ratio,
    remaining: 'Remaining',
    reset: 'Quota resets',
    expires: 'Expiring soon',
    expiryUnknownAmount: 'Amount not provided',
    unlimited: 'Unlimited',
    noValue: 'No displayable quota field was returned',
    badEntry: 'Magpie returned an unrecognized item',
    noWindow: 'No quota windows',
    gatewayError: 'Cannot reach the Magpie gateway. Check that it is running and verify MAGPIE_GATEWAY_URL.',
    formatError: 'The Magpie response format is not supported yet.',
    manageVisibility: 'Manage visibility',
    visibilityLoading: 'Loading visibility settings…',
    visibilityReadFailed: 'Could not load visibility settings; showing all entries.',
    visibilitySaveFailed: 'Save failed; previous settings kept.',
    visibilityLimit: 'Hidden-entry limit reached.',
    visibilityMissing: 'Entry changed; reopen visibility settings.',
    visibilityInitial: 'Refresh from the quota panel first.',
    visibilityPage: (page, pages) => 'Page ' + page + ' of ' + pages,
    previousPage: 'Previous',
    nextPage: 'Next',
    showAll: 'Show all',
    hideItem: 'Hide',
    showItem: 'Show',
    itemHidden: 'Hidden',
    itemShown: 'Shown',
    noIdentity: 'No stable identity',
    sharedIdentity: (n) => n + ' records share this setting',
    allHidden: 'All entries are hidden. Use Manage visibility to restore them.',
    hiddenCount: (n) => n + ' hidden',
    openLog: 'Run log',
    logTitle: 'Magpie run log',
    logHint: 'Codes, counts and durations only; no accounts, balances or response bodies. Times are UTC.',
    copyLog: 'Copy log',
    clearLog: 'Clear',
    logEmpty: 'No log entries yet.',
    logCopied: 'Log copied',
    logCleared: 'Log cleared',
    logNoDetail: '(no detail)',
    logCount: (n, cap) => `${n}/${cap} entries`,
  },
}

function languageOf(value) {
  return String(value || '').toLowerCase().startsWith('en') ? 'en' : 'zh'
}

function safeText(value, limit = 160) {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'string' ? value : String(value)
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit)
}

function numeric(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return null
}

function numberText(value) {
  const n = numeric(value)
  if (n === null) return ''
  return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(1)))
}

function balanceText(value) {
  if (typeof value === 'string' || typeof value === 'number') return safeText(value, 96)
  if (value && typeof value === 'object') {
    // 只读常见展示字段；不把未知对象整段序列化到界面。
    if (value.display !== undefined) return safeText(value.display, 96)
    if (value.amount !== undefined) {
      return [safeText(value.amount, 48), safeText(value.unit, 32)].filter(Boolean).join(' ')
    }
  }
  return ''
}

function parseTimestamp(value) {
  if (value === null || value === undefined || value === '') return null
  const date = typeof value === 'number'
    // Magpie 的时间通常是 ISO 文本；同时兼容秒或毫秒时间戳。
    ? new Date(value < 1e12 ? value * 1000 : value)
    : new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

function timestampText(value, locale) {
  const date = parseTimestamp(value)
  if (!date) return ''
  try {
    return new Intl.DateTimeFormat(locale === 'en' ? 'en' : 'zh-CN', {
      year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
    }).format(date)
  } catch {
    return date.toISOString()
  }
}

function scopeKey(scope) {
  return scope?.sessionId ? `session:${scope.sessionId}` : 'features'
}

// 日志里只写入口类型，不写会话标识本身。
function scopeTag(scope) {
  return scope?.sessionId ? 'session' : 'features'
}

/** 当前生效的网关地址来源与端点；不返回值可能含凭据的部分。 */
export function gatewayEndpoint() {
  const raw = String(process.env.MAGPIE_GATEWAY_URL || '').trim()
  const source = raw ? 'env' : 'default'
  const base = (raw || DEFAULT_GATEWAY).replace(/\/+$/, '')
  try {
    const url = new URL(`${base}${QUOTA_PATH}`)
    return { source, origin: `${url.protocol}//${url.host}`, path: url.pathname }
  } catch {
    return { source: 'invalid', origin: '(invalid-url)', path: '' }
  }
}

function mirrorFlag() {
  const value = String(process.env.MAGPIE_QUOTA_LOG || '').trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'on' || value === 'console' || value === 'debug'
}

/** 把异常收敛成短代码：既有本插件自抛的 http-500，也有网络层 ECONNREFUSED。 */
function errorCode(err) {
  const candidates = [err?.cause?.code, err?.code, err?.name, err?.message]
  for (const candidate of candidates) {
    if (typeof candidate !== 'string') continue
    if (/^[a-z0-9_.-]{1,40}$/i.test(candidate)) return candidate.slice(0, 40)
  }
  return 'error'
}

function notifyPanel(subscriber) {
  try {
    subscriber()
  } catch {
    // An expired subscriber must not interfere with other panels.
    warn('panel.emit.failed', 'code=emit-error')
  }
}

function subscribePanelData(render, emit) {
  const subscriber = () => emit(render())
  panelSubscribers.add(subscriber)
  notifyPanel(subscriber)
  return () => panelSubscribers.delete(subscriber)
}

/** 推送额度缓存和显示偏好的最新状态。 */
function emitPanelData() {
  for (const subscriber of panelSubscribers) notifyPanel(subscriber)
}

/** 仅测试使用：清空订阅引用与缓存，避免用例之间互相影响。 */
export function resetStateForTest() {
  panelSubscribers.clear()
  cache.entries = null
  cache.readAt = null
  cache.loading = false
  cache.failed = false
  cache.lastError = ''
  inFlight = null
}

/** 接受 CLI／HTTP 的数组，以及 Magpie HTTP 常用的 { data: [...] } 包装格式。 */
export function normalizeMagpieResponse(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.quotas)) return payload.quotas
  if (Array.isArray(payload?.items)) return payload.items
  throw new Error('unsupported-response')
}

function windowReading(window, t) {
  const display = safeText(window?.display, 96)
  const unit = safeText(window?.unit, 32)
  if (window?.unlimited === true) return { text: t.unlimited }
  if (window?.text === true) return { text: display }
  const balance = numeric(window?.balance)
  if (balance !== null) {
    return { text: display || [String(balance), unit].filter(Boolean).join(' ') }
  }

  // Magpie's used/remaining are percentages; amount/limit are vendor counts.
  const amount = numeric(window?.amount)
  const limit = numeric(window?.limit)
  const hasAmount = amount !== null && amount >= 0
  const counts = hasAmount && limit > 0 ? (amount + ' / ' + limit + ' ' + unit).trim() : ''
  const used = numeric(window?.used)
  const remaining = numeric(window?.remaining)
  const percentages = [used, remaining].filter((n) => n !== null)
  if (percentages.length && percentages.every((n) => n >= 0 && n <= 100)) {
    const usedPercent = used ?? (100 - remaining)
    return { used: usedPercent, remaining: remaining ?? (100 - usedPercent), counts, display }
  }

  const raw = [used !== null && (t.used + ': ' + numberText(used)),
    remaining !== null && (t.remaining + ': ' + numberText(remaining))].filter(Boolean).join(' · ')
  return { text: counts ? t.usedTotal(counts)
    : display || (hasAmount ? [String(amount), unit].filter(Boolean).join(' ') : raw) }
}

function summaryFor(entry, locale) {
  const t = words[locale]
  const balance = balanceText(entry?.balance)
  if (balance) return balance
  const windows = Array.isArray(entry?.windows) ? entry.windows : []
  let summary = ''
  for (const window of windows) {
    const name = safeText(window?.name, 48)
    const reading = windowReading(window, t)
    if (reading.used !== undefined) return (name || t.remaining) + ' ' + numberText(reading.remaining) + '%'
    if (!summary && reading.text) summary = [name, reading.text].filter(Boolean).join(' ')
  }
  return summary || t.noValue
}

function windowView(window, locale) {
  const t = words[locale]
  const name = safeText(window?.name, 64) || t.noWindow
  const reading = windowReading(window, t)
  const children = []

  if (reading.used !== undefined) {
    const ratio = reading.counts || (numberText(reading.used) + '% / 100%')
    const caption = [t.usedTotal(ratio), t.remaining + ' ' + numberText(reading.remaining) + '%']
    if (!reading.counts && reading.display) caption.push(reading.display)
    children.push({ type: 'progress', value: reading.used, max: 100, label: name, caption: caption.join(' · ') })
  } else {
    children.push({ type: 'text', text: name + ' · ' + (reading.text || t.noValue) })
  }

  const resetAt = timestampText(window?.resetsAt, locale)
  if (resetAt) children.push({ type: 'text', text: `${t.reset}：${resetAt}`, tone: 'muted' })

  // runsOutAt 是常规重置之外将失效的额度时间；过去的时间明确标作已到期。
  const expiryDate = parseTimestamp(window?.runsOutAt)
  if (expiryDate) {
    const expired = expiryDate.getTime() <= Date.now()
    const expiring = numeric(window?.runsOut)
    const unit = safeText(window?.unit, 32)
    const amountText = expiring !== null
      ? `${expired ? t.expired : t.expires} ${numberText(expiring)} ${unit}`.trim()
      : `${expired ? t.expired : t.expires} · ${t.expiryUnknownAmount}`
    children.push({
      type: 'callout',
      text: `${amountText} · ${timestampText(expiryDate.getTime(), locale)}`,
      tone: expired ? 'bad' : 'warn',
    })
  }

  return { type: 'stack', children }
}

function viewNodeCount(value) {
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + viewNodeCount(item), 0)
  if (!value || typeof value !== 'object') return 0
  return (typeof value.type === 'string' ? 1 : 0) + viewNodeCount(value.children)
}

function sectionSize(section) {
  return 1 + viewNodeCount(section.children)
}

/** 将 Magpie 条目转换为默认收起分组，并限制视图体积以符合 App 面板预算。 */
export function buildSections(entries, locale = 'zh') {
  const lang = languageOf(locale)
  const t = words[lang]
  const sections = []
  let components = 0
  let bytes = 0
  let omitted = 0
  const input = Array.isArray(entries) ? entries : []
  // 多于 8 项时预留最后一组，明确告知用户还有项目未显示。
  const entryLimit = input.length > MAX_VISIBLE_ENTRIES
    ? MAX_VISIBLE_ENTRIES - 1
    : MAX_VISIBLE_ENTRIES

  for (let index = 0; index < input.length; index++) {
    if (sections.length >= entryLimit) {
      omitted = input.length - index
      break
    }
    const entry = input[index]
    let section
    if (!entry || typeof entry !== 'object') {
      section = { label: t.badEntry, children: [{ type: 'text', text: t.badEntry }] }
    } else {
      const provider = safeText(entry.provider, 80)
      const name = safeText(entry.name, 100) || provider || t.badEntry
      const account = safeText(entry.user, 96)
      const plan = safeText(entry.plan, 80)
      const labelParts = [name]
      if (account && account !== name) labelParts.push(account)
      labelParts.push(summaryFor(entry, lang))

      const children = []
      const metadata = [
        provider && `${t.provider}：${provider}`,
        account && `${t.account}：${account}`,
        plan && `${t.plan}：${plan}`,
        entry.kind && `${t.kind}：${safeText(entry.kind, 48)}`,
      ].filter(Boolean)
      if (metadata.length) children.push({ type: 'text', text: metadata.join(' · '), tone: 'muted' })

      const balance = balanceText(entry.balance)
      if (balance) children.push({ type: 'metric', label: t.balance, value: balance })

      const windows = Array.isArray(entry.windows) ? entry.windows : []
      for (const window of windows.slice(0, MAX_WINDOWS_PER_ENTRY)) {
        children.push(windowView(window, lang))
      }
      if (windows.length > MAX_WINDOWS_PER_ENTRY) {
        const hidden = windows.length - MAX_WINDOWS_PER_ENTRY
        children.push({ type: 'text', text: t.windowsOmitted(hidden), tone: 'muted' })
      }
      if (entry.error) children.push({ type: 'callout', text: safeText(entry.error, 180), tone: 'warn' })
      if (!children.length) children.push({ type: 'text', text: t.noValue })
      section = { label: safeText(labelParts.join(' · '), 190), children }
    }

    const cost = sectionSize(section)
    const size = Buffer.byteLength(JSON.stringify(section), 'utf8')
    if (components + cost > MAX_PANEL_COMPONENTS || bytes + size > MAX_PANEL_DATA_BYTES) {
      omitted = input.length - index
      break
    }
    sections.push(section)
    components += cost
    bytes += size
  }

  // 最多 8 组：若项目或视图预算导致截断，用最后一组提示剩余数量。
  if (omitted > 0 && sections.length < MAX_VISIBLE_ENTRIES) {
    sections.push({ label: t.omitted(omitted), children: [{ type: 'text', text: t.omitted(omitted) }] })
  }
  return sections
}

function cacheState() {
  if (cache.loading) return 'loading'
  if (cache.failed) return 'failed'
  if (cache.entries === null) return 'empty-cache'
  return 'ready'
}

function panelData(locale, visibility) {
  const t = words[locale]
  const entries = cache.entries ?? []
  const waiting = visibility.status === 'loading'
  const visible = waiting ? [] : visibility.hasHidden
    ? entries.filter((entry) => !visibility.isHidden(entryVisibilityKey(entry)))
    : entries
  const hidden = waiting ? 0 : entries.length - visible.length
  const allHidden = hidden > 0 && !visible.length
  const readTime = cache.readAt ? Date.parse(cache.readAt) : NaN
  const stale = Number.isFinite(readTime) && Date.now() - readTime > STALE_AFTER_MS
  let status
  if (cache.loading) status = t.loading
  else if (cache.failed) status = cache.lastError ? `${t.failed} [${cache.lastError}]` : t.failed
  else if (cache.entries === null) status = t.initial
  else if (cache.entries.length === 0) status = t.empty
  else if (stale) status = t.stale
  else if (waiting) status = t.visibilityLoading
  else if (allHidden) status = t.allHidden
  else status = t.count(visible.length)
  if (visibility.status === 'read-error') status += ' · ' + t.visibilityReadFailed
  else if (hidden && status !== t.allHidden) status += ' · ' + (allHidden ? t.allHidden : t.hiddenCount(hidden))

  const updatedAt = cache.readAt
    ? `${t.updated}：${timestampText(cache.readAt, locale)}`
    : ''
  const emptyMessage = allHidden ? t.allHidden : status
  const sections = visible.length
    ? buildSections(visible, locale)
    : [{ label: emptyMessage, children: [{ type: 'text', text: emptyMessage }] }]
  return { status, updatedAt, sections }
}

function visibilityPanelData(locale, visibility, pager) {
  const t = words[locale]
  if (visibility.status !== 'ready') {
    return {
      status: visibility.status === 'loading' ? t.visibilityLoading : t.visibilityReadFailed,
      items: [],
    }
  }
  const { rows, page, pages } = visibilityPage(cache.entries, pager.page)
  pager.page = page
  const items = rows.map(({ entry, key, count }) => {
    const provider = safeText(entry?.provider, 80)
    const name = safeText(entry?.name, 100) || provider || t.badEntry
    const account = safeText(entry?.user, 96)
    const from = safeText(entry?.from, 80)
    const hidden = visibility.isHidden(key)
    return {
      title: safeText([name, account !== name && account].filter(Boolean).join(' · '), 180),
      subtitle: [hidden ? t.itemHidden : t.itemShown, provider !== name && provider, from,
        count > 1 && t.sharedIdentity(count)].filter(Boolean).join(' · '),
      trailing: key ? (hidden ? t.showItem : t.hideItem) : t.noIdentity,
      ...(key ? { action: { id: 'setVisibility', args: { key, hidden: !hidden } } } : {}),
    }
  })
  let status = t.visibilityPage(page + 1, pages)
  if (cache.loading) status = t.loading + ' · ' + status
  else if (cache.failed) status = t.failed + ' · ' + status
  else if (cache.entries === null) status = t.visibilityInitial
  else if (!cache.entries.length) status = t.empty
  return { status, items }
}

/** 日志面板的表头：版本、占用、计数、网关来源与缓存状态。 */
export function buildLogStatus(locale = 'zh') {
  const lang = languageOf(locale)
  const t = words[lang]
  const counts = logCounts()
  const endpoint = gatewayEndpoint()
  return [
    `v${VERSION}`,
    t.logCount(logCount(), logCapacity()),
    `info ${counts.info} · warn ${counts.warn} · error ${counts.error}`,
    `gateway=${endpoint.source}`,
    `cache=${cacheState()}`,
    `fetch=${inFlight ? 'running' : 'idle'}`,
  ].join(' · ')
}

/** 日志面板的分组：最新一条在最上面。 */
export function buildLogLines(locale = 'zh', limit = MAX_LOG_LINES) {
  const lang = languageOf(locale)
  const t = words[lang]
  return logEntries(limit).reverse().map((entry) => ({
    label: entryLine(entry).slice(0, 190),
    children: entry.detail
      ? [entry.level === 'info'
        ? { type: 'text', text: entry.detail, tone: 'muted' }
        : { type: 'callout', text: entry.detail, tone: entry.level === 'error' ? 'bad' : 'warn' }]
      : [{ type: 'text', text: t.logNoDetail, tone: 'muted' }],
  }))
}

async function readJsonLimited(response) {
  const contentLength = response.headers?.get?.('content-length')
  const advertisedLength = contentLength ? Number(contentLength) : NaN
  if (Number.isFinite(advertisedLength) && advertisedLength > MAX_RESPONSE_BYTES) {
    throw new Error('response-too-large')
  }

  const reader = response.body?.getReader?.()
  if (!reader) {
    const text = await response.text()
    const size = Buffer.byteLength(text, 'utf8')
    if (size > MAX_RESPONSE_BYTES) throw new Error('response-too-large')
    return { payload: JSON.parse(text), bytes: size }
  }

  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel()
        throw new Error('response-too-large')
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock?.()
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { payload: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), bytes: total }
}

export async function readQuotaList() {
  const started = Date.now()
  const endpoint = gatewayEndpoint()
  const base = String(process.env.MAGPIE_GATEWAY_URL || DEFAULT_GATEWAY).replace(/\/+$/, '')
  let url
  try {
    url = new URL(`${base}${QUOTA_PATH}`)
  } catch {
    error('fetch.invalid-url', `source=${endpoint.source}`)
    throw new Error('invalid-url')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    error('fetch.invalid-url', `protocol=${url.protocol}`)
    throw new Error('invalid-url')
  }

  if (typeof globalThis.fetch !== 'function' || typeof AbortController !== 'function') {
    error('fetch.unavailable', 'no global fetch/AbortController')
    throw new Error('fetch-unavailable')
  }
  info('fetch.start', `source=${endpoint.source} endpoint=${endpoint.origin}${endpoint.path}`)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 6000)
  try {
    const response = await globalThis.fetch(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok) {
      error('fetch.status', `status=${response.status} ms=${Date.now() - started}`)
      throw new Error(`http-${response.status}`)
    }
    const contentType = response.headers?.get?.('content-type') || ''
    if (contentType && !/json/i.test(contentType)) {
      // 只记录主类型，不带 charset 之类的细节。
      error('fetch.content-type', `type=${safeText(contentType.split(';')[0], 40)}`)
      throw new Error('unexpected-content-type')
    }
    const { payload, bytes } = await readJsonLimited(response)
    const entries = normalizeMagpieResponse(payload)
    info('fetch.ok', `status=${response.status} bytes=${bytes} items=${entries.length} ms=${Date.now() - started}`)
    return { entries, status: response.status, bytes }
  } catch (err) {
    // 状态码、内容类型等已在上方记过；这里只补网络层与解析类错误，避免重复条目。
    if (!/^(response-too-large|unsupported-response|unexpected-content-type|http-\d+)$/.test(String(err?.message))) {
      error('fetch.failed', `code=${errorCode(err)} ms=${Date.now() - started}`)
    }
    throw err
  } finally {
    clearTimeout(timeout)
  }
}

async function refreshCache() {
  if (inFlight) {
    info('fetch.coalesced', 'reuse in-flight read')
    return inFlight
  }
  inFlight = (async () => {
    try {
      const { entries } = await readQuotaList()
      cache.entries = entries
      cache.readAt = new Date().toISOString()
      cache.failed = false
      cache.lastError = ''
    } catch (err) {
      // 错误只用本地化状态与短代码呈现，不把原始网络异常或响应正文回显到界面。
      const code = errorCode(err)
      cache.failed = true
      cache.lastError = code
      warn('cache.retained', `reason=${code}`)
    } finally {
      cache.loading = false
      inFlight = null
    }
  })()
  return inFlight
}

export const name = 'local-magpie-quota'
export const version = VERSION

export function apply(ctx) {
  const endpoint = gatewayEndpoint()
  info('plugin.load', [
    `v${VERSION}`,
    `node=${process.versions?.node || 'unknown'}`,
    `mirror=${mirrorFlag() ? 'on' : 'off'}`,
    `gateway=${endpoint.source}`,
    `endpoint=${endpoint.origin}${endpoint.path}`,
  ].join(' '))

  ctx.inject(['dshGo'], (ctx) => {
    // The native composer has separate capsule and strip slots. An empty strip
    // is not rendered; keep its panel binding so tapping the expanded strip opens it.
    const stripSubscribers = new Set()
    const expandedStrips = new Set()
    const maxExpandedSessions = 128
    let stripLogged = false

    function emitStrip({ key, locale, emit }) {
      try {
        const text = expandedStrips.has(key) ? (locale === 'en' ? 'Magpie balance' : 'Magpie余额') : ''
        emit({ text, icon: 'wallet' })
      } catch {
        warn('strip.emit.failed', 'code=emit-error')
      }
    }

    ctx.dshGo.strip('magpie-quota-strip', (scope, emit, caps) => {
      const locale = languageOf(caps?.locale)
      if (!stripLogged) {
        stripLogged = true
        info('strip.render', 'locale=' + locale)
      }
      const subscriber = { key: scopeKey(scope), locale, emit }
      stripSubscribers.add(subscriber)
      emitStrip(subscriber)
      return () => stripSubscribers.delete(subscriber)
    })

    ctx.dshGo.on('magpie-quota-toggle', (scope) => {
      const key = scopeKey(scope)
      let evicted
      if (!expandedStrips.delete(key)) {
        expandedStrips.add(key)
        if (expandedStrips.size > maxExpandedSessions) {
          evicted = expandedStrips.values().next().value
          expandedStrips.delete(evicted)
        }
      }
      for (const subscriber of stripSubscribers) {
        if (subscriber.key === key || subscriber.key === evicted) emitStrip(subscriber)
      }
    })

    const visibility = createVisibilityStore()
    const visibilityPagers = new Map()
    let visibilityRead
    function prepareVisibility() {
      visibilityRead ??= visibility.load().then((ok) => {
        if (!ok) warn('visibility.load.failed', 'code=read-error')
        emitPanelData()
      })
      return visibilityRead
    }

    function moveVisibilityPage(scope, delta) {
      const pager = visibilityPagers.get(scopeKey(scope))
      if (pager && visibility.status === 'ready' && cache.entries?.length) {
        pager.page += delta
        emitPanelData()
      }
    }

    function visibilityResult(outcome, locale) {
      if (outcome === 'ok') {
        emitPanelData()
        return
      }
      warn('visibility.update.failed', 'code=' + outcome)
      const t = words[locale]
      return { toast: outcome === 'limit' ? t.visibilityLimit : t.visibilitySaveFailed }
    }

    // 面板初次打开只读缓存和本地偏好，不在空闲或打开“全部功能”时查询 Magpie。
    ctx.dshGo.panel('magpie-quota-panel', {
      view: (scope, caps) => {
        const locale = languageOf(caps?.locale)
        const t = words[locale]
        return {
          v: 2,
          type: 'stack',
          title: locale === 'en' ? 'Magpie quota' : 'Magpie额度',
          children: [
            { type: 'text', text: { $: 'data.status' }, tone: 'muted' },
            { type: 'text', text: { $: 'data.updatedAt' }, tone: 'muted' },
            {
              type: 'actions',
              items: [
                { label: t.refresh, action: 'refresh', icon: 'refresh' },
                { label: t.openLog, action: 'openLog' },
                { label: t.manageVisibility, action: 'openVisibility', icon: 'settings' },
              ],
            },
            { type: 'accordion', expanded: false, items: { $: 'data.sections' } },
          ],
        }
      },
      data: (scope, emit, caps) => {
        const locale = languageOf(caps?.locale)
        const entries = cache.entries ? cache.entries.length : 0
        info('panel.open', 'scope=' + scopeTag(scope) + ' cache=' + cacheState() + ' entries=' + entries)
        const cancel = subscribePanelData(() => panelData(locale, visibility), emit)
        void prepareVisibility()
        return () => {
          cancel()
          info('panel.close', 'scope=' + scopeTag(scope))
        }
      },
      actions: {
        refresh: (scope, event) => {
          const locale = languageOf(event?.locale)
          // App 的 refresh effect 只会让宿主重新取视图；它不会保证重建当前 data feed。
          // 直接启动读取并由已打开的订阅接收 loading/结果，避免点击后静默无效。
          if (cache.loading || inFlight) {
            info('refresh.request', 'scope=' + scopeTag(scope) + ' state=in-flight')
            return { toast: words[locale].loading }
          }
          cache.loading = true
          info('refresh.request', 'scope=' + scopeTag(scope) + ' state=started')
          emitPanelData()
          void refreshCache().then(() => emitPanelData())
          return { toast: words[locale].loading }
        },
        openLog: () => {
          info('log.open', 'panel=magpie-quota-log')
          return { open: 'panel:magpie-quota-log' }
        },
        openVisibility: () => ({ open: 'panel:magpie-quota-visibility' }),
      },
    })

    ctx.dshGo.panel('magpie-quota-visibility', {
      view: (_scope, caps) => {
        const t = words[languageOf(caps?.locale)]
        return {
          type: 'stack',
          children: [
            { type: 'text', text: { $: 'data.status' }, tone: 'muted' },
            { type: 'actions', items: [
              { label: t.previousPage, action: 'previousPage' },
              { label: t.nextPage, action: 'nextPage' },
              { label: t.showAll, action: 'showAll' },
            ] },
            { type: 'list', items: { $: 'data.items' } },
          ],
        }
      },
      data: (scope, emit, caps) => {
        const locale = languageOf(caps?.locale)
        const key = scopeKey(scope)
        const pager = visibilityPagers.get(key) ?? { page: 0, subscribers: 0 }
        visibilityPagers.set(key, pager)
        pager.subscribers++
        const cancel = subscribePanelData(() => visibilityPanelData(locale, visibility, pager), emit)
        void prepareVisibility()
        return () => {
          if (cancel() && --pager.subscribers === 0) visibilityPagers.delete(key)
        }
      },
      actions: {
        previousPage: (scope) => moveVisibilityPage(scope, -1),
        nextPage: (scope) => moveVisibilityPage(scope, 1),
        setVisibility: async (_scope, event) => {
          const locale = languageOf(event?.locale)
          const { key, hidden } = event?.value ?? {}
          if (typeof key !== 'string' || typeof hidden !== 'boolean'
            || !cache.entries?.some((entry) => entryVisibilityKey(entry) === key)) {
            return { toast: words[locale].visibilityMissing }
          }
          await prepareVisibility()
          return visibilityResult(await visibility.setHidden(key, hidden), locale)
        },
        showAll: async (_scope, event) => {
          const locale = languageOf(event?.locale)
          await prepareVisibility()
          return visibilityResult(await visibility.showAll(), locale)
        },
      },
    })

    // 诊断面板：只读环形日志，可复制到剪贴板带出来。
    ctx.dshGo.panel('magpie-quota-log', {
      view: (scope, caps) => {
        const locale = languageOf(caps?.locale)
        const t = words[locale]
        return {
          v: 2,
          type: 'stack',
          title: t.logTitle,
          children: [
            { type: 'text', text: { $: 'data.status' }, tone: 'muted' },
            { type: 'text', text: t.logHint, tone: 'muted' },
            {
              type: 'actions',
              items: [
                { label: t.copyLog, action: 'copyAll' },
                { label: t.clearLog, action: 'clear' },
                { label: t.refresh, action: 'reload', icon: 'refresh' },
              ],
            },
            { type: 'accordion', expanded: true, items: { $: 'data.lines' } },
          ],
        }
      },
      data: (scope, emit, caps) => {
        const locale = languageOf(caps?.locale)
        let active = true
        info('logpanel.open', `scope=${scopeTag(scope)} count=${logCount()}`)
        emit({ status: buildLogStatus(locale), lines: buildLogLines(locale) })
        return () => {
          active = false
        }
      },
      actions: {
        copyAll: () => {
          const text = logText()
          if (!text) return { toast: words.zh.logEmpty }
          info('log.copy', `chars=${text.length}`)
          return { copy: text, toast: words.zh.logCopied }
        },
        clear: () => {
          const before = logCount()
          clearLog()
          // 清空后再记一条，仍能看出操作发生过。
          info('log.clear', `removed=${before}`)
          return {
            patch: { status: buildLogStatus('zh'), lines: buildLogLines('zh') },
            toast: words.zh.logCleared,
          }
        },
        reload: () => {
          info('log.reload', `count=${logCount()}`)
          return { patch: { status: buildLogStatus('zh'), lines: buildLogLines('zh') } }
        },
      },
    })
  })
}

export { logEntries }
