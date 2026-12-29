import type { FastifyPluginAsync } from 'fastify';
import { jourDakar, partagerMarge } from '../partage/metier.ts';
import type { AEffacer, Aujourdhui, Benefices, ClientEspace, CommandeEspace, Fait, LesClients, Trouvailles } from '../partage/modeles.ts';
import type { Base } from './base.ts';
import { lireCommandes } from './commandes.ts';
import { effacerClient, preparerEffacement } from './effacement.ts';
import { parId, Refus, type ParId } from './refus.ts';

const somme = (l: readonly CommandeEspace[], quoi: 'marge' | 'reste' | 'quantite'): number => l.reduce((t, c) => t + c[quoi], 0);

// Une commande compte à partir de sa livraison, dans le mois de cette livraison à Dakar.
const livreesEn = (base: Base, mois: string): Promise<CommandeEspace[]> =>
  lireCommandes(base, `WHERE c.statut IN ('LIVREE','TERMINEE') AND to_char(c.livree_le AT TIME ZONE 'Africa/Dakar', 'YYYY-MM') = $1 ORDER BY c.livree_le DESC, c.id DESC`, [mois]);
/** Ce que les clients doivent encore sur toutes les commandes livrées, même celles des mois passés. */
const aEncaisser = async (base: Base): Promise<number> => somme(await lireCommandes(base, `WHERE c.statut = 'LIVREE'`), 'reste');

// « Guédiawaye » se trouve en tapant « guediawaye ». Le même nettoyage des deux côtés.
const net = (x: string): string => `translate(lower(${x}), 'àáâäãéèêëíîïóôöõúùûüçñ''’-', 'aaaaaeeeeiiioooouuuucn   ')`;

