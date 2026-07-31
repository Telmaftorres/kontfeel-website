/**
 * features.ts — Feature flags du site.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ECOMMERCE_ENABLED — Vente en ligne (panier + Stripe Checkout).
 *
 * Désactivé pour le moment : le site fonctionne en mode « devis » uniquement.
 * Rien n'est supprimé — tout le code e-commerce (panier, ProductBuyBlock,
 * /api/checkout, fiches products-checkout…) reste en place, simplement inerte.
 *
 * Quand le flag est à `false` :
 *   - le panier (bouton desktop + mobile + drawer) est masqué dans la Navbar ;
 *   - les fiches produits avec `stripeProductSlug` retombent sur le formulaire
 *     de devis (le ProductBuyBlock n'est pas rendu) ;
 *   - le bloc `product_buy` (BlockRenderer) et son ancre de sous-nav sont ignorés ;
 *   - l'API POST /api/checkout répond 404.
 *
 * Pour réactiver (progressivement, quand les fiches Stripe seront prêtes) :
 * définir `PUBLIC_ECOMMERCE_ENABLED=true` dans l'environnement. Préfixe PUBLIC_
 * obligatoire car le flag est lu aussi bien côté serveur (API, .astro) que côté
 * client (script panier de la Navbar).
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const ECOMMERCE_ENABLED =
  import.meta.env.PUBLIC_ECOMMERCE_ENABLED === 'true'

/**
 * ─────────────────────────────────────────────────────────────────────────────
 * MEGA_MENU_PROMOS_ENABLED — Colonnes « mise en avant » (promo) des mega-menus.
 *
 * Désactivées pour le moment : les mega-menus n'affichent que leurs colonnes de
 * navigation, sans l'encart promo de droite. Rien n'est supprimé — les objets
 * `promo` restent définis dans src/data/mega-menus.ts et le rendu reste en place
 * dans la Navbar ; ils seront réutilisés plus tard pour pousser des liens vers des
 * fiches produits ou des offres.
 *
 * Quand le flag est à `false`, la grille du mega-menu s'ajuste automatiquement au
 * nombre de colonnes réellement affichées (pas de cellule vide à droite).
 *
 * Pour réactiver : définir `PUBLIC_MEGA_MENU_PROMOS_ENABLED=true`.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const MEGA_MENU_PROMOS_ENABLED =
  import.meta.env.PUBLIC_MEGA_MENU_PROMOS_ENABLED === 'true'
