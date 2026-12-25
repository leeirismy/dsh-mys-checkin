import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { MysService } from '../lib/service.js'

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-mys-test-'))
const signOut = (service, accountRevision = service.accountRevision) => service.routeLogout(new Request('http://x/api/mys/logout', {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountRevision }),
}))

/** Each test gets its own DSH_HOME so no state leaks between them. */
function freshHome() {
  const directory = fs.mkdtempSync(path.join(ROOT, 'home-'))
  process.env.DSH_HOME = directory
  return directory
}

/** Minimal cordis host context: route capture, a logger, and unref'd timers. */
function createCtx() {
  const routes = new Map()
  return {
    routes,
    logger: Object.assign(() => ({ info() {}, warn() {}, error() {}, debug() {} }), {
      info() {},
      warn() {},
      error() {},
      debug() {},
    }),
    timeout: (fn, ms) => {
      const timer = setTimeout(fn, ms)
      if (typeof timer.unref === 'function') timer.unref()
      return () => clearTimeout(timer)
    },
    effect: (fn) => fn(),
    connection: {
      fetch: {
        register(route) {
          assert.equal(routes.has(route.path), false, `duplicate route ${route.path}`)
          routes.set(route.path, route)
          return () => routes.delete(route.path)
        },
      },
    },
  }
}

function jsonResponse(body, extraHeaders = []) {
  const headers = new Headers([['content-type', 'application/json']])
  for (const [name, value] of extraHeaders) headers.append(name, value)
  return new Response(JSON.stringify(body), { status: 200, headers })
}

/** Offline official SMS/token/game fixtures; never contacts the network. */
function installFakeNetwork(options = {}) {
  const calls = []
  const original = globalThis.fetch
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input)
    calls.push({ url, method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body })
    if (url.includes('/createLoginCaptcha')) return jsonResponse({ retcode: options.sendFails ? -1 : 0, data: { action_type: 'login', countdown: 60 } })
    if (url.includes('/loginByMobileCaptcha')) return jsonResponse({ retcode: 0, data: { user_info: { aid: '100200300', mid: 'mid_9000' }, token: { token_type: 1, token: 'v2_stoken' } } })
    if (url.includes('/getUserMissionsState')) return jsonResponse({ retcode: 0, data: { states: [], total_points: 0, already_received_points: 0, can_get_points: 0 } })
    if (url.endsWith('/app/exchange')) {
      const type = JSON.parse(init.body).dst_token_type
      const token = type === 2 ? 'ltoken' : 'cookie'
      return jsonResponse({ retcode: 0, data: { user_info: { aid: '100200300', mid: 'mid_9000' }, token: { token_type: type, token: (options.opaqueTokens ? 'opaque_' : 'v2_') + token } } })
    }
    if (url.includes('/binding/api/getUserGameRolesByCookie')) {
      const biz = new URL(url).searchParams.get('game_biz')
      if (biz === 'hk4e_cn') {
        return jsonResponse({
          retcode: 0,
          message: 'ok',
          data: {
            list: [
              { game_uid: '100000001', region: 'cn_gf01', region_name: '天空岛', nickname: '旅行者', level: 60, game_biz: 'hk4e_cn' },
            ],
          },
        })
      }
      return jsonResponse({ retcode: 0, message: 'ok', data: { list: [] } })
    }
    if (url.includes('/user/api/getUserFullInfo')) {
      return jsonResponse({ retcode: 0, message: 'ok', data: { user: { user_info: { nickname: '米游社昵称', avatar_url: 'https://example.com/a.png' } } } })
    }
    if (url.includes('/event/luna/') && url.includes('/info?')) {
      return jsonResponse({ retcode: 0, message: 'ok', data: { is_sign: false, first_bind: false, total_sign_day: 1 } })
    }
    if (url.includes('/event/luna/') && url.endsWith('/sign')) {
      return jsonResponse({ retcode: 0, message: 'ok', data: { success: 0, awards: [{ name: '原石', cnt: 20 }] } })
    }
    return jsonResponse({ retcode: -1, message: `unexpected ${url}` })
  }
  return {
    calls,
    restore() {
      globalThis.fetch = original
    },
  }
}

const checkinRequest = (service, gameIds = ['genshin']) => new Request('http://x/api/mys/run/checkin', { method: 'POST', body: JSON.stringify({ gameIds, dabieye: false, accountRevision: service.statusPayload().accountRevision }) })
const loginRequest = (action, body) => new Request('http://x/api/mys/login/' + action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
async function completeLogin(service) {
  const started = await service.routeLoginStart(loginRequest('start', { phone: '13800138000' }))
  assert.equal(started.ok, true)
  const flowId = started.flow.flowId
  assert.equal((await service.routeLoginSend(loginRequest('send', { flowId }))).ok, true)
  return { started, confirmed: await service.routeLoginSubmit(loginRequest('submit', { flowId, code: '123456' })) }
}

const rosterUrl = '/api/mys/genshin/characters'
const cardApi = 'https://api-takumi-record.mihoyo.com/game_record/app/card/wapi/'
const widgetResult = { geetest_challenge: 'widget-id', geetest_validate: 'user-validation', geetest_seccode: 'user-code' }
const sky = { game_uid: '100000001', region: 'cn_gf01', nickname: '旅行者', region_name: '天空岛' }
const tree = { game_uid: '500000002', region: 'cn_qd01', nickname: '旅人', region_name: '世界树' }
const icon = 'https://act-upload.mihoyo.com/ys/character_icon/UI_AvatarIcon_Ayaka.png'
const avatar = { id: 10000002, name: '神里绫华', icon, rarity: 5, level: 90, element: 'Cryo', actived_constellation_num: 0, fetter: 10, ignored: 'private' }

function genshinPost(ctx, service) {
  return async (action, data) => {
    const url = '/api/mys/genshin/' + action
    const route = ctx.routes.get(url)
    assert.equal(route?.requestBody, 'streaming', url)
    return (await route.fetch(new Request('http://x' + url, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accountRevision: service.accountRevision, ...data }) }))).json()
  }
}

function rosterSetup(t) {
  freshHome()
  const ctx = createCtx(), service = new MysService(ctx, { enabled: false })
  t.after(() => service.dispose())
  const route = ctx.routes.get(rosterUrl)
  assert.ok(route, 'roster endpoint registered')
  assert.deepEqual(route.methods, ['POST'])
  const calls = []
  const mock = { roles: [sky], record: () => jsonResponse({ retcode: 0, data: { list: [{ base: avatar }] } }) }
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options })
    if (url.endsWith('/getUserGameRolesByCookie?game_biz=hk4e_cn')) return jsonResponse({ retcode: 0, data: { list: mock.roles } }, mock.headers)
    if (url === cardApi + 'createVerification?is_high=true') return mock.create?.() ?? jsonResponse({ retcode: 0, data: { gt: 'site-id', challenge: 'widget-id', new_captcha: 1, extra: 'secret' } })
    if (url === cardApi + 'verifyVerification') return mock.verify?.() ?? jsonResponse({ retcode: 0, data: { challenge: 'server-only' } })
    return mock.record()
  })
  service.store.setAuth({ aid: '900000', cookies: { ltuid_v2: '900000', ltoken_v2: 'test-login', ltmid_v2: 'mid', stoken_v2: 'must-not-send' } })
  const post = genshinPost(ctx, service)
  const sync = params => post('characters', params)
  const answer = (challenge, params = { action: 'solve', result: widgetResult }) =>
    post('captcha', { challengeId: challenge.challengeId, ...params })
  const snapshots = (data = {}) => post('snapshots', { action: 'read', ...data })
  const finish = ({ rosterId, cursor }) => snapshots({ action: 'finish', rosterId, cursor })
  return { calls, service, sync, mock, answer, post, snapshots, finish, details: ({ rosterId, cursor }) => post('details', { rosterId, cursor }) }
}

