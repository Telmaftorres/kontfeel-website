# Commandes payées → ERP (webhook Stripe) — note de conception

> **Statut : PROPOSITION / EN ATTENTE — non implémenté.**
> Rédigé le **2026-06-30**. À reprendre quand le développeur ERP aura figé les
> champs de l'API « commandes ». Ce document sert de point de reprise : il fige le
> besoin, l'architecture retenue, le mapping de données proposé, les questions
> ouvertes côté ERP, les points de sécurité et la checklist d'implémentation.
>
> Rien n'est codé à ce jour. Aujourd'hui il n'existe **aucun webhook Stripe**
> (cf. [RAPPORT-AUDIT-SECURITE.md](../RAPPORT-AUDIT-SECURITE.md) §2 et §5.4) :
> `success.astro` ne fait qu'**afficher** la session, sans effet de bord serveur.

---

## 1. Objectif

Alimenter l'ERP Kontfeel avec les **commandes payées** (flux boutique Stripe),
en **précisant à quel lead correspond chaque commande**. Autrement dit : quand un
paiement Stripe aboutit, pousser vers l'ERP les infos de la commande, rattachées
au lead du client.

Côté ERP, le développeur **prépare de nouveaux champs / un endpoint** qui
accepteront ces informations de commande. Les noms et le schéma exacts ne sont
**pas encore connus** (cf. §6, questions ouvertes).

---

## 2. État actuel (rappel)

Deux flux **distincts et aujourd'hui non reliés** :

| Flux | Parcours | Crée un lead ? | Produit une commande ? |
|---|---|---|---|
| **Devis** | `DevisForm` → `POST /api/lead` → `POST /leads/v1/leads` | **Oui** (renvoie `id_lead`) | Non |
| **Boutique** | `ProductBuyBlock`/panier → `POST /api/checkout` → Stripe (redirection) → `/success` | Non | Oui (paiement Stripe) — **mais rien n'est remonté à l'ERP** |

- Stripe est en **mode redirection** (hosted page), pas embarqué.
  `checkout.ts` renvoie `session.url`, le client fait `window.location.href = …`.
- Le **cœur paiement est sain** (audit, note B) : prix recalculés côté serveur
  ([checkout.ts](../src/pages/api/checkout.ts)), aucun fulfillment déclenché par
  la redirection, gate `payment_status === 'paid'` déjà en place sur `/success`.
- L'**attribution marketing** (UTM / gclid / referrer / landing) est désormais
  relayée vers l'ERP **dans le flux devis** (`mapAttribution` dans
  [lead.ts](../src/pages/api/lead.ts)), mais **pas** dans le flux boutique.

---

## 3. Contrainte structurante (à comprendre avant tout)

**Les coordonnées du client (email, nom, téléphone, adresse) ne sont connues
qu'APRÈS le paiement.** C'est la page hébergée Stripe qui les collecte
(`customer_details`, `shipping_details`). Au moment de `/api/checkout`, on ne
connaît que le **panier** (produits, variantes, options, visuels).

Conséquences directes :

