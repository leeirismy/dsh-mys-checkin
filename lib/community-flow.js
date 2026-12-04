import { randomUUID } from 'node:crypto'
import { validateCaptchaResult } from './sms-login.js'

const TTL_MS = 120000
const defaultArm = (fn, ms) => {
  const timer = setTimeout(fn, ms)
  timer.unref?.()
  return () => clearTimeout(timer)
}

// Holds only the widget config and the waiting run's resolver, never credentials.
export class CommunityCaptchaFlow {
  #pending = null

  constructor({ now = Date.now, arm = defaultArm } = {}) {
    this.now = now
    this.arm = arm
  }

  wait(config) {
    this.invalidate()
    return new Promise((resolve) => {
      const challenge = { challengeId: randomUUID(), version: 'gt3', config: { ...config }, expiresAt: this.now() + TTL_MS }
      const pending = this.#pending = { challenge, resolve }
      pending.disarm = this.arm(() => this.#finish(pending, null), TTL_MS)
    })
  }

  view() {
    const pending = this.#pending
    if (!pending) return null
    if (this.now() >= pending.challenge.expiresAt) {
      this.#finish(pending, null)
      return null
    }
    return structuredClone(pending.challenge)
  }

  solve(id, submission) {
    const pending = this.#pending
    if (pending?.challenge.challengeId !== id || !pending) return { ok: false, code: 'challenge-stale' }
    const { expiresAt } = pending.challenge
    if (this.now() >= expiresAt) {
      this.#finish(pending, null)
      return { ok: false, code: 'challenge-expired' }
    }
    let result
    try { result = validateCaptchaResult('gt3', submission) } catch {
      this.#finish(pending, null)
      return { ok: false, code: 'invalid-proof' }
    }
    this.#finish(pending, { result, expiresAt })
    return { ok: true }
  }

  cancel(id) {
    const pending = this.#pending
    if (!pending || pending.challenge.challengeId !== id) return false
    this.#finish(pending, null)
    return true
  }

  invalidate() { if (this.#pending) this.#finish(this.#pending, null) }

  #finish(pending, value) {
    if (this.#pending !== pending) return
    this.#pending = null
    pending.disarm?.()
    pending.resolve(value)
  }
}