test('roster: one binding read and one list read; no check-in writes, credentials, or arbitrary icon hosts', async t => {
  const { calls, service, sync, mock } = rosterSetup(t)
  mock.roles = [{ ...sky, level: 59 }]
  mock.record = () => jsonResponse({ retcode: 0, data: { list: [{ base: avatar },
    { id: 42, name: '旅行者', icon: 'https://mihoyo.com.example.org/untrusted.png' }] } })
  const before = structuredClone(service.state)
  const result = await sync()
  assert.equal(result.ok, true)
  assert.deepEqual(result.characters[0], { id: '10000002', name: '神里绫华', icon, level: 90, rarity: 5, element: 'Cryo', constellation: 0, friendship: 10 })
  assert.equal(result.characters[1].icon, null)
  assert.equal(result.characters[1].constellation, null)
  assert.equal(result.profile.uid, sky.game_uid)
  assert.equal(result.profile.level, 59)
  assert.equal(result.accountRevision, service.accountRevision)
  assert.ok(result.syncedAt > 0)
  assert.doesNotMatch(JSON.stringify(result), /private|must-not-send|test-login|untrusted/)
  assert.deepEqual(service.state, before)
  assert.equal(calls.length, 2)
  assert.equal(calls[1].url, 'https://api-takumi-record.mihoyo.com/game_record/app/genshin/api/character/list')
  assert.equal(calls[1].method, 'POST')
  assert.deepEqual(JSON.parse(calls[1].body), { role_id: 100000001, server: 'cn_gf01' })
  for (const call of calls) {
    assert.match(call.headers.Cookie, /ltoken_v2=test-login/)
    assert.doesNotMatch(call.headers.Cookie, /must-not-send/)
    assert.equal(call.redirect, 'manual')
  }
})

test('roster: require bound UID and region and ask on multiple profiles', async t => {
  const { calls, sync, mock } = rosterSetup(t)
  mock.roles = []
  assert.equal((await sync()).error.code, 'no-role')
  mock.roles = [sky, tree]
  const pick = await sync()
  assert.equal(pick.profile, null)
  assert.equal(pick.profiles.length, 2)
  assert.equal((await sync({ uid: tree.game_uid, region: sky.region })).error.code, 'unbound')
  assert.equal(calls.length, 3)
  const result = await sync({ uid: tree.game_uid, region: tree.region })
  assert.equal(result.profile.uid, tree.game_uid)
  assert.deepEqual(JSON.parse(calls.at(-1).body), { role_id: 500000002, server: tree.region })
})

test('roster: verification at binding stops before requesting the record list', async t => {
  const { sync, mock, calls } = rosterSetup(t)
  mock.headers = [['x-rpc-aigis', 'sensitive-challenge']]
  const reply = await sync()
  assert.equal(reply.error.code, 'binding-verification')
  assert.doesNotMatch(JSON.stringify(reply), /sensitive-challenge/)
  assert.equal(calls.length, 1)
})

const needWidget = () => jsonResponse({ retcode: 1034, message: 'secret' })
test('roster: only manual verification resumes one list read, scoped to the original UID', async t => {
  const { sync, mock, calls, answer, service } = rosterSetup(t)
  mock.roles = [sky, tree]
  const success = mock.record
  mock.record = needWidget
  const before = structuredClone(service.state)
  const reply = await sync({ uid: tree.game_uid, region: tree.region })
  assert.ok(reply.challenge, 'returns a manual roster widget')
  assert.equal(reply.ok, true)
  assert.equal(reply.challenge.version, 'gt3')
  assert.equal(reply.challenge.config.captchaId, 'site-id')
  assert.equal(reply.challenge.config.newCaptcha, true)
  assert.ok(reply.challenge.expiresAt > Date.now())
  assert.equal(calls.length, 3)
  assert.doesNotMatch(JSON.stringify(service.statusPayload()), /widget-id|site-id/)
  assert.equal(service.communityCaptcha.view(), null)
  assert.equal((await answer(reply.challenge, { action: 'solve', result: widgetResult, uid: sky.game_uid })).error.code, 'bad-request')
  mock.record = success
  const result = await answer(reply.challenge)
  assert.equal(result.profile.uid, tree.game_uid)
  assert.equal(result.characters[0].name, avatar.name)
  assert.equal((await answer(reply.challenge)).error.code, 'challenge-used')
  assert.equal(calls.length, 5)
  assert.equal(calls[2].method, 'GET')
  assert.equal(calls[3].method, 'POST')
  assert.deepEqual(JSON.parse(calls[3].body), { geetest_challenge: 'widget-id', geetest_validate: 'user-validation', geetest_seccode: 'user-code' })
  for (const call of calls.slice(2, 4)) {
    assert.equal(call.headers['x-rpc-challenge_path'], calls[1].url)
    assert.equal(call.headers['x-rpc-challenge_game'], '2')
    assert.doesNotMatch(call.headers.Cookie, /must-not-send/)
  }
  assert.equal(calls[4].headers['x-rpc-challenge'], 'server-only')
  assert.equal(calls[4].body, calls[1].body)
  assert.equal(calls[4].url, calls[1].url)
  assert.doesNotMatch(JSON.stringify([reply, result]), /server-only|user-validation|secret|test-login/)
  assert.deepEqual(service.state, before)
})

test('roster: send only the three final values from the manual widget even if it refreshed', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  const success = mock.record
  mock.record = needWidget
  const { challenge } = await sync()
  mock.record = success
  const result = { geetest_challenge: 'refreshed-id', geetest_validate: 'manual-check', geetest_seccode: 'manual-check|widget', extra: 'ignore' }
  const reply = await answer(challenge, { action: 'solve', result })
  assert.equal(reply.ok, true)
  assert.equal(calls.length, 5)
  assert.equal(calls[3].url, cardApi + 'verifyVerification')
  assert.deepEqual(JSON.parse(calls[3].body), {
    geetest_challenge: 'refreshed-id', geetest_validate: 'manual-check', geetest_seccode: 'manual-check|widget',
  })
  assert.doesNotMatch(JSON.stringify([calls[4], reply]), /refreshed-id|manual-check/)
})

test('roster: cancelled, replaced, expired or invalid submissions never reach verification', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  mock.record = needWidget
  const { challenge } = await sync()
  assert.ok(challenge)
  assert.equal((await answer(challenge, { action: 'cancel' })).ok, true)
  assert.equal((await answer(challenge)).error.code, 'challenge-cancelled')
  const old = await sync(), fresh = await sync()
  assert.equal((await answer(old.challenge)).error.code, 'challenge-replaced')
  assert.equal((await answer(fresh.challenge, { action: 'solve', result: {} })).error.code, 'invalid-proof')
  const late = await sync()
  t.mock.method(Date, 'now', () => late.challenge.expiresAt + 1)
  assert.equal((await answer(late.challenge)).error.code, 'challenge-expired')
  assert.equal(calls.length, 12)
})

test('roster: server acceptance after the local deadline counts if submitted in time', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  const success = mock.record
  mock.record = needWidget
  const { challenge } = await sync()
  mock.record = success
  let now = challenge.expiresAt - 1000
  t.mock.method(Date, 'now', () => now)
  mock.verify = () => {
    now += 1500
    return jsonResponse({ retcode: 0, data: { challenge: 'server-only' } })
  }
  const result = await answer(challenge)
  assert.equal(result.ok, true)
  assert.equal(result.profile.uid, sky.game_uid)
  assert.equal(calls.length, 5)
  assert.equal((await answer(challenge)).ok, false)
  assert.equal(calls.length, 5)
})

