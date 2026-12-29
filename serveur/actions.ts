import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { unParUn, type Base } from './base.ts';
import { retirerAjout, revenirCommande, type Photo } from './commandes.ts';
import { parId, Refus, type ParId } from './refus.ts';
import { suivreArrivage } from './reservations.ts';
import { varier } from './stock.ts';

type Ligne = Record<string, unknown>;
type Genre = 'OFFRE' | 'ELEVEUR' | 'AJOUT_OFFRE' | 'AJOUT_ELEVEUR' | 'AJOUT_TYPE' | 'COMMANDE' | 'AJOUT_COMMANDE' | 'ARRIVAGE' | 'REGLAGE' | 'ATTENTE' | 'AVIS' | 'AJOUT_AVIS' | 'DEMANDE_AVIS' | 'TYPE' | 'FETE' | 'AJOUT_LOTS';

/** À appeler dans la transaction du changement : l'action et ce qui permet de l'annuler vont ensemble. */
export async function noter(c: pg.PoolClient, genre: Genre, cible: number, avant: Ligne = {}, apres: Ligne = {}): Promise<number> {
  await c.query(`DELETE FROM action_annulable WHERE faite_le < now() - interval '1 day'`);
  return (await c.query<{ id: number }>('INSERT INTO action_annulable (genre, cible_id, avant, apres) VALUES ($1, $2, $3, $4) RETURNING id', [genre, cible, avant, apres])).rows[0]!.id;
}

// Ce qu'une annulation remet. Les noms viennent d'ici, jamais de la demande.
const CHAMPS = {
  offre: ['prix_eleveur', 'prix_vente', 'poids', 'visible', 'disponible_le', 'photo_url', 'photo_illustration', 'compte_le', 'prevus', 'prevus_le', 'arrives', 'ne_vers', 'sexe', 'note'],
  eleveur: ['nom', 'telephone', 'adresse', 'zone', 'notes', 'actif'],
  avis: ['publie', 'accord', 'accord_le', 'accord_nom', 'accord_nom_le', 'texte', 'texte_premier', 'modifie_le', 'genre', 'zone', 'nom'],
  type_poulet: ['nom_fr', 'nom_wo', 'description_fr', 'description_wo', 'photo_url', 'rare', 'masque'],
  reglage: ['rappel_a', 'whatsapp', 'heure_debut', 'heure_fin', 'seuil_avance', 'moyens_paiement', 'babacar_photo_url', 'babacar_photo_retiree', 'babacar_travail_url', 'babacar_livraison_url', 'babacar_depuis', 'vocal_url', 'vocal_retire', 'vocal_texte_fr', 'vocal_texte_wo'],
  fete: ['nom_fr', 'nom_wo', 'texte_fr', 'texte_wo', 'jour', 'confirmee', 'rappel_jours', 'pas_avant', 'active'],
} as const;
const change = (avant: Ligne, apres: Ligne) => (n: string): boolean => avant[n] !== apres[n];

async function revenir(c: pg.PoolClient, table: keyof typeof CHAMPS, id: number, avant: Ligne, apres: Ligne): Promise<void> {
  const actuel = (await c.query<{ l: Ligne }>(`SELECT to_jsonb(t) AS l FROM ${table} t WHERE id = $1 FOR UPDATE`, [id])).rows[0]?.l;
  const noms: string[] = CHAMPS[table].filter(change(avant, apres));
  // Les deux heures vont ensemble : remettre l'une sans regarder l'autre pourrait finir avant de commencer. Le message vocal et son texte aussi, une photo et sa marque « retirée ».
  const lies = ['heure_', 'babacar_photo_', 'vocal_'].filter((d) => noms.some((n) => n.startsWith(d))).flatMap((d) => CHAMPS[table].filter((n) => n.startsWith(d)));
  if (!actuel || [...noms, ...lies].some(change(actuel, apres))) throw new Refus(409, 'Ça a encore changé depuis. Corrigez à la main.');
  if (table === 'offre') {
    // La variation inverse, et non l'ancien chiffre : une vente faite entre-temps n'est pas effacée.
    const variation = Number(avant.stock) - Number(apres.stock);
    if (variation) await varier(c, id, variation, 'CORRECTION');
    // Remis seulement si personne n'y a touché depuis.
    noms.push(...['stock_reference', 'stock_verifie_le'].filter((n) => change(avant, apres)(n) && !change(actuel, apres)(n)));
  }
  if (noms.length) await c.query(`UPDATE ${table} SET ${noms.map((n, i) => `${n} = $${i + 2}`).join(', ')} WHERE id = $1`, [id, ...noms.map((n) => avant[n])]);
}

