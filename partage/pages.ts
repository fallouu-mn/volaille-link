/**
 * Ce que Google et WhatsApp affichent de chaque page publique : un titre, une description. Le serveur les écrit dans la page, le site garde le même titre.
 * Seulement ce qui est déjà vrai et déjà écrit sur le site : aucun prix, aucun éleveur, aucune promesse nouvelle.
 */
export interface MotsPage { titre: string; description: string }

export const PAGES = {
  '/': { titre: 'Poulets à Dakar, livrés chez vous', description: 'Des poulets de nos éleveurs pour la maison, un mariage ou un baptême. Voyez ceux qui sont disponibles et commandez sur WhatsApp. Livraison gratuite à Dakar.' },
  '/poulets': { titre: 'Poulets disponibles, livraison à Dakar', description: 'Voyez les poulets disponibles et choisissez : vivants ou prêts à cuire. Pour un repas, un mariage ou un baptême, commandez sur WhatsApp. Livraison gratuite à Dakar.' },
  '/babacar': { titre: 'Babacar, pour vos poulets à Dakar', description: 'Babacar travaille directement avec les éleveurs. Il vous donne le prix sur WhatsApp et s’occupe de la livraison, pour un repas, un mariage ou un baptême.' },
  '/confidentialite': { titre: 'Confidentialité', description: 'Ce que Volaille Link vous demande quand vous commandez des poulets, à quoi ça sert, qui le voit et comment le faire effacer.' },
} as const satisfies Record<string, MotsPage>;

/** Publiées seulement quand aucune information légale ne manque (`manques` dans partage/legal.ts). */
export const PAGES_LEGALES = {
  '/conditions': { titre: 'Conditions générales', description: 'Comment se passe une commande de poulets avec Volaille Link : le prix, la livraison, le paiement et les réclamations.' },
  '/mentions-legales': { titre: 'Mentions légales', description: 'Qui est responsable du site Volaille Link, et comment le joindre.' },
} as const satisfies Record<string, MotsPage>;

/** La fiche d'un poulet. Sans nom, quand la base ne répond pas à temps : des mots qui vont à toutes. */
export const pageFiche = (nom: string | null): MotsPage => ({
  titre: nom ? `${nom}, livraison à Dakar` : PAGES['/poulets'].titre,
  description: `${nom ? `${nom} : choisissez le nombre` : 'Choisissez le nombre de poulets'}, vivant ou prêt à cuire, et commandez sur WhatsApp. Pour un repas, un mariage ou un baptême. Livraison gratuite à Dakar.`,
});

export const avecNom = (titre: string): string => `${titre} | Volaille Link`;

const deuxChiffres = (heure: number): string => `${String(heure).padStart(2, '0')}:00`;
/**
 * Les informations d'entreprise, dans la forme que Google lit (schema.org). Le numéro et les heures viennent des réglages de Babacar.
 * Ni adresse, ni avis, ni note : il n'y en a pas de vrais à donner.
 */
export const entreprise = (r: { whatsapp: string; heureDebut: number; heureFin: number }, adresse: string) => ({
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'WebSite', '@id': `${adresse}/#site`, name: 'Volaille Link', url: `${adresse}/`, inLanguage: ['fr', 'wo'] },
    {
      '@type': 'LocalBusiness', '@id': `${adresse}/#entreprise`, name: 'Volaille Link', description: PAGES['/'].description, url: `${adresse}/`, image: `${adresse}/images/partage.jpg`, telephone: r.whatsapp,
      contactPoint: { '@type': 'ContactPoint', contactType: 'WhatsApp', telephone: r.whatsapp, url: `https://wa.me/${r.whatsapp.replace(/\D/g, '')}` },
      areaServed: [{ '@type': 'AdministrativeArea', name: 'Région de Dakar' }, { '@type': 'Country', name: 'Sénégal' }],
      // Minuit s'écrit 23:59 : « 24:00 » n'est pas une heure pour Google.
      openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: deuxChiffres(r.heureDebut), closes: r.heureFin === 24 ? '23:59' : deuxChiffres(r.heureFin) },
    },
  ],
});
