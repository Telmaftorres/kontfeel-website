# Sécurité

## Modèle de menace

Architecture statique-d'abord. Le contenu est servi en HTML statique depuis le
CDN Vercel, avec **3 endpoints SSR** seulement dans `src/pages/api/` (tous en
`prerender = false`) :

- `POST /api/checkout` - création d'une session Stripe Checkout (hosted page) ;
- `POST /api/upload` - délivrance d'un client token Vercel Blob ;
- `POST /api/lead` - réception du formulaire de devis, relayé en
  serveur-à-serveur vers l'API REST Kontfeel.

À ces routes s'ajoutent les routes SSR de l'**admin** (`src/pages/studio-25ddcc5e09/`
→ `index.astro`, `auth.ts`, `logout.ts`), gardées par authentification (voir
plus bas).

Surface d'attaque réduite par rapport à un PHP/MySQL classique :
- Pas de SQL → pas d'injection SQL.
- Pas de runtime PHP/Apache à patcher → pas de RCE serveur.
- L'admin Sveltia est protégé en amont par une **garde SSR** (login + mot de
  passe + verrouillage). Il existe donc en prod une surface de login (risque de
  fuzzing / vol de session), désormais explicitement traitée (cf. §0).

**Les vrais risques** sont ailleurs :
1. **Supply chain** (npm + unpkg + Sveltia + Vercel) - quiconque
   compromet une dépendance peut empoisonner le build.
2. **Compte GitHub** - accès = totalité du contrôle (code + contenu CMS + secrets via PR).
3. **Compte Vercel** - accès = lecture des env vars (Stripe / API Kontfeel / secrets admin) + redéploiement.
4. **XSS au build** depuis le CMS si le markdown éditeur contient du HTML
   malveillant (mitigé, voir §1).
5. **SSRF / spam** sur la nouvelle surface `/api/lead` (mitigés, voir §5).

## Mesures en place

### 0. Garde d'accès admin (SSR)

[admin-auth.ts](../src/lib/admin-auth.ts) protège l'interface Sveltia. C'est la
correction de l'ancienne affirmation « pas d'auth sur la prod » : **il y a
désormais une garde d'authentification**. L'accès à l'interface Sveltia est
gardé en amont (login + mot de passe) **avant même** que le script Sveltia ne
soit chargé depuis unpkg ; Sveltia délègue ensuite les opérations Git à GitHub
OAuth.

Trois couches :

1. **Chemin obscurci.** `ADMIN_BASE = '/studio-25ddcc5e09'` (route non
   devinable), qui porte aussi les endpoints et la portée des cookies. L'admin
   n'est **pas** à `/admin`.
2. **Login + mot de passe → cookie de session signé.** Sur succès, un cookie
   `kf_admin_session` est posé. Sa valeur est `payload.signature` où :
   - `payload` = `base64url(JSON({ u: username, exp: Date.now() + 8h }))`
     (`SESSION_TTL_MS = 8 * 60 * 60 * 1000`) ;
   - `signature` = `HMAC-SHA256(payload, SESSION_SECRET)`.

   À chaque rendu, [index.astro](../src/pages/studio-25ddcc5e09/index.astro)
   valide signature + expiration + correspondance du login (`verifySessionToken`)
   et ne charge le script Sveltia **que si la session est valide**.
3. **Anti-brute-force « best-effort ».** `MAX_ATTEMPTS = 3` échecs sur une
   fenêtre de 15 min (`WINDOW_MS`). Le compteur combine un `Map` en mémoire
   (`memHits`, par instance) et un cookie de tentatives signé
   `kf_admin_attempts` (HMAC-SHA256).

**Mot de passe.** Stocké en hash scrypt, format `salt:hashHex`. La vérification
(`verifyPassword`) fait `scryptSync(password, salt, 32)` puis compare en
`timingSafeEqual`. Le login est comparé en temps constant (`safeEqual`).

**Configuration.** `isConfigured()` exige `SESSION_SECRET` + `ADMIN_USERNAME` +
`ADMIN_PASSWORD_HASH`. `cookieOptions` : `httpOnly`, `sameSite: 'lax'`,
`secure: !import.meta.env.DEV`, `path: ADMIN_BASE`.
[auth.ts](../src/pages/studio-25ddcc5e09/auth.ts) pose le cookie après succès
(redirection 303) ; [logout.ts](../src/pages/studio-25ddcc5e09/logout.ts)
(GET et POST) efface le cookie.

