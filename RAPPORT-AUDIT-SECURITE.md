# Rapport d'audit de sécurité applicative - NewKF V1 (06-2026)

| | |
|---|---|
| **Application** | Kontfeel - site PLV (Astro + Vercel + Stripe Checkout) |
| **Dépôt audité** | github.com/aldokuritsu/newkf-v1-06-2026 |
| **Backend contenu** | aldokuritsu/NewKF2026-3 (Sveltia CMS, backend GitHub) |
| **URL testée** | https://newkf2026-3.vercel.app (domaine staging Vercel) |
| **Date** | 2026-06-26 |
| **Périmètre** | Statique (code + historique git) + dynamique (runtime prod, read-only) |
| **Méthode** | Revue manuelle, vérification adversariale multi-agents, scanners (gitleaks, trivy, snyk, npm audit), requêtes HTTP non destructives |

---

## 1. Résumé exécutif

### Note globale : **B** (bon socle, durcissement requis avant mise en production sur le domaine final)

Le socle de sécurité est **mature et au-dessus de la moyenne** pour ce type de projet : aucun secret en clair (historique git inclus), dépendances saines, en-têtes de sécurité corrects en production, et surtout **le cœur paiement est correctement conçu** (prix recalculés côté serveur, aucune confiance au montant client, pas de fulfillment déclenché par la redirection). Plusieurs défenses témoignent d'une vraie culture sécurité : allowlist anti-SSRF sur les pièces jointes, hachage scrypt + comparaisons à temps constant pour l'admin, sessions signées HMAC, Markdown assaini via DOMPurify.

Le risque résiduel est **entièrement de niveau MOYEN ou inférieur** et concerne le durcissement : un endpoint d'upload exploitable de façon anonyme (démontré en conditions réelles), une incohérence d'échappement ouvrant un XSS stocké, l'absence de limitation de débit, et une CSP affaiblie par `unsafe-inline`.

### Répartition des findings

| Sévérité | Nombre |
|----------|--------|
| CRITIQUE | 0 |
| ÉLEVÉ | 0 |
| MOYEN | 5 |
| FAIBLE | 8 |
| INFO | 6 |
| **Total** | **19** |

### Top 3 des risques

1. **[M2] Endpoint `/api/upload` non authentifié** - démontré en production : une requête anonyme obtient un token d'upload Vercel Blob valide. Permet l'abus de stockage et l'hébergement de fichiers (PDF/images, ex. phishing) sur un domaine de confiance Vercel. Plafonné par l'allowlist de type + 10 Mo + suffixe aléatoire, mais sans aucune barrière d'accès ni rate-limit.
2. **[M1] XSS stocké via JSON-LD non échappé** - `FAQBlock.astro` et `Breadcrumb.astro` injectent du contenu CMS dans un bloc `<script type="application/ld+json">` sans échapper `<`, alors que le composant `JsonLd.astro` le fait correctement. Un contenu contenant `</script><script>...` exécute du JavaScript chez tous les visiteurs.
3. **[M3 + M4] Absence de rate-limiting et anti-brute-force admin contournable** - aucune limitation de débit sur les 4 routes SSR ; le verrou admin (3 essais / 15 min) repose sur un compteur mémoire par-instance et un cookie détenu par le client, contournable.

### Constats positifs (à préserver)

