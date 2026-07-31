import type { APIRoute } from 'astro'
import { createHash } from 'node:crypto'
import { isTurnstileConfigured, verifyTurnstile, clientIpFrom } from '../../lib/turnstile'
import { rateLimit } from '../../lib/rate-limit'

// Route SSR (comme /api/checkout et /api/upload) : exécutée côté serveur Vercel,
// jamais pré-rendue. Le formulaire de devis poste ICI (même origine → pas de CORS),
// puis on relaie à l'API Leads Kontfeel en serveur-à-serveur avec la clé d'API.
// La clé (KONTFEEL_API_KEY) n'est JAMAIS exposée au navigateur (pas de préfixe PUBLIC_).
export const prerender = false

// API REST Kontfeel — réception des leads. Auth par clé d'API (en-tête X-API-Key).
// La base peut être surchargée en env (ex. environnement de recette).
const LEADS_API_BASE = (import.meta.env.KONTFEEL_API_BASE as string | undefined) ?? 'https://api.kontfeel.fr'
const KONTFEEL_API_KEY = import.meta.env.KONTFEEL_API_KEY as string | undefined
const LEADS_CREATE_URL = `${LEADS_API_BASE}/leads/v1/leads`
const leadFilesUrl = (id: number) => `${LEADS_API_BASE}/leads/v1/leads/${id}/fichiers`

// Cloudflare Turnstile (anti-bot) : logique de vérification partagée avec /api/upload
// (cf. src/lib/turnstile.ts). Si TURNSTILE_SECRET_KEY est absent, la vérification est
// sautée (fail-open) ; dès que le secret est défini, tout lead sans jeton valide est
// refusé (403).

const MAX_FILES = 20
// Contraintes de l'API Leads sur les pièces jointes (cf. openapi.json).
const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 Mo
const ALLOWED_FILE_EXT = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp'])

// Anti-SSRF : les pièces jointes proviennent exclusivement du Vercel Blob store
// (uploadées côté client via /api/upload). `file.url` arrive dans le corps de la
// requête → contrôlable par l'appelant : sans cette allowlist, un attaquant postant
// directement sur /api/lead pourrait nous faire récupérer une URL interne
// (169.254.169.254, localhost, services privés…) puis exfiltrer la réponse vers le
// CRM. On n'autorise donc `fetch` QUE vers le domaine de confiance du Blob store.
const BLOB_HOST_SUFFIX = '.public.blob.vercel-storage.com'

/**
 * N'autorise que les URLs https du Vercel Blob store (allowlist anti-SSRF, CWE-918).
 * Utilise `new URL().hostname` — le parseur WHATWG neutralise les bypass classiques
 * (userinfo `user@127.0.0.1`, fragment `#@`, IDN, IPv6) car `hostname` est l'hôte réel.
 */
function isAllowedBlobUrl(raw: string): boolean {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  if (u.protocol !== 'https:') return false
  return u.hostname.toLowerCase().endsWith(BLOB_HOST_SUFFIX)
}

/**
 * Construit un nom de PJ sûr à transmettre au CRM : on ne propage jamais le nom
 * brut de l'utilisateur (défense en profondeur contre un éventuel XSS stocké /
 * path-traversal côté back-office). On garde une base lisible (accents décomposés
 * puis réduits à l'ASCII, charset restreint, bornée) + un hash de contenu court
 * (unicité entre deux « devis.pdf » + déduplication des doublons). L'extension est
 * celle déjà validée par `ALLOWED_FILE_EXT`, pas celle dérivée du nom brut.
 */
function buildAttachmentName(originalName: string, ext: string, contentHash: string): string {
  const base =
    originalName
      .replace(/\.[^.]*$/, '') // retire l'extension d'origine
      .normalize('NFKD') // décompose les accents (é → e + diacritique)
      .replace(/[^a-zA-Z0-9 _.-]+/g, '') // ne garde qu'un charset sûr (diacritiques inclus → strippés)
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-.]+|[-.]+$/g, '')
      .slice(0, 80) || 'piece-jointe'
  return `${base}-${contentHash}.${ext}`
}

interface DevisPayload {
  societe?: unknown
  nom?: unknown
  email?: unknown
  telephone?: unknown
  description?: unknown
  quantite?: unknown
  dateLivraison?: unknown
  cpVille?: unknown
  support?: unknown
  productRef?: unknown
  attribution?: unknown // attribution first-touch (UTM / référent) capturée côté client
  source?: unknown
  files?: unknown
  website?: unknown // honeypot
  turnstileToken?: unknown // jeton Cloudflare Turnstile
}

