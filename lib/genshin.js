import { apiHeaders, cookieHeader, signDs2 } from './ds.js'
import { request } from './http.js'
import { getRoles, isCaptcha, isLoginExpired, NOT_BOUND } from './mys.js'
import { validateCaptchaResult } from './sms-login.js'

// The record webview uses a different version pair from check-in (see THIRD_PARTY_NOTICES).
const RECORD = 'https://api-takumi-record.mihoyo.com'
const LIST_URL = `${RECORD}/game_record/app/genshin/api/character/list`
const DETAIL_URL = `${RECORD}/game_record/app/genshin/api/character/detail`
const CARD_API = `${RECORD}/game_record/app/card/wapi`
const CLIENT = { appVersion: '2.11.1', salt: 'xV8v4Qu54lUKrEYFZkJhB8cuOh9Asafs' }
export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo']
const LOGIN_FIELDS = ['ltuid_v2', 'ltmid_v2', 'ltoken_v2', 'account_id_v2', 'account_mid_v2', 'ltuid', 'ltmid', 'ltoken', 'account_id']

function rejected(retcode) {
  if (isCaptcha(retcode)) return 'verification'
  if (isLoginExpired(retcode)) return 'login'
  if (NOT_BOUND.has(retcode)) return 'no-role'
  if (retcode === 10102) return 'private'
  return 'invalid'
}

export function portrait(value) {
  if (typeof value !== 'string' || value.length > 512) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.port || url.username || url.password
      || !['act-upload.mihoyo.com', 'upload-bbs.mihoyo.com', 'webstatic.mihoyo.com', 'act-webstatic.mihoyo.com'].includes(url.hostname)
      || !/\.(png|webp|jpe?g)$/i.test(url.pathname)) return null
    return url.origin + url.pathname
  } catch { return null }
}

function number(value, min, max) {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : null
}

function character(row) {
  const base = row?.base ?? row
  const id = number(base?.id, 1, Number.MAX_SAFE_INTEGER)
  if (id === null || typeof base.name !== 'string' || !base.name.trim() || base.name.length > 80) return null
  return {
    id: String(id), name: base.name.trim(), icon: portrait(base.icon),
    level: number(base.level, 1, 100), rarity: number(base.rarity, 1, 5),
    element: ELEMENTS.includes(base.element) ? base.element : null,
    constellation: number(base.actived_constellation_num, 0, 6),
    friendship: number(base.fetter ?? row.fetter, 0, 10),
  }
}

function label(value) {
  return typeof value === 'string' && value.trim() && value.length <= 100 ? value.trim() : null
}

function equipment(item) {
  return { name: label(item.name), rarity: number(item.rarity, 1, 5), icon: portrait(item.icon) }
}

function property(item, map) {
  const name = label(item?.name) ?? label(map?.[item?.property_type]?.name)
  const value = String(item?.value ?? item?.final ?? '')
  return name && /^[+-]?\d{1,9}(?:\.\d{1,8})?%?$/.test(value) ? { name, value } : null
}

function detail(row, map) {
  const id = number(row?.base?.id ?? row?.id, 1, Number.MAX_SAFE_INTEGER)
  if (!id) return null
  const talents = [null, null, null]
  if (Array.isArray(row.skills)) for (const skill of row.skills) {
    const kind = number(skill?.skill_type, 1, 3)
    if (kind) talents[kind - 1] = number(skill.level, 1, 20)
  }
  const w = row.weapon
  const weapon = w && typeof w === 'object' && !Array.isArray(w) && (w.id || label(w.name)) ? {
    ...equipment(w), level: number(w.level, 1, 100), refinement: number(w.affix_level, 1, 5),
    type: number(row.base?.weapon_type ?? row.weapon_type ?? w.type, 1, 13),
  } : null
  const relics = row.relics ?? row.artifacts
  const artifacts = Array.isArray(relics) ? [] : null
  if (artifacts) for (const r of relics) {
    const pos = number(r?.pos, 1, 5)
    if (!pos || artifacts.some(a => a.pos === pos)) return null
    artifacts.push({ ...equipment(r), pos, set: label(r.set?.name), level: number(r.level, 0, 20),
      main: property(r.main_property, map), subs: Array.isArray(r.sub_property_list)
        ? r.sub_property_list.slice(0, 4).map(s => property(s, map)).filter(Boolean) : [] })
  }
  if (!weapon && !artifacts && !talents.some(Boolean)) return null
  return { id: String(id), talents, weapon, artifacts }
}

function recordCookies(auth) {
  return Object.fromEntries(Object.entries(auth.cookies).filter(([key]) => LOGIN_FIELDS.includes(key)))
}

function recordHeaders({ auth, config }, deviceId, body, query = '') {
  return {
    ...apiHeaders({ config: { ...config, client: CLIENT }, deviceId,
      signature: signDs2({ salt: CLIENT.salt, body, query }), cookie: cookieHeader(recordCookies(auth)) }),
    Origin: RECORD, Referer: 'https://webstatic.mihoyo.com', 'x-rpc-language': 'zh-cn', 'Content-Type': 'application/json',
  }
}

