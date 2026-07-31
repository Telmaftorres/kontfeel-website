# Architecture

> Documentation de reprise - livraison **NewKF V1 06-2026**. L'état décrit ici
> est celui du repo `aldokuritsu/newkf-v1-06-2026`, branche `main`. Voir aussi
> [README.md](./README.md) (index + résumé en une minute).

## Stack

| Couche | Techno | Version | Rôle |
|---|---|---|---|
| Framework | Astro | `^6.4.6` | Génération site (SSG) + endpoints SSR |
| UI | React + Astro | React `^19.2` | Composants interactifs (peu utilisés) |
| Style | Tailwind CSS via Vite | `^4.2` | Plugin `@tailwindcss/vite` (Tailwind v4, pas PostCSS) |
| Adapter | `@astrojs/vercel` | `^10.0` | Déploiement serverless Vercel |
| Sitemap | `@astrojs/sitemap` | `^3.7` | Sitemap filtré (cf. `SITEMAP_EXCLUDE`) |
| CMS | Sveltia CMS | `0.158.1` (pinné) | Édition de contenu, écrit sur GitHub |
| Paiement | Stripe | `22.1.1` (pinné, **sans** `^`) | Checkout hosted page |
| Stockage | Vercel Blob | `@vercel/blob` `^2.3.3` | Upload de visuels client |
| Markdown | marked + isomorphic-dompurify | `^18` / `^3.11` | Rendu markdown CMS sanitizé |

- **Node** : `>=22.12.0` requis (`engines` dans [package.json](../package.json) ;
  `.nvmrc` = `22`).
- **`overrides`** (épinglages de transitives, raisons CVE / compat) :
  `vite ^7.3.5`, `path-to-regexp ^6.3.0`, `@babel/core ^7.29.6`,
  `dompurify ^3.4.9`, `js-yaml ^4.2.0`, `tar ^7.5.16`, et `undici` à deux
  niveaux (`^6.27.0` sous `@vercel/blob`, `^7.28.0` sous `jsdom`).
- Nom du package : `astrosveltia2026`.

## Mode de rendu

`output: 'static'` dans [astro.config.mjs](../astro.config.mjs).

- **Tout est SSG par défaut** - les pages produites au build sont des fichiers
  HTML statiques servis par le CDN Vercel.
