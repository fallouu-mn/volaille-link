import type { FastifyPluginAsync } from 'fastify';
import { messageAvis } from '../partage/metier.ts';
import type { AvisADemander, AvisEspace, ChangementAvis, Fait, LesAvis, NouvelAvis } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { parId, Refus, type ParId } from './refus.ts';

const texte = (maxLength: number) => ({ type: 'string', maxLength, pattern: '\\S' });
const corps = (required: string[], properties: object) => ({ type: 'object', additionalProperties: false, required, properties });
const NOUVEAU = corps(['commandeId', 'genre', 'zone', 'nom', 'texte', 'accord', 'accordNom'], {
  commandeId: { type: ['integer', 'null'], minimum: 1, maximum: Number.MAX_SAFE_INTEGER }, genre: { enum: ['PARTICULIER', 'RESTAURANT', 'HOTEL', 'TRAITEUR'] },
  zone: texte(80), nom: { type: ['string', 'null'], maxLength: 120 }, texte: texte(600), accord: { type: 'boolean' }, accordNom: { type: 'boolean' } });
const SANS_NOM = 'Écrivez le nom à montrer, ou décochez cette case.';

export const routesAvis: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/avis', async (): Promise<LesAvis> => {
    const [avis, livrees] = await Promise.all([
      base.query<AvisEspace>(`SELECT a.id, a.commande_id AS "commandeId", c.reference, a.texte, coalesce(a.genre, c.genre_donne, cl.genre) AS genre, a.zone, a.nom, coalesce(c.nom_donne, cl.nom) AS "nomClient", a.publie, a.accord_nom AS "accordNom", a.recu_le AS "recuLe"
        FROM avis a LEFT JOIN commande c ON c.id = a.commande_id LEFT JOIN client cl ON cl.id = c.client_id ORDER BY a.recu_le DESC, a.id DESC`),
      // Livrées depuis moins de deux mois, sans avis reçu. Un client effacé n'a plus de numéro : on ne lui demande rien.
      base.query<Omit<AvisADemander, 'message'> & { langue: 'fr' | 'wo' }>(`SELECT c.id AS "commandeId", c.reference, coalesce(c.nom_donne, cl.nom) AS nom, coalesce(c.genre_donne, cl.genre) AS genre, cl.telephone, c.quantite, c.region, c.langue, c.livree_le AS "livreeLe", c.avis_demande_le AS "demandeLe"
        FROM commande c JOIN client cl ON cl.id = c.client_id WHERE c.statut IN ('LIVREE','TERMINEE') AND NOT c.exemple AND cl.telephone IS NOT NULL AND c.livree_le > now() - interval '60 days'
          AND NOT EXISTS (SELECT 1 FROM avis a WHERE a.commande_id = c.id) ORDER BY c.livree_le DESC, c.id DESC`),
    ]);
    return { avis: avis.rows, aDemander: livrees.rows.map(({ langue, ...c }) => ({ ...c, message: messageAvis(c.nom, c.quantite, langue) })) };
  });

  /** Babacar ouvre WhatsApp avec la question. Le site n'envoie rien. */
  app.post<ParId>('/commandes/:id/demander-avis', { schema: { params: parId } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    const id = Number(req.params.id), l = (await c.query<{ statut: string; demande: boolean }>('SELECT statut, avis_demande_le IS NOT NULL AS demande FROM commande WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!l) throw new Refus(404, 'Cette commande n’existe plus.');
    if (l.statut !== 'LIVREE' && l.statut !== 'TERMINEE') throw new Refus(409, 'Demandez un avis seulement après la livraison.');
    if (l.demande) return { action: null };
    await c.query('UPDATE commande SET avis_demande_le = now() WHERE id = $1', [id]);
    return { action: await noter(c, 'DEMANDE_AVIS', id) };
  }));

  app.post<{ Body: NouvelAvis }>('/avis', { schema: { body: NOUVEAU } }, async (req, rep) => {
    const a = req.body, nom = a.nom?.trim() || null;
    if (!a.accord) throw new Refus(400, 'Il faut l’accord du client pour afficher son avis.');
    if (a.accordNom && !nom) throw new Refus(400, SANS_NOM);
    return rep.code(201).send(await unParUn(base, async (c): Promise<Fait> => {
      if (a.commandeId !== null) {
        const l = (await c.query<{ statut: string; exemple: boolean; avis: boolean }>('SELECT statut, exemple, EXISTS (SELECT 1 FROM avis a WHERE a.commande_id = c.id) AS avis FROM commande c WHERE id = $1 FOR UPDATE', [a.commandeId])).rows[0];
        if (!l || l.exemple || (l.statut !== 'LIVREE' && l.statut !== 'TERMINEE')) throw new Refus(409, 'Un avis se note seulement après une vraie livraison.');
        if (l.avis) throw new Refus(409, 'L’avis de cette commande est déjà noté.');
      }
      const { id } = (await c.query<{ id: number }>('INSERT INTO avis (commande_id, genre, zone, nom, texte, accord, accord_nom, publie) VALUES ($1, $2, $3, $4, $5, true, $6, true) RETURNING id',
        [a.commandeId, a.genre, a.zone.trim(), nom, a.texte.trim(), a.accordNom])).rows[0]!;
      return { action: await noter(c, 'AJOUT_AVIS', id) };
    }));
  });

  // Les mots du client ne se changent pas : seulement les montrer ou non, avec ou sans son nom.
  app.patch<ParId & { Body: ChangementAvis }>('/avis/:id', { schema: { params: parId, body: { ...corps([], { publie: { type: 'boolean' }, accordNom: { type: 'boolean' } }), minProperties: 1 } } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    const id = Number(req.params.id), avant = (await c.query<{ publie: boolean; accord: boolean; accord_nom: boolean; avec_nom: boolean }>('SELECT publie, accord, accord_nom, nom IS NOT NULL AS avec_nom FROM avis WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!avant) throw new Refus(404, 'Cet avis n’existe plus.');
    const { publie = avant.publie, accordNom = avant.accord_nom } = req.body;
    if (publie && !avant.accord) throw new Refus(409, 'Il faut l’accord du client pour afficher son avis.');
    if (accordNom && !avant.avec_nom) throw new Refus(409, 'Aucun nom n’est noté pour cet avis.');
    if (publie === avant.publie && accordNom === avant.accord_nom) return { action: null };
    await c.query('UPDATE avis SET publie = $2, accord_nom = $3 WHERE id = $1', [id, publie, accordNom]);
    // Ni le nom ni les mots ne vont dans « Annuler ».
    return { action: await noter(c, 'AVIS', id, { publie: avant.publie, accord_nom: avant.accord_nom }, { publie, accord_nom: accordNom }) };
  }));

  app.post<ParId>('/avis/:id/supprimer', { schema: { params: parId } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    if (!(await c.query('DELETE FROM avis WHERE id = $1', [req.params.id])).rowCount) throw new Refus(404, 'Cet avis n’existe plus.');
    return { action: null };
  }));
};
