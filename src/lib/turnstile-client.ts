/**
 * turnstile-client.ts — Obtention d'un jeton Cloudflare Turnstile À LA DEMANDE,
 * côté navigateur, pour autoriser un upload (route SSR /api/upload).
 *
 * Pourquoi : les pages qui proposent un upload (bloc d'achat, formulaire de devis)
 * sont statiques — impossible d'émettre un jeton serveur au rendu. On mint donc un
 * jeton côté client, via un widget Turnstile DÉDIÉ en mode « execute » (invisible,
 * distinct de tout widget de formulaire visible), juste avant chaque upload.
 *
 * Best-effort : en cas d'échec / d'indisponibilité / de défi interactif impossible
 * à résoudre dans un conteneur masqué, on résout `null`. Le serveur refusera alors
 * l'upload — mais comme l'upload du visuel est OPTIONNEL, le reste du parcours
 * (achat, envoi du devis) n'est jamais bloqué.
 *
 * Un jeton Turnstile est à usage UNIQUE : appeler cette fonction une fois par fichier.
 */

const TURNSTILE_API = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
const READY_TIMEOUT_MS = 8000
const SOLVE_TIMEOUT_MS = 9000

declare global {
  interface Window {
    turnstile?: any
    __kfTurnstileApiPromise?: Promise<void>
  }
}

/** Charge (une seule fois) l'API Turnstile et résout quand `window.turnstile` est prêt. */
function loadTurnstileApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if (window.turnstile) return Promise.resolve()
  if (!window.__kfTurnstileApiPromise) {
    window.__kfTurnstileApiPromise = new Promise<void>((resolve, reject) => {
      const waitReady = () => {
        const start = Date.now()
        const iv = setInterval(() => {
          if (window.turnstile) {
            clearInterval(iv)
            resolve()
          } else if (Date.now() - start > READY_TIMEOUT_MS) {
            clearInterval(iv)
            reject(new Error('turnstile api timeout'))
          }
        }, 50)
      }
      const existing = document.querySelector(`script[src^="${TURNSTILE_API}"]`)
      if (existing) {
        waitReady()
        return
      }
      const s = document.createElement('script')
      s.src = TURNSTILE_API
      s.async = true
      s.defer = true
      s.onload = waitReady
      s.onerror = () => reject(new Error('turnstile api load error'))
      document.head.appendChild(s)
    })
  }
  return window.__kfTurnstileApiPromise
}

/**
 * Renvoie un jeton Turnstile frais (string) ou `null` si indisponible.
 * @param siteKey clé publique PUBLIC_TURNSTILE_SITE_KEY (vide => null, fail-open).
 */
export async function getUploadTurnstileToken(
  siteKey: string | undefined | null,
): Promise<string | null> {
  if (!siteKey) return null
  try {
    await loadTurnstileApi()
  } catch {
    return null
  }

  return new Promise<string | null>((resolve) => {
    let settled = false
    let widgetId: string | undefined
    const container = document.createElement('div')
    container.style.position = 'absolute'
    container.style.left = '-9999px'
    container.style.top = '0'
    container.style.width = '1px'
    container.style.height = '1px'
    container.style.overflow = 'hidden'
    document.body.appendChild(container)

    const finish = (token: string | null) => {
      if (settled) return
      settled = true
      try {
        if (widgetId !== undefined) window.turnstile.remove(widgetId)
      } catch {
        /* widget déjà retiré */
      }
      container.remove()
      resolve(token)
    }

    try {
      widgetId = window.turnstile.render(container, {
        sitekey: siteKey,
        execution: 'execute',
        action: 'upload',
        callback: (token: string) => finish(token || null),
        'error-callback': () => finish(null),
        'timeout-callback': () => finish(null),
      })
      window.turnstile.execute(widgetId)
      // Filet de sécurité : si aucun callback ne se déclenche (widget bloqué).
      setTimeout(() => finish(null), SOLVE_TIMEOUT_MS)
    } catch {
      finish(null)
    }
  })
}
