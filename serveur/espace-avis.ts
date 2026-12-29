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
const SANS_NOM = 'Écrivez le nom à montrer, ou décochez cette case.', SANS_ACCORD = 'Il faut l’accord du client pour afficher son avis.';
// Ce qui se change, et ce qu'« Annuler » remet. Le nom et les mots y restent un jour au plus, ou jusqu'à ce que le client soit effacé.
const ETAT = `SELECT to_jsonb(x) AS etat FROM (SELECT * FROM avis WHERE id = $1 FOR UPDATE) x`;
interface Etat extends Record<string, unknown> { publie: boolean; accord: boolean; accord_le: string | null; accord_nom: boolean; accord_nom_le: string | null; texte: string; texte_premier: string | null; modifie_le: string | null; genre: string | null; zone: string | null; nom: string | null }
const garder = ({ publie, accord, accord_le, accord_nom, accord_nom_le, texte, texte_premier, modifie_le, genre, zone, nom }: Etat): Etat => ({ publie, accord, accord_le, accord_nom, accord_nom_le, texte, texte_premier, modifie_le, genre, zone, nom });

export const routesAvis: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/avis', async (): Promise<LesAvis> => {
    const [avis, livrees] = await Promise.all([
      base.query<AvisEspace>(`SELECT a.id, a.commande_id AS "commandeId", c.reference, a.texte, coalesce(a.genre, c.genre_donne, cl.genre) AS genre, a.zone, a.nom, coalesce(c.nom_donne, cl.nom) AS "nomClient", a.publie, a.accord, a.accord_le AS "accordLe", a.accord_nom AS "accordNom", a.accord_nom_le AS "accordNomLe", a.recu_le AS "recuLe", CASE WHEN a.texte_premier <> a.texte THEN a.texte_premier END AS "textePremier", a.modifie_le AS "modifieLe"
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
    if (a.accordNom && !a.accord) throw new Refus(400, 'Son nom ne se montre qu’avec son avis : il faut d’abord l’accord pour l’avis.');
    if (a.accordNom && !nom) throw new Refus(400, SANS_NOM);
    return rep.code(201).send(await unParUn(base, async (c): Promise<Fait> => {
      if (a.commandeId !== null) {
        const l = (await c.query<{ statut: string; exemple: boolean; avis: boolean }>('SELECT statut, exemple, EXISTS (SELECT 1 FROM avis a WHERE a.commande_id = c.id) AS avis FROM commande c WHERE id = $1 FOR UPDATE', [a.commandeId])).rows[0];
        if (!l || l.exemple || (l.statut !== 'LIVREE' && l.statut !== 'TERMINEE')) throw new Refus(409, 'Un avis se note seulement après une vraie livraison.');
        if (l.avis) throw new Refus(409, 'L’avis de cette commande est déjà noté.');
      }
      const { id } = (await c.query<{ id: number }>('INSERT INTO avis (commande_id, genre, zone, nom, texte, accord, accord_le, publie, accord_nom, accord_nom_le) VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6 THEN now() END, $6, $7, CASE WHEN $7 THEN now() END) RETURNING id',
        [a.commandeId, a.genre, a.zone.trim(), nom, a.texte.trim(), a.accord, a.accordNom])).rows[0]!;
      return { action: await noter(c, 'AJOUT_AVIS', id) };
    }));
  });

  // Corriger une faute de frappe, pas changer ce que le client a dit : ses premiers mots restent, et un nouveau texte redemande son accord. Un accord retiré cache l'avis aussitôt.
  app.patch<ParId & { Body: ChangementAvis }>('/avis/:id', { schema: { params: parId, body: { ...corps([], { accord: { type: 'boolean' }, publie: { type: 'boolean' }, accordNom: { type: 'boolean' }, accordTexte: { type: 'boolean' },
    texte: texte(600), genre: { enum: ['PARTICULIER', 'RESTAURANT', 'HOTEL', 'TRAITEUR'] }, zone: texte(80), nom: { type: ['string', 'null'], maxLength: 120 } }), minProperties: 1 } } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    const id = Number(req.params.id), b = req.body, lire = async () => (await c.query<{ etat: Etat }>(ETAT, [id])).rows[0], l = await lire();
    if (!l) throw new Refus(404, 'Cet avis n’existe plus.');
    const avant = garder(l.etat), mots = b.texte?.trim() ?? avant.texte, corrige = mots !== avant.texte;
    if (corrige && b.accordTexte === undefined) throw new Refus(400, 'Le client est d’accord avec ce texte ? Répondez d’abord.');
    const nom = b.nom === undefined ? avant.nom : b.nom?.trim() || null, sansSuite = corrige && !b.accordTexte;
    const accord = sansSuite ? false : b.accord ?? avant.accord, publie = sansSuite ? false : b.publie ?? (avant.publie && accord), accordNom = sansSuite ? false : b.accordNom ?? (avant.accord_nom && accord && nom !== null);
    if ((publie || accordNom) && !accord) throw new Refus(409, SANS_ACCORD);
    if (accordNom && !nom) throw new Refus(409, 'Aucun nom n’est noté pour cet avis.');
    const genre = b.genre ?? avant.genre, zone = b.zone?.trim() ?? avant.zone;
    if (!corrige && accord === avant.accord && publie === avant.publie && accordNom === avant.accord_nom && genre === avant.genre && zone === avant.zone && nom === avant.nom) return { action: null };
    // La date est celle du jour où Babacar note l'accord. Elle change seulement avec un nouveau texte accepté.
    await c.query(`UPDATE avis SET publie = $2, accord = $3, accord_le = CASE WHEN $3 THEN CASE WHEN $9 THEN now() ELSE coalesce(accord_le, now()) END END, accord_nom = $4, accord_nom_le = CASE WHEN $4 THEN coalesce(accord_nom_le, now()) END,
      texte = $5, genre = $6, zone = $7, nom = $8, texte_premier = CASE WHEN $9 THEN coalesce(texte_premier, texte) ELSE texte_premier END, modifie_le = CASE WHEN $9 THEN now() ELSE modifie_le END WHERE id = $1`, [id, publie, accord, accordNom, mots, genre, zone, nom, corrige]);
    // Les mots, le nom et la zone n'entrent dans « Annuler » que s'ils viennent de changer.
    const apres = garder((await lire())!.etat), a = { ...avant } as Record<string, unknown>, b2 = { ...apres } as Record<string, unknown>;
    for (const k of ['texte', 'texte_premier', 'modifie_le', 'genre', 'zone', 'nom']) if (a[k] === b2[k]) { delete a[k]; delete b2[k]; }
    return { action: await noter(c, 'AVIS', id, a, b2) };
  }));

  app.post<ParId>('/avis/:id/supprimer', { schema: { params: parId } }, async (req): Promise<Fait> => unParUn(base, async (c) => {
    if (!(await c.query('DELETE FROM avis WHERE id = $1', [req.params.id])).rowCount) throw new Refus(404, 'Cet avis n’existe plus.');
    // « Annuler » gardait ses mots et son nom.
    await c.query(`DELETE FROM action_annulable WHERE genre = 'AVIS' AND cible_id = $1`, [req.params.id]);
    return { action: null };
  }));
};
