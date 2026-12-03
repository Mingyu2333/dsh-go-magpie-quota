// 诊断日志：只在引擎进程内保留环形缓冲，不写文件、不发网络请求、不记录账户与金额。
//
// 设计约束（对应 docs/requirements.zh-CN.md 的隐私原则）：
// - 只记录固定代码（code）与计数、状态码、耗时这类元信息；
// - 绝不记录 provider / user / name / balance 等可能指向真实账户的字段值；
// - 单行长度有上限，避免把网关响应正文或异常堆栈整段带进界面；
// - 需要看引擎侧输出时，设置 MAGPIE_QUOTA_LOG=1（或 console/debug）镜像到 console。

const CAPACITY = 120
const DETAIL_LIMIT = 140
const COPY_TEXT_LIMIT = 7000

const entries = []
let seq = 0

function mirrorEnabled() {
  const value = String(process.env.MAGPIE_QUOTA_LOG || '').trim().toLowerCase()
  return value === '1' || value === 'true' || value === 'console' || value === 'debug' || value === 'on'
}

/** 单行化：去掉控制字符与换行，压缩空白，并截断到 DETAIL_LIMIT。 */
export function cleanDetail(value) {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'string' ? value : String(value)
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, DETAIL_LIMIT)
}

export function log(level, code, detail) {
  const normalized = level === 'error' || level === 'warn' ? level : 'info'
  const entry = {
    seq: ++seq,
    at: new Date().toISOString(),
    level: normalized,
    code: cleanDetail(code).slice(0, 48) || 'event',
    detail: cleanDetail(detail),
  }
  entries.push(entry)
  if (entries.length > CAPACITY) entries.splice(0, entries.length - CAPACITY)
  if (mirrorEnabled()) {
    try {
      // 引擎日志里也能看到同一行；只含代码与元信息。
      console.log(`[magpie-quota] ${entry.at} ${entry.level} ${entry.code} ${entry.detail}`.trim())
    } catch {
      // 引擎没有 console 时静默忽略：日志不能影响主流程。
    }
  }
  return entry
}

export const info = (code, detail) => log('info', code, detail)
export const warn = (code, detail) => log('warn', code, detail)
export const error = (code, detail) => log('error', code, detail)

export function logCapacity() {
  return CAPACITY
}

export function logCount() {
  return entries.length
}

/** 旧的在前，最新的最后；limit 只取末尾若干条。 */
export function logEntries(limit = CAPACITY) {
  const size = Math.max(1, Math.min(CAPACITY, Number(limit) || CAPACITY))
  return entries.slice(-size).map((entry) => ({ ...entry }))
}

export function clearLog() {
  entries.length = 0
}

export function logCounts() {
  const counts = { info: 0, warn: 0, error: 0 }
  for (const entry of entries) counts[entry.level] += 1
  return counts
}

function lineText(entry) {
  const time = entry.at.slice(11, 19)
  return `${time}Z ${entry.level} ${entry.code}${entry.detail ? ` ${entry.detail}` : ''}`.trim()
}

/** 供「复制全部日志」使用：最新在后，总长不超过效果白名单的 8000 字上限。 */
export function logText() {
  const lines = []
  let total = 0
  for (let index = entries.length - 1; index >= 0; index--) {
    const text = lineText(entries[index])
    if (total + text.length + 1 > COPY_TEXT_LIMIT) break
    lines.unshift(text)
    total += text.length + 1
  }
  return lines.join('\n')
}

export function entryLine(entry) {
  return lineText(entry)
}