test('roster: an early cleanup callback cannot discard a live verification; a real timeout is identified', async t => {
  const { sync, mock, calls, answer, service } = rosterSetup(t)
  const success = mock.record
  mock.record = needWidget
  const timers = []
  const schedule = globalThis.setTimeout
  t.mock.method(globalThis, 'setTimeout', (fn, ms, ...args) => {
    if (ms < 90000) return schedule(fn, ms, ...args)
    timers.push(fn)
    return { unref() {} }
  })
  const { challenge } = await sync()
  let now = challenge.expiresAt - 100000
  t.mock.method(Date, 'now', () => now)
  service.statusPayload()
  timers.shift()()
  mock.record = success
  assert.equal((await answer(challenge)).ok, true)
  mock.record = needWidget
  const fresh = await sync()
  now = fresh.challenge.expiresAt
  timers.at(-1)()
  assert.equal((await answer(fresh.challenge)).error.code, 'challenge-expired')
  assert.equal(calls.length, 8)
})

test('roster: fail closed on malformed widget, rejected proof or second challenge; no loop', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  mock.record = needWidget
  mock.create = () => jsonResponse({ retcode: 0, data: { gt: 'a', challenge: 'bad challenge' } })
  assert.equal((await sync()).error.code, 'widget-unavailable')
  delete mock.create
  mock.verify = () => jsonResponse({ retcode: 10306, data: { challenge: 'secret' } })
  const denied = await answer((await sync()).challenge)
  assert.equal(denied.error.code, 'verification-failed')
  assert.equal(denied.error.retcode, 10306)
  delete mock.verify
  assert.equal((await answer((await sync()).challenge)).error.code, 'verification')
  assert.equal(calls.length, 3 + 4 + 5)
})

test('roster: distinguish rejected, incomplete, and additional verification without leaking the response', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  mock.record = needWidget
  for (const [response, code] of [
    [() => jsonResponse({ retcode: 999999999, message: 'secret', data: { challenge: 'private' } }), 'verification-failed'],
    [() => jsonResponse({ retcode: 1034, data: {} }), 'verification-extra'],
    [() => jsonResponse({ retcode: 0, data: { challenge: 'private' } }, [['x-rpc-aigis', 'secret']]), 'verification-extra'],
    [() => new Response('secret', { status: 503 }), 'verification-http'],
    [() => new Response('secret', { status: 200 }), 'verification-response'],
    [() => jsonResponse({ retcode: 0, data: {} }), 'verification-ticket'],
    [() => jsonResponse({ retcode: 0, data: { challenge: 'private\r\n' } }), 'verification-ticket'],
    [() => jsonResponse({ retcode: 0, data: { success: false } }), 'verification-failed'],
  ]) {
    const { challenge } = await sync()
    mock.verify = response
    const before = calls.length
    const reply = await answer(challenge)
    assert.equal(reply.error.code, code)
    assert.equal(reply.error.retcode, undefined)
    assert.doesNotMatch(JSON.stringify(reply), /private|secret|user-validation|widget-id|test-login/)
    assert.equal(calls.length, before + 1)
  }
})

test('roster: report lost login during widget creation and verification without a retry', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  mock.record = needWidget
  mock.create = () => jsonResponse({ retcode: -100, message: 'secret' })
  assert.equal((await sync()).error.code, 'login')
  mock.verify = mock.create
  delete mock.create
  assert.equal((await answer((await sync()).challenge)).error.code, 'login')
  assert.equal(calls.length, 7)
})

test('roster: rely on explicit server acceptance, not whether the returned challenge string changed', async t => {
  const { sync, mock, calls, answer } = rosterSetup(t)
  const success = mock.record
  mock.record = needWidget
  mock.verify = () => jsonResponse({ retcode: 0, data: { success: false, challenge: 'not-accepted' } })
  assert.equal((await answer((await sync()).challenge)).error.code, 'verification-failed')
  assert.equal(calls.length, 4)
  const { challenge } = await sync()
  mock.verify = () => jsonResponse({ retcode: 0, data: { success: true, challenge: 'widget-id' } })
  mock.record = success
  assert.equal((await answer(challenge)).characters[0].name, avatar.name)
  assert.equal(calls.length, 9)
})

const equip = id => ({ base: { id, weapon_type: 1 }, skills: [{ skill_type: 2, level: 8 }],
  weapon: { id: 321, name: '试作斩岩', level: 90, affix_level: 2, rarity: 4, icon, other: 'private' },
  relics: [{ pos: 2, set: { name: '角斗士' }, name: '羽毛', level: 20, rarity: 5,
    main_property: { property_type: 1, value: '311' }, sub_property_list: [{ property_type: 1, value: '5.8%' }] }] })
const detailRows = ids => jsonResponse({ retcode: 0, data: { list: ids.map(equip), property_map: { 1: { name: '攻击力' } } } })

const rosterFile = service => path.join(service.store.directory, 'roster-900000.json')
const rosterRows = ids => jsonResponse({ retcode: 0, data: { list: ids.map(id => ({ ...avatar, id })) } })

test('snapshots: logout cleans only owner temp files and continues after a removal fails', async t => {
  const { service, sync } = rosterSetup(t)
  await sync()
  const file = rosterFile(service)
  const suffix = '.01234567-89ab-4def-8123-456789abcdef.tmp'
  const tmp = file + suffix, blocked = file + suffix.replace('0123', 'abcd')
  const unrelated = [file.replace('900000', '9000001') + suffix, file + '.notes.tmp', tmp + '.bak']
  for (const name of [tmp, blocked, ...unrelated]) fs.writeFileSync(name, 'fixture')
  const remove = fs.rmSync
  const block = t.mock.method(fs, 'rmSync', (name, ...args) => {
    if (name === blocked) throw new Error('denied')
    return remove(name, ...args)
  })
  const reply = await signOut(service)
  block.mock.restore()
  assert.equal(fs.existsSync(tmp), false)
  assert.equal(fs.existsSync(file), false)
  assert.equal(reply.rosterWarning, true)
  assert.equal(service.state.auth, null)
  for (const name of [blocked, ...unrelated]) assert.equal(fs.existsSync(name), true)
})

test('snapshots: only confirmed empty bindings clear orphaned temporary snapshots', async t => {
  const { service, sync, mock } = rosterSetup(t)
  const tmp = rosterFile(service) + '.abcd1234-0123-4567-a123-001122334455.tmp'
  fs.writeFileSync(tmp, 'interrupted write')
  mock.roles = [{}]
  assert.equal((await sync()).ok, false)
  assert.equal(fs.existsSync(tmp), true)
  mock.roles = []
  assert.equal((await sync()).error.code, 'no-role')
  assert.equal(fs.existsSync(tmp), false)
})

test('snapshots: 8 MiB boundary counts UTF-8 bytes and preserves the prior file', async t => {
  const { service, sync } = rosterSetup(t)
  const { characters: [hero], profile } = await sync()
  const store = service.rosterArchive, owner = '900000', file = rosterFile(service)
  const profiles = Array.from({ length: 12 }, (_, i) => ({ ...profile, uid: String(100000001 + i) }))
  const snapshots = profiles.map(profile => ({ profile, syncedAt: 1, details: [], detailTime: null, previous: false,
    characters: Array.from({ length: 1024 }, (_, i) => ({ ...hero, id: String(i + 1), name: '甲'.repeat(80), icon })) }))
  const data = { version: 1, profiles, snapshots }
  let padding = 8388608 - Buffer.byteLength(JSON.stringify(data))
  for (const row of snapshots.flatMap(s => s.characters)) {
    const n = Math.min(440, padding)
    row.icon = icon.replace('.png', 'a'.repeat(n) + '.png')
    padding -= n
    if (!padding) break
  }
  assert.equal(padding, 0)
  store.write(owner, data)
  const exact = fs.readFileSync(file)
  assert.equal(exact.length, 8388608)
  assert.equal(store.read(owner).snapshots.length, 12)
  profiles[0] = { ...profile, nickname: profile.nickname + 'a' }
  assert.equal(Buffer.byteLength(JSON.stringify(data)), 8388609)
  assert.throws(() => store.write(owner, data), /oversize/)
  assert.ok(exact.equals(fs.readFileSync(file)))
  fs.appendFileSync(file, ' ')
  assert.throws(() => store.read(owner), /invalid archive file/)
})

