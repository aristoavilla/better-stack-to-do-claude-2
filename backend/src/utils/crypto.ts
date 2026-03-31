const ITERATIONS = 100_000
const SALT_LENGTH = 16
const HASH_LENGTH = 32

export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH))

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )

  const hashBuffer = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    HASH_LENGTH * 8
  )

  const combined = new Uint8Array(SALT_LENGTH + HASH_LENGTH)
  combined.set(salt, 0)
  combined.set(new Uint8Array(hashBuffer), SALT_LENGTH)

  return btoa(String.fromCharCode(...combined))
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const combined = Uint8Array.from(atob(stored), c => c.charCodeAt(0))
  const salt = combined.slice(0, SALT_LENGTH)
  const storedHash = combined.slice(SALT_LENGTH)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  )

  const hashBuffer = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    HASH_LENGTH * 8
  )

  const candidate = new Uint8Array(hashBuffer)
  return candidate.length === storedHash.length &&
    candidate.every((byte, i) => byte === storedHash[i])
}
