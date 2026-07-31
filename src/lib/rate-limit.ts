/**
 * rate-limit.ts — Limiteur de débit best-effort par IP, PARTAGÉ par les routes SSR
 * sensibles (checkout, lead, upload, auth, success). SERVEUR UNIQUEMENT.
 *
 * Objectif (finding M3) : casser l'abus de débit grossier mono-source (scripts qui
 * martèlent un endpoint) sur les routes coûteuses (création de session Stripe, lead
 * CRM, mint de token Blob, scrypt admin, retrieve Stripe).
 *
 * ⚠️ BEST-EFFORT, comme le verrou d'admin-auth.ts : le compteur vit en mémoire et
 *    n'est PAS partagé entre les instances serverless Vercel (scale-out + cold start)
 *    → le quota effectif ≈ limite × nombre d'instances chaudes, et repart de zéro sur
 *    une instance neuve. Suffisant pour le hammering mono-source ; le durcissement
 *    strict (compteur partagé) passe par un store KV/Upstash — voir RateLimitStore,
 *    SEUL point de bascule (les routes appelantes n'importent que `rateLimit`).
 *
 * Clé de limitation : l'IP de CONFIANCE posée par la plateforme Vercel, lue via
 * `x-real-ip` (source canonique utilisée par @vercel/functions), avec repli sur
 * `x-vercel-forwarded-for`. On NE lit JAMAIS le `x-forwarded-for` brut ni son 1er
 * token (vecteur spoofable du finding M4). En l'absence de ces en-têtes (dev local),
 * la clé est 'unknown' (jamais un fail-open : un attaquant ne peut pas supprimer les
 * en-têtes posés par l'edge Vercel en prod).
 */

export interface RateLimitResult {
  allowed: boolean
  retryAfterSec: number // 0 si autorisé ; sinon secondes jusqu'à expiration du plus ancien hit (>= 1)
  limit: number
  remaining: number
  ip: string // clé IP effectivement utilisée (ou 'unknown') — utile en log
}

export interface RateLimitRule {
  limit: number
  windowMs: number
}

/**
 * Contrat de store pluggable — SEUL point de bascule pour un futur store KV/Upstash.
 * `hit` est async dès maintenant (coût nul en mémoire) pour qu'un store réseau ne
 * force aucun refactor des appelants (qui font déjà `await`).
 */
export interface RateLimitStore {
  hit(
    key: string,
    limit: number,
    windowMs: number,
    now?: number,
  ): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }>
}

/**
 * Limites par route (centralisées). Fenêtres courtes (60s) : un seau qui se vide vite
 * limite les faux positifs derrière NAT/CGNAT (entreprises, mobile) tout en cassant
 * l'abus soutenu.
 */
export const RATE_LIMITS: Record<'checkout' | 'lead' | 'upload' | 'auth' | 'success', RateLimitRule> = {
  checkout: { limit: 10, windowMs: 60_000 }, // pas de Turnstile sur checkout → route la plus exposée
  lead: { limit: 5, windowMs: 60_000 }, // 2e barrière derrière Turnstile + honeypot
  upload: { limit: 40, windowMs: 60_000 }, // > MAX_FILES (20) + marge de retry pour un devis complet
  auth: { limit: 20, windowMs: 60_000 }, // anti-DoS scrypt ; distinct du verrou credential 3/15min
  success: { limit: 30, windowMs: 60_000 }, // page de confirmation (retrieve Stripe) ; rechargements légitimes tolérés
}

const MAX_KEYS = 10_000
// Borne supérieure des fenêtres ci-dessus, dérivée automatiquement (la purge globale
// ne supprime une clé que si TOUS ses hits dépassent cette borne → jamais de hit vivant
// purgé, même si une règle future a une fenêtre plus large).
const MAX_WINDOW_MS = Math.max(...Object.values(RATE_LIMITS).map((r) => r.windowMs))

/** Implémentation par défaut : fenêtre glissante en mémoire (style admin-auth). */
class MemoryStore implements RateLimitStore {
  private hits = new Map<string, number[]>()