/** Normalise une valeur en chaîne non vide bornée (sinon undefined). */
function str(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  return t ? t.slice(0, max) : undefined
}

/**
 * Validation d'email alignée sur le contrat de l'API (format `local@domaine.tld`).
 * Le navigateur (input type="email") est plus permissif : sans ce filtre, une
 * adresse comme « x@gmail » (point oublié) passerait côté client puis serait
 * rejetée (422) par l'API → lead perdu avec un message d'erreur opaque.
 */
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

/**
 * Le formulaire collecte un seul champ « CP + Ville » (ex. « 76690 Saint-Georges »).
 * L'API attend `cp` et `ville` séparés : on découpe au mieux (chiffres de tête = CP,
 * reste = ville). Sans code postal détectable, tout part dans `ville`.
 */
function splitCpVille(s: string): { cp?: string; ville?: string } {
  const m = s.match(/^\s*(\d{4,5})\s+(.+)$/)
  if (m) return { cp: m[1], ville: m[2].trim() }
  return { ville: s }
}

/**
 * Date du `<input type="date">` (ISO `AAAA-MM-JJ`) → `JJ/MM/AAAA` pour l'affichage ERP
 * (le champ `livraison` est rendu en clair dans la fiche). Toute autre forme est
 * renvoyée inchangée — le champ reste libre côté API.
 */
function frDate(s: string): string {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s
}

// Champs d'attribution natifs du schéma LeadInput (provenance marketing). On les
// reprend depuis le sous-objet `utm` capté en first-touch côté client (BaseLayout →
// localStorage `kf_attrib`). `gbraid`/`wbraid` = identifiants de clic Google récents
// (servis quand `gclid` est indisponible, ex. consentement restreint).
const ATTRIB_UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'gbraid',
  'wbraid',
] as const

/**
 * Convertit la date d'attribution (`AAAA-MM-JJ` posée par BaseLayout, ou tout ISO /
 * epoch déjà numérique) en timestamp Unix en secondes (entier) attendu par le champ
 * `attr_last_ts`. Toute valeur inexploitable → undefined (champ simplement omis).
 */
function toUnixTs(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.floor(v)
  if (typeof v !== 'string') return undefined
  const ms = Date.parse(v)
  return Number.isNaN(ms) ? undefined : Math.floor(ms / 1000)
}

/**
 * Mappe l'attribution first-touch (`{ utm, referrer, landing, ts }`, captée côté client
 * et relayée dans le body) vers les champs dédiés de l'API Leads. Tout est optionnel et
 * borné : une attribution absente ou malformée n'ajoute simplement rien au payload.
 * `fbclid` (capté par le client) n'a pas de champ côté API → volontairement ignoré.
 */
function mapAttribution(raw: unknown, payload: Record<string, unknown>): void {
  if (!raw || typeof raw !== 'object') return
  const a = raw as { utm?: unknown; referrer?: unknown; landing?: unknown; ts?: unknown }
  const utm = a.utm && typeof a.utm === 'object' ? (a.utm as Record<string, unknown>) : {}
  for (const k of ATTRIB_UTM_KEYS) {
    const v = str(utm[k], 200)
    if (v) payload[k] = v
  }
  const referrer = str(a.referrer, 300)
  if (referrer) payload.referrer = referrer
  const landing = str(a.landing, 300)
  if (landing) payload.landing_url = landing
  const ts = toUnixTs(a.ts)
  if (ts !== undefined) payload.attr_last_ts = ts
}

