# E-commerce - Stripe Checkout + Vercel Blob

> **Périmètre de ce document** : il ne couvre QUE le e-commerce Stripe
> (paiement en ligne « Commander »). Le **formulaire de devis** ne passe
> **plus** par ce flow : il poste sur `POST /api/lead` (relai serveur-à-serveur
> vers l'API REST Kontfeel, Turnstile, anti-SSRF) - voir
> [architecture.md](./architecture.md) et [security.md](./security.md).

> **État du catalogue** : la collection `products-checkout` est **vide**
> (0 fiche). Toute l'infrastructure est prête (schéma Zod, `ProductBuyBlock`,
> route `/api/checkout`, panier `cart.ts`, drawer Navbar) mais le **catalogue
> Stripe reste à peupler**. Les exemples de ce document (ex. `totem-carton-…`)
> sont **purement illustratifs** : aucune fiche correspondante n'existe à ce
> jour.

## Vue d'ensemble du flow

Deux entrées vers `/api/checkout` partagent la même mécanique serveur :

- **Achat direct** (`ProductBuyBlock`, bouton « Commander maintenant ») -
  POST d'un **article unique** (`{ slug, … }`, mode legacy).
- **Panier** (drawer de la `Navbar`, bouton « Commander ») - POST d'un
  tableau **multi-articles** (`{ items: [...] }`).

```
┌──────────┐                                        ┌────────────┐
│ Client   │                                        │ Vercel CDN │
│ (browser)│                                        │ (HTML SSG) │
└────┬─────┘                                        └─────┬──────┘
     │ 1. GET /plv-carton/totem-carton-automatique         │
     │◄────────── HTML statique avec ProductBuyBlock ──────│
     │
     │ 2. (optionnel) POST /api/upload    ┌─────────────────┐
     │ ──────────────────────────────────▶│ Astro serverless │
     │ ◄── { clientToken } ──────────────  │ /api/upload      │
     │                                     └─────────────────┘
     │
     │ 3. PUT du fichier             ┌─────────────────┐
     │ ────────────────────────────▶│ Vercel Blob     │
     │ ◄── { url: ".blob.vercel-storage.com/..." } ─│
     │
     │ 4a. ACHAT DIRECT : POST /api/checkout
     │   { slug, variantId, optionIds, quantity, customAssetUrl }
     │ ─────────────────────────▶│ /api/checkout    │── stripe.checkout.sessions.create() ──▶ Stripe
     │
     │ 4b. PANIER : POST /api/checkout
     │   { items: [ { slug, quantity, variantId, optionIds, customAssetUrl }, … ] }
     │ ─────────────────────────▶│ /api/checkout    │── stripe.checkout.sessions.create() ──▶ Stripe
     │ ◄── { url: "checkout.stripe.com/..." } ──────│
     │
     │ 5. window.location = url
     │ ────────────────▶ Stripe Checkout (hosted)
     │
     │ 6. Paiement confirmé → redirect vers /success?session_id=cs_...
     │
     │ 7. GET /success?session_id=...   ┌─────────────────┐
     │ ──────────────────────────────▶│ /success.astro   │── stripe.checkout.sessions.retrieve() ──▶ Stripe
     │ ◄── HTML récap (statut, montant, email, session ID) ─│
```

Côté serveur, `/api/checkout` **normalise** les deux entrées en un même tableau
d'articles : `Array.isArray(body.items) && body.items.length ? body.items : [body]`.
Le mode legacy « slug unique » n'est qu'un panier à un élément.

## Pré-requis Vercel

Avant que ça marche en prod il faut :

1. **STRIPE_SECRET_KEY** dans les env vars du projet Vercel (mode test :
   `sk_test_...`, mode live : `sk_live_...`).
2. **Vercel Blob store** créé : Dashboard → projet → Storage → Create →
   Blob → choisir un nom. Vercel ajoute automatiquement
   `BLOB_READ_WRITE_TOKEN` aux env vars.
