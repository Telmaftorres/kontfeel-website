/**
 * admin-auth.ts — Garde d'accès à l'interface d'administration (Sveltia CMS).
 *
 * SERVEUR UNIQUEMENT (importé par des routes `prerender = false`). Ne jamais
 * importer côté client : lit des secrets via import.meta.env (sans préfixe PUBLIC_).
 *
 * Trois couches :
 *   1. Chemin obscurci      → ADMIN_BASE (route non devinable)
 *   2. Login + mot de passe → cookie de session signé (HMAC-SHA256)
 *   3. Anti-brute-force     → 3 tentatives / 15 min, « best-effort »
 *      (compteur en mémoire par instance + cookie de tentatives signé).
 *
 * ⚠️ « best-effort » : Vercel peut exécuter plusieurs instances serverless ; le
 *    compteur mémoire n'est pas partagé entre elles, donc le quota peut être
 *    légèrement dépassé. Le `checkLimit`/`registerFailure`/`resetFailures` est
 *    volontairement isolé : pour un verrouillage strict, brancher Vercel KV /
 *    Upstash ici sans toucher aux appelants.
 */
import { createHmac, timingSafeEqual, scryptSync } from 'node:crypto'

/** Chemin public obscurci de l'admin (route + endpoints + portée des cookies). */
export const ADMIN_BASE = '/studio-25ddcc5e09'

const SESSION_SECRET = import.meta.env.SESSION_SECRET as string | undefined
const ADMIN_USERNAME = import.meta.env.ADMIN_USERNAME as string | undefined
const ADMIN_PASSWORD_HASH = import.meta.env.ADMIN_PASSWORD_HASH as string | undefined

export const SESSION_COOKIE = 'kf_admin_session'
export const ATTEMPTS_COOKIE = 'kf_admin_attempts'

export const MAX_ATTEMPTS = 3
const WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const SESSION_TTL_MS = 8 * 60 * 60 * 1000 // 8 heures

export const WINDOW_SEC = Math.floor(WINDOW_MS / 1000)
export const SESSION_TTL_SEC = Math.floor(SESSION_TTL_MS / 1000)

/** Vrai si les 3 variables d'env requises sont présentes. */
export function isConfigured(): boolean {
  return Boolean(SESSION_SECRET && ADMIN_USERNAME && ADMIN_PASSWORD_HASH)
}

// ─────────────────────────── Utilitaires ───────────────────────────
const enc = (s: string) => Buffer.from(s, 'utf8').toString('base64url')
const dec = (s: string) => Buffer.from(s, 'base64url').toString('utf8')

function hmac(data: string): string {
  return createHmac('sha256', SESSION_SECRET as string).update(data).digest('base64url')
}

/** Comparaison à temps constant (gère les longueurs différentes). */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

// ─────────────────────────── Session ───────────────────────────
/** Crée un jeton signé `payload.signature` (payload = { u, exp }). */
export function createSessionToken(username: string): string {
  const payload = enc(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS }))
  return `${payload}.${hmac(payload)}`
}

/** Valide signature + expiration + correspondance du login. */
export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !SESSION_SECRET) return false
  const [payload, sig] = token.split('.')
  if (!payload || !sig || !safeEqual(sig, hmac(payload))) return false
  try {
    const { u, exp } = JSON.parse(dec(payload)) as { u?: unknown; exp?: unknown }
    return typeof exp === 'number' && exp > Date.now() && u === ADMIN_USERNAME
  } catch {
    return false
  }
}

// ─────────────────────────── Identifiants ───────────────────────────
export function verifyUsername(username: string): boolean {
  return Boolean(ADMIN_USERNAME) && safeEqual(username, ADMIN_USERNAME as string)
}

/** Compare le mot de passe au hash scrypt stocké (format `salt:hashHex`). */
export function verifyPassword(password: string): boolean {
  if (!ADMIN_PASSWORD_HASH) return false
  const [salt, key] = ADMIN_PASSWORD_HASH.split(':')
  if (!salt || !key) return false
  let derived: Buffer
  try {
    derived = scryptSync(password, salt, 32)
  } catch {
    return false
  }
  const keyBuf = Buffer.from(key, 'hex')
  return keyBuf.length === derived.length && timingSafeEqual(derived, keyBuf)
}

// ─────────────────────────── Adresse IP ───────────────────────────
export function getClientIp(request: Request): string {
  const h = request.headers
  const xff = h.get('x-forwarded-for')
  if (xff) return xff.split(',')[0].trim()
  return h.get('x-real-ip') || h.get('x-vercel-forwarded-for') || 'unknown'
}

// ─────────────────── Limiteur best-effort (mémoire + cookie) ───────────────────
const memHits = new Map<string, number[]>()

function withinWindow(list: number[], now: number): number[] {
  return list.filter((t) => now - t < WINDOW_MS)
}

function readAttemptCookie(val: string | undefined, now: number): number[] {
  if (!val || !SESSION_SECRET) return []
  const [payload, sig] = val.split('.')
  if (!payload || !sig || !safeEqual(sig, hmac(payload))) return []
  try {
    const arr = JSON.parse(dec(payload))
    return Array.isArray(arr)
      ? withinWindow(arr.filter((t): t is number => typeof t === 'number'), now)
      : []
  } catch {
    return []
  }
}

function serializeAttemptCookie(list: number[]): string {
  const payload = enc(JSON.stringify(list))
  return `${payload}.${hmac(payload)}`
}

/** Indique si l'IP / le navigateur est verrouillé, et le délai restant. */
export function checkLimit(
  ip: string,
  attemptCookieVal: string | undefined,
  now = Date.now(),
): { locked: boolean; retryAfterSec: number } {
  const mem = withinWindow(memHits.get(ip) ?? [], now)
  const ck = readAttemptCookie(attemptCookieVal, now)
  const count = Math.max(mem.length, ck.length)
  if (count < MAX_ATTEMPTS) return { locked: false, retryAfterSec: 0 }
  const oldest = [...mem, ...ck].sort((a, b) => a - b)[0] ?? now
  return { locked: true, retryAfterSec: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)) }
}

/** Enregistre un échec (mémoire + cookie) et renvoie la nouvelle valeur de cookie. */
export function registerFailure(
  ip: string,
  attemptCookieVal: string | undefined,
  now = Date.now(),
): string {
  const mem = withinWindow(memHits.get(ip) ?? [], now)
  mem.push(now)
  memHits.set(ip, mem)
  const ck = readAttemptCookie(attemptCookieVal, now)
  ck.push(now)
  return serializeAttemptCookie(ck)
}

/** Réinitialise le compteur (sur connexion réussie). */
export function resetFailures(ip: string): void {
  memHits.delete(ip)
}

// ─────────────────────────── Options de cookie ───────────────────────────
export function cookieOptions(maxAgeSec: number) {
  return {
    path: ADMIN_BASE,
    httpOnly: true,
    secure: !import.meta.env.DEV, // pas de Secure en dev (http://localhost)
    sameSite: 'lax' as const,
    maxAge: maxAgeSec,
  }
}
