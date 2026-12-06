import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  return `scrypt$${salt}$${crypto.scryptSync(password, salt, 64).toString('hex')}`
}

function timingSafeHexEqual(actual: Buffer, hexDigest: string): boolean {
  if (!/^[0-9a-f]+$/i.test(hexDigest) || hexDigest.length % 2 !== 0) return false
  const expected = Buffer.from(hexDigest, 'hex')
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
}

export function verifyPassword(password: string, encoded: string): boolean {
  try {
    if (typeof password !== 'string' || password.length === 0 || password.length > 128 || typeof encoded !== 'string') {
      return false
    }
    const trimmed = encoded.trim()
    if (!trimmed) return false

    // 1. Native scrypt formats:
    //    - scrypt$<salt>$<hexDigest>
    //    - scrypt$<N>$<r>$<p>$<salt>$<hexDigest>
    if (trimmed.startsWith('scrypt$')) {
      const parts = trimmed.split('$')
      if (parts.length === 3) {
        const [, salt, digest] = parts
        if (!salt || !digest) return false
        const actual = crypto.scryptSync(password, salt, 64)
        return timingSafeHexEqual(actual, digest)
      }
      if (parts.length === 6) {
        const N = Number.parseInt(parts[1], 10)
        const r = Number.parseInt(parts[2], 10)
        const p = Number.parseInt(parts[3], 10)
        const salt = parts[4]
        const digest = parts[5]
        if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p) || !salt || !digest) return false
        const keylen = Buffer.from(digest, 'hex').length || 64
        const actual = crypto.scryptSync(password, salt, keylen, { N, r, p, maxmem: 128 * 1024 * 1024 })
        return timingSafeHexEqual(actual, digest)
      }
      return false
    }

    // 2. bcrypt ($2a$, $2b$, $2y$)
    if (/^\$2[aby]\$\d{2}\$/.test(trimmed)) {
      const normalized = trimmed.startsWith('$2y$') ? `$2a$${trimmed.slice(4)}` : trimmed
      return bcrypt.compareSync(password, normalized)
    }

    // 3. Salted or colon-prefixed SHA-256 / SHA-512:
    //    - sha256$<salt>$<hex> | sha512$<salt>$<hex>
    //    - sha256:<hex> | sha512:<hex> | sha256:<salt>:<hex> | sha512:<salt>:<hex>
    if (trimmed.startsWith('sha256$') || trimmed.startsWith('sha512$')) {
      const parts = trimmed.split('$')
      if (parts.length !== 3) return false
      const [alg, salt, digest] = parts
      if (!salt || !digest) return false
      const prefixHash = crypto.createHash(alg).update(`${salt}${password}`).digest()
      const suffixHash = crypto.createHash(alg).update(`${password}${salt}`).digest()
      return timingSafeHexEqual(prefixHash, digest) || timingSafeHexEqual(suffixHash, digest)
    }
    if (trimmed.startsWith('sha256:') || trimmed.startsWith('sha512:')) {
      const parts = trimmed.split(':')
      const alg = parts[0]
      if (parts.length === 2 && parts[1]) {
        const actual = crypto.createHash(alg).update(password).digest()
        return timingSafeHexEqual(actual, parts[1])
      }
      if (parts.length === 3 && parts[1] && parts[2]) {
        const [, salt, digest] = parts
        const prefixHash = crypto.createHash(alg).update(`${salt}${password}`).digest()
        const suffixHash = crypto.createHash(alg).update(`${password}${salt}`).digest()
        return timingSafeHexEqual(prefixHash, digest) || timingSafeHexEqual(suffixHash, digest)
      }
      return false
    }

    // 4. PBKDF2: pbkdf2$<iterations>$<salt>$<hexOrBase64> or pbkdf2_sha256$<iterations>$<salt>$<hexOrBase64>
    if (trimmed.startsWith('pbkdf2$') || trimmed.startsWith('pbkdf2_sha256$')) {
      const parts = trimmed.split('$')
      if (parts.length !== 4) return false
      const iterations = Number.parseInt(parts[1], 10)
      const salt = parts[2]
      const digest = parts[3]
      if (!Number.isFinite(iterations) || iterations < 1 || iterations > 2_000_000 || !salt || !digest) {
        return false
      }
      const isHex = /^[0-9a-f]+$/i.test(digest) && digest.length % 2 === 0
      const expected = isHex ? Buffer.from(digest, 'hex') : Buffer.from(digest, 'base64')
      if (!expected.length) return false
      const actual = crypto.pbkdf2Sync(password, salt, iterations, expected.length, 'sha256')
      return actual.length === expected.length && crypto.timingSafeEqual(actual, expected)
    }

    // 5. Raw SHA-512 (128 hex chars)
    if (/^[0-9a-f]{128}$/i.test(trimmed)) {
      const actual = crypto.createHash('sha512').update(password).digest()
      return timingSafeHexEqual(actual, trimmed)
    }

    // 6. Legacy unsalted SHA-256 (64 hex chars)
    if (/^[0-9a-f]{64}$/i.test(trimmed)) {
      const actual = crypto.createHash('sha256').update(password).digest()
      return timingSafeHexEqual(actual, trimmed)
    }

    return false
  } catch {
    return false
  }
}

const DUMMY_PASSWORD_HASH = hashPassword(`bionova-dummy-${crypto.randomBytes(16).toString('hex')}`)

export function verifyPasswordConstantTime(password: string, encoded?: string | null): boolean {
  const target = typeof encoded === 'string' && encoded.length > 0 ? encoded : DUMMY_PASSWORD_HASH
  const matched = verifyPassword(password, target)
  return Boolean(encoded) && matched
}

export const digestToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex')
export const demoMode =
  process.env.DEMO_MODE === 'true' || (process.env.DEMO_MODE !== 'false' && process.env.NODE_ENV !== 'production')

export function safeUser(user: any) {
  if (!user || typeof user !== 'object') return user
  const { passwordHash: _ph, password_hash: _phSnake, password: _pw, ...safe } = user
  return safe
}

