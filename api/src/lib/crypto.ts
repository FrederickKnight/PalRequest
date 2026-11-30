/**
 * PBKDF2 iterations for new password hashes. Each hash stores its own count, so changing this
 * never breaks existing passwords.
 */
// Bajo a propósito: el plan Free da unos 10 ms de CPU por petición y 100k iteraciones (el máximo
// de workerd) pueden pasarse. 10k cuesta en torno a 1 ms y sigue encareciendo romper un hash robado.
export const PBKDF2_ITERATIONS = 10_000

// workerd rechaza PBKDF2 por encima de 100k iteraciones.
const MAX_ITERATIONS = 100_000
const SALT_BYTES = 16
const HASH_BITS = 256

const encoder = new TextEncoder()

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (char) => char.charCodeAt(0))
}

/** Random URL-safe token with `bytes` bytes of entropy (session cookies, invite links). */
export function randomToken(bytes = 32): string {
  const base64 = toBase64(crypto.getRandomValues(new Uint8Array(bytes)))
  return base64.replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

/** Hex SHA-256 of a text: how session and invite tokens are stored. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Compares two strings without stopping at the first difference. */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false
  }
  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    HASH_BITS,
  )
  return new Uint8Array(bits)
}

/** Hashes a password as `pbkdf2$sha256$<iterations>$<salt>$<hash>` (base64 salt and hash). */
export async function hashPassword(password: string, iterations = PBKDF2_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(password, salt, iterations)
  return `pbkdf2$sha256$${iterations}$${toBase64(salt)}$${toBase64(hash)}`
}

/** Checks a password against a stored hash; a malformed hash never matches. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, digest, iterationsText, saltText, hashText, ...rest] = stored.split('$')
  const iterations = Number(iterationsText)
  if (
    scheme !== 'pbkdf2' ||
    digest !== 'sha256' ||
    !saltText ||
    !hashText ||
    rest.length > 0 ||
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > MAX_ITERATIONS
  ) {
    return false
  }
  let salt: Uint8Array<ArrayBuffer>
  try {
    salt = fromBase64(saltText)
  } catch {
    return false
  }
  const hash = await derive(password, salt, iterations)
  return constantTimeEqual(toBase64(hash), hashText)
}
