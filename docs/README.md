# Documentation technique - NewKF V1 (livraison 06/2026)

Documentation de reprise pour le site Kontfeel (refonte 2026). Stack : Astro
6.4 + React 19 + Tailwind 4 + Vercel + Sveltia CMS + Stripe + Vercel Blob, avec
réception des leads via l'API REST Kontfeel.

> **État du repo** : `aldokuritsu/newkf-v1-06-2026`, branche `main`, socle de
> livraison « V1 06-2026 ». Le site est encore servi sur un **domaine Vercel de
> staging** - voir [Avant la prod](#avant-la-prod) avant la bascule sur
> `www.kontfeel.fr`.

## Index

| Doc | Contenu |
|---|---|
| [architecture.md](./architecture.md) | Stack, rendering SSG, content collections, système de blocs, catch-all `[...path]`, structure des fichiers |
| [ecommerce.md](./ecommerce.md) | Flow Stripe Checkout, ProductBuyBlock, Vercel Blob upload, `/api/checkout`, `/api/upload`, `/success` |
| [commandes-erp-webhook.md](./commandes-erp-webhook.md) | **(Proposition / en attente)** Remontée des commandes payées vers l'ERP via webhook Stripe, rattachées au lead — archi, mapping, questions ERP, sécurité |
| [security.md](./security.md) | Modèle de menace, CSP, sanitization markdown, supply chain, en-têtes `vercel.json` |
| [operations.md](./operations.md) | Variables d'environnement, setup Vercel, déploiement, troubleshooting |
| [guide-editorial.md](./guide-editorial.md) | Règles éditoriales : types de contenu, templates de blocs, maillage interne, cocon sémantique |

> ⚠️ **Les docs ci-dessus ont été écrites pour l'architecture d'avril** et
> n'intègrent pas encore deux évolutions majeures de cette livraison (décrites
> ci-dessous, faisant foi) :
> - le **formulaire de devis** poste désormais sur `POST /api/lead` qui relaie à
>   l'**API REST Kontfeel** (`https://api.kontfeel.fr`) - l'ancien endpoint PHP
>   (`PUBLIC_DEVIS_ENDPOINT`) est déprécié ;
> - l'**admin Sveltia est protégé** par une garde d'authentification SSR
>   (login + hash + verrouillage), contrairement au « pas d'auth sur la prod »
>   décrit dans `security.md`.

## En une minute

- **Site mostly statique (SSG)** : ~600 pages générées au build
  (461 fiches produits, 84 articles, 83 réalisations, pages silos/hubs/home),
  servies par le CDN Vercel. `output: 'static'`, `trailingSlash: 'never'`.
- **3 routes serverless** (`prerender = false`) :
  - `POST /api/checkout` - création d'une session Stripe Checkout ;
  - `POST /api/upload` - token d'upload Vercel Blob (visuels client) ;
  - `POST /api/lead` - réception du formulaire de devis, relayé en
    serveur-à-serveur vers l'**API Leads Kontfeel**.
- **Contenu en JSON/MD** versionné dans `src/content/`, édité via **Sveltia
  CMS** (commit direct sur GitHub via OAuth), derrière une route admin obscurcie
  et protégée par mot de passe.
- **E-commerce** via Stripe Checkout (hosted page) + upload de visuels custom
  via Vercel Blob (URL passée dans `session.metadata.customAssetUrl`).
  *Aucune fiche `products-checkout` n'est encore active - l'infrastructure est
  prête, le catalogue Stripe reste à peupler.*
- **Devis & contact** : poste sur `/api/lead`, protégé par **Cloudflare
  Turnstile** (anti-bot, *fail-open* tant que les clés ne sont pas définies),
  avec pièces jointes (allowlist anti-SSRF sur le Vercel Blob store).
- **SEO en cocon sémantique** : silos (`src/data/silos.ts`), mega-menus,
  plan de maillage interne, JSON-LD, sitemap filtré, table de redirections 301.
- **Pas de base de données** : tout le contenu est en fichiers versionnés.

## Contenu (`src/content/`)

| Collection | Format | Volume | Rôle |
|---|---|---|---|
| `posts` | `.md` | 84 | Articles de blog (`/blog-plv/<slug>`) |
| `realisations` | `.json` | 83 | Études de cas (`/realisations-plv/<slug>`) |
| `products-quote` | `.json` | 461 | Fiches produits « sur devis », URL d'origine préservée, servies par le catch-all `[...path].astro` |
| `products-checkout` | `.json` | 0 | Données Stripe (prix, variantes, options) - vide pour l'instant |

Les pages d'entrée (`home/`, `hubs/`, `pages/` silos) sont des JSON consommés
directement par des routes dédiées via le **système de blocs** (`BlockRenderer`
+ blocs `hero`, `faq`, `comparison_table`, `testimonials`, `text_editorial`…).

## Setup local

