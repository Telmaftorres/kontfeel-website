/**
 * google-reviews.ts — Données « avis Google » manuelles, partagées côté code
 * (utilisées par l'encart du Footer).
 *
 * ⚠️ À tenir à jour à la main, et à garder cohérent avec le bloc `google_reviews`
 * de la home (celui-ci est éditable via le CMS, dans src/content/home/index.json).
 *
 * profileUrl : lien « Partager » de la fiche Google Business (à remplacer par le vrai).
 */
export const GOOGLE_REVIEWS = {
  profileUrl: 'https://www.google.com/maps/search/?api=1&query=Kontfeel',
  rating: 4.9,
  reviewCount: '180+',
}