- **Secrets** : 0 fuite sur l'historique git complet (gitleaks), 0 secret dans le bundle client (build local + assets live), aucun secret non-`PUBLIC_` référencé côté client.
- **Paiement** : impossible de manipuler un prix (recalcul serveur autoritaire, vérifié au runtime) ; pas de fulfillment sur `success_url`.
- **En-têtes** : CSP, HSTS (avec `preload`), `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy tous servis correctement.
- **Admin** : la garde SSR est active en production (le court-circuit dev `import.meta.env.DEV` ne fuit pas) ; le formulaire de login est servi aux non-authentifiés, pas le CMS.
- **Dépendances** : snyk OK (0/506), trivy 0 vuln/secret/misconfig, npm audit 3 `low` toutes liées à un avis esbuild **non atteignable en production**.

---

## 1bis. Statut des correctifs (mise à jour 2026-06-26)

Les **quick wins** ont été appliqués et validés par un build de production réussi (`npm run build`, exit 0). La neutralisation XSS de M1 a été prouvée fonctionnellement : le payload `</script><script>alert(document.cookie)</script>` devient inerte (`</script><script>...`), sur les 782 pages émettant du JSON-LD. **M2 (upload anonyme, Turnstile requis) et M3 (absence de rate-limiting) ont également été corrigés.** Après ces correctifs, le risque résiduel se concentre sur les chantiers MOYEN restants (M4 et M5).

| ID | Sévérité | Statut | Détail du correctif |
|----|----------|--------|---------------------|
| M1 | MOYEN | ✅ Corrigé | `JsonLd.astro` durci (échappe `<`, `>`, `&`) ; `FAQBlock.astro` et `Breadcrumb.astro` routés via `<JsonLd>` (plus aucun `JSON.stringify` brut en ld+json). |
| L1 | FAIBLE | ✅ Corrigé | `integrity="sha384-f6B8ZEIij..."` (SRI) ajouté au script Sveltia. ⚠️ à smoke-tester dans l'admin (un hash erroné bloquerait le CMS). |
| L2 | FAIBLE | ✅ Corrigé | Messages génériques au client (checkout / upload / success) ; détail réservé aux logs serveur. |
| L3 | FAIBLE | ✅ Corrigé | `customAssetUrl` validé via `hostname.endsWith('.public.blob.vercel-storage.com')` (helper `isAllowedBlobUrl`). |
| L4 | FAIBLE | ✅ Corrigé | `success.astro` n'affiche la confirmation que si `payment_status === 'paid'`. |
| L5 | FAIBLE | ✅ Corrigé | `auth.ts` évalue les deux contrôles sans court-circuit `&&` (scrypt exécuté systématiquement). |
| L8 | FAIBLE | ✅ Corrigé | `DevisForm` construit la liste de fichiers via l'API DOM (`textContent`), plus d'`innerHTML`. |
| I4 | INFO | ✅ Corrigé | Liens `/test-stripe` morts repointés vers `/` ; retirés du sitemap (`astro.config.mjs`) et de `robots.txt`. |
| I6 | INFO | ✅ Corrigé | `robots.txt` nettoyé des directives WordPress héritées. |
| I5 | INFO | ⏳ Différé (manuel) | Entrées NFD de `vercel.json` : édition programmatique risquée (octets de combinaison Unicode) ; runtime déjà sans boucle. À retirer manuellement. |
| M2 | MOYEN | ✅ Corrigé | Turnstile requis dans `onBeforeGenerateToken` (upload anonyme sans jeton → 400). Lib serveur partagée `src/lib/turnstile.ts` + helper client `src/lib/turnstile-client.ts` (mint d'un jeton par fichier). Fail-open si Turnstile non configuré. ⚠️ smoke-test des 2 flux d'upload (devis + achat) à faire après déploiement. |
| M3 | MOYEN | ✅ Corrigé | Rate-limit best-effort en mémoire (`src/lib/rate-limit.ts`, fenêtre glissante, store pluggable pour upgrade KV) sur 5 routes SSR (checkout/lead/upload/auth/success). Clé = IP de confiance Vercel (`x-real-ip`, jamais le `x-forwarded-for` brut). 429 + Retry-After ; auth en 303 `?e=slow`. Conçu + vérifié par 2 workflows (design + adversarial), testé au runtime (24 assertions). Reste best-effort multi-instance → durcissement strict = upgrade KV (interface prête). |
| M4 | MOYEN | ⬜ Chantier | Compteur anti-brute-force sur store partagé, indépendant du cookie. |
| M5 | MOYEN | ⬜ Chantier | CSP sans `unsafe-inline` (nonces/hash) + auto-hébergement Sveltia. |
| L6 | FAIBLE | ⬜ Chantier | Assainir le `set:html` de HTML brut (DOMPurify). |
| L7 | FAIBLE | ⬜ Chantier | Turnstile fail-closed (anti-bot actif en prod au moment de l'audit). |
| I2 | INFO | ⛳ Go-live | **Non appliqué volontairement** : domaine staging + canonical désactivé sont délibérés pour l'audit pré-lancement. À traiter à la bascule `kontfeel.fr`. |
| I3 | INFO | ⛳ Décision | Bump majeur Astro 7 - à planifier. |

**Fichiers modifiés (12)** : `src/components/JsonLd.astro`, `src/components/blocks/FAQBlock.astro`, `src/components/Breadcrumb.astro`, `src/pages/api/checkout.ts`, `src/pages/api/upload.ts`, `src/pages/success.astro`, `src/pages/cancel.astro`, `src/pages/studio-25ddcc5e09/auth.ts`, `src/pages/studio-25ddcc5e09/index.astro`, `src/components/DevisForm.astro`, `astro.config.mjs`, `public/robots.txt`.

---

## 2. Surface d'attaque (reconnaissance - Phase 0)

### Stack vérifié

| Élément | Valeur constatée |
|---|---|
| Mode de sortie Astro | `output: 'static'` + adaptateur `@astrojs/vercel` = **hybride** (statique par défaut, SSR opt-in par route via `prerender = false`) |
| Astro / @astrojs/vercel / stripe | 6.4.6 / 10.0.6 / 22.1.1 |
| Runtime Node | `>= 22.12.0`, `.nvmrc = 22` (LTS, non EOL) |
| Middleware | **Absent** (`src/middleware.ts` n'existe pas) : pas de contrôle centralisé ; en-têtes via `vercel.json`, auth par-route |
| Domaine `site` | `newkf2026-3.vercel.app` (staging ; commentaire interne : remettre `kontfeel.fr` avant prod) |

### Routes SSR (la vraie surface d'attaque - `prerender = false`)

| Route | Fichier | Entrée externe | Intégration tierce |
|---|---|---|---|
| `POST /api/checkout` | `src/pages/api/checkout.ts` | body JSON client | Stripe (création de session) |
| `POST /api/lead` | `src/pages/api/lead.ts` | formulaire devis + fichiers | API REST `api.kontfeel.fr`, Cloudflare Turnstile |
| `POST /api/upload` | `src/pages/api/upload.ts` | fichier client | Vercel Blob (client upload) |
| `POST /studio-25ddcc5e09/auth` | `src/pages/studio-25ddcc5e09/auth.ts` | login admin | Auth maison (scrypt + HMAC) |
| `GET /studio-25ddcc5e09/logout` | `src/pages/studio-25ddcc5e09/logout.ts` | cookie | Session |
| `GET /studio-25ddcc5e09/` | `src/pages/studio-25ddcc5e09/index.astro` | cookie session | Sveltia CMS (CDN unpkg + backend GitHub) |
| `GET /success` | `src/pages/success.astro` | query `session_id` | Stripe (lecture de session, affichage) |

### Matrice des variables d'environnement

| Variable | Portée | Sensibilité |
|---|---|---|
| `STRIPE_SECRET_KEY` | serveur | Critique |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | client | Faible (publishable ; en pratique non utilisée - checkout 100% redirigé) |
| `KONTFEEL_API_KEY` | serveur | Élevée (X-API-Key externe) |
| `TURNSTILE_SECRET_KEY` | serveur | Élevée |
| `PUBLIC_TURNSTILE_SITE_KEY` | client | Faible (site key, publique par conception) |
| `ADMIN_PASSWORD_HASH` | serveur | Élevée (hash scrypt) |
| `SESSION_SECRET` | serveur | Élevée (signature des cookies) |
| `ADMIN_USERNAME` | serveur | Moyenne |
| `PUBLIC_SITE_URL` / `KONTFEEL_API_BASE` | client / serveur | Faible |

### Points d'intégration tiers

Stripe Checkout (redirection vers page hébergée) - API Leads `api.kontfeel.fr` (serveur-à-serveur) - Cloudflare Turnstile - Sveltia CMS via `unpkg.com` (backend GitHub) - Vercel Blob.

### Modèle de fulfillment

Biens physiques (PLV). **Aucun webhook Stripe** : le paiement est collecté par Stripe ; `success.astro` ne fait qu'**afficher** les détails de la session. Il n'existe donc pas de logique de livraison/crédit automatisée à contourner (l'absence de webhook est cohérente, ce n'est pas un défaut).

---

## 3. Findings détaillés (triés par sévérité)

> Échelle de confiance : **confirmé** (prouvé dans le code et/ou au runtime) / **probable** / **à vérifier**.

---

### MOYEN

---

#### M1 - XSS stocké via JSON-LD non échappé (incohérence d'échappement)

- **Sévérité** : MOYEN | **Confiance** : confirmé (repro Node)
- **Localisation** : `src/components/blocks/FAQBlock.astro:68` ; `src/components/Breadcrumb.astro:43` (contre-exemple sûr : `src/components/JsonLd.astro:11`)

**Impact.** Un champ de contenu CMS (question/réponse FAQ, libellé de fil d'Ariane, titre de page) contenant la séquence `</script><script>...</script>` ferme prématurément le bloc `<script type="application/ld+json">` et fait exécuter du JavaScript arbitraire dans le navigateur de **tous les visiteurs** des pages concernées (vol de session, exfiltration de cookies, défacement, redirection). Le payload est persistant (stocké dans les fichiers de contenu du dépôt) donc rejoué à chaque visite. Frontière de confiance : contenu édité via Sveltia CMS ou contribution mergée par PR. La CSP n'aide pas (cf. M5, `unsafe-inline`).

**Preuve.** `FAQBlock.astro:68` émet `<script type="application/ld+json" set:html={JSON.stringify(schemaFaq)} />` - `JSON.stringify` brut, **sans** `.replace(/</g, ...)`. `schemaFaq` injecte `item.question` / `item.answer` (widgets `string`/`text`, texte brut non assaini). `Breadcrumb.astro:43` : même schéma avec `c.label` (libellés CMS). `set:html` d'Astro n'échappe rien. À l'inverse, `JsonLd.astro:11` applique `JSON.stringify(schema).replace(/</g, '<')` (commentaire explicite : « les champs proviennent de contenu importé, prudence »). L'incohérence est réelle, pas théorique : la défense existe et est documentée ailleurs dans la même base de code.

**Remédiation.** Router tous les blocs `ld+json` par le composant `JsonLd` qui centralise déjà l'échappement, plutôt que d'appeler `JSON.stringify` brut :

```astro
---
// FAQBlock.astro - remplacer la ligne 68
import JsonLd from '../JsonLd.astro'
---
<JsonLd schema={schemaFaq} />
```

Durcir au passage l'échappement central de `JsonLd.astro` pour couvrir aussi `>` et `&` (neutralise `<!--`/`-->` et toute ambiguïté de parsing) :

```js
JSON.stringify(schema)
  .replace(/</g, '<')
  .replace(/>/g, '>')
  .replace(/&/g, '&')
