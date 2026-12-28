import type { FastifyPluginAsync } from 'fastify';
import { messageRetour } from '../partage/metier.ts';
import type { ClientAPrevenir, Fait } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { parId, Refus, type ParId } from './refus.ts';

/** « Prévenez-moi » : qui attend, et qui a été prévenu. Le message est prêt, c'est toujours Babacar qui l'envoie. */
export const routesAttentes: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  // Le premier qui a demandé est le premier de la liste. Ceux prévenus depuis moins d'un jour restent : il peut rouvrir leur message.
  app.get<ParId>('/offres/:id/attentes', { schema: { params: parId } }, async (req): Promise<ClientAPrevenir[]> => {
    const { rows } = await base.query<Omit<ClientAPrevenir, 'message'> & { type: string; zone: string; arrivage: string | null }>(
      `SELECT a.id, a.nom, a.telephone, a.langue, a.demande_le AS "demandeLe", a.prevenu_le AS "prevenuLe", CASE WHEN a.langue = 'wo' THEN coalesce(t.nom_wo, t.nom_fr) ELSE t.nom_fr END AS type, e.zone, o.disponible_le AS arrivage
      FROM attente_retour a JOIN offre o ON o.id = a.offre_id JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
      WHERE a.offre_id = $1 AND (a.prevenu_le IS NULL OR a.prevenu_le > now() - interval '1 day') ORDER BY a.demande_le, a.id`, [req.params.id]);
    return rows.map(({ type, zone, arrivage, ...a }) => ({ ...a, message: messageRetour(a.nom, type, zone, arrivage, a.langue) }));
  });

  app.post<ParId>('/attentes/:id/prevenir', { schema: { params: parId } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    const a = (await c.query<{ prevenu: boolean; stock: number | null }>(`SELECT a.prevenu_le IS NOT NULL AS prevenu, (SELECT p.stock FROM offre_publique p WHERE p.id = a.offre_id) AS stock
      FROM attente_retour a WHERE a.id = $1 FOR UPDATE OF a`, [req.params.id])).rows[0];
    if (!a) throw new Refus(404, 'Cette demande n’existe plus.');
    if (a.prevenu) return { action: null };
    if (!a.stock) throw new Refus(409, 'Ces poulets ne sont plus en vente sur le site.');
    await c.query('UPDATE attente_retour SET prevenu_le = now() WHERE id = $1', [req.params.id]);
    return { action: await noter(c, 'ATTENTE', Number(req.params.id)) };
  }));
};
