import type pg from 'pg';
import { jourDakar } from '../partage/metier.ts';
import type { GenreClient, Moyen } from '../partage/modeles.ts';
import { transaction, type Base } from './base.ts';
import { creerCommande, deplacer, ecrireParts, lireCommande, passer } from './commandes.ts';
import { Refus } from './refus.ts';
import { accepter, avanceComplete } from './reservations.ts';

// Les exemples de la maquette (docs/maquette/espace.js). Tout est marqué `exemple`, rien d'autre ne l'est.
const ELEVEURS = [
  ['Modou F.', '+221770000001', 'Derrière le marché, près de la station', 'Keur Massar'], ['Fatou N.', '+221770000002', 'Route de Pout, portail bleu', 'Thiès'],
  ['Ibrahima S.', '+221770000003', 'Quartier Keury Souf', 'Rufisque'], ['Aliou B.', '+221770000004', 'Après la mosquée, piste à droite', 'Sangalkam'],
  ['Khady D.', '+221770000005', 'Route de Joal, km 3', 'Mbour'], ['Ousmane T.', '+221770000006', 'Quartier Médina Baye', 'Kaolack'],
] as const;
// Type, éleveur, poids, stock, stock de référence, prix éleveur, prix de vente, jours sans vérifier, arrivage dans … jours.
const OFFRES: [number, number, string, number, number, number, number, number, number | null][] = [
  [1, 0, '1,5 à 1,8 kg', 600, 800, 3000, 3500, 0, null], [2, 1, '1,2 à 1,6 kg', 190, 300, 3800, 4500, 1, null], [3, 2, '1,8 à 2,2 kg', 420, 500, 3600, 4200, 0, null],
  [4, 3, '0,6 à 0,9 kg', 90, 350, 2000, 2500, 4, null], [1, 4, '1,6 à 1,9 kg', 480, 600, 3300, 3900, 0, null], [2, 5, '1,3 à 1,7 kg', 30, 200, 3700, 4300, 0, null],
  [1, 2, '1,6 à 1,9 kg', 400, 400, 3100, 3600, 0, 13], [2, 1, '1,3 à 1,6 kg', 250, 250, 3600, 4200, 0, 6],
];
type Fin = 'NOUVELLE' | 'AVANCE_ATTENDUE' | 'RESERVEE' | 'CONFIRMEE' | 'LIVREE' | 'TERMINEE' | 'A_REGLER';
interface Exemple { nom: string; genre: GenreClient; telephone: string; lieu: string; jour: number; quantite: number; pret: boolean; type: number | null; /** Réservée sur cet arrivage. */ arrivage?: number; parts: [number, number][]; fin: Fin; livraison?: number; transport?: number; moyen?: Moyen }
// De la plus ancienne à la plus récente. `jour` : date souhaitée, en jours depuis aujourd'hui.
const COMMANDES: Exemple[] = [
  { nom: 'Hôtel Les Filaos', genre: 'HOTEL', telephone: '77 000 00 21', lieu: 'Saly, Mbour', jour: -12, quantite: 120, pret: true, type: 1, parts: [[4, 120]], fin: 'TERMINEE', livraison: 15_000, transport: 15_000, moyen: 'CHEQUE' },
  { nom: 'Teranga Traiteur', genre: 'TRAITEUR', telephone: '77 000 00 23', lieu: 'Plateau, Dakar', jour: -9, quantite: 100, pret: true, type: 3, parts: [[2, 70], [4, 30]], fin: 'TERMINEE', transport: 8000, moyen: 'WAVE' },
  { nom: 'Moussa G.', genre: 'PARTICULIER', telephone: '77 000 00 27', lieu: 'Keur Massar', jour: -6, quantite: 6, pret: false, type: 2, parts: [[1, 6]], fin: 'TERMINEE', transport: 1500, moyen: 'ESPECES' },
  { nom: 'Restaurant Le Baobab', genre: 'RESTAURANT', telephone: '77 000 00 22', lieu: 'Almadies, Dakar', jour: -4, quantite: 45, pret: true, type: 1, parts: [[0, 45]], fin: 'TERMINEE', transport: 4000, moyen: 'ORANGE_MONEY' },
  { nom: 'Traiteur Ndar', genre: 'TRAITEUR', telephone: '77 000 00 28', lieu: 'Rufisque', jour: 1, quantite: 60, pret: true, type: 1, parts: [[0, 60]], fin: 'A_REGLER', transport: 3000, moyen: 'WAVE' },
  { nom: 'Hôtel du Phare', genre: 'HOTEL', telephone: '77 000 00 26', lieu: 'Ouakam, Dakar', jour: -1, quantite: 60, pret: true, type: 1, parts: [[4, 60]], fin: 'LIVREE', transport: 6000, moyen: 'WAVE' },
  { nom: 'Restaurant Chez Mame', genre: 'RESTAURANT', telephone: '77 000 00 25', lieu: 'Pikine', jour: 0, quantite: 30, pret: true, type: 1, parts: [[0, 30]], fin: 'CONFIRMEE', transport: 3000 },
  { nom: 'Awa S.', genre: 'PARTICULIER', telephone: '77 000 00 24', lieu: 'Mermoz, Dakar', jour: 0, quantite: 4, pret: false, type: 2, parts: [[1, 4]], fin: 'CONFIRMEE', transport: 1000 },
  { nom: 'Teranga Traiteur', genre: 'TRAITEUR', telephone: '+221 77 000 00 23', lieu: 'Plateau, Dakar', jour: 2, quantite: 80, pret: true, type: 3, parts: [[2, 80]], fin: 'AVANCE_ATTENDUE', transport: 6000 },
  { nom: 'Hôtel du Phare', genre: 'HOTEL', telephone: '77 000 00 26', lieu: 'Ouakam, Dakar', jour: 14, quantite: 120, pret: true, type: 1, parts: [], fin: 'RESERVEE', arrivage: 6, transport: 5000, moyen: 'WAVE' },
  { nom: 'Restaurant Le Baobab', genre: 'RESTAURANT', telephone: '77-000-00-22', lieu: 'Almadies, Dakar', jour: 3, quantite: 50, pret: true, type: 1, parts: [[0, 50]], fin: 'NOUVELLE', transport: 5000 },
  { nom: 'Hôtel Les Filaos', genre: 'HOTEL', telephone: '00221 77 000 00 21', lieu: 'Saly, Mbour', jour: 5, quantite: 300, pret: true, type: null, parts: [], fin: 'NOUVELLE' },
];
const dans = (jours: number): Date => new Date(Date.now() + jours * 86_400_000);