3. **PUBLIC_SITE_URL** est **optionnelle**, mais elle **prime** si elle est
   définie ET valide. `checkout.ts` calcule l'origine ainsi :
   `isValidHttpUrl(PUBLIC_SITE_URL) ? PUBLIC_SITE_URL : new URL(request.url).origin`.
   Autrement dit : si `PUBLIC_SITE_URL` est une URL `http(s)` valide, elle est
   utilisée pour les URLs `success`/`cancel` ; sinon fallback sur l'origine
   dérivée de `request.url`. Un typo (`ttps://…`) la rend invalide → fallback.
   `.env.example` la fixe à `http://localhost:4321` pour le dev.

## Schéma produit

Fichier : `src/content/products-checkout/{slug}.json`. Schéma défini dans
[src/content.config.ts](../src/content.config.ts) (collection `products-checkout`) :

```jsonc
// EXEMPLE ILLUSTRATIF - aucune fiche réelle n'existe encore (collection vide).
{
  "name": "Totem carton automatique",
  "shortDescription": "Description courte affichée à côté de l'image.",
  "description": "Description longue passée à Stripe Checkout (tronquée à 500 chars).",
  "price": 119.90,                  // prix de base TTC en EUR (utilisé si pas de variant), > 0
  "currency": "eur",                // eur | usd | gbp | chf (défaut eur)
  "image": "/assets/produits/x.jpg", // URL relative (transformée en absolue dans Stripe images[])
  "imageAlt": "Texte alt",          // optionnel
  "specs": [                        // optionnel, affiché dans le bloc
    { "label": "Format", "value": "50 × 190 cm" }
  ],
  "variants": [                     // optionnel - si défini, le client DOIT en choisir une
    { "id": "f50x190", "label": "50 × 190 cm", "price": 119.90, "default": true }
  ],
  "options": [                      // optionnel - checkboxes multi-choix, chaque option = une ligne Stripe
    { "id": "porte-flyers", "label": "Porte-flyers A5", "price": 22.00 } // price >= 0
  ],
  "shippingCountries": ["FR", "BE", "CH", "LU"],  // défaut FR/BE/CH/LU - ISO codes pour shipping_address_collection
  "active": true                    // défaut true ; false → checkout refuse 400 "Produit non disponible"
}
```

Validation Zod automatique au build via Astro Content Collections (`price` et
`variants[].price` strictement positifs, `options[].price` ≥ 0).

> La collection `products-checkout` n'a **pas de route propre** : elle est
> consommée par `ProductBuyBlock`, `/api/checkout`, le panier et le JSON-LD
> `Product` de `ProductLayout.astro`.

## Lien products-quote → bascule devis ↔ commande

Le cœur du e-commerce repose sur un champ de la collection **`products-quote`**
(461 fiches « sur devis ») : `stripeProductSlug?`
([content.config.ts](../src/content.config.ts), schéma `products-quote`).

- Si `stripeProductSlug` est **absent** → la fiche affiche le **formulaire de
  demande de devis** (ancre `#demande-de-devis`, géré par `/api/lead`).
- Si `stripeProductSlug` est **défini** →
  [ProductLayout.astro](../src/layouts/ProductLayout.astro) passe en
  `isShopMode = Boolean(stripeProductSlug)` et rend un **`ProductBuyBlock`** à
  la place du formulaire (heading « Commander en ligne », ancre `#commander`).
  Le slug doit pointer vers une fiche **`products-checkout`** ; le même slug
  alimente aussi le `offers` du JSON-LD `Product`.

En clair : ce sont les fiches `products-quote` qui « activent » le e-commerce
Stripe en se reliant à une fiche `products-checkout`. Tant que le catalogue
`products-checkout` est vide, aucune fiche n'est en mode commande.

## ProductBuyBlock

Bloc CMS réutilisable :
[src/components/blocks/ProductBuyBlock.astro](../src/components/blocks/ProductBuyBlock.astro).
Dispatché par `BlockRenderer.astro` :
`if (template === 'product_buy') return <ProductBuyBlock key={i} block={block} />`.

### Usage dans un JSON de page

