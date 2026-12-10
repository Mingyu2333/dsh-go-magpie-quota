import { createHash, randomUUID } from 'node:crypto'
import { mkdir, open, rename, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const KEY = /^[a-f0-9]{64}$/
const MAX_KEYS = 4096
const MAX_FILE_BYTES = 512 * 1024
const PAGE_SIZE = 20

// The gateway does not publish a durable ID for every entry. Use account/key
// identity fields, not the order, balance, mutable alias or plan label.
export function entryVisibilityKey(entry) {
  const identity = ['from', 'provider', 'kind', 'name', 'user'].map((field) => {
    const value = entry?.[field]
    return typeof value === 'string' ? value : ''
  })
  if (!identity[1].trim() || !(identity[3].trim() || identity[4].trim())) return null
  return createHash('sha256').update(JSON.stringify(identity)).digest('hex')
}

export function visibilityPage(entries, requestedPage) {
  const groups = new Map()
  const rows = []
  for (const entry of entries ?? []) {
    const key = entryVisibilityKey(entry)
    if (key && groups.has(key)) {
      groups.get(key).count++
      continue
    }
    const row = { entry, key, count: 1 }
    rows.push(row)
    if (key) groups.set(key, row)
  }
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const page = Math.max(0, Math.min(pages - 1, requestedPage))
  return { rows: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), page, pages }
}

export function visibilityFile(home = process.env.DSH_HOME || join(homedir(), '.dsh')) {
  return join(home, 'dsh-go', 'plugin-state', 'local-magpie-quota', 'visibility.json')
}

async function readKeys(file) {
  const handle = await open(file, 'r')
  try {
    const stat = await handle.stat()
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES) throw new Error('invalid-visibility-file')
    const data = JSON.parse(await handle.readFile('utf8'))
    if (data?.version !== 1 || !Array.isArray(data.hiddenKeys) || data.hiddenKeys.length > MAX_KEYS
      || !data.hiddenKeys.every((key) => typeof key === 'string' && KEY.test(key))) {
      throw new Error('invalid-visibility-data')
    }
    return new Set(data.hiddenKeys)
  } finally {
    await handle.close()
  }
}

async function writeKeys(file, keys) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const temp = file + '.' + randomUUID() + '.tmp'
  const handle = await open(temp, 'wx', 0o600)
  try {
    try {
      await handle.writeFile(JSON.stringify({ version: 1, hiddenKeys: [...keys].sort() }) + '\n', 'utf8')
    } finally {
      await handle.close()
    }
    await rename(temp, file)
  } catch (err) {
    await unlink(temp).catch(() => {})
    throw err
  }
}

export function createVisibilityStore(file = visibilityFile()) {
  let keys = new Set()
  let status = 'loading'
  let read
  let queue = Promise.resolve()

  function load() {
    read ??= (async () => {
      try {
        keys = await readKeys(file)
      } catch (err) {
        if (err?.code !== 'ENOENT') {
          status = 'read-error'
          return false
        }
      }
      status = 'ready'
      return true
    })()
    return read
  }

  function enqueue(change) {
    const result = queue.then(async () => {
      if (!await load()) return 'read-error'
      const next = new Set(keys)
      if (!change(next)) return 'ok'
      if (next.size > MAX_KEYS) return 'limit'
      try {
        await writeKeys(file, next)
        keys = next
        return 'ok'
      } catch {
        return 'write-error'
      }
    })
    queue = result.catch(() => {})
    return result
  }

  return {
    load,
    get status() { return status },
    get hasHidden() { return keys.size > 0 },
    isHidden(key) { return keys.has(key) },
    setHidden(key, hidden) {
      if (typeof key !== 'string' || !KEY.test(key) || typeof hidden !== 'boolean') {
        return Promise.resolve('invalid')
      }
      return enqueue((next) => {
        if (next.has(key) === hidden) return false
        if (hidden) next.add(key)
        else next.delete(key)
        return true
      })
    },
    showAll() {
      return enqueue((next) => {
        if (!next.size) return false
        next.clear()
        return true
      })
    },
  }
}