```

---

#### M2 - Endpoint `/api/upload` non authentifié (mint de token anonyme - démontré live)

- **Sévérité** : MOYEN | **Confiance** : confirmé (code + runtime)
- **Statut : ✅ Corrigé (2026-06-26)** - `onBeforeGenerateToken` exige désormais un jeton Cloudflare Turnstile valide (vérifié côté serveur via `src/lib/turnstile.ts`, partagé avec `/api/lead`). Le client mint un jeton par fichier (`src/lib/turnstile-client.ts`, mode execute invisible) et le transmet via `clientPayload`. Un appel anonyme sans jeton (l'attaque démontrée) est rejeté en 400. Politique fail-open si Turnstile non configuré (cohérente avec `/api/lead`). L'upload du visuel étant optionnel, un échec Turnstile ne bloque jamais l'achat ni l'envoi du devis. ⚠️ Smoke-test des deux flux à effectuer après déploiement.
- **Localisation** : `src/pages/api/upload.ts:6-21`

**Impact.** Le handler `handleUpload` de `@vercel/blob` implémente le flux « client upload » : un appelant POST un corps `blob.generate-client-token`, le serveur appelle `onBeforeGenerateToken` qui **ne vérifie ni session, ni clé d'API, ni Turnstile**, et renvoie un token d'upload signé. L'attaquant utilise ce token pour pousser directement des fichiers vers le store Vercel Blob (`access: 'public'`), hébergés sur `*.public.blob.vercel-storage.com` (domaine de confiance). Scénario : boucle de mint de tokens + push de PDF/images de ~10 Mo -> gonflement du coût stockage/bande passante Vercel et hébergement de contenu (ex. PDF de phishing) sur un domaine légitime. Plafonné par : `allowedContentTypes` (image/jpeg|png|webp, application/pdf), `maximumSizeInBytes` 10 Mo, `addRandomSuffix` (pas d'écrasement, URL non devinable). Pas de RCE, pas d'exfiltration ; abus = coût + hébergement de contenu.

**Preuve (runtime).** `POST https://newkf2026-3.vercel.app/api/upload` avec le corps `{"type":"blob.generate-client-token","payload":{"pathname":"audit-probe.pdf","callbackUrl":".../api/upload",...}}`, **sans aucune authentification**, renvoie **HTTP 200** + `{"type":"blob.generate-client-token","clientToken":"<token valide>"}`. (Token minté une seule fois, rédigé, jamais réutilisé pour un upload réel.) Code : `upload.ts:6` ne destructure que `request` (aucun `locals`/cookies) ; `upload.ts:13-17` : `onBeforeGenerateToken: async () => ({ ... })` sans aucun contrôle d'accès.