export const POST: APIRoute = async ({ request }) => {
  // 0. Garde-fou de configuration.
  if (!KONTFEEL_API_KEY) {
    console.error('[lead] KONTFEEL_API_KEY manquant côté serveur')
    return json({ error: 'Réception des leads non configurée.' }, 500)
  }

  // 0bis. Rate-limit de débit (M3) — avant le parse du body / l'appel CRM.
  const rl = await rateLimit('lead', request)
  if (!rl.allowed) {
    return new Response(
      JSON.stringify({ error: 'Trop de requêtes. Réessayez dans quelques instants.' }),
      { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': String(rl.retryAfterSec) } },
    )
  }

  const body = (await request.json().catch(() => null)) as DevisPayload | null
  if (!body || typeof body !== 'object') {
    return json({ error: 'Requête invalide.' }, 400)
  }

  // 1. Honeypot (défense en profondeur — le client filtre déjà). Si rempli :
  //    on simule un succès sans rien transmettre à l'API (on ne renseigne pas le bot).
  if (str(body.website, 200)) {
    return json({ ok: true }, 200)
  }

  // 1bis. Cloudflare Turnstile. Vérifié seulement si le secret est configuré
  //   (sinon fail-open). Un jeton est à usage unique et expire (~5 min).
  if (isTurnstileConfigured()) {
    const token = str(body.turnstileToken, 4000)
    if (!token) {
      return json(
        { error: 'Vérification anti-robot manquante. Rechargez la page et réessayez.' },
        403,
      )
    }
    if (!(await verifyTurnstile(token, clientIpFrom(request)))) {
      return json(
        { error: 'Vérification anti-robot échouée. Rechargez la page et réessayez.' },
        403,
      )
    }
  }

  // 2. Sujet de la demande + produit (pré-rempli sur les fiches via productRef).
  const subject =
    str(body.productRef, 200) ?? str(body.support, 200) ?? 'Demande de devis'

  // 3. Quantité : on garde le texte brut (« 100 unités », « ~500 »…) tel quel,
  //    l'API a un champ libre `quantites`.
  const quantites = str(body.quantite, 120)

  // 4. Message (brief projet) : uniquement la description saisie. L'ERP affiche le
  //    message sur UNE seule ligne (sauts de ligne écrasés) → on remplace les retours
  //    à la ligne internes par « - » pour rester lisible. L'attribution (UTM / référent
  //    / page d'entrée), captée côté client, est portée par les champs dédiés de l'API
  //    (cf. mapAttribution, étape 6bis) → pas de bloc « Provenance » dans le message.
  //    La date de livraison part dans le champ dédié `livraison` (cf. étape 6).
  const description = str(body.description, 4000)
  const message = description ? description.replace(/\s*\n+\s*/g, ' - ') : undefined

  // 5. Fichiers (déjà uploadés en Vercel Blob côté client → on récupère les URLs ;
  //    ils sont ré-envoyés à l'API en multipart après création du lead).
  const rawFiles = Array.isArray(body.files) ? body.files : []
  const fichiers = rawFiles
    .map((f) => ({
      name: str((f as { name?: unknown })?.name, 200),
      url: str((f as { url?: unknown })?.url, 2000),
    }))
    .filter((f): f is { name: string; url: string } => Boolean(f.name && f.url))
    .slice(0, MAX_FILES)

  // 6. Payload conforme au schéma LeadInput de l'API (champs whitelistés).
  const leadPayload: Record<string, unknown> = {
    objet: subject,
  }
  const societe = str(body.societe, 200)
  if (societe) leadPayload.societe = societe
  const nom = str(body.nom, 120) // « Nom complet » du formulaire → champ nom (l'API accepte nom seul)
  if (nom) leadPayload.nom = nom
  const email = str(body.email, 200)
  if (email && !isValidEmail(email)) {
    return json({ error: 'Adresse email invalide.', field: 'email' }, 422)
  }
  if (email) leadPayload.email = email
  const telephone = str(body.telephone, 40)
  if (telephone) leadPayload.telephone = telephone
  if (message) leadPayload.message = message
  const produit = str(body.productRef, 200) ?? str(body.support, 200)
  if (produit) leadPayload.produit = produit
  if (quantites) leadPayload.quantites = quantites
  const cpVille = str(body.cpVille, 200)
  if (cpVille) {
    const { cp, ville } = splitCpVille(cpVille)
    if (cp) leadPayload.cp = cp
    if (ville) leadPayload.ville = ville
  }
  // Date de livraison souhaitée → champ dédié `livraison` (rendu en « INTÉRESSÉ PAR »
  // dans l'ERP, ex. « 01/09/2026 »).
  const dateLivraison = str(body.dateLivraison, 40)
  if (dateLivraison) leadPayload.livraison = frDate(dateLivraison)

  // 6bis. Attribution marketing (first-touch) → champs natifs de l'API (utm_*, gclid,
  //   gbraid, wbraid, referrer, landing_url, attr_last_ts). Captée côté client et
  //   relayée dans body.attribution ; portée par les champs dédiés plutôt que noyée
  //   dans le message.
  mapAttribution(body.attribution, leadPayload)

  // L'API exige au moins un de email/telephone/nom/societe. Le formulaire les rend
  // tous requis, mais on évite un aller-retour 422 inutile en cas d'appel direct.
  if (!email && !telephone && !nom && !societe) {
    return json({ error: 'Renseignez au moins un moyen de contact.' }, 422)
  }

  // 8. Création du lead. La clé ne quitte jamais le serveur.
  let idLead: number
  try {
    const res = await fetch(LEADS_CREATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-API-Key': KONTFEEL_API_KEY,
      },
      body: JSON.stringify(leadPayload),
    })
    if (!res.ok) {
      // Pas de PII dans les logs : on ne journalise que le statut renvoyé par l'API.
      console.error('[lead] l’API a refusé la demande — statut', res.status)
      // 422 = validation côté API (l'email est déjà pré-validé ici, mais on relaie
      // un retour exploitable plutôt qu'une erreur générique « réessayer plus tard »).
      if (res.status === 422) {
        return json(
          { error: 'Certaines informations semblent invalides. Vérifiez votre adresse email.', field: 'email' },
          422,
        )
      }
      // 401/403 = problème de clé/scope → côté serveur, pas la faute de l'internaute.
      return json({ error: 'Envoi impossible pour le moment.' }, 502)
    }
    const data = (await res.json().catch(() => null)) as { data?: { id_lead?: number } } | null
    const parsed = data?.data?.id_lead
    if (typeof parsed !== 'number') {
      console.error('[lead] réponse API sans id_lead exploitable')
      return json({ error: 'Envoi impossible pour le moment.' }, 502)
    }
    idLead = parsed
  } catch (err: any) {
    console.error('[lead] erreur réseau vers l’API :', err?.message ?? 'inconnue')
    return json({ error: 'Envoi impossible pour le moment.' }, 502)
  }

  // 9. Pièces jointes : un appel multipart par fichier (cf. API). Le lead est déjà
  //    créé → un échec sur une PJ ne doit PAS faire échouer la demande (on logge et
  //    on continue : mieux vaut un lead sans PJ qu'un lead perdu).
  if (fichiers.length > 0) {
    const results = await Promise.allSettled(
      fichiers.map((f) => attachFile(idLead, f, KONTFEEL_API_KEY)),
    )
    const failed = results.filter((r) => r.status === 'rejected' || r.value === false).length
    if (failed > 0) {
      console.error(`[lead] ${failed}/${fichiers.length} pièce(s) jointe(s) non transmise(s) au lead`, idLead)
    }
  }

  return json({ ok: true }, 200)
}

