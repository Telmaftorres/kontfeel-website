// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// Chemins exacts exclus du sitemap (transactionnels Stripe + admin). Doit rester
// aligné avec les directives Disallow correspondantes dans public/robots.txt.
const SITEMAP_EXCLUDE = [
  '/success',
  '/cancel',
  // Admin Sveltia (route obscurcie + noindex via vercel.json) : ne doit jamais
  // figurer au sitemap — l'y lister révélerait l'URL d'admin aux crawlers.
  '/studio-25ddcc5e09',
];

// https://astro.build/config
export default defineConfig({
  // Requis par @astrojs/sitemap pour générer des URLs absolues.
  // Domaine canonique de PRODUCTION (hôte principal = www ; l'apex kontfeel.fr
  // redirige en 301 vers www côté Vercel/OVH). Alimente le sitemap, og:url, le
  // <link rel="canonical"> (réactivé dans BaseLayout) et tous les @id/url JSON-LD.
  // ⚠️ À garder STRICTEMENT identique à l'hôte de la directive Sitemap: dans
  // public/robots.txt (fichier statique, non synchronisé automatiquement).
  site: 'https://www.kontfeel.fr',
  // URLs canoniques SANS trailing slash. L'adaptateur Vercel traduit ce choix en
  // redirection automatique 308 de /foo/ vers /foo (équivalent SEO d'un 301).
  // ⚠️ Tous les liens internes doivent être écrits sans slash final (sinon rebond
  // 308 à chaque clic). SITEMAP_EXCLUDE ci-dessus est aligné (pathname exact, sans slash).
  trailingSlash: 'never',
  output: 'static',
  adapter: vercel(),
  integrations: [
    react(),
    sitemap({
      // Pages sans valeur SEO exclues du sitemap. Match EXACT du pathname
      // (pas un includes) pour éviter de capturer par préfixe les vraies
      // rubriques : /stand/ (orphelin) ≠ /stand-evenementiel/.
      filter: (page) => !SITEMAP_EXCLUDE.includes(new URL(page).pathname),
    }),
  ],
  redirects: {
    // ── Pages « hub » orphelines (placeholder « Contenu à venir », pré-2026) →
    //    301 vers la rubrique équivalente la plus proche. Les fichiers
    //    src/pages/{display,stand,mobilier,digital}.astro ont été supprimés pour
    //    que ces redirects prennent effet (une page réelle primerait sinon).
    '/display':  '/display-plv',
    '/stand':    '/stand-evenementiel',
    '/mobilier': '/presentoir-sol/mobilier-permanent',
    '/digital':  '/plv-digitale',

    // Ancienne page RGPD du site d'origine → politique de confidentialité actuelle
    // (seule URL de l'ancien sitemap ni servie ni redirigée après la refonte).
    '/rgpd': '/politique-de-confidentialite',

    // Le blog conserve les URLs historiques du site d'origine : /blog-plv/<slug>
    // (route réelle src/pages/blog-plv/). On garde un filet pour la liste si un
    // lien interne de la refonte pointait vers /actualites-plv. Note : Astro
    // n'autorise pas les redirects [...slug] → page statique, donc les articles
    // /actualites-plv/<slug> ne sont pas redirigés ; mais ces URLs n'ont jamais
    // été publiées (site en refonte), seul /blog-plv/<slug> est indexé.
    '/actualites-plv': '/blog-plv',
    // Réalisations : la liste vit à /realisations (+ pages catégorie
    // /realisations/<cat>), comme l'origine ; les détails restent à
    // /realisations-plv/<slug>. Filet pour l'ancienne liste /realisations-plv.
    '/realisations-plv': '/realisations',
    // ⚠️ Pas de redirect pour les URLs catégories d'origine (totems + arches) :
    // chacune sert directement la page silos via le champ `url` custom du nœud
    // dans `silos.ts` (cf. `gen-arbo-2026.mjs`). Les URLs concernées :
    //   /plv/totem-carton/, /plv/totem-elliptique-en-carton/, /plv/totem-cubes/,
    //   /plv/triptyque/, /plv/totem-carre-en-carton/, /plv/totem-biscotte-carton/,
    //   /plv/totem-arche/.
    // Le mega-menu et le linking interne (parentHref des fiches, grilles)
    // pointent directement sur ces URLs (fidélité SEO, pas de saut HTTP).
    // Showroom PLV supprimé (diluait le PageRank) → on récupère le visiteur sur la home
    '/showroom-plv': '/',
    // Doublon nettoyé
    '/demande-de-devis': '/devis',

    // ── Redirections 301 des anciennes URLs supprimées/doublons vers la fiche
    //    existante la plus proche (sémantiquement). Forme chaîne = 301 via
    //    l'adaptateur Vercel. Sources sans slash final (cf. trailingSlash:'never').
    //    Table validée : toutes les destinations existent, aucune source vivante,
    //    aucune chaîne. ⚠️ Quelques cibles sont des « plus proches » par défaut
    //    (ex. /impression/carte-cadeau-personnalisee → cartonnette) : à affiner si besoin.

    // ── Pages d'origine à fort trafic GSC, 404 après la refonte → récupération
    //    d'équité (cf. seo/check-gsc-coverage.py, décision Alex 2026-06-10) :
    '/display-plv/presentoir-pharmacie':                         '/plv-pharmacie',
    '/plv-librairie':                                            '/solutions-metiers/edition-culture-loisirs',
    '/plv-en-kit':                                               '/plv',
    '/design-plv':                                               '/plv',

    '/plv/cube-carton-renforce':                                 '/plv/cube-carton',
    '/stand-expo/stand-parapluie-droit-en-textile':              '/stand-expo/stand-parapluie-textile',
    '/stand-expo/comptoir-parapluie-en-textile':                 '/stand-expo/stand-parapluie-textile',
    '/mobilier-commercial/arche-evenementielle-metallique':      '/realisations-plv/arche-evenementielle-sur-mesure-pour-une-operation-de-noel',
    '/impression/wobbler-rond':                                  '/plv/wobbler',
    '/plv/stop-pile-personnalise':                               '/plv/stop-pile',
    '/plv/stop-pile-carton-sur-mesure':                          '/plv/stop-pile',
    '/display-plv/stop-pile-librairie':                          '/plv/stop-pile',
    '/impression/trousse-en-bache-recyclee':                     '/plv/sac-de-tri-recycle',
    '/impression/pochette-en-bache-recyclee':                    '/plv/pochette-publicitaire-recyclee',
    '/impression/nez-de-tablette-magasin':                       '/plv/plv-nez-de-tablette',
    '/plv/habillage-tablette-de-lineaire-personnalise':          '/plv/nez-de-tablette-personnalise',
    '/plv/ilv-suspendue-de-lineaire':                            '/plv/joue-lineaire',
    '/plv/ilv-de-lineaire-personnalise':                         '/plv/joue-de-lineaire-pvc',
    '/plv/fronton-sur-mat-sur-mesure':                           '/plv/fronton-sur-mat-avec-decoupe',
    '/plv/factice-carton':                                       '/plv/factice-produit-en-carton',
    '/stand-expo/stand-de-demonstration':                        '/plv/comptoir-stand-de-demonstration',
    '/display-plv/plv-display-carton':                           '/plv-carton',
    '/mobilier-commercial/presentoir-plexiglas-personnalise':    '/mobilier-commercial/presentoir-plexi',
    '/plv/fronton-tg':                                           '/mobilier-commercial/fronton-haut-tete-de-gondole',
    '/impression/wobbler-personnalise':                          '/impression/wobbler-papier-decoupe-sur-mesure',
    '/plv/packaging-factice':                                    '/impression/plv-factice',
    '/impression/jupe-de-palettepersonnalisee':                  '/impression/jupe-de-palette',
    '/plv/coin-de-palette':                                      '/impression/coin-de-palette-personnalise',
    '/display-plv/presentoir-socle-carton':                      '/display-plv/presentoir-sur-socle',
    '/display-plv/presentoir-merchandising-carton':              '/display-plv/pret-a-vendre',
    '/display-plv/plv-escalier-de-comptoir':                     '/display-plv/presentoir-escalier',
    '/display-plv/escalier-publicitaire-de-presentation':        '/display-plv/presentoir-escalier',
    '/plv/plv-edition-personnalisee':                            '/display-plv/presentoir-edition',
    '/display-plv/presentoir-a-empreintes-produits':             '/display-plv/presentoir-de-comptoir-avec-empreintes',
    '/display-plv/presentoir-empreintes-carton':                 '/display-plv/presentoir-de-comptoir-avec-empreintes',
    '/display-plv/presentoir-en-carton-a-empreintes-sur-mesure': '/display-plv/presentoir-de-comptoir-avec-empreintes',
    '/display-plv/presentoir-cosmetologie':                      '/display-plv/presentoir-cosmetique',
    '/plv/comptoir-magasin-en-carton':                           '/display-plv/presentoir-comptoir',
    '/plv/porte-catalogues-en-carton':                           '/plv/porte-leaflets',
    '/display-plv/plv-stockeur-hygiene':                         '/display-plv/box-palette',
    '/plv/box-presentoir-bouteilles':                            '/display-plv/box-bouteilles',
    '/display-plv/presentoir-bouteilles-en-carton':              '/display-plv/box-bouteilles',
    '/display-plv/box-de-sol-pour-produits-veterinaires':        '/display-plv/box-barquettes',
    '/plv/comptoir-danimation-personnalise-en-carton':           '/stand-expo/comptoir-danimation-carton',
    '/impression/tour-de-prix-electronique':                     '/plv/tour-de-prix',
    '/display-plv/caisse-carton-empilable':                      '/display-plv/presentoir-caisse-carton',
    '/plv/cube-personnalise-en-carton':                          '/plv/cube-carton',
    '/plv/panneau-carton-personnalise':                          '/plv/pancarte-en-carton-personnalisee',
    '/display-plv/plv-carton-maquillage':                        '/display-plv/presentoir-cosmetique',
    '/plv/plv-panneau-grand-format-en-carton':                   '/plv/plv-panneau-remborde',
    '/display-plv/corbeille-de-tri-papier':                      '/plv/corbeille-de-tri',
    '/display-plv/poubelle-papier-de-bureau':                    '/plv/poubelle-personnalisable',
    '/plv/silhouette-de-table':                                  '/plv/silhouette-carton-de-comtpoir',
    '/plv/totem-carton-grand-format':                            '/plv/totem-carton',
    '/plv/totem-carton-triangulaire-personnalise':               '/plv/totem-triangulaire-en-carton',
    '/plv/totem-publicitaire-elliptique':                        '/plv/totem-elliptique-en-carton',
    '/display-plv/box-palette-europe':                           '/display-plv/box-palette-80-x-120-cm',
    '/display-plv/box-palette-charges-lourdes':                  '/display-plv/box-palette',
    '/display-plv/quart-de-palette':                             '/display-plv/display-14-de-palette-en-carton',
    '/display-plv/pav-carton':                                   '/display-plv/pret-a-vendre-en-carton',
    '/display-plv/carton-pret-a-vendre':                         '/display-plv/pret-a-vendre-en-carton',
    '/display-plv/box-comptoir-avec-compartiments':              '/display-plv/box-comptoir-en-carton',
    '/display-plv/chevalet-de-comptoir-a4':                      '/plv/panneau-chevalet-de-comptoir',
    '/plv/plv-chevalet-de-comptoir':                             '/plv/panneau-chevalet-de-comptoir',
    '/plv/panneau-chevalet-de-sol':                              '/plv/panneau-chevalet',
    '/display-plv/porte-leaflet-en-carton-personnalise':         '/plv/porte-leaflets',
    '/plv/porte-brochures-de-comptoir':                          '/plv/porte-leaflets',
    '/display-plv/presentoir-librairie':                         '/display-plv/presentoir-livre-carton',
    '/plv/plv-de-table-personnalisee':                           '/display-plv/presentoir-de-table-en-carton',
    '/display-plv/presentoir-a-cases':                           '/display-plv/presentoir-comptoir-carton-a-cases',
    '/display-plv/presentoir-demo':                              '/display-plv/presentoir-testeur-en-carton',
    '/display-plv/presentoir-promotionnel-de-comptoir':          '/display-plv/presentoir-de-comptoir-carton',
    '/display-plv/display-pharmacie-en-carton':                  '/display-plv/presentoir-carton-pharmacie',
    '/display-plv/plv-de-comptoir-personnalisee':                '/display-plv/plv-de-comptoir-sur-mesure',
    '/mobilier-commercial/presentoir-de-comptoir-metallique':    '/mobilier-commercial/presentoir-metal',
    '/display-plv/presentoir-flyers-en-carton':                  '/plv/presentoir-flyers-a5-en-carton',
    '/display-plv/presentoir-publicitaire-en-carton':            '/display-plv/presentoir-carton-sur-mesure',
    '/plv/totem-de-comptoir-carton':                             '/plv/totem-de-comptoir-personnalise',
    '/display-plv/presentoir-carton-4-etageres-400x300-mm':      '/display-plv/presentoir-etagere-en-carton',
    '/impression/adhesif-de-sol-personnalise':                   '/impression/sticker-de-sol',
    '/impression/stickers-en-rouleau-personnalises':             '/impression/etiquette-en-rouleau',
    '/impression/vitrophanie-de-magasin':                        '/impression/vitrophanie-personnalisee',
    '/impression/vitrophanie-sur-mesure':                        '/impression/vitrophanie-personnalisee',
    '/impression/sticker-de-sol-magasin':                        '/impression/sticker-de-sol',
    '/mobilier-commercial/broche-blister-rayon':                 '/display-plv/box-distributeur-a-broches',
    '/plv/panneau-sur-mat':                                      '/plv/plv-sur-mat',
    '/impression/etiquettes-autocollantes-en-rouleau':           '/impression/etiquette-en-rouleau',
    '/stand-expo/bache-pvc-personnalisee':                       '/stand-expo/bache-publicitaire',
    '/stand-expo/comptoir-daccueil-en-carton':                   '/stand-expo/comptoir-carton-personnalise',
    '/impression/affiche-a3':                                    '/impression/affiche-a1',
    '/impression/flyer-a6':                                      '/impression/flyer-promotionnel-a5',
    '/impression/affiche-a2':                                    '/impression/affiche-a1',
    '/impression/brochure-a5':                                   '/impression/brochure-4-pages',
    '/impression/carte-cadeau-personnalisee':                    '/impression/cartonnette-personnalisee',
    '/impression/poster-70-x-100':                               '/impression/affiche-a1',
    '/impression/rouleaux-detiquettes-personnalises':            '/impression/etiquette-en-rouleau',
    '/stand-expo/roll-up-personnalisable':                       '/stand-expo/roll-up',
    '/stand-expo/rollup-kakemono':                               '/stand-expo/roll-up',
    '/impression/boite-packaging-produit':                       '/impression/etui-carton-packaging',
    '/impression/coffret-carton-personnalise':                   '/impression/coffret-carton',
    '/impression/coffret-e-commerce-cosmetiques':                '/impression/fourreau-packaging-produits-cosmetiques',
    '/impression/nappe-publicitaire-sur-mesure':                 '/impression/nappe-personnalisee',
    '/impression/sac-cabas-recycle':                             '/stand-expo/sac-de-course-recycle',
    '/impression/totebag-en-bache-recycle':                      '/stand-expo/sac-de-course-recycle',

    // Page « Pharmacie, Santé & Bien-être » servie à l'URL d'origine
    // /plv-pharmacie (champ `url:` custom du nœud dans gen-arbo-2026.mjs).
    // L'ancien slug cocon /solutions-metiers/pharmacie-sante-bien-etre n'existe
    // plus → 301 vers la nouvelle URL (filet si jamais crawlé en refonte).
    '/solutions-metiers/pharmacie-sante-bien-etre':              '/plv-pharmacie',

    // ── Slugs historiques d'origine restaurés (préservation SEO). La page est
    //    servie à son URL historique via le champ `url:` custom du nœud
    //    (gen-arbo-2026.mjs) ; l'ancienne URL refonte 301 vers elle. Les liens
    //    internes ont déjà été rebranchés directement (pas de saut interne).
    //    Sources exactes (^…$) → ne capturent pas les pages enfantes.
    '/signaletique-et-lineaire':                                 '/plv-lineaire',
    '/packaging-et-coffrets':                                    '/plv-packaging',
    '/solutions-metiers/agroalimentaire-epicerie-terroir':       '/plv-magasin',
    '/stand-evenementiel/plv-digitale':                          '/plv-digitale',
    // Habillage tête de gondole déplacé vers son URL d'origine (casse exacte
    // « TG »). L'ancien stub products-quote (servait /…/habillage-tg minuscule) a
    // été supprimé → on capte aussi cette variante minuscule.
    '/plv/habillage-tete-de-gondole':                            '/mobilier-commercial/habillage-TG',
    '/mobilier-commercial/habillage-tg':                         '/mobilier-commercial/habillage-TG',
    // Ancien silo /plv-responsable (sans page sur la refonte) → article recyclage.
    '/plv-responsable':                                          '/blog-plv/comment-gerer-le-recyclage-de-vos-plv',

    // ── Reliquat GSC du 2026-06-12 : URLs d'origine à clics encore en 404 après
    //    la 1ʳᵉ passe de 301 (croisement site-origine-conclusions.xlsx ×
    //    rapport-mrm-maillage-interne-4.xlsx). 22 sources, ~279 clics récupérés.
    //    Toutes les cibles vérifiées présentes ; aucune chaîne, aucune collision.
    //    Détail + scores : seo/mrm/reliquat-redirects-a-poser.csv.
    //    Équivalences quasi-exactes (slug recréé / page sœur) :
    '/plv-metal':                                                '/realisations-plv/plv-en-metal',
    '/plv-vitrine':                                              '/realisations-plv/plv-en-vitrine',
    '/display-plv/presentoir-livres':                            '/realisations-plv/presentoir-livres',
    '/plv-salon-professionnel':                                  '/plv/totem-pour-salon-professionnel',
    '/plv/totem-carton-personnalise':                            '/plv/totem-carton',
    '/plv/totem-publicitaire-3-faces':                           '/plv/totem-3-faces-en-carton',
    '/impression/flyer-publicitaire-a5':                         '/impression/flyer-promotionnel-a5',
    '/plv/chevalet-de-vitrine-en-carton':                        '/plv/plv-chevalet-carton',
    //    Anciens silos d'origine sans page 1:1 → rubrique la plus proche :
    '/plv-ecologique':                                           '/plv-carton',
    '/plv-plastique':                                            '/plv',
    '/plv-automatique':                                          '/plv',
    '/stand-expo':                                               '/stand-evenementiel',
    '/mobilier-commercial':                                      '/presentoir-sol',
    //    Cible topique la plus proche (les 4 « glorifier » consolidés) :
    '/plv/glorifier-de-comptoir':                                '/signaletique-et-lineaire/glorifier',
    '/display-plv/glorifier-carton-gsb':                         '/signaletique-et-lineaire/glorifier',
    '/display-plv/presentoir-glorifyer-en-carton':               '/signaletique-et-lineaire/glorifier',
    '/mobilier-commercial/presentoir-glorifieur':                '/signaletique-et-lineaire/glorifier',
    '/plv/arret-de-pile-en-carton':                              '/plv/stop-pile',
    '/plv/presentoir-flyer-carton-personnalise':                 '/plv/porte-leaflets',
    '/impression/porte-documents':                               '/plv/porte-leaflets',
    '/plv/ilv-de-comptoir-carton':                               '/display-plv/display-de-comptoir-carton',
    '/display-plv/presentoir-rempli':                            '/display-plv',

    // ── Passe 301 du 2026-07-06 (liste Alex, 275 URLs uniques apres normalisation
    //    du trailing slash) : 145 sources encore vivantes (rien a poser, le 308
    //    trailing-slash Vercel suffit), 16 deja couvertes ci-dessus, 114 posees
    //    ici. Chaque cible verifiee vivante (inventaire silos.ts + products-quote
    //    + posts + realisations), zero chaine, zero collision, zero boucle.
    //    Casse : le matching Vercel est sensible a la casse, d'ou les entrees
    //    dediees /PLV-ECOLOGIQUE et /mobilier-commercial/PLV-modulable.
    //    Ancien silo /plv/ (39 URLs) :
    '/plv/bache-publicitaire':                       '/stand-expo/bache-publicitaire',
    '/plv/bande-de-rive':                            '/impression/bande-de-rive',
    '/plv/borne-tactile':                            '/plv-digitale/borne-tactile',
    '/plv/box-automatique':                          '/display-plv/box-automatique',
    '/plv/box-barquettes':                           '/display-plv/box-barquettes',
    '/plv/box-bouteilles':                           '/display-plv/box-bouteilles',
    '/plv/box-palette':                              '/display-plv/box-palette',
    '/plv/cartonnette':                              '/impression/cartonnette',
    '/plv/cavalier-de-comptoir':                     '/impression/cavalier-de-comptoir',
    '/plv/coffret-presentation':                     '/impression/coffret-presentation',
    '/plv/comptoir-publicitaire-pvc':                '/stand-expo/comptoir-publicitaire-pvc',
    '/plv/comptoir-textile':                         '/stand-expo/comptoir-textile',
    '/plv/cross-merchandising':                      '/mobilier-commercial/cross-merchandising',
    '/plv/drapeau':                                  '/stand-expo/drapeau',
    '/plv/habillage-TG':                             '/mobilier-commercial/habillage-TG',
    '/plv/jupe-de-palette':                          '/impression/jupe-de-palette',
    '/plv/plv-factice':                              '/impression/plv-factice',
    '/plv/plv-vitrine':                              '/mobilier-commercial/plv-vitrine',
    '/plv/porte-documents':                          '/plv/porte-leaflets',
    '/plv/poster-suspendu':                          '/stand-expo/poster-suspendu',
    '/plv/presentoir-colonne':                       '/display-plv/presentoir-colonne',
    '/plv/presentoir-comptoir':                      '/display-plv/presentoir-comptoir',
    '/plv/presentoir-cosmetique':                    '/display-plv/presentoir-cosmetique',
    '/plv/presentoir-distributeur':                  '/display-plv/presentoir-distributeur',
    '/plv/presentoir-edition':                       '/display-plv/presentoir-edition',
    '/plv/presentoir-escalier':                      '/display-plv/presentoir-escalier',
    '/plv/presentoir-pharmacie':                     '/plv-pharmacie',
    '/plv/presentoir-plastique':                     '/mobilier-commercial/presentoir-plastique',
    '/plv/rappel-de-marque-plexi':                   '/mobilier-commercial/rappel-de-marque-plexi',
    '/plv/reglette-de-lineaire':                     '/impression/reglette-de-lineaire',
    '/plv/roll-up':                                  '/stand-expo/roll-up',
    '/plv/sabot-de-comptoir':                        '/display-plv/sabot-de-comptoir',
    '/plv/sac-personnalise':                         '/impression/sac-personnalise',
    '/plv/stand-de-degustation':                     '/stand-expo/stand-de-degustation',
    '/plv/stand-parapluie-pvc':                      '/stand-expo/stand-parapluie-pvc',
    '/plv/stand-parapluie-textile':                  '/stand-expo/stand-parapluie-textile',
    '/plv/stop-trottoir':                            '/signaletique-et-lineaire/stop-trottoir',
    '/plv/totem-ecran':                              '/plv-digitale/totem-ecran',
    '/plv/valise-commerciale':                       '/impression/valise-commerciale',
    //    Ancien silo /display-plv/ (18 URLs) :
    '/display-plv/box-canadien/box-automatique':     '/display-plv/box-automatique',
    '/display-plv/coffret-bouteille-personnalise':   '/impression/coffret-bouteille-personnalise',
    '/display-plv/coffret-carton':                   '/impression/coffret-carton',
    '/display-plv/coffret-ecrin':                    '/impression/coffret-ecrin',
    '/display-plv/coffret-presentation':             '/impression/coffret-presentation',
    '/display-plv/comptoir-publicitaire-pvc':        '/stand-expo/comptoir-publicitaire-pvc',
    '/display-plv/joue-lineaire':                    '/plv/joue-lineaire',
    '/display-plv/jupe-de-palette':                  '/impression/jupe-de-palette',
    '/display-plv/panneau-de-comptoir':              '/plv/panneau-de-comptoir',
    '/display-plv/podium-carton':                    '/plv/podium-carton',
    '/display-plv/porte-leaflets':                   '/plv/porte-leaflets',
    '/display-plv/presentoir-comptoir-personnalise': '/display-plv/presentoir-comptoir-sur-mesure',
    '/display-plv/presentoir-metal':                 '/mobilier-commercial/presentoir-metal',
    '/display-plv/presentoir-plastique':             '/mobilier-commercial/presentoir-plastique',
    '/display-plv/presentoir-roulettes':             '/mobilier-commercial/presentoir-roulettes',
    '/display-plv/stand-de-degustation':             '/stand-expo/stand-de-degustation',
    '/display-plv/stele':                            '/mobilier-commercial/stele',
    '/display-plv/stop-pile':                        '/plv/stop-pile',
    //    Ancien silo /mobilier-commercial/ (24 URLs) :
    '/mobilier-commercial/bache-publicitaire':       '/stand-expo/bache-publicitaire',
    '/mobilier-commercial/cartonnette':              '/impression/cartonnette',
    '/mobilier-commercial/comptoir-textile':         '/stand-expo/comptoir-textile',
    '/mobilier-commercial/cube-carton':              '/plv/cube-carton',
    '/mobilier-commercial/drapeau':                  '/stand-expo/drapeau',
    '/mobilier-commercial/habillage-de-tablette':    '/plv/habillage-de-tablette',
    '/mobilier-commercial/joue-lineaire':            '/plv/joue-lineaire',
    '/mobilier-commercial/kakemono-sur-pied':        '/stand-expo/kakemono-sur-pied',
    '/mobilier-commercial/panneau-chevalet':         '/plv/panneau-chevalet',
    '/mobilier-commercial/panneau-de-comptoir':      '/plv/panneau-de-comptoir',
    '/mobilier-commercial/parasol-publicitaire':     '/mobilier-commercial/parasol-publicitaire-personnalise',
    '/mobilier-commercial/PLV-modulable':            '/mobilier-commercial/plv-modulable',
    '/mobilier-commercial/podium-carton':            '/plv/podium-carton',
    '/mobilier-commercial/porte-affiche':            '/plv/porte-affiche',
    '/mobilier-commercial/porte-doc-plexi':          '/plv/porte-doc-plexi',
    '/mobilier-commercial/presentoir-bois':          '/display-plv/presentoir-bois',
    '/mobilier-commercial/presentoir-comptoir':      '/display-plv/presentoir-comptoir',
    '/mobilier-commercial/presentoir-distributeur':  '/display-plv/presentoir-distributeur',
    '/mobilier-commercial/print-management':         '/impression/print-management',
    '/mobilier-commercial/rappel-de-marque':         '/plv/rappel-de-marque',
    '/mobilier-commercial/roll-up-ecran':            '/plv-digitale/roll-up-ecran',
    '/mobilier-commercial/stop-rayon':               '/plv/stop-rayon',
    '/mobilier-commercial/totem-arche':              '/plv/totem-arche',
    '/mobilier-commercial/totem-ecran':              '/plv-digitale/totem-ecran',
    //    Ancien silo /impression/ (21 URLs) :
    '/impression/bache-publicitaire':                '/stand-expo/bache-publicitaire',
    '/impression/box-bouteilles':                    '/display-plv/box-bouteilles',
    '/impression/cross-merchandising':               '/mobilier-commercial/cross-merchandising',
    '/impression/cube-carton':                       '/plv/cube-carton',
    '/impression/drapeau':                           '/stand-expo/drapeau',
    '/impression/habillage-de-tablette':             '/plv/habillage-de-tablette',
    '/impression/habillage-TG':                      '/mobilier-commercial/habillage-TG',
    '/impression/joue-lineaire':                     '/plv/joue-lineaire',
    '/impression/panneau-de-comptoir':               '/plv/panneau-de-comptoir',
    '/impression/porte-leaflets':                    '/plv/porte-leaflets',
    '/impression/poster-suspendu':                   '/stand-expo/poster-suspendu',
    '/impression/presentoir-cosmetique':             '/display-plv/presentoir-cosmetique',
    '/impression/presentoir-plastique':              '/mobilier-commercial/presentoir-plastique',
    '/impression/roll-up-ecran':                     '/plv-digitale/roll-up-ecran',
    '/impression/stand-parapluie-pvc':               '/stand-expo/stand-parapluie-pvc',
    '/impression/stop-rayon':                        '/plv/stop-rayon',
    '/impression/structure-en-x':                    '/stand-expo/structure-en-x',
    '/impression/totem-arche':                       '/plv/totem-arche',
    '/impression/totem-carton':                      '/plv/totem-carton',
    '/impression/tour-de-prix':                      '/plv/tour-de-prix',
    '/impression/wobbler':                           '/plv/wobbler',
    //    Ancien silo /stand-expo/ (6 URLs) :
    '/stand-expo/fronton':                           '/plv/fronton',
    '/stand-expo/habillage-TG':                      '/mobilier-commercial/habillage-TG',
    '/stand-expo/nappe-personnalisee':               '/impression/nappe-personnalisee',
    '/stand-expo/podium-carton':                     '/plv/podium-carton',
    '/stand-expo/roll-up-ecran':                     '/plv-digitale/roll-up-ecran',
    '/stand-expo/sac-personnalise':                  '/impression/sac-personnalise',
    //    Anciennes categories racine (6 URLs) :
    '/ilv-plv-lineaire':                             '/plv-lineaire',
    '/packaging-carton':                             '/plv-packaging',
    '/plv-comptoir':                                 '/display-plv/presentoir-comptoir',
    '/plv-eco-responsable':                          '/plv-carton',
    '/PLV-ECOLOGIQUE':                               '/plv-carton',
    '/plv-evenementielle':                           '/realisations/plv-evenementielle',
  },
  vite: {
    plugins: [tailwindcss()]
  }
});