// Record challenges belong to one endpoint, not to the community sign-in API.
async function verificationData(context, deviceId, body) {
  const query = body === undefined ? 'is_high=true' : ''
  const url = query ? `${CARD_API}/createVerification?${query}` : `${CARD_API}/verifyVerification`
  const headers = recordHeaders(context, deviceId, body, query)
  headers['x-rpc-challenge_game'] = '2'
  headers['x-rpc-challenge_path'] = LIST_URL
  const response = await request(url, { method: query ? 'GET' : 'POST', body, headers, retries: 0, maxResponseBytes: 131072 })
  const { data, retcode } = response.json ?? {}
  if (isLoginExpired(retcode)) return { issue: 'login' }
  if (response.headers.has('x-rpc-aigis') || isCaptcha(retcode) || data?.is_risk || data?.risk_code || data?.verify_url) {
    return { issue: query ? 'widget-unavailable' : 'verification-extra' }
  }
  if (!response.ok) return { issue: query ? 'widget-unavailable' : 'verification-http' }
  if (!Number.isSafeInteger(retcode)) return { issue: query ? 'widget-unavailable' : 'verification-response' }
  if (retcode !== 0) return query ? { issue: 'widget-unavailable' } : { issue: 'verification-failed', retcode }
  return { data }
}

async function startVerification(context, deviceId, target) {
  const { data, issue } = await verificationData(context, deviceId)
  if (issue) return { issue }
  if (typeof data?.gt !== 'string' || !/^[\w-]{1,256}$/.test(data.gt)
    || typeof data.challenge !== 'string' || !/^[\w-]{1,1024}$/.test(data.challenge)
    || data.use_v4 || (data.success != null && ![0, 1].includes(data.success))) return { issue: 'widget-unavailable' }
  const widget = { captchaId: data.gt, challenge: data.challenge, newCaptcha: data.new_captcha !== 0 && data.new_captcha !== false,
    offline: data.success === 0, language: 'zho' }
  return { widget, target }
}

export async function resumeRoster(context, deviceId, pending, result) {
  let proof
  try { proof = validateCaptchaResult('gt3', result) } catch { return { issue: 'invalid-proof' } }
  // Use the complete GT3 getValidate() result, not the widget's initial challenge.
  const response = await verificationData(context, deviceId, JSON.stringify(proof))
  if (response.issue) return response
  const { data } = response
  // The local deadline limits submission, not the official server's response time.
  if (data?.gt || data?.captcha || data?.geetest || data?.verification) return { issue: 'verification-extra' }
  if (data?.success != null && ![true, 1].includes(data.success)) return { issue: 'verification-failed' }
  if (typeof data?.challenge !== 'string' || !/^[A-Za-z0-9_~+/.=|:-]{1,4096}$/.test(data.challenge)) return { issue: 'verification-ticket' }
  return readCharacters(context, deviceId, pending.target, data.challenge)
}

/** Read only bound profiles. Never use the check-in role cache or query arbitrary UIDs. */
export async function fetchRoster(context, deviceId, selection, onBound) {
  const { config, auth } = context
  const cookies = recordCookies(auth)
  const bound = await getRoles({ config, deviceId, cookies, biz: 'hk4e_cn', strict: true })
  if (!bound.ok) return { issue: bound.verificationRequired || isCaptcha(bound.retcode) ? 'binding-verification' : rejected(bound.retcode) }
  const profiles = bound.roles.map(({ uid, region, regionName, nickname, level }) => ({ uid, region, regionName, nickname, level: number(level, 1, 60) }))
  if (new Set(profiles.map(p => p.uid)).size !== profiles.length) return { issue: 'invalid' }
  if (profiles.some(p => !/^[1-9]\d{4,11}$/.test(p.uid) || !['cn_gf01', 'cn_qd01'].includes(p.region))) return { issue: 'invalid' }
  // Only a successful, validated binding response is evidence of unbinding.
  onBound?.(profiles)
  if (!profiles.length) return { issue: 'no-role' }
  if (!selection.uid && profiles.length > 1) return { profiles, profile: null }
  const profile = selection.uid ? profiles.find(p => p.uid === selection.uid && p.region === selection.region) : profiles[0]
  if (!profile) return { issue: 'unbound' }
  return readCharacters(context, deviceId, { profiles, profile })
}

// List and detail use the same official character verification path. A ticket
// is used once, for the exact request stored on the Host, never for later pages.
export async function readCharacters(context, deviceId, target, ticket) {
  const { profiles, profile, ids } = target
  const body = JSON.stringify({ role_id: Number(profile.uid), server: profile.region, ...(ids && { character_ids: ids.map(Number) }) })
  const headers = recordHeaders(context, deviceId, body)
  if (ticket) headers['x-rpc-challenge'] = ticket
  const response = await request(ids ? DETAIL_URL : LIST_URL, { method: 'POST', body, headers, retries: 0, maxResponseBytes: 2 * 1024 * 1024 })
  const { retcode, data } = response.json ?? {}
  if (response.ok && retcode === 1034 && !ticket && !response.headers.has('x-rpc-aigis') && !data?.verify_url) {
    return startVerification(context, deviceId, target)
  }
  if (response.headers.has('x-rpc-aigis') || data?.is_risk || data?.risk_code || data?.challenge || data?.verify_url || data?.gt || data?.captcha || data?.verification || data?.geetest) return { issue: 'verification' }
  if (!response.ok || retcode !== 0) return { issue: rejected(retcode) }
  const list = data?.list ?? data?.avatars
  if (!Array.isArray(list)) return { issue: 'invalid' }
  if (ids) {
    const details = list.map(row => detail(row, data.property_map))
    if (details.some(d => !d || !ids.includes(d.id)) || new Set(details.map(d => d.id)).size !== details.length) return { issue: 'invalid' }
    return { details, partial: details.length < ids.length, syncedAt: Date.now() }
  }
  const characters = list.map(character)
  if (characters.includes(null) || new Set(characters.map(c => c.id)).size !== characters.length) return { issue: 'invalid' }
  return { profiles, profile, characters, syncedAt: Date.now() }
}
