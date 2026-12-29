import type { FastifyPluginAsync } from 'fastify';
import { enCours, jourDeFete, rappelFete } from '../partage/fetes.ts';
import { barres, bilan, bornes, classer, jourDakar, messageReste, PERIODES, periodeAvant, plusJours, type Bornes, type Comptee, type Langue, type Periode } from '../partage/metier.ts';
import type { AEffacer, Aujourdhui, Benefices, ClientEspace, CommandeEspace, Dette, Fait, LesClients, Trouvailles } from '../partage/modeles.ts';
import type { Base } from './base.ts';
import { lireCommandes } from './commandes.ts';
import { LIRE as LIRE_FETES } from './espace-fete.ts';
import { effacerClient, preparerEffacement } from './effacement.ts';
import { parId, Refus, type ParId } from './refus.ts';

// Une commande compte à partir de sa livraison, le jour de cette livraison à Dakar.
const JOUR = (x: string): string => `(${x} AT TIME ZONE 'Africa/Dakar')::date`;
type Livree = CommandeEspace & Comptee;
const livrees = async (base: Base, { du, au }: Bornes): Promise<Livree[]> =>
  (await lireCommandes(base, `WHERE c.statut IN ('LIVREE','TERMINEE') AND ${JOUR('c.livree_le')} BETWEEN $1 AND $2 ORDER BY c.livree_le DESC, c.id DESC`, [du, au])).map((c) => ({ ...c, jour: jourDakar(new Date(c.livreeLe!)) }));
const dans = <T extends Comptee>(l: readonly T[], { du, au }: Bornes): T[] => l.filter((c) => c.jour >= du && c.jour <= au);
const plusTot = (a: string, b: string): string => (a < b ? a : b);

/** Ce que les clients doivent encore sur toutes les commandes livrées, même celles des mois passés. La plus ancienne d'abord. */
async function lireDettes(base: Base): Promise<{ resteAEncaisser: number; dettes: Dette[] }> {
  const [commandes, langues] = await Promise.all([lireCommandes(base, `WHERE c.statut = 'LIVREE' ORDER BY c.livree_le, c.id`), base.query<{ id: number; langue: Langue }>(`SELECT id, langue FROM commande WHERE statut = 'LIVREE'`)]);
  const langue = new Map(langues.rows.map((l) => [l.id, l.langue]));
  const dettes = commandes.filter((c) => c.reste > 0).map((c): Dette => ({ id: c.id, nom: c.nom, telephone: c.telephone, reste: c.reste, livreeLe: c.livreeLe!, message: messageReste(c.nom, c.reference, c.quantite, jourDakar(new Date(c.livreeLe!)), c.reste, langue.get(c.id) ?? 'fr') }));
  return { resteAEncaisser: dettes.reduce((t, d) => t + d.reste, 0), dettes };
}
/** « Poulet de chair et Coquelet » : les types vraiment livrés, le plus nombreux d'abord. */
const types = (c: Pick<CommandeEspace, 'parts'>): string => [...new Set(c.parts.map((p) => p.nomType))].join(' et ');

// « Guédiawaye » se trouve en tapant « guediawaye ». Le même nettoyage des deux côtés.
const net = (x: string): string => `translate(lower(${x}), 'àáâäãéèêëíîïóôöõúùûüçñ''’-', 'aaaaaeeeeiiioooouuuucn   ')`;