export const routesSuivi: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/aujourdhui', async (): Promise<Aujourdhui> => {
    const aujourdhui = jourDakar();
    const [ouvertes, aRegler, livrees, resteAEncaisser] = await Promise.all([
      // Celui qui attend depuis le plus longtemps est le premier.
      lireCommandes(base, `WHERE c.statut IN ('NOUVELLE','AVANCE_ATTENDUE','RESERVEE','CONFIRMEE') ORDER BY c.cree_le, c.id`),
      // Plus d'argent reçu que le total, moins ce qui est déjà réglé. Le compte exact est fait par `suivrePaiement`.
      lireCommandes(base, `WHERE (SELECT coalesce(sum(s.montant), 0) FROM encaissement s WHERE s.commande_id = c.id AND s.annule_le IS NULL) > (SELECT coalesce(sum(r.montant), 0) FROM reglement_client r WHERE r.commande_id = c.id)
        AND (c.statut = 'ANNULEE' OR (SELECT sum(s.montant) FROM encaissement s WHERE s.commande_id = c.id AND s.annule_le IS NULL) > c.prix_vente * c.quantite + c.livraison_client) ORDER BY coalesce(c.annulee_le, c.cree_le), c.id`),
      livreesEn(base, aujourdhui.slice(0, 7)), aEncaisser(base),
    ]);
    return {
      demandes: ouvertes.filter((c) => c.statut === 'NOUVELLE'),
      aConfirmer: ouvertes.filter((c) => c.statut === 'AVANCE_ATTENDUE' && !c.avanceManquante),
      // Sans date, une commande confirmée reste visible : elle ne doit pas être oubliée.
      aLivrer: ouvertes.filter((c) => c.statut === 'CONFIRMEE' && (!c.dateSouhaitee || c.dateSouhaitee <= aujourdhui)),
      aRegler: aRegler.filter((c) => c.aRegler > 0),
      enAttente: ouvertes.filter((c) => c.statut === 'RESERVEE' && ((c.arrivageLe !== null && c.arrivageLe <= aujourdhui) || (c.dateSouhaitee !== null && c.dateSouhaitee <= aujourdhui))),
      gagneCeMois: somme(livrees, 'marge'), resteAEncaisser,
    };
  });

  app.get<{ Querystring: { mois?: string } }>('/benefices', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { mois: { type: 'string', pattern: '^20\\d{2}-(0[1-9]|1[0-2])$' } } } } }, async (req): Promise<Benefices> => {
    const mois = req.query.mois ?? jourDakar().slice(0, 7);
    const [commandes, resteAEncaisser] = await Promise.all([livreesEn(base, mois), aEncaisser(base)]);
    const par = new Map<number, Benefices['parEleveur'][number]>();
    for (const c of commandes) partagerMarge(c.marge, c.parts).forEach((gagne, i) => {
      const p = c.parts[i]!;
      par.set(p.eleveurId, { eleveurId: p.eleveurId, nom: p.nomEleveur, zone: p.zone, gagne: gagne + (par.get(p.eleveurId)?.gagne ?? 0) });
    });
    return { mois, gagne: somme(commandes, 'marge'), poulets: somme(commandes, 'quantite'), resteAEncaisser, parEleveur: [...par.values()].sort((a, b) => b.gagne - a.gagne), commandes };
  });

  // Les commandes annulées restent dans l'historique du client, mais ne comptent pas dans ses totaux.
  app.get('/clients', async (): Promise<LesClients> => {
    const [clients, effaces] = await Promise.all([base.query<ClientEspace>(`SELECT cl.id, cl.nom, cl.telephone, cl.genre, cl.exemple,
    count(c.id) FILTER (WHERE c.statut <> 'ANNULEE')::int AS commandes, coalesce(sum(c.quantite) FILTER (WHERE c.statut <> 'ANNULEE'), 0)::int AS poulets,
    (array_agg(c.lieu ORDER BY c.cree_le DESC, c.id DESC))[1] AS lieu
    FROM client cl LEFT JOIN commande c ON c.client_id = cl.id WHERE cl.telephone IS NOT NULL GROUP BY cl.id ORDER BY max(c.cree_le) DESC NULLS LAST, cl.id DESC`),
    base.query<{ n: number }>('SELECT count(*)::int AS n FROM client WHERE telephone IS NULL')]);
    return { clients: clients.rows, effaces: effaces.rows[0]!.n };
  });

  // Les mêmes règles que « npm run effacer-client », pour un client de la liste.
  const numeroDe = async (id: string | number): Promise<string> => {
    const l = (await base.query<{ telephone: string | null }>('SELECT telephone FROM client WHERE id = $1', [id])).rows[0];
    if (!l) throw new Refus(404, 'Ce client n’existe plus.');
    if (!l.telephone) throw new Refus(409, 'Ce client est déjà effacé.');
    return l.telephone;
  };
  app.get<ParId>('/clients/:id/effacement', { schema: { params: parId } }, async (req): Promise<AEffacer> => preparerEffacement(base, await numeroDe(req.params.id)));
  app.post<ParId & { Body: { avisASupprimer: number[] } }>('/clients/:id/effacer', { schema: { params: parId, body: { type: 'object', additionalProperties: false, required: ['avisASupprimer'], properties: { avisASupprimer: { type: 'array', maxItems: 200, items: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } } } } },
    async (req): Promise<Fait> => { await effacerClient(base, await numeroDe(req.params.id), req.body.avisASupprimer); return { action: null }; });

  app.get<{ Querystring: { q: string } }>('/recherche', { schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: { type: 'string', maxLength: 80, pattern: '\\S' } } } } }, async (req): Promise<Trouvailles> => {
    const q = req.query.q.trim();
    // « 77 483 » trouve +221774836390. Trop court, un chiffre trouverait tout le monde.
    const chiffres = /^[\d\s+().-]+$/.test(q) ? q.replace(/\D/g, '').replace(/^00/, '') : '';
    const v = [q, chiffres.length >= 3 ? chiffres : null];
    const dans = (...champs: string[]): string => champs.map((x) => `strpos(${net(x)}, ${net('$1::text')}) > 0`).join(' OR ');
    const numero = (x: string): string => `($2::text IS NOT NULL AND strpos(${x}, $2::text) > 0)`;
    const [commandes, clients, eleveurs] = await Promise.all([
      base.query<Trouvailles['commandes'][number]>(`SELECT c.id, coalesce(c.nom_donne, cl.nom) AS nom, c.reference, c.statut FROM commande c JOIN client cl ON cl.id = c.client_id
        WHERE ${dans('c.reference', 'coalesce(c.nom_donne, cl.nom)', 'cl.nom', 'c.lieu')} OR ${numero('cl.telephone')} ORDER BY c.cree_le DESC, c.id DESC LIMIT 5`, v),
      base.query<Trouvailles['clients'][number]>(`SELECT cl.id, cl.nom, cl.telephone FROM client cl WHERE cl.telephone IS NOT NULL AND (${dans('cl.nom')} OR ${numero('cl.telephone')}) ORDER BY lower(cl.nom), cl.id LIMIT 4`, v),
      base.query<Trouvailles['eleveurs'][number]>(`SELECT e.id, e.nom, e.zone FROM eleveur e WHERE e.retire_le IS NULL AND (${dans('e.nom', 'e.zone')} OR ${numero(`coalesce(e.telephone, '')`)}) ORDER BY lower(e.nom), e.id LIMIT 4`, v),
    ]);
    return { commandes: commandes.rows, clients: clients.rows, eleveurs: eleveurs.rows };
  });
};