```json
{
  "_template": "product_buy",
  "heading": "Commander en ligne",
  "productSlug": "totem-carton-automatique"
}
```

`productSlug` doit correspondre **exactement** au nom du fichier
`src/content/products-checkout/{slug}.json` (sans extension).

### Comportement

- **Server-side** : lit le produit via `getEntry('products-checkout', productSlug)`
  au build. Si introuvable / `productSlug` vide, affiche un bloc d'erreur
  (visible uniquement en dev / build, masqué en prod statique). Le bloc n'est
  rendu que si `product.active`.
- **Client-side** : recalcule le prix total à chaque interaction (variante /
  options / quantité). Variantes en **radio buttons**, options en
  **checkboxes**.
- **Upload Blob lazy-loadé** : le SDK `@vercel/blob/client` n'est **pas** sur le
  critical path. Il est importé dynamiquement à la **1ère sélection de fichier**
  via `window.__loadPbBlobUpload` (`import('@vercel/blob/client')`). L'upload
  se fait ensuite par `upload(file.name, file, { access: 'public', handleUploadUrl: '/api/upload' })`
  → le fichier va directement à Blob (pas de payload côté serverless).
- **CSS scoped** : préfixe `.pb-` pour éviter les collisions avec d'autres
  blocs.

### Deux boutons d'action

Le bloc propose **deux** actions côte à côte :

| Bouton (DOM id) | Action |
|---|---|
| **Commander maintenant** (`#pb-checkout-btn`) | `POST /api/checkout` avec `{ slug, quantity, variantId, optionIds, customAssetUrl }` (article unique) puis `window.location = url` Stripe. |
| **Ajouter au panier** (`#pb-addcart-btn`) | `window.__kfCart.add({ slug, name, qty, variantId, variantLabel, optionIds, optionLabels, unitPrice, currency, image, customAssetUrl })` puis `window.__kfCart.openDrawer()`. Le bouton poll le singleton `__kfCart` (exposé par la Navbar) avant d'agir. |

`unitPrice` n'est qu'un **prix d'affichage** pour le drawer ; le prix réel est
**toujours** recalculé serveur dans `/api/checkout`.

### Limites du bloc

- Un seul bloc `product_buy` par page (les IDs DOM sont fixes : `pb-qty`,
  `pb-checkout-btn`, `pb-addcart-btn`, etc.). Si on veut plusieurs blocs par
  page, il faut scope les IDs par index.
- Pas de variantes en stepper / sélecteur déroulant : uniquement radio
  buttons (pour 4-6 options max). Au-delà, à refaire.

## Panier (cart.ts + drawer Navbar)

Code : [src/scripts/cart.ts](../src/scripts/cart.ts). Drawer dans
[src/components/Navbar.astro](../src/components/Navbar.astro).

Le panier est **100 % côté client** - aucun backend, aucune base de données.

- **Persistance** : `localStorage`, clé `kf_cart_v1`.
- **Singleton** : exposé sur `window.__kfCart` de façon idempotente (créé une
  seule fois par la Navbar) ; utilisable depuis n'importe quel script une fois
  la Navbar chargée.
- **Réactivité même page** : `CustomEvent('kf-cart-change')` sur `window` à
  chaque écriture.
- **Réactivité multi-onglets** : event natif `storage`.
- **Ouverture du drawer** : `CustomEvent('kf-cart-open')` (émis par
  `openDrawer()`, écouté par la Navbar via `onOpenRequest`).
- **Vidage auto après paiement** : à l'initialisation du singleton, si
  `location.pathname` (slash final retiré) `=== '/success'`, le panier est
  vidé (`localStorage.removeItem('kf_cart_v1')`).

### API `window.__kfCart`