> **En DEV** (`import.meta.env.DEV`), la garde est court-circuitée : édition
> locale possible (« Work with Local Repository ») sans configurer les
> variables `ADMIN_*` / `SESSION_SECRET`, et les cookies ne sont pas `Secure`.

> ⚠️ **« best-effort » - point en suspens.** Vercel peut exécuter plusieurs
> instances serverless ; le compteur mémoire (`memHits`) n'est **pas** partagé
> entre elles, donc le quota 3/15 min peut être légèrement dépassé. Pour un
> verrouillage strict, brancher **Vercel KV / Upstash** dans
> `checkLimit`/`registerFailure`/`resetFailures` (volontairement isolés à cette
> fin - cf. l'en-tête de `admin-auth.ts`).

### 1. Sanitization du markdown CMS

Seuls deux blocs rendent du markdown éditeur en HTML via `marked` puis l'assainissent
avec **DOMPurify** avant `set:html` (les deux seuls fichiers important
`isomorphic-dompurify`) :

- [HeroBlock.astro](../src/components/blocks/HeroBlock.astro) - champ `intro` ;
- [TextEditorialBlock.astro](../src/components/blocks/TextEditorialBlock.astro) - champ `content`.

Avant le fix, n'importe quel éditeur CMS pouvait injecter `<script>...</script>`
dans son markdown et le faire exécuter sur tous les visiteurs (XSS persistant).
Maintenant la sortie de `marked` passe par `DOMPurify.sanitize()` avant
`set:html` : le HTML est nettoyé au build, le HTML statique livré aux visiteurs
est inoffensif.

```ts
import DOMPurify from 'isomorphic-dompurify'
const html = DOMPurify.sanitize(marked.parse(content, { async: false }) as string)
```

**Les autres `set:html` ne passent PAS par DOMPurify au runtime** - et n'en ont
pas besoin :

| `set:html` | Source | Pourquoi hors menace XSS éditeur |
|---|---|---|
| [FAQBlock.astro](../src/components/blocks/FAQBlock.astro) | `JSON.stringify(schemaFaq)` | JSON-LD `application/ld+json`, pas du HTML markdown |
| [Breadcrumb.astro](../src/components/Breadcrumb.astro) | `JSON.stringify(...)` | JSON-LD construit à partir de strings simples |
| [ProductLayout.astro](../src/layouts/ProductLayout.astro) | `body` des fiches `products-quote` | HTML de **confiance** issu de la migration (nettoyé **une seule fois** à la migration : whitelist tags + liens) - le schéma `content.config.ts` est un simple `body: z.string()` **sans transform**, donc rendu **sans sanitization runtime** (résidu mineur, cf. § Points en suspens). À ce jour, `products-quote` n'est **pas** une collection éditable du CMS (absente de `config.yml`). |
| [realisations/[category].astro](../src/pages/realisations/[category].astro) | `cat.content` | Contenu d'un **fichier statique du repo** ([realisation-categories.json](../src/data/realisation-categories.json)), pas du CMS |

### 2. En-têtes de sécurité (vercel.json)

[vercel.json](../vercel.json) configure Vercel pour ajouter ces en-têtes aux
réponses :

| En-tête | Valeur | Rôle |
|---|---|---|
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Force HTTPS pendant 2 ans, prêt pour preload list |
| `X-Content-Type-Options` | `nosniff` | Empêche le MIME-sniffing du navigateur |
| `X-Frame-Options` | `DENY` | Pas d'iframe possible (anti-clickjacking) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limite la fuite d'URL via Referer |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` | Désactive APIs sensibles + FLoC |
| `Content-Security-Policy` | (cf. ci-dessous) | Restreint les sources de scripts/connexions |

Sur des préfixes ciblés (pas `/(.*)`), Vercel pose en plus :

| En-tête | Routes (`source`) | Rôle |
|---|---|---|
| `X-Robots-Tag: noindex, nofollow` | `/studio-25ddcc5e09/(.*)`, `/success/(.*)`, `/cancel/(.*)`, `/test-stripe/(.*)` | Bloque l'indexation des routes techniques (l'admin est à `/studio-25ddcc5e09`, **pas** `/admin`) |
| `Cache-Control: public, max-age=31536000, immutable` | `_astro/(.*)`, `fonts/(.*)` | Assets fingerprintés → 1 an immutable |
| `Cache-Control: public, max-age=2592000, stale-while-revalidate=86400` | `assets/(.*)` et images (`jpg/jpeg/png/gif/webp/avif/svg/ico`) | 30 jours + revalidation en arrière-plan |

### Content Security Policy détaillée

Aligné sur la valeur réelle de `vercel.json` :

```
default-src 'self';
script-src 'self' 'unsafe-inline'
  https://js.stripe.com
  https://unpkg.com
  https://challenges.cloudflare.com;
style-src 'self' 'unsafe-inline';
font-src 'self';
img-src 'self' data: https: blob:;
connect-src 'self'
  https://api.stripe.com
  https://api.github.com
  https://*.githubusercontent.com
  https://vercel.com
  https://*.vercel-storage.com
  https://challenges.cloudflare.com;
frame-src
  https://js.stripe.com
  https://hooks.stripe.com
  https://checkout.stripe.com
  https://www.youtube.com
  https://www.youtube-nocookie.com
  https://challenges.cloudflare.com;
frame-ancestors 'none';
base-uri 'self';
form-action 'self' https://checkout.stripe.com;
object-src 'none'
```

Justifications :
- `'unsafe-inline'` sur `script-src` : nécessaire pour les `<script is:inline>`
  Astro et les scripts inline générés (success.astro, init devis, page de login
  admin, etc.). Pour passer en strict CSP avec `'nonce-...'`, il faudrait
  modifier Astro pour injecter un nonce - non trivial sur un site SSG.
- `script-src` / `connect-src` / `frame-src` autorisent
  **`https://challenges.cloudflare.com`** (Cloudflare Turnstile : chargement du
  widget, `siteverify` côté client n'est pas concerné mais le défi l'est).
