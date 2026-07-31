/**
 * llms.txt — Index du site au format llms.txt (https://llmstxt.org) pour les
 * crawlers d'IA (ChatGPT, Claude, Perplexity…). Markdown généré AU BUILD à
 * partir des mêmes sources de vérité que le plan du site :
 *   - `silos` (src/data/silos.ts)         → arborescence univers/catégories
 *   - collection `products-quote`          → fiches produits, groupées par univers
 *   - collections `posts` / `realisations` → blog & études de cas
 * Toujours synchro avec le catalogue : aucune maintenance manuelle.
 *
 * Convention llms.txt : H1 + résumé en blockquote, sections H2 de listes de
 * liens `- [nom](url): description`, section finale `## Optional` pour le
 * contenu secondaire (que les IA peuvent ignorer si le contexte est compté).
 * ⚠️ Grammaire stricte (parseur de référence llms_txt2ctx) : une section H2 ne
 * contient QUE des lignes de liens — jamais de H3 ni de texte libre (une seule
 * zone libre est permise, entre le blockquote et la première H2).
 */
import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { silos, type SiloNode } from '../data/silos'
import {
  abs, SITE_NAME, ORG_DESCRIPTION, ORG_PHONE, ORG_EMAIL, ORG_ADDRESS, ORG_SIRET,
} from '../lib/seo'

export const prerender = true

/** Neutralise les crochets dans un libellé (casseraient le lien markdown). */
const mdLabel = (s: string) => s.replace(/\[/g, '(').replace(/\]/g, ')')

/** Description sur une seule ligne, bornée (llms.txt = index concis).
 *  Tirets cadratins normalisés (convention projet : tirets simples) ;
 *  troncature par points de code (pas d'unité UTF-16 scindée sur un émoji). */
const oneLine = (s: string | undefined, max = 160): string => {
  const t = (s ?? '').replace(/\s+/g, ' ').replace(/\s*—\s*/g, ' - ').trim()
  if (t.length <= max) return t
  return [...t].slice(0, max - 3).join('').trimEnd() + '...'
}

/** Ligne de lien llms.txt : `- [label](url absolue): description`. */
const line = (site: URL | undefined, label: string, href: string, desc = '', indent = 0) =>
  `${'  '.repeat(indent)}- [${mdLabel(label)}](${abs(site, href)})${desc ? `: ${desc}` : ''}`

/** Arbre silos → liste markdown imbriquée (rubrique › catégorie › sous-catégorie). */
function siloTree(site: URL | undefined, nodes: SiloNode[], depth = 0): string[] {
  return nodes.flatMap((n) => [
    line(site, n.label, n.href, '', depth),
    ...(n.children ? siloTree(site, n.children, depth + 1) : []),
  ])
}

export const GET: APIRoute = async ({ site }) => {
  const products = await getCollection('products-quote')
  const posts = (await getCollection('posts')).filter((p) => !!p.data.date)
  const realisations = (await getCollection('realisations')).filter((r) => r.data.active !== false)

  // Fiches produits groupées par univers (ordre de l'arbre silos, puis alpha).
  const siloLabel = new Map(silos.map((s) => [s.slug, s.label]))
  const bySilo = new Map<string, typeof products>()
  for (const p of products) {
    const key = p.data.siloSlug
    if (!bySilo.has(key)) bySilo.set(key, [])
    bySilo.get(key)!.push(p)
  }
  const siloOrder = [...silos.map((s) => s.slug), ...[...bySilo.keys()].filter((k) => !siloLabel.has(k))]

  const out: string[] = []
  out.push(`# ${SITE_NAME}`)
  out.push('')
  out.push(`> ${ORG_DESCRIPTION}`)
  out.push('')
  out.push('Points clés :')
  out.push(`- Fabrication française sur mesure (bureau d'études intégré, production en Normandie).`)
  out.push(`- Produits vendus sur devis : pas de prix publics, réponse sous 48h ouvrées via [le formulaire de devis](${abs(site, '/devis')}).`)
  out.push(`- Contact : ${ORG_EMAIL} - ${ORG_PHONE} - ${ORG_ADDRESS.streetAddress}, ${ORG_ADDRESS.postalCode} ${ORG_ADDRESS.addressLocality} (${ORG_ADDRESS.addressRegion}, France) - SIRET ${ORG_SIRET}.`)
  out.push('')

  out.push('## Univers produits (catégories)')
  out.push('')
  out.push(...siloTree(site, silos))
  out.push('')

  // Une section H2 PAR univers (grammaire stricte : pas de H3 dans une section,
  // le parseur de référence échoue sur toute ligne non-lien).
  for (const slug of siloOrder) {
    const group = bySilo.get(slug)
    if (!group?.length) continue
    out.push(`## Fiches produits : ${siloLabel.get(slug) ?? slug}`)
    out.push('')
    for (const p of [...group].sort((a, b) => a.data.title.localeCompare(b.data.title, 'fr'))) {
      out.push(line(site, p.data.title, `/${p.id}`, oneLine(p.data.seoDescription)))
    }
    out.push('')
  }

  out.push('## Réalisations (études de cas)')
  out.push('')
  out.push(line(site, 'Toutes les réalisations', '/realisations'))
  for (const r of realisations) {
    out.push(line(site, r.data.title, `/realisations-plv/${r.id}`, oneLine(r.data.description)))
  }
  out.push('')

  // Contenu secondaire pour un index produits (blog inclus) : section `Optional`
  // que les consommateurs à contexte limité peuvent ignorer d'un bloc.
  out.push('## Optional')
  out.push('')
  out.push(line(site, 'Contact', '/contact'))
  out.push(line(site, 'Demande de devis', '/devis'))
  out.push(line(site, 'Baptiste Grente - auteur des articles', '/auteur/baptiste-grente'))
  out.push(line(site, 'Plan du site', '/plan-du-site'))
  out.push(line(site, 'CGV', '/cgv'))
  out.push(line(site, 'Mentions légales', '/mentions-legales'))
  out.push(line(site, 'Politique de confidentialité', '/politique-de-confidentialite'))
  for (const p of posts) {
    out.push(line(site, p.data.title, `/blog-plv/${p.id}`, oneLine(p.data.description)))
  }
  out.push('')

  return new Response(out.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
