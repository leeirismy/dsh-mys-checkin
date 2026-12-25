import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { ELEMENTS, portrait } from './genshin.js'

const maxBytes = 8 * 1024 * 1024
const key = p => `${p.region}:${p.uid}`
const unique = (rows, field) => new Set(rows.map(row => row[field])).size === rows.length
const integer = (low, high) => n => Number.isSafeInteger(n) && n >= low && n <= high
const optional = check => value => value === null || check(value)
const array = (max, check) => rows => Array.isArray(rows) && rows.length <= max && rows.every(check)
const text = s => typeof s === 'string' && s.length <= 100
const id = s => typeof s === 'string' && /^[1-9]\d{0,15}$/.test(s) && Number.isSafeInteger(Number(s))
const timestamp = integer(1, 8640000000000000)

// Validate both directions, including nested keys. A disk file cannot inject
// arbitrary image hosts, verification fields or browser-side update handles.
function shape(fields) {
  const entries = Object.entries(fields)
  return value => value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === entries.length && entries.every(([name, check]) => Object.hasOwn(value, name) && check(value[name]))
}
const profile = shape({ uid: s => id(s) && s.length >= 5 && s.length <= 12, region: s => ['cn_gf01', 'cn_qd01'].includes(s),
  nickname: text, regionName: text, level: optional(integer(1, 60)) })
const item = { name: optional(text), icon: optional(url => portrait(url) === url), rarity: optional(integer(1, 5)) }
const character = shape({ ...item, id, name: s => text(s) && s.trim() && s.length <= 80, level: optional(integer(1, 100)),
  element: optional(s => ELEMENTS.includes(s)), constellation: optional(integer(0, 6)), friendship: optional(integer(0, 10)) })
const stat = shape({ name: text, value: s => typeof s === 'string' && /^[+-]?\d{1,9}(?:\.\d{1,8})?%?$/.test(s) })
const artifact = shape({ ...item, pos: integer(1, 5), set: optional(text), level: optional(integer(0, 20)), main: optional(stat), subs: array(4, stat) })
const weapon = shape({ ...item, type: optional(integer(1, 13)), level: optional(integer(1, 100)), refinement: optional(integer(1, 5)) })
const detail = shape({ id, talents: a => array(3, optional(integer(1, 20)))(a) && a.length === 3,
  weapon: optional(weapon), artifacts: optional(a => array(5, artifact)(a) && unique(a, 'pos')) })
const snapshot = shape({ profile, characters: array(1024, character), syncedAt: timestamp,
  details: array(1024, detail), detailTime: optional(timestamp), previous: b => typeof b === 'boolean' })
const archive = shape({ version: v => v === 1, profiles: array(32, profile), snapshots: array(32, snapshot) })

function validate(data) {
  if (!archive(data) || !unique(data.profiles, 'uid')) throw new Error('invalid roster archive')
  const bound = new Set(data.profiles.map(key))
  for (const s of data.snapshots) {
    const ids = new Set(s.characters.map(c => c.id))
    if (!bound.delete(key(s.profile)) || ids.size !== s.characters.length || !unique(s.details, 'id')
      || s.details.some(d => !ids.has(d.id)) || (s.details.length > 0 && !s.detailTime)) throw new Error('invalid roster snapshot')
  }
  return data
}

export class RosterArchive {
  constructor(directory) { this.directory = directory }

  file(owner) {
    if (typeof owner !== 'string' || !/^\d{1,32}$/.test(owner)) throw new Error('missing owner')
    return path.join(this.directory, `roster-${owner}.json`)
  }

  read(owner) {
    const file = this.file(owner)
    try {
      const info = fs.lstatSync(file)
      if (!info.isFile() || info.size > maxBytes) throw new Error('invalid archive file')
      return validate(JSON.parse(fs.readFileSync(file, 'utf8')))
    } catch (error) {
      if (error.code === 'ENOENT') return { version: 1, profiles: [], snapshots: [] }
      throw error
    }
  }

  write(owner, data) {
    const file = this.file(owner), tmp = `${file}.${randomUUID()}.tmp`
    const text = JSON.stringify(validate(data))
    if (Buffer.byteLength(text) > maxBytes) throw new Error('oversize archive')
    fs.mkdirSync(this.directory, { recursive: true, mode: 0o700 })
    try {
      fs.writeFileSync(tmp, text, { mode: 0o600, flag: 'wx' })
      fs.renameSync(tmp, file)
    } catch (error) {
      fs.rmSync(tmp, { force: true })
      throw error
    }
  }

  deleteAccount(owner) {
    const file = this.file(owner), prefix = path.basename(file) + '.'
    // A hard stop between write and rename can leave a private temporary copy.
    const suffix = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.tmp$/
    let failed = false
    const remove = name => {
      try { fs.rmSync(name, { force: true }) } catch { failed = true }
    }
    remove(file)
    try {
      for (const name of fs.readdirSync(this.directory)) {
        if (name.startsWith(prefix) && suffix.test(name.slice(prefix.length))) remove(path.join(this.directory, name))
      }
    } catch (error) { if (error.code !== 'ENOENT') failed = true }
    if (failed) throw new Error('incomplete roster cleanup')
  }

  pruneUnbound(owner, bound) {
    if (!Array.isArray(bound)) throw new Error('missing bindings')
    if (!bound.length) return this.deleteAccount(owner)
    const data = this.read(owner)
    const keys = new Set(bound.map(key))
    if (data.profiles.some(p => !keys.has(key(p)))) {
      data.profiles = bound
      data.snapshots = data.snapshots.filter(s => keys.has(key(s.profile)))
      this.write(owner, data)
    }
  }

  // A corrupt/unreadable archive must never be treated as a new, empty file.
  forUpdate(owner, profile) {
    let data
    try { data = this.read(owner) } catch { return {} }
    return { data, old: data.snapshots.find(s => key(s.profile) === key(profile)) }
  }

  persist(owner, { data, old }, snapshot) {
    if (data) {
      data.snapshots = [snapshot, ...data.snapshots.filter(s => s !== old)]
      try {
        this.write(owner, data)
        return { snapshot, retained: false }
      } catch { /* Keep the fresh, normalized result in this session only. */ }
    }
    return { snapshot, retained: false, unsaved: true }
  }

  saveRoster(owner, { profiles, profile, characters, syncedAt }) {
    const archive = this.forUpdate(owner, profile)
    const ids = new Set(characters.map(c => c.id))
    const details = archive.old?.details.filter(d => ids.has(d.id)) ?? []
    if (archive.data) archive.data.profiles = profiles
    return this.persist(owner, archive, { profile, characters, syncedAt, details,
      detailTime: details.length ? archive.old.detailTime : null, previous: !!details.length })
  }

  saveDetails(owner, { snapshot, diskSnapshot, details, detailTime }) {
    // Compare the last persisted snapshot, not just its timestamp. A failed
    // write can be retried, but must never replace another session's data.
    const archive = diskSnapshot ? this.forUpdate(owner, snapshot.profile) : {}
    const unchanged = diskSnapshot && isDeepStrictEqual(archive.old, diskSnapshot)
    if (details.length < snapshot.characters.length && snapshot.details.length) {
      const unsaved = !unchanged || snapshot !== diskSnapshot
      return { retained: true, snapshot, ...(unsaved && { unsaved: true }) }
    }
    const next = { ...snapshot, details, detailTime, previous: false }
    if (!unchanged) return { snapshot: next, retained: false, unsaved: true }
    return this.persist(owner, archive, next)
  }
}