test('snapshots: restart restores without network or reusable credentials', async t => {
  const { mock, calls, service, sync, details, finish, snapshots } = rosterSetup(t)
  assert.deepEqual((await snapshots()).snapshots, [])
  mock.roles = [{ ...sky, level: 58 }]
  const ids = Array.from({ length: 21 }, (_, i) => i + 1)
  mock.record = () => rosterRows(ids)
  const list = await sync()
  mock.record = () => detailRows(ids.slice(0, 20))
  const first = await details(list)
  assert.equal((await finish(first)).ok, false)
  mock.record = () => detailRows([21])
  const last = await details(first)
  assert.equal((await finish(last)).ok, true)
  assert.equal((await finish(last)).ok, false)
  const file = rosterFile(service), text = fs.readFileSync(file, 'utf8')
  assert.doesNotMatch(text, /private|test-login|must-not-send|rosterId|cursor|challenge|accountRevision|cookies/)
  assert.doesNotMatch(JSON.stringify(service.statusPayload()), /试作斩岩|神里绫华/)
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  // An unnamed legacy login triggers an unrelated account-card lookup on boot.
  service.store.setAuth({ ...service.state.auth, accountName: 'Offline fixture' })
  const before = calls.length
  service.dispose()
  t.mock.method(Date, 'now', () => list.syncedAt + 1800001)
  const ctx = createCtx(), again = new MysService(ctx, { enabled: false })
  t.after(() => again.dispose())
  const query = genshinPost(ctx, again)
  const result = await query('snapshots', { action: 'read' })
  assert.equal(result.accountRevision, again.accountRevision)
  const restored = result.snapshots[0]
  assert.deepEqual(restored.characters, list.characters)
  assert.equal(restored.profile.level, 58)
  assert.equal(restored.syncedAt, list.syncedAt)
  assert.equal(restored.detailTime, last.syncedAt)
  assert.equal(restored.details.length, 21)
  assert.deepEqual(restored.details[20], last.details[0])
  assert.equal(restored.cursor, undefined)
  assert.equal((await query('details', { rosterId: list.rosterId, cursor: last.cursor })).ok, false)
  assert.equal((await query('wishes', archive(list.rosterId))).ok, false)
  assert.equal(calls.length, before)
})

test('snapshots: stopped or partial update retains prior details and manual refresh filters old equipment', async t => {
  const { mock, sync, details, finish, snapshots } = rosterSetup(t)
  const read = async () => (await snapshots()).snapshots[0]
  mock.record = () => rosterRows([1, 2])
  const list = await sync()
  mock.record = () => detailRows([1, 2])
  const last = await details(list)
  assert.equal((await finish(last)).ok, true)
  const prior = await read()
  mock.record = () => detailRows([1])
  const stopped = await details(last)
  assert.deepEqual((await read()).details, prior.details)
  const partial = await details(stopped)
  assert.equal((await finish(stopped)).ok, false)
  assert.equal((await finish(partial)).retained, true)
  assert.deepEqual((await read()).details, prior.details)
  mock.record = () => { throw new Error('offline') }
  assert.equal((await details(partial)).ok, false)
  assert.deepEqual(await read(), prior)
  mock.record = () => rosterRows([2, 3])
  await sync()
  const current = await read()
  assert.deepEqual(current.details, [prior.details[1]])
  assert.equal(current.detailTime, prior.detailTime)
  assert.equal(current.previous, true)
})

test('snapshots: isolation by owner and server, confirmed unbinding, stale requests and logout', async t => {
  const { mock, sync, snapshots, service } = rosterSetup(t)
  const auth = service.state.auth
  mock.roles = [sky, tree]
  await sync({ uid: sky.game_uid, region: sky.region })
  mock.record = () => rosterRows([3])
  await sync({ uid: tree.game_uid, region: tree.region })
  const records = async () => (await snapshots()).snapshots.map(s => [s.profile.uid, s.characters[0].id])
  assert.deepEqual(await records(), [[tree.game_uid, '3'], [sky.game_uid, String(avatar.id)]])
  assert.equal((await snapshots({ uid: tree.game_uid })).ok, false)
  service.store.setAuth({ ...auth, aid: '800000' })
  assert.deepEqual(await records(), [])
  service.store.setAuth(auth)
  mock.roles = [sky]
  const missing = await sync({ uid: tree.game_uid, region: tree.region })
  assert.equal(missing.error.code, 'unbound')
  assert.deepEqual(missing.error.bound, [{ uid: sky.game_uid, region: sky.region }])
  assert.deepEqual(await records(), [[sky.game_uid, String(avatar.id)]])
  const accountRevision = service.accountRevision
  await signOut(service)
  assert.equal(fs.existsSync(rosterFile(service)), false)
  assert.equal((await snapshots({ accountRevision })).error.code, 'account-changed')
})

test('snapshots: live results survive storage faults without extending authorization or writing a mismatched list', async t => {
  const { service, mock, sync, post, details, finish, snapshots } = rosterSetup(t)
  const original = await sync()
  const before = await snapshots()
  mock.record = () => rosterRows([7])
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('disk full') })
  const list = await sync()
  rename.mock.restore()
  assert.equal(list.unsaved, true)
  assert.equal(list.characters[0].id, '7')
  assert.equal((await post('wishes', archive(original.rosterId))).ok, false)
  const preview = await post('wishes', archive(list.rosterId))
  assert.equal(preview.ok, true)
  assert.equal((await post('wishes', { action: 'import', rosterId: list.rosterId, previewId: preview.previewId })).ok, true)
  mock.record = () => detailRows([7])
  const last = await details(list), current = await finish(last)
  assert.equal(current.unsaved, true)
  assert.equal(current.snapshot.details[0].id, '7')
  assert.equal((await finish(last)).ok, false)
  mock.record = () => detailRows([])
  const partial = await finish(await details(last))
  assert.equal(partial.retained, true)
  assert.equal(partial.unsaved, true)
  assert.deepEqual(partial.snapshot, current.snapshot)
  assert.deepEqual(await snapshots(), before)
  t.mock.method(Date, 'now', () => list.syncedAt + 1800000)
  assert.equal((await post('wishes', archive(list.rosterId))).error.code, 'roster-stale')
  assert.equal(service.statusPayload().login.state, 'active')
})