- **`trailingSlash: 'never'`** : les URLs canoniques sont **sans** slash final.
  L'adaptateur Vercel traduit ce choix en **redirection automatique 308** de
  `/foo/` vers `/foo` (équivalent SEO d'un 301). ⚠️ **Tous les liens internes
  doivent être écrits sans slash final** (sinon rebond 308 à chaque clic).
- **Intégrations** : `react()` et `sitemap({ filter })`.

### Routes opt-in en SSR (`prerender = false`)

L'adapter Vercel transforme ces routes en fonctions serverless Node ; le reste
reste statique. On distingue les **3 endpoints API** des **autres pages SSR**.

**3 endpoints API** (dans [src/pages/api/](../src/pages/api/)) :

- `POST /api/checkout` - crée une session Stripe Checkout (hosted page) -
  [src/pages/api/checkout.ts](../src/pages/api/checkout.ts)
- `POST /api/upload` - délivre un client token Vercel Blob (upload de visuels
  client) - [src/pages/api/upload.ts](../src/pages/api/upload.ts)
- `POST /api/lead` - **NOUVEAU**. Reçoit le formulaire de devis/contact et le
  relaie en **serveur-à-serveur** vers l'API REST Kontfeel -
  [src/pages/api/lead.ts](../src/pages/api/lead.ts) (cf. [section dédiée](#post-apilead--réception-des-leads)).

**Autres pages SSR** (hors `/api`) :

- `GET /success` - récupère la session Stripe Checkout pour l'affichage de
  confirmation - [src/pages/success.astro](../src/pages/success.astro)
- **Garde admin Sveltia** - [src/pages/studio-25ddcc5e09/](../src/pages/studio-25ddcc5e09/) :
  `index.astro` (rendu de l'admin derrière la garde), `auth.ts` (login),
  `logout.ts` (déconnexion). Toutes en `prerender = false` (cf.
  [Sveltia CMS & garde admin](#sveltia-cms--garde-admin)).

> ⚠️ L'ancienne doc parlait de « trois routes SSR » : c'est faux. Il y a
> **3 endpoints `/api/*`** plus `/success` et **3 routes** sous
> `studio-25ddcc5e09/`.

## POST /api/lead - réception des leads

[src/pages/api/lead.ts](../src/pages/api/lead.ts) remplace l'ancien endpoint PHP
`PUBLIC_DEVIS_ENDPOINT` (**déprécié, plus lu**). Le formulaire poste sur cette
route (même origine → pas de CORS), qui relaie ensuite à l'**API Leads
Kontfeel** :

- **Base API** : `KONTFEEL_API_BASE ?? 'https://api.kontfeel.fr'`.
- **Auth** : en-tête `X-API-Key = KONTFEEL_API_KEY` (serveur uniquement, jamais
  préfixé `PUBLIC_`).
- **Endpoints appelés** :
  - `POST /leads/v1/leads` (création ; on lit `data.data.id_lead`) ;
  - `POST /leads/v1/leads/{id}/fichiers` (pièces jointes, un appel multipart par
    fichier).
- **Cloudflare Turnstile** (anti-bot) : si `TURNSTILE_SECRET_KEY` est **absent**,
  la vérification est **sautée** (*fail-open*, utile en dev) ; sinon, un lead sans
  jeton valide est **refusé (403)**. Vérif via
  `https://challenges.cloudflare.com/turnstile/v0/siteverify`. Site key publique :
  `PUBLIC_TURNSTILE_SITE_KEY`. Politique *fail-open* aussi en cas de panne réseau
  Cloudflare (HTTP non-2xx ou exception → on laisse passer).
- **Honeypot** : champ `website` rempli → réponse `{ ok: true }` silencieuse,
  rien n'est transmis à l'API.
- **Pièces jointes** : `MAX_FILES = 20`, `MAX_FILE_BYTES = 10 Mo`, extensions
  `pdf` / `jpg` / `jpeg` / `png` / `webp`. Le nom de PJ est **reconstruit côté
  serveur** (base ASCII via `NFKD` + charset restreint, suffixée d'un hash
  `sha256` du contenu sur 8 caractères) - jamais le nom brut de l'utilisateur.
- **Anti-SSRF (CWE-918)** : les URLs de PJ doivent être en `https` et leur hôte
  (parseur WHATWG `new URL().hostname`) finir par `.public.blob.vercel-storage.com`.
  Le `fetch` du blob utilise `redirect: 'manual'` pour fermer le résidu SSRF par
  redirection 30x (l'allowlist ne valide que l'URL initiale). Un échec sur une PJ
  ne fait jamais échouer le lead (le lead est déjà créé).

## Content collections

Définies dans [src/content.config.ts](../src/content.config.ts) via le `glob`
loader Astro. **Quatre collections** + du contenu **hors collection** lu par
`readFileSync` / import direct.

| Collection (clé) | Pattern | Base | Volume | Format |
|---|---|---|---|---|
| `posts` | `**/*.{md,mdx}` | `src/content/posts` | **84** | Markdown |
| `realisations` | `*.json` | `src/content/realisations` | **83** | JSON |
| `products-checkout` | `*.json` | `src/content/products-checkout` | **0** (vide) | JSON |
| `products-quote` | `**/*.json` | `src/content/products-quote` | **461** | JSON |

> La clé du record `collections` est bien `'products-checkout'` /
> `'products-quote'` (avec tiret), pas `products`.

### `posts` - articles de blog (84)

Schéma : `title`, `seoTitle?`, `date?`, `description?`, `image?`, `imageAlt?`,
`youtube?` (ID YouTube → embed en tête d'article), `author` (défaut
`"Équipe Kontfeel"`), `category?` (slug de
[src/data/blog-categories.json](../src/data/blog-categories.json)), `tags?`,
`relatedRealisation?`, `relatedLinks?`, `tldr?`.
Servis à `/blog-plv/<slug>`.

### `realisations` - études de cas (83 JSON)

Schéma : `title`, `seoTitle?`, `client`, `sector`, `category?`, `order?`
(tri **ascendant** ; absent ou `9999` → en queue ; `date?` conservé mais retiré
du tri), `description`, `challenge`, `solution`, `results[]`, `image`,
`imageAlt?`, `quote?`, `relatedPost?`, `relatedLinks?`, `tldr?`,
`blocks?` (si présent, remplace l'affichage challenge/solution via
BlockRenderer), `extraBlocks?` (EEAT additif rendu **après** la citation),
`active` (défaut `true`).
Servies par [src/pages/realisations-plv/[slug].astro](../src/pages/realisations-plv/) et
listées par [realisations.astro](../src/pages/realisations.astro) +
[realisations/[category].astro](../src/pages/realisations/). Tri centralisé dans
[src/lib/realisations.ts](../src/lib/realisations.ts).

### `products-checkout` - données Stripe (0 fiche)

Collection **vide** (l'infrastructure est prête, le catalogue Stripe reste à
peupler). Pas de route propre : consommée par `ProductBuyBlock` + `/api/checkout`
+ panier. Schéma : `name`, `shortDescription`, `description`, `price` (`> 0`),
`currency` (`enum eur|usd|gbp|chf`, défaut `eur`), `image`, `imageAlt?`,
`specs?`, `variants?`, `options?`, `shippingCountries` (défaut
`['FR','BE','CH','LU']`), `active` (défaut `true`).

### `products-quote` - fiches « sur devis » (461 JSON)

Le gros du SEO. URL = celle du site d'origine (préservation), servies par le
catch-all [src/pages/[...path].astro](../src/pages/[...path].astro). Le chemin du
fichier **mirroite l'URL** : `products-quote/plv/arche-carton.json` →
`entry.id = "plv/arche-carton"` → `/plv/arche-carton`.
Schéma : `title`, `seoTitle?`, `seoDescription?`, `parentHref`, `parentLabel`,
`siloSlug`, `body` (HTML nettoyé en amont, rendu `set:html`), `image?`,
`imageAlt?`, `gallery[]`, `stripeProductSlug?` (si défini → bloc « Commander en
ligne » `ProductBuyBlock` au lieu du formulaire de devis), `extraBlocks[]` (EEAT
additif rendu sous la fiche).

### Contenu hors collection (lu par `readFileSync` / import direct)

| Source | Lecteur | Rôle |
|---|---|---|
| `src/content/home/index.json` | import direct dans [index.astro](../src/pages/index.astro) | Home |
| `src/content/hubs/{display-plv,impression}.json` | `readFileSync` dans [display-plv/index.astro](../src/pages/display-plv/), [impression/index.astro](../src/pages/impression/) | Pages hub |
| `src/content/pages/<chemin>.json` | `readFileSync` dans [[...path].astro](../src/pages/[...path].astro) (et `search-index.json.ts`) | Contenu des **silos** (piliers ET enfants) |

Les **7 silos** (sous `src/content/pages/`, chacun `<slug>.json` + dossier
éventuel) : `plv-carton`, `presentoir-comptoir`, `presentoir-sol`,
`signaletique-et-lineaire`, `packaging-et-coffrets`, `solutions-metiers`,
`stand-evenementiel`.

> Il n'existe **ni** dossier `src/content/silos/` **ni** dossier
> `src/content/products/` (l'ancienne doc les citait à tort).

## Routing

Tous les fichiers sous [src/pages/](../src/pages/) :

```
src/pages/
├── index.astro                          /                         (home, import home/index.json)
├── 404.astro                            /404
├── [...path].astro                      catch-all : silos + products-quote (cf. ci-dessous)
├── api/
│   ├── checkout.ts                      POST /api/checkout         (SSR)
│   ├── upload.ts                        POST /api/upload           (SSR)
│   └── lead.ts                          POST /api/lead             (SSR)
├── blog-plv.astro                       /blog-plv                  (liste)
├── blog-plv/
│   ├── [slug].astro                     /blog-plv/<slug>           (article)
│   ├── conseils-et-astuces-plv.astro
│   ├── coup-de-projecteur-sur-limpression-de-plv.astro
│   ├── divers.astro
│   ├── experience-shopper.astro
│   ├── graphisme-plv.astro
│   ├── guide-plv.astro
│   ├── lexique-plv.astro
│   ├── plv-durable-et-rse.astro
│   └── salons.astro                     (9 pages catégorie blog)
├── realisations.astro                   /realisations              (liste)
├── realisations/[category].astro        /realisations/<cat>
├── realisations-plv/[slug].astro        /realisations-plv/<slug>
├── display-plv/index.astro              /display-plv               (hub, readFileSync hubs/)
├── impression/index.astro               /impression                (hub, readFileSync hubs/)
├── plv/index.astro                      /plv
├── success.astro                        /success                   (SSR)
├── cancel.astro                         /cancel
├── test-stripe.astro                    /test-stripe               (page de test interne)
├── digital.astro, display.astro,
│   mobilier.astro, stand.astro          (pages orphelines, exclues du sitemap)
├── cgv.astro, mentions-legales.astro,
│   politique-de-confidentialite.astro   (pages légales, LegalLayout)
├── contact.astro, devis.astro
├── plan-du-site.astro                   /plan-du-site
├── search-index.json.ts                 /search-index.json         (index de recherche, prerender)
└── studio-25ddcc5e09/                   admin Sveltia (SSR) : index.astro + auth.ts + logout.ts
```

### Le catch-all `[...path].astro`

Une **route récursive unique** sert **deux** types de pages via
`getStaticPaths()` :

1. **Silos** (1 à 3 niveaux : rubrique › catégorie › sous-catégorie) - itère
   `walkSilos()` de [src/data/silos.ts](../src/data/silos.ts). Pour chaque nœud,
   le chemin du JSON de contenu est `src/content/pages/<segs>.json` où
   `segs = [...ancestors.slug, node.slug].join('/')` (chemin hiérarchique,
   **indépendant** de l'URL publique). L'URL publique vient de `node.href` (custom
   possible, donc peut différer du chemin de fichier ; `params.path =
   node.href` sans slash initial/final). Layout : `PillarLayout` (profondeur 0) ou
   `ChildLayout` (profondeur ≥ 1).
2. **Fiches `products-quote`** - `getCollection('products-quote')`,
   `params.path = entry.id` (miroir de l'URL d'origine). Layout : `ProductLayout`.

Aucun conflit : les top-level des URLs produits d'origine (`plv`,
`mobilier-commercial`, `design-plv`…) ne chevauchent pas les 7 rubriques silos,
et cette route « rest » a la priorité de routage la plus basse (ne génère que les
chemins de `getStaticPaths()`).

> ⚠️ Il n'existe **aucun** dossier `src/pages/[silo]/`. Les patterns
> `[silo]/index.astro` et `[silo]/[slug].astro` de l'ancienne doc sont supprimés.

`src/data/silos.ts` reste la source de vérité de l'arborescence (URLs + menu) ;
il est **généré** par `scripts/gen-arbo-2026.mjs` (script *non commité* dans ce
socle - cf. en-tête de `silos.ts`). Pour ajouter une page enfant : ajouter
l'entrée dans `silos.ts` **et** créer le JSON correspondant dans
`src/content/pages/`.

## Système de blocs

Les pages (home, silos, hubs, fiches) sont composées d'une liste de **blocs**
sérialisés en JSON. Chaque bloc a un champ `_template` qui identifie son type.
[BlockRenderer.astro](../src/components/blocks/BlockRenderer.astro) fait le
dispatch vers le bon composant.

```jsonc
{
  "blocks": [
    { "_template": "hero", "heading": "…", "image": "…" },
    { "_template": "text_editorial", "content": "## Markdown…" },
    { "_template": "product_buy", "productSlug": "totem-carton-automatique" },
    { "_template": "cta_banner", "heading": "…", "btnLabel": "…" }
  ]
}
```

> Sur une fiche `products-quote`, le champ de la collection est
> `stripeProductSlug` ; [ProductLayout.astro](../src/layouts/ProductLayout.astro)
> le passe au `ProductBuyBlock` sous la clé `productSlug` (le bloc lit
> `block.productSlug` pour charger `products-checkout/{productSlug}.json`).

**14 blocs** (cf. [src/components/blocks/](../src/components/blocks/) - 15
fichiers `.astro` dont `BlockRenderer`) :

| `_template` | Composant | Usage |
|---|---|---|
| `hero_home` | HeroHomeBlock | Hero d'accueil (large, avec stats) |
| `hero` | HeroBlock | Hero pilier/enfant (markdown intro sanitizé) |
| `solutions_grid` | SolutionsGridBlock | Grille de cartes solutions |
| `products_grid` | ProductsGridBlock | Grille de cartes produit |
| `client_logos` | ClientLogosBlock | Bandeau logos clients |
| `process` | ProcessBlock | Étapes numérotées |
| `eco_section` | EcoBlock | Section éco-responsabilité |
| `realizations` | RealizationsBlock | Galerie de réalisations |
| `testimonials` | TestimonialsBlock | Témoignages clients |
| `comparison_table` | ComparisonTableBlock | Tableau comparatif |
| `text_editorial` | TextEditorialBlock | Markdown long sanitizé |
| `faq` | FAQBlock | Q&R + JSON-LD FAQPage |
| `cta_banner` | CTABannerBlock | Bandeau CTA |
| `product_buy` | ProductBuyBlock | E-commerce Stripe (cf. ecommerce.md) |

### Ajouter un nouveau bloc

1. Créer `src/components/blocks/MonBloc.astro` (TypeScript + scoped styles).
2. Importer et enregistrer dans `BlockRenderer.astro` :
   ```ts
   import MonBloc from './MonBloc.astro'
   // ...
   if (template === 'mon_bloc') return <MonBloc key={i} block={block} />
   ```
3. Ajouter le schéma du bloc dans
   [public/studio-25ddcc5e09/config.yml](../public/studio-25ddcc5e09/config.yml)
   sous `_blockDefs.blocks_field.types` pour qu'il soit éditable dans Sveltia.

## Layouts, lib et data

### Layouts ([src/layouts/](../src/layouts/))

| Layout | Rôle |
|---|---|
| `BaseLayout` | Coque HTML commune (head, `<link rel=canonical>` ⛳ désactivé en staging, navbar, footer) |
| `ChildLayout` | Pages silos enfants (profondeur ≥ 1) |
| `LegalLayout` | Pages légales (CGV, mentions, confidentialité) |
| `PillarLayout` | Pages silos piliers (profondeur 0) |
| `ProductLayout` | Fiches `products-quote` (body `set:html` + galerie + extras) |

### lib ([src/lib/](../src/lib/))

| Module | Rôle |
|---|---|
| `admin-auth` | Garde SSR de l'admin Sveltia (HMAC session + scrypt + anti-brute-force) |
| `blockNav` | Construit la liste d'ancres de `<SubNav>` à partir des blocs |
| `obfuscate` | Encodage XOR+hex pour cacher des URLs aux crawlers (pas un secret) |
| `realisations` | Source unique de tri des réalisations (par `order` asc) |
| `seo` | Constantes + helpers schema.org (JSON-LD, `abs()`) |

### data ([src/data/](../src/data/))

| Fichier | Rôle |
|---|---|
| `silos.ts` | Arborescence du site (routage + menu) - **généré** par `gen-arbo-2026.mjs` (non commité) |
| `mega-menus.ts` | Configs de mega-menus contextuels par rubrique |
| `blog-categories.json` | Catégories de blog (slug → libellé) |
| `realisation-categories.json` | Catégories de réalisations |
| `maillage-plan.json` | Plan de maillage interne (cocon sémantique) |

### Index de recherche

[search-index.json.ts](../src/pages/search-index.json.ts) (`prerender = true`)
génère un index de recherche **statique**, limité à l'offre commerciale (silos
via `walkSilos()` + fiches `products-quote`). Il **exclut volontairement** le
blog, les réalisations et les catégories de réalisations.

## Sveltia CMS & garde admin

> ⚠️ Contredit l'ancienne doc « pas d'auth sur la prod » : il **y a** désormais
> une garde SSR ([src/lib/admin-auth.ts](../src/lib/admin-auth.ts) +
> [src/pages/studio-25ddcc5e09/](../src/pages/studio-25ddcc5e09/)).

- **Admin** : `/studio-25ddcc5e09` (route **obscurcie**), `noindex` via
  `vercel.json` et **exclue du sitemap** (`SITEMAP_EXCLUDE`).
- **Backend** : GitHub OAuth (repo `aldokuritsu/NewKF2026-3`, branche `main`) →
  écrit directement des commits.
- **Config** :
  [public/studio-25ddcc5e09/config.yml](../public/studio-25ddcc5e09/config.yml)
  (et non `public/admin/`, qui **n'existe pas**).
- **Script CMS** : `@sveltia/cms@0.158.1` (pinné), chargé depuis `unpkg.com`
  dans [studio-25ddcc5e09/index.astro](../src/pages/studio-25ddcc5e09/).

**Garde d'authentification SSR - 3 couches** :

1. **Chemin obscurci** : `ADMIN_BASE = '/studio-25ddcc5e09'`.
2. **Login + cookie de session** signé **HMAC-SHA256** (`kf_admin_session`),
   TTL **8 h** (`SESSION_TTL_MS = 8 * 60 * 60 * 1000`). Mot de passe au format
   `salt:hashHex` : `scryptSync(password, salt, 32)`, comparé en
   `timingSafeEqual`. `isConfigured()` exige `SESSION_SECRET` + `ADMIN_USERNAME`
   + `ADMIN_PASSWORD_HASH`.
3. **Anti-brute-force best-effort** : `MAX_ATTEMPTS = 3` sur une fenêtre de
   **15 min**, compteur mémoire par instance + cookie signé `kf_admin_attempts`.
   ⚠️ Le compteur mémoire n'est **pas** partagé entre instances serverless
   Vercel → quota potentiellement légèrement dépassé ; brancher Vercel KV /
   Upstash pour un verrouillage strict.

En **dev** (`import.meta.env.DEV`) : cookies non-`Secure` et garde
court-circuitée (édition locale sans les `ADMIN_*`).

Les éditions CMS = des commits Git → Vercel rebuild auto. Pas de DB. Le
versionning des contenus = `git log` sur `src/content/`.

> ⚠️ `scripts/gen-admin-hash.mjs` est **référencé** (`.env.example`) mais **n'est
> pas commité** dans ce socle (aucun dossier `scripts/` à la racine ; seul
> `src/scripts/cart.ts` existe). Pour générer `ADMIN_PASSWORD_HASH` au format
> attendu par `verifyPassword`, utiliser une commande dérivée d'`admin-auth.ts` :
>
> ```bash
> node -e "const c=require('crypto');const p=process.argv[1];const s=c.randomBytes(16).toString('hex');console.log(s+':'+c.scryptSync(p,s,32).toString('hex'))" 'MON_MOT_DE_PASSE'
> ```
>
> `SESSION_SECRET` : `openssl rand -hex 32`.

## Variables d'environnement

Convention Astro : sans préfixe `PUBLIC_` = **serveur uniquement**. Référence :
[.env.example](../.env.example).

| Var | Public ? | Usage |
|---|---|---|
| `KONTFEEL_API_KEY` | ❌ serveur | En-tête `X-API-Key` de l'API Leads (`/api/lead`) |
| `KONTFEEL_API_BASE` | ❌ serveur | **Optionnel**. Base de l'API Leads (défaut `https://api.kontfeel.fr`) |
| `PUBLIC_TURNSTILE_SITE_KEY` | ✅ client | Site key Cloudflare Turnstile |
| `TURNSTILE_SECRET_KEY` | ❌ serveur | Secret Turnstile (*fail-open* si absent → vérif sautée) |
| `STRIPE_SECRET_KEY` | ❌ serveur | Sessions Stripe (`/api/checkout`) + récupération session (`/success`) |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✅ client | Clé publishable Stripe |
| `PUBLIC_SITE_URL` | ✅ client | Redirections success/cancel Stripe. Si absente/malformée, dérivée de `new URL(request.url).origin` dans `checkout.ts`. En dev : `http://localhost:4321` |
| `ADMIN_USERNAME` | ❌ serveur | Garde admin Sveltia |
| `ADMIN_PASSWORD_HASH` | ❌ serveur | Hash scrypt `salt:hashHex` du mot de passe admin |
| `SESSION_SECRET` | ❌ serveur | Secret HMAC des cookies de session/tentatives admin |
| `BLOB_READ_WRITE_TOKEN` | ❌ serveur | Vercel Blob - auto-injectée par Vercel quand un store Blob est lié |
| `PUBLIC_DEVIS_ENDPOINT` | - | **DÉPRÉCIÉ** - ancien endpoint PHP des devis, **plus lu** (remplacé par `/api/lead`) |

## Hiérarchie des sources de vérité

```
src/data/silos.ts                      →  arborescence + URLs (généré par gen-arbo-2026.mjs, non commité)
src/content/pages/<chemin>.json        →  contenu des pages silos (piliers ET enfants, via BlockRenderer)
src/content/home/index.json            →  contenu de la home
src/content/hubs/{display-plv,impression}.json →  contenu des pages hub
src/content/products-checkout/*.json   →  catalogue Stripe (collection, VIDE)
src/content/products-quote/*.json      →  461 fiches « sur devis » (collection, catch-all)
src/content/realisations/*.json        →  83 études de cas (collection)
src/content/posts/*.md                 →  84 articles blog (collection)
public/studio-25ddcc5e09/config.yml    →  schéma CMS Sveltia (à tenir à jour avec les blocs)
public/assets/                         →  images, fonts, fichiers statiques
```

## Sitemap & redirections (`astro.config.mjs`)

- **`site`** = `'https://newkf2026-3.vercel.app'` (**STAGING**). ⛳ À remettre sur
  `'https://www.kontfeel.fr'` avant la prod, **et réactiver** le
  `<link rel=canonical>` dans `BaseLayout.astro` (commentaire ⛳ dans le code).
- **Sitemap** : `@astrojs/sitemap` avec `filter` excluant `SITEMAP_EXCLUDE`
  (**match exact** du pathname) : `/success`, `/cancel`, `/test-stripe`,
  `/digital`, `/display`, `/mobilier`, `/stand`, `/studio-25ddcc5e09`. Doit rester
  aligné avec `public/robots.txt`.
- **`redirects`** : raccourcis (`/actualites-plv → /blog-plv`,
  `/realisations-plv → /realisations`, `/showroom-plv → /`,
  `/demande-de-devis → /devis`) **plus** une grande **table 301** d'anciennes
  URLs supprimées/doublons vers la fiche la plus proche (récupération d'équité
  GSC). La normalisation d'accents / %-encoding est gérée dans `vercel.json`.

## Fichiers config notables

| Fichier | Rôle |
|---|---|
| [astro.config.mjs](../astro.config.mjs) | Config Astro (`output: static`, `trailingSlash: never`, adapter Vercel, plugin Tailwind, React, sitemap filtré, redirects) |
| [vercel.json](../vercel.json) | En-têtes HTTP de sécurité (CSP, HSTS, X-Frame-Options, `X-Robots-Tag`, cache) |
| [package.json](../package.json) | Deps + `overrides` (vite `^7.3.5`, path-to-regexp `^6.3.0`, undici, etc.) |
| [tsconfig.json](../tsconfig.json) | Config TypeScript |
| [public/studio-25ddcc5e09/config.yml](../public/studio-25ddcc5e09/config.yml) | Schéma Sveltia CMS |

> L'admin n'est plus servi par un HTML statique sous `public/admin/` : il est
> **rendu côté Astro** par `src/pages/studio-25ddcc5e09/index.astro` (derrière la
> garde SSR), qui injecte le script `@sveltia/cms`.

## Surface de sanitization `set:html`

Le HTML rendu via `set:html` (cf. [security.md](./security.md)) est nettoyé en
amont. Surface réelle :

- `isomorphic-dompurify` est importé par
  [HeroBlock.astro](../src/components/blocks/HeroBlock.astro) et
  [TextEditorialBlock.astro](../src/components/blocks/TextEditorialBlock.astro).
- [ProductLayout.astro](../src/layouts/ProductLayout.astro) (`body` des fiches) et
  [realisations/[category].astro](../src/pages/realisations/) rendent aussi du
  `set:html` (HTML déjà nettoyé en amont).
- [FAQBlock.astro](../src/components/blocks/FAQBlock.astro) n'utilise `set:html`
  que pour le JSON-LD `FAQPage`.

## Dépendances clés et raisons

| Package | Pourquoi |
|---|---|
| `astro@^6.4.6` | Framework. v6.4 (corrections SSG/Actions, Vite 7). |
| `@astrojs/vercel@^10` | v10+ requis pour la compat Astro 6 (la v8 importait `applyPolyfills`, retiré dans Astro 6). |
| `@tailwindcss/vite@^4` | Tailwind v4 = plugin Vite (pas PostCSS). |
| `marked@^18` | Parsing markdown CMS. Sortie passée par DOMPurify. |
| `isomorphic-dompurify@^3.11` | Sanitization XSS du markdown CMS au build. |
| `stripe@22.1.1` | SDK Stripe Node (pinné, sans `^`). Côté serveur uniquement. |
| `@vercel/blob@^2.3.3` | Upload client → Blob via token signé. |
| `fs-extra@^11` | Déclarée en dépendance ; **non importée** dans `src/` actuellement (la lecture des JSON de pages silos passe par `node:fs` `readFileSync` dans `[...path].astro`, `search-index.json.ts`, `display-plv/index.astro`, `impression/index.astro`). |

## Volume de build

≈ **600 pages** au total : 461 `products-quote` + 84 `posts` + 83 réalisations +
silos / hubs / home / pages légales et plates.