async function payer(c: pg.PoolClient, id: number, part: 'avance' | 'reste', moyen: Moyen): Promise<void> {
  const k = (await lireCommande(c, id))!, montant = part === 'avance' ? k.avanceManquante : k.reste;
  if (montant) await c.query('INSERT INTO encaissement (commande_id, montant, nature, moyen) VALUES ($1, $2, $3, $4)', [id, montant, part === 'avance' ? 'AVANCE' : 'SOLDE', moyen]);
}

/** Ajoute les exemples avec les vraies règles : stock, avance et sommes passent par le même code que les vraies commandes. */
export async function ajouterExemples(base: Base): Promise<{ eleveurs: number; offres: number; commandes: number }> {
  return transaction(base, remplirExemples);
}
/** Le même travail, dans une transaction déjà ouverte : aussi pour la version d'essai en ligne. */
export async function remplirExemples(c: pg.PoolClient): Promise<{ eleveurs: number; offres: number; commandes: number }> {
  await c.query('SELECT pg_advisory_xact_lock(774838)');
  if ((await c.query('SELECT 1 FROM eleveur WHERE exemple UNION ALL SELECT 1 FROM commande WHERE exemple LIMIT 1')).rowCount) throw new Refus(409, 'Les exemples sont déjà là. Pour repartir de zéro : npm run demo:enlever');
  const types = (await c.query<{ id: number }>('SELECT id FROM type_poulet WHERE retire_le IS NULL ORDER BY ordre, id LIMIT 4')).rows.map((t) => t.id);
  const eleveurs: number[] = [], offres: number[] = [];
  for (const [nom, telephone, adresse, zone] of ELEVEURS) eleveurs.push((await c.query<{ id: number }>('INSERT INTO eleveur (nom, telephone, adresse, zone, exemple) VALUES ($1, $2, $3, $4, true) RETURNING id', [nom, telephone, adresse, zone])).rows[0]!.id);
  for (const [type, eleveur, poids, stock, reference, achat, vente, sansVerifier, arrivage] of OFFRES) {
    const id = (await c.query<{ id: number }>(`INSERT INTO offre (type_id, eleveur_id, poids, stock, stock_reference, prix_eleveur, prix_vente, stock_verifie_le, disponible_le, exemple) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true) RETURNING id`,
      [types[type - 1], eleveurs[eleveur], poids, stock, reference, achat, vente, dans(-sansVerifier), arrivage === null ? null : jourDakar(dans(arrivage))])).rows[0]!.id;
    await c.query(`INSERT INTO mouvement_stock (offre_id, variation, motif) VALUES ($1, $2, 'CREATION')`, [id, stock]);
    offres.push(id);
  }
  for (const [i, x] of COMMANDES.entries()) {
    const { id } = await creerCommande(c, { offreId: x.arrivage === undefined ? null : offres[x.arrivage]!, typeId: x.type === null ? null : types[x.type - 1]!, quantite: x.quantite, pretACuire: x.pret, nom: x.nom, telephone: x.telephone, genre: x.genre, lieu: x.lieu, dateSouhaitee: null, langue: 'fr' }, 'SITE', `EX-${String(i + 1).padStart(4, '0')}`);
    await c.query(`UPDATE commande SET date_souhaitee = $2, livraison_client = $3, frais_transport = $4, cree_le = $5 WHERE id = $1`,
      [id, jourDakar(dans(x.jour)), x.livraison ?? 0, x.transport ?? 0, new Date(Math.min(dans(x.jour - 3).getTime(), Date.now() - (COMMANDES.length - i) * 3_600_000))]);
    await ecrireParts(c, { id, exemple: true }, x.parts.map(([o, quantite]) => ({ offreId: offres[o]!, quantite })));
    const lire = async () => (await lireCommande(c, id))!;
    if (x.fin === 'NOUVELLE') continue;
    await accepter(c, await lire());
    if (x.fin === 'AVANCE_ATTENDUE') continue;
    if ((await lire()).statut === 'AVANCE_ATTENDUE') {
      const commande = await lire();
      await payer(c, id, 'avance', x.moyen!);
      const probleme = await avanceComplete(c, commande);
      if (probleme) throw new Error(probleme);
    }
    if (x.fin === 'A_REGLER') {
      const commande = await lire();
      await passer(c, commande, 'ANNULEE');
      await c.query('UPDATE commande SET annulee_le = now() WHERE id = $1', [id]);
      await deplacer(c, id, commande.parts, 1);
    }
    if (x.fin === 'LIVREE' || x.fin === 'TERMINEE') await c.query(`UPDATE commande SET statut = 'LIVREE', confirmee_le = $2, livree_le = $3 WHERE id = $1`, [id, dans(x.jour - 2), dans(x.jour)]);
    if (x.fin === 'TERMINEE') { await payer(c, id, 'reste', x.moyen!); await passer(c, await lire(), 'TERMINEE'); }
  }
  return { eleveurs: eleveurs.length, offres: offres.length, commandes: COMMANDES.length };
}