```bash
# Node 22.12+ requis (cf. package.json engines + .nvmrc → 22)
nvm use 22

npm install

# Variables d'env pour le dev local (créer .env - cf. .env.example) :
#   STRIPE_SECRET_KEY=sk_test_xxx
#   PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
#   PUBLIC_SITE_URL=http://localhost:4321
#   BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxx   (Vercel CLI - pour /api/upload)
#   KONTFEEL_API_KEY=xxx                        (API Leads - /api/lead)
#   # Turnstile (optionnel en dev - clés de test Cloudflare) :
#   PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
#   TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
# En dev local la garde de l'admin Sveltia est court-circuitée
# (édition locale possible sans ADMIN_* / SESSION_SECRET).

npm run dev      # → http://localhost:4321
npm run build    # build SSG + bundling des fonctions Vercel
npm run preview  # preview du build
```

### Variables d'environnement

| Variable | Portée | Rôle |
|---|---|---|
| `STRIPE_SECRET_KEY` | serveur | Création des sessions Stripe Checkout |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | client | Clé publique Stripe |
| `PUBLIC_SITE_URL` | client | URL de base pour les redirections success/cancel |
| `KONTFEEL_API_KEY` | serveur | Clé d'API Leads Kontfeel (en-tête `X-API-Key`) |
| `KONTFEEL_API_BASE` | serveur | (optionnel) surcharge de la base API - défaut `https://api.kontfeel.fr` |
| `PUBLIC_TURNSTILE_SITE_KEY` | client | Site key Cloudflare Turnstile |
| `TURNSTILE_SECRET_KEY` | serveur | Secret Turnstile (vérification côté `/api/lead`) |
| `ADMIN_USERNAME` | serveur | Login de l'admin Sveltia |
| `ADMIN_PASSWORD_HASH` | serveur | `<salt>:<hash scrypt>` (jamais le mot de passe en clair) |
| `SESSION_SECRET` | serveur | Signature des cookies de session/tentatives |
| `BLOB_READ_WRITE_TOKEN` | serveur | Token Vercel Blob (auto-fourni en prod Vercel) |

> Les variables **sans préfixe `PUBLIC_`** ne sont jamais exposées au
> navigateur. Sur Vercel, `BLOB_READ_WRITE_TOKEN` est injecté automatiquement
> dès qu'un Blob store est lié au projet.

## Devis & anti-bot

Le formulaire (`DevisForm` / `DevisModal`) poste sur `POST /api/lead` (même
origine, pas de CORS). La route :

1. vérifie le jeton **Cloudflare Turnstile** (sauté si `TURNSTILE_SECRET_KEY`
   absent → *fail-open* pour le dev) ;
2. relaie le lead vers l'API REST Kontfeel `POST /leads/v1/leads` avec la clé
   `X-API-Key` ;
3. attache les pièces jointes (≤ 10 Mo, `pdf/jpg/jpeg/png/webp`), uploadées au
   préalable sur le **Vercel Blob store** via `/api/upload`. Une **allowlist
   anti-SSRF** (`*.public.blob.vercel-storage.com`) empêche de faire récupérer
   au serveur une URL arbitraire.

## Admin (Sveltia CMS)

- Route obscurcie : `/studio-25ddcc5e09` (config `public/studio-25ddcc5e09/config.yml`).
- **Garde SSR** : login + mot de passe (scrypt) + verrouillage **3 essais /
  15 min**. `noindex, nofollow` via `vercel.json`, exclue du sitemap.
- Génération des secrets (le script `scripts/gen-admin-hash.mjs` mentionné dans
  `.env.example` n'est pas commité dans ce socle ; utiliser la commande ci-dessous) :
  ```bash
  # ADMIN_PASSWORD_HASH (format salt:hash scrypt, attendu par verifyPassword) :
  node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(p,s,32).toString('hex'))" '<votre-mot-de-passe>'
  # SESSION_SECRET :
  openssl rand -hex 32
  ```
- Sveltia commit directement sur GitHub via OAuth - pas de base de données.

## Repo & déploiement

- GitHub : `aldokuritsu/newkf-v1-06-2026` (branche `main`).
- Déploiement : **Vercel auto-deploy** sur push vers `main` (adaptateur
  `@astrojs/vercel`, sorties SSR pour les 3 routes `/api/*`).
- Site (staging) : https://newkf2026-3.vercel.app/

## Avant la prod

Réglages de staging à rebasculer avant la mise en ligne sur le domaine final
(cf. commentaires dans `astro.config.mjs` et `BaseLayout.astro`) :

- Remettre `site: 'https://www.kontfeel.fr'` dans `astro.config.mjs`
  (actuellement le domaine Vercel pour l'audit d'URLs).
- Réactiver le `<link rel="canonical">` dans `BaseLayout.astro`.
- Renseigner toutes les variables d'env serveur sur Vercel (Stripe **live**,
  `KONTFEEL_API_KEY`, Turnstile, `ADMIN_*`, `SESSION_SECRET`).

## Conventions de commit

Préfixes utilisés dans les messages : `fix(area):`, `feat(area):`,
`security:`, `docs:`, `chore:`. Un commit = une intention. Aucun amend.
