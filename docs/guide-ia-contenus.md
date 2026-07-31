# Mode d'emploi - Générer des contenus avec l'IA (blog, réalisations, fiches produits)

Ce guide explique comment faire rédiger des contenus par une IA (ChatGPT, Claude, Mistral...)
de façon à ce qu'ils s'intègrent proprement au site Kontfeel : bon format, bon maillage interne,
et **sans jamais toucher à la structure** du site.

Il complète le [guide éditorial](./guide-editorial.md) (qui traite du fond : angles, E-E-A-T,
matière différenciante). Ici, on parle **méthode et prompts**.

---

## Les 3 règles d'or (à garder en tête à chaque fois)

1. **L'IA rédige le contenu, jamais la structure.**
   Elle remplit des champs et écrit du texte. Elle ne crée pas de nouveaux champs, ne renomme rien,
   ne touche ni aux catégories, ni aux gabarits (blocs), ni à l'arborescence des URLs. Dans le CMS
   (l'espace d'administration), vous ne faites que remplir des cases : la structure est déjà verrouillée,
   c'est votre meilleure protection.

2. **Le maillage interne, c'est vous qui fournissez les liens.**
   L'IA **ne connaît pas** les vraies adresses de votre site. Si on la laisse deviner, elle invente des
   liens qui n'existent pas. La bonne méthode : **coller dans le prompt une liste de pages réelles du
   même univers**, et demander à l'IA d'en glisser 3 à 6 naturellement dans le texte. Voir la section
   « Préparer la liste de liens » ci-dessous.

3. **Zéro donnée inventée.**
   Pas de faux chiffre, pas de faux avis, pas de prix imaginaire. C'est la ligne de conduite de tout le
   site (et un critère Google). Si vous n'avez pas la donnée réelle, on ne la met pas.

> Détail de forme, mais qui compte : **pas de tiret cadratin** (le long « — »). On utilise toujours le
> trait d'union simple « - ». Pensez à le demander explicitement à l'IA, qui en met par défaut.

---

## Préparer la liste de liens (l'étape qui fait tout le maillage)

Le maillage interne relie une page à d'autres pages **du même univers** (silo). Règle simple :
**on ne lie jamais vers un autre univers** dans le corps d'un contenu (les liens entre univers sont
réservés à l'accueil et au pied de page).

Les 7 univers : `PLV carton`, `Présentoir de sol`, `Présentoir comptoir`, `Signalétique et linéaire`,
`Packaging et coffrets`, `Stand événementiel`, `Solutions métiers`.

**Comment récupérer les adresses d'un univers, pour les donner à l'IA :**

- Ouvrez le **plan du site** : `https://www.kontfeel.fr/plan-du-site`, repérez l'univers concerné et
  copiez les adresses des pages pertinentes (fiches produits, page catégorie, réalisations proches).
- Ou déroulez le **méga-menu** de l'univers sur le site et relevez les pages qui traitent du sujet.
- Ou demandez à votre développeur (ou à Claude Code) : « donne-moi la liste des URLs de l'univers
  Signalétique et linéaire » - la liste sort du projet en quelques secondes.

Gardez sous la main **5 à 10 adresses** proches du sujet. L'IA en utilisera une partie. Densités visées :

| Type de contenu | Nombre de liens internes dans le corps |
|---|---|
| Article de blog | 3 à 6 |
| Réalisation | 2 à 5 (dont les fiches des produits utilisés) |
| Fiche produit | La page catégorie de son univers + éventuellement 1 à 3 produits complémentaires du même univers |

