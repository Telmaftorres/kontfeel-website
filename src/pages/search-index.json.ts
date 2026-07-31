/**
 * /search-index.json — Index de recherche statique (généré au build).
 *
 * Périmètre VOULU : la recherche ne porte QUE sur l'offre commerciale —
 *   - Pages : rubriques / catégories / sous-catégories (src/data/silos.ts)
 *   - Fiches produits aux URLs d'origine (collection products-quote)
 *
 * ⛔ Volontairement EXCLUS de la recherche : articles de blog, réalisations et
 *    catégories de réalisations. L'utilisateur cherche un produit / une famille
 *    de produits, pas du contenu éditorial. (Côté client, `runSearch` donne en
 *    plus la priorité aux fiches produits sur les pages catégorie à
 *    correspondance égale — cf. Navbar.astro.)
 *
 * Note : `products-checkout` (données Stripe) n'a pas de route propre et n'est
 * donc pas indexé ; la vente passe par un bloc `product_buy`/`stripeProductSlug`
 * posé sur une fiche `products-quote`, elle bien indexée ci-dessous.
 *
 * Format d'une entrée :
 *   { t: titre, u: url, k: contexte, d: description courte, s: blob normalisé }
 * `s` est pré-normalisé (minuscule, sans accents) pour un matching client trivial.
 */
import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { walkSilos } from '../data/silos'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const prerender = true

/** minuscule + suppression diacritiques + tout non-alphanumérique → espace */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const clip = (s: string, n = 140) =>
  s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s

export const GET: APIRoute = async () => {
  const entries: { t: string; u: string; k: string; d: string; s: string }[] = []

  // ── Pages : rubriques / catégories / sous-catégories ──────────────────────
  for (const { node, ancestors } of walkSilos()) {
    const segs = [...ancestors.map((a) => a.slug), node.slug]

    let data: any = {}
    try {
      data = JSON.parse(
        readFileSync(resolve(process.cwd(), `src/content/pages/${segs.join('/')}.json`), 'utf-8'),
      )
    } catch {
      /* squelette absent — on indexe quand même le label/URL */
    }

    const depth = ancestors.length
    const rubrique = ancestors[0]?.label ?? node.label
    const k =
      depth === 0 ? 'Rubrique' : `${depth === 1 ? 'Catégorie' : 'Sous-catégorie'} · ${rubrique}`

    entries.push({
      t: node.label,
      u: node.href,
      k,
      d: clip(String(data.seoDescription ?? '')),
      s: norm(
        [node.label, ...ancestors.map((a) => a.label), data.seoTitle, data.seoDescription]
          .filter(Boolean)
          .join(' '),
      ),
    })
  }

  // ── Fiches produits (products-quote, servies à leur URL d'origine) ────────
  // entry.id = chemin miroir de l'URL ; trailingSlash:'never' → pas de slash final.
  for (const p of await getCollection('products-quote')) {
    const d = p.data
    entries.push({
      t: d.title,
      u: `/${p.id}`,
      k: `Produit · ${d.parentLabel}`,
      d: clip(String(d.seoDescription ?? '')),
      s: norm(
        [d.title, d.parentLabel, d.seoTitle, d.seoDescription].filter(Boolean).join(' '),
      ),
    })
  }

  return new Response(JSON.stringify(entries), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
