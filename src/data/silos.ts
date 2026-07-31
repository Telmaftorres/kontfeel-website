/**
 * silos.ts — Arborescence du site (source de vérité du routage et du menu).
 *
 * ⚠️  GÉNÉRÉ par scripts/gen-arbo-2026.mjs — ne pas éditer à la main :
 *     modifier l'arbre dans le script puis relancer `node scripts/gen-arbo-2026.mjs`.
 *
 * Arbre récursif jusqu'à 3 niveaux : rubrique › catégorie › sous-catégorie.
 * `href` = chemin absolu complet SANS slash final (trailingSlash:'never').
 */

export interface SiloNode {
  slug: string
  label: string
  href: string
  children?: SiloNode[]
}

export const silos: SiloNode[] = [
  {
    "slug": "plv-carton",
    "label": "PLV carton",
    "href": "/plv-carton",
    "children": [
      {
        "slug": "totems",
        "label": "Totems carton",
        "href": "/plv/totem-carton",
        "children": [
          {
            "slug": "elliptiques",
            "label": "Totems elliptiques",
            "href": "/plv/totem-elliptique-en-carton"
          },
          {
            "slug": "cubes",
            "label": "Totems cubes",
            "href": "/plv/totem-cubes"
          },
          {
            "slug": "triptyques",
            "label": "Totems triptyques",
            "href": "/plv/triptyque"
          },
          {
            "slug": "carres",
            "label": "Totems carrés",
            "href": "/plv/totem-carre-en-carton"
          },
          {
            "slug": "biscottes",
            "label": "Totems biscottes",
            "href": "/plv/totem-biscotte-carton"
          }
        ]
      },
      {
        "slug": "arches",
        "label": "Arches carton",
        "href": "/plv/totem-arche"
      },
      {
        "slug": "cubes",
        "label": "Cubes carton",
        "href": "/plv/cube-carton"
      },
      {
        "slug": "podiums",
        "label": "Podiums carton",
        "href": "/plv/podium-carton"
      },
      {
        "slug": "animation-commerciale",
        "label": "Animation commerciale",
        "href": "/plv-carton/animation-commerciale"
      },
      {
        "slug": "theatralisation-magasin",
        "label": "Théâtralisation magasin",
        "href": "/plv-carton/theatralisation-magasin"
      },
      {
        "slug": "urnes-de-jeux-concours",
        "label": "Urnes de jeux-concours",
        "href": "/plv/urne-en-carton"
      },
      {
        "slug": "silhouettes-decoupees",
        "label": "Silhouettes découpées",
        "href": "/plv/silhouette-decoupee"
      },
      {
        "slug": "vitrine",
        "label": "PLV vitrine",
        "href": "/mobilier-commercial/plv-vitrine"
      },
      {
        "slug": "poubelles-de-tri",
        "label": "Poubelles de tri",
        "href": "/plv/poubelle-personnalisable"
      },
      {
        "slug": "panneaux-de-sol",
        "label": "Panneaux de sol",
        "href": "/plv/panneau-de-sol-carton"
      },
      {
        "slug": "stands-de-degustation",
        "label": "Stands de dégustation",
        "href": "/stand-expo/stand-de-degustation"
      },
      {
        "slug": "factices-geants",
        "label": "Factices géants",
        "href": "/plv/factice-geant-de-packaging"
      },
      {
        "slug": "frontons-publicitaires",
        "label": "Frontons publicitaires",
        "href": "/plv-carton/frontons-publicitaires",
        "children": [
          {
            "slug": "tetes-de-gondoles",
            "label": "Têtes de gondoles",
            "href": "/plv-carton/frontons-publicitaires/tetes-de-gondoles"
          },
          {
            "slug": "frontons-sur-mat",
            "label": "Frontons sur mât",
            "href": "/plv/fronton-sur-mat-en-carton"
          }
        ]
      }
    ]
  },
  {
    "slug": "presentoir-comptoir",
    "label": "Présentoir comptoir",
    "href": "/display-plv/presentoir-comptoir",
    "children": [
      {
        "slug": "signaletique-d-accueil",
        "label": "Signalétique d'accueil",
        "href": "/presentoir-comptoir/signaletique-d-accueil"
      },
      {
        "slug": "valorisation-et-mise-en-avant",
        "label": "Valorisation et mise en avant",
        "href": "/presentoir-comptoir/valorisation-et-mise-en-avant"
      },
      {
        "slug": "distribution-et-merchandising",
        "label": "Distribution et merchandising",
        "href": "/presentoir-comptoir/distribution-et-merchandising"
      },
      {
        "slug": "totem-de-comptoir",
        "label": "Totem de comptoir",
        "href": "/presentoir-comptoir/totem-de-comptoir"
      },
      {
        "slug": "porte-document-et-brochures",
        "label": "Porte-document et brochures",
        "href": "/plv/porte-document-en-carton"
      },
      {
        "slug": "panneaux-chevalets-et-cavaliers-de-table",
        "label": "Panneaux chevalets et cavaliers de table",
        "href": "/plv/panneau-chevalet"
      },
      {
        "slug": "distributeurs-et-vrac",
        "label": "Distributeurs et vrac",
        "href": "/plv/distributeur-carton"
      },
      {
        "slug": "sabots-et-stop-piles",
        "label": "Sabots et stop-piles",
        "href": "/plv/stop-pile"
      },
      {
        "slug": "prets-a-vendre",
        "label": "Prêts à vendre",
        "href": "/display-plv/pret-a-vendre"
      },
      {
        "slug": "presentoirs-escaliers",
        "label": "Présentoirs escaliers",
        "href": "/display-plv/presentoir-escalier"
      },
      {
        "slug": "presentoirs-a-empreinte",
        "label": "Présentoirs à empreinte",
        "href": "/display-plv/presentoir-de-comptoir-avec-empreintes"
      }
    ]
  },
  {
    "slug": "presentoir-sol",
    "label": "Présentoir sol",
    "href": "/presentoir-sol",
    "children": [
      {
        "slug": "gros-volume-et-promo",
        "label": "Gros volume et promo",
        "href": "/presentoir-sol/gros-volume-et-promo"
      },
      {
        "slug": "display-et-presentoirs-specifiques",
        "label": "Display et présentoirs spécifiques",
        "href": "/presentoir-sol/display-et-presentoirs-specifiques"
      },
      {
        "slug": "mobilier-permanent",
        "label": "Mobilier permanent",
        "href": "/presentoir-sol/mobilier-permanent"
      },
      {
        "slug": "bac-a-fouille",
        "label": "Bac à fouille",
        "href": "/display-plv/bac-a-fouille"
      },
      {
        "slug": "box-automatique",
        "label": "Box automatique",
        "href": "/display-plv/box-automatique"
      },
      {
        "slug": "box-barquettes-emplilables",
        "label": "Box barquettes empilables",
        "href": "/presentoir-sol/box-barquettes-emplilables"
      },
      {
        "slug": "box-canadiens",
        "label": "Box canadiens",
        "href": "/display-plv/box-canadien"
      },
      {
        "slug": "box-palettes",
        "label": "Box palettes",
        "href": "/display-plv/box-palette",
        "children": [
          {
            "slug": "box-quart-de-palette",
            "label": "Box quart de palette",
            "href": "/presentoir-sol/box-palettes/box-quart-de-palette"
          },
          {
            "slug": "box-demi-de-palette",
            "label": "Box demi-palette",
            "href": "/presentoir-sol/box-palettes/box-demi-de-palette"
          }
        ]
      },
      {
        "slug": "presentoirs-bouteilles",
        "label": "Présentoirs bouteilles",
        "href": "/mobilier-commercial/presentoir-bouteilles"
      },
      {
        "slug": "presentoirs-colonne-edition",
        "label": "Présentoirs colonne édition",
        "href": "/display-plv/presentoir-colonne"
      },
      {
        "slug": "presentoirs-metal-et-permanents",
        "label": "Présentoirs métal et permanents",
        "href": "/mobilier-commercial/presentoir-metal",
        "children": [
          {
            "slug": "presentoirs-roulettes",
            "label": "Présentoirs à roulettes",
            "href": "/presentoir-sol/presentoirs-metal-et-permanents/presentoirs-roulettes"
          }
        ]
      },
      {
        "slug": "presentoir-bois-magasin",
        "label": "Présentoir bois magasin",
        "href": "/display-plv/presentoir-bois"
      },
      {
        "slug": "presentoir-plastique-plexiglas",
        "label": "Présentoir plastique / plexiglas",
        "href": "/mobilier-commercial/presentoir-plexi"
      },
      {
        "slug": "fsdu",
        "label": "Présentoirs étagères et FSDU",
        "href": "/display-plv/fsdu"
      },
      {
        "slug": "stele-d-exposition",
        "label": "Stèle d'exposition",
        "href": "/mobilier-commercial/stele"
      }
    ]
  },
  {
    "slug": "signaletique-et-lineaire",
    "label": "Signalétique et linéaire",
    "href": "/plv-lineaire",
    "children": [
      {
        "slug": "balisage-rayon",
        "label": "Balisage rayon",
        "href": "/signaletique-et-lineaire/balisage-rayon"
      },
      {
        "slug": "promotion-et-organisation",
        "label": "Promotion et organisation",
        "href": "/signaletique-et-lineaire/promotion-et-organisation"
      },
      {
        "slug": "decor-ilot-palette-et-sol",
        "label": "Décor îlot, palette et sol",
        "href": "/signaletique-et-lineaire/decor-ilot-palette-et-sol"
      },
      {
        "slug": "support-imprimes-et-documents",
        "label": "Supports imprimés et documents",
        "href": "/signaletique-et-lineaire/support-imprimes-et-documents"
      },
      {
        "slug": "rappel-de-marque",
        "label": "Rappel de marque",
        "href": "/plv/rappel-de-marque"
      },
      {
        "slug": "stop-trottoir",
        "label": "Stop-trottoir",
        "href": "/signaletique-et-lineaire/stop-trottoir"
      },
      {
        "slug": "fronton-et-ilv",
        "label": "Fronton et ILV",
        "href": "/signaletique-et-lineaire/fronton-et-ilv"
      },
      {
        "slug": "nez-de-tablette-et-plateau",
        "label": "Nez de tablette et plateau",
        "href": "/signaletique-et-lineaire/nez-de-tablette-et-plateau"
      },
      {
        "slug": "joue-de-lineaire-et-descente",
        "label": "Joue de linéaire et descente",
        "href": "/signaletique-et-lineaire/joue-de-lineaire-et-descente"
      },
      {
        "slug": "tour-de-prix-et-contour-etiquette",
        "label": "Tour de prix et contour étiquette",
        "href": "/plv/tour-de-prix"
      },
      {
        "slug": "reglette-de-lineaire",
        "label": "Réglette de linéaire",
        "href": "/impression/reglette-de-lineaire"
      },
      {
        "slug": "habillage-tete-de-gondole",
        "label": "Habillage tête de gondole",
        "href": "/mobilier-commercial/habillage-TG"
      },
      {
        "slug": "contour-de-palette",
        "label": "Contour de palette",
        "href": "/signaletique-et-lineaire/contour-de-palette"
      },
      {
        "slug": "jupe-de-palette",
        "label": "Jupe de palette",
        "href": "/impression/jupe-de-palette",
        "children": [
          {
            "slug": "ondule",
            "label": "Jupe ondulée",
            "href": "/signaletique-et-lineaire/jupe-de-palette/ondule"
          },
          {
            "slug": "intisse",
            "label": "Jupe intissé",
            "href": "/signaletique-et-lineaire/jupe-de-palette/intisse"
          }
        ]
      },
      {
        "slug": "stop-rayon",
        "label": "Stop-rayon",
        "href": "/plv/stop-rayon",
        "children": [
          {
            "slug": "wobller",
            "label": "Wobbler",
            "href": "/signaletique-et-lineaire/stop-rayon/wobller"
          }
        ]
      },
      {
        "slug": "adhesif",
        "label": "Adhésif",
        "href": "/signaletique-et-lineaire/adhesif",
        "children": [
          {
            "slug": "sticker-vitrine",
            "label": "Sticker vitrine",
            "href": "/signaletique-et-lineaire/adhesif/sticker-vitrine"
          },
          {
            "slug": "sticker-de-sol-personnalise",
            "label": "Sticker de sol personnalisé",
            "href": "/impression/sticker-de-sol"
          },
          {
            "slug": "vitrophanie",
            "label": "Vitrophanie",
            "href": "/signaletique-et-lineaire/adhesif/vitrophanie"
          }
        ]
      },
      {
        "slug": "print-management",
        "label": "Print management",
        "href": "/impression/print-management",
        "children": [
          {
            "slug": "bloc-coupons",
            "label": "Bloc coupons",
            "href": "/signaletique-et-lineaire/print-management/bloc-coupons"
          },
          {
            "slug": "depliants",
            "label": "Dépliants",
            "href": "/signaletique-et-lineaire/print-management/depliants"
          },
          {
            "slug": "posters",
            "label": "Posters",
            "href": "/signaletique-et-lineaire/print-management/posters"
          },
          {
            "slug": "brochures",
            "label": "Brochures",
            "href": "/signaletique-et-lineaire/print-management/brochures"
          }
        ]
      },
      {
        "slug": "theatralisation-magasin",
        "label": "Théâtralisation magasin",
        "href": "/signaletique-et-lineaire/theatralisation-magasin"
      },
      {
        "slug": "animations-commerciales",
        "label": "Animations commerciales",
        "href": "/signaletique-et-lineaire/animations-commerciales"
      },
      {
        "slug": "impression-grand-format",
        "label": "Impression grand format",
        "href": "/signaletique-et-lineaire/impression-grand-format"
      },
      {
        "slug": "glorifier",
        "label": "Glorifier",
        "href": "/signaletique-et-lineaire/glorifier"
      },
      {
        "slug": "habillage-bac-frais",
        "label": "Habillage bac frais",
        "href": "/impression/habillage-bacs-frais"
      },
      {
        "slug": "cross-merchandising",
        "label": "Cross merchandising",
        "href": "/mobilier-commercial/cross-merchandising"
      },
      {
        "slug": "plv-mobile-et-suspendue",
        "label": "PLV mobile et suspendue",
        "href": "/impression/plv-mobile-suspendue"
      },
      {
        "slug": "stickers-et-etiquettes",
        "label": "Stickers et étiquettes",
        "href": "/signaletique-et-lineaire/stickers-et-etiquettes"
      }
    ]
  },
  {
    "slug": "stand-evenementiel",
    "label": "Stand événementiel",
    "href": "/stand-evenementiel",
    "children": [
      {
        "slug": "mobilier-et-agencement",
        "label": "Mobilier et agencement de stand",
        "href": "/stand-evenementiel/mobilier-et-agencement"
      },
      {
        "slug": "signaletique-nomade-et-visibilite",
        "label": "Signalétique nomade et visibilité",
        "href": "/stand-evenementiel/signaletique-nomade-et-visibilite"
      },
      {
        "slug": "digital-lumineux-et-objets-pub",
        "label": "Digital, lumineux et objets pub",
        "href": "/stand-evenementiel/digital-lumineux-et-objets-pub"
      },
      {
        "slug": "stands-parapluie-textile-et-photocall",
        "label": "Stands parapluie, textile et photocall",
        "href": "/stand-expo/stand-parapluie-textile"
      },
      {
        "slug": "tentes-publicitaires",
        "label": "Tentes publicitaires",
        "href": "/stand-evenementiel/tentes-publicitaires"
      },
      {
        "slug": "roll-up-et-kakemonos",
        "label": "Roll-up et kakémonos",
        "href": "/stand-expo/roll-up"
      },
      {
        "slug": "murs-image-scourbes",
        "label": "Murs d'image courbés",
        "href": "/stand-evenementiel/murs-image-scourbes"
      },
      {
        "slug": "posters-suspendus-et-x-banners",
        "label": "Posters suspendus et X-banners",
        "href": "/stand-evenementiel/posters-suspendus-et-x-banners"
      },
      {
        "slug": "drapeaux-oriflammes-et-beach-flags",
        "label": "Drapeaux, oriflammes et beach flags",
        "href": "/stand-expo/drapeau"
      },
      {
        "slug": "bache-sur-mesure-et-banderoles",
        "label": "Bâche sur mesure et banderoles",
        "href": "/stand-evenementiel/bache-sur-mesure-et-banderoles"
      },
      {
        "slug": "parasols-publicitaires",
        "label": "Parasols publicitaires",
        "href": "/impression/parasol-publicitaire"
      },
      {
        "slug": "nappes-personnalises",
        "label": "Nappes personnalisées",
        "href": "/impression/nappe-personnalisee"
      },
      {
        "slug": "comptoirs-accueil",
        "label": "Comptoirs d'accueil",
        "href": "/stand-evenementiel/comptoirs-accueil"
      },
      {
        "slug": "plv-digitale",
        "label": "PLV digitale",
        "href": "/plv-digitale"
      },
      {
        "slug": "objets-publicitaires",
        "label": "Objets publicitaires",
        "href": "/stand-evenementiel/objets-publicitaires",
        "children": [
          {
            "slug": "objets-recycles",
            "label": "Objets recyclés",
            "href": "/stand-evenementiel/objets-publicitaires/objets-recycles"
          }
        ]
      },
      {
        "slug": "bornes-digitales",
        "label": "Bornes digitales",
        "href": "/stand-evenementiel/bornes-digitales",
        "children": [
          {
            "slug": "bornes-de-jeu",
            "label": "Bornes de jeu",
            "href": "/stand-evenementiel/bornes-digitales/bornes-de-jeu"
          }
        ]
      },
      {
        "slug": "plv-lumineuses",
        "label": "PLV lumineuses",
        "href": "/plv-digitale/cadre-lumineux",
        "children": [
          {
            "slug": "cadre-lumineux",
            "label": "Cadre lumineux",
            "href": "/stand-evenementiel/plv-lumineuses/cadre-lumineux"
          }
        ]
      },
      {
        "slug": "plv-ecrans",
        "label": "PLV écrans",
        "href": "/plv-digitale/plv-ecran",
        "children": [
          {
            "slug": "rollups",
            "label": "Roll-ups écran",
            "href": "/stand-evenementiel/plv-ecrans/rollups"
          },
          {
            "slug": "totems",
            "label": "Totems écran",
            "href": "/stand-evenementiel/plv-ecrans/totems"
          }
        ]
      }
    ]
  },
  {
    "slug": "packaging-et-coffrets",
    "label": "Packaging et coffrets",
    "href": "/plv-packaging",
    "children": [
      {
        "slug": "demonstration-et-outils-b2b",
        "label": "Démonstration et outils B2B",
        "href": "/packaging-et-coffrets/demonstration-et-outils-b2b"
      },
      {
        "slug": "conditionnement-et-retail",
        "label": "Conditionnement et retail",
        "href": "/packaging-et-coffrets/conditionnement-et-retail"
      },
      {
        "slug": "coffrets-et-ecrins-personnalises",
        "label": "Coffrets et écrins personnalisés",
        "href": "/packaging-et-coffrets/coffrets-et-ecrins-personnalises"
      },
      {
        "slug": "valises-de-presentation",
        "label": "Valises de présentation",
        "href": "/impression/valise-demonstration-commerciale"
      },
      {
        "slug": "emballages-personnalises-et-cartonnettes",
        "label": "Emballages personnalisés et cartonnettes",
        "href": "/impression/cartonnette"
      },
      {
        "slug": "coffrets-cartons",
        "label": "Coffrets cartons",
        "href": "/impression/coffret-carton"
      },
      {
        "slug": "etuis-et-fourreaux-personnalises",
        "label": "Étuis et fourreaux personnalisés",
        "href": "/packaging-et-coffrets/etuis-et-fourreaux-personnalises"
      }
    ]
  },
  {
    "slug": "solutions-metiers",
    "label": "Solutions métiers",
    "href": "/solutions-metiers",
    "children": [
      {
        "slug": "pharmacie-sante-bien-etre",
        "label": "Pharmacie, Santé & Bien-être",
        "href": "/plv-pharmacie"
      },
      {
        "slug": "beaute-cosmetique-luxe",
        "label": "Beauté, Cosmétique & Luxe",
        "href": "/solutions-metiers/beaute-cosmetique-luxe"
      },
      {
        "slug": "agroalimentaire-epicerie-terroir",
        "label": "Agroalimentaire, Épicerie & Terroir",
        "href": "/plv-magasin"
      },
      {
        "slug": "edition-culture-loisirs",
        "label": "Édition, Culture & Loisirs",
        "href": "/solutions-metiers/edition-culture-loisirs"
      },
      {
        "slug": "maison-jardin-industrie",
        "label": "Maison, Jardin & Industrie",
        "href": "/solutions-metiers/maison-jardin-industrie"
      },
      {
        "slug": "services-chr-institutionnel",
        "label": "Services, CHR & Institutionnel",
        "href": "/solutions-metiers/services-chr-institutionnel"
      }
    ]
  }
]

/** Aplatissement : chaque nœud avec sa chaîne d'ancêtres (rubrique → … → parent). */
export function walkSilos(
  nodes: SiloNode[] = silos,
  ancestors: SiloNode[] = [],
): { node: SiloNode; ancestors: SiloNode[] }[] {
  const out: { node: SiloNode; ancestors: SiloNode[] }[] = []
  for (const node of nodes) {
    out.push({ node, ancestors })
    if (node.children?.length) out.push(...walkSilos(node.children, [...ancestors, node]))
  }
  return out
}

/** Rubrique de premier niveau par slug. */
export function getSiloBySlug(slug: string): SiloNode | undefined {
  return silos.find(s => s.slug === slug)
}