test('snapshots: archive failure is isolated from check-in, wishes and logout', async t => {
  const { service, sync, snapshots, mock, post } = rosterSetup(t)
  const list = await sync(), file = rosterFile(service)
  const { previewId } = await post('wishes', archive(list.rosterId))
  await post('wishes', { action: 'import', rosterId: list.rosterId, previewId })
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('secret path') })
  mock.record = () => rosterRows([7])
  const live = await sync()
  rename.mock.restore()
  assert.equal(live.unsaved, true)
  assert.doesNotMatch(JSON.stringify(live), /secret path/)
  assert.deepEqual((await snapshots()).snapshots[0].characters, list.characters)
  const bad = JSON.parse(fs.readFileSync(file, 'utf8'))
  bad.snapshots[0].characters[0].icon = 'https://invalid.example/private.png'
  fs.writeFileSync(file, JSON.stringify(bad))
  assert.equal((await snapshots()).error.code, 'roster-storage')
  const corrupt = await sync()
  assert.equal(corrupt.unsaved, true)
  assert.equal((await post('wishes', archive(corrupt.rosterId))).ok, true)
  assert.equal(fs.readFileSync(file, 'utf8'), JSON.stringify(bad))
  assert.equal(service.statusPayload().login.state, 'active')
  const remove = fs.rmSync
  const block = t.mock.method(fs, 'rmSync', (name, ...args) => { if (name === file) throw new Error('denied'); return remove(name, ...args) })
  const result = await signOut(service)
  block.mock.restore()
  assert.equal(result.rosterWarning, true)
  assert.equal(service.state.auth, null)
  assert.equal(fs.existsSync(path.join(service.store.directory, 'wishes-900000.json')), false)
})

test('snapshots: failed pruning does not silently claim the removed server was cleared', async t => {
  const { service, sync, mock } = rosterSetup(t)
  await sync()
  mock.roles = [tree]
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('disk full') })
  const result = await sync({ uid: sky.game_uid, region: sky.region })
  rename.mock.restore()
  assert.equal(result.error.code, 'roster-storage')
  assert.deepEqual(result.error.bound, [{ uid: tree.game_uid, region: tree.region }])
  assert.equal(fs.existsSync(rosterFile(service)), true)
})

test('snapshots: losing the disk list during a live update never overwrites the replacement archive', async t => {
  const { service, sync, mock, details, finish } = rosterSetup(t)
  const list = await sync()
  mock.record = () => detailRows([avatar.id])
  const last = await details(list)
  const file = rosterFile(service)
  const replacement = JSON.stringify({ version: 1, profiles: [], snapshots: [] })
  fs.writeFileSync(file, replacement)
  const live = await finish(last)
  assert.equal(live.unsaved, true)
  assert.deepEqual(live.snapshot.details, last.details)
  assert.equal(fs.readFileSync(file, 'utf8'), replacement)
  assert.equal((await finish(last)).error.code, 'roster-stale')
})

test('snapshots: retained gear is marked memory-only after its archive disappears', async t => {
  const { service, sync, mock, details, finish } = rosterSetup(t)
  const list = await sync()
  mock.record = () => detailRows([avatar.id])
  const first = await details(list)
  const saved = await finish(first)
  assert.equal(saved.unsaved, undefined)
  fs.writeFileSync(rosterFile(service), JSON.stringify({ version: 1, profiles: [], snapshots: [] }))
  mock.record = () => detailRows([])
  const partial = await finish(await details(first))
  assert.equal(partial.retained, true)
  assert.equal(partial.unsaved, true)
  assert.deepEqual(partial.snapshot, saved.snapshot)
})

test('snapshots: same timestamp is not proof of the same character list', async t => {
  const { service, sync, mock, details, finish } = rosterSetup(t)
  const list = await sync()
  mock.record = () => detailRows([avatar.id])
  const last = await details(list)
  const file = rosterFile(service), disk = JSON.parse(fs.readFileSync(file, 'utf8'))
  disk.snapshots[0].characters[0].id = '42'
  fs.writeFileSync(file, JSON.stringify(disk))
  const live = await finish(last)
  assert.equal(live.unsaved, true)
  assert.deepEqual(live.snapshot.details, last.details)
  assert.equal(fs.readFileSync(file, 'utf8'), JSON.stringify(disk))
})

test('snapshots: failed final write, stale confirmation and changed login cannot replace saved gear', async t => {
  const { service, sync, snapshots, mock, details, finish } = rosterSetup(t)
  const list = await sync()
  mock.record = () => detailRows([avatar.id])
  const first = await details(list)
  assert.equal((await finish(first)).retained, false)
  const previous = await snapshots()
  mock.record = () => jsonResponse({ retcode: 0, data: { list: [{ ...equip(avatar.id), weapon: { name: '新装备' } }] } })
  const next = await details(first)
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('disk full') })
  const memory = await finish(next)
  rename.mock.restore()
  assert.equal(memory.unsaved, true)
  assert.equal(memory.snapshot.details[0].weapon.name, '新装备')
  assert.equal((await finish(next)).error.code, 'roster-stale')
  assert.deepEqual(await snapshots(), previous)
  const last = await details(next)
  const args = { action: 'finish', rosterId: last.rosterId, cursor: last.cursor }
  assert.equal((await snapshots({ ...args, details: [] })).error.code, 'bad-request')
  const auth = service.state.auth
  service.store.setAuth({ ...auth, aid: '800000' })
  assert.equal((await finish(last)).error.code, 'roster-stale')
  service.store.setAuth(auth)
  assert.deepEqual(await snapshots(), previous)
  assert.equal((await finish(last)).ok, false)
})

test('snapshots: verified list and details save only normalized results, not the widget or proof', async t => {
  const { mock, sync, answer, details, finish, service, snapshots } = rosterSetup(t)
  mock.record = needWidget
  const prompt = await sync()
  mock.record = () => rosterRows([9])
  const list = await answer(prompt.challenge)
  mock.record = needWidget
  const batch = await details(list)
  mock.record = () => detailRows([9])
  const result = await answer(batch.challenge)
  assert.equal((await finish(result)).ok, true)
  assert.equal((await snapshots()).snapshots[0].details[0].id, '9')
  assert.doesNotMatch(fs.readFileSync(rosterFile(service), 'utf8'), /server-only|widget-id|user-validation|user-code|challenge/)
})
test('details: bounded batches are bound to the roster and cannot be replayed or redirected', async t => {
  const { calls, sync, mock, details, post, service } = rosterSetup(t)
  const ids = Array.from({ length: 21 }, (_, i) => i + 1)
  mock.record = () => jsonResponse({ retcode: 0, data: { list: ids.map(id => ({ ...avatar, id })) } })
  const before = structuredClone(service.state), list = await sync()
  assert.ok(list.rosterId && list.cursor)
  assert.equal(calls.length, 2)
  assert.equal((await post('details', { rosterId: list.rosterId, cursor: list.cursor, character_ids: [45] })).ok, false)
  mock.record = () => detailRows(ids.slice(0, 20))
  const first = await details(list)
  assert.equal(first.details.length, 20)
  assert.match(calls[2].url, /character\/detail$/)
  assert.deepEqual(JSON.parse(calls[2].body), { role_id: 100000001, server: 'cn_gf01', character_ids: ids.slice(0, 20) })
  assert.deepEqual(first.details[0].talents, [null, 8, null])
  assert.equal(first.details[0].weapon.refinement, 2)
  assert.equal(first.details[0].artifacts[0].main.value, '311')
  assert.deepEqual(first.details[0].artifacts[0].subs, [{ name: '攻击力', value: '5.8%' }])
  assert.doesNotMatch(JSON.stringify(first), /private|test-login/)
  assert.equal((await details(list)).ok, false)
  assert.equal(first.done, false)
  assert.equal(first.covered, 20)
  assert.equal(first.total, 21)
  mock.record = () => detailRows([21])
  const last = await details(first)
  assert.equal(last.done, true)
  assert.equal(last.covered, 21)
  assert.deepEqual(JSON.parse(calls[3].body).character_ids, [21])
  assert.equal(calls.length, 4)
  assert.deepEqual(service.state, before)
  t.mock.method(Date, 'now', () => list.syncedAt + 1800001)
  assert.equal((await details(last)).error.code, 'roster-stale')
})

