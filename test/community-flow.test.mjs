import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'

const source = new URL('../lib/community-flow.js', import.meta.url)
const config = { captchaId: 'site', challenge: 'question' }
const gt3 = { geetest_challenge: 'question-with-suffix', geetest_validate: 'manual-result', geetest_seccode: 'manual-result|jordan' }
async function setup() {
  assert.ok(existsSync(source), 'community challenge holder must exist')
  const { CommunityCaptchaFlow } = await import(source)
  let now = 100, expire
  return {
    flow: new CommunityCaptchaFlow({ now: () => now, arm(fn, ms) { assert.equal(ms, 120000); expire = fn; return () => { expire = undefined } } }),
    tick: (next) => { now = next },
    expire: () => expire(),
  }
}

test('one waiting run accepts at most one cleaned submission for its current challenge', async () => {
  const { flow } = await setup()
  const pending = flow.wait(config)
  const challenge = flow.view()
  assert.deepEqual(challenge, { challengeId: challenge.challengeId, config, version: 'gt3', expiresAt: 120100 })
  assert.equal(flow.solve('wrong-id', gt3).code, 'challenge-stale')
  assert.equal(flow.solve(challenge.challengeId, { ...gt3, discard: 'secret' }).ok, true)
  assert.equal(flow.solve(challenge.challengeId, gt3).code, 'challenge-stale')
  assert.equal(flow.view(), null)
  assert.deepEqual(await pending, { result: gt3, expiresAt: 120100 })
})

test('past deadline refuses a submission even before timer fires', async () => {
  const { flow, tick } = await setup()
  const pending = flow.wait(config)
  const { challengeId } = flow.view()
  tick(120100)
  assert.equal(flow.solve(challengeId, gt3).code, 'challenge-expired')
  assert.deepEqual(await pending, { status: 'expired' })
  assert.equal(flow.view(), null)
})

test('timer, cancellation and invalidation release the waiting run', async () => {
  const { flow, expire } = await setup()
  let pending = flow.wait(config)
  expire()
  assert.deepEqual(await pending, { status: 'expired' })
  pending = flow.wait(config)
  const { challengeId } = flow.view()
  assert.equal(flow.cancel('wrong-id'), false)
  assert.equal(flow.cancel(challengeId), true)
  assert.deepEqual(await pending, { status: 'cancelled' })
  pending = flow.wait(config)
  const otherId = flow.view().challengeId
  flow.invalidate()
  assert.deepEqual(await pending, { status: 'invalidated' })
  assert.equal(flow.solve(otherId, gt3).code, 'challenge-stale')
})

test('malformed widget result never reaches the waiting run', async () => {
  const { flow } = await setup()
  const pending = flow.wait(config)
  const { challengeId } = flow.view()
  assert.equal(flow.solve(challengeId, {}).code, 'invalid-proof')
  assert.deepEqual(await pending, { status: 'failed' })
  assert.equal(flow.view(), null)
})