| Méthode | Rôle |
|---|---|
| `all()` | Lit toutes les lignes (`CartLine[]`). |
| `add(line)` | Ajoute une ligne (fusionne si même `id` = slug\|variant\|options\|asset). Quantité bornée `[1, 99]`. |
| `setQty(id, qty)` | Fixe la quantité d'une ligne (bornée `[1, 99]`). |
| `remove(id)` | Supprime une ligne. |
| `clear()` | Vide le panier. |
| `count()` | Nombre total d'articles (somme des `qty`). |
| `total()` | Total **d'affichage** (somme `unitPrice × qty`) - le total réel est établi par Stripe. |
| `currency()` | Devise de la 1ère ligne (défaut `eur`). |
| `checkoutItems()` | Payload minimal pour `/api/checkout` : `[{ slug, quantity, variantId, optionIds, customAssetUrl }]` - **slugs/ids only, aucun prix**. |
| `openDrawer()` | Demande l'ouverture du drawer (`kf-cart-open`). |
| `onChange(cb)` | S'abonne aux changements (même page + multi-onglets). |
| `onOpenRequest(cb)` | S'abonne aux demandes d'ouverture du drawer. |

> ⚠️ `unitPrice` n'est qu'un prix **d'affichage**. Le prix autoritatif est
> **toujours** recalculé serveur dans `/api/checkout` à partir de
> `slug`/`variantId`/`optionIds`. Ne jamais faire confiance au prix client.

Le bouton « Commander » du drawer poste `JSON.stringify({ items: cart.checkoutItems() })`
sur `/api/checkout` (mode panier multi-articles).

## /api/checkout

Fichier : [src/pages/api/checkout.ts](../src/pages/api/checkout.ts).
`prerender = false` → fonction serverless Vercel.

### Payload accepté

Deux formes, normalisées en interne :

```jsonc
// Achat direct (article unique, legacy)
POST /api/checkout
Content-Type: application/json
{
  "slug": "totem-carton-automatique",   // requis, doit matcher un produit
  "quantity": 1,                         // optionnel, borné [1, 99]
  "variantId": "f50x190",                // requis si le produit a des variants
  "optionIds": ["porte-flyers"],         // optionnel, filtré contre options du produit
  "customAssetUrl": "https://….blob.vercel-storage.com/x.jpg"  // optionnel, validé
}
```

```jsonc
// Panier (multi-articles)
POST /api/checkout
Content-Type: application/json
{
  "items": [
    { "slug": "totem-…", "quantity": 2, "variantId": "f50x190", "optionIds": [], "customAssetUrl": null },
    { "slug": "kakemono-…", "quantity": 1, "variantId": null, "optionIds": ["œillets"], "customAssetUrl": null }
  ]
}
```

### Réponse

```json
200 OK
{ "url": "https://checkout.stripe.com/c/pay/cs_test_..." }
```

```json
400/404/500
{ "error": "Message lisible" }
```

### Logique

1. Normalisation : `Array.isArray(body.items) && body.items.length ? body.items : [body]`,
   puis nettoyage de chaque article (slug requis, `quantity` bornée `[1, 99]`,
   `optionIds` en tableau, `customAssetUrl` validée - sinon `null`).
2. Pour chaque article, `buildItem()` fait `getEntry('products-checkout', item.slug)`
   - lookup serveur du produit (404 si introuvable, 400 si `active === false`).
3. Validation `variants` (obligatoire si le produit en a ; 400 si non
   sélectionnée ou invalide) ; `optionIds` filtrés contre la liste réelle des
   `product.options`.
4. Construction des `line_items` Stripe :
   - 1 line_item principal avec le `name` et `price` de la variante choisie
     (ou prix de base), `description` produit **tronquée à 500 chars** ;
   - 1 line_item additionnel par option cochée (chaque option = ligne séparée
     dans le panier Stripe).
   - `adjustable_quantity: { enabled: true, minimum: 1, maximum: 99 }` sur le
     line_item **principal** de chaque article.
5. Validation de l'URL d'image : transformée en absolue via l'origine (`SITE_URL`)
   si relative, **rejetée** (`images[]` omis) si le résultat n'est pas `http(s)`.
6. **Garde-fou devise unique** : une session Stripe = une seule devise. Si le
   panier mélange plusieurs devises → **400** « Le panier contient des produits
   de devises différentes. Commandez-les séparément. »