**Format des liens selon le type** (l'IA doit le respecter) :

- **Article de blog** et **réalisation** : liens en Markdown avec l'**adresse complète**, par exemple
  `[stop rayon magnétique](https://www.kontfeel.fr/plv/stop-rayon-magnetique)`.
- **Fiche produit** (corps en HTML) : liens en **adresse relative**, par exemple
  `<a href="/plv/stop-rayon-magnetique">stop rayon magnétique</a>`.

---

## Prompt 1 - Article de blog

Un article de blog est un fichier avec un en-tête (les champs) puis un corps en Markdown.
Copiez le prompt ci-dessous, remplacez les parties entre crochets, collez votre liste de liens.

```
Tu es rédacteur SEO pour Kontfeel, fabricant français de PLV et merchandising (B2B).
Rédige un ARTICLE DE BLOG sur le sujet : [SUJET].

RÈGLES ABSOLUES :
- Tu écris uniquement le contenu. Tu ne modifies pas la liste des champs ci-dessous,
  tu ne renommes rien, tu n'ajoutes aucun champ.
- Maillage interne : insère naturellement 3 à 6 liens vers des pages de CETTE LISTE
  uniquement (n'invente AUCUNE autre adresse, ne lie jamais vers un autre univers) :
  [COLLER ICI 5 À 10 ADRESSES DU MÊME UNIVERS, UNE PAR LIGNE]
  Format des liens : Markdown avec l'adresse complète, ex.
  [texte d'ancre](https://www.kontfeel.fr/…). Varie les textes d'ancre, reste naturel.
- Aucun chiffre, aucune donnée ou avis inventé. Si tu n'as pas la donnée, n'en mets pas.
- Français. Pas de tiret cadratin « — », uniquement le trait d'union « - ».
- Ton expert et concret, pas de remplissage. Prends position sur au moins un point.

Rends le résultat EXACTEMENT dans ce format (rien d'autre) :

---
title: "[titre H1 visible, accrocheur]"
seoTitle: "[titre pour Google, ~60 caractères, se terminant par | KONTFEEL]"
date: "AAAA-MM-JJ"
description: "[méta-description, 150-160 caractères]"
image: "[laisser vide, l'image sera ajoutée à la main]"
imageAlt: "[description de l'image en une phrase]"
author: "Équipe Kontfeel"
category: "[UN seul slug parmi : conseils-et-astuces-plv | guide-plv | experience-shopper |
  graphisme-plv | lexique-plv | plv-durable-et-rse | salons | divers |
  coup-de-projecteur-sur-limpression-de-plv]"
tags: ["3 à 5 mots-clés"]
---

[Corps de l'article en Markdown : une intro, puis des sections en ## (titre de niveau 2),
600 à 1000 mots, avec les 3 à 6 liens internes intégrés dans les phrases.]
```

**Après génération :** collez chaque champ dans le CMS (ou dans le fichier `.md`), ajoutez la vraie
image, et vérifiez les liens (voir la checklist plus bas).

---

## Prompt 2 - Réalisation (étude de cas)

Une réalisation est un fichier JSON. **Point crucial : une réalisation raconte un vrai projet.**
Ne demandez jamais à l'IA d'inventer un cas client. Vous fournissez la matière réelle (client ou
secteur, problème, solution, produits utilisés) ; l'IA ne fait que la mettre en forme.

```
Tu es rédacteur pour Kontfeel, fabricant français de PLV (B2B).
Mets en forme une RÉALISATION (étude de cas) à partir de la matière réelle suivante :
- Secteur / client : [ex. "parfumerie sélective" ou "Client confidentiel"]
- Problème à résoudre : [décrire le vrai besoin]
- Solution apportée par Kontfeel : [décrire ce qui a été fabriqué]
- Produits Kontfeel utilisés : [lister]
- Données réelles disponibles : [ex. "80 points de vente", "prototype en 48h" - UNIQUEMENT
  si vraies, sinon laisser vide]

RÈGLES ABSOLUES :
- Tu mets en forme, tu n'inventes rien : aucun chiffre, aucun résultat, aucune citation
  qui ne soit pas dans la matière ci-dessus.
- Tu ne modifies pas la liste des champs, tu ne renommes rien, tu n'ajoutes aucun champ.
- Maillage : dans le texte du bloc, insère 2 à 5 liens vers les fiches des produits utilisés
  et pages proches, EN PIOCHANT UNIQUEMENT dans cette liste (même univers) :
  [COLLER ICI LES ADRESSES DES PRODUITS UTILISÉS ET PAGES PROCHES]
  Format : Markdown avec adresse complète, ex. [texte](https://www.kontfeel.fr/…).
- Français, pas de tiret cadratin « — », uniquement « - ».

Rends EXACTEMENT ce JSON (remplis les valeurs, ne change pas les clés) :

{
  "title": "[titre du projet]",
  "seoTitle": "[titre Google court]",
  "client": "[nom ou 'Client confidentiel']",
  "sector": "[secteur]",
  "category": "[UNE valeur parmi : PLV 3D | PLV de comptoir | PLV de sol | Événementielle |
    ILV | Signalétique | Théâtralisation]",
  "description": "[résumé en 1 phrase]",
  "challenge": "[le problème, 1-2 phrases]",
  "solution": "[la réponse Kontfeel, 1-2 phrases]",
  "results": [{ "value": "[ex. Sur mesure]", "label": "[ex. Conception & fabrication]" }],
  "image": "",
  "imageAlt": "[description de la photo]",
  "blocks": [
    { "_template": "text_editorial",
      "content": "[corps en Markdown avec ## sous-titres et les liens internes]" }
  ],
  "active": true
}
```

> Rappel : une réalisation **sans photo terrain réelle** ne se publie pas (c'est la preuve).
> L'image se met à la main, pas via l'IA.

---

## Prompt 3 - Fiche produit

Les fiches produits existent déjà pour l'essentiel du catalogue (461 fiches). On crée rarement une
fiche de zéro : le plus souvent, on **enrichit le corps** d'une fiche existante ou on ajoute un bloc.
Le corps d'une fiche est en **HTML** (et non en Markdown), avec des liens en **adresse relative**.

```
Tu es rédacteur SEO pour Kontfeel, fabricant français de PLV (B2B).
Rédige le CORPS d'une fiche produit pour : [NOM DU PRODUIT].

RÈGLES ABSOLUES :
- Tu écris uniquement le corps (HTML simple) et, si demandé, la méta-description.
  Tu ne touches à aucun autre champ, tu n'inventes ni prix, ni avis, ni chiffre.
- Maillage : insère la page catégorie de l'univers, plus 1 à 3 produits complémentaires,
  EN PIOCHANT UNIQUEMENT dans cette liste (même univers) :
  [COLLER ICI : la page catégorie + quelques fiches produits du même univers]
  Format des liens : HTML en adresse RELATIVE, ex.
  <a href="/plv/stop-rayon-magnetique">stop rayon magnétique</a>.
- HTML autorisé : <p>, <strong>, <ul>/<li>, <h2>, <a>. Rien d'autre.
- Français, pas de tiret cadratin « — », uniquement « - ».

Rends uniquement :
1) body : le corps en HTML (3 à 5 paragraphes, avantages concrets, usages, personnalisation).
2) seoDescription : une phrase de 150-160 caractères.
```

Pour une **fiche entièrement nouvelle**, prévenez votre développeur : l'adresse (l'emplacement du
fichier) doit respecter l'URL d'origine et les champs `parentHref` / `parentLabel` / `siloSlug`
rattachent la fiche à son univers. Ce rattachement n'est pas à confier à l'IA.

---

## Checklist avant de publier

- [ ] **Format respecté** : pour une réalisation ou une fiche, le JSON est valide (le CMS le refuse
      sinon ; en cas de doute, collez-le dans un validateur JSON en ligne). Pour un article, l'en-tête
      est complet.
- [ ] **Catégorie** : une seule valeur, prise dans la liste exacte du type concerné.
- [ ] **Liens internes** : ils viennent tous de votre liste, pointent vers le **même univers**, et
      **fonctionnent** (cliquez-les, aucune page d'erreur). Bon nombre (3 à 6 pour un article).
- [ ] **Bon format de lien** : adresse complète en Markdown pour blog/réalisation, adresse relative
      en HTML pour une fiche produit.
- [ ] **Aucune donnée inventée** : chaque chiffre, avis ou résultat est réel.
- [ ] **Pas de tiret cadratin** « — » dans le texte.
- [ ] **Image réelle** ajoutée à la main (jamais générée ni inventée par l'IA).
- [ ] **Signaux Kontfeel** : le contenu resterait-il vrai si on remplaçait « Kontfeel » par un
      concurrent ? Si oui, il manque de matière propre - enrichissez (voir guide éditorial, section 5).

---

## Ce que l'IA ne doit JAMAIS faire (garde-fous)

- Créer, renommer ou supprimer un champ ; changer un `_template` ; inventer un bloc.
- Deviner des adresses de pages : elle ne lie que vers les adresses **que vous lui donnez**.
- Ajouter un lien vers **un autre univers** dans le corps d'un contenu.
- Inventer un prix, un avis client, une note, un chiffre de résultat.
- Modifier l'arborescence, les URLs, les redirections, ou le rattachement d'une fiche à son univers.
- Utiliser le tiret cadratin « — ».

En cas de doute sur la structure (où va le contenu, quel univers, quelle catégorie), on ne demande
pas à l'IA de trancher : on se réfère au [guide éditorial](./guide-editorial.md) ou on demande au
développeur.