export const routesActions: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.post<ParId>('/actions/:id/annuler', { schema: { params: parId } }, async (req) => unParUn(base, async (c) => {
    const a = (await c.query<{ genre: Genre; cible_id: number; avant: Ligne; apres: Ligne }>(
      `UPDATE action_annulable SET annulee_le = now() WHERE id = $1 AND annulee_le IS NULL AND faite_le > now() - interval '30 seconds' RETURNING genre, cible_id, avant, apres`, [req.params.id])).rows[0];
    if (!a) throw new Refus(409, 'C’est trop tard pour annuler.');
    if (a.genre === 'OFFRE') {
      await revenir(c, 'offre', a.cible_id, a.avant, a.apres);
      await suivreArrivage(c, a.cible_id);
    }
    else if (a.genre === 'ELEVEUR') await revenir(c, 'eleveur', a.cible_id, a.avant, a.apres);
    else if (a.genre === 'REGLAGE') await revenir(c, 'reglage', a.cible_id, a.avant, a.apres);
    else if (a.genre === 'TYPE') await revenir(c, 'type_poulet', a.cible_id, a.avant, a.apres);
    else if (a.genre === 'FETE') {
      // Une fête remplacée et celle qui l'a remplacée reviennent ensemble. D'abord celle qui s'arrête : une seule est active à la fois.
      const avant = a.avant.fetes as Ligne[], apres = a.apres.fetes as Ligne[], ordre = avant.map((_, i) => i).sort((x, y) => Number(avant[x]!.active) - Number(avant[y]!.active));
      if (avant.some((l) => l.active) && (await c.query('SELECT 1 FROM fete WHERE active AND id <> ALL ($1)', [avant.map((l) => l.id)])).rowCount) throw new Refus(409, 'Une autre fête a été activée depuis.');
      for (const i of ordre) await revenir(c, 'fete', Number(avant[i]!.id), avant[i]!, apres[i]!);
    }
    else if (a.genre === 'AVIS') await revenir(c, 'avis', a.cible_id, a.avant, a.apres);
    else if (a.genre === 'DEMANDE_AVIS') await c.query('UPDATE commande SET avis_demande_le = NULL WHERE id = $1', [a.cible_id]);
    else if (a.genre === 'COMMANDE') {
      const avant = a.avant as Photo, apres = a.apres as Photo;
      await revenirCommande(c, a.cible_id, avant, apres);
      for (const arrivage of new Set([avant.commande.reservee_sur_id, apres.commande.reservee_sur_id])) if (arrivage) await suivreArrivage(c, arrivage);
    } else if (a.genre === 'ARRIVAGE') {
      // L'arrivée et les commandes confirmées avec elle reviennent ensemble, ou pas du tout.
      const avant = a.avant as { offre: Ligne; commandes: Photo[] }, apres = a.apres as { offre: Ligne; commandes: Photo[] };
      for (const [i, photo] of avant.commandes.entries()) await revenirCommande(c, photo.commande.id, photo, apres.commandes[i]!);
      await revenir(c, 'offre', a.cible_id, avant.offre, apres.offre);
      await suivreArrivage(c, a.cible_id);
    }
    else if (a.genre === 'ATTENTE') {
      // Il a pu redemander entre-temps : une seule demande en attente par numéro et par offre.
      const { rowCount } = await c.query(`UPDATE attente_retour a SET prevenu_le = NULL WHERE id = $1 AND NOT EXISTS
        (SELECT 1 FROM attente_retour b WHERE b.offre_id = a.offre_id AND b.telephone = a.telephone AND b.prevenu_le IS NULL)`, [a.cible_id]);
      if (!rowCount) throw new Refus(409, 'Ça a encore changé depuis : ce client a refait sa demande, ou il est effacé.');
    }
    else if (a.genre === 'AJOUT_COMMANDE') await retirerAjout(c, a.cible_id, Number(a.apres.version), a.avant.nouveauClient as number | null);
    else {
      try {
        if (a.genre === 'AJOUT_LOTS') {
          // Tout l'ajout part ensemble : les lots, puis le poulet et l'éleveur créés avec eux.
          const { offres, type, eleveur } = a.apres as { offres: number[]; type: number | null; eleveur: number | null };
          await c.query('DELETE FROM mouvement_stock WHERE offre_id = ANY($1::bigint[])', [offres]);
          await c.query('DELETE FROM offre WHERE id = ANY($1::bigint[])', [offres]);
          if (type) await c.query('DELETE FROM type_poulet WHERE id = $1', [type]);
          if (eleveur) await c.query('DELETE FROM eleveur WHERE id = $1', [eleveur]);
          return { annulee: true };
        }
        if (a.genre === 'AJOUT_OFFRE') await c.query('DELETE FROM mouvement_stock WHERE offre_id = $1', [a.cible_id]);
        await c.query(`DELETE FROM ${{ AJOUT_OFFRE: 'offre', AJOUT_ELEVEUR: 'eleveur', AJOUT_TYPE: 'type_poulet', AJOUT_AVIS: 'avis' }[a.genre]} WHERE id = $1`, [a.cible_id]);
      } catch (e) {
        if ((e as { code?: string }).code === '23503') throw new Refus(409, 'Impossible d’annuler : cet ajout a déjà servi.');
        throw e;
      }
    }
    return { annulee: true };
  }));
};