**Remédiation.** Exiger une preuve anti-bot et/ou une limitation avant de générer le token. Réutiliser le Turnstile déjà en place : faire valider un jeton Turnstile (transmis dans le `clientPayload`) côté `onBeforeGenerateToken`, et/ou limiter par IP.

```ts
onBeforeGenerateToken: async (pathname, clientPayload) => {
  const ok = await verifyTurnstile(JSON.parse(clientPayload ?? '{}').turnstileToken)
  if (!ok) throw new Error('Anti-bot requis')   // -> handleUpload renvoie 400
  return { allowedContentTypes: [...], maximumSizeInBytes: 10*1024*1024, addRandomSuffix: true }
}
```

À défaut d'anti-bot sur l'upload (UX), poser au minimum un rate-limit par IP (cf. M3) et une politique de rétention/quota sur le store Blob.

---

#### M3 - Absence de limitation de débit (rate-limiting) sur les endpoints sensibles

- **Sévérité** : MOYEN | **Confiance** : confirmé
- **Statut : ✅ Corrigé (2026-06-26)** - nouveau limiteur `src/lib/rate-limit.ts` (fenêtre glissante en mémoire, store pluggable pour un futur KV/Upstash, fail-open), appliqué en tête de 5 routes SSR : checkout (10/60s), lead (5/60s), upload (40/60s, > MAX_FILES), auth (20/60s en 303 `?e=slow`, distinct du verrou credential), success (30/60s). Clé = IP de confiance Vercel `x-real-ip` (jamais le `x-forwarded-for` brut spoofable, cf. M4). Réponse 429 + `Retry-After`. Architecture choisie via un workflow de design (3 propositions + synthèse) puis durcie via un workflow de vérification adversariale (bypass/correction/régression/intégration → triage) ; 8 findings confirmés corrigés ; logique validée au runtime (24 assertions). **Limite assumée** : best-effort multi-instance (compteur non partagé entre instances serverless) → durcissement strict via upgrade KV (interface déjà prête).
- **Localisation** : `src/pages/api/checkout.ts` ; `src/pages/api/lead.ts` ; `src/pages/api/upload.ts` ; `src/pages/studio-25ddcc5e09/auth.ts` ; `src/pages/success.astro` (+ `src/lib/admin-auth.ts:107-164`)

**Impact.** Aucune des routes SSR n'a de limitation de débit applicative.
- `/api/checkout` : spam de création de sessions Stripe (quota API, coût, bruit dans le dashboard).
- `/api/lead` : spam de leads vers le CRM (mitigé en l'état par Turnstile actif, cf. L7 - mais Turnstile est fail-open).
- `/api/upload` : abus de stockage (cf. M2).
- `/studio-.../auth` : tentatives de brute-force ; le seul rempart est le compteur best-effort (contourné, cf. M4).

**Preuve.** Aucun appel à un limiteur dans ces fichiers ; pas de middleware (`src/middleware.ts` absent). Le seul mécanisme de comptage existe dans `admin-auth.ts` et n'est appliqué qu'au login admin.

**Remédiation.** Ajouter un limiteur partagé par IP (Vercel KV ou Upstash Ratelimit) en tête des 4 routes, par exemple 10 req/min/IP sur checkout/upload, plus strict sur auth. Un middleware Astro (`src/middleware.ts`) centraliserait proprement ce contrôle.

---

#### M4 - Verrou anti-brute-force admin contournable

- **Sévérité** : MOYEN | **Confiance** : confirmé
- **Localisation** : `src/lib/admin-auth.ts:100-105` (IP), `108-159` (compteur)

**Impact.** Le verrou « 3 essais / 15 min » repose sur deux sources, toutes deux contournables : (a) un compteur **mémoire par instance** serverless (non partagé entre instances Vercel) ; (b) un **cookie de tentatives signé mais détenu par le client**. De plus `getClientIp` prend le premier élément de `X-Forwarded-For` (spoofable). Un attaquant qui supprime le cookie `kf_admin_attempts` et fait varier `X-Forwarded-For` rend le quota inopérant. Le risque réel est plafonné par scrypt (hachage lent) et la route obscurcie. Limitation reconnue dans les commentaires du fichier.

**Preuve.** `admin-auth.ts:103` : `if (xff) return xff.split(',')[0].trim()`. `checkLimit` (l.134-145) : `const count = Math.max(mem.length, ck.length)` avec `mem` issu d'une `Map` en mémoire (l.108) et `ck` lu du cookie client. Effacer le cookie -> `ck.length = 0` ; instance fraîche -> `mem.length = 0`.

**Remédiation.** Brancher le compteur sur un store partagé (Vercel KV / Upstash) clé par IP **et** par username, indépendamment du cookie. Ne pas dériver l'IP du premier `X-Forwarded-For` (sur Vercel, utiliser l'en-tête de confiance plateforme). Optionnel : délai exponentiel.

---

#### M5 - CSP avec `'unsafe-inline'` dans `script-src` + CDN unpkg large

- **Sévérité** : MOYEN | **Confiance** : confirmé (statique + live)
- **Localisation** : `vercel.json:28`

