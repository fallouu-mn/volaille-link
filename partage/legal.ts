/**
 * Les pages légales, en français simple. Seulement ce qui est vrai dans le projet, d'après le décret n° 2008-718 du 30 juin 2008.
 * Une information vide MANQUE : elle est écrite « à compléter » sur le PC, et les pages ne partent pas en ligne (site/vite.config.ts).
 * La liste pour Fallou est dans docs/pages-legales.md. Quand un texte change, changer aussi sa date dans VERSIONS.
 */
export const VERSIONS = { conditions: '2026-12-28', confidentialite: '2026-12-28', mentions: '2026-12-28' } as const;

export const INFOS = {
  adresse: '', email: '', immatriculation: '', hebergeur: '',
  taxes: '', validite: '', annulation: '', retractation: '', retard: '', malade: '', remboursement: '',
};
export type Info = keyof typeof INFOS;
/** Ce que Fallou doit demander à Babacar. */
export const QUESTIONS: Record<Info, string> = {
  adresse: 'l’adresse postale',
  email: 'l’e-mail pour les réclamations',
  immatriculation: 'le NINEA ou le registre du commerce, s’il existe',
  hebergeur: 'le nom, l’adresse et le téléphone de l’hébergeur',
  taxes: 'si le prix annoncé comprend toutes les taxes',
  validite: 'combien de temps un prix donné reste valable',
  annulation: 'la règle si c’est le client qui annule',
  retractation: 'si le client peut changer d’avis après avoir reçu des poulets vivants',
  retard: 'à partir de quand une livraison est « en retard »',
  malade: 'pour un poulet mort ou malade : le délai pour prévenir, et si le client peut choisir un remplacement',
  remboursement: 'le délai et le moyen de remboursement',
};
export const manques = (infos: Record<Info, string> = INFOS): Info[] => (Object.keys(QUESTIONS) as Info[]).filter((c) => !infos[c].trim());

export type Section = readonly [titre: string, ...phrases: string[]];
/** `{adresse}`, `{email}`… viennent d'INFOS. `{seuil}`, `{moyens}` et `{telephone}` viennent des réglages de Babacar. */
export const CONDITIONS: readonly Section[] = [
  ['Qui vend', 'Volaille Link est le nom commercial de Babacar Jean Ndiaye. C’est à lui que vous achetez, et c’est lui qui vous répond.'],
  ['Votre demande n’est pas encore une vente', 'Envoyer une commande sur le site, c’est faire une demande. Elle ne vous engage pas et ne réserve pas les poulets.', 'Babacar vous répond sur WhatsApp. Il confirme trois choses : le stock, le prix total et la livraison. La vente est faite quand vous acceptez sa réponse.', 'À partir de {seuil} poulets, la commande est confirmée quand Babacar a reçu l’avance.'],
  ['Les poulets', 'Vous choisissez : vivant ou prêt à cuire. Les poulets prêts à cuire sont préparés par Babacar en moins de 24 heures. Il confirme qu’ils sont halal.', 'Le poids affiché est un poids moyen. Une photo qui ne montre pas ces poulets-là porte la mention « Photo d’illustration ».'],
  ['Réserver un arrivage', 'Certains poulets ne sont pas encore arrivés. Quand Babacar accepte votre réservation, il garde le nombre demandé pour vous. S’il en manque à l’arrivée, il vous écrit pour trouver une solution avec vous, ou pour annuler.'],
  ['Le prix', 'Le prix n’est pas sur le site. Babacar vous le donne sur WhatsApp, en francs CFA, avec le total à payer. Il dépend du type de poulet, du nombre et du lieu de livraison.', '{taxes}', '{validite}'],
  ['La livraison', 'Babacar livre partout au Sénégal. C’est gratuit dans la région de Dakar, avec Pikine, Guédiawaye, Rufisque et Keur Massar. Ailleurs, la livraison est payante : il vous donne le montant avant que vous acceptiez.', 'La date est décidée avec vous sur WhatsApp.'],
  ['Le paiement', 'Vous payez Babacar directement, après la livraison. Moyens acceptés : {moyens}.', 'À partir de {seuil} poulets, vous versez la moitié du prix avant la livraison, puis le reste après.', 'Le site n’encaisse rien et ne demande jamais de numéro de carte.'],
  ['Si vous annulez', '{annulation}'],
  ['Si vous changez d’avis après la livraison', 'Poulets prêts à cuire : ce n’est pas possible, car c’est un produit qui s’abîme vite (article 16 du décret).', 'Poulets vivants : {retractation}'],
  ['Si Babacar ne peut pas vous servir', 'Si les poulets ne sont plus disponibles, il vous l’écrit et la commande est annulée. L’avance déjà versée vous est rendue.'],
  ['Un problème à la livraison', 'Si un poulet arrive mort ou malade, ou si la livraison a du retard, l’avance vous est rendue.', 'Poulet mort ou malade : {malade}', 'Retard : {retard}'],
  ['Le remboursement', '{remboursement}'],
  ['Une réclamation', 'Écrivez à Babacar sur WhatsApp, ou appelez-le au {telephone}. Donnez la référence de votre commande, par exemple VL-0042.', 'Par e-mail : {email}', 'Par courrier : {adresse}'],
  ['La version qui compte', 'C’est celle qui est sur le site le jour où vous acceptez la réponse de Babacar. Vous pouvez imprimer cette page ou l’enregistrer. Elle s’appuie sur le décret sénégalais n° 2008-718 du 30 juin 2008 sur le commerce électronique.'],
];
export const MENTIONS: readonly Section[] = [
  ['Responsable du site', 'Babacar Jean Ndiaye'],
  ['Nom commercial', 'Volaille Link'],
  ['Adresse', '{adresse}'],
  ['Téléphone et WhatsApp', '{telephone}'],
  ['E-mail', '{email}'],
  ['NINEA ou registre du commerce', '{immatriculation}'],
  ['Hébergeur', '{hebergeur}'],
  ['Réalisation du site', 'Fallou Mbacké Ndiaye'],
  ['Carte de livraison', 'Carte OpenFreeMap, données © les contributeurs d’OpenStreetMap.'],
];