export const routesSuivi: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/aujourdhui', async (): Promise<Aujourdhui> => {
    const aujourdhui = jourDakar(), mois = bornes('mois', aujourdhui), semaine = { du: plusJours(aujourdhui, -6), au: aujourdhui }, avant = { du: plusJours(aujourdhui, -13), au: plusJours(aujourdhui, -7) };
    const [ouvertes, aRegler, vendues, dettes, fetes] = await Promise.all([
      // Celui qui attend depuis le plus longtemps est le premier.
      lireCommandes(base, `WHERE c.statut IN ('NOUVELLE','AVANCE_ATTENDUE','RESERVEE','CONFIRMEE') ORDER BY c.cree_le, c.id`),
      // Plus d'argent reçu que le total, moins ce qui est déjà réglé. Le compte exact est fait par `suivrePaiement`.
      lireCommandes(base, `WHERE (SELECT coalesce(sum(s.montant), 0) FROM encaissement s WHERE s.commande_id = c.id AND s.annule_le IS NULL) > (SELECT coalesce(sum(r.montant), 0) FROM reglement_client r WHERE r.commande_id = c.id)
        AND (c.statut = 'ANNULEE' OR (SELECT sum(s.montant) FROM encaissement s WHERE s.commande_id = c.id AND s.annule_le IS NULL) > c.prix_vente * c.quantite + c.livraison_client) ORDER BY coalesce(c.annulee_le, c.cree_le), c.id`),
      livrees(base, { du: plusTot(mois.du, avant.du), au: aujourdhui }), lireDettes(base), base.query<Parameters<typeof rappelFete>[0]>(LIRE_FETES),
    ]);
    const ceMois = bilan(dans(vendues, mois)), reserves = new Map<number, Aujourdhui['reserves'][number]>();
    for (const c of ouvertes) if (c.statut === 'CONFIRMEE') for (const p of c.parts) reserves.set(p.typeId, { typeId: p.typeId, nomType: p.nomType, quantite: p.quantite + (reserves.get(p.typeId)?.quantite ?? 0) });
    const activee = fetes.rows.find((f) => enCours(f, aujourdhui));
    const rappels = fetes.rows.flatMap((f) => { const quoi = rappelFete(f, aujourdhui); return quoi ? [{ code: f.code, nomFr: f.nomFr, jour: jourDeFete(f.code, f.jour, aujourdhui)!, quoi }] : []; });
    return {
      fetes: rappels.sort((a, b) => a.quoi.localeCompare(b.quoi) || a.jour.localeCompare(b.jour)), feteActive: activee ? { code: activee.code, nomFr: activee.nomFr } : null,
      demandes: ouvertes.filter((c) => c.statut === 'NOUVELLE'),
      aConfirmer: ouvertes.filter((c) => c.statut === 'AVANCE_ATTENDUE' && !c.avanceManquante),
      // Sans date, une commande confirmée reste visible : elle ne doit pas être oubliée.
      aLivrer: ouvertes.filter((c) => c.statut === 'CONFIRMEE' && (!c.dateSouhaitee || c.dateSouhaitee <= aujourdhui)),
      aRegler: aRegler.filter((c) => c.aRegler > 0),
      enAttente: ouvertes.filter((c) => c.statut === 'RESERVEE' && ((c.arrivageLe !== null && c.arrivageLe <= aujourdhui) || (c.dateSouhaitee !== null && c.dateSouhaitee <= aujourdhui))),
      gagneCeMois: ceMois.gagne, pouletsCeMois: ceMois.poulets, semaine: barres('semaine', semaine, vendues), gagneAvant: bilan(dans(vendues, avant)).gagne, ...dettes, reserves: [...reserves.values()],
    };
  });

  const jour = { type: 'string', pattern: '^20\\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$' };
  app.get<{ Querystring: { periode?: Periode; jour?: string } }>('/benefices', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { periode: { enum: PERIODES }, jour } } } }, async (req): Promise<Benefices> => {
    const aujourdhui = jourDakar(), periode = req.query.periode ?? 'mois', demande = plusTot(req.query.jour ?? aujourdhui, aujourdhui);
    if (demande !== jourDakar(new Date(demande))) throw new Refus(400, 'Cette date n’existe pas.');
    const ici = bornes(periode, demande), avant = periodeAvant(periode, demande, aujourdhui), dessin = periode === 'jour' ? bornes('semaine', demande) : ici;
    const [lues, dettes, recu, premiere] = await Promise.all([livrees(base, { du: plusTot(avant.du, dessin.du), au: dessin.au }), lireDettes(base),
      base.query<Benefices['recu'][number]>(`SELECT moyen, sum(montant)::bigint AS montant FROM encaissement WHERE annule_le IS NULL AND ${JOUR('recu_le')} BETWEEN $1 AND $2 GROUP BY moyen ORDER BY 2 DESC, 1`, [ici.du, ici.au]),
      base.query<{ jour: string | null }>(`SELECT min(${JOUR('livree_le')}) AS jour FROM commande WHERE statut IN ('LIVREE','TERMINEE')`)]);
    const l = dans(lues, ici);
    return {
      periode, bornes: ici, bilan: bilan(l), premiere: premiere.rows[0]!.jour, avant: { ...avant, gagne: bilan(dans(lues, avant)).gagne }, barres: barres(periode, dessin, lues),
      classement: { poulets: classer('poulets', l), eleveurs: classer('eleveurs', l), clients: classer('clients', l) }, recu: recu.rows, ...dettes,
      commandes: l.map((c) => ({ id: c.id, reference: c.reference, jour: c.jour, nom: c.nom, nomType: types(c), quantite: c.quantite, vente: c.total, eleveurs: c.coutEleveurs, transport: c.fraisTransport, gagne: c.marge })),
    };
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
