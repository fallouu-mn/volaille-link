import type { CommandeComptee } from '../../../partage/modeles.ts';

// Un nom vient parfois d'un inconnu, sur le site : Excel ne doit jamais le prendre pour une formule.
const cellule = (x: string | number): string => {
  if (typeof x === 'number') return String(x);
  const net = /^[=+\-@\t\r]/.test(x) ? `'${x}` : x;
  return /[";\r\n]/.test(net) ? `"${net.replaceAll('"', '""')}"` : net;
};
/** Le fichier des commandes comptées. Le premier signe, invisible, dit à Excel de bien lire les accents. */
export const pourExcel = (commandes: readonly CommandeComptee[]): string => '\ufeff' + [
  ['Commande', 'Date', 'Client', 'Poulet', 'Nombre', 'Vente', 'Éleveur', 'Transport', 'Bénéfice'],
  ...[...commandes].reverse().map((c) => [c.reference, c.jour.split('-').reverse().join('/'), c.nom, c.nomType, c.quantite, c.vente, c.eleveurs, c.transport, c.gagne]),
].map((l) => l.map(cellule).join(';')).join('\r\n');