- `script-src` autorise **`https://unpkg.com`** (chargement de Sveltia CMS).
- `frame-src` autorise **`https://www.youtube.com` + `https://www.youtube-nocookie.com`**
  (embeds vidéo dans les articles).
- `connect-src` autorise spécifiquement :
  - `api.stripe.com` (création de session) ;
  - `api.github.com` + `*.githubusercontent.com` (Sveltia OAuth + assets) ;
  - `vercel.com` (le client SDK Vercel Blob passe par `vercel.com/api/blob/`) ;
  - `*.vercel-storage.com` (PUT du fichier vers le store Blob).
- `style-src` / `font-src` sont en `'self'` (+ `'unsafe-inline'` pour les
  styles) : **pas** de Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`),
  les polices sont auto-hébergées dans `public/fonts/`.
- `form-action` autorise Stripe Checkout.

**Si tu vois « Refused to connect » dans la console**, ajoute le domaine à
`connect-src` (ou `frame-src`/`script-src` selon le cas) dans `vercel.json` et
redéploie.

### 3. Protection anti-XSS dans le code custom

Tous les rendus Astro `{variable}` sont automatiquement échappés. Aucun
`dangerouslySetInnerHTML` React. Les seuls `set:html` sont :
- les blocs markdown sanitizés via DOMPurify (Hero/TextEditorial, cf. §1) ;
- du JSON-LD `application/ld+json` dans Breadcrumb et FAQBlock
  (`set:html = JSON.stringify(...)`, construit à partir de strings, pas de HTML) ;
- du HTML de confiance nettoyé une seule fois à la migration et rendu **sans
  sanitization runtime** (`ProductLayout` `body` - résidu mineur, cf. § Points
  en suspens), ou statique du repo (`realisations/[category]`), cf. tableau du §1.

### 4. Validation côté serveur

[api/checkout.ts](../src/pages/api/checkout.ts) :
- Le **prix ne vient jamais du client** : lookup de la collection via
  `getEntry('products-checkout', item.slug)` côté serveur.
- `quantity` borné à 1-99 (`Math.min(Math.max(parseInt(...) || 1, 1), 99)`).
- `variantId` validé contre la liste réelle.
- `optionIds` filtrés contre la liste réelle.
- `customAssetUrl` doit être une URL valide (`isValidHttpUrl()`) **ET** contenir
  `.blob.vercel-storage.com` (`it.customAssetUrl.includes('.blob.vercel-storage.com')`)
  - pas de smuggling d'URL externe dans la metadata Stripe.

  > ⚠️ Ce contrôle est un `includes()`, **plus laxiste** que l'allowlist stricte
  > de `/api/lead` (qui exige `u.hostname.endsWith('.public.blob.vercel-storage.com')`
  > via `new URL()`, cf. §5). À ne pas confondre.
- `PUBLIC_SITE_URL` validée comme URL `http(s)://`, fallback sur
  `new URL(request.url).origin` si malformée.