/** Enlève seulement ce qui est marqué `exemple`. Une vraie donnée encore liée à un exemple le garde : il devient alors une vraie fiche. */
export async function enleverExemples(base: Base): Promise<{ eleveurs: number; offres: number; commandes: number; clients: number }> {
  return transaction(base, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(774838)');
    const nombre = async (sql: string): Promise<number> => (await c.query(sql)).rowCount ?? 0;
    const EX = '(SELECT id FROM commande WHERE exemple)', EXO = '(SELECT id FROM offre WHERE exemple)';
    // Les « Annuler » en attente et les traces qui dépendent des exemples.
    await c.query(`DELETE FROM action_annulable WHERE genre IN ('COMMANDE','AJOUT_COMMANDE') AND cible_id IN ${EX} OR genre IN ('OFFRE','AJOUT_OFFRE','ARRIVAGE') AND cible_id IN ${EXO}
      OR genre IN ('ELEVEUR','AJOUT_ELEVEUR') AND cible_id IN (SELECT id FROM eleveur WHERE exemple)`);
    await c.query(`DELETE FROM mouvement_stock WHERE commande_id IN ${EX} OR offre_id IN ${EXO}`);
    await c.query(`DELETE FROM encaissement WHERE commande_id IN ${EX}`);
    await c.query(`DELETE FROM avis WHERE commande_id IN ${EX}`);
    await c.query(`DELETE FROM attente_retour WHERE offre_id IN ${EXO}`);
    const commandes = await nombre('DELETE FROM commande WHERE exemple');
    const offres = await nombre('DELETE FROM offre WHERE exemple');
    const clients = await nombre('DELETE FROM client cl WHERE exemple AND NOT EXISTS (SELECT 1 FROM commande WHERE client_id = cl.id)');
    const eleveurs = await nombre('DELETE FROM eleveur e WHERE exemple AND NOT EXISTS (SELECT 1 FROM offre WHERE eleveur_id = e.id)');
    await c.query('UPDATE client SET exemple = false WHERE exemple');
    await c.query('UPDATE eleveur SET exemple = false WHERE exemple');
    return { eleveurs, offres, commandes, clients };
  });
}
