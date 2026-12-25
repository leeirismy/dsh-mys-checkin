// Offline only. Never parse a game URL, forward a file or store the original JSON.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const pools = ['100', '200', '301', '302', '500']
const ranks = ['3', '4', '5']
const limit = 32 * 1024 * 1024
const invalid = { issue: 'wish-invalid' }
const expired = { issue: 'wish-expired' }
const group = type => type === '400' ? '301' : type
const keyOf = ({ region, uid }) => `${region}:${uid}`
const isProfile = p => typeof p?.uid === 'string' && /^[1-9]\d{4,11}$/.test(p.uid) && ['cn_gf01', 'cn_qd01'].includes(p.region)
const stamp = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')

function normalize(row, zone) {
  if (typeof row?.id !== 'string' || !/^\d{1,19}$/.test(row.id)
    || typeof row.item_id !== 'string' || !/^\d{1,20}$/.test(row.item_id)
    || !pools.includes(row.uigf_gacha_type) || group(row.gacha_type) !== row.uigf_gacha_type
    || (row.rank_type != null && !ranks.includes(row.rank_type))
    || (row.name != null && (typeof row.name !== 'string' || row.name.length > 120 || /[\x00-\x1f]/.test(row.name)))
    || typeof row.time !== 'string' || !/^20\d\d-\d\d-\d\d \d\d:\d\d:\d\d$/.test(row.time)) return null
  const ms = Date.parse(row.time.replace(' ', 'T') + 'Z')
  if (!Number.isFinite(ms) || stamp(ms) !== row.time) return null
  const time = stamp(ms + (8 - zone) * 3600000)
  if (!time.startsWith('20')) return null
  return { id: row.id, item: row.item_id, type: row.gacha_type, star: row.rank_type ?? null, name: row.name?.trim() || null, time }
}

function merge(rows, entry) {
  if (!Number.isInteger(entry.timezone) || entry.timezone < -12 || entry.timezone > 14
    || !Array.isArray(entry.list) || !entry.list.length || entry.list.length > 100000) return null
  const merged = new Map(rows.map(row => [row.id, row]))
  const counts = { added: 0, duplicates: 0, conflicts: 0 }
  for (const raw of entry.list) {
    const row = normalize(raw, entry.timezone)
    if (!row) return null
    const prior = merged.get(row.id)
    if (!prior) { merged.set(row.id, row); counts.added++ }
    else if (Object.keys(row).every(key => prior[key] === row[key])) counts.duplicates++
    else counts.conflicts++
  }
  // Record IDs routinely exceed Number.MAX_SAFE_INTEGER, including within one ten-pull.
  const sorted = [...merged.values()].sort((a, b) => b.time.localeCompare(a.time) || b.id.length - a.id.length || b.id.localeCompare(a.id))
  return { rows: sorted, counts }
}

function pageOf(archive, { pool = '', star = '', page = 0 }) {
  if ((pool !== '' && !pools.includes(pool)) || (star !== '' && !ranks.includes(star)) || !Number.isSafeInteger(page) || page < 0) return invalid
  const rows = archive?.rows ?? []
  const stats = { total: rows.length, pools: {}, five: 0, four: 0, unknown: 0, latest: null, from: rows.at(-1)?.time, to: rows[0]?.time }
  const filtered = []
  for (const r of rows) {
    const kind = group(r.type)
    stats.pools[kind] = (stats.pools[kind] ?? 0) + 1
    if (r.star === '5') { stats.five++; stats.latest ??= r }
    if (r.star === '4') stats.four++
    if (!r.star) stats.unknown++
    if ((!pool || pool === kind) && (!star || star === r.star)) filtered.push(r)
  }
  const pages = Math.max(1, Math.ceil(filtered.length / 25))
  const current = Math.min(pages - 1, page)
  return { stats, importedAt: archive?.importedAt, page: current, pages, matches: filtered.length,
    rows: filtered.slice(current * 25, (current + 1) * 25) }
}

function readArchives(file) {
  try {
    if (fs.lstatSync(file).size > limit) throw new Error()
    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (data?.version !== 1 || !Array.isArray(data.archives)) throw new Error()
    for (const a of data.archives) {
      if (!isProfile(a) || !Array.isArray(a.rows)) throw new Error()
      a.rows = a.rows.map(r => {
        const row = normalize({ id: r.id, item_id: r.item, gacha_type: r.type, uigf_gacha_type: group(r.type),
          time: r.time, rank_type: r.star, name: r.name }, 8)
        if (!row) throw new Error()
        return row
      })
    }
    return data.archives
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
}

function writeArchives(file, archives) {
  const text = JSON.stringify({ version: 1, archives })
  if (Buffer.byteLength(text) > limit) return { issue: 'wish-limit' }
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    fs.writeFileSync(tmp, text, { mode: 0o600, flag: 'wx' })
    fs.renameSync(tmp, file)
    return { saved: true }
  } finally { fs.rmSync(tmp, { force: true }) }
}

export class WishArchive {
  constructor(directory) { this.directory = directory }

  file(accountId) {
    if (typeof accountId !== 'string' || !/^\d{1,32}$/.test(accountId)) throw new Error()
    return path.join(this.directory, `wishes-${accountId}.json`)
  }

  reset() {
    clearTimeout(this.timer)
    this.pending = null
  }

  logout(accountId) {
    this.reset()
    if (accountId) fs.rmSync(this.file(accountId), { force: true })
  }

  handle(accountId, body, roster) {
    const { action, rosterId, accountRevision } = body
    const file = this.file(accountId)
    if (action === 'import') {
      const p = this.pending
      if (!p || !roster || p.previewId !== body.previewId || p.rosterId !== rosterId || p.accountId !== accountId
        || p.accountRevision !== accountRevision || Date.now() >= p.until) return expired
      this.reset()
      const previous = readArchives(file)
      const key = keyOf(roster.profile)
      if (previous.find(a => keyOf(a) === key)?.revision !== p.before) return expired
      const { uid, region } = roster.profile
      const next = { uid, region, rows: p.rows, revision: randomUUID(), importedAt: Date.now() }
      return writeArchives(file, [...previous.filter(a => keyOf(a) !== key), next])
    }
    const archives = readArchives(file)
    if (action === 'list') return { profiles: archives.map(({ uid, region }) => ({ uid, region })) }
    if (action === 'preview') {
      if (!roster) return { issue: 'roster-stale' }
      const { entry, version } = body
      if (!['v4.0', 'v4.1', 'v4.2'].includes(version) || !['number', 'string'].includes(typeof entry?.uid)
        || String(entry.uid) !== roster.profile.uid) return invalid
      const old = archives.find(a => keyOf(a) === keyOf(roster.profile))
      const result = merge(old?.rows ?? [], entry)
      if (!result) return invalid
      this.reset()
      const previewId = randomUUID()
      this.pending = { accountId, accountRevision, rosterId, previewId, before: old?.revision, rows: result.rows, until: Date.now() + 300000 }
      this.timer = setTimeout(() => this.reset(), 300000)
      this.timer.unref?.()
      return { previewId, counts: result.counts }
    }
    if (!isProfile(body)) return invalid
    const key = keyOf(body)
    if (action === 'read') return pageOf(archives.find(a => keyOf(a) === key), body)
    if (action !== 'clear') return invalid
    this.reset()
    return writeArchives(file, archives.filter(a => keyOf(a) !== key))
  }
}