[api/upload.ts](../src/pages/api/upload.ts) :
- Type MIME limité à : `image/jpeg`, `image/png`, `image/webp`, `application/pdf`.
- Taille max : 10 Mo (`maximumSizeInBytes: 10 * 1024 * 1024`).
- `addRandomSuffix: true` empêche les collisions et le path traversal.

### 5. Nouvelle surface : `/api/lead` (devis & contact)

[api/lead.ts](../src/pages/api/lead.ts) (`prerender = false`) reçoit le
formulaire de devis et **relaie en serveur-à-serveur** vers l'API REST Kontfeel.
Elle remplace l'ancien endpoint PHP (`PUBLIC_DEVIS_ENDPOINT`, déprécié, plus
lu).

**Relai API.** Base `KONTFEEL_API_BASE ?? 'https://api.kontfeel.fr'`, auth
`X-API-Key: KONTFEEL_API_KEY` (serveur uniquement, **jamais** exposée au
navigateur). Endpoints appelés :
- `POST /leads/v1/leads` - création du lead ;
- `POST /leads/v1/leads/{id}/fichiers` - pièces jointes (un appel multipart par
  fichier).

**Cloudflare Turnstile (anti-bot, `fail-open`).** Politique de
`verifyTurnstile` :
- `TURNSTILE_SECRET_KEY` absent → vérification **sautée** (fail-open, utile en
  dev / avant activation) ;
- secret présent + jeton manquant ou invalide → **403** ;
- verdict négatif clair de Cloudflare → bloqué (fail-closed) ;
- panne réseau / HTTP non-2xx de `siteverify` → **fail-open** (on préfère un
  rare spam à la perte de leads légitimes pendant une indisponibilité de
  Cloudflare).

  Vérif via `https://challenges.cloudflare.com/turnstile/v0/siteverify`. Côté
  client, le widget est dans [DevisForm.astro](../src/components/DevisForm.astro)
  (site key publique `PUBLIC_TURNSTILE_SITE_KEY`).

**Honeypot rejoué côté serveur.** Si `body.website` est rempli → **faux succès
200** sans rien transmettre à l'API (défense en profondeur - le client filtre
déjà, cf. §6).

