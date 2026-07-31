/**
 * Endpoint de connexion à l'admin (POST depuis le formulaire de login).
 * Vérifie le verrouillage (3 essais / 15 min), valide login + mot de passe,
 * pose le cookie de session signé, puis redirige (303) vers l'admin.
 */
import type { APIRoute } from 'astro'
import {
  ADMIN_BASE, ATTEMPTS_COOKIE, SESSION_COOKIE,
  isConfigured, verifyUsername, verifyPassword, createSessionToken,
  getClientIp, checkLimit, registerFailure, resetFailures,
  cookieOptions, WINDOW_SEC, SESSION_TTL_SEC,
} from '../../lib/admin-auth'
import { rateLimit } from '../../lib/rate-limit'

export const prerender = false

const redirect = (to: string): Response =>
  new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store' } })

const lockedUrl = (retryAfterSec: number) =>
  `${ADMIN_BASE}?e=locked&r=${Math.ceil(retryAfterSec / 60)}`

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isConfigured()) return redirect(`${ADMIN_BASE}?e=config`)

  // Rate-limit de débit (M3) — AVANT le verrou credential et le scrypt (CPU coûteux,
  // exécuté à chaque POST). Marqueur ?e=slow distinct du ?e=locked (verrou credential).
  const rl = await rateLimit('auth', request)
  if (!rl.allowed) {
    return new Response(null, {
      status: 303,
      headers: {
        Location: `${ADMIN_BASE}?e=slow&r=${Math.ceil(rl.retryAfterSec / 60)}`,
        'Retry-After': String(rl.retryAfterSec),
        'Cache-Control': 'no-store',
      },
    })
  }

  const ip = getClientIp(request)
  const attemptVal = cookies.get(ATTEMPTS_COOKIE)?.value

  // 1. Déjà verrouillé ?
  const pre = checkLimit(ip, attemptVal)
  if (pre.locked) return redirect(lockedUrl(pre.retryAfterSec))

  // 2. Lecture des identifiants postés
  let username = ''
  let password = ''
  try {
    const form = await request.formData()
    username = String(form.get('username') ?? '')
    password = String(form.get('password') ?? '')
  } catch {
    return redirect(`${ADMIN_BASE}?e=bad`)
  }

  // 3. Vérification : évaluer TOUJOURS les deux contrôles (pas de court-circuit &&)
  //    pour ne pas révéler par le temps de réponse si le username est valide —
  //    verifyPassword (scrypt, lent) doit s'exécuter même si le username est faux.
  const userOk = verifyUsername(username)
  const passOk = verifyPassword(password)
  const ok = userOk && passOk
  if (!ok) {
    const newAttempts = registerFailure(ip, attemptVal)
    cookies.set(ATTEMPTS_COOKIE, newAttempts, cookieOptions(WINDOW_SEC))
    const post = checkLimit(ip, newAttempts)
    return redirect(post.locked ? lockedUrl(post.retryAfterSec) : `${ADMIN_BASE}?e=bad`)
  }

  // 4. Succès → reset compteur + cookie de session
  resetFailures(ip)
  cookies.delete(ATTEMPTS_COOKIE, { path: ADMIN_BASE })
  cookies.set(SESSION_COOKIE, createSessionToken(username), cookieOptions(SESSION_TTL_SEC))
  return redirect(ADMIN_BASE)
}

// Un GET direct sur l'endpoint renvoie vers la page de login.
export const GET: APIRoute = () => redirect(ADMIN_BASE)