/**
 * Récupère un fichier depuis son URL Vercel Blob et le ré-envoie en multipart à
 * l'API Leads (`/leads/v1/leads/{id}/fichiers`). Revalide hôte (allowlist anti-SSRF) +
 * format + taille (l'upload Blob les garantit déjà, mais on ne fait pas confiance à
 * l'entrée par principe). Renvoie true si l'API a accepté la pièce jointe.
 */
async function attachFile(
  idLead: number,
  file: { name: string; url: string },
  apiKey: string,
): Promise<boolean> {
  const ext = file.name.split('.').pop()?.toLowerCase()
  if (!ext || !ALLOWED_FILE_EXT.has(ext)) return false

  // Anti-SSRF : ne récupérer que des fichiers hébergés sur le Vercel Blob store.
  if (!isAllowedBlobUrl(file.url)) return false

  // `redirect: 'manual'` ferme le résidu SSRF par redirection : l'allowlist ne valide
  // que l'URL initiale ; sans ça, `fetch` suivrait un 30x vers un hôte non re-validé.
  // Les blobs publics sont servis en 200 direct → une 3xx (status 0, !ok) fait
  // simplement échouer la PJ (non bloquant), elle ne suit aucune redirection.
  const blobRes = await fetch(file.url, { redirect: 'manual' })
  if (!blobRes.ok) return false
  const blob = await blobRes.blob()
  if (blob.size === 0 || blob.size > MAX_FILE_BYTES) return false

  // Nom de PJ assaini + hash de contenu (cf. buildAttachmentName) : on ne transmet
  // jamais le nom brut de l'utilisateur au CRM.
  const contentHash = createHash('sha256')
    .update(Buffer.from(await blob.arrayBuffer()))
    .digest('hex')
    .slice(0, 8)
  const safeName = buildAttachmentName(file.name, ext, contentHash)

  const form = new FormData()
  form.append('fichier', blob, safeName)

  const up = await fetch(leadFilesUrl(idLead), {
    method: 'POST',
    headers: { 'X-API-Key': apiKey }, // pas de Content-Type : fetch pose le boundary multipart
    body: form,
  })
  return up.ok
}

function json(payload: unknown, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}
