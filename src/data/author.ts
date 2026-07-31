/**
 * author.ts - Fiche auteur du dirigeant (source de vérité unique).
 *
 * Alimente la page auteur (/auteur/baptiste-grente), l'encart « À propos de
 * l'auteur » (blog + réalisations) et les schémas JSON-LD Person (E-E-A-T :
 * montrer qu'un humain identifiable et expérimenté signe les contenus).
 *
 * `personRef()` suit le même pattern que `orgRef()` (src/lib/seo.ts) : un
 * nœud-stub auto-suffisant (@type + @id + name) référençant le nœud Person
 * complet émis sur la page auteur.
 */
import { abs, orgRef } from '../lib/seo'

export const AUTHOR = {
  slug: 'baptiste-grente',
  name: 'Baptiste Grente',
  jobTitle: 'Dirigeant (CEO) de Kontfeel',
  /** Accroche métier affichée sous le nom (registre « expert »). */
  tagline: 'Expert en marketing point de vente et PLV',
  photo: '/assets/images/baptiste.jpeg',
  // ⚠️ URL LinkedIn à confirmer (profil public du dirigeant).
  linkedin: 'https://www.linkedin.com/in/baptiste-grente/',
  /** Accroche courte (encart en fin d'article). */
  shortBio:
    "Dirigeant de Kontfeel, fabricant français de PLV sur mesure en Normandie, Baptiste accompagne depuis plus de 15 ans les marques et les distributeurs dans leur stratégie d'animation en magasin - de la conception 3D à la fabrication multi-matériaux (carton, bois, métal, plastique) éco-conçue.",
  /** Bio complète (page auteur). Un paragraphe par entrée.
   *  ⚠️ Contenu fourni et validé par le dirigeant (source de vérité) :
   *  ne rien extrapoler ici sans son accord (E-E-A-T = exactitude d'abord). */
  bio: [
    "Spécialiste du marketing point de vente et expert en solutions print et retail, Baptiste Grente dirige Kontfeel, fabricant français de PLV sur mesure, de mobilier commercial et de signalétique basé en Normandie.",
    "Fort d'une double expertise technique et commerciale, il accompagne depuis plus de 15 ans les marques et les distributeurs dans le déploiement de leur stratégie d'animation en magasin. De la conception 3D à la fabrication multi-matériaux (carton, bois, métal, plastique), il transforme les concepts marketing en réalités physiques impactantes et éco-conçues.",
  ],
  /** Domaines d'expertise et compétences clés (titre + description courte). */
  competences: [
    {
      title: 'Marketing point de vente et trade marketing',
      description: "Optimisation du parcours client, théâtralisation de l'offre et activation de marque en magasin.",
    },
    {
      title: 'Ingénierie PLV et mobilier commercial',
      description: 'Maîtrise complète de la chaîne de fabrication (du pré-presse au façonnage) et du design 3D multi-matériaux.',
    },
    {
      title: 'Éco-conception et retail circulaire',
      description: 'Développement de solutions de PLV responsables, durables et à faible impact environnemental.',
    },
    {
      title: 'Direction de la relation client',
      description: 'Gestion de projets complexes, de la prise de brief à la logistique de déploiement.',
    },
  ],
  /** Engagement RSE (section dédiée + citation). */
  engagement: {
    heading: 'Un engagement concret pour un retail régénératif',
    paragraphs: [
      "Parce que le commerce de demain se construit aujourd'hui, Baptiste place la responsabilité sociétale et environnementale (RSE) au cœur de la stratégie de Kontfeel. Convaincu que la PLV doit radicalement se réinventer, il engage l'entreprise dans des démarches de transition profondes.",
      "Kontfeel a notamment participé à la CEC (Convention des Entreprises pour le Climat) en Normandie, un parcours exigeant visant à élaborer de nouveaux modèles économiques respectueux des limites planétaires et de la biodiversité.",
    ],
    quote:
      "Allier impact visuel en point de vente et réduction de l'empreinte environnementale n'est plus une option, c'est une nécessité industrielle.",
  },
  /** Parcours (affiché sur la page auteur). Intitulés repris du profil ;
   *  pas de dates ni d'employeurs inventés pour les postes antérieurs. */
  experience: [
    {
      role: 'Dirigeant (CEO) et Directeur de la Relation Client',
      detail: 'Kontfeel · depuis 2018',
      description: "Direction stratégique de l'entreprise et supervision de la relation grand compte. Garantie de l'excellence opérationnelle et de la transition écologique des solutions de l'agence.",
    },
    {
      role: 'Responsable commercial et marketing',
      detail: 'Industries graphiques et PLV',
      description: "Gestion de terrain, suivi technique des dossiers et accompagnement des marques dans leurs projets de stands d'exposition et d'impression grand format. Structuration de l'offre commerciale, veille sur les tendances du marché retail et développement des stratégies de communication.",
    },
  ],
  /** Formations (affichées sur la page auteur + `alumniOf` du schéma Person). */
  education: [
    {
      school: 'Université de Rouen Normandie',
      degree: 'Spécialisation en négociation commerciale',
      period: '2008 - 2010',
      description: 'Approche stratégique de la gestion de compte, management de projet et communication commerciale.',
    },
    {
      school: 'Lycée Paul Cornu, Lisieux',
      degree: 'BTS Communication et industries graphiques',
      period: '2006 - 2008',
      description: "Formation technique couvrant l'ensemble de la chaîne graphique : de la création et pré-presse à la finition des supports imprimés.",
    },
  ],
  /** Domaines d'expertise (`knowsAbout` du schéma Person). */
  knowsAbout: [
    'PLV (publicité sur lieu de vente)',
    'Marketing point de vente',
    'Trade marketing',
    'Merchandising',
    'Mobilier commercial',
    'Industries graphiques',
    'Éco-conception et RSE',
  ],
  /** Dates de la fiche auteur (ProfilePage.dateCreated / dateModified, format
   *  ISO avec fuseau - recommandation Google). `modified` est à mettre à jour
   *  à chaque édition substantielle de la bio. */
  created: '2026-07-03T00:00:00+02:00',
  modified: '2026-07-07T00:00:00+02:00',
} as const

/** URL relative de la page auteur. */
export function authorHref(): string {
  return `/auteur/${AUTHOR.slug}`
}

/** `@id` stable du nœud Person (ancré sur la page auteur). */
export function authorId(site: URL | undefined): string {
  return abs(site, authorHref()) + '#person'
}

/** Référence légère vers l'auteur (champ `author` des articles/réalisations). */
export function authorRef(site: URL | undefined) {
  return {
    '@type': 'Person',
    '@id': authorId(site),
    name: AUTHOR.name,
    url: abs(site, authorHref()),
  }
}

/** Nœud Person complet (émis une fois, sur la page auteur). */
export function authorSchema(site: URL | undefined) {
  return {
    '@type': 'Person',
    '@id': authorId(site),
    name: AUTHOR.name,
    jobTitle: AUTHOR.jobTitle,
    description: AUTHOR.shortBio,
    image: abs(site, AUTHOR.photo),
    url: abs(site, authorHref()),
    sameAs: [AUTHOR.linkedin],
    worksFor: orgRef(site),
    alumniOf: AUTHOR.education.map((e) => ({
      '@type': 'EducationalOrganization',
      name: e.school,
    })),
    knowsAbout: [...AUTHOR.knowsAbout],
  }
}
