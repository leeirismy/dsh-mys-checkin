import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import * as api from '../lib/community.js'
import { defaultConfig } from '../lib/config.js'

const config = defaultConfig()
const args = { config, deviceId: 'device-test', auth: { aid: '42', mid: 'test-mid', cookies: { stoken_v2: 'v2_test-stoken' } } }
const gt3 = { geetest_challenge: 'test-challenge', geetest_validate: 'manual-result', geetest_seccode: 'manual-result|jordan' }
const json = (value, init) => Response.json(value, init)
function upstream(t, handler) {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (url, options) => {
    calls.push([url, options]); return handler(url, options)
  }
  t.after(() => { globalThis.fetch = original })
  return calls
}
const md5 = (input) => createHash('md5').update(input).digest('hex')

test('creates a GT3 widget with the same account and device, using GET signing', async (t) => {
  const calls = upstream(t, () => json({ retcode: 0, data: { gt: 'site-key', challenge: 'issued-challenge', success: 1, url: 'https://untrusted.invalid' } }))
  assert.equal(typeof api.createCommunityCaptcha, 'function')
  const result = await api.createCommunityCaptcha(args)
  assert.deepEqual(result, { ok: true, config: { captchaId: 'site-key', challenge: 'issued-challenge', newCaptcha: true, offline: false, language: 'zho' } })
  assert.equal(calls.length, 1)
  const [[url, options]] = calls
  assert.equal(url, 'https://bbs-api.miyoushe.com/misc/api/createVerification?is_high=true')
  assert.equal(options.method, 'GET')
  assert.equal(options.headers.Cookie, 'stuid=42; stoken=v2_test-stoken; mid=test-mid')
  assert.equal(options.headers['x-rpc-device_id'], 'device-test')
  const [ts, random, sign] = options.headers.DS.split(',')
  assert.equal(sign, md5(`salt=47f15f1b66bee46b816115d8e6ebb6&t=${ts}&r=${random}`))
})

test('submits only widget proof fields and signs once with the server-issued continuation', async (t) => {
  const calls = upstream(t, (url) => url.endsWith('/verifyVerification') ? json({ retcode: 0, data: { challenge: 'server-challenge' } }) : json({ retcode: 0 }))
  assert.equal(typeof api.verifyCommunityCaptcha, 'function')
  const result = await api.verifyCommunityCaptcha({ ...args, result: { ...gt3, extraneous: 'ignored' } })
  assert.deepEqual(result, { ok: true, challenge: 'server-challenge' })
  assert.equal((await api.signCommunity({ ...args, proof: result.challenge })).outcome, 'success')
  const [[first, verify], [second, sign]] = calls
  assert.equal(calls.length, 2)
  assert.equal(first, 'https://bbs-api.miyoushe.com/misc/api/verifyVerification')
  assert.equal(verify.method, 'POST')
  assert.deepEqual(JSON.parse(verify.body), gt3)
  assert.equal(second, 'https://bbs-api.miyoushe.com/apihub/app/api/signIn')
  assert.deepEqual(JSON.parse(sign.body), { gids: '5' })
  assert.equal(sign.headers['x-rpc-challenge'], 'server-challenge')
  assert.equal(sign.headers.Cookie, verify.headers.Cookie)
  assert.equal(sign.headers['x-rpc-device_id'], verify.headers['x-rpc-device_id'])
  const [ts, random, digest] = verify.headers.DS.split(',')
  assert.equal(digest, md5(`salt=t0qEgfub6cvueAPgR5m9aQWWVciEer7v&t=${ts}&r=${random}&b=${verify.body}&q=`))
})

test('offers GT3 only for explicit 1034, treating an Aigis challenge as a stop', async (t) => {
  const calls = upstream(t, () => calls.length === 1 ? json({ retcode: 1034 }) : json({ retcode: 0 }, { headers: { 'x-rpc-aigis': 'unexposed-session' } }))
  assert.equal((await api.signCommunity(args)).verification, 'gt3')
  const blocked = await api.signCommunity(args)
  assert.equal(blocked.outcome, 'captcha')
  assert.equal(blocked.verification, undefined)
  assert.doesNotMatch(JSON.stringify(blocked), /unexposed-session/)
})

test('rejects malformed proofs, absent widget config and rejected verification without leaking response data', async (t) => {
  const calls = upstream(t, () => calls.length === 1 ? json({ retcode: 0, data: { gt: 'https://bad.invalid', challenge: 'secret-challenge' } }) : json({ retcode: -3102, message: 'secret-detail' }))
  assert.equal(typeof api.verifyCommunityCaptcha, 'function')
  assert.equal((await api.verifyCommunityCaptcha({ ...args, result: {} })).ok, false)
  assert.equal((await api.signCommunity({ ...args, proof: 'bad\nheader' })).outcome, 'error')
  assert.equal(calls.length, 0)
  assert.equal((await api.createCommunityCaptcha(args)).ok, false)
  const denied = await api.verifyCommunityCaptcha({ ...args, result: gt3 })
  assert.equal(denied.ok, false)
  assert.doesNotMatch(JSON.stringify(denied), /secret-detail/)
  assert.equal(calls.length, 2)
})