test('details: empty, partial, duplicate, unknown and replaced roster data are not full coverage', async t => {
  const { calls, sync, mock, details } = rosterSetup(t)
  mock.record = () => jsonResponse({ retcode: 0, data: { list: [] } })
  const empty = await sync()
  assert.equal(empty.cursor, null)
  assert.equal((await details(empty)).ok, false)
  mock.record = () => jsonResponse({ retcode: 0, data: { list: Array.from({ length: 20 }, (_, i) => ({ ...avatar, id: i + 1 })) } })
  const one = await sync(), two = await sync()
  assert.equal((await details(one)).error.code, 'roster-stale')
  assert.equal(calls.length, 6)
  for (const ids of [[2, 2], [44]]) {
    mock.record = () => detailRows(ids)
    assert.equal((await details(two)).error.code, 'invalid')
  }
  mock.record = () => detailRows([1])
  const result = await details(two)
  assert.equal(result.details.length, 1)
  assert.equal(result.done, true)
  assert.equal(result.partial, true)
  assert.equal(result.covered, 1)
})

test('details: manual verification resumes just the interrupted detail batch, not the roster', async t => {
  const { calls, sync, mock, details, answer } = rosterSetup(t)
  const roster = await sync()
  mock.record = needWidget
  const prompt = await details(roster)
  assert.equal(prompt.challenge.version, 'gt3')
  assert.equal(prompt.ids, undefined)
  assert.equal((await details(roster)).ok, false)
  mock.record = () => detailRows([avatar.id])
  const result = await answer(prompt.challenge)
  assert.equal(result.details.length, 1)
  assert.equal(calls[3].headers['x-rpc-challenge_path'], calls[1].url)
  assert.equal(calls[4].headers['x-rpc-challenge_path'], calls[1].url)
  assert.equal(calls[5].url, calls[2].url)
  assert.equal(calls[5].body, calls[2].body)
  assert.equal(calls[5].headers['x-rpc-challenge'], 'server-only')
  assert.equal((await answer(prompt.challenge)).ok, false)
  assert.equal(calls.length, 6)
})

test('details: logout discards a late batch', async t => {
  const { sync, mock, details, service } = rosterSetup(t)
  const roster = await sync(), entered = Promise.withResolvers(), reply = Promise.withResolvers()
  mock.record = () => { entered.resolve(); return reply.promise }
  const read = details(roster)
  await entered.promise
  await signOut(service)
  reply.resolve(detailRows([avatar.id]))
  assert.equal((await read).error.code, 'account-changed')
})

test('roster: a check-in starting during the manual step does not drop a user answer', async t => {
  const { sync, mock, calls, answer, service } = rosterSetup(t)
  const success = mock.record
  mock.record = needWidget
  const { challenge } = await sync()
  mock.record = success
  const checkin = service.runPromise = Promise.resolve()
  assert.equal((await sync()).error.code, 'busy')
  const resumed = await answer(challenge)
  assert.equal(resumed.ok, true)
  assert.equal(resumed.characters[0].name, avatar.name)
  assert.equal(service.runPromise, checkin)
  assert.equal(calls.length, 5)
})

test('roster: logout during verification cancels resumption and blocks duplicate submissions', async t => {
  const { sync, mock, calls, answer, service } = rosterSetup(t)
  const entered = Promise.withResolvers(), wait = Promise.withResolvers()
  mock.record = needWidget
  mock.verify = () => { entered.resolve(); return wait.promise }
  const { challenge } = await sync()
  assert.ok(challenge)
  const pending = answer(challenge)
  await entered.promise
  assert.equal((await answer(challenge)).ok, false)
  await signOut(service)
  wait.resolve(jsonResponse({ retcode: 0, data: { challenge: 'server-only' } }))
  assert.equal((await pending).error.code, 'account-changed')
  assert.equal(calls.length, 4)
})

test('roster: failures are not empty results, never retry or relay upstream details', async t => {
  const { sync, calls, mock } = rosterSetup(t)
  for (const [code, data, reason] of [[-999, null, 'verification'], [-100, null, 'login'], [10102, null, 'private'],
    [0, { list: [], is_risk: true }, 'verification'], [0, {}, 'invalid'], [0, { list: [{}] }, 'invalid']]) {
    mock.record = () => jsonResponse({ retcode: code, data, message: 'secret' })
    const result = await sync()
    assert.equal(result.error.code, reason)
    assert.doesNotMatch(JSON.stringify(result), /secret/)
  }
  mock.record = () => { throw new Error('secret') }
  assert.equal((await sync()).error.code, 'network')
  mock.record = () => jsonResponse({ retcode: 0, data: { avatars: [] } })
  assert.deepEqual((await sync()).characters, [])
  assert.equal(calls.length, 16)
})

test('roster: reject malformed, stale, overlapping and signed-out requests, discard late replies', async t => {
  const { service, calls, sync, mock } = rosterSetup(t)
  assert.equal((await sync({ uid: sky.game_uid })).error.code, 'bad-request')
  assert.equal((await sync({ url: 'https://example.org' })).error.code, 'bad-request')
  assert.equal((await sync({ accountRevision: '10000000-0000-4000-8000-000000000001' })).error.code, 'account-changed')
  assert.equal(calls.length, 0)
  const entered = Promise.withResolvers(), wait = Promise.withResolvers()
  mock.record = () => { entered.resolve(); return wait.promise }
  const pending = sync()
  await entered.promise
  assert.equal((await sync()).error.code, 'busy')
  await signOut(service)
  wait.resolve(jsonResponse({ retcode: 0, data: { avatars: [avatar] } }))
  const reply = await pending
  assert.equal(reply.error.code, 'account-changed')
  assert.equal(reply.characters, undefined)
  assert.equal((await sync()).error.code, 'login')
  assert.equal(calls.length, 2)
})

const wishTarget = { uid: sky.game_uid, region: sky.region }
const draw = { id: '9999999999999999998', item_id: '10000002', gacha_type: '400', uigf_gacha_type: '301', time: '2025-12-31 20:42:13', name: '神里绫华', rank_type: '5', extra: 'discard-secret' }
const archive = (rosterId, list = [draw]) => ({ action: 'preview', rosterId, version: 'v4.2', entry: { uid: sky.game_uid, timezone: 0, list } })
test('snapshots: an unexpired wish preview cannot extend roster authorization beyond 30 minutes', async t => {
  const { sync, post, snapshots } = rosterSetup(t)
  const { rosterId, syncedAt } = await sync()
  let now = syncedAt + 29 * 60000
  t.mock.method(Date, 'now', () => now)
  const preview = await post('wishes', archive(rosterId))
  assert.equal(preview.ok, true)
  now += 60001
  assert.equal((await post('wishes', { action: 'import', rosterId, previewId: preview.previewId })).ok, false)
  assert.deepEqual((await post('wishes', { action: 'list' })).profiles, [])
  assert.equal((await snapshots()).snapshots[0].syncedAt, syncedAt)
})

