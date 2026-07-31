/**
 * mega-menus.ts — Configurations de mega-menus contextuels personnalisés
 * par rubrique. Indexé par slug de rubrique (top-level).
 *
 * Quand un slug a une config ici, le Navbar rend un mega-menu sur 4 colonnes
 * (image + lien d'en-tête + sous-liens) au lieu de l'arbre auto-généré
 * depuis silos.ts. Le 4ᵉ slot peut être un produit du moment / offre spéciale.
 *
 * Les rubriques sans entrée ici utilisent le rendu par défaut (silos.ts).
 */

export interface MegaCol {
  title: string
  href: string
  /** Image d'en-tête de la colonne. Optionnelle : si absente, la colonne est
   *  plus compacte (utile quand on a beaucoup de colonnes, ex. solutions-metiers). */
  image?: string
  imageAlt?: string
  items: { label: string; href: string }[]
}

export interface MegaPromo {
  eyebrow?: string         // petit label au-dessus (ex. "Offre du moment")
  title: string
  text?: string
  image?: string
  imageAlt?: string
  href: string
  ctaLabel: string
}

export interface CustomMegaMenu {
  /** Libellé du gros CTA en haut du panneau (lien vers la page rubrique).
   *  Si absent, fallback "Voir tout : <label rubrique>". */
  pillarCta?: string
  /** Layout de grille :
   *  - "fixed4" (défaut) : 4 colonnes fixes sur 1 ligne (≤4 slots).
   *  - "grid-3x2" : 4 cols × 2 lignes, promo en col 4 sur 2 lignes
   *                  (6 colonnes secteurs + 1 promo, ex. solutions-metiers).
   *  - "auto" : auto-fit (≥190px), utile pour 5+ colonnes sans promo. */
  layout?: 'fixed4' | 'grid-3x2' | 'auto'
  columns: MegaCol[]
  promo?: MegaPromo
}