**Validation email serveur.** Regex `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$` ; échec →
**422** (évite un aller-retour 422 opaque de l'API sur un `x@gmail` côté client).

#### Anti-SSRF (CWE-918)

`file.url` (URL de PJ) arrive dans le corps de la requête → contrôlable par
l'appelant. Sans garde, un attaquant postant directement sur `/api/lead`
pourrait faire récupérer au serveur une URL interne (`169.254.169.254`,
`localhost`, services privés) puis l'exfiltrer vers le CRM.

`isAllowedBlobUrl()` n'autorise `fetch` **que** vers le Vercel Blob store :
- protocole `https:` uniquement ;
- `u.hostname.toLowerCase().endsWith('.public.blob.vercel-storage.com')` via
  `new URL()`.

Le parseur WHATWG (`new URL().hostname`) neutralise les bypass classiques :
userinfo (`user@127.0.0.1`), fragment (`#@`), IDN, IPv6 - `hostname` est
toujours l'hôte réel.

De plus, `attachFile()` fait `fetch(file.url, { redirect: 'manual' })` : les
blobs publics répondent en 200 direct ; une **3xx** (status 0, `!ok`) fait
simplement échouer la PJ **sans suivre** la redirection vers un hôte non
re-validé (fermeture du résidu SSRF par redirection).

#### Contraintes des pièces jointes

- `MAX_FILES = 20`, `MAX_FILE_BYTES = 10 Mo`,
  `ALLOWED_FILE_EXT = pdf / jpg / jpeg / png / webp`.
- **Nom de PJ reconstruit côté serveur** (`buildAttachmentName`) : on ne propage
  **jamais** le nom brut utilisateur au CRM (défense contre XSS stocké /
  path-traversal back-office). Le nom transmis =
  `<base ASCII>-<hash>.<ext>` :
  - base : `normalize('NFKD')` (accents décomposés) → charset restreint
    (`[^a-zA-Z0-9 _.-]` strippés) → tirets normalisés → bornée à 80 caractères
    (fallback `piece-jointe`) ;
  - hash : `sha256` du contenu, 8 hex (unicité entre deux « devis.pdf » +
    déduplication) ;
  - extension : celle déjà validée par `ALLOWED_FILE_EXT`, pas celle dérivée du
    nom brut.
- **Échec d'une PJ = non bloquant** : `Promise.allSettled`, le lead reste créé
  (mieux vaut un lead sans PJ qu'un lead perdu) ; on logge le nombre d'échecs.

### 6. Honeypot anti-spam (devis, côté client)

[DevisForm.astro](../src/components/DevisForm.astro) ajoute, en première barrière
côté client :
- un champ honeypot `<input name="website" tabindex="-1" autocomplete="off">`
  (les bots remplissent ce type de champ ; les humains non) ;
- un **timing trap** : si la soumission arrive en moins de **1,5 s** (1500 ms)
  après l'ouverture du formulaire → drop silencieux (`elapsed < 1500`).

Drop « silencieux » = le formulaire **simule un succès factice** (affiche l'écran
de confirmation) pour ne pas alerter le bot, mais ne POST rien.

> Cette protection client est doublée côté serveur : le honeypot est **rejoué**
> dans `/api/lead` (cf. §5) et **Cloudflare Turnstile** est désormais implémenté
> (widget client + vérif serveur) - ce n'est plus une simple piste « pour
> durcir ». La vérification de l'endpoint se fait dans la route SSR `/api/lead`
> (il n'y a **plus d'endpoint PHP**).

### 7. Sveltia CMS épinglé

[studio-25ddcc5e09/index.astro](../src/pages/studio-25ddcc5e09/index.astro)
charge Sveltia depuis unpkg avec une **version pinnée**, et **uniquement si la
session est valide** (`authed`) :

```astro
<script is:inline
  src="https://unpkg.com/@sveltia/cms@0.158.1/dist/sveltia-cms.js"
  crossorigin="anonymous"></script>
```

La config CMS est [public/studio-25ddcc5e09/config.yml](../public/studio-25ddcc5e09/config.yml).
Avant le fix, c'était `@latest` → une release malveillante du package aurait été
chargée automatiquement, avec accès au token GitHub OAuth.

**Encore à faire** : ajouter `integrity="sha384-..."` (SRI) sur cette balise.
Commande pour calculer le hash :

```bash
curl -sL https://unpkg.com/@sveltia/cms@0.158.1/dist/sveltia-cms.js \
  | openssl dgst -sha384 -binary | openssl base64 -A
```

À ajouter manuellement dans la balise. Sans SRI, on est protégés contre un
downgrade automatique mais pas contre une compromission rétroactive de cette
version exacte sur unpkg.

### 8. Supply chain : overrides npm

[package.json](../package.json) épingle plusieurs dépendances transitives via
`overrides`, dont `path-to-regexp` contre **GHSA-9wv6-86v2-598j** (ReDoS via
backtracking - `@astrojs/vercel@^10` → `@vercel/routing-utils` épinglait
`path-to-regexp@6.1.0`) :

```json
"overrides": {
  "vite": "^7.3.5",
  "path-to-regexp": "^6.3.0",
  "@babel/core": "^7.29.6",
  "dompurify": "^3.4.9",
  "js-yaml": "^4.2.0",
  "tar": "^7.5.16",
  "@vercel/blob": { "undici": "^6.27.0" },
  "jsdom": { "undici": "^7.28.0" }
}
```

⚠️ **Ne PAS faire `npm audit fix --force`** : cela tente de downgrader
`@astrojs/vercel` vers une version incompatible avec **Astro 6 (`^6.4.6`)** (la
fonction `applyPolyfills` qu'elle importe a été retirée). Les overrides
ci-dessus sont la solution propre.

## Variables d'environnement liées à la sécurité

Voir [operations.md](./operations.md) pour la liste complète. Les variables
**sans préfixe `PUBLIC_`** ne sont jamais exposées au navigateur. Rappel
(`.env.example`) :

| Variable | Portée | Rôle |
|---|---|---|
| `KONTFEEL_API_KEY` | serveur | Clé `X-API-Key` de l'API Leads (`/api/lead`) |
| `KONTFEEL_API_BASE` | serveur | (optionnel) base API, défaut `https://api.kontfeel.fr` |
| `PUBLIC_TURNSTILE_SITE_KEY` | client | Site key Turnstile (widget) |
| `TURNSTILE_SECRET_KEY` | serveur | Secret Turnstile (`siteverify`) |
| `ADMIN_USERNAME` | serveur | Login admin |
| `ADMIN_PASSWORD_HASH` | serveur | `salt:hashHex` scrypt (jamais le mot de passe en clair) |
| `SESSION_SECRET` | serveur | Signature HMAC des cookies de session / tentatives |
| `BLOB_READ_WRITE_TOKEN` | serveur | Token Vercel Blob (auto-injecté en prod Vercel) |
| `PUBLIC_DEVIS_ENDPOINT` | - | **Déprécié** (ancien endpoint PHP, plus lu) |

> Clés de **test** Cloudflare (toujours valides, utiles en local) : site
> `1x00000000000000000000AA` / secret `1x0000000000000000000000000000000AA`.

### Génération des secrets admin

> ⚠️ `.env.example` référence `node scripts/gen-admin-hash.mjs '<mot-de-passe>'`,
> **mais ce script n'est pas commité** dans ce socle (aucun dossier `scripts/` à
> la racine ; seul `src/scripts/cart.ts` existe). Utilise plutôt cette commande
> autonome, dérivée de `admin-auth.ts` (sel hex aléatoire + scrypt 32 octets,
> format `salt:hashHex` attendu par `verifyPassword`) :

```bash
# ADMIN_PASSWORD_HASH
node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(p,s,32).toString('hex'))" 'MON_MOT_DE_PASSE'

# SESSION_SECRET
openssl rand -hex 32
```

## Points en suspens

| Risque | Sévérité | Statut | Détail |
|---|---|---|---|
| Pas de SRI sur Sveltia CMS | Moyenne | À faire (action manuelle) | Pas d'attribut `integrity` sur le `<script>` de `index.astro`. Voir commande §7. |
| `body` des fiches `products-quote` non re-sanitizé au runtime | Faible | Choix actuel | `content.config.ts` est `body: z.string()` **sans transform** ; `ProductLayout.astro:150` fait `set:html={body}` sur de l'HTML de confiance nettoyé **une fois** à la migration (pas par DOMPurify côté code). Acceptable tant que `products-quote` n'est **pas** une collection éditable du CMS (absente de `config.yml`) ; à re-sanitizer (marked/DOMPurify ou re-validation des tags) si ce contenu redevient éditable. |
| Rate-limit admin « best-effort » | Moyenne | À durcir | `memHits` non partagé entre instances serverless → quota 3/15 min potentiellement dépassé. Brancher Vercel KV / Upstash (cf. §0). |
| Pas de rate-limit sur `/api/checkout` et `/api/upload` | Moyenne | Non implémenté | Spam possible des endpoints (quota Stripe / Blob). Mitigation : Vercel WAF, Upstash rate-limit, ou Cloudflare devant. |
| Pas de webhook Stripe | Faible (aujourd'hui) | À faire à l'automatisation | Tant que la fulfillment est manuelle, OK. Pour automatiser : endpoint avec `stripe.webhooks.constructEvent` validant la signature. |
| `'unsafe-inline'` dans `script-src` | Faible | Compromis Astro SSG | Migration vers nonce-based CSP non triviale en SSG. À reconsidérer si CSP A+ stricte requise. |
| Pas de WAF / DDoS protection custom | Faible | Vercel fournit une protection de base | Pour aller plus loin : Cloudflare devant en mode DNS-only. |
| `customAssetUrl` URL publique | Faible | Choix volontaire | L'URL Blob est non devinable mais publique. Pour du privé strict (URL signée éphémère), passer par une autre solution (S3 signé). |
| Secrets GitHub / Vercel | Variable | Hors-code | La compromission d'un de ces comptes contourne toutes les mesures ci-dessus (cf. recommandations opérationnelles). |

## Audit de sécurité actuel

- ✅ `npm audit` : 0 high/critical (path-to-regexp patché via override).
- ✅ Headers de sécurité visibles via [securityheaders.com](https://securityheaders.com).
- ✅ TLS Let's Encrypt automatique via Vercel.
- ✅ HSTS preload-ready.

## Recommandations opérationnelles (out-of-code)

1. **2FA matériel** sur le compte GitHub `aldokuritsu` (clé hardware, pas SMS -
   SIM swap reste un risque).
2. **2FA** sur le compte Vercel.
3. Audit `npm audit` mensuel.
4. Surveiller les deploys non sollicités sur Vercel (alerte email).
5. Avant chaque mise à jour de dépendance majeure : check le changelog de la dep
   ET de ses transitives via `npm view <pkg> dependencies`.