7. **Pays de livraison** = **intersection** des `shippingCountries` de tous les
   articles du panier ; si l'intersection est vide → fallback sur
   `DEFAULT_SHIPPING = ['FR', 'BE', 'CH', 'LU']`.
8. **Metadata** (voir tableau ci-dessous) écrite **à la fois** sur la session
   (`metadata`) ET sur le PaymentIntent (`payment_intent_data.metadata`). La
   **description** du PaymentIntent est `Visuels personnalisés : <urls>` si au
   moins un visuel custom est présent (sinon non définie).
9. Options de session Stripe : `mode: 'payment'`,
   `billing_address_collection: 'required'`, `phone_number_collection: { enabled: true }`,
   `allow_promotion_codes: true`, `locale: 'fr'`,
   `shipping_address_collection.allowed_countries = <intersection>`.
10. `success_url` = `<SITE_URL>/success?session_id={CHECKOUT_SESSION_ID}`,
    `cancel_url` = `<SITE_URL>/cancel` (cf. section *Pré-requis Vercel* pour
    le calcul de `SITE_URL`).

### Metadata Stripe écrite par le code

Le code écrit le **même** objet `metadata` sur la session et sur le
PaymentIntent. Les clés réelles sont :

| Clé | Contenu | Limite |
|---|---|---|
| `cart` | JSON compact `[{ s, v, o }]` (s=slug, v=variantId, o=optionIds joints `,`) | tronqué à **480** car. |
| `itemCount` | Nombre d'articles distincts (`String(built.length)`) | - |
| `customAssetUrls` | URLs Blob des visuels custom, jointes par `' \| '` (**pluriel**) | tronqué à **480** car. |
| `source` | `'cart'` (si `items[]` ou >1 article) sinon `'direct'` | - |

> ⚠️ Il n'existe **aucune** clé `customAssetUrl` (singulier) dans la metadata :
> les visuels sont regroupés dans **`customAssetUrls`** (pluriel). Voir la note
> sur le bug `/success` ci-dessous.

### Sécurité

- Le **prix vient toujours du serveur** (fichier JSON `products-checkout`),
  jamais du client → pas de manipulation possible
  (`unit_amount: Math.round(basePrice * 100)`).
- `quantity` bornée `[1, 99]` (`Math.min(Math.max(parseInt(...), 1), 99)`).
- `customAssetUrl` validée par `isValidHttpUrl(url) && url.includes('.blob.vercel-storage.com')`
  → un attaquant ne peut pas attacher une URL de site tiers dans la metadata
  Stripe (validation par substring).
- Garde-fou **devise unique** (cf. point 6) → empêche une session incohérente.
- **Pas de rate-limit** actuellement (aucun mécanisme dans le fichier) - cf.
  [security.md](./security.md), point en suspens.

## /api/upload

Fichier : [src/pages/api/upload.ts](../src/pages/api/upload.ts).
`prerender = false`.

Implémente le pattern `handleUpload` officiel de `@vercel/blob/client` :

1. Le client SDK appelle ce endpoint avec un payload `blob.generate-client-token`.
2. Notre handler valide les contraintes (`onBeforeGenerateToken`) :
   - Types autorisés : `image/jpeg`, `image/png`, `image/webp`, `application/pdf`
   - Taille max : `10 * 1024 * 1024` (10 Mo)
   - `addRandomSuffix: true` → empêche la collision si deux clients uploadent
     un fichier du même nom
3. Vercel Blob renvoie un `clientToken` que le SDK utilise pour PUT le
   fichier directement vers le store.

### Pourquoi pas un upload "classique" multipart vers le serverless ?

Vercel a une limite d'environ **4,5 Mo par requête** sur les fonctions
serverless. Pour des PDF ou des images haute déf, c'est insuffisant. Le
pattern client → Blob direct contourne cette limite.

### Hooks

- `onBeforeGenerateToken` : c'est ici qu'on pourrait ajouter de l'auth
  (ex : ne permettre l'upload que si l'utilisateur a passé un check),
  ajouter des metadata supplémentaires, ou taguer le pathname.