  async hit(key: string, limit: number, windowMs: number, now = Date.now()) {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs)

    if (list.length >= limit) {
      // Bloqué : on NE pousse PAS ce hit (sinon le plus ancien ne se vide jamais →
      // Retry-After qui ne décroît jamais et seau bloqué en permanence).
      this.hits.set(key, list)
      const oldest = list[0] ?? now
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
      }
    }

    // Autorisé : on enregistre le hit. Par construction la liste ne dépasse jamais
    // `limit` éléments (on sort plus haut dès >= limit).
    list.push(now)
    this.ensureCapacity(now)
    this.hits.set(key, list)
    return { allowed: true, remaining: limit - list.length, retryAfterSec: 0 }
  }

  /**
   * Borne mémoire (comble une lacune d'admin-auth qui n'a aucun cap) : purge des clés
   * entièrement expirées, puis éviction FIFO (ordre d'insertion) si toujours plein.
   * Déclenchée par le trafic (pas de setInterval : peu fiable en serverless gelé).
   * NOTE : sous attaque par rotation massive d'IP (> MAX_KEYS clés actives), l'éviction
   * FIFO peut réinitialiser le compteur d'une IP active — limite assumée du best-effort.
   */
  private ensureCapacity(now: number) {
    if (this.hits.size < MAX_KEYS) return
    for (const [k, v] of this.hits) {
      if (v.every((t) => now - t >= MAX_WINDOW_MS)) this.hits.delete(k)
    }
    while (this.hits.size >= MAX_KEYS) {
      const oldestKey = this.hits.keys().next().value // Map = ordre d'insertion
      if (oldestKey === undefined) break
      this.hits.delete(oldestKey)
    }
  }
}

/** Singleton partagé par toutes les routes (par instance serverless). */
const defaultStore: RateLimitStore = new MemoryStore()

/**
 * IP de confiance posée par Vercel. `x-real-ip` est la source canonique (celle que lit
 * @vercel/functions) ; `x-vercel-forwarded-for` est le repli. On ne lit JAMAIS le
 * `x-forwarded-for` brut (1er token spoofable = vecteur M4). Renvoie undefined si aucun
 * en-tête plateforme (dev local) → seau 'unknown'. Ne jette jamais (≠ Astro.clientAddress).
 */
export function ipFromRequest(request: Request): string | undefined {
  const h = request.headers
  const realIp = h.get('x-real-ip')?.trim()
  if (realIp) return realIp
  const vercelXff = h.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
  if (vercelXff) return vercelXff
  return undefined
}

/** Construit la clé namespacée. ip absent/vide → '<scope>:unknown'. */
export function rlKey(scope: string, ip: string | undefined): string {
  const v = ip && ip.trim() ? ip.trim() : 'unknown'
  return `${scope}:${v}`
}

/**
 * Enregistre un appel et indique s'il est autorisé. À appeler le plus TÔT possible dans
 * le handler (avant tout parse de body / appel tiers).
 *
 * FAIL-OPEN : toute erreur interne (ou, à terme, store KV injoignable) → autorisé. Le
 * rate-limit est une défense EN PROFONDEUR ; une panne du limiteur ne doit jamais
 * transformer le checkout ou le lead en déni de service.
 */
export async function rateLimit(
  scope: keyof typeof RATE_LIMITS,
  request: Request,
  store: RateLimitStore = defaultStore,
  now?: number,
): Promise<RateLimitResult> {
  const rule = RATE_LIMITS[scope]
  const ip = ipFromRequest(request) ?? 'unknown'
  try {
    const r = await store.hit(rlKey(scope, ip), rule.limit, rule.windowMs, now)
    return {
      allowed: r.allowed,
      retryAfterSec: r.retryAfterSec,
      remaining: r.remaining,
      limit: rule.limit,
      ip,
    }
  } catch (err) {
    console.error('[rate-limit] store indisponible — fail-open', err)
    return { allowed: true, retryAfterSec: 0, remaining: rule.limit, limit: rule.limit, ip }
  }
}
