import type { APIRoute } from 'astro'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { isTurnstileConfigured, verifyTurnstile, clientIpFrom } from '../../lib/turnstile'
import { rateLimit } from '../../lib/rate-limit'

export const prerender = false

const ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 Mo

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as HandleUploadBody

    // Rate-limit de débit (M3) — UNIQUEMENT sur la requête cliente de génération de
    // token. Le flux @vercel/blob frappe aussi cette route avec un callback
    // serveur-à-serveur 'blob.upload-completed' (émis par Vercel, pas par le client) :
    // il ne doit JAMAIS être throttlé (sinon sous charge, les notifications de fin
    // d'upload seraient rejetées car partageant l'IP serveur de Vercel).
    if ((body as { type?: string })?.type === 'blob.generate-client-token') {
      const rl = await rateLimit('upload', request)
      if (!rl.allowed) {
        return new Response(
          JSON.stringify({ error: 'Trop de requêtes. Réessayez dans quelques instants.' }),
          { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': String(rl.retryAfterSec) } },
        )
      }
    }

    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        // ── Anti-bot (M2) ──────────────────────────────────────────────────────
        // On n'émet un token d'upload qu'après vérification d'un jeton Turnstile.
        // Sans cette garde, tout appelant anonyme pouvait minter un token et abuser
        // du Blob store (coût de stockage, hébergement de fichiers arbitraires sur un
        // domaine de confiance Vercel). Le jeton est transmis par le client via
        // `clientPayload` (cf. src/lib/turnstile-client.ts). Politique fail-open
        // alignée sur /api/lead : si Turnstile n'est pas configuré, on laisse passer.
        if (isTurnstileConfigured()) {
          let token: unknown
          try {
            token = JSON.parse(clientPayload ?? '{}')?.turnstileToken
          } catch {
            token = undefined
          }
          const ok = await verifyTurnstile(
            typeof token === 'string' ? token.slice(0, 4000) : undefined,
            clientIpFrom(request),
          )
          if (!ok) throw new Error('Vérification anti-robot requise.')
        } else {
          console.warn('[blob upload] Turnstile non configuré — upload non protégé (fail-open)')
        }

        return {
          allowedContentTypes: ALLOWED_CONTENT_TYPES,
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: true,
        }
      },
      onUploadCompleted: async ({ blob }) => {
        console.log('[blob upload] terminé :', blob.url)
      },
    })

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (err: any) {
    // Détail en logs serveur uniquement ; message générique au client.
    console.error('[blob upload] erreur :', err)
    return new Response(JSON.stringify({ error: 'Upload impossible.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    })
  }
}
