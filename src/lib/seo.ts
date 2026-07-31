/**
 * seo.ts — constantes et helpers pour les données structurées (schema.org).
 *
 * `abs()` transforme un chemin relatif en URL absolue à partir de `Astro.site`
 * (https://www.kontfeel.fr). Les schémas réutilisent l'`@id` de l'Organisation
 * pour permettre aux moteurs de relier publisher/brand à l'entité du site.
 */

export const SITE_NAME = 'KONTFEEL';
export const ORG_LOGO = '/assets/images/logo.svg';
export const ORG_PHONE = '+33 2 78 77 53 93';
export const ORG_EMAIL = 'contact@kontfeel.fr';

// Entité légale + réseaux (mentions légales / footer / page contact) pour enrichir
// le schéma Organisation. ⚠️ PAS d'AggregateRating : les avis auto-servis sur
// Organization/LocalBusiness sont interdits par Google (cf. GoogleReviewsBlock.astro).
export const ORG_DESCRIPTION =
  "Fabricant français de PLV sur mesure, mobilier commercial et signalétique. Bureau d'études et production locale en Normandie.";
export const ORG_SIRET = '83836190500014';
export const ORG_ADDRESS = {
  streetAddress: '72 Rue de la République',
  postalCode: '76140',
  addressLocality: 'Le Petit-Quevilly',
  addressRegion: 'Normandie',
  addressCountry: 'FR',
};
export const ORG_SAMEAS = [
  'https://www.facebook.com/kontfeel/',
  'https://www.instagram.com/kontfeel',
  'https://www.linkedin.com/showcase/kontfeel/about/',
];

/** Chemin relatif → URL absolue. Laisse les URLs déjà absolues intactes. */
export function abs(site: URL | undefined, p?: string): string {
  if (!p) return '';
  if (/^https?:\/\//.test(p)) return p;
  try {
    return new URL(p, site ?? 'https://www.kontfeel.fr').href;
  } catch {
    return p;
  }
}

/** `@id` stable de l'Organisation (ancre sur la home). */
export function orgId(site: URL | undefined): string {
  return abs(site, '/') + '#organization';
}

/** Schéma Organisation complet (émis une fois, sur l'accueil). */
export function organizationSchema(site: URL | undefined) {
  return {
    '@type': 'Organization',
    '@id': orgId(site),
    name: SITE_NAME,
    url: abs(site, '/'),
    logo: abs(site, ORG_LOGO),
    description: ORG_DESCRIPTION,
    email: ORG_EMAIL,
    telephone: ORG_PHONE,
    address: {
      '@type': 'PostalAddress',
      streetAddress: ORG_ADDRESS.streetAddress,
      postalCode: ORG_ADDRESS.postalCode,
      addressLocality: ORG_ADDRESS.addressLocality,
      addressRegion: ORG_ADDRESS.addressRegion,
      addressCountry: ORG_ADDRESS.addressCountry,
    },
    areaServed: 'FR',
    sameAs: ORG_SAMEAS,
    identifier: {
      '@type': 'PropertyValue',
      propertyID: 'SIRET',
      value: ORG_SIRET,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: ORG_PHONE,
      email: ORG_EMAIL,
      contactType: 'customer service',
      areaServed: 'FR',
      availableLanguage: 'French',
    },
  };
}

/** Référence légère vers l'Organisation (publisher / brand). */
export function orgRef(site: URL | undefined) {
  return { '@type': 'Organization', '@id': orgId(site), name: SITE_NAME };
}

/** Publisher avec logo (requis par Google pour les Article). */
export function publisher(site: URL | undefined) {
  return {
    '@type': 'Organization',
    '@id': orgId(site),
    name: SITE_NAME,
    logo: { '@type': 'ImageObject', url: abs(site, ORG_LOGO) },
  };
}

interface Crumb {
  name: string;
  item: string;
}

/**
 * Schéma `Service` — prestation générique des pages hub (piliers / catégories).
 *
 * B2B sur devis : pas de prix public. `Service` n'est PAS un type « rich result »
 * soumis à l'exigence de prix de Google (contrairement à `Product`), donc une
 * offre sans `price` ne déclenche aucune erreur Search Console. Le « sur devis »
 * est signifié par une `Offer` avec devise mais sans montant. `provider` référence
 * l'entité Organisation par `@id` (le nœud complet est émis sur l'accueil).
 */
export function serviceSchema(
  site: URL | undefined,
  opts: { name: string; description?: string; url: string; image?: string },
) {
  const pageUrl = abs(site, opts.url);
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    // `@id` stable + rattachement à la page et à l'Organisation : le nœud n'est
    // pas orphelin du graphe d'entités (provider → #organization défini sur l'accueil).
    '@id': pageUrl + '#service',
    name: opts.name,
    ...(opts.description ? { description: opts.description } : {}),
    serviceType: opts.name,
    provider: orgRef(site),
    areaServed: 'FR',
    url: pageUrl,
    mainEntityOfPage: pageUrl,
    ...(opts.image ? { image: abs(site, opts.image) } : {}),
    // Prestation fabriquée sur mesure, tarif communiqué sur devis (pas de prix
    // public). `MadeToOrder` reflète le sur-mesure ; pas de `price`/`InStock`
    // trompeur (`Service` n'étant pas un rich result, aucune erreur GSC).
    offers: {
      '@type': 'Offer',
      availability: 'https://schema.org/MadeToOrder',
      description: 'Sur devis',
      url: pageUrl,
    },
  };
}

/** Schéma d'une page de liste/catégorie : CollectionPage + fil d'Ariane. */
export function collectionSchema(
  site: URL | undefined,
  opts: { name: string; url: string; description?: string; crumbs: Crumb[] },
) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: opts.name,
        url: abs(site, opts.url),
        ...(opts.description ? { description: opts.description } : {}),
        isPartOf: { '@type': 'WebSite', '@id': abs(site, '/') + '#website' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: opts.crumbs.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          item: abs(site, c.item),
        })),
      },
    ],
  };
}
