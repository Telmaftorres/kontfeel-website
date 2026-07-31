import { getCollection } from 'astro:content'

/**
 * Source unique de tri des réalisations — réutilisée par /realisations,
 * /realisations/[category] et le bloc « réalisations » de la home.
 *
 * Convention de tri : `order` ASCENDANT = priorité d'affichage, le plus PETIT
 * nombre s'affiche en PREMIER. Les contenus les plus récents reçoivent donc un
 * `order` faible (typiquement négatif) pour passer en tête ; les fiches sans
 * `order` retombent en fin de liste (défaut 9999).
 */
export async function getSortedRealisations() {
  const all = await getCollection('realisations', r => r.data.active !== false)
  return all.sort((a, b) => (a.data.order ?? 9999) - (b.data.order ?? 9999))
}

/** Les `n` réalisations les plus récentes (en tête de tri). */
export async function getLatestRealisations(n = 5) {
  return (await getSortedRealisations()).slice(0, n)
}

/**
 * Mappe une entrée de la collection `realisations` vers la forme attendue par
 * le bloc `realizations` de la home (RealizationsBlock.astro).
 * `featured`/`isNew` mis en avant sur la première carte (la plus récente).
 */
export function toRealizationItem(entry: any, index = 0) {
  const r = entry.data
  const client: string | undefined =
    r.client && !/confidentiel|anonymis/i.test(r.client) ? r.client : undefined
  const first = Array.isArray(r.results) ? r.results[0] : undefined
  return {
    image: r.image,
    imageAlt: r.imageAlt ?? r.title,
    category: r.category ?? 'Réalisation',
    heading: r.title,
    excerpt: r.description,
    client,
    stat: index === 0 && first ? `${first.value} · ${first.label}` : undefined,
    href: `/realisations-plv/${entry.id}`,
    featured: index === 0,
    isNew: index === 0,
  }
}