**Impact.** La directive `script-src 'self' 'unsafe-inline' https://js.stripe.com https://unpkg.com https://challenges.cloudflare.com` (a) autorise l'exécution de scripts inline arbitraires (`'unsafe-inline'`, sans nonce/hash) - ce qui annule en grande partie la protection CSP contre le XSS, notamment M1/L8 ; (b) autorise le chargement de **n'importe quel** package depuis `unpkg.com` (registre npm entier). Le reste du profil CSP est bon (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action` restreint) ; `script-src` est le maillon faible.

**Preuve.** `vercel.json:28` (confirmé identique sur la réponse live de la home). `'unsafe-inline'` est imposé par ~11 scripts `is:inline` (ex. `ProductBuyBlock.astro` `define:vars`, `studio/index.astro:39`).

**Remédiation.** Remplacer `'unsafe-inline'` par une stratégie nonce/hash (Astro supporte le hashing des scripts inline) ou externaliser les scripts en `'self'`. Auto-héberger le bundle Sveltia (cf. L1) pour retirer `https://unpkg.com` de `script-src`. Ajouter `report-to`/`report-uri` pour détecter les violations.

---

### FAIBLE

---

#### L1 - Sveltia CMS chargé depuis unpkg sans SRI (Subresource Integrity)

- **Sévérité** : FAIBLE (rayon d'impact rendant MOYEN défendable) | **Confiance** : confirmé
- **Localisation** : `src/pages/studio-25ddcc5e09/index.astro:39`

**Impact.** `<script src="https://unpkg.com/@sveltia/cms@0.158.1/dist/sveltia-cms.js">` sans attribut `integrity`. Version épinglée (bon point), mais une compromission d'unpkg ou du paquet exécuterait du JS arbitraire dans le contexte admin, qui dispose d'un accès en écriture au backend GitHub (`aldokuritsu/NewKF2026-3`) via la session CMS -> prise de contrôle du dépôt de contenu. Risque supply-chain hypothétique (dépend d'un tiers), d'où FAIBLE, mais blast radius élevé.

**Preuve.** `index.astro:39` ; `grep -rn "integrity" src/` = 0 résultat.

**Remédiation.** Ajouter `integrity="sha384-..."` (hash du bundle pinné) + `crossorigin="anonymous"` (déjà présent), ou idéalement auto-héberger le bundle sous `'self'`.

---

#### L2 - Fuite du message d'erreur interne vers le client

- **Sévérité** : FAIBLE | **Confiance** : confirmé (statique ; chemin 500 non déclenché en prod)
- **Localisation** : `src/pages/api/checkout.ts:129` ; `src/pages/success.astro:19,47` ; `src/pages/api/upload.ts:29`

**Impact.** Ces routes renvoient `err?.message` au client (détails Stripe/internes : info disclosure). Faible car pas de stack trace, mais peut révéler des détails d'implémentation. À l'inverse, `lead.ts` renvoie correctement des messages génériques et ne logge pas de PII.

**Preuve.** `checkout.ts:129` : `return jsonError(err?.message ?? 'Unknown error', 500)`. Au runtime, les chemins de **validation** restent propres (body vide -> 400 « Panier vide... » ; slug inexistant -> 404 « Produit introuvable ») ; le chemin 500 n'a pas été déclenché (exigerait de forcer une erreur Stripe interne).

**Remédiation.** Message générique au client, détail uniquement dans les logs serveur :

```ts
} catch (err) {
  console.error('[stripe checkout] error:', err)
  return jsonError('Une erreur est survenue, réessayez.', 500)  // pas err.message
}
```

---

#### L3 - Validation faible de `customAssetUrl` (substring au lieu de hostname)

- **Sévérité** : FAIBLE | **Confiance** : confirmé
- **Localisation** : `src/pages/api/checkout.ts:44-49` (sink : `src/pages/success.astro:85-86`)

**Impact.** `customAssetUrl` est validé par `it.customAssetUrl.includes('.blob.vercel-storage.com')` (sous-chaîne n'importe où dans l'URL), alors que `lead.ts:41-50` utilise un contrôle robuste `new URL().hostname.endsWith('.public.blob.vercel-storage.com')`. Une URL attaquant `https://evil.example/?x=.blob.vercel-storage.com` passe le test, est stockée dans les métadonnées Stripe et rendue en lien cliquable sur la page success. Impact faible (la page success n'est vue que par l'acheteur de cette session -> auto-phishing).

**Preuve.** `checkout.ts:45-47` : `typeof it?.customAssetUrl === 'string' && isValidHttpUrl(...) && it.customAssetUrl.includes('.blob.vercel-storage.com')`.

**Remédiation.** Aligner sur la logique de `lead.ts` :

```ts
function isAllowedBlobUrl(raw) {
  try { const u = new URL(raw)
    return u.protocol === 'https:' && u.hostname.toLowerCase().endsWith('.public.blob.vercel-storage.com')
  } catch { return false }
}
```

---

#### L4 - `success.astro` affiche les données de session sans contrôle de paiement ni d'accès

- **Sévérité** : FAIBLE | **Confiance** : confirmé
- **Localisation** : `src/pages/success.astro:7-92`

**Impact.** La page récupère et affiche n'importe quelle session via son `session_id` (email client = PII, montant), **sans** vérifier `payment_status === 'paid'` ni la propriété de la session. L'identifiant `cs_...` étant non devinable, l'IDOR est faible, mais quiconque détient l'ID (historique navigateur, Referer, lien partagé) voit la PII.

**Preuve.** `success.astro:12-17` : `retrieve(sessionId, ...)` sans gate ; affichage de l'email l.69-73, du statut l.61.

**Remédiation.** Vérifier `payment_status === 'paid'` avant l'affichage « confirmé » ; minimiser la PII rendue (éviter d'afficher l'email en clair).

---

#### L5 - Oracle temporel d'énumération du username admin

- **Sévérité** : FAIBLE | **Confiance** : confirmé
- **Localisation** : `src/pages/studio-25ddcc5e09/auth.ts:44` (commentaire trompeur l.43)

**Impact.** `verifyUsername(username) && verifyPassword(password)` : l'opérateur `&&` court-circuite. Si le username est faux, `verifyPassword` (scrypt, lent) n'est **pas** exécuté -> la réponse est sensiblement plus rapide, ce qui révèle si un username est valide. Le commentaire l.43 affirme « toujours les deux contrôles -> temps constant », ce qui est inexact. Exploitabilité faible (username probablement « admin », route obscurcie).

**Preuve.** `auth.ts:44` : `const ok = verifyUsername(username) && verifyPassword(password)`. `verifyUsername` (admin-auth.ts:80-82) est rapide ; `verifyPassword` (l.85-97) exécute `scryptSync`.

**Remédiation.** Évaluer toujours les deux contrôles avant de combiner (pas de court-circuit) :

```ts
const uOk = verifyUsername(username)
const pOk = verifyPassword(password)   // scrypt exécuté quoi qu'il arrive
const ok = uOk && pOk
```

---

#### L6 - `set:html` de HTML brut non assaini (contenu admin)

- **Sévérité** : FAIBLE | **Confiance** : probable
- **Localisation** : `src/layouts/ProductLayout.astro:150` ; `src/pages/realisations/[category].astro:58`

**Impact.** Du HTML brut (« repris de l'origine ») est rendu via `set:html` sans passer par DOMPurify. Frontière de confiance = contenu/admin (pas d'entrée utilisateur public). XSS stocké possible uniquement si le CMS est compromis ou via un admin malveillant. À noter : les blocs Markdown, eux, sont **correctement** assainis (`HeroBlock.astro:38`, `TextEditorialBlock.astro:21` enveloppent `marked` dans `DOMPurify.sanitize`).

**Remédiation.** Passer également ce HTML par `DOMPurify.sanitize(...)` (cohérence avec les blocs Markdown).

---

#### L7 - Cloudflare Turnstile en fail-open

- **Sévérité** : FAIBLE | **Confiance** : confirmé (mitigé en prod au moment du test)
- **Localisation** : `src/pages/api/lead.ts:149-164,334-355`

**Impact.** Si `TURNSTILE_SECRET_KEY` est absent, ou si `siteverify` renvoie un non-2xx / est injoignable, la vérification est **sautée** (fail-open, choix délibéré documenté pour ne pas perdre de leads pendant une panne CF). Combiné à M3 (pas de rate-limit), cela permettrait du spam de leads si CF est dégradé ou si le secret est retiré. **En prod au moment du test, l'anti-bot est actif (fail-closed)** : `POST /api/lead` sans jeton -> 403.

**Preuve.** `lead.ts:345-348` et `351-354` : `return true` (fail-open) sur HTTP non-2xx et sur exception réseau. Runtime : 403 « Vérification anti-robot manquante » sans jeton.

**Remédiation.** Si le secret est configuré, basculer en fail-closed (ou au moins limiter le débit pendant la fenêtre de panne). Mettre en cache court les verdicts pour absorber une indisponibilité CF sans ouvrir la vanne.

---

#### L8 - DOM self-XSS via nom de fichier dans `innerHTML`

- **Sévérité** : FAIBLE | **Confiance** : confirmé
- **Localisation** : `src/components/DevisForm.astro:493` (source : l.593)

**Impact.** `renderFilesList()` interpole le nom de fichier local de l'utilisateur (`f.name`) directement dans `innerHTML` sans échappement. Un nom comme `"><img src=x onerror=...>.pdf` (autorisé par les FS Linux/macOS) injecte un handler inline qui s'exécute (la CSP `unsafe-inline` ne bloque pas). Portée : **self-XSS** uniquement - `uploadedFiles` est en mémoire, alimenté par les fichiers que la victime choisit elle-même, rendu dans sa seule session ; aucun reflet vers un tiers (le serveur `lead.ts` assainit déjà le nom avant envoi au CRM). Pas de levier pour cibler autrui.

**Preuve.** `DevisForm.astro:489-496` : `li.innerHTML = \`<span>...</span> <a href="${f.url}" ...>${f.name}</a>\`` ; source l.593 : `uploadedFiles.push({ name: file.name, url: blob.url })`.

**Remédiation.** Construire le DOM par API plutôt que par concaténation :

```js
const a = document.createElement('a')
a.href = f.url; a.target = '_blank'; a.rel = 'noopener'
a.textContent = f.name                 // échappement automatique
li.append('📎 ', a)
```

---

### INFO

---

#### I1 - `config.yml` du CMS servi publiquement

- **Sévérité** : INFO | **Confiance** : confirmé (runtime)
- **Localisation** : `public/studio-25ddcc5e09/config.yml`

**Impact / Preuve.** `GET /studio-25ddcc5e09/config.yml` -> HTTP 200, `text/yaml`, 25 Ko : divulgue le backend GitHub (`repo: aldokuritsu/NewKF2026-3`, `branch: main`) et tout le modèle de contenu, et confirme l'emplacement de l'admin obscurci. Atténuations : `X-Robots-Tag: noindex` posé ; informations en grande partie publiques par conception ; aucun credential. La route admin est protégée indépendamment (la garde SSR couvre la page, pas le fichier statique homonyme).

**Remédiation.** Acceptable si l'obscurité de la route n'est pas considérée comme un contrôle de sécurité (elle ne devrait pas l'être). Sinon, servir `config.yml` via une route SSR gardée. **[DÉCISION HUMAINE]** : tolérance de cette divulgation.

---

#### I2 - Domaine staging public et indexable + canonical désactivé

- **Sévérité** : INFO | **Confiance** : confirmé (runtime)
- **Localisation** : `astro.config.mjs:27-32` ; `src/layouts/BaseLayout.astro:60-62`

**Impact / Preuve.** `site = 'https://newkf2026-3.vercel.app'` (domaine de pré-lancement) ; la home ne porte **aucun** `X-Robots-Tag` -> indexable ; `og:url` et le sitemap pointent sur le domaine staging ; la balise `<link rel="canonical">` est désactivée (commentaire « réactiver avant prod »). Risque SEO / fuite d'environnement de pré-lancement, pas un défaut d'exécution.

**Remédiation.** Checklist go-live : repasser `site` sur `kontfeel.fr`, réactiver le canonical, idéalement piloter ces valeurs par `PUBLIC_SITE_URL`. Si le staging doit rester en ligne, le protéger (Vercel Deployment Protection) ou le passer en `noindex`.

---

#### I3 - Avis esbuild (npm audit, 3 low) - non atteignable en production

- **Sévérité** : INFO | **Confiance** : confirmé
- **Localisation** : `package-lock.json` (esbuild 0.27.7, via `astro` et `@astrojs/vercel`)

**Impact / Preuve.** npm audit remonte 3 vulnérabilités `low`, toutes liées à esbuild : `GHSA-g7r4-m6w7-qqqr` (« arbitrary file read when running the development server on Windows »). **Dev-only**, non atteignable en prod statique/serverless (le serveur de dev esbuild n'y tourne pas). Le correctif `npm audit fix --force` impliquerait un passage `astro@7` (changement majeur).

**Remédiation.** Risque acceptable en l'état. **[DÉCISION HUMAINE]** : planifier (ou non) le bump majeur Astro 7 dans un cycle dédié.

---

#### I4 - Lien mort `/test-stripe` référencé en production

- **Sévérité** : INFO | **Confiance** : confirmé
- **Localisation** : `src/pages/success.astro:103` ; `src/pages/cancel.astro:24`

**Impact / Preuve.** Liens vers `/test-stripe`, page inexistante (aucun fichier), pourtant exclue du sitemap et de `robots.txt`. Nettoyage (lien 404).

**Remédiation.** Retirer les deux liens et les entrées d'exclusion devenues inutiles.

---

#### I5 - Redirections `vercel.json` NFD/NFC redondantes (config morte, pas de boucle)

- **Sévérité** : INFO | **Confiance** : confirmé (runtime)
- **Localisation** : `vercel.json:106-120` (entrées 0 et 2)

**Impact / Preuve.** Les entrées à `source` en Unicode décomposé (NFD) ne correspondent à aucune requête navigateur réelle (le navigateur envoie la forme percent-encodée, captée par les entrées `%CC%81`). Vérifié au runtime : l'URL précomposée (NFC) -> **200, 0 redirection** ; la variante `%CC%81` -> **1 seul 308** vers NFC. **Pas de boucle** (le risque théorique de `ERR_TOO_MANY_REDIRECTS` n'est pas réalisé). Simple redondance à nettoyer.

**Remédiation.** Supprimer les entrées NFD littérales (lignes 107-110 et 117-120) ; conserver les variantes percent-encodées.

---

#### I6 - `robots.txt` : directives WordPress héritées

- **Sévérité** : INFO | **Confiance** : confirmé
- **Localisation** : `public/robots.txt`

**Impact / Preuve.** Présence de `Disallow: /wp-admin/`, `/upload*`, etc. - reliquats d'un site WordPress d'origine, sans objet sur une stack Astro. Bénin (révèle juste une migration), mais à nettoyer. Point positif : `robots.txt` ne divulgue **pas** la route admin obscurcie (correct).

**Remédiation.** Nettoyer les directives héritées.

---

## 4. Plan de remédiation priorisé

### Quick wins (faible effort, fort ratio) - ✅ APPLIQUÉS le 2026-06-26 (build prod OK ; I2 réservé au go-live, I5 à finaliser manuellement - cf. §1bis)

| Priorité | Finding | Action |
|---|---|---|
| 1 | **M1** | Router `FAQBlock`/`Breadcrumb` par `<JsonLd>` + durcir l'échappement central (`<`, `>`, `&`). |
| 2 | **L3** | Aligner la validation `customAssetUrl` de `checkout.ts` sur le `hostname.endsWith` de `lead.ts`. |
| 3 | **L8** | Remplacer la concaténation `innerHTML` de `DevisForm` par l'API DOM (`textContent`). |
| 4 | **L2** | Renvoyer un message générique (pas `err.message`) sur les chemins 500 de checkout/upload/success. |
| 5 | **L5** | Supprimer le court-circuit `&&` dans `auth.ts` (évaluer scrypt systématiquement). |
| 6 | **L4** | Vérifier `payment_status === 'paid'` et minimiser la PII sur `success.astro`. |
| 7 | **L1** | Ajouter `integrity` (SRI) sur le script Sveltia, ou l'auto-héberger. |
| 8 | **I2/I4/I5/I6** | Checklist go-live : domaine prod + canonical, liens morts, redirects NFD, robots. |

### Chantiers (effort modéré, à planifier)

| Priorité | Finding | Action |
|---|---|---|
| A | **M2** | Gater `/api/upload` (Turnstile dans `onBeforeGenerateToken` et/ou rate-limit + quota Blob). |
| B | **M3** | Limiteur de débit partagé (Vercel KV / Upstash) sur les 4 routes SSR, idéalement via `src/middleware.ts`. |
| C | **M4** | Compteur anti-brute-force sur store partagé, clé IP+username, indépendant du cookie ; IP de confiance plateforme. |
| D | **M5** | CSP sans `unsafe-inline` (nonces/hash) + auto-hébergement Sveltia pour retirer `unpkg.com` ; `report-uri`. |
| E | **L7** | Turnstile fail-closed quand le secret est configuré. |
| F | **L6** | Assainir (DOMPurify) le HTML brut rendu en `set:html`. |

### Décisions humaines requises

- **[DÉCISION HUMAINE]** Mode Stripe de la prod (test/live) : à confirmer pour autoriser (ou non) un test de bout en bout du flux de paiement.
- **[DÉCISION HUMAINE]** Vercel Deployment Protection sur l'environnement Preview + scoping des secrets « Preview » (non vérifiable depuis l'extérieur).
- **[DÉCISION HUMAINE]** Tolérance de l'exposition publique de `config.yml` (I1).
- **[DÉCISION HUMAINE]** Calendrier du bump majeur Astro 7 (I3).

---

## 5. Annexe

### 5.1 Outils et couverture

| Outil | Version | Couverture | Résultat |
|---|---|---|---|
| gitleaks | 8.30.1 | Historique git complet (3 commits, 7.31 Mo) | **0 fuite** |
| trivy | 0.71.2 | fs : vuln + secret + misconfig (hors node_modules) | **0 / 0 / 0** |
| snyk | 1.1305.1 | Dépendances (506) | **OK, 0 vuln** |
| npm audit | npm 11.8.0 | Lockfile | **3 low** (esbuild, dev-only) |
| Revue manuelle | - | Toutes les routes SSR + lib + composants | cf. findings |
| Vérification adversariale | workflow 20 agents | 15 findings re-vérifiés + sweep résiduel | 14/15 confirmés, 0 faux positif, 3 sévérités recalibrées, +3 findings (dont M1) |

### 5.2 Sorties brutes des scanners (résumé)

```
# gitleaks git . (historique complet)
INF 3 commits scanned.
INF scanned ~7308953 bytes (7.31 MB) in 3.3s
INF no leaks found

# trivy fs --scanners vuln,secret,misconfig (hors node_modules)
Vulnerabilities: 0 | Secrets: 0 | Misconfigurations: 0

# snyk test
{ ok: true, uniqueCount: 0, dependencyCount: 506 }

# npm audit
3 low severity vulnerabilities
  esbuild (via astro, @astrojs/vercel)
  GHSA-g7r4-m6w7-qqqr - esbuild arbitrary file read on dev server (Windows) - DEV ONLY
  fix disponible: astro@7 (breaking change)
```

### 5.3 Vérifications dynamiques (commandes représentatives)

Méthode : `curl` HTTP/2, User-Agent navigateur, requêtes isolées et espacées, aucune rafale (anti-ban). Aucune création de session Stripe sur la prod (mode test/live non confirmé).

```
# En-têtes de sécurité (home) : CSP, HSTS preload, X-Frame DENY, nosniff, Referrer, Permissions = tous présents
curl -sS -D - -o /dev/null https://newkf2026-3.vercel.app/

# Bundle client (build local + 3 assets live + home HTML) : 0 secret
grep -rIE 'sk_|whsec_|STRIPE_SECRET|SESSION_SECRET|KONTFEEL_API_KEY|TURNSTILE_SECRET' dist/ <assets live>

# config.yml public
curl -sS https://newkf2026-3.vercel.app/studio-25ddcc5e09/config.yml      # 200 text/yaml

# Garde admin active (login servi, pas le CMS)
curl -sS https://newkf2026-3.vercel.app/studio-25ddcc5e09                 # "Espace d'administration"

# Autorité serveur du prix (champ price injecté ignoré, aucune session créée)
curl -sS -X POST -H 'Content-Type: application/json' \
  --data '{"slug":"___inexistant___","price":1,"amount":1}' \
  https://newkf2026-3.vercel.app/api/checkout                             # 404 "Produit introuvable"

# Turnstile actif (fail-closed) en prod
curl -sS -X POST -H 'Content-Type: application/json' \
  --data '{"nom":"x","email":"a@b.co"}' \
  https://newkf2026-3.vercel.app/api/lead                                 # 403 anti-bot

# M2 : mint de token d'upload anonyme (confirmé)
curl -sS -X POST -H 'Content-Type: application/json' \
  --data '{"type":"blob.generate-client-token","payload":{"pathname":"audit-probe.pdf",...}}' \
  https://newkf2026-3.vercel.app/api/upload                               # 200 + clientToken

# I5 : pas de boucle de redirection
curl -sS -L --max-redirs 8 -o /dev/null -w '%{num_redirects}' \
  'https://newkf2026-3.vercel.app/stand-expo/nappe-publicitaire-personnalisée'   # 0 redir, 200
```

### 5.4 Limitations de l'audit (ce qui n'a pas pu être vérifié)

1. **Flux Stripe de bout en bout / manipulation de montant jusqu'au paiement** : non exécuté sur la prod (mode test/live non confirmé ; interdiction de toucher au live). L'autorité serveur du prix est prouvée par le code et le rejet pré-Stripe des champs prix injectés.
2. **Déploiements Preview Vercel** : URLs par-commit non énumérables (hash inconnus) ; le réglage « Deployment Protection » n'est pas vérifiable depuis l'extérieur.
3. **Chemin d'erreur 500 (L2)** : non déclenché en prod (exigerait de forcer une erreur interne) ; confirmé statiquement.
4. **Rate-limit en charge** : non testé volontairement (anti-ban) ; absence établie par le code.
5. **Webhook Stripe** : sans objet (inexistant).

---

*Fin du rapport. Aucun correctif n'a été appliqué : ce document est un livrable read-only. Les correctifs peuvent être appliqués sur demande explicite, fichier par fichier.*
