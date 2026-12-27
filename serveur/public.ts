import type { FastifyPluginAsync } from 'fastify';
import type { OffrePublique } from '../partage/modeles.ts';
import type { Base } from './base.ts';

// Lecture par la vue « offre_publique » uniquement : elle ne contient ni prix ni éleveur.
const OFFRES = `SELECT id, type_id AS "typeId", nom_fr AS "nomFr", nom_wo AS "nomWo", zone, poids, stock, stock_reference AS "stockReference",
  photo_url AS "photoUrl", photo_illustration AS "photoIllustration", disponible_le AS "disponibleLe", stock_verifie_le AS "stockVerifieLe"
  FROM offre_publique`;

export const routesPubliques: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/sante', async () => {
    await base.query('SELECT 1');
    return { ok: true };
  });

  app.get('/offres', async () => (await base.query<OffrePublique>(`${OFFRES} ORDER BY disponible_le NULLS FIRST, stock = 0, id`)).rows);

  app.get<{ Params: { id: number } }>('/offres/:id', { schema: { params: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } }, required: ['id'] } } },
    async (req, rep) => (await base.query<OffrePublique>(`${OFFRES} WHERE id = $1`, [req.params.id])).rows[0]
      ?? rep.code(404).send({ message: 'Cette offre n’existe plus.' }));
};
