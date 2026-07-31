# Opérations - déploiement, env vars, troubleshooting

> Repo de cette livraison : **`aldokuritsu/newkf-v1-06-2026`**, branche `main`.
> Le site est encore servi sur un **domaine Vercel de staging**
> (`newkf2026-3.vercel.app`). Voir [Bascule staging → prod](#bascule-staging--prod)
> avant la mise en ligne. Index général : [README.md](./README.md).

## Pré-requis Vercel (à faire une fois)

### 1. Connecter le repo

Vercel Dashboard → Add New → Project → Import Git Repository →
`aldokuritsu/newkf-v1-06-2026` → branche `main`.

Configuration auto-détectée (Astro). Pas de surcharge nécessaire.

> ⚠️ Ne pas confondre le **nom du repo** (`newkf-v1-06-2026`) avec le **domaine
> Vercel de staging** (`newkf2026-3.vercel.app`, cf. `site:` dans
> [astro.config.mjs](../astro.config.mjs)). Le second n'est qu'une URL de
> pré-lancement, à rebasculer sur `www.kontfeel.fr` (voir plus bas).

### 2. Variables d'environnement

À configurer dans **Vercel → Project → Settings → Environment Variables**.

Les variables **sans préfixe `PUBLIC_`** sont serveur uniquement (jamais
exposées au navigateur). Modèle de référence : `.env.example` à la racine et le
tableau de [README.md](./README.md#variables-denvironnement).

| Variable | Portée | Rôle | Source / valeur |
|---|---|---|---|
| `KONTFEEL_API_KEY` | serveur | Clé d'API Leads Kontfeel (en-tête `X-API-Key`), utilisée par `/api/lead` | Fournie par Kontfeel |
| `KONTFEEL_API_BASE` | serveur | (optionnel) surcharge de la base API - défaut `https://api.kontfeel.fr` | Recette uniquement |
| `PUBLIC_TURNSTILE_SITE_KEY` | client | Site key Cloudflare Turnstile (widget anti-bot du formulaire) | Cloudflare → Turnstile → Add site. Test : `1x00000000000000000000AA` |
| `TURNSTILE_SECRET_KEY` | serveur | Secret Turnstile, vérifié côté `/api/lead` | Cloudflare. Test : `1x0000000000000000000000000000000AA` |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | client | Clé publique Stripe | Stripe Dashboard → Developers → API keys (`pk_test_…` / `pk_live_…`) |
| `STRIPE_SECRET_KEY` | serveur | Création des sessions Stripe Checkout | Stripe Dashboard → API keys (`sk_test_…` / `sk_live_…`) |
| `PUBLIC_SITE_URL` | client | URL de base pour `success_url`/`cancel_url` et les URLs d'images produit (cf. `/api/checkout`) | `http://localhost:4321` en dev, `https://www.kontfeel.fr` en prod |
| `ADMIN_USERNAME` | serveur | Login de l'admin Sveltia | Au choix (ex. `admin`) |
| `ADMIN_PASSWORD_HASH` | serveur | Hash scrypt du mot de passe, format `<salt hex>:<hash hex>` (jamais le mot de passe en clair) | Voir [Générer le hash admin](#générer-le-hash-admin) |
| `SESSION_SECRET` | serveur | Signature HMAC des cookies de session/tentatives admin | `openssl rand -hex 32` |
| `BLOB_READ_WRITE_TOKEN` | serveur | Token Vercel Blob (`/api/upload`) | Auto-injecté par Vercel quand un Blob store est lié |

> **`PUBLIC_SITE_URL`** : `/api/checkout` la lit **en priorité** quand c'est une
> URL `http(s)` valide, pour bâtir `success_url`/`cancel_url` et les URLs absolues
> des images produit. Si elle est **absente ou invalide**, le code retombe
> automatiquement sur `new URL(request.url).origin` (cf.
> [checkout.ts](../src/pages/api/checkout.ts), `isValidHttpUrl(envSiteUrl) ? … : …`).
> La définir explicitement est le comportement **recommandé** (`.env.example`).
> Un éventuel typo (ex. `ttps://…`) ne fait **plus** planter Stripe : le fallback
> sur l'origine de la requête se déclenche tout seul.

> **`PUBLIC_DEVIS_ENDPOINT`** (déprécié) : ancien endpoint PHP des devis. Plus lu
> par aucun code - le formulaire poste désormais sur `/api/lead`. Ne pas la
> configurer.

### 3. Créer le store Vercel Blob

Vercel Dashboard → Project → Storage → Create Database → **Blob** →
choisir un nom (ex. `kontfeel-uploads`) → Create.

Vercel ajoute automatiquement `BLOB_READ_WRITE_TOKEN` aux env vars du projet.
Sans ce store, `/api/upload` renvoie un statut **400** avec `{ "error": … }`
(le `catch` de [upload.ts](../src/pages/api/upload.ts) répond toujours en 400
quand `handleUpload` échoue, jamais en 401 ni 500).

### 4. Domaine personnalisé

Settings → Domains → Add → entrer `www.kontfeel.fr` (ou le domaine cible) →
suivre les instructions DNS.

### Générer le hash admin

L'admin Sveltia est protégé par une garde SSR (voir
[Admin - Sveltia CMS](#admin--sveltia-cms-garde-ssr)). Elle requiert
`ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` + `SESSION_SECRET`.

> ⚠️ `.env.example` et certaines docs renvoient à `scripts/gen-admin-hash.mjs`,
> mais **ce script n'est pas commité dans ce socle** (il n'existe aucun dossier
> `scripts/` à la racine). Utiliser les commandes autonomes ci-dessous, dérivées
> de [admin-auth.ts](../src/lib/admin-auth.ts) (`verifyPassword` attend
> `salt:hashHex` produit par `scryptSync(password, saltHex, 32)`).

```bash
# ADMIN_PASSWORD_HASH - sel hex aléatoire + scrypt 32 octets, format salt:hashHex
node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(p,s,32).toString('hex'))" 'MON_MOT_DE_PASSE'

# SESSION_SECRET - 32 octets aléatoires (64 hex)
openssl rand -hex 32
```

Copier les valeurs produites dans Vercel (env serveur) et/ou dans `.env` local.

## Déploiement

```
git push origin main
       │
       ▼
   GitHub webhook
       │
       ▼
  Vercel build
   ├─ npm install
   ├─ astro build (génère SSG + bundle des 3 fonctions serverless)
   └─ Deploy → CDN edge global
```

Durée typique : 1-2 minutes pour le build. Preview deployments créés
automatiquement pour chaque PR (adaptateur `@astrojs/vercel`).

### 3 routes serverless (`prerender = false`)

| Route | Rôle |
|---|---|
| `POST /api/checkout` | Crée une session Stripe Checkout (hosted page). [checkout.ts](../src/pages/api/checkout.ts) |
| `POST /api/upload` | Délivre un client token Vercel Blob (upload de visuels). [upload.ts](../src/pages/api/upload.ts) |
| `POST /api/lead` | Reçoit le formulaire de devis/contact et le relaie en serveur-à-serveur à l'API Leads Kontfeel. [lead.ts](../src/pages/api/lead.ts) |

Le reste du site est statique (`output: 'static'`, ~600 pages) et servi par le
CDN.

## Bascule staging → prod

Réglages de staging à rebasculer avant la mise en ligne (cf. commentaires dans
[astro.config.mjs](../astro.config.mjs) et `BaseLayout.astro`) :

1. **Site canonical** - remettre `site: 'https://www.kontfeel.fr'` dans
   `astro.config.mjs` (actuellement `'https://newkf2026-3.vercel.app'`, ligne du
   bloc `defineConfig`). C'est cette valeur qui alimente le sitemap et `og:url`.
2. **`<link rel="canonical">`** - réactiver la balise dans `BaseLayout.astro`.
   Le `canonicalURL` est déjà calculé (le pathname est d'abord dé-slashifié
   via `replace(/(.+)\/$/, '$1')`, puis combiné à `Astro.site` :
   `new URL(Astro.url.pathname.replace(/(.+)\/$/, '$1'), Astro.site).href`),
   seule la balise `<link>` est commentée (« retirée volontairement … À
   réactiver avant mise en prod »).
3. **Variables d'env Vercel** - renseigner toutes les env serveur : Stripe
   **live** (`STRIPE_SECRET_KEY` / `PUBLIC_STRIPE_PUBLISHABLE_KEY`),
   `KONTFEEL_API_KEY`, Turnstile (`PUBLIC_TURNSTILE_SITE_KEY` +
   `TURNSTILE_SECRET_KEY`), `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH` +
   `SESSION_SECRET`, et `PUBLIC_SITE_URL=https://www.kontfeel.fr`.

> Tant que Turnstile et les `ADMIN_*` ne sont pas définis, l'anti-bot et la
> garde admin sont **inactifs** (fail-open / garde court-circuitée). À ne pas
> oublier pour la prod.

## Setup local

```bash
# Vérifier la version de Node (engines package.json : >=22.12.0 ; .nvmrc → 22)
node --version  # doit être ≥ 22.12.0
nvm use 22      # si nvm

# Cloner et installer
git clone git@github.com:aldokuritsu/newkf-v1-06-2026.git
cd newkf-v1-06-2026
npm install

# Variables d'env locales (créer .env, NE PAS committer - cf. .env.example)
cat > .env <<'EOF'
# Stripe (mode test en local)
STRIPE_SECRET_KEY=sk_test_xxx
PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
PUBLIC_SITE_URL=http://localhost:4321

# API Leads Kontfeel (/api/lead)
KONTFEEL_API_KEY=__votre_cle_api__
# KONTFEEL_API_BASE=https://api.kontfeel.fr   # optionnel (recette)

# Turnstile - optionnel en dev. Clés de TEST Cloudflare (toujours valides) :
PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA

# Vercel Blob (/api/upload). Le plus simple : npx vercel env pull
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxx
EOF

npm run dev      # http://localhost:4321
```

`vercel env pull` est la façon propre de synchroniser les env vars depuis Vercel
(`npx vercel env pull .env.development.local`).

> En **dev local** (`import.meta.env.DEV`), la garde de l'admin Sveltia est
> court-circuitée : l'édition locale fonctionne **sans** les `ADMIN_*` /
> `SESSION_SECRET` (et les cookies admin ne sont pas `Secure`, cf.
> [admin-auth.ts](../src/lib/admin-auth.ts)).

## Commandes utiles

| Commande | Usage |
|---|---|
| `npm run dev` | Serveur dev, HMR, live reload |
| `npm run build` | Build de prod (sortie dans `.vercel/output/`) |
| `npm run preview` | Preview du build |
| `npm audit` | Vérifier les vulnérabilités deps |
| `npx vercel env pull` | Synchroniser env vars depuis Vercel |
| `npx vercel logs` | Voir les logs des fonctions serverless |
| `npx vercel deploy --prebuilt` | Déployer manuellement (rare) |

## Admin - Sveltia CMS (garde SSR)

> ⚠️ Contrairement à l'ancienne hypothèse « pas d'auth sur la prod », il **y a**
> désormais une garde d'authentification serveur sur l'admin
> ([admin-auth.ts](../src/lib/admin-auth.ts) +
> `src/pages/studio-25ddcc5e09/`).

Trois couches :

1. **Chemin obscurci** - `ADMIN_BASE = '/studio-25ddcc5e09'` (route non
   devinable ; config CMS dans `public/studio-25ddcc5e09/config.yml`). Exclue du
   sitemap et `noindex, nofollow` via [vercel.json](../vercel.json).
2. **Login + mot de passe** - mot de passe vérifié par scrypt
   (`scryptSync(password, saltHex, 32)`, comparaison `timingSafeEqual`). Succès →
   cookie de session signé **HMAC-SHA256** `kf_admin_session`, TTL **8 h**.
3. **Anti-brute-force** - **3 tentatives / 15 min**, « best-effort » : compteur
   en mémoire par instance + cookie de tentatives signé `kf_admin_attempts`. Les
   instances serverless Vercel ne partagent pas le compteur mémoire → le quota
   peut être légèrement dépassé (brancher Vercel KV / Upstash pour un verrouillage
   strict).

Variables requises : `SESSION_SECRET` + `ADMIN_USERNAME` + `ADMIN_PASSWORD_HASH`
(`isConfigured()`). Voir [Générer le hash admin](#générer-le-hash-admin).

## Troubleshooting fréquent

### "Not a valid URL" lors du checkout Stripe

**Symptôme** : POST `/api/checkout` renvoie une erreur liée aux URLs envoyées à
Stripe.

**Cause** : aujourd'hui, ce n'est en pratique plus `PUBLIC_SITE_URL` (un typo
est auto-réparé via le fallback `request.url`, cf.
[checkout.ts](../src/pages/api/checkout.ts)). Ce n'est pas non plus une URL
d'image **syntaxiquement** invalide : le garde `isValidHttpUrl(rawImageUrl)`
neutralise ce cas (si l'URL ne parse pas en http(s), le code retombe sur `null`
et l'image est simplement **omise** - `images: []` -, jamais envoyée à Stripe ;
et comme `SITE_URL` est toujours une URL http(s) valide, une image relative
produit toujours une URL absolue bien formée). Le cas restant est une **image
produit** absolue (commençant par `http`/`https`, ou rendue absolue via
`SITE_URL`) qui pointe vers une **ressource inexistante ou non publique** :
Stripe la refuse parce qu'elle est inatteignable (404 / privée), pas parce
qu'elle est malformée.

**Fix** :
1. Vérifier que `image` dans le JSON `products-checkout` commence par `/`
   (chemin local servi par le site) ou par `https://`.
2. Optionnellement, définir `PUBLIC_SITE_URL` sur l'URL exacte du site (sans
   slash final) pour des images absolues stables.

### Upload Blob bloqué sur "Upload en cours…"

**Symptôme** : le file input change, le statut passe à "Upload en cours", mais ne
passe jamais à "Fichier uploadé".

| Symptôme console | Cause | Fix |
|---|---|---|
| `Refused to connect to 'https://vercel.com/api/blob/...'` | CSP `connect-src` n'inclut pas `vercel.com` | Mettre à jour [vercel.json](../vercel.json), redéployer |
| `Refused to connect to 'https://....blob.vercel-storage.com'` | CSP `connect-src` n'inclut pas `*.vercel-storage.com` | Idem |
| `400` sur `/api/upload` (avec `{ "error": … }`) | `BLOB_READ_WRITE_TOKEN` absent ou invalide → `handleUpload` échoue | Créer/relier le store Blob sur Vercel (l'erreur n'est jamais 401 ni 500 sur cette route) |
| Aucune erreur, juste timeout | Cache navigateur stale | Hard refresh (Ctrl+Shift+R) ou navigation privée |
| `413 Payload Too Large` | Voir note ci-dessous | Vérifier l'upload direct |

> **Taille des fichiers** : la limite **produit** est **10 Mo** côté Blob
> (`maximumSizeInBytes: 10 * 1024 * 1024` dans
> [upload.ts](../src/pages/api/upload.ts)) **et** côté `/api/lead`
> (`MAX_FILE_BYTES = 10 * 1024 * 1024`, [lead.ts](../src/pages/api/lead.ts)). Le
> `413` à **4,5 Mo** est la limite de *payload* des fonctions serverless Vercel :
> elle ne se déclenche que si le client n'utilise **pas** l'upload direct
> `@vercel/blob/client` (et fait transiter le fichier par le serverless). Le
> client doit importer `@vercel/blob/client` (pas `@vercel/blob` côté serveur),
> cf. [upload.ts](../src/pages/api/upload.ts).

### Formulaire de devis : tous les leads passent sans widget anti-bot

**Symptôme** : aucune vérification Turnstile, les leads partent même sans
résoudre le widget.

**Cause** : `TURNSTILE_SECRET_KEY` (et/ou `PUBLIC_TURNSTILE_SITE_KEY`) non
définies → la vérification est **sautée** (*fail-open*, utile en dev). Dès que le
secret est présent, tout lead sans jeton valide est refusé en **403** (cf.
[lead.ts](../src/pages/api/lead.ts)).

**Fix** : définir les deux variables Turnstile (site + secret) sur Vercel pour
activer la protection.

### Formulaire de devis : "Vérification anti-robot échouée" (403)

**Cause** : `TURNSTILE_SECRET_KEY` est défini, mais le jeton est manquant,
expiré (~5 min) ou réutilisé (usage unique).

**Note (fail-open vs fail-closed)** : `verifyTurnstile` fait du **fail-open** sur
une panne réseau ou une réponse HTTP non-2xx de Cloudflare (on préfère un rare
spam à la perte de leads pendant une indisponibilité), mais **fail-closed** sur
un verdict `success:false` clair → dans ce dernier cas, le lead est bloqué en
403. Recharger la page régénère un jeton frais.

### Pièce jointe ignorée (lead créé sans le fichier)

**Symptôme** : un lead est bien créé, mais une pièce jointe n'apparaît pas dans
le CRM.

**Cause** : l'allowlist **anti-SSRF** (CWE-918) de
[lead.ts](../src/pages/api/lead.ts) n'accepte que des URLs **https** dont l'hôte
finit par `.public.blob.vercel-storage.com` (parseur WHATWG `new URL().hostname`,
+ `redirect: 'manual'` pour fermer la SSRF par redirection). Une PJ hébergée sur
un autre store/host est **silencieusement rejetée** (`attachFile` renvoie
`false`) - le lead est créé **sans** la PJ (non bloquant : mieux vaut un lead sans
PJ qu'un lead perdu).

**Fix** : s'assurer que les fichiers sont bien uploadés via `/api/upload` sur le
Blob store du projet (domaine `*.public.blob.vercel-storage.com`).

> Divergence volontaire à connaître : `/api/checkout` (visuel produit
> `customAssetUrl`) utilise un filtre plus permissif `.blob.vercel-storage.com`
> (sans le préfixe `.public`), cf. [checkout.ts](../src/pages/api/checkout.ts).
> Les deux routes n'ont pas le même seuil de confiance.

### Liens internes qui font une redirection (308)

**Symptôme** : cliquer sur un lien interne provoque un rebond HTTP.

**Cause** : `trailingSlash: 'never'` dans
[astro.config.mjs](../astro.config.mjs) → l'adaptateur Vercel émet une **308** de
`/foo/` vers `/foo` (équivalent SEO d'un 301). Un lien écrit avec un slash final
déclenche ce rebond à chaque clic.

**Fix** : écrire **tous** les liens internes **sans** slash final.

### Erreur "applyPolyfills is not exported" au build

**Cause** : `@astrojs/vercel@<10` est incompatible avec Astro 6.4 (export
`applyPolyfills` retiré).

**État du socle** : déjà résolu - `package.json` épingle
`@astrojs/vercel@^10.0.6` et `astro@^6.4.6`. Conserver ce garde-fou : **ne pas
downgrader `@astrojs/vercel` sous la v10** (notamment ne pas accepter un
`npm audit fix --force` qui propose un retour en v8.x).

### Mail de confirmation Stripe non reçu en mode test

**Comportement attendu**. Stripe **n'envoie jamais** d'email de reçu en mode
test, même si l'option est cochée. Les reçus existent dans le dashboard mais ne
partent pas par email. Pour tester l'envoi : page du paiement dans le dashboard
test → bouton "Send receipt" manuel.

En mode live, vérifier : Stripe Dashboard → Settings → Customer emails →
"Successful payments" coché.

### CSP cassée après modif

**Symptôme** : le navigateur affiche encore l'ancienne CSP en console malgré un
déploiement réussi.

**Cause** : cache navigateur local (le HTML servi porte la nouvelle CSP, mais le
navigateur garde l'ancienne en mémoire).

**Fix** :
1. Hard refresh (Ctrl+Shift+R / Cmd+Shift+R).
2. Si ça ne marche pas : DevTools → Network → cocher "Disable cache" et refresh.
3. Sinon : F12 → Application → Storage → Clear site data → reload.
4. Vérifier en navigation privée pour confirmer que le serveur sert bien la
   nouvelle CSP.

Pour vérifier ce que le serveur envoie réellement :
```bash
# newkf2026-3.vercel.app = domaine de STAGING (remplacer par www.kontfeel.fr après bascule prod)
curl -sI https://newkf2026-3.vercel.app/test-stripe | grep -i -E 'content-security|strict-transport'
```

### Build local échoue avec "Node.js v20.x is not supported"

**Cause** : Astro 6.4 exige Node ≥ 22.12 (`engines` dans `package.json`,
`.nvmrc → 22`). La version par défaut du système est souvent Node 20.

**Fix** : `nvm use 22` puis relancer le build. Sur Vercel, `engines` force
l'usage de Node 22.

### Sveltia CMS - fichier non sauvegardé

**Symptôme** : on édite, on clique "Publier" dans Sveltia, mais le commit
n'apparaît pas sur GitHub.

**Cause** : OAuth GitHub expiré, ou le compte connecté n'a pas le push access au
repo.

**Fix** : se déconnecter (icône en haut à droite dans Sveltia) et se reconnecter
avec un compte ayant le push access à `aldokuritsu/newkf-v1-06-2026`.

### Le contenu CMS apparaît mais le build ne le voit pas

**Cause** : le schéma de la content collection (`src/content.config.ts`) ou le
loader glob ne match pas le nouveau fichier.

**Fix** :
- Vérifier que le fichier est dans le bon dossier de collection :
  `src/content/posts/` (md/mdx), `src/content/realisations/` (json),
  `src/content/products-checkout/` (json), `src/content/products-quote/` (json,
  arborescence miroir de l'URL).
- Vérifier que les champs requis du schéma Zod sont présents (sinon le build
  échoue avec un message de validation Zod).

> Les silos (`src/content/pages/{silo}/`), `home/` et `hubs/` ne sont **pas** des
> collections : ce sont des JSON importés directement par les routes
> correspondantes (le contrôle de schéma Zod ci-dessus ne concerne que `posts`,
> `realisations` et `products-*`).

## Procédure de mise à jour des dépendances

```bash
# Inspection
npm outdated

# Mise à jour patches/minor (safe)
npm update

# Mise à jour majeure d'une dep critique
npm install astro@latest @astrojs/vercel@latest
npm run build  # vérifier que ça compile encore

# Vulnérabilités
npm audit
# NE PAS faire npm audit fix --force sans vérifier
# que ça ne downgrade pas une dep critique (cf. @astrojs/vercel épinglé à ^10).
```

## Backup et historique

- **Code** : Git → GitHub. `git log` = historique complet.
- **Contenu CMS** : commits Git via Sveltia. Aucun backup séparé nécessaire (un
  commit Git par publication).
- **Visuels uploadés (Blob)** : pas de backup automatique. Pour les exporter :
  itérer via `list()` du SDK `@vercel/blob` et copier ailleurs.
- **Stripe data** : Stripe Dashboard. Export possible via API ou interface.
- **Leads** : stockés dans le CRM Kontfeel (API Leads) - pas dans ce repo. Le
  site ne conserve aucune donnée de lead (pas de base de données).

## Surveillance

| Aspect | Outil |
|---|---|
| Builds Vercel | Email automatique sur build failed |
| Erreurs runtime | Vercel → Project → Logs (gratuit, rétention 7 jours) |
| Stripe | Dashboard → Logs |
| Uptime | Aucun monitoring custom configuré. Pour ajouter : UptimeRobot ou Better Uptime. |
| Performance | Vercel Speed Insights (à activer si besoin, payant) |