test('wishes: preview, confirm once, merge conflicts safely, isolate owners and preserve the archive after restart', async t => {
  const { sync, post, calls, service } = rosterSetup(t)
  const { rosterId } = await sync()
  const second = { ...draw, id: '9999999999999999999', rank_type: '4', gacha_type: '301' }
  const third = { ...draw, id: '13', rank_type: undefined, name: undefined, gacha_type: '302', uigf_gacha_type: '302' }
  const preview = await post('wishes', archive(rosterId, [draw, second, draw, third]))
  assert.deepEqual(preview.counts, { added: 3, duplicates: 1, conflicts: 0 })
  assert.deepEqual((await post('wishes', { action: 'list' })).profiles, [])
  const save = { action: 'import', rosterId, previewId: preview.previewId }
  assert.equal((await post('wishes', save)).ok, true)
  assert.equal((await post('wishes', save)).ok, false)
  const changed = await post('wishes', archive(rosterId, [{ ...draw, name: '不应覆盖' }, second]))
  assert.deepEqual(changed.counts, { added: 0, duplicates: 1, conflicts: 1 })
  const read = { action: 'read', ...wishTarget }
  const view = await post('wishes', read)
  assert.equal(view.rows[0].id, second.id)
  assert.equal(view.rows[1].name, draw.name)
  assert.equal(view.rows[0].time, '2026-01-01 04:42:13')
  assert.deepEqual(view.stats.pools, { 301: 2, 302: 1 })
  assert.equal(view.stats.unknown, 1)
  assert.equal(view.stats.latest.id, draw.id)
  assert.equal((await post('wishes', { ...read, pool: '301', star: '4' })).rows.length, 1)
  assert.doesNotMatch(JSON.stringify([view, preview]), /discard-secret|test-login/)
  assert.doesNotMatch(JSON.stringify([service.state, service.statusPayload()]), /9999999999999999998|神里绫华/)
  const auth = service.state.auth
  service.store.setAuth({ ...auth, aid: '800000' })
  assert.deepEqual((await post('wishes', { action: 'list' })).profiles, [])
  assert.equal((await post('wishes', read)).rows.length, 0)
  service.store.setAuth(auth)
  assert.equal(calls.length, 2)
  service.dispose()
  const ctx = createCtx(), again = new MysService(ctx, { enabled: false })
  t.after(() => again.dispose())
  const url = '/api/mys/genshin/wishes'
  const query = async () => (await ctx.routes.get(url).fetch(new Request('http://x' + url, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...read, accountRevision: again.accountRevision }) }))).json()
  assert.equal((await query()).stats.total, 3)
  assert.equal((await signOut(again, service.accountRevision)).error.code, 'account-changed')
  assert.equal((await again.routeLogout(new Request('http://x'))).ok, false)
  assert.equal((await query()).stats.total, 3)
  await signOut(again)
  again.store.setAuth(auth)
  assert.equal((await query()).stats.total, 0)
})

test('wishes: reject stale, mismatched, invalid and oversize data; never lose old rows on failed writes', async t => {
  const { sync, post, service } = rosterSetup(t)
  const { rosterId } = await sync()
  const a = archive(rosterId)
  for (const bad of [{ ...a, entry: { ...a.entry, uid: tree.game_uid } }, { ...a, version: 'v3.0' }, { ...a, rosterId: 'other' },
    archive(rosterId, [{ ...draw, id: 1 }]), archive(rosterId, [{ ...draw, time: '2025-02-29 15:07:06' }]),
    { ...a, padding: 'x'.repeat(11 * 1024 * 1024) }]) assert.equal((await post('wishes', bad)).ok, false)
  const approve = async data => post('wishes', { action: 'import', rosterId, previewId: (await post('wishes', data)).previewId })
  assert.equal((await approve(a)).ok, true)
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('secret path') })
  const rejected = await approve(archive(rosterId, [{ ...draw, id: '42' }]))
  rename.mock.restore()
  assert.equal(rejected.error.code, 'wish-storage')
  assert.doesNotMatch(JSON.stringify(rejected), /secret path/)
  const read = () => post('wishes', { action: 'read', ...wishTarget })
  assert.equal((await read()).stats.total, 1)
  assert.equal((await post('wishes', { action: 'clear', ...wishTarget })).ok, true)
  assert.equal((await read()).stats.total, 0)
  assert.equal(service.state.auth.aid, '900000')
})

test('wishes: a normalized timestamp must be readable, file is private, and cleanup failure cannot block logout', async t => {
  const { sync, post, service } = rosterSetup(t)
  const { rosterId } = await sync()
  const rollover = archive(rosterId, [{ ...draw, time: '2099-12-31 22:00:00' }])
  assert.equal((await post('wishes', rollover)).ok, false)
  const { previewId } = await post('wishes', archive(rosterId))
  assert.equal((await post('wishes', { action: 'import', rosterId, previewId })).ok, true)
  const file = path.join(service.store.directory, 'wishes-900000.json')
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(file).mode & 0o777, 0o600)
    assert.equal(fs.statSync(service.store.directory).mode & 0o777, 0o700)
  }
  const rm = t.mock.method(fs, 'rmSync', () => { throw new Error('private path') })
  const result = await signOut(service)
  rm.mock.restore()
  assert.equal(result.ok, true)
  assert.equal(result.wishesWarning, true)
  assert.equal(service.state.auth, null)
  assert.doesNotMatch(JSON.stringify(result), /private path/)
})

test('wishes: supported v4 files paginate without rounding record IDs or leaking other regions', async t => {
  const { sync, post } = rosterSetup(t)
  const { rosterId } = await sync()
  for (const version of ['v4.0', 'v4.1', 'v4.2']) {
    const data = { ...archive(rosterId, Array.from({ length: 26 }, (_, n) => ({ ...draw, id: String(n + 1) }))), version }
    const preview = await post('wishes', data)
    assert.equal(preview.ok, true)
    if (preview.counts.added) assert.equal((await post('wishes', { action: 'import', rosterId, previewId: preview.previewId })).ok, true)
  }
  assert.equal((await post('wishes', { action: 'read', ...wishTarget, page: 1 })).rows[0].id, '1')
  assert.equal((await post('wishes', { action: 'read', ...wishTarget, region: tree.region })).stats.total, 0)
})

test('service wiring: routes, login, status', async (t) => {
  freshHome()
  const network = installFakeNetwork()
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  assert.deepEqual([...ctx.routes.keys()].sort(), [
    '/api/mys/community/captcha',
    '/api/mys/config/checkin',
    '/api/mys/genshin/captcha',
    '/api/mys/genshin/characters',
    '/api/mys/genshin/details',
    '/api/mys/genshin/snapshots',
    '/api/mys/genshin/wishes',
    '/api/mys/login/cancel',
    '/api/mys/login/captcha-frame',
    '/api/mys/login/challenge',
    '/api/mys/login/send',
    '/api/mys/login/start',
    '/api/mys/login/state',
    '/api/mys/login/submit',
    '/api/mys/logout',
    '/api/mys/refresh',
    '/api/mys/run/checkin',
    '/api/mys/status',
    '/api/mys/verify',
  ])

  const status = await service.routeStatus()
  assert.equal(status.ok, true)
  assert.equal(status.login.state, 'anonymous')
  assert.equal(status.games.length, 6)
  assert.equal(status.config.windows[0].start, '18:00')

  const { started, confirmed } = await completeLogin(service)
  assert.equal(started.flow.status, 'phone-ready')
  assert.equal(started.flow.phoneMasked, '138****8000')
  assert.equal(confirmed.state, 'confirmed')

  const after = await service.routeStatus()
  assert.equal(after.login.state, 'active')
  assert.ok(after.login.accountName === null || after.login.accountName === '米游社昵称')
  // The numeric miHoYo UID, never the opaque `mid`.
  assert.equal(after.login.uid, '100200300')
  assert.ok(after.login.avatar === null || after.login.avatar === 'https://example.com/a.png')
  assert.equal(after.login.hasStoken, true)
  // The wire payload must never carry the cookie itself.
  assert.equal(JSON.stringify(after).includes('v2_ltoken'), false)

  // Every outbound call must carry the signed header set.
  const signed = network.calls.filter((call) => call.url.includes('/event/luna/') || call.url.includes('/binding/'))
  for (const call of signed) {
    assert.match(call.headers.DS, /^\d{10},[A-Za-z0-9]{6},[0-9a-f]{32}$/)
    assert.equal(call.headers['x-rpc-client_type'], '5')
    assert.equal(call.headers['x-rpc-app_version'], '2.109.0')
    assert.match(call.headers.Cookie, /ltoken_v2=v2_ltoken/)
  }
})

