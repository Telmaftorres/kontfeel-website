import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const posts = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
	schema: z.object({
		title: z.string(),
		// Titre SEO dédié (balise <title>). Si présent, il est utilisé tel quel
		// pour le <title> sans suffixe ni modification du H1 visible (= `title`).
		seoTitle: z.string().optional(),
		date: z.string().optional(),
		description: z.string().optional(),
		image: z.string().optional(),
		imageAlt: z.string().optional(),
		// ID YouTube (11 car.) : si présent, la vidéo est embarquée en tête
		// d'article à la place du hero image. `image` reste la miniature (carte
		// liste + og:image).
		youtube: z.string().optional(),
		author: z.string().default('Équipe Kontfeel'),
		// Slug de catégorie blog (cf. src/data/blog-categories.json) :
		// experience-shopper | guide-plv | graphisme-plv | plv-durable-et-rse
		// | salons | conseils-et-astuces-plv
		category: z.string().optional(),
		tags: z.array(z.string()).optional(),
		relatedRealisation: z.string().optional(),
		relatedLinks: z.array(z.object({
			label: z.string(),
			href: z.string(),
		})).optional(),
		tldr: z.object({
			before: z.string(),
			linkLabel: z.string(),
			linkHref: z.string(),
			after: z.string().optional(),
		}).optional(),
	}),
});

const realisations = defineCollection({
	loader: glob({ pattern: "*.json", base: "./src/content/realisations" }),
	schema: z.object({
		title: z.string(),
		// Titre SEO dédié (balise <title>). Si présent, utilisé tel quel pour le
		// <title> sans suffixe ni modification du H1 visible (= `title`).
		seoTitle: z.string().optional(),
		client: z.string(),
		sector: z.string(),
		// Catégorie d'affichage (= filtres de /realisations-plv/) :
		// "PLV 3D" | "PLV de comptoir" | "PLV de sol" | "Événementielle"
		// | "ILV" | "Signalétique" | "Théâtralisation"
		category: z.string().optional(),
		// Ordre éditorial (asc) repris du site live ; absent ou 9999 → en queue
		order: z.number().optional(),
		// `date` retiré du modèle : non porté par la source xlsx (placeholder
		// arbitraire) — on s'aligne désormais sur `order` pour le tri.
		date: z.string().optional(),
		description: z.string(),
		challenge: z.string(),
		solution: z.string(),
		results: z.array(z.object({
			value: z.string(),
			label: z.string(),
		})).default([]),
		image: z.string(),
		imageAlt: z.string().optional(),
		quote: z.object({
			text: z.string(),
			author: z.string(),
			role: z.string(),
		}).optional(),
		relatedPost: z.string().optional(),
		relatedLinks: z.array(z.object({
			label: z.string(),
			href: z.string(),
		})).optional(),
		tldr: z.object({
			before: z.string(),
			linkLabel: z.string(),
			linkHref: z.string(),
			after: z.string().optional(),
		}).optional(),
		// Corps éditorial complet (migré depuis le site live) — système de blocs,
		// rendu via BlockRenderer. Si présent, remplace l'affichage challenge/solution.
		blocks: z.array(z.any()).optional(),
		// Blocs EEAT ADDITIFS (process / faq / résultats détaillés) rendus APRÈS la
		// citation client, sans toucher challenge/solution. Enrichissement EEAT 2026.
		extraBlocks: z.array(z.any()).optional(),
		active: z.boolean().default(true),
	}),
});

// products-checkout — Données Stripe (e-commerce) : prix, variantes, options.
// Pas de route propre ; consommé par ProductBuyBlock + /api/checkout + panier.
const productsCheckout = defineCollection({
	loader: glob({ pattern: "*.json", base: "./src/content/products-checkout" }),
	schema: z.object({
		name: z.string(),
		shortDescription: z.string(),
		description: z.string(),
		price: z.number().positive(),
		currency: z.enum(['eur', 'usd', 'gbp', 'chf']).default('eur'),
		image: z.string(),
		imageAlt: z.string().optional(),
		specs: z.array(z.object({
			label: z.string(),
			value: z.string(),
		})).optional(),
		variants: z.array(z.object({
			id: z.string(),
			label: z.string(),
			price: z.number().positive(),
			default: z.boolean().optional(),
		})).optional(),
		options: z.array(z.object({
			id: z.string(),
			label: z.string(),
			price: z.number().nonnegative(),
		})).optional(),
		shippingCountries: z.array(z.string()).default(['FR', 'BE', 'CH', 'LU']),
		active: z.boolean().default(true),
	}),
});

/**
 * products-quote — Fiches produits "sur devis" dont l'URL est celle du site
 * d'origine (préservation SEO). Hors arborescence cocon : référencées
 * éditorialement par une page silos (`parentHref`/`parentLabel`/`siloSlug`) mais
 * servies à leur URL d'origine via le catch-all `[...path].astro`.
 *
 * Le chemin du fichier mirroite l'URL : `src/content/products-quote/plv/arche-carton.json`
 *   → entry.id = "plv/arche-carton" → URL `/plv/arche-carton/`.
 */
const productsQuote = defineCollection({
	loader: glob({ pattern: "**/*.json", base: "./src/content/products-quote" }),
	schema: z.object({
		title: z.string(),
		seoTitle: z.string().optional(),
		seoDescription: z.string().optional(),
		parentHref: z.string(),
		parentLabel: z.string(),
		siloSlug: z.string(),
		// Corps éditorial nettoyé (whitelist tags + liens absolus kontfeel.fr
		// réécrits en relatif). Rendu via `set:html` dans ProductLayout.astro.
		body: z.string(),
		// Image principale (= hero, og:image).
		image: z.string().optional(),
		imageAlt: z.string().optional(),
		// Photos complémentaires (vignettes cliquables qui swap le hero).
		// N'inclut PAS l'image principale.
		gallery: z.array(z.string()).default([]),
		// Slug d'une fiche `src/content/products-checkout/` (données Stripe). Si
		// défini, la fiche produit affiche le bloc "Commander en ligne"
		// (ProductBuyBlock) à la place du formulaire de demande de devis.
		stripeProductSlug: z.string().optional(),
		// Blocs EEAT additionnels (comparatif, FAQ, témoignages, cas client…)
		// rendus SOUS la fiche via BlockRenderer (zone `product-extras`). ADDITIF :
		// n'altère jamais le `body` d'origine. Mêmes `_template` que les pages silos
		// (comparison_table | faq | testimonials | text_editorial…).
		extraBlocks: z.array(z.any()).default([]),
	}),
});

export const collections = { posts, realisations, 'products-checkout': productsCheckout, 'products-quote': productsQuote };
