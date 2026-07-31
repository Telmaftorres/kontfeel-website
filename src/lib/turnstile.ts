/**
 * turnstile.ts — Vérification Cloudflare Turnstile (anti-bot), PARTAGÉE entre les
 * routes SSR /api/lead et /api/upload.
 *
 * SERVEUR UNIQUEMENT : lit TURNSTILE_SECRET_KEY via import.meta.env (sans préfixe
 * PUBLIC_). Ne jamais importer côté client.
 *
 * Politique (volontaire, alignée sur l'historique du formulaire de devis) :
 *   - Secret NON configuré            → vérification sautée (fail-open ; dev / avant activation).
 *   - Secret configuré, jeton absent  → refus (false).
 *   - Cloudflare répond success:false → refus (false ; fail-closed).
 *   - Cloudflare injoignable / non-2xx → laissé passer (fail-open : on préfère un rare
 *     spam à un blocage des parcours légitimes pendant une indisponibilité de CF).
 */
const TURNSTILE_SECRET = import.meta.env.TURNSTILE_SECRET_KEY as string | undefined
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Vrai si la clé secrète Turnstile est configurée (donc la vérification s'applique). */
export function isTurnstileConfigured(): boolean {
  return Boolean(TURNSTILE_SECRET)
}

/** IP cliente best-effort (1er maillon de X-Forwarded-For), pour le champ remoteip. */
export function clientIpFrom(request: Request): string | undefined {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined
}

/**
 * Vérifie un jeton Turnstile auprès de Cloudflare (siteverify).
 * Renvoie true = autorisé, false = bloqué. Voir la politique fail-open ci-dessus.
 */
export async function verifyTurnstile(
  token: string | undefined | null,
  ip?: string,
): Promise<boolean> {
  if (!TURNSTILE_SECRET) return true // non configuré → fail-open
  if (!token) return false // configuré mais aucun jeton → refus
  try {
    const form = new URLSearchParams()
    form.set('secret', TURNSTILE_SECRET)
    form.set('response', token)
    if (ip) form.set('remoteip', ip)
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    })
    if (!res.ok) {
      console.error('[turnstile] siteverify HTTP', res.status, '— fail-open')
      return true
    }
    const data = (await res.json().catch(() => null)) as { success?: boolean } | null
    return Boolean(data?.success) // verdict clair de Cloudflare (true/false)
  } catch (err: any) {
    console.error('[turnstile] injoignable :', err?.message ?? 'inconnue', '— fail-open')
    return true
  }
}