1. On **ne peut pas** créer le lead « boutique » avant Stripe : l'API Leads exige
   au moins un de `email`/`telephone`/`nom`/`societe`
   ([openapi](https://api.kontfeel.fr/leads/v1/openapi.json)), or on n'a aucun de
   ces champs à l'étape checkout. Un lead « sans contact » serait rejeté (422).
2. Donc la **création du lead + la remontée de la commande se font dans le
   webhook** (post-paiement), là où `customer_details` est disponible.
3. Tout ce qui n'est connu qu'à l'étape checkout (panier, visuels, attribution)
   et qu'on veut retrouver dans le webhook doit **transiter par
   `session.metadata`** (Stripe le renvoie tel quel dans l'évènement). Limite
   Stripe : **≤ 50 clés, ≤ 500 caractères par valeur.**

---

## 4. Architecture cible

```
[Boutique]  POST /api/checkout
   → crée la session Stripe (prix serveur autoritaires — inchangé)
   → metadata : cart, customAssetUrls, source  (+ À AJOUTER : attribution)
   → renvoie session.url → redirection Stripe

[Client paie sur la page hébergée Stripe]   (collecte email/nom/tel/adresse)

[Stripe]  POST /api/stripe-webhook   ← NOUVELLE ROUTE
   1. vérifie la signature (constructEvent, fail-closed)
   2. ne traite que checkout.session.completed avec payment_status === 'paid'
   3. idempotence (store partagé) sur event.id / payment_intent
   4. construit le payload commande (customer_details + line_items + metadata)
   5. POST vers l'endpoint « commandes » de l'ERP, en précisant le lead
   6. répond 2xx vite

[/success]  inchangé — affichage « merci » uniquement (jamais de fulfillment)
```

### Où se fait le lien lead ↔ commande ? — 2 options (à trancher avec l'ERP)

**Option A — on fournit `id_lead` (us-driven, 2 appels ERP)**
1. Le webhook crée le lead via `POST /leads/v1/leads` (avec `customer_details`
   + attribution) → récupère `id_lead`.
2. Le webhook poste la commande à l'endpoint « commandes » en passant `id_lead`.
- *Pour* : repose sur l'API Leads existante.
- *Contre* : 2 appels = 2 points de panne (chacun à rendre idempotent) ; le
  **dédoublonnage** (un acheteur ayant déjà soumis un devis avec le même email)
  doit être géré côté ERP, sinon on crée des leads en double.

**Option B — l'ERP crée/matche le lead (ERP-driven, 1 appel) — RECOMMANDÉE si supportée**
1. Le webhook poste **une seule fois** la commande complète (client + panier +
   références paiement + attribution) à l'endpoint « commandes ».
2. L'**ERP** crée-ou-rapproche le lead (dédoublonnage par email, qu'il est le
   mieux placé pour faire) et rattache la commande à ce lead.
- *Pour* : atomique côté ERP, un seul point de panne, l'ERP possède la logique de
  matching/dédoublonnage des leads. Webhook plus simple.
- *Contre* : exige que le nouvel endpoint accepte les coordonnées client + fasse
  l'upsert du lead.

> **Recommandation : Option B**, sauf si l'ERP préfère recevoir un `id_lead`
> déjà résolu. C'est **la** décision à prendre avec le dev ERP (cf. §6, Q2).

---

## 5. Mapping de données — payload commande proposé

Strawman à soumettre au dev ERP (Option B ; en Option A, ajouter `id_lead` non
nul et retirer le bloc `client`/`facturation` si l'ERP le déduit du lead). Noms
de champs **indicatifs** — à aligner sur le schéma ERP final.

```jsonc
{
  "reference":       "cs_test_a1B2c3",   // session Stripe = n° de commande lisible
  "payment_intent":  "pi_3Xx...",        // clé d'idempotence recommandée (cf. Q4)
  "paid_at":         1719763200,         // timestamp Unix du paiement
  "montant_total":   14990,              // EN CENTIMES (à confirmer, cf. Q5)
  "devise":          "eur",
  "statut_paiement": "paid",

  "client": {                            // depuis session.customer_details
    "email":     "jean@exemple.fr",
    "nom":       "Jean Dupont",
    "telephone": "+33612345678"
  },
  "facturation": {                       // customer_details.address (billing requis)
    "adresse": "12 rue des Lilas", "complement": "",
    "cp": "76000", "ville": "Rouen", "pays": "FR"
  },
  "livraison": {                         // shipping_details (selon version API Stripe)
    "nom": "Jean Dupont", "adresse": "12 rue des Lilas",
    "cp": "76000", "ville": "Rouen", "pays": "FR"
  },

  "lignes": [                            // session.line_items (expand) + metadata produit
    {
      "designation":   "Nappe publicitaire — Rouge",
      "slug":          "nappe-publicitaire-personnalisee",
      "variant_id":    "rouge",
      "option_ids":    ["ourlet"],
      "quantite":      2,
      "prix_unitaire": 6500,             // centimes
      "montant":       13000
    }
  ],

  "visuels": [                           // metadata.customAssetUrls (Vercel Blob)
    "https://xxxx.public.blob.vercel-storage.com/visuel-a1b2.pdf"
  ],

  "attribution": {                       // À transiter via metadata (cf. §3 + §7)
    "utm_source": "google", "utm_medium": "cpc", "utm_campaign": "...",
    "gclid": "...", "landing_url": "/stand-expo/...", "referrer": "..."
  },

  "id_lead": null                        // Option A : id du lead pré-créé ; Option B : null
}
```

### D'où vient chaque donnée (côté Stripe)

| Champ ERP | Source Stripe | Déjà collecté ? |
|---|---|---|
| `reference` | `session.id` | oui |
| `payment_intent` | `session.payment_intent` | oui |
| `montant_total` / `devise` | `session.amount_total` / `session.currency` | oui |
| `statut_paiement` | `session.payment_status` (`paid`) | oui |
| `client.email/nom/telephone` | `session.customer_details.{email,name,phone}` | oui (`phone_number_collection` activé dans checkout.ts) |
| `facturation` | `session.customer_details.address` | oui (`billing_address_collection: 'required'`) |
| `livraison` | `session.shipping_details` (`collected_information.shipping_details` selon version API) | oui (`shipping_address_collection`) |
| `lignes[]` | `session.line_items` (expand) + `price_data.product_data.metadata` (`slug`, `variantId`, `optionId`) | oui |
| `visuels[]` | `session.metadata.customAssetUrls` (` | `-séparé) | oui |
| `attribution` | `session.metadata.*` | **NON — à ajouter (cf. §7)** |
| `id_lead` | créé par le webhook (Option A) ou résolu par l'ERP (Option B) | — |

---

## 6. Questions ouvertes — à régler avec le développeur ERP

Bloquant pour l'implémentation. À documenter ici dès réponse.

1. **Endpoint** : path + méthode ? (`POST /leads/v1/orders` ? `POST
   /leads/v1/leads/{id}/commande` ? autre ?) Fournir l'**OpenAPI à jour** quand prêt.
2. **Lien lead ↔ commande (Option A vs B)** : est-ce **nous** qui fournissons
   `id_lead`, ou l'**ERP** qui crée/rapproche le lead par email ? → détermine
   toute l'archi du webhook.
3. **Schéma exact** des champs (noms, types, requis/optionnels). Le strawman §5
   est à valider/renommer.
4. **Idempotence** : l'endpoint accepte-t-il une **clé d'idempotence** (ex.
   `payment_intent`) pour qu'un rejeu Stripe ne crée pas de commande en double ?
   (Côté Stripe les retries sont garantis — cf. §8.)
5. **Format des montants** : centimes (comme Stripe) ou décimal ? Devise toujours
   EUR ?
6. **Cycle de vie** : faut-il aussi notifier plus tard les **remboursements /
   litiges** (`charge.refunded`, `charge.dispute.created`) ? (hors V1 a priori)
7. **Authentification** : même `X-API-Key` que les leads ? Même scope ou scope
   « commandes » dédié ?
8. **Visuels personnalisés** : à rattacher à la commande comme pièces jointes
   (équivalent de `POST /leads/v1/leads/{id}/fichiers`), ou suffit-il d'envoyer
   les **URLs** Blob dans le payload ?
9. **Attribution** : l'ERP veut-il l'attribution sur la **commande**, sur le
   **lead**, ou les deux ?

---

## 7. Changements de code à prévoir (le jour J)

Rien de tout cela n'est fait. Liste pour l'implémentation :

- [ ] **Nouvelle route** `src/pages/api/stripe-webhook.ts` (`prerender = false`).
      Corps **brut** (`await request.text()`), vérif signature, idempotence,
      mapping §5, appel ERP, réponse 2xx rapide.
- [ ] **Nouveau secret** `STRIPE_WEBHOOK_SECRET` (`whsec_…`, server-only, jamais
      `PUBLIC_`). À ajouter dans `.env.example`, la table d'env du
      [README docs](./README.md) et la matrice d'env de l'audit.
- [ ] **Store d'idempotence partagé et durable** (Vercel KV / Upstash). ⚠️ **Pas**
      un `Set` en mémoire : sur Vercel serverless les instances ne partagent pas
      la mémoire (même limite que le rate-limit M3/M4 de l'audit) → doublons
      inter-instances. Réutiliser l'interface « store pluggable » déjà prévue par
      [rate-limit.ts](../src/lib/rate-limit.ts).
- [ ] **`/api/checkout`** : ajouter l'**attribution** dans `session.metadata`
      (depuis le body), pour la propager à l'ERP comme dans le flux devis.
      Attention à la limite **500 car./valeur** → compacter (ex. une clé
      `attrib` en JSON court, ou éclater en plusieurs clés `utm_*`).
- [ ] **Client boutique** ([ProductBuyBlock.astro](../src/components/blocks/ProductBuyBlock.astro),
      [Navbar.astro](../src/components/Navbar.astro)) : joindre l'attribution
      `localStorage.kf_attrib` au POST `/api/checkout` (comme `DevisForm` le fait
      déjà pour `/api/lead`).
- [ ] **Endpoint ERP** : brancher l'appel réel une fois le schéma figé (§6).
- [ ] **Enregistrer le webhook** dans le Dashboard Stripe (endpoints **test ET
      live**, secrets distincts) ; en local : `stripe listen --forward-to
      localhost:4321/api/stripe-webhook`.
- [ ] **Docs** : compléter [ecommerce.md](./ecommerce.md) et
      [security.md](./security.md) (le webhook devient une 4ᵉ route SSR et une
      nouvelle surface), repasser ce fichier en « Implémenté ».

### Évènements Stripe à gérer

- `checkout.session.completed` — **principal**. Ne fulfiller que si
  `payment_status === 'paid'`.
- `checkout.session.async_payment_succeeded` — si un jour des moyens de paiement
  **différés** sont activés (SEPA, virement…). Sinon sans objet.
- *(Optionnel, plus tard)* `checkout.session.async_payment_failed`, remboursements,
  litiges (cf. Q6).

---

## 8. Points de sécurité critiques (à ne pas perdre)

Le webhook **déplace le centre de gravité sécurité** : aujourd'hui « pas de
webhook = pas de surface » ; demain c'est un **endpoint public à effets de bord**
(il déclenche une vraie commande ERP). Donc il doit être blindé.

1. **Vérification de signature = contrôle vital, fail-closed.** Sans elle,
   n'importe qui peut POSTER un faux `checkout.session.completed` et déclencher
   une fausse commande sans avoir payé.
   ```ts
   const sig = request.headers.get('stripe-signature')
   const raw = await request.text()                 // corps BRUT, pas request.json()
   let event
   try { event = stripe.webhooks.constructEvent(raw, sig, STRIPE_WEBHOOK_SECRET) }
   catch { return new Response('bad signature', { status: 400 }) }  // 0 effet de bord
   ```
2. **Corps brut obligatoire** : la signature porte sur les octets exacts ;
   `request.json()` (parse/re-sérialise) ferait toujours échouer la vérif.
3. **Idempotence sur store partagé** (cf. §7) : Stripe **rejoue** les évènements
   (retries) et un payload valide capté peut être **rejoué**. Dédoublonner sur
   `event.id` / `payment_intent` avant tout effet de bord, sinon **double
   commande / double email**. Atténuation native : `constructEvent` rejette les
   évènements hors tolérance temporelle (~5 min).
4. **Re-gater `payment_status === 'paid'`** : l'évènement est authentique mais
   `payment_status` peut être `unpaid` (moyens différés). Pour les montants à
   enjeu, re-`retrieve` la session côté serveur et revérifier montant/devise.
5. **Ne PAS appliquer le rate-limiter IP** ([rate-limit.ts](../src/lib/rate-limit.ts),
   clé `x-real-ip`) à cette route : il **bloquerait Stripe** (rafales de retries
   depuis ses IP). L'**authentification, c'est la signature**, pas l'IP. Rejeter
   vite (coût faible) les signatures invalides pour borner un flood de POST junk.
6. **Pas de fuite d'erreur** au client (cohérent finding L2) : log serveur
   uniquement, réponse générique.
7. **PII** : le payload contient email / adresse → même discipline que
   [lead.ts](../src/pages/api/lead.ts) (ne pas logguer la PII).
8. **POST uniquement** ; rejeter GET. L'obscurité du chemin n'est pas un contrôle
   (la signature l'est).

---

## 9. Décisions humaines en attente

- **[ERP]** Option A vs B (qui résout le lead) — §4 / Q2.
- **[ERP]** Schéma final + endpoint + idempotence + format montants — §6.
- **[Stripe]** Confirmer le mode (test/live) de la prod pour tester de bout en
  bout (déjà flaggé dans l'audit, §4 « décisions humaines »).
- **[Infra]** Choix du store partagé pour l'idempotence (Vercel KV / Upstash) —
  même décision que pour durcir le rate-limit (M3) et l'anti-brute-force (M4).

---

*Document de reprise — aucune ligne de code associée à ce jour. Mettre à jour le
bloc de statut en tête dès le démarrage de l'implémentation.*