test('SMS login exchanges the root token before accepting a validated session', async (t) => {
  freshHome()
  const network = installFakeNetwork({ stokenOnly: true })
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  const { confirmed } = await completeLogin(service)
  assert.equal(confirmed.state, 'confirmed')

  assert.equal(network.calls.some((call) => call.url.includes('/app/loginByMobileCaptcha')), true)
  assert.equal(network.calls.some((call) => call.url.endsWith('/app/exchange') && JSON.parse(call.body).dst_token_type === 2), true)

  const after = await service.routeStatus()
  assert.equal(after.login.state, 'active')
  assert.equal(after.login.hasStoken, true)
  assert.notEqual(after.login.lastRefreshAt, null)
  assert.equal(service.state.auth.cookies.ltoken_v2, 'v2_ltoken')
  assert.equal(service.state.auth.cookies.cookie_token_v2, 'v2_cookie')
})

test('V2 ticket type determines the Cookie key even for opaque token values', async (t) => {
  freshHome()
  const network = installFakeNetwork({ stokenOnly: true, opaqueTokens: true })
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  const { confirmed } = await completeLogin(service)
  assert.equal(confirmed.state, 'confirmed')

  const cookies = service.state.auth.cookies
  assert.equal(cookies.ltoken_v2, 'opaque_ltoken')
  assert.equal(cookies.cookie_token_v2, 'opaque_cookie')
  assert.equal(cookies.ltuid_v2, '100200300')
  assert.equal(cookies.account_id_v2, '100200300')

  // The validation call also consumes V2 fields.
  const binding = network.calls.filter((call) => call.url.includes('/binding/api/getUserGameRolesByCookie')).at(-1)
  assert.match(binding.headers.Cookie, /ltuid_v2=100200300/)
  assert.match(binding.headers.Cookie, /ltoken_v2=opaque_ltoken/)
})

test('failed SMS send does not silently choose another login channel or retry', async (t) => {
  freshHome()
  const network = installFakeNetwork({ sendFails: true })
  t.after(() => network.restore())
  const service = new MysService(createCtx(), {})
  t.after(() => service.dispose())
  const start = await service.routeLoginStart(loginRequest('start', { phone: '13800138000' }))
  const sent = await service.routeLoginSend(loginRequest('send', { flowId: start.flow.flowId }))
  assert.equal(sent.ok, false)
  assert.equal(network.calls.length, 1)
  assert.equal(service.state.auth, null)
})

test('service runs one check-in per enabled game and records the result', async (t) => {
  freshHome()
  const network = installFakeNetwork()
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  // One game only, and a short gap, keeps the test fast.
  service.config = {
    ...service.config,
    games: { genshin: true, starrail: false, zzz: false, honkai3: false, tears: false, bh2: false },
    gapMs: { min: 500, max: 500 },
  }
  service.store.setConfig(service.config)

  await completeLogin(service)

  const runResult = await ctx.routes.get('/api/mys/run/checkin').fetch(checkinRequest(service)).then((response) => response.json())
  assert.equal(runResult.started, true)
  await service.runPromise

  const status = await service.routeStatus()
  assert.equal(status.lastResult.ok, true)
  assert.equal(status.lastResult.results.length, 1)
  assert.equal(status.lastResult.results[0].outcome, 'signed')
  assert.equal(status.lastResult.results[0].game, 'genshin')
  assert.equal(status.lastResult.results[0].uid, '100000001')
  assert.equal(status.lastResult.results[0].totalDays, 2)
  assert.deepEqual(status.lastResult.results[0].awards, [{ name: '原石', cnt: 20 }])
  assert.notEqual(status.schedule.lastRunDate, null)
  assert.equal(status.lastError, null)

  // The binding query is cached for the day: a second run must not repeat it.
  const before = network.calls.filter((call) => call.url.includes('/binding/')).length
  await ctx.routes.get('/api/mys/run/checkin').fetch(checkinRequest(service)).then((response) => response.json())
  await service.runPromise
  const after = network.calls.filter((call) => call.url.includes('/binding/')).length
  assert.equal(after, before)
})

test('service refuses manual runs while anonymous and applies config updates', async (t) => {
  freshHome()
  const network = installFakeNetwork()
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  const refused = await ctx.routes.get('/api/mys/run/checkin').fetch(checkinRequest(service, ['genshin', 'starrail', 'zzz', 'honkai3'])).then((response) => response.json())
  assert.equal(refused.started, false)
  assert.equal(refused.error.code, 'anonymous')

  const body = JSON.stringify({ configRevision: service.statusPayload().configRevision, config: { windows: [{ start: '09:00', end: '09:20' }], enabled: false } })
  const updated = await service.routeConfig(new Request('http://x/api/mys/config/checkin', { method: 'POST', body }))
  assert.equal(updated.ok, true)
  assert.equal(updated.config.windows[0].start, '09:00')
  assert.equal(updated.config.enabled, false)
  assert.equal(updated.status.schedule.targetAt, null)
})

test('expired session marks the banner and stops the run', async (t) => {
  freshHome()
  const network = installFakeNetwork()
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  await completeLogin(service)

  // Re-route the binding call to a login-expired answer.
  const base = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = String(input)
    if (url.includes('/binding/api/getUserGameRolesByCookie')) {
      return jsonResponse({ retcode: -100, message: '登录失效，请重新登录', data: null })
    }
    return base(input, init)
  }

  service.config = {
    ...service.config,
    games: { genshin: true, starrail: false, zzz: false, honkai3: false, tears: false, bh2: false },
  }
  service.store.setConfig(service.config)

  await ctx.routes.get('/api/mys/run/checkin').fetch(checkinRequest(service)).then((response) => response.json())
  await service.runPromise

  const status = await service.routeStatus()
  assert.equal(status.login.state, 'expired')
  assert.equal(status.lastError.code, 'LOGIN_EXPIRED')
  assert.equal(status.lastResult.ok, false)
  assert.equal(status.lastResult.results[0].outcome, 'expired')
})

test('stored 0.2.0 credentials get their missing V1 id aliases repaired on load', async (t) => {
  const home = freshHome()
  fs.mkdirSync(path.join(home, 'mys-checkin'), { recursive: true })
  fs.writeFileSync(path.join(home, 'mys-checkin', 'state.json'), JSON.stringify({
    version: 1,
    auth: {
      cookies: { stoken_v2: 'v2_s', ltoken: 'v1_l', ltuid_v2: '100200300', ltmid_v2: 'mid_9000' },
      mid: 'mid_9000',
      aid: '100200300',
      stuid: '100200300',
      accountName: 'veer',
      loginAt: 1,
      lastRefreshAt: null,
    },
    runtime: { lastError: { code: 'LOGIN_EXPIRED', message: 'stale -100', at: 1 }, log: [] },
  }))

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  assert.equal(service.state.auth.cookies.ltuid, '100200300')
  assert.equal(service.state.auth.cookies.account_id, '100200300')
  // The -100 was caused by the missing alias, not by an expired session.
  assert.equal(service.state.runtime.lastError, null)
  assert.equal((await service.routeStatus()).login.state, 'active')
})

test('delete login clears the stored credentials', async (t) => {
  freshHome()
  const network = installFakeNetwork()
  t.after(() => network.restore())

  const ctx = createCtx()
  const service = new MysService(ctx, {})
  t.after(() => service.dispose())

  await completeLogin(service)
  assert.notEqual(service.state.auth, null)

  const deleted = await signOut(service)
  assert.equal(deleted.ok, true)
  assert.equal(service.state.auth, null)
  const status = await service.routeStatus()
  assert.equal(status.login.state, 'anonymous')
  assert.equal(status.login.hasStoken, false)
})
