# Journal de bord - Juillet 2026

> Journal **mensuel** (un fichier par mois désormais, au lieu d'un par jour).
> Mois de la mise en ligne production sur **https://www.kontfeel.fr**, puis outillage analytics/conversion, durcissement sécurité et balisage structuré complet.

---

## 01/07 (matin) - Mise en production + avis Google

> Session ~10:24 → 14:33. Bascule du staging (`newkf2026-3.vercel.app`) vers le domaine définitif.

**Décision structurante :** hôte canonique = **`https://www.kontfeel.fr`** (avec `www`) - cohérent avec les 824 liens de contenu déjà en `www` ; l'apex `kontfeel.fr` redirige en 301 vers `www` (côté Vercel/OVH).

### Audit pré-lancement (multi-agents)

Audit exhaustif (6 dimensions : SEO/domaine, sécu API/auth, headers/CSP, liens/redirects, build, conformité) avec vérification adversariale de chaque finding.

- **42 findings confirmés, 0 réfuté.** Build de prod OK.
- **Bloquant principal :** tout le site (sitemap, `og:url`, JSON-LD, canonical) pointait encore sur le domaine de **staging**.
- **Sécurité : saine** - aucun secret exposé côté client, anti-SSRF upload solide, validation lead/upload correcte, auth admin constant-time, cookies HttpOnly/Secure/signés, CSP complète + HSTS, `npm audit` = 3 vulns LOW dev-only, aucun secret commité.
- **Points RGPD identifiés** (non bloquants build) : traceurs marketing sans consentement, déclaration cookies obsolète (GA/`CI_session` inexistants), CGV décrivant un parcours e-commerce désactivé.

### Bascule domaine + SEO de mise en prod

- `astro.config.mjs` `site` → `https://www.kontfeel.fr` (staging retiré).
- `public/robots.txt` : `Sitemap:` aligné sur le domaine prod.
- `BaseLayout.astro` : `<link rel="canonical">` **réactivé** + `og:image` **absolutisé** via `abs()`.
- Vérif build : **0 occurrence** du domaine staging dans `dist/` ; 786 pages avec canonical ; 781 URLs sitemap sur `www`.
- **`/sitemap.xml`** sert désormais directement la liste plate (rewrite Vercel → `sitemap-0.xml`).
- Redirections 301 : pages « hub » orphelines (`/display`, `/stand`, `/mobilier`, `/digital`) + **`/rgpd` → `/politique-de-confidentialite`** (seule URL de l'ancien sitemap ni servie ni redirigée).
- Comparaison ancien sitemap ↔ nouveau site : **toutes** les URLs sont servies ou redirigées.

### Sécurité / anti-spam

- **Obfuscation des adresses email** (mailto + texte visible) sur cgv, mentions-légales, politique-de-confidentialité, contact - composant `ObfuscatedEmail` réutilisant le schéma XOR+hex existant. Plus aucun email en clair ni `mailto:` dans le HTML statique ; fallback lisible sans JS.
- **Debug Turnstile / Blob** (post-migration Vercel) : l'erreur Blob « failed to receive client token » venait en fait de Turnstile (widget sans token → upload refusé en cascade). Cause : **domaines supplémentaires non enregistrés** dans les Hostnames Cloudflare du widget. Résolu côté Cloudflare. Documenté dans `.env.example`.

### Performance (mobile)

Score PageSpeed mobile passé de **~76 à 99**.

- **Google Tag Manager différé** (1re interaction ou repos post-`load`, filet `requestIdleCallback` 3,5 s) → sorti du chemin critique (TBT/LCP), aucun pageview perdu.
- **Image LCP du hero** → variantes **WebP responsives** via `image-set` + preload responsive : mobile **92 Ko → 18 Ko** (-81 %), fallback JPEG conservé. Home uniquement.

### Avis Google (nouvelle fonctionnalité)

Widget **100 % manuel et statique** (aucune API, aucun JS tiers, aucun cookie) → perf/RGPD/CSP intacts. Éditable via le CMS (Sveltia).

- Nouveau bloc `google_reviews` : logo Google, note globale, avis, lien vers la fiche Google Business.
- **Encart footer** (colonne marque) + **téléphone déplacé** en colonne « Contact ». Données centralisées dans `src/data/google-reviews.ts`.
- **6 vrais avis Google** sur la home (remplacent l'ancien bloc témoignages générique) ; compteur « 180+ avis ».
- **Carousel** : 3 avis/vue desktop, 2 tablette, 1 mobile (flèches + swipe, scroll-snap, JS first-party inliné).
- **Pas de balisage schema.org `Review`/`AggregateRating`** - choix **volontaire** : Google interdit les « self-serving reviews » pour `Organization`/`LocalBusiness` (risque de pénalité).

### Infra / process

- Création de la branche **`dev`** (staging pour les futures updates). `main` reste la branche de production.
- Ajout de **`base-RAG/`** : scrap de l'intégralité du site (19 fichiers `.md`, ~1,2 Mo). **Source de vérité pour la rédaction des futurs contenus.**

---

## 01/07 (après-midi) - Analytics de conversion + sécurité dépendances

> Mise en place du tracking de conversion GA4 via GTM (container `GTM-PGXHQXMR`), patch Snyk, ajout Vercel Analytics.

### Conversions GA4 / GTM

- **Fix CSP** : Tag Assistant signalait `https://www.google.com/ccm/collect` (endpoint Consent Mode / conversions GA4) bloqué par `connect-src` → domaine ajouté à la CSP (`vercel.json`).
- **Événement `generate_lead`** : `dataLayer.push` au succès du formulaire de devis (`DevisForm.astro`), **uniquement** après réponse serveur OK - jamais sur la branche honeypot anti-bot (les bots ne comptent pas comme leads). Params : `form_type`, `form_variant` (page/modal), `product_ref`.
- Côté GTM/GA4 (interfaces web) : déclencheur « Événement personnalisé » `generate_lead` + balise « Événement GA4 » + marquage en « Événement clé » dans GA4. Les clics `tel:`/`mailto:` se traquent 100 % dans GTM (déclencheurs de clic natifs, aucun code).

### Sécurité dépendances (Snyk)

- `snyk test` : 3 vulnérabilités transitives → **toutes patchées via `overrides`** npm (sans upgrade majeur d'astro/vercel) :
  - esbuild 0.27.7 → **0.28.1** (CRITICAL resources over insecure protocol + LOW directory traversal ; dev-server uniquement)
  - brace-expansion 5.0.6 → **5.0.7** (HIGH ReDoS, CVE-2026-13149)
- Build vérifié, `snyk test` final : **0 vulnérabilité** (506 dépendances).
- À terme : retirer l'override esbuild quand astro/@astrojs/vercel embarqueront nativement ≥ 0.28.1.

### Vercel Web Analytics

- `@vercel/analytics` + `<Analytics />` dans `BaseLayout` : compteur visiteurs/pages **first-party** (`/_vercel/insights/*`, CSP inchangée) et **sans cookie** (pas de bandeau requis pour cet outil). Complémentaire à GA4, pas redondant.

### Décision RGPD (assumée)

- **Bandeau de consentement volontairement reporté** : un bandeau ferait chuter les stats (opt-out) et le client attribuerait la baisse à la refonte pendant la période de comparaison. Écart connu : GA4 pose des cookies `_ga` sans CMP. Option retenue pour plus tard : CMP léger + Google Consent Mode v2.

_Commits : `fab34b2` (15:05), `270af2b` (15:21), `5785e8f` (15:59), `3adbd2b` (16:06)._

---

## 02/07 - Schémas SEO (Organization, Product) + contenu PLV

- **Schéma `Organization` enrichi** (adresse postale, `sameAs` réseaux sociaux, SIRET) - `8cd3535`.
- **Product JSON-LD retiré des fiches sur devis** (`c60b8cf`) : un Product sans offers/review/aggregateRating était signalé « problème critique » par Google → émission restreinte aux fiches à prix Stripe. _Décision inversée le 03/07 en connaissance de cause (voir ci-dessous)._
- Contenu PLV : correction liens réalisations + illustration du totem carré (`ffcf3d5`) ; galerie d'illustrations sur la fiche wobbler (`54313a9`).
- Pages hub : gammes produits affichées avant le descriptif (`93cacb2`).

---

## 03/07 - Balisage structuré complet + llms.txt + validation attribution

### Vérification sécurité API leads

- Revue complète de `/api/lead` : **secret CRM (`KONTFEEL_API_KEY`) confirmé serveur-only** (aucune valeur dans les bundles client compilés - vérifié par scan de `dist/client`), défense en profondeur validée (rate-limit sur IP de confiance Vercel, honeypot, Turnstile, validation stricte/whitelist, anti-SSRF sur pièces jointes avec `redirect: 'manual'`).
- Env prod confirmées : `KONTFEEL_API_KEY` + `TURNSTILE_SECRET_KEY` bien définies (l'anti-bot Turnstile est réellement actif, pas en fail-open).
- Seule chaîne `BLOB_READ_WRITE_TOKEN` trouvée côté client = le **nom** de variable dans un message d'erreur du SDK Vercel Blob (faux positif, aucune valeur).

### Attribution UTM → ERP : validée par test réel

- Test avec URL taguée (`utm_source=test-source&…`) en navigation privée : **les UTM remontent bien dans l'ERP** (champs `utm_*`, `landing_url`, `attr_last_ts`).
- L'impression initiale de « UTM perdus » venait du **first-touch** : `kf_attrib` (localStorage) ne s'écrase jamais → un navigateur ayant déjà visité le site ignore les nouveaux UTM. Limites connues : `utm_id` non capté ; visiteurs récurrents sous-comptés côté ERP (GA4 non concerné).
- **Suffixe Google Ads validé** : `utm_source=google&utm_medium=cpc&utm_campaign=arche_perfmax` (à poser **au niveau campagne**, auto-tagging `gclid` conservé - capté aussi par la chaîne).

### Schémas SEO (commits du jour)

- **`Service` JSON-LD sur les pages hub** (B2B sur devis) + correction des refs directionnelles post-réordonnancement (`a17cb61`, `5585155`).
- **`Product` JSON-LD sémantique sur TOUTES les fiches produits** (`1e04ab5`) - politique « balisage honnête » :
  - Émis sur les 461 fiches : name, description, images absolues, brand, `manufacturer` lié à l'entité Organisation (`@id`), category.
  - **Jamais de prix factice ni d'avis inventés** (l'ancien site trichait avec des notes fabriquées).
  - Conséquence assumée : Search Console listera les fiches « non éligibles » au rich result Product (aucune pénalité de classement) tant qu'il n'y a ni prix ni avis officiels.
  - `offers` s'active **automatiquement** dès qu'un prix Stripe existe ; `aggregateRating` se branchera à l'arrivée d'une **plateforme d'avis agréée** (à l'étude) - attention : seuls les avis **par produit** peuvent alimenter le Product (pas les avis entreprise).
  - Triple vérification adversariale (schema.org / consignes Google / régression code) : 3/3 VALIDE.

### llms.txt (`68cf1d9`)

- Nouvel endpoint statique `/llms.txt` (spec [llmstxt.org](https://llmstxt.org)) : index du site pour les crawlers IA (ChatGPT, Claude, Perplexity), généré **au build** depuis les mêmes sources que le plan du site (arbre `silos`, collections produits/réalisations/posts) → zéro maintenance.
- Grammaire stricte respectée (une section H2 = liste de liens uniquement ; le parseur de référence `llms_txt2ctx` plante sinon) ; blog + légal en section `## Optional` (skippable).
- **760 URLs vérifiées contre le build : 0 lien mort.** ~164 Ko.

### Debug `generate_lead` dans GA4 (entamé, non conclu)

- Vérifié : le code est déployé (présent dans le bundle prod), le **container GTM publié écoute bien `generate_lead`** et contient la balise GA4 `G-8CM465CCBQ`. La tuyauterie visible est bonne.
- Reste à faire : test GTM Preview de bout en bout + vérifier le câblage balise/consentement et le délai de traitement GA4 (les rapports standard ont 24-48 h de latence ; regarder Temps réel / DebugView).

_Commits : `a17cb61` (08:46), `5585155` (09:03), `1e04ab5` (10:16), `68cf1d9` (11:39)._

---

## 06/07 - Contenu stop-rayon, redirections 301, note de fraîcheur

### Page stop-rayon enrichie
- Intro dans le hero + encart « À propos de cette gamme » réécrit, avec **maillage interne** vers les gammes complémentaires (habillage de tablette, nez de tablette et plateau, porte-coupons). Contenu fourni par le client.

### 114 redirections 301 (anciennes URLs → équivalents vivants)
- Liste client de 283 URLs (275 uniques après normalisation du trailing-slash) triée : **145 encore vivantes** (rien à poser, le 308 Vercel suffit), **16 déjà redirigées**, **114 nouvelles** posées dans `astro.config.mjs`.
- Mapping via **workflow multi-agents** (proposition + vérification adversariale de chaque cible), puis validation programmatique indépendante : cibles toutes existantes, **zéro chaîne, zéro collision, zéro boucle**. Confirmé au build (257 redirects 301 émis côté Vercel).
- Cas sensibles à la casse : entrées dédiées `/PLV-ECOLOGIQUE` et `/mobilier-commercial/PLV-modulable` (le matching Vercel est case-sensitive).

### Note de fraîcheur des tableaux comparatifs
- `ComparisonTableBlock` : « mars 2026 » → « **juillet 2026** ». Chaîne codée en dur, une seule occurrence dans le composant partagé → met à jour l'encart de fraîcheur sur les 81 pages à comparatif (526 pages rendues). Dates légales (CGV, mentions) volontairement non touchées.

_Commits : `bd87503` (09:35), `6fca3e2` (10:42), `72bd162` (12:39)._

---

## 07/07 - Mode d'emploi IA + fiche auteur du dirigeant

### Guide IA de génération de contenus (`docs/guide-ia-contenus.md`)
- Nouveau mode d'emploi : méthode + **prompts cadrés** (article de blog, réalisation, fiche produit) pour faire générer du contenu par une IA **sans toucher à la structure** et **en respectant le maillage interne** (l'humain fournit la liste de liens intra-silo, l'IA rédige).
- Calé sur les **schémas réels** (`content.config.ts`) et les conventions de liens observées : Markdown en URL absolue pour blog/réalisation, HTML en lien relatif pour les fiches produits. Listes de catégories vérifiées contre le code.

### Fiche auteur du dirigeant (E-E-A-T) - mise en prévisu
- Merge de `feat/fiche-auteur` sur `dev` : page `/auteur/baptiste-grente`, encart « À propos de l'auteur » sur blog + réalisations, schéma `ProfilePage` / `Person` (`#person`) référencé par les articles et fiches. Mis sur dev pour prévisu client (pas encore prod).

_Commits : `4092a34` (11:49), `46817f4` (12:22, merge)._

---

## 08/07 - Hero des hubs enrichis (7 catégories) + refonte fiche auteur

### Sous-titre distinctif + intro sur les pages de hub
Suppression du sous-titre générique répétitif « X personnalisable à votre image » au profit d'un **sous-titre spécifique + une intro informationnelle-commerciale** (source : contenu éditorial propre à chaque page + `base-RAG` ; **aucune donnée inventée** ; pas de tiret cadratin). Ajout du seul champ `intro` du hero (rendu `HeroBlock`), **structure inchangée**. Rendu vérifié au build à chaque catégorie.

- **Enrichis** (sous-titre générique remplacé) : Totems carton (5 pages), PLV carton (10), Présentoir comptoir (8), Présentoir de sol (12), Signalétique et linéaire (20).
- **Restructurés** (pas de générique, mais sous-titres longs avec tirets cadratins faisant office d'intro → sous-titre court + intro, tirets retirés) : Packaging et coffrets (7), Stand événementiel (23), Solutions métiers (7).
- **~92 pages de hub** au total. Les 23 de Stand et les 7 de Solutions métiers traitées par script ciblé (remplacement 1 ligne → 2, garde-fou « remplacé exactement une fois », JSON validé avant écriture).

### Fiche auteur de Baptiste - bio revue (contenu fourni par le dirigeant)
- `author.ts` + page auteur **étendus** : bio revue (**15 ans** d'expérience), tagline « Expert en marketing point de vente et PLV », **4 compétences clés** avec descriptions, **section engagement RSE** + citation (mention **CEC** - Convention des Entreprises pour le Climat, Normandie), parcours et formations étoffés de descriptions.
- `seoDescription` + `shortBio` alignés sur 15 ans. Ancien contenu retiré (Time for the Planet, ISD Flaubert, 3ᵉ poste, pastilles `knowsAbout` d'affichage). `modified` → `2026-07-07`.

_Commits : `1c97daa`, `303b22c`, `368826f`, `b8199a2`, `03d3a1c`, `b97919d`, `a79f071`, `c477a40`, `128b306`._

---

## Points en attente / à finaliser

- [ ] **`generate_lead` dans GA4** : finir le debug (GTM Preview + DebugView) - la config container est bonne, le code est déployé.
- [ ] **Conversion achat Stripe** (`purchase` sur `/success` avec montant) - à faire à l'activation e-commerce.
- [ ] **Lien réel de la fiche Google Business** (le vrai « Partager ») → `src/data/google-reviews.ts` + bloc home.
- [ ] **Note globale réelle** des avis (actuellement `4,9`, estimation).
- [ ] **RGPD** : bandeau/consentement (volontairement différé - période de comparaison des stats) + déclaration cookies + cohérence CGV.
- [ ] **Plateforme d'avis agréée** (à l'étude) : exiger la collecte d'avis **par produit** pour brancher `aggregateRating` sur les fiches.
- [ ] À l'activation e-commerce : enrichir `offers` (priceValidUntil, shippingDetails, hasMerchantReturnPolicy) ; gare au `stripeProductSlug` non résolu.
- [ ] Optionnel : capter `utm_id` + first-touch « intelligent » (un clic avec UTM écrase une attribution sans UTM) ; `llms-full.txt` (contenu intégral, base-RAG comme matière).
- [ ] Retirer l'override `esbuild` quand astro/@astrojs/vercel seront ≥ 0.28.1 nativement.

---

## Table des commits du mois

| Date | Commit | Sujet |
|---|---|---|
| 01/07 10:24 | `919acfb` | prod : domaine www.kontfeel.fr + redirects + sitemap + GTM |
| 01/07 10:33 | `49f8452` | sitemap : `/sitemap.xml` sert la liste plate |
| 01/07 10:49 | `4c060b4` | seo : 301 `/rgpd` → `/politique-de-confidentialite` |
| 01/07 11:05 | `fa422af` | anti-spam : obfuscation des emails |
| 01/07 11:11 | `68be470` | perf : GTM différé |
| 01/07 11:29 | `7e6bb38` | perf : image LCP hero WebP responsive |
| 01/07 11:29 | `7a72523` | contenu : bonne illustration réalisation mobilier tourniquet |
| 01/07 14:11 | `cf8235d` | avis : bloc Google manuel (home) |
| 01/07 14:17 | `975ef0a` | footer : encart avis + téléphone en colonne Contact |
| 01/07 14:23 | `ac026d5` | avis : 6 vrais avis + retrait témoignages génériques |
| 01/07 14:33 | `9dbf04e` | avis : carousel (3/vue desktop, 1/vue mobile) |
| 01/07 14:48 | `4e9e2b0` | docs : journal 01/07 + doc .env.example + base-RAG |
| 01/07 15:05 | `fab34b2` | csp : autorise www.google.com/ccm/collect (conversions GA4) |
| 01/07 15:21 | `270af2b` | analytics : event `generate_lead` au succès du devis |
| 01/07 15:59 | `5785e8f` | deps : patch esbuild 0.28.1 + brace-expansion 5.0.7 (Snyk) |
| 01/07 16:06 | `3adbd2b` | analytics : Vercel Web Analytics (first-party, sans cookie) |
| 02/07 09:40 | `8cd3535` | seo : schéma Organization enrichi (adresse, sameAs, SIRET) |
| 02/07 09:40 | `c60b8cf` | seo : plus de Product JSON-LD invalide sur fiches devis |
| 02/07 11:47 | `ffcf3d5` | plv : liens réalisations + illustration totem carré |
| 02/07 13:10 | `54313a9` | plv : galerie d'illustrations fiche wobbler |
| 02/07 17:49 | `93cacb2` | hub : gammes produits avant le descriptif |
| 03/07 08:46 | `a17cb61` | seo : Service JSON-LD sur les pages hub |
| 03/07 09:03 | `5585155` | seo/hub : refs directionnelles + Service JSON-LD affiné |
| 03/07 10:16 | `1e04ab5` | seo : Product JSON-LD sémantique sur toutes les fiches |
| 03/07 11:39 | `68cf1d9` | seo : /llms.txt généré au build (crawlers IA) |
| 06/07 09:35 | `bd87503` | content : page stop-rayon (intro hero + encart à propos, maillage) |
| 06/07 10:42 | `6fca3e2` | seo : 114 redirections 301 des anciennes URLs (passe du 06/07) |
| 06/07 12:39 | `72bd162` | content : note de fraîcheur des comparatifs → juillet 2026 |
| 07/07 11:49 | `4092a34` | docs : mode d'emploi génération de contenus avec l'IA |
| 07/07 12:22 | `46817f4` | merge : fiche auteur du dirigeant sur dev (prévisu client) |
| 08/07 09:41 | `1c97daa` | content : hero totems carton (sous-titre + intro) |
| 08/07 09:59 | `303b22c` | content : hero hubs PLV carton |
| 08/07 10:08 | `368826f` | content : hero hubs Présentoir comptoir |
| 08/07 11:00 | `b8199a2` | content : hero hubs Présentoir de sol |
| 08/07 11:24 | `03d3a1c` | content : hero hubs Signalétique et linéaire |
| 08/07 11:30 | `b97919d` | content : hero hubs Packaging et coffrets (restructure) |
| 08/07 11:46 | `a79f071` | content : hero hubs Stand événementiel (restructure) |
| 08/07 11:55 | `c477a40` | content : hero hubs Solutions métiers (restructure) |
| 08/07 11:58 | `128b306` | eeat : fiche auteur de Baptiste (bio, compétences, engagement RSE) |

_Dernière mise à jour : 2026-07-08._
