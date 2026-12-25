import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { MysService } from '../lib/service.js'
import { normalizeConfig } from '../lib/config.js'

const request = (route = 'logout', body = {}) => new Request(`http://owner.invalid/api/mys/${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
const reply = (body) => new Response(JSON.stringify(body), { status: 200 })
const rolePath = '/binding/api/getUserGameRolesByCookie'
const exchangePath = '/account/ma-cn-session/app/exchange'
const exchangeReply = (type, aid = '123') => reply({ retcode: 0, data: { user_info: { aid, mid: 'secret-mid' }, token: { token_type: type, token: `opaque-ticket-${type}` } } })
const infoPath = '/event/luna/hk4e/info'
const gameSignPath = '/event/luna/hk4e/sign'
const communitySignPath = '/apihub/app/api/signIn'
const balancePath = '/apihub/wapi/getUserMissionsState'
const deferred = () => { let resolve; const promise = new Promise((r) => { resolve = r }); return { promise, resolve } }
function syntheticAuth(id = '123') {
  return { aid: id, stuid: id, mid: 'secret-mid', accountName: 'Synthetic account', cookies: { stuid: id, ltuid: id, ltoken: 'secret-ltoken', stoken: 'v2_secret-stoken', mid: 'secret-mid' } }
}
function setup(t, handler = () => undefined) {
  const oldHome = process.env.DSH_HOME
  const original = globalThis.fetch
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'mys-community-service-'))
  process.env.DSH_HOME = home
  const calls = [], unexpected = [], routes = new Map()
  globalThis.fetch = async (url, init) => {
    const call = { url, init, pathname: new URL(url).pathname }
    calls.push(call)
    const custom = await handler(call)
    if (custom !== undefined) return custom
    if (call.pathname === '/apihub/wapi/getUserMissionsState') return reply({ retcode: 0, data: { total_points: 123, already_received_points: 30, can_get_points: 0, states: [{ mission_id: 58, is_get_award: true }] } })
    if (call.pathname === '/apihub/app/api/signIn') return reply({ retcode: 0 })
    if (call.pathname.endsWith('/binding/api/getUserGameRolesByCookie')) return reply({ retcode: 0, data: { list: [{ game_uid: '100000001', region: 'cn_gf01', nickname: 'Synthetic role' }] } })
    if (call.pathname === '/event/luna/hk4e/info') return reply({ retcode: 0, data: { is_sign: false } })
    if (call.pathname === '/event/luna/hk4e/sign') return reply({ retcode: 0, data: {} })
    unexpected.push(url)
    throw new Error('Unmatched fake request; real network is forbidden')
  }
  const mount = () => new MysService({
    logger: () => ({ info() {}, warn() {}, error() {} }),
    timeout: () => () => {},
    connection: { fetch: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path) } } },
  })
  const service = mount()
  service.config = normalizeConfig({ enabled: false, community: { enabled: true }, games: { genshin: false, starrail: false, zzz: false, honkai3: false, tears: false, bh2: false } })
  // No wall-clock waits in unit tests; normalization's public clamp has separate coverage.
  service.config.gapMs = { min: 0, max: 0 }
  service.store.setConfig(service.config)
  service.store.setAuth(syntheticAuth())
  t.after(async () => {
    service.communityCaptcha?.invalidate()
    if (service.runPromise) await service.runPromise
    service.dispose()
    globalThis.fetch = original
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
    assert.deepEqual(unexpected, [], 'every outbound request must match the offline fake')
  })
  const checkin = async (body) => {
    const route = routes.get('/api/mys/run/checkin')
    assert.ok(route, 'unified check-in route must be registered')
    return (await route.fetch(request('run/checkin', body && typeof body === 'object' && !Array.isArray(body) ? { accountRevision: service.statusPayload().accountRevision, ...body } : body))).json()
  }
  return { service, home, mount, calls, routes, checkin, posts: () => calls.filter((call) => call.pathname === '/apihub/app/api/signIn') }
}
async function finish(service) { const promise = service.runPromise; assert.ok(promise); await promise }

test('only unified POST accepts strict target snapshots and rejected requests never reach upstream', async (t) => {
  const { service, routes, calls, checkin } = setup(t)
  assert.equal(routes.has('/api/mys/run'), false)
  assert.equal(routes.has('/api/mys/community/run'), false)
  assert.deepEqual(routes.get('/api/mys/run/checkin')?.methods, ['POST'])
  for (const body of [null, [], {}, { dabieye: true },
    { gameIds: [], dabieye: 'true' }, { gameIds: 'genshin', dabieye: true },
    { gameIds: [], dabieye: true, gids: ['2'] }, { gameIds: ['unknown'], dabieye: true },
    { gameIds: [5], dabieye: false }, { gameIds: ['genshin', 'genshin'], dabieye: true },
    { gameIds: [], dabieye: true, accountRevision: '123' },
  ]) {
    const result = await checkin(body)
    assert.equal(result.error?.code, 'bad-request', JSON.stringify(body))
    assert.equal(result.started, false)
  }
  const route = routes.get('/api/mys/run/checkin')
  const malformed = await route.fetch(new Request('http://owner.invalid/api/mys/run/checkin', { method: 'POST', body: '{' }))
  assert.equal((await malformed.json()).error?.code, 'bad-request')
  for (const body of [{ gameIds: ['genshin'], dabieye: true }, { gameIds: [], dabieye: false }]) {
    assert.equal((await checkin(body)).error?.code, 'targets-changed')
  }
  service.config.community.enabled = false
  assert.equal((await checkin({ gameIds: [], dabieye: false })).error?.code, 'no-targets')
  service.config.community.enabled = true
  service.store.setAuth(null)
  assert.equal((await checkin({ gameIds: [], dabieye: true })).error?.code, 'anonymous')
  assert.equal(service.runPromise, null)
  assert.deepEqual(calls, [])
})

test('manual Dabieye works with schedule off and preserves game state and same-day dedupe', async (t) => {
  const { service, posts, checkin, calls } = setup(t)
  const old = { lastResult: { synthetic: true }, lastError: { code: 'SYNTHETIC' }, lastRunDate: '2026-01-01', scheduleLastAttemptDate: null }
  service.store.patchRuntime(old)
  assert.equal((await checkin({ gameIds: [], dabieye: true })).started, true)
  await finish(service)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [balancePath, communitySignPath, balancePath])
  assert.equal(posts()[0].init.body, '{"gids":"5"}')
  for (const [key, value] of Object.entries(old)) assert.deepEqual(service.state.runtime[key], value)
  const { community } = service.statusPayload()
  assert.equal(community.lastResult.ok, true)
  assert.equal(Object.hasOwn(community, 'communities'), false)
  assert.equal(service.state.runtime.community.accountId, '123')
  assert.equal((await checkin({ gameIds: [], dabieye: true })).started, true)
  await finish(service)
  assert.equal(posts().length, 1)
  assert.deepEqual(service.state.runtime.community.lastResult.results.map((r) => r.outcome), ['cached-success'])
})

test('games-only manual snapshot compares as a set and preserves GAMES order without re-signing', async (t) => {
  const { service, checkin, calls } = setup(t, ({ pathname, url }) => {
    if (pathname === rolePath && new URL(url).searchParams.get('game_biz') === 'hkrpg_cn') return reply({ retcode: 0, data: { list: [] } })
    if (pathname === infoPath) return reply({ retcode: 0, data: { is_sign: true } })
  })
  service.config.community.enabled = false
  service.config.games.genshin = true
  service.config.games.starrail = true
  assert.equal((await checkin({ gameIds: ['starrail', 'genshin'], dabieye: false })).started, true)
  await finish(service)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [rolePath, infoPath, rolePath])
  assert.deepEqual(service.state.runtime.lastResult.results.map(({ game, outcome }) => [game, outcome]), [['genshin', 'already'], ['starrail', 'no-role']])
  assert.equal(service.state.runtime.scheduleLastAttemptDate, null)
})

test('partial community config updates preserve protocol overrides but reject any gid list', async (t) => {
  const { service } = setup(t)
  service.config.community = { enabled: true, client: { appVersion: '9.8.7', salt: 'synthetic-salt' } }
  const rejected = await service.routeConfig(configWrite({ community: { enabled: false, gids: [], client: { salt: 'ignored' } } }, service.statusPayload().configRevision))
  assert.equal(rejected.error?.code, 'bad-request')
  assert.equal(service.config.community.enabled, true)
  const updated = await service.routeConfig(configWrite({ community: { enabled: false, client: { salt: 'new-synthetic-salt' } } }, service.statusPayload().configRevision))
  assert.equal(updated.ok, true)
  assert.deepEqual(service.config.community, { enabled: false, client: { appVersion: '9.8.7', salt: 'new-synthetic-salt' } })
})

test('account mission 58 cannot skip the Dabieye write or turn a rejection into acceptance', async (t) => {
  const { service, posts } = setup(t, ({ pathname }) => pathname === communitySignPath ? reply({ retcode: -5003, message: 'already signed' }) : undefined)
  assert.equal(service.run('manual').started, true); await finish(service)
  assert.deepEqual(service.state.runtime.community.lastResult.results.map((r) => r.outcome), ['error'])
  assert.equal(service.state.runtime.community.lastResult.ok, false)
  assert.equal(posts().length, 1)
})

test('lost POST response is unknown once, with no secret/URL reflected in community status or logs', async (t) => {
  const { service, posts, checkin } = setup(t, ({ pathname }) => {
    if (pathname === '/apihub/app/api/signIn') throw new Error('https://fake.invalid/?stoken=secret-stoken&mid=secret-mid')
  })
  service.config.games.genshin = true
  assert.equal((await checkin({ gameIds: ['genshin'], dabieye: true })).started, true)
  await finish(service)
  assert.equal(service.state.runtime.lastResult.ok, true)
  assert.equal(posts().length, 1)
  assert.equal(service.state.runtime.community.lastResult.results[0].outcome, 'unknown')
  assert.doesNotMatch(JSON.stringify(service.statusPayload()), /secret-stoken|secret-mid|secret-ltoken|https:\/\/fake/)
})

test('balance failure is independent, while CAPTCHA in either query or sign blocks later writes', async (t) => {
  let mode = 'balance-error'
  const { service, posts } = setup(t, ({ pathname }) => {
    if (pathname === '/apihub/wapi/getUserMissionsState') return reply({ retcode: mode === 'query-captcha' ? 1034 : -1 })
    if (pathname === '/apihub/app/api/signIn' && mode === 'sign-captcha') return reply({ retcode: 1034 })
    if (pathname === '/misc/api/createVerification' && mode === 'sign-captcha') return reply({ retcode: 1034 })
  })
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 1)
  assert.equal(service.state.runtime.community.lastResult.ok, true)
  assert.ok(service.state.runtime.community.balanceError)
  service.state.runtime.community.signedDays = {}
  mode = 'query-captcha'
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 1)
  assert.equal(service.state.runtime.community.lastResult.ok, false)
  mode = 'sign-captcha'
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 2)
  assert.deepEqual(service.state.runtime.community.lastResult.results.map((r) => r.outcome), ['captcha'])
})

test('community expiration never invalidates the shared game login', async (t) => {
  const { service } = setup(t, ({ pathname }) => pathname === '/apihub/app/api/signIn' ? reply({ retcode: -100 }) : undefined)
  const auth = structuredClone(service.state.auth)
  service.run('manual'); await finish(service)
  assert.equal(service.state.runtime.community.lastResult.results[0].outcome, 'expired')
  assert.deepEqual(service.state.auth, auth)
  assert.equal(service.accountSummary().state, 'active')
  assert.equal(service.state.runtime.lastError, null)
})

test('missing community credentials records only that item and never stops the game phase', async (t) => {
  const { service, calls, checkin } = setup(t)
  service.config.games.genshin = true
  delete service.state.auth.cookies.stoken
  assert.equal(service.accountSummary().state, 'active')
  assert.equal(service.statusPayload().community.capability.reason, 'no-stoken')
  assert.equal((await checkin({ gameIds: ['genshin'], dabieye: true })).started, true)
  await finish(service)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [rolePath, infoPath, gameSignPath])
  assert.equal(service.state.runtime.lastResult.ok, true)
  assert.equal(service.state.runtime.community.lastResult.results[0].outcome, 'auth-unavailable')
  assert.equal(service.state.runtime.community.lastError.code, 'auth-unavailable')
})

test('logout during a POST discards old results, stops following requests, and clears account markers', async (t) => {
  const entered = deferred(), release = deferred()
  const { service, calls, checkin } = setup(t, async ({ pathname }) => {
    if (pathname === '/apihub/app/api/signIn') { entered.resolve(); await release.promise; return reply({ retcode: 0 }) }
  })
  assert.equal((await checkin({ gameIds: [], dabieye: true })).started, true)
  await entered.promise
  const done = service.runPromise
  const generation = service.authGeneration
  try {
    await service.routeLogout(request('logout', { accountRevision: service.accountRevision }))
    assert.ok(service.authGeneration > generation)
  } finally { release.resolve() }
  await done
  assert.equal(service.state.auth, null)
  assert.equal(service.state.runtime.community.lastResult, null)
  assert.equal(service.state.runtime.lastRunDate, null)
  assert.equal(service.state.runtime.scheduleLastAttemptDate, null)
  assert.equal(calls.length, 2)
})

test('closing community during balance preflight prevents the not-yet-sent write', async (t) => {
  const entered = deferred(), release = deferred()
  const { service, calls, checkin } = setup(t, async ({ pathname }) => {
    if (pathname === balancePath) { entered.resolve(); await release.promise }
  })
  assert.equal((await checkin({ gameIds: [], dabieye: true })).started, true)
  await entered.promise
  try {
    assert.equal((await service.routeConfig(configWrite({ community: { enabled: false } }, service.statusPayload().configRevision))).ok, true)
  } finally { release.resolve() }
  await finish(service)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [balancePath])
  assert.equal(service.state.runtime.community.lastResult.results[0].outcome, 'skipped')
})

test('late role lookup cannot write a cache or send a game sign after logout', async (t) => {
  const entered = deferred(), release = deferred()
  const { service, calls } = setup(t, async ({ pathname }) => {
    if (pathname.endsWith('/binding/api/getUserGameRolesByCookie')) { entered.resolve(); await release.promise; return reply({ retcode: 0, data: { list: [{ game_uid: '100000001', region: 'cn_gf01' }] } }) }
  })
  service.config.games.genshin = true
  service.run('manual'); await entered.promise
  const done = service.runPromise
  await service.routeLogout(request('logout', { accountRevision: service.accountRevision })); release.resolve(); await done
  assert.equal(calls.length, 1)
  assert.equal(service.state.runtime.roles, null)
  assert.equal(service.state.runtime.lastResult, null)
})

test('logout while refreshing prevents the second token request and resurrection of credentials', async (t) => {
  const entered = deferred(), release = deferred()
  const { service, calls } = setup(t, async ({ pathname }) => {
    if (pathname === exchangePath) { entered.resolve(); await release.promise; return exchangeReply(2) }
  })
  const refreshing = service.routeRefresh(request('refresh')); await entered.promise
  await service.routeLogout(request('logout', { accountRevision: service.accountRevision })); release.resolve(); await refreshing
  assert.equal(service.state.auth, null)
  assert.equal(calls.length, 1)
  assert.equal(service.state.runtime.lastError, null)
})

test('normal token refresh keeps the same generation and cannot clear community-specific state', async (t) => {
  const { service } = setup(t, ({ pathname, init }) => {
    if (pathname === exchangePath) return exchangeReply(JSON.parse(init.body).dst_token_type)
  })
  const generation = service.authGeneration
  service.state.runtime.community.lastError = { code: 'expired', message: 'Synthetic community expiry' }
  assert.equal((await service.routeRefresh(request('refresh'))).ok, true)
  assert.equal(service.authGeneration, generation)
  assert.equal(service.state.runtime.community.lastError.code, 'expired')
})

test('manual refresh replaces both obsolete tickets together, but not on partial failure or legacy roots', async t => {
  let rejectSecond = true
  const { service, calls } = setup(t, ({ pathname, init }) => {
    if (pathname !== exchangePath) return undefined
    const type = JSON.parse(init.body).dst_token_type
    return type === 4 && rejectSecond ? reply({ retcode: 1002 }) : exchangeReply(type)
  })
  const old = structuredClone(service.state.auth)
  assert.equal((await service.routeRefresh(request('refresh'))).ok, false)
  assert.deepEqual(service.state.auth, old)
  rejectSecond = false
  assert.equal((await service.routeRefresh(request('refresh'))).ok, true)
  assert.equal(service.state.auth.cookies.ltoken, undefined)
  assert.equal(service.state.auth.cookies.ltoken_v2, 'opaque-ticket-2')
  assert.equal(service.state.auth.cookies.cookie_token_v2, 'opaque-ticket-4')
  for (const cookies of [{ ...old.cookies, stoken: 'legacy' }, { ...old.cookies, mid: '' }]) {
    service.store.setAuth({ ...old, mid: cookies.mid, cookies }); const n = calls.length
    assert.equal((await service.routeRefresh(request('refresh'))).ok, false)
    assert.deepEqual(service.state.auth.cookies, cookies); assert.equal(calls.length, n)
  }
})

test('game automatic refresh cannot resurrect old credentials or dispatch its second exchange after logout', async (t) => {
  const entered = deferred(), release = deferred()
  const { service, calls } = setup(t, async ({ pathname }) => {
    if (pathname === '/event/luna/hk4e/sign') return reply({ retcode: -100 })
    if (pathname === exchangePath) { entered.resolve(); await release.promise; return exchangeReply(2) }
  })
  service.config.games.genshin = true
  service.run('manual'); await entered.promise
  const done = service.runPromise
  await service.routeLogout(request('logout', { accountRevision: service.accountRevision })); release.resolve(); await done
  assert.equal(service.state.auth, null)
  assert.equal(service.state.runtime.lastResult, null)
  assert.equal(service.state.runtime.lastError, null)
  assert.equal(calls.some(({ pathname, init }) => pathname === exchangePath && JSON.parse(init.body).dst_token_type === 4), false)
  assert.equal(calls.filter(({ pathname }) => pathname === '/event/luna/hk4e/sign').length, 1)
})

function smsReply(call, id = '123') {
  if (call.pathname.endsWith('/createLoginCaptcha')) return reply({ retcode: 0, data: { action_type: 'login', countdown: 60 } })
  if (call.pathname.endsWith('/loginByMobileCaptcha')) return reply({ retcode: 0, data: { token: { token_type: 1, token: 'v2_secret-stoken' }, user_info: { aid: id, mid: 'secret-mid' } } })
  if (call.pathname === exchangePath) return exchangeReply(JSON.parse(call.init.body).dst_token_type, id)
  if (call.pathname === '/user/api/getUserFullInfo') return reply({ retcode: 0, data: { user: { user_info: { nickname: 'Synthetic login' } } } })
}
async function smsStart(service) {
  const start = await service.routeLoginStart(request('login/start', { phone: '13800138000' }))
  const flowId = start.flow.flowId
  assert.equal((await service.routeLoginSend(request('login/send', { flowId }))).ok, true)
  return flowId
}
for (const id of ['123', '456']) test(`new SMS login for ${id} invalidates old in-flight writes even on same-account login`, async (t) => {
  const entered = deferred(), release = deferred()
  const { service, posts, checkin } = setup(t, async (call) => {
    if (call.pathname === '/apihub/app/api/signIn') { entered.resolve(); await release.promise; return reply({ retcode: 0 }) }
    return smsReply(call, id)
  })
  assert.equal((await checkin({ gameIds: [], dabieye: true })).started, true)
  await entered.promise
  const done = service.runPromise, generation = service.authGeneration
  try {
    const confirmation = await service.routeLoginSubmit(request('login/submit', { flowId: await smsStart(service), code: '123456' }))
    assert.equal(confirmation.state, 'confirmed')
    assert.ok(service.authGeneration > generation)
  } finally { release.resolve() }
  await done
  assert.equal(service.state.auth.aid, id)
  assert.equal(service.state.runtime.community.lastResult, null)
  assert.deepEqual(service.state.runtime.community.signedDays, {})
  assert.equal(posts().length, 1)
})

for (const transition of ['logout', 'replace']) test(`combined manual run stops between phases after ${transition}`, async (t) => {
  const between = deferred(), release = deferred()
  const { service, posts, calls, checkin } = setup(t, (call) => smsReply(call, '456'))
  service.config.games.genshin = true
  // Pause after the real game phase has committed, before returning to the executor.
  const execute = service.executeRun.bind(service)
  service.executeRun = async (...args) => {
    const result = await execute(...args)
    between.resolve()
    await release.promise
    return result
  }
  assert.equal((await checkin({ gameIds: ['genshin'], dabieye: true })).started, true)
  await between.promise
  const done = service.runPromise
  try {
    assert.equal(service.state.runtime.lastResult.ok, true)
    if (transition === 'logout') await service.routeLogout(request('logout', { accountRevision: service.accountRevision }))
    else {
      const flowId = await smsStart(service)
      const replacement = await service.routeLoginSubmit(request('login/submit', { flowId, code: '123456' }))
      assert.equal(replacement.state, 'confirmed')
      assert.equal(service.state.auth.aid, '456')
    }
    const callsAtRelease = calls.length
    release.resolve()
    await done
    assert.equal(calls.length, callsAtRelease)
    assert.equal(posts().length, 0)
    assert.equal(service.state.runtime.lastResult, null)
    assert.equal(service.state.runtime.community.lastResult, null)
    assert.deepEqual(service.state.runtime.community.signedDays, {})
    assert.equal(service.runPromise, null)
  } finally { release.resolve() }
})

test('game credential expiry preserves independent Dabieye execution', async (t) => {
  const { service, checkin, calls } = setup(t, ({ pathname }) => pathname === rolePath ? reply({ retcode: -100 }) : undefined)
  service.config.games.genshin = true
  assert.equal((await checkin({ gameIds: ['genshin'], dabieye: true })).started, true)
  await finish(service)
  assert.equal(service.state.runtime.lastResult.results[0].outcome, 'expired')
  assert.equal(service.state.runtime.lastError.code, 'LOGIN_EXPIRED')
  assert.equal(service.state.runtime.community.lastResult.ok, true)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [rolePath, balancePath, communitySignPath, balancePath])
})

test('old SMS confirmation cannot win while a new start request body is still being read', async (t) => {
  const queried = deferred(), queryRelease = deferred(), bodyEntered = deferred(), bodyRelease = deferred()
  const { service } = setup(t, async (call) => {
    if (call.pathname.endsWith('/loginByMobileCaptcha')) { queried.resolve(); await queryRelease.promise }
    return smsReply(call)
  })
  service.store.setAuth(null)
  const flowId = await smsStart(service)
  const confirming = service.routeLoginSubmit(request('login/submit', { flowId, code: '123456' }))
  await queried.promise
  const replacing = service.routeLoginStart(new Request('http://owner.invalid/api/mys/login/start', {
    method: 'POST', headers: { 'content-type': 'application/json' }, duplex: 'half',
    body: new ReadableStream({ async start(controller) { bodyEntered.resolve(); await bodyRelease.promise; controller.enqueue(new TextEncoder().encode(JSON.stringify({ phone: '13900139000' }))); controller.close() } }),
  }))
  await bodyEntered.promise
  // Once the authorized new start has entered, its old confirmation must lose.
  try {
    queryRelease.resolve()
    const old = await confirming
    assert.equal(old.ok, false)
    assert.equal(service.state.auth, null)
  } finally { queryRelease.resolve(); bodyRelease.resolve(); await replacing }
})

test('community run queries one account snapshot before and after writes, without attributing points', async (t) => {
  const { service, calls } = setup(t)
  service.run('manual'); await finish(service)
  assert.deepEqual(calls.map(({ pathname }) => pathname), [balancePath, communitySignPath, balancePath])
})

test('schedule can run community with all games off, consumes one actual attempt even on failure', async (t) => {
  const { service, posts } = setup(t, ({ pathname }) => pathname === communitySignPath ? reply({ retcode: -5003 }) : undefined)
  fixedClock(t, '2026-11-18T20:00:00Z')
  service.config.enabled = true
  service.config.timezone = 'UTC'
  assert.equal(service.run('schedule').started, true); await finish(service)
  assert.equal(posts().length, 1)
  assert.equal(service.state.runtime.community.lastResult.reason, 'schedule')
  assert.equal(service.state.runtime.community.lastResult.ok, false)
  assert.equal(service.state.runtime.scheduleLastAttemptDate, '2026-11-18')
  assert.equal(service.state.runtime.community.lastResult.day, '2026-11-19')
  assert.equal(service.state.runtime.lastResult, null)
  assert.equal(service.run('schedule').started, false)
  assert.equal(posts().length, 1)
})

for (const first of ['manual', 'schedule']) test(`shared lock rejects concurrent run starting after ${first}`, async (t) => {
  const entered = deferred(), release = deferred()
  const { service, checkin } = setup(t, async ({ pathname }) => {
    if (pathname === communitySignPath) { entered.resolve(); await release.promise; return reply({ retcode: 0 }) }
  })
  service.config.enabled = true
  const targets = { gameIds: [], dabieye: true }
  const start = first === 'manual' ? await checkin(targets) : service.run('schedule')
  assert.equal(start.started, true)
  await entered.promise
  const done = service.runPromise
  try {
    const second = first === 'manual' ? service.run('schedule') : await checkin(targets)
    assert.equal(second.error?.code, 'busy')
    if (first === 'manual') assert.equal(service.state.runtime.scheduleLastAttemptDate, null)
    // There will be a future plan even if the first run completed the original targets.
    service.config.games.genshin = true
  } finally { release.resolve(); await done }
  assert.ok(service.scheduler.getPlan())
  if (first === 'manual') {
    assert.equal(service.run('schedule').started, true); await finish(service)
    assert.ok(service.state.runtime.scheduleLastAttemptDate)
  }
})

test('anonymous automatic skip consumes an attempt while no targets schedules nothing', async (t) => {
  const { service, calls } = setup(t)
  service.config.enabled = true
  service.store.setAuth(null)
  assert.equal(service.run('schedule').started, false)
  assert.ok(service.state.runtime.scheduleLastAttemptDate)
  assert.equal(calls.length, 0)
  service.config.community.enabled = false
  service.scheduler.refresh()
  assert.equal(service.scheduler.getPlan(), null)
})

for (const captcha of [false, true]) test(`combined run preserves independent scopes and applies global CAPTCHA stop=${captcha}`, async (t) => {
  const { service, posts, calls, checkin } = setup(t, ({ pathname }) => pathname === '/event/luna/hk4e/sign' ? reply({ retcode: captcha ? 1034 : 999 }) : undefined)
  service.config.enabled = true
  service.config.games.genshin = true
  if (captcha) service.config.games.starrail = true
  assert.equal((await checkin({ gameIds: captcha ? ['genshin', 'starrail'] : ['genshin'], dabieye: true })).started, true)
  await finish(service)
  assert.equal(service.state.runtime.lastResult.ok, false)
  if (captcha) assert.equal(service.state.runtime.lastResult.results.find((item) => item.game === 'starrail').outcome, 'skipped')
  assert.equal(service.state.runtime.community.lastResult.ok, !captcha)
  assert.equal(posts().length, captcha ? 0 : 1)
  assert.equal(service.state.runtime.scheduleLastAttemptDate, null)
  assert.deepEqual(calls.map(({ pathname }) => pathname), captcha
    ? [rolePath, infoPath, gameSignPath]
    : [rolePath, infoPath, gameSignPath, balancePath, communitySignPath, balancePath])
  if (captcha) {
    assert.deepEqual(service.state.runtime.community.lastResult.results.map((item) => item.outcome), ['skipped'])
    assert.equal(calls.some(({ pathname }) => pathname === '/apihub/app/api/signIn'), false)
  }
})

for (const target of [2, 4]) for (const retcode of [1034, -999]) {
  test(`game refresh CAPTCHA ${retcode} at ${target} stops remaining exchanges and all later writes`, async (t) => {
    const { service, posts, calls, checkin } = setup(t, ({ pathname, init }) => {
      if (pathname === '/event/luna/hk4e/sign') return reply({ retcode: -100 })
      if (pathname === exchangePath) {
        const type = JSON.parse(init.body).dst_token_type
        return type === target ? reply({ retcode, message: 'secret-stoken https://secret.invalid' }) : exchangeReply(type)
      }
    })
    service.config.enabled = true
    service.config.games.genshin = true
    service.config.games.starrail = true
    const originalAuth = structuredClone(service.state.auth)
    assert.equal((await checkin({ gameIds: ['genshin', 'starrail'], dabieye: true })).started, true)
    await finish(service)
    assert.equal(service.state.runtime.lastResult.results[0].outcome, 'captcha')
    assert.equal(service.state.runtime.lastError.code, 'CAPTCHA')
    assert.equal(service.state.runtime.lastResult.results[1].outcome, 'skipped')
    assert.equal(posts().length, 0)
    assert.equal(calls.filter(({ pathname }) => pathname.endsWith('/sign')).length, 1)
    assert.equal(calls.filter(({ pathname }) => pathname === exchangePath).length, target === 2 ? 1 : 2)
    assert.equal(calls.some(({ pathname }) => pathname === balancePath), false)
    assert.deepEqual(service.state.runtime.community.lastResult.results.map((item) => item.outcome), ['skipped'])
    assert.deepEqual(service.state.auth, originalAuth)
    assert.doesNotMatch(JSON.stringify(service.statusPayload()), /secret-stoken|secret\.invalid/)
  })
}

test('manual refresh CAPTCHA preserves auth and reports verification rather than expired SToken', async (t) => {
  const { service, calls } = setup(t, ({ pathname }) => pathname === exchangePath ? reply({ retcode: 1034 }) : undefined)
  const originalAuth = structuredClone(service.state.auth)
  const result = await service.routeRefresh(request('refresh'))
  assert.equal(result.error?.code, 'captcha')
  assert.equal(service.state.runtime.lastError.code, 'CAPTCHA')
  assert.deepEqual(service.state.auth, originalAuth)
  assert.equal(calls.length, 1)
})

for (const target of ['/binding/api/getUserGameRolesByCookie', '/event/luna/hk4e/info']) test(`a game read CAPTCHA at ${target} stops remaining game and community writes`, async (t) => {
  const { service, posts, calls } = setup(t, ({ pathname }) => pathname === target ? reply({ retcode: 1034 }) : undefined)
  service.config.enabled = true
  service.config.games.genshin = true
  service.config.games.starrail = true
  service.config.retry.attempts = 1
  service.run('schedule'); await finish(service)
  assert.equal(calls.some(({ pathname }) => pathname.endsWith('/sign')), false)
  assert.equal(posts().length, 0)
  assert.equal(service.state.runtime.lastResult.results[0].outcome, 'captcha')
  assert.equal(service.state.runtime.community.lastResult.results[0].outcome, 'skipped')
})

test('unexpected community orchestration failure cannot replace the successful game banner or leak the cause', async (t) => {
  const { service } = setup(t)
  service.config.enabled = true
  service.config.games.genshin = true
  service.executeCommunity = async () => { throw new Error('https://secret.invalid/?stoken=secret-stoken') }
  service.run('schedule'); await finish(service)
  assert.equal(service.state.runtime.lastResult.ok, true)
  assert.equal(service.state.runtime.lastError, null)
  assert.equal(service.state.runtime.community.lastError.code, 'unknown')
  assert.doesNotMatch(JSON.stringify(service.statusPayload()), /secret-stoken|secret\.invalid/)
})

test('completed community history is not overwritten by an automatic game failure', async (t) => {
  const { service, posts } = setup(t, ({ pathname }) => pathname === '/event/luna/hk4e/sign' ? reply({ retcode: 999 }) : undefined)
  service.config.enabled = true
  service.run('manual'); await finish(service)
  service.config.games.genshin = true
  const historical = structuredClone(service.state.runtime.community)
  assert.equal(service.run('schedule').started, true); await finish(service)
  assert.deepEqual(service.state.runtime.community, historical)
  assert.equal(service.state.runtime.lastResult.ok, false)
  assert.equal(posts().length, 1)
})

test('a completed game scope is preserved when automatic opportunity is only needed for community', async (t) => {
  const { service, calls } = setup(t)
  service.config.enabled = true
  service.config.games.genshin = true
  service.config.community.enabled = false
  service.run('manual'); await finish(service)
  service.config.community.enabled = true
  const historical = structuredClone(service.state.runtime.lastResult)
  assert.equal(service.run('schedule').started, true); await finish(service)
  assert.deepEqual(service.state.runtime.lastResult, historical)
  assert.equal(service.state.runtime.community.lastResult.ok, true)
  assert.equal(calls.filter(({ pathname }) => pathname === '/event/luna/hk4e/sign').length, 1)
})

test('community recalculates the Shanghai request day instead of persisting one run-wide day across midnight', async (t) => {
  const originalNow = Date.now
  let clock = new Date('2026-11-18T15:59:59Z').getTime()
  Date.now = () => clock
  t.after(() => { Date.now = originalNow })
  const { service } = setup(t, ({ pathname }) => {
    if (pathname === balancePath) clock = new Date('2026-11-18T16:00:01Z').getTime()
  })
  service.run('manual'); await finish(service)
  assert.equal(service.state.runtime.community.lastResult.day, '2026-11-18')
  assert.deepEqual(Object.keys(service.state.runtime.community.signedDays), ['5'])
  assert.equal(service.state.runtime.community.signedDays['5'].day, '2026-11-19')
  assert.equal(service.state.runtime.community.balance.day, '2026-11-19')
})

test('a late profile response cannot repopulate an anonymous account', async (t) => {
  const entered = deferred(), release = deferred()
  const { service } = setup(t, async ({ pathname }) => {
    if (pathname === '/user/api/getUserFullInfo') { entered.resolve(); await release.promise; return reply({ retcode: 0, data: { user: { user_info: { nickname: 'Old account' } } } }) }
  })
  service.state.auth.accountName = null
  const profiling = service.enrichProfile(); await entered.promise
  await service.routeLogout(request('logout', { accountRevision: service.accountRevision })); release.resolve(); await profiling
  assert.equal(service.state.auth, null)
})

function fixedClock(t, value) {
  const actual = Date.now
  let clock = Date.parse(value)
  Date.now = () => clock
  t.after(() => { Date.now = actual })
  return (value) => { clock = Date.parse(value) }
}

const configWrite = (config, configRevision) => request('config/checkin', { config, configRevision })

test('a lost write survives reload and a failed manual retry; scheduled games still run, and next Shanghai day can write', async (t) => {
  const clock = fixedClock(t, '2026-11-18T20:00:00Z')
  let outcome = 'lost'
  const { service, calls, posts, mount } = setup(t, ({ pathname }) => {
    if (pathname !== communitySignPath) return
    if (outcome === 'lost') throw new Error('synthetic response loss')
    if (outcome === 'definite') return reply({ retcode: -5003 })
  })
  service.config.timezone = 'UTC'
  service.config.enabled = true
  service.run('manual'); await finish(service)
  assert.equal(service.statusPayload().community.lastResult.results[0].outcome, 'unknown')
  assert.equal(posts().length, 1)
  outcome = 'definite'
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 2)
  service.config.games.genshin = true
  service.dispose()
  const restored = mount()
  t.after(() => restored.dispose())
  assert.equal(restored.run('schedule').started, true); await finish(restored)
  assert.equal(calls.filter(({ pathname }) => pathname === gameSignPath).length, 1)
  assert.equal(posts().length, 2, 'no automatic repeat after ambiguous dispatch and definite manual rejection')
  assert.equal(restored.statusPayload().community.lastError.code, 'unknown')
  assert.equal(restored.state.runtime.scheduleLastAttemptDate, '2026-11-18')
  assert.deepEqual(restored.state.runtime.community.signedDays, {})
  outcome = 'accepted'
  clock('2026-11-19T20:00:00Z')
  assert.equal(restored.run('schedule').started, true); await finish(restored)
  assert.equal(posts().length, 3)
  assert.equal(restored.statusPayload().community.lastResult.ok, true)
  assert.equal(restored.statusPayload().community.uncertainAttempt, null)
})

test('community reservation is on disk when POST begins, and cannot block another account', async (t) => {
  const entered = deferred(), release = deferred()
  fixedClock(t, '2026-11-18T20:00:00Z')
  const { service, home, posts } = setup(t, async ({ pathname }) => {
    if (pathname === communitySignPath) { entered.resolve(); await release.promise; throw new Error('synthetic response loss') }
  })
  service.run('manual')
  await entered.promise
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(home, 'mys-checkin', 'state.json'), 'utf8'))
    assert.equal(raw.runtime.community.accountId, '123')
    assert.equal(raw.runtime.community.uncertainAttempt?.day, '2026-11-19')
    assert.deepEqual(raw.runtime.community.signedDays, {})
  } finally { release.resolve(); await finish(service) }
  service.store.setAuth(syntheticAuth('456'))
  service.config.enabled = true
  assert.equal(service.run('schedule').started, true); await finish(service)
  assert.equal(posts().length, 2)
})

// A directory at the temp-file path causes a real EISDIR without chmod/root dependence.
function breakAtomicWrite(service) {
  fs.mkdirSync(`${service.store.file}.${process.pid}.tmp`)
}

test('cannot dispatch a community write without a saved reservation', async (t) => {
  const { service, posts } = setup(t)
  breakAtomicWrite(service)
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 0)
  assert.equal(service.statusPayload().community.lastResult.ok, false)
  assert.equal(service.statusPayload().community.lastError.code, 'save-failed')
})

test('failed atomic config save leaves persisted and effective config, schedule and revision off', async (t) => {
  const { service, calls } = setup(t)
  service.config.community.enabled = false
  service.store.flush()
  const previous = service.statusPayload()
  const disk = fs.readFileSync(service.store.file, 'utf8')
  breakAtomicWrite(service)
  const answer = await service.routeConfig(configWrite({ enabled: true, community: { enabled: true } }, previous.configRevision))
  assert.equal(answer.error?.code, 'save-failed')
  const next = service.statusPayload()
  assert.equal(next.configRevision, previous.configRevision)
  assert.deepEqual(next.config, previous.config)
  assert.deepEqual(next.schedule, previous.schedule)
  assert.equal(fs.readFileSync(service.store.file, 'utf8'), disk)
  assert.equal(service.run('schedule').started, false)
  assert.equal((await service.routeCheckin(request('run/checkin', { gameIds: [], dabieye: true, accountRevision: next.accountRevision }))).started, false)
  assert.deepEqual(calls, [])
})

test('config revision is a strict CAS on the new route; competing full draft cannot turn Dabieye back on', async (t) => {
  const { service, routes, calls } = setup(t)
  const before = service.statusPayload()
  const a = { ...before.config, timezone: 'UTC' }
  const b = { ...before.config, community: { ...before.config.community, enabled: false } }
  const saved = await service.routeConfig(configWrite(b, before.configRevision))
  assert.equal(saved.ok, true)
  const stale = await service.routeConfig(configWrite(a, before.configRevision))
  assert.equal(stale.error?.code, 'config-conflict')
  assert.equal(routes.has('/api/mys/config'), false)
  assert.deepEqual(routes.get('/api/mys/config/checkin')?.methods, ['POST'])
  const after = service.statusPayload()
  assert.equal(after.checkinProtocol, 1)
  assert.notEqual(after.configRevision, before.configRevision)
  assert.equal(after.config.community.enabled, false)
  assert.equal(JSON.parse(fs.readFileSync(service.store.file, 'utf8')).config.community.enabled, false)
  for (const body of [b, { config: b }, { config: [], configRevision: after.configRevision }, { config: b, configRevision: after.configRevision, extra: true }]) {
    assert.equal((await service.routeConfig(request('config/checkin', body))).error?.code, 'bad-request')
  }
  assert.deepEqual(calls, [])
})

test('Host rejects an unseen same-target login replacement before dispatch', async (t) => {
  const { service, calls } = setup(t, (call) => smsReply(call, '456'))
  const first = service.statusPayload()
  const sign = await service.routeLoginSubmit(request('login/submit', { flowId: await smsStart(service), code: '123456' }))
  assert.equal(sign.state, 'confirmed')
  const count = calls.length
  const stale = await service.routeCheckin(request('run/checkin', { gameIds: [], dabieye: true, accountRevision: first.accountRevision }))
  assert.equal(stale.error?.code, 'account-changed')
  assert.equal(stale.started, false)
  assert.equal(calls.length, count)
  assert.notEqual(sign.status.accountRevision, first.accountRevision)
  assert.match(sign.status.accountRevision, /^[0-9a-f-]{36}$/)
  assert.equal((await service.routeCheckin(request('run/checkin', { gameIds: [], dabieye: true, accountRevision: sign.status.accountRevision }))).started, true)
  await finish(service)
})

test('accepted manual retry resolves a same-day uncertainty and prevents another write', async (t) => {
  fixedClock(t, '2026-11-18T20:00:00Z')
  let lost = true
  const { service, posts } = setup(t, ({ pathname }) => {
    if (pathname === communitySignPath && lost) throw new Error('synthetic response loss')
  })
  service.run('manual'); await finish(service)
  assert.equal(service.statusPayload().community.uncertainAttempt?.day, '2026-11-19')
  lost = false
  service.run('manual'); await finish(service)
  assert.equal(service.statusPayload().community.uncertainAttempt, null)
  assert.equal(service.statusPayload().community.lastResult.ok, true)
  service.run('manual'); await finish(service)
  assert.equal(posts().length, 2)
  assert.equal(service.statusPayload().community.lastResult.results[0].outcome, 'cached-success')
})


const createVerificationPath = '/misc/api/createVerification'
const verifyVerificationPath = '/misc/api/verifyVerification'
const captchaRoute = '/api/mys/community/captcha'
const widgetProof = { geetest_challenge: 'widget-challenge-final', geetest_validate: 'widget-validate', geetest_seccode: 'widget-validate|jordan' }

function captchaSetup(t, custom = () => undefined) {
  let signCount = 0
  const fixture = setup(t, async (call) => {
    if (call.pathname === communitySignPath) signCount++
    const override = await custom(call, signCount)
    if (override !== undefined) return override
    if (call.pathname === createVerificationPath) return reply({ retcode: 0, data: { gt: 'widget-site', challenge: 'widget-challenge', success: 1 } })
    if (call.pathname === verifyVerificationPath) return reply({ retcode: 0, data: { challenge: 'server-proof' } })
    if (call.pathname === communitySignPath) return reply({ retcode: signCount === 1 ? 1034 : 0 })
  })
  const { routes, service } = fixture
  // Release any remaining lock before the base fixture awaits the run.
  const post = async (body, req = request('community/captcha', body)) => (await routes.get(captchaRoute).fetch(req)).json()
  const pending = async () => {
    assert.ok(routes.has(captchaRoute), 'owner verification route must exist')
    assert.equal((await fixture.checkin({ gameIds: [], dabieye: true })).started, true)
    for (let i = 0; i < 20 && service.runPromise; i++) {
      const challenge = service.statusPayload().community.captcha
      if (challenge) return challenge
      await new Promise((resolve) => setImmediate(resolve))
    }
    service.communityCaptcha?.invalidate()
    assert.fail('expected the run to pause with a GT3 challenge')
  }
  return { ...fixture, post, pending }
}

test('GT3 pauses the shared run and resumes one sign write without persisting widget data', async (t) => {
  const { service, posts, calls, post, pending, home } = captchaSetup(t)
  const challenge = await pending()
  const originalRun = service.runPromise
  const status = service.statusPayload()
  const stateFile = path.join(home, 'mys-checkin', 'state.json')
  assert.equal(status.community.running, true)
  assert.equal(status.community.lastError, null)
  assert.equal(status.community.uncertainAttempt, null)
  assert.equal(challenge.config.captchaId, 'widget-site')
  assert.equal(service.run('manual').error.code, 'busy')
  assert.equal(posts().length, 1)
  assert.doesNotMatch(fs.readFileSync(stateFile, 'utf8'), /widget-site|widget-challenge/)
  const body = { action: 'solve', challengeId: challenge.challengeId, result: widgetProof }
  const foreign = new Request('http://owner.invalid/api/mys/community/captcha', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://foreign.invalid' }, body: JSON.stringify(body) })
  assert.equal((await post(body, foreign)).error.code, 'bad-request')
  assert.equal((await post(body)).ok, true)
  assert.equal((await post(body)).error.code, 'challenge-stale')
  await originalRun
  assert.deepEqual(calls.map((call) => call.pathname), [balancePath, communitySignPath, createVerificationPath, verifyVerificationPath, communitySignPath, balancePath])
  assert.equal(posts()[1].init.headers['x-rpc-challenge'], 'server-proof')
  assert.equal(service.statusPayload().community.captcha, null)
  assert.equal(service.statusPayload().community.lastResult.ok, true)
  assert.ok(service.state.runtime.community.signedDays['5'])
  for (const output of [JSON.stringify(service.statusPayload()), fs.readFileSync(stateFile, 'utf8')]) {
    assert.doesNotMatch(output, /widget-site|widget-challenge|widget-validate|server-proof/)
  }
})

for (const stop of ['cancel', 'logout', 'disable']) test(stop + ' discards the pending challenge without verification or another sign', async (t) => {
  const { service, post, pending, calls } = captchaSetup(t)
  const { challengeId } = await pending()
  const run = service.runPromise
  if (stop === 'cancel') assert.equal((await post({ action: 'cancel', challengeId })).ok, true)
  if (stop === 'logout') await service.routeLogout(request('logout', { accountRevision: service.accountRevision }))
  if (stop === 'disable') assert.equal((await service.routeConfig(request('config/checkin', { configRevision: service.configRevision, config: { community: { enabled: false } } }))).ok, true)
  await run
  assert.equal(service.statusPayload().community.captcha, null)
  if (stop === 'cancel') assert.equal(service.statusPayload().community.lastResult.results[0].verificationStatus, 'cancelled')
  assert.equal((await post({ action: 'solve', challengeId, result: widgetProof })).error.code, 'challenge-stale')
  assert.deepEqual(calls.map((x) => x.pathname), [balancePath, communitySignPath, createVerificationPath])
})

for (const outcome of ['second-challenge', 'unknown', 'proof-http-failure', 'verification-rejected', 'logout-in-flight', 'settings-in-flight', 'cross-midnight']) {
  test('resumed community sign is bounded: ' + outcome, async (t) => {
    const inVerify = deferred(), release = deferred()
    let clock = Date.parse('2026-12-04T15:59:30Z')
    if (outcome === 'cross-midnight') t.mock.method(Date, 'now', () => clock)
    const { service, calls, post, pending, posts } = captchaSetup(t, async ({ pathname }, signCount) => {
      if (pathname === verifyVerificationPath && outcome === 'verification-rejected') return reply({ retcode: -3102 })
      if (pathname === verifyVerificationPath && ['logout-in-flight', 'settings-in-flight', 'cross-midnight'].includes(outcome)) {
        inVerify.resolve(); await release.promise
      }
      if (pathname === communitySignPath && signCount === 2) {
        if (outcome === 'second-challenge') return reply({ retcode: 1034 })
        if (outcome === 'unknown') throw new Error('lost sign response')
        if (outcome === 'proof-http-failure') return Response.json({ retcode: 1034 }, { status: 503 })
      }
    })
    const { challengeId } = await pending()
    const run = service.runPromise
    assert.equal((await post({ action: 'solve', challengeId, result: widgetProof })).ok, true)
    if (outcome === 'logout-in-flight') { await inVerify.promise; await service.routeLogout(request('logout', { accountRevision: service.accountRevision })); release.resolve() }
    if (outcome === 'cross-midnight') { await inVerify.promise; clock += 60000; release.resolve() }
    if (outcome === 'settings-in-flight') {
      await inVerify.promise
      try { await service.routeConfig(request('config/checkin', { configRevision: service.configRevision, config: { device: { ...service.config.device, name: 'new settings' } } })) } finally { release.resolve() }
    }
    await run
    assert.equal(posts().length, ['second-challenge', 'unknown', 'proof-http-failure'].includes(outcome) ? 2 : 1)
    assert.equal(calls.filter((x) => x.pathname === createVerificationPath).length, 1)
    assert.equal(service.statusPayload().community.captcha, null)
    assert.equal(Boolean(service.statusPayload().community.uncertainAttempt), ['unknown', 'proof-http-failure'].includes(outcome))
    assert.equal(Boolean(service.statusPayload().community.lastResult?.ok), false)
    if (outcome === 'verification-rejected') assert.equal(service.statusPayload().community.lastResult.results[0].verificationStatus, 'failed')
  })
}


test('community phase does not use an old settings snapshot after the game phase', async (t) => {
  const gameStarted = deferred(), releaseGame = deferred()
  const { service, checkin, posts } = captchaSetup(t, async ({ pathname }) => {
    if (pathname === infoPath) { gameStarted.resolve(); await releaseGame.promise }
  })
  service.config.games.genshin = true
  await checkin({ gameIds: ['genshin'], dabieye: true })
  await gameStarted.promise
  const run = service.runPromise
  try {
    assert.equal((await service.routeConfig(request('config/checkin', { configRevision: service.configRevision, config: { device: { ...service.config.device, name: 'new settings' } } }))).ok, true)
  } finally { releaseGame.resolve() }
  for (let i = 0; i < 20 && service.runPromise; i++) {
    if (service.statusPayload().community.captcha) service.communityCaptcha.invalidate()
    await new Promise((resolve) => setImmediate(resolve))
  }
  await run
  assert.equal(posts().length, 0, 'must not submit community sign-in using obsolete config')
  assert.equal(service.statusPayload().community.lastResult.results[0].outcome, 'skipped')
})

test('after proof receipt status reports verification in progress until the new outcome', async (t) => {
  const verifyStarted = deferred(), releaseVerify = deferred()
  const { service, post, pending } = captchaSetup(t, async ({ pathname }) => {
    if (pathname === verifyVerificationPath) { verifyStarted.resolve(); await releaseVerify.promise }
  })
  const { challengeId } = await pending()
  const run = service.runPromise
  assert.equal((await post({ action: 'solve', challengeId, result: widgetProof })).ok, true)
  await verifyStarted.promise
  try {
    assert.equal(service.statusPayload().community.captcha, null)
    assert.equal(service.statusPayload().community.verificationChecking, true)
  } finally { releaseVerify.resolve() }
  await run
  assert.equal(service.statusPayload().community.verificationChecking, false)
  assert.equal(service.statusPayload().community.lastResult.ok, true)
})


test('HTTP failure with a challenge indicator leaves the sign attempt uncertain', async (t) => {
  const { service, posts, calls, checkin } = captchaSetup(t, ({ pathname }) => pathname === communitySignPath
    ? Response.json({ retcode: 1034 }, { status: 502, headers: { 'x-rpc-aigis': 'not-a-safe-proof' } }) : undefined)
  await checkin({ gameIds: [], dabieye: true })
  await finish(service)
  assert.equal(posts().length, 1)
  assert.equal(calls.some((call) => call.pathname === createVerificationPath), false)
  assert.ok(service.statusPayload().community.uncertainAttempt)
  assert.equal(service.statusPayload().community.lastResult.results[0].outcome, 'unknown')
})

test('the challenge deadline is clipped to midnight in Shanghai', async (t) => {
  const midnight = Date.parse('2026-12-04T16:00:00Z')
  let clock = midnight - 30000
  t.mock.method(Date, 'now', () => clock)
  const { service, post, pending, calls } = captchaSetup(t)
  const { challengeId, expiresAt } = await pending()
  const run = service.runPromise
  clock = midnight
  try {
    assert.equal(expiresAt, midnight)
    assert.equal((await post({ action: 'solve', challengeId, result: widgetProof })).ok, false)
  } finally { service.communityCaptcha.invalidate() }
  await run
  assert.equal(calls.some((call) => call.pathname === verifyVerificationPath), false)
  assert.equal(service.statusPayload().community.lastResult.results[0].verificationStatus, 'expired')
})

test('disk flush crossing the deadline cannot dispatch a resumed sign write', async (t) => {
  const midnight = Date.parse('2026-12-04T16:00:00Z')
  let clock = midnight - 30000, verifying = false
  t.mock.method(Date, 'now', () => clock)
  const { service, post, pending, posts } = captchaSetup(t, ({ pathname }) => { if (pathname === verifyVerificationPath) verifying = true })
  const { challengeId } = await pending()
  const run = service.runPromise
  const commit = service.commitCommunity.bind(service)
  service.commitCommunity = (context, patch) => {
    const saved = commit(context, patch)
    if (verifying && patch.uncertainAttempt) clock = midnight
    return saved
  }
  await post({ action: 'solve', challengeId, result: widgetProof })
  await run
  assert.equal(posts().length, 1)
  assert.equal(service.state.runtime.community.uncertainAttempt, null)
  assert.equal(service.statusPayload().community.lastResult.results[0].verificationStatus, 'expired')
})


test('the global reminder only receives non-sensitive verification timing', async (t) => {
  const { service, routes, pending } = captchaSetup(t)
  const { expiresAt } = await pending()
  const run = service.runPromise
  try {
    const response = await routes.get('/api/mys/status').fetch(new Request('http://owner.invalid/api/mys/status?purpose=attention'))
    const body = await response.json()
    assert.deepEqual(body, { ok: true, lastError: null, communityVerificationExpiresAt: expiresAt })
  } finally { service.communityCaptcha.invalidate() }
  await run
})