export const customMegaMenus: Record<string, CustomMegaMenu> = {
  'plv-carton': {
    pillarCta: 'Découvrez notre gamme PLV carton sur mesure',
    columns: [
      {
        title: 'Totem carton',
        href: '/plv/totem-carton',
        image: '/assets/mega-menu/totem-carton.webp',
        imageAlt: 'Totem carton publicitaire personnalisé',
        items: [
          { label: 'Totem elliptique', href: '/plv/totem-elliptique-en-carton' },
          { label: 'Totem cubes',      href: '/plv/totem-cubes' },
          { label: 'Totem carré',      href: '/plv/totem-carre-en-carton' },
          { label: 'Totem triptyque',  href: '/plv/triptyque' },
          { label: 'Totem biscotte',   href: '/plv/totem-biscotte-carton' },
        ],
      },
      {
        title: 'Animation commerciale',
        // Page hub dédiée (slug cocon — pas d'URL d'origine pour ce regroupement
        // éditorial). Liste les 5 sous-cats en grille `products_grid`.
        href: '/plv-carton/animation-commerciale',
        image: '/assets/mega-menu/animation-commerciale.webp',
        imageAlt: 'Animation commerciale en carton personnalisé',
        items: [
          { label: 'Stand de dégustation',  href: '/stand-expo/stand-de-degustation' },
          { label: 'Urne de jeux concours', href: '/plv/urne-en-carton' },
          { label: 'Poubelle de tri',       href: '/plv/poubelle-personnalisable' },
          { label: 'Panneau de sol',        href: '/plv/panneau-de-sol-carton' },
          { label: 'Fronton sur mât',       href: '/plv/fronton-sur-mat-en-carton' },
        ],
      },
      {
        title: 'Théâtralisation magasin & décors',
        href: '/plv-carton/theatralisation-magasin',
        image: '/assets/mega-menu/theatralisation-magasin.webp',
        imageAlt: 'Théâtralisation de magasin en carton',
        items: [
          { label: 'Arche',               href: '/plv/totem-arche' },
          { label: 'Factice géant',       href: '/plv/factice-geant-de-packaging' },
          { label: 'Silhouette découpée', href: '/plv/silhouette-decoupee' },
          { label: 'Cube carton',         href: '/plv/cube-carton' },
          { label: 'Podium',              href: '/plv/podium-carton' },
          { label: 'PLV vitrine',         href: '/mobilier-commercial/plv-vitrine' },
          { label: 'Frontons publicitaires', href: '/plv-carton/frontons-publicitaires' },
          { label: 'Têtes de gondoles',   href: '/plv-carton/frontons-publicitaires/tetes-de-gondoles' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Offre du moment',
      title: 'Le produit du moment',
      text: 'Placeholder — à remplacer par votre offre spéciale (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/plv-carton',
      ctaLabel: 'Découvrir',
    },
  },

  'presentoir-comptoir': {
    pillarCta: 'Découvrez nos présentoirs de comptoir sur mesure',
    columns: [
      {
        title: 'Signalétique d’accueil',
        href: '/presentoir-comptoir/signaletique-d-accueil',
        image: '/assets/mega-menu/signaletique-d-accueil.webp',
        imageAlt: 'Signalétique d’accueil pour comptoir',
        items: [
          { label: 'Totem de comptoir',                  href: '/presentoir-comptoir/totem-de-comptoir' },
          { label: 'Porte-documents & brochures',        href: '/plv/porte-document-en-carton' },
          { label: 'Panneau chevalet & cavalier de table', href: '/plv/panneau-chevalet' },
          { label: 'Rappel de marque',                   href: '/plv/rappel-de-marque' },
        ],
      },
      {
        title: 'Valorisation & mise en avant',
        href: '/presentoir-comptoir/valorisation-et-mise-en-avant',
        image: '/assets/mega-menu/valorisation-mise-en-avant.webp',
        imageAlt: 'Valorisation produit en magasin',
        items: [
          { label: 'Sabot & stop-pile',          href: '/plv/stop-pile' },
          { label: 'Présentoir escalier',        href: '/display-plv/presentoir-escalier' },
          { label: 'Présentoir à empreintes',    href: '/display-plv/presentoir-de-comptoir-avec-empreintes' },
          { label: 'Glorifier',                  href: '/signaletique-et-lineaire/glorifier' },
        ],
      },
      {
        title: 'Distribution & merchandising',
        href: '/presentoir-comptoir/distribution-et-merchandising',
        image: '/assets/mega-menu/distribution-merchandising.webp',
        imageAlt: 'Distribution et merchandising',
        items: [
          { label: 'Distributeur & vrac',     href: '/plv/distributeur-carton' },
          { label: 'Prêt à vendre (PAV)',     href: '/display-plv/pret-a-vendre' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Mise en avant',
      title: 'Présentoir comptoir : nos formats les + commandés',
      text: 'Placeholder — à remplacer par votre mise en avant (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/display-plv/presentoir-comptoir',
      ctaLabel: 'Découvrir',
    },
  },

  'presentoir-sol': {
    pillarCta: 'Découvrez nos présentoirs de sol sur mesure',
    columns: [
      {
        title: 'Gros volume & promo',
        href: '/presentoir-sol/gros-volume-et-promo',
        image: '/assets/mega-menu/box-automatique.webp',
        imageAlt: 'Box automatique en carton pour grande distribution',
        items: [
          { label: 'Box automatique',           href: '/display-plv/box-automatique' },
          { label: 'Box barquettes empilables', href: '/presentoir-sol/box-barquettes-emplilables' },
          { label: 'Box canadien',              href: '/display-plv/box-canadien' },
          { label: 'Box palette',               href: '/display-plv/box-palette' },
        ],
      },
      {
        title: 'Display & présentoirs spécifiques',
        href: '/presentoir-sol/display-et-presentoirs-specifiques',
        image: '/assets/mega-menu/Display-et-presentoirs-specifiques.webp',
        imageAlt: 'Display et présentoirs spécifiques pour magasin',
        items: [
          { label: 'Présentoir bouteilles', href: '/mobilier-commercial/presentoir-bouteilles' },
          { label: 'Présentoirs étagères & FSDU', href: '/display-plv/fsdu' },
          { label: 'Bac à fouille',         href: '/display-plv/bac-a-fouille' },
          { label: 'Stèle d’exposition',    href: '/mobilier-commercial/stele' },
        ],
      },
      {
        title: 'Mobilier permanent',
        href: '/presentoir-sol/mobilier-permanent',
        image: '/assets/mega-menu/mobilier-permanent.webp',
        imageAlt: 'Mobilier permanent magasin',
        items: [
          { label: 'Présentoir colonne édition',     href: '/display-plv/presentoir-colonne' },
          { label: 'Présentoir bois pour magasin',   href: '/display-plv/presentoir-bois' },
          { label: 'Présentoir métal & permanent',   href: '/mobilier-commercial/presentoir-metal' },
          { label: 'Présentoir plastique & plexiglas', href: '/mobilier-commercial/presentoir-plexi' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Mise en avant',
      title: 'Présentoir sol : nos best-sellers GMS',
      text: 'Placeholder — à remplacer par votre mise en avant (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/presentoir-sol',
      ctaLabel: 'Découvrir',
    },
  },

  // ────────────────────────────────────────────────────────────────────────
  // Signalétique et linéaire
  // ────────────────────────────────────────────────────────────────────────
  'signaletique-et-lineaire': {
    pillarCta: 'Découvrez notre signalétique en magasin',
    columns: [
      {
        title: 'Balisage rayon',
        href: '/signaletique-et-lineaire/balisage-rayon',
        image: '/assets/produits/Habillage-TG-1170x780px-Kontfeel_1.jpg',
        imageAlt: 'Balisage rayon en magasin',
        items: [
          { label: 'Habillage TG',                  href: '/mobilier-commercial/habillage-TG' },
          { label: 'Fronton & ILV',                 href: '/signaletique-et-lineaire/fronton-et-ilv' },
          { label: 'Joue de linéaire & descente',   href: '/signaletique-et-lineaire/joue-de-lineaire-et-descente' },
          { label: 'Cross merchandising',           href: '/mobilier-commercial/cross-merchandising' },
        ],
      },
      {
        title: 'Promotion & organisation',
        href: '/signaletique-et-lineaire/promotion-et-organisation',
        image: '/assets/produits/habillage-de-tablette-sur-mesure.jpg',
        imageAlt: 'Outils de promotion en rayon',
        items: [
          { label: 'Nez de tablette & plateau',         href: '/signaletique-et-lineaire/nez-de-tablette-et-plateau' },
          { label: 'Stop-rayon / Wobbler',              href: '/plv/stop-rayon' },
          { label: 'Tour de prix & contour étiquette',  href: '/plv/tour-de-prix' },
          { label: 'Réglette de linéaire',              href: '/impression/reglette-de-lineaire' },
        ],
      },
      {
        title: 'Décor îlot, palette & sol',
        href: '/signaletique-et-lineaire/decor-ilot-palette-et-sol',
        image: '/assets/produits/Rouleaux-Jupe-de-palette-1170x780-Kontfeel_1.jpg',
        imageAlt: 'Décor îlot palette et sol',
        items: [
          { label: 'Contour de palette / cache palette', href: '/signaletique-et-lineaire/contour-de-palette' },
          { label: 'Jupe de palette',                    href: '/impression/jupe-de-palette' },
          { label: 'Habillage bac frais',                href: '/impression/habillage-bacs-frais' },
          { label: 'Sticker de sol personnalisé',        href: '/impression/sticker-de-sol' },
          { label: 'PLV mobile & suspendue',             href: '/impression/plv-mobile-suspendue' },
        ],
      },
      {
        title: 'Support imprimés & documents',
        href: '/signaletique-et-lineaire/support-imprimes-et-documents',
        image: '/assets/produits/Print%20management.jpg',
        imageAlt: 'Supports imprimés et documents',
        items: [
          { label: 'Print management', href: '/impression/print-management' },
          { label: 'Bloc coupons',     href: '/signaletique-et-lineaire/print-management/bloc-coupons' },
          { label: 'Vitrophanie',      href: '/signaletique-et-lineaire/adhesif/vitrophanie' },
          { label: 'Posters',          href: '/signaletique-et-lineaire/print-management/posters' },
          { label: 'Brochures',        href: '/signaletique-et-lineaire/print-management/brochures' },
          { label: 'Dépliants',        href: '/signaletique-et-lineaire/print-management/depliants' },
          { label: 'Stickers & étiquettes', href: '/signaletique-et-lineaire/stickers-et-etiquettes' },
          { label: 'Adhésifs vitrine & sol', href: '/signaletique-et-lineaire/adhesif' },
          { label: 'Sticker vitrine',  href: '/signaletique-et-lineaire/adhesif/sticker-vitrine' },
        ],
      },
    ],
    // 4 colonnes → pas de promo (panneau déjà bien rempli).
  },

  'stand-evenementiel': {
    pillarCta: 'Découvrez nos stands & supports événementiels',
    columns: [
      {
        title: 'Mobilier & agencement de stand',
        href: '/stand-evenementiel/mobilier-et-agencement',
        image: '/assets/mega-menu/Mobilier-et-agencement-de-stand.webp',
        imageAlt: 'Mobilier et agencement de stand',
        items: [
          { label: 'Stand parapluie textile & photocall', href: '/stand-expo/stand-parapluie-textile' },
          { label: 'Mur d’image courbé',                  href: '/stand-evenementiel/murs-image-scourbes' },
          { label: 'Comptoir d’accueil',                  href: '/stand-evenementiel/comptoirs-accueil' },
          { label: 'Tente publicitaire',                  href: '/stand-evenementiel/tentes-publicitaires' },
        ],
      },
      {
        title: 'Signalétique nomade & visibilité',
        href: '/stand-evenementiel/signaletique-nomade-et-visibilite',
        image: '/assets/mega-menu/Signaletique-nomade-et-visibilite.webp',
        imageAlt: 'Signalétique nomade pour événement',
        items: [
          { label: 'Roll-up & kakémono',                href: '/stand-expo/roll-up' },
          { label: 'Poster suspendu & X-banner',        href: '/stand-evenementiel/posters-suspendus-et-x-banners' },
          { label: 'Drapeau, oriflamme & beach flag',   href: '/stand-expo/drapeau' },
          { label: 'Bâche sur mesure & banderole',      href: '/stand-evenementiel/bache-sur-mesure-et-banderoles' },
          { label: 'Parasol publicitaire',              href: '/impression/parasol-publicitaire' },
          { label: 'Nappe personnalisée',               href: '/impression/nappe-personnalisee' },
        ],
      },
      {
        title: 'Digital, lumineux & objets pub',
        href: '/stand-evenementiel/digital-lumineux-et-objets-pub',
        image: '/assets/mega-menu/Digital-lumineux.webp',
        imageAlt: 'PLV digitale, lumineuse et objets publicitaires',
        items: [
          { label: 'PLV digitale',         href: '/plv-digitale' },
          { label: 'Objet publicitaire',   href: '/stand-evenementiel/objets-publicitaires' },
          { label: 'Borne digitale',       href: '/stand-evenementiel/bornes-digitales' },
          { label: 'Bornes de jeu',        href: '/stand-evenementiel/bornes-digitales/bornes-de-jeu' },
          { label: 'PLV lumineuse',        href: '/plv-digitale/cadre-lumineux' },
          { label: 'PLV écran',            href: '/plv-digitale/plv-ecran' },
          { label: 'Objets recyclés',      href: '/stand-evenementiel/objets-publicitaires/objets-recycles' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Mise en avant',
      title: 'Salon, festival, lancement : on s’occupe de tout',
      text: 'Placeholder — à remplacer par votre mise en avant (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/stand-evenementiel',
      ctaLabel: 'Découvrir',
    },
  },

  'packaging-et-coffrets': {
    pillarCta: 'Découvrez nos packagings & coffrets sur mesure',
    columns: [
      {
        title: 'Démonstration & outils B2B',
        href: '/packaging-et-coffrets/demonstration-et-outils-b2b',
        image: '/assets/produits/Valise-Presentation-1170x780px-Kontfeel_1.jpg',
        imageAlt: 'Démonstration et outils B2B',
        items: [
          { label: 'Valise de présentation & démonstration', href: '/impression/valise-demonstration-commerciale' },
        ],
      },
      {
        title: 'Conditionnement & retail',
        href: '/packaging-et-coffrets/conditionnement-et-retail',
        image: '/assets/produits/Cartonnette-1170x780px-Kontfeel_1.jpg',
        imageAlt: 'Emballage personnalisé retail',
        items: [
          { label: 'Emballage personnalisé & cartonnette', href: '/impression/cartonnette' },
        ],
      },
      {
        title: 'Coffrets & écrins personnalisés',
        href: '/packaging-et-coffrets/coffrets-et-ecrins-personnalises',
        image: '/assets/produits/Boite-Coffret-1170x780px-Kontfeel_1.jpg',
        imageAlt: 'Coffrets et écrins personnalisés',
        items: [
          { label: 'Coffret carton',                 href: '/impression/coffret-carton' },
          { label: 'Étui & fourreau personnalisé',   href: '/packaging-et-coffrets/etuis-et-fourreaux-personnalises' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Mise en avant',
      title: 'Coffrets premium : édition limitée, séries courtes',
      text: 'Placeholder — à remplacer par votre mise en avant (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/plv-packaging',
      ctaLabel: 'Découvrir',
    },
  },

  'solutions-metiers': {
    pillarCta: 'Découvrez nos solutions par secteur',
    layout: 'grid-3x2',
    columns: [
      {
        title: 'Pharmacie, Santé & Bien-être',
        href: '/plv-pharmacie',
        items: [
          { label: 'Comptoir conseil',     href: '/plv-pharmacie#comptoir' },
          { label: 'Vitrine officine',     href: '/plv-pharmacie#vitrine' },
          { label: 'Sol & parapharmacie',  href: '/plv-pharmacie#parapharmacie' },
          { label: 'Gammes santé',         href: '/plv-pharmacie#gammes-bien-etre' },
          { label: 'Linéaire santé',       href: '/plv-pharmacie#lineaire-pharma' },
          { label: 'Labo & salons',        href: '/plv-pharmacie#laboratoire' },
        ],
      },
      {
        title: 'Beauté, Cosmétique & Luxe',
        href: '/solutions-metiers/beaute-cosmetique-luxe',
        items: [
          { label: 'Comptoir cosmétique',  href: '/solutions-metiers/beaute-cosmetique-luxe#comptoir' },
          { label: 'Vitrine boutique',     href: '/solutions-metiers/beaute-cosmetique-luxe#vitrine' },
          { label: 'Sol & podium',         href: '/solutions-metiers/beaute-cosmetique-luxe#sol' },
          { label: 'Catégories beauté',    href: '/solutions-metiers/beaute-cosmetique-luxe#gammes-beaute' },
          { label: 'Coffrets & écrins',    href: '/solutions-metiers/beaute-cosmetique-luxe#coffrets' },
          { label: 'Packaging & B2B',      href: '/solutions-metiers/beaute-cosmetique-luxe#packaging-b2b' },
        ],
      },
      {
        title: 'Agroalimentaire, Épicerie & Terroir',
        href: '/plv-magasin',
        items: [
          { label: 'Animation & dégustation', href: '/plv-magasin#degustation' },
          { label: 'Palette & GMS',           href: '/plv-magasin#palette-gms' },
          { label: 'Vins & spiritueux',       href: '/plv-magasin#vins-spiritueux' },
          { label: 'Épicerie & terroir',      href: '/plv-magasin#epicerie-terroir' },
          { label: 'Rayon frais & ILV',       href: '/plv-magasin#rayon-frais' },
          { label: 'Arches & saisonnier',     href: '/plv-magasin#saisonnier-foires' },
        ],
      },
      {
        title: 'Édition, Culture & Loisirs',
        href: '/solutions-metiers/edition-culture-loisirs',
        items: [
          { label: 'Librairie',         href: '/solutions-metiers/edition-culture-loisirs#librairie' },
          { label: 'Box & FSDU édition', href: '/solutions-metiers/edition-culture-loisirs#edition-fsdu' },
          { label: 'Presse & flyer',    href: '/solutions-metiers/edition-culture-loisirs#presse-flyer' },
          { label: 'Jouet & jeu',       href: '/solutions-metiers/edition-culture-loisirs#jouet-jeu' },
          { label: 'Théâtralisation',   href: '/solutions-metiers/edition-culture-loisirs#evenement-culture' },
        ],
      },
      {
        title: 'Maison, Jardin & Industrie',
        href: '/solutions-metiers/maison-jardin-industrie',
        items: [
          { label: 'Bricolage & GSB',     href: '/solutions-metiers/maison-jardin-industrie#bricolage' },
          { label: 'Auto & moto',         href: '/solutions-metiers/maison-jardin-industrie#auto-moto' },
          { label: 'Jardin & animalerie', href: '/solutions-metiers/maison-jardin-industrie#jardinerie-animalerie' },
          { label: 'Peinture & déco',     href: '/solutions-metiers/maison-jardin-industrie#peinture-deco' },
          { label: 'Mobilier métal',      href: '/solutions-metiers/maison-jardin-industrie#mobilier-permanent' },
          { label: 'Industrie & B2B',     href: '/solutions-metiers/maison-jardin-industrie#industrie-b2b' },
        ],
      },
      {
        title: 'Services, CHR & Institutionnel',
        href: '/solutions-metiers/services-chr-institutionnel',
        items: [
          { label: 'CHR : table',      href: '/solutions-metiers/services-chr-institutionnel#chr-table' },
          { label: 'CHR : terrasse',   href: '/solutions-metiers/services-chr-institutionnel#chr-terrasse' },
          { label: 'Comptoir accueil', href: '/solutions-metiers/services-chr-institutionnel#comptoir-accueil' },
          { label: 'Banque & agence',  href: '/solutions-metiers/services-chr-institutionnel#banque-assurance' },
          { label: 'Salons B2B',       href: '/solutions-metiers/services-chr-institutionnel#salons-b2b' },
          { label: 'Administration',   href: '/solutions-metiers/services-chr-institutionnel#administration' },
        ],
      },
    ],
    promo: {
      eyebrow: 'Mise en avant',
      title: 'Une expertise pensée pour votre secteur',
      text: 'Placeholder — à remplacer par votre mise en avant (visuel, accroche et CTA).',
      image: '/assets/images/no_image.png',
      imageAlt: '',
      href: '/solutions-metiers',
      ctaLabel: 'Découvrir',
    },
  },
}

export function getCustomMega(slug?: string): CustomMegaMenu | undefined {
  if (!slug) return undefined
  return customMegaMenus[slug]
}