- `onUploadCompleted` : appelé par Vercel après l'upload fini (webhook
  interne). On l'utilise actuellement juste pour **logger** (`console.log`) ;
  on pourrait y envoyer un email, lancer un traitement, etc. **Ce hook ne
  fonctionne pas en local** (Vercel ne sait pas atteindre `localhost`).

## /success

Fichier : [src/pages/success.astro](../src/pages/success.astro). SSR
(`prerender = false`).

- Lit `?session_id=cs_...` depuis l'URL.
- Appelle `stripe.checkout.sessions.retrieve(id, { expand: ['line_items', 'customer_details'] })`.
- Affiche : `payment_status`, `amount_total` (÷ 100, formaté en `Intl.NumberFormat('fr-FR')`
  avec la devise de la session - défaut `eur`), `customer_details.email`, et
  `session.id`.
- Si pas de `session_id` → message d'erreur « Aucun identifiant de session
  fourni. ».
- Si Stripe rejette le `session_id` → message d'erreur (avec détail).

> 🐛 **Bug connu - lien « Visuel personnalisé » jamais affiché.**
> `success.astro` teste `session?.metadata?.customAssetUrl` (**singulier**),
> mais `/api/checkout` n'écrit **jamais** cette clé : il écrit
> `customAssetUrls` (**pluriel**). Le bloc « Visuel personnalisé » de la page
> de succès ne s'affiche donc **jamais**. Correctif : aligner la clé lue
> (`customAssetUrl` → `customAssetUrls`) dans `success.astro`.

C'est la **vue côté client** ; côté admin tu utilises soit le dashboard
Stripe directement, soit cette page avec le bon `session_id`.

## Stripe metadata - où la voir dans le dashboard

La metadata écrite par `/api/checkout` (clés `cart`, `itemCount`,
`customAssetUrls`, `source` - cf. *Metadata Stripe écrite par le code*) est
visible à trois endroits :

| Type metadata | Visible où | Comment |
|---|---|---|
| `session.metadata` | Dashboard → Payments → clic paiement → lien "Checkout Session" → scroll metadata | 2 clics |
| `payment_intent.metadata` | Dashboard → Payments → clic paiement → directement dans la page | 1 clic ✓ |
| `payment_intent.description` | Tout en haut de la page Payment (`Visuels personnalisés : <urls>` si présents) | 0 clic ✓ |

Le code écrit le même objet `metadata` sur la session ET le PaymentIntent pour
visibilité maximale.

## Tests Stripe - cartes utiles

| N° carte | Comportement |
|---|---|
| `4242 4242 4242 4242` | Succès immédiat |
| `4000 0027 6000 3184` | Force 3D Secure |
| `4000 0000 0000 9995` | Refusée pour solde insuffisant |
| `4000 0000 0000 0002` | Refusée (générique) |

Date future quelconque, CVC quelconque, code postal quelconque.

## Cleanup des Blobs

Aucun mécanisme automatique. Pour supprimer programmatiquement :

```ts
import { del } from '@vercel/blob'
await del('https://….blob.vercel-storage.com/old-file.jpg')
```

Un job cron pourrait être ajouté plus tard (ex : supprimer les uploads
anciens de plus de 90 jours qui ne correspondent à aucune commande
Stripe), mais ce n'est pas critique tant que le free tier (1 GB) n'est
pas atteint.

## Webhooks Stripe - pas implémentés

Aucun endpoint `/api/stripe-webhook` actuellement. Tant que la fulfillment
est manuelle (regarder le dashboard, traiter la commande), c'est OK.

**Si on automatise** (envoi mail, notif Slack, mise à jour stock) :
endpoint à ajouter, qui doit valider la signature avec
`stripe.webhooks.constructEvent(payload, sig, STRIPE_WEBHOOK_SECRET)`.
Sans signature, n'importe qui peut faire croire qu'un paiement est
arrivé. Voir [security.md](./security.md).
