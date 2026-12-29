import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { devinerRegion, francs, NOMS_STATUT, STATUTS, type Statut } from '../partage/metier.ts';
import type { AjoutCommande, ChangementCommande, CommandeChangee, CommandeEspace, DetailCommande, ListeCommandes, Moyen, OffreEspace, OffrePossible } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { confirmer, creerCommande, deplacer, ecrireParts, lireCommande, lireCommandes, passer, photographier, POSSIBLES, proposer, verifierDate, verifierPassage } from './commandes.ts';
import { OFFRES_ESPACE } from './espace-offres.ts';
import { parId, Refus, type ParId } from './refus.ts';
import { accepter, avanceComplete, completer, momentRecu, nePlusGarder, reduire, servir, suivreArrivage } from './reservations.ts';

const LIMITE = 200;
const id = { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const montant = (minimum: number) => ({ type: 'integer', minimum, maximum: 1_000_000_000 });
const prix = { type: 'integer', minimum: 1, maximum: 10_000_000 };
const quantite = { type: 'integer', minimum: 1, maximum: 100_000 };
const texte = (maxLength: number) => ({ type: 'string', maxLength, pattern: '\\S' });
const jour = { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const corps = (required: string[], properties: object) => ({ type: 'object', additionalProperties: false, required, properties });
const version = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };

const parts = { type: 'array', maxItems: 50, items: corps(['offreId', 'quantite'], { offreId: id, quantite: { ...quantite, minimum: 0 } }) };

const NOUVELLE = corps(['typeId', 'quantite', 'pretACuire', 'nom', 'telephone', 'genre', 'lieu', 'dateSouhaitee', 'origine'], {
  typeId: { ...id, type: ['integer', 'null'] }, quantite, pretACuire: { type: 'boolean' }, nom: texte(120), telephone: { type: 'string', maxLength: 40 },
  genre: { enum: ['PARTICULIER', 'RESTAURANT', 'HOTEL', 'TRAITEUR'] }, lieu: texte(160), dateSouhaitee: jour, origine: { enum: ['TELEPHONE', 'VISITE'] } });
const CHANGEMENT = { ...corps([], { quantite, typeId: id, pretACuire: { type: 'boolean' }, lieu: texte(160), region: { enum: ['DAKAR', 'AUTRE_REGION'] }, dateSouhaitee: jour,
  prixVente: prix, livraisonClient: montant(0), livraisonOfferte: { type: 'boolean' }, fraisTransport: montant(0),
  parts }), minProperties: 1 };

type Avec<T = object> = { Body: { version: number } & T };

export const routesCommandes: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  /** Verrouille la commande, la change, puis note de quoi revenir en arrière. `vue` : la version que Babacar avait sous les yeux. */
  const changer = (commandeId: number, vue: number | null, travail: (c: pg.PoolClient, commande: CommandeEspace) => Promise<string | null | void>): Promise<CommandeChangee> => unParUn(base, async (c) => {
    const [avant] = await photographier(c, [commandeId]);
    if (!avant) throw new Refus(404, 'Cette commande n’existe plus.');
    if (vue !== null && avant.commande.version !== vue) throw new Refus(409, 'Cette commande vient de changer. Regardez-la, puis recommencez.');
    const probleme = (await travail(c, (await lireCommande(c, commandeId))!)) ?? null;
    await c.query('UPDATE commande SET version = version + 1 WHERE id = $1', [commandeId]);
    const [apres] = await photographier(c, [commandeId]);
    for (const arrivage of new Set([avant.commande.reservee_sur_id, apres!.commande.reservee_sur_id])) if (arrivage) await suivreArrivage(c, arrivage);
    const action = await noter(c, 'COMMANDE', commandeId, avant, apres);
    return { action, commande: (await lireCommande(c, commandeId))!, probleme };
  });
  /** Une action simple : `POST /commandes/12/livrer` avec la version vue. `libres` : ce qu'on peut ne pas envoyer. */
  const action = <T = object>(nom: string, champs: Record<string, object>, travail: (c: pg.PoolClient, commande: CommandeEspace, b: T) => Promise<string | null | void>, libres: Record<string, object> = {}): void => {
    app.post<ParId & Avec<T>>(`/commandes/:id/${nom}`, { schema: { params: parId, body: corps(['version', ...Object.keys(champs)], { version, ...champs, ...libres }) } },
      async (req) => {
        const b = req.body as { version: number } & T;
        return changer(Number(req.params.id), b.version, (c, commande) => travail(c, commande, b));
      });
  };

  app.get<{ Querystring: { statut?: Statut; client?: string } }>('/commandes', { schema: { querystring: corps([], { statut: { enum: STATUTS }, client: parId.properties.id }) } }, async (req): Promise<ListeCommandes> => {
    const { statut = null, client = null } = req.query;
    const [commandes, lignes] = await Promise.all([
      lireCommandes(base, `WHERE ($1::text IS NULL OR c.statut = $1) AND ($2::bigint IS NULL OR c.client_id = $2) ORDER BY c.cree_le DESC, c.id DESC LIMIT ${LIMITE}`, [statut, client]),
      base.query<{ statut: Statut; n: number }>('SELECT statut, count(*) AS n FROM commande WHERE $1::bigint IS NULL OR client_id = $1 GROUP BY statut', [client]),
    ]);
    const comptes = Object.fromEntries(STATUTS.map((s) => [s, lignes.rows.find((l) => l.statut === s)?.n ?? 0])) as Record<Statut, number>;
    return { commandes, comptes, total: statut ? comptes[statut] : Object.values(comptes).reduce((t, n) => t + n, 0) };
  });

  app.post<{ Body: AjoutCommande }>('/commandes', { schema: { body: NOUVELLE } }, async (req, rep) => rep.code(201).send(await unParUn(base, async (c): Promise<CommandeChangee> => {
    const { origine, ...s } = req.body;
    const { id: commandeId, nouveauClient } = await creerCommande(c, { ...s, offreId: null, langue: 'fr' }, origine);
    return { action: await noter(c, 'AJOUT_COMMANDE', commandeId, { nouveauClient }, { version: 0 }), commande: (await lireCommande(c, commandeId))!, probleme: null };
  })));

  app.get<ParId>('/commandes/:id', { schema: { params: parId } }, async (req): Promise<DetailCommande> => {
    const commande = await lireCommande(base, Number(req.params.id));
    if (!commande) throw new Refus(404, 'Cette commande n’existe plus.');
    const offres = (await base.query<OffrePossible>(`SELECT o.id AS "offreId", o.type_id AS "typeId", t.nom_fr AS "nomType", o.poids, e.nom AS "nomEleveur", e.zone, o.stock, o.prix_eleveur AS "prixEleveur", o.prix_vente AS "prixVente"
      FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id WHERE (${POSSIBLES}) OR o.id = ANY($2::bigint[])
      ORDER BY (o.type_id = $3::bigint) DESC NULLS LAST, o.prix_eleveur, o.id`, [commande.exemple, commande.parts.map((p) => p.offreId), commande.typeId])).rows;
    const arrivage = (await base.query<OffreEspace>(`${OFFRES_ESPACE} JOIN commande c ON c.offre_demandee_id = o.id AND c.type_id = o.type_id
      WHERE c.id = $1 AND o.retire_le IS NULL AND o.disponible_le IS NOT NULL AND (c.reservee_sur_id IS NOT NULL OR c.statut = 'NOUVELLE')`, [commande.id])).rows[0] ?? null;
    return { commande, offres, arrivage };
  });

  // Nouvelle : tout se corrige. Avance attendue : le prix est promis au client, seules les parts changent encore.
  app.patch<ParId & { Body: ChangementCommande }>('/commandes/:id', { schema: { params: parId, body: CHANGEMENT } }, async (req) => changer(Number(req.params.id), null, async (c, commande) => {
    const d = req.body;
    const seulementParts = Object.keys(d).every((k) => k === 'parts');
    if (commande.statut === 'AVANCE_ATTENDUE' && !seulementParts) throw new Refus(409, commande.recu ? 'Une somme est déjà reçue : annulez cette commande et créez-en une autre.' : 'Rouvrez d’abord la commande pour la corriger.');
    if (commande.statut !== 'NOUVELLE' && commande.statut !== 'AVANCE_ATTENDUE') throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : elle ne se change plus.`);
    if (commande.reserveeSurId) throw new Refus(409, 'Les poulets de cette réservation sont gardés sur son arrivage.');
    if (seulementParts) { await ecrireParts(c, commande, d.parts!); return; }

    const voulu = { quantite: d.quantite ?? commande.quantite, typeId: d.typeId ?? commande.typeId };
    const autreType = voulu.typeId !== commande.typeId;
    if (autreType && !(await c.query('SELECT 1 FROM type_poulet WHERE id = $1 AND retire_le IS NULL', [voulu.typeId])).rowCount) throw new Refus(400, 'Choisissez un type de poulet.');
    if (d.dateSouhaitee && d.dateSouhaitee !== commande.dateSouhaitee) verifierDate(d.dateSouhaitee);
    const lieu = d.lieu?.trim() ?? commande.lieu;
    const region = d.region ?? (lieu === commande.lieu ? commande.region : devinerRegion(lieu));
    if (d.livraisonOfferte && d.livraisonClient) throw new Refus(400, 'Mettez un montant ou choisissez « Offerte », pas les deux.');
    const offerte = region !== 'DAKAR' && (d.livraisonOfferte ?? (d.livraisonClient ? false : commande.livraisonOfferte));
    const livraison = region === 'DAKAR' || offerte ? 0 : d.livraisonClient ?? commande.livraisonClient;

    // Le nombre ou le type change : les parts sont refaites. L'avance suit toute seule, elle est calculée à la lecture.
    let prixVente = d.prixVente ?? commande.prixVente;
    let parts = d.parts;
    if (!parts && (autreType || voulu.quantite !== commande.quantite)) {
      const offreId = (await c.query<{ o: number | null }>('SELECT offre_demandee_id AS o FROM commande WHERE id = $1', [commande.id])).rows[0]!.o;
      const p = await proposer(c, { ...voulu, offreId, poids: autreType ? null : commande.poids, exemple: commande.exemple }, true);
      parts = p.parts;
      // Le prix d'un type ne vaut pas pour un autre.
      if (d.prixVente === undefined && (autreType || prixVente === null)) prixVente = p.prix;
    }
    await c.query(`UPDATE commande SET quantite = $2, type_id = $3, pret_a_cuire = $4, lieu = $5, region = $6, date_souhaitee = $7, prix_vente = $8, livraison_client = $9, livraison_offerte = $10, frais_transport = $11, poids = CASE WHEN $12 THEN NULL ELSE poids END WHERE id = $1`,
      [commande.id, voulu.quantite, voulu.typeId, d.pretACuire ?? commande.pretACuire, lieu, region, d.dateSouhaitee === undefined ? commande.dateSouhaitee : d.dateSouhaitee, prixVente, livraison, offerte, d.fraisTransport ?? commande.fraisTransport, autreType]);
    if (parts) await ecrireParts(c, commande, parts);
  }));

  action('repartir', {}, async (c, commande) => {
    if (commande.statut !== 'NOUVELLE' && commande.statut !== 'AVANCE_ATTENDUE') throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : elle ne se change plus.`);
    if (commande.reserveeSurId) throw new Refus(409, 'Les poulets de cette réservation sont gardés sur son arrivage.');
    if (commande.typeId === null) throw new Refus(400, 'Choisissez d’abord le type de poulet, avec « Modifier ».');
    const { parts, prix: propose } = await proposer(c, { ...commande, offreId: null }, false);
    if (!parts.length) throw new Refus(409, 'Aucun poulet disponible pour le moment.');
    await ecrireParts(c, commande, parts);
    if (commande.prixVente === null && propose) await c.query('UPDATE commande SET prix_vente = $2 WHERE id = $1', [commande.id, propose]);
  });

  action('accepter', {}, accepter);

  // Seulement après une avance complète qui n'a pas pu confirmer la commande, faute de poulets.
  action('confirmer', {}, async (c, commande) => {
    if (commande.statut !== 'AVANCE_ATTENDUE') throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : ce n’est plus possible.`);
    if (commande.avanceManquante) throw new Refus(409, `Il manque encore ${francs(commande.avanceManquante)} d’avance.`);
    const probleme = await confirmer(c, commande);
    if (probleme) throw new Refus(409, probleme);
  });

  action('rouvrir', {}, async (c, commande) => {
    if (commande.recu) throw new Refus(409, 'Une somme est déjà reçue : annulez cette commande et créez-en une autre.');
    await passer(c, commande, 'NOUVELLE');
    // Une demande pas encore acceptée ne garde rien sur l'arrivage.
    if (commande.reserveeSurId) await ecrireParts(c, commande, []);
  });

  // « jour » : quand l'argent a été reçu. Sans lui, c'est maintenant.
  action<{ montant: number; moyen: Moyen; jour?: string }>('encaisser', { montant: montant(1), moyen: { enum: ['ESPECES', 'WAVE', 'ORANGE_MONEY', 'MIXX', 'CARTE', 'CHEQUE'] } }, async (c, commande, b) => {
    if (!['AVANCE_ATTENDUE', 'RESERVEE', 'CONFIRMEE', 'LIVREE'].includes(commande.statut)) throw new Refus(409, commande.statut === 'NOUVELLE' ? 'Le client doit d’abord accepter le prix.' : `Cette commande est « ${NOMS_STATUT[commande.statut]} » : il n’y a rien à encaisser.`);
    if (b.montant > commande.reste) throw new Refus(400, commande.reste ? `C’est trop : il reste ${francs(commande.reste)} à payer.` : 'Cette commande est déjà payée.');
    await c.query('INSERT INTO encaissement (commande_id, montant, nature, moyen, recu_le) VALUES ($1, $2, $3, $4, $5)', [commande.id, b.montant, commande.statut === 'LIVREE' ? 'SOLDE' : 'AVANCE', b.moyen, momentRecu(b.jour)]);
    if (commande.statut === 'LIVREE' && b.montant === commande.reste) await passer(c, commande, 'TERMINEE');
    // L'argent est reçu : il reste noté même si les poulets manquent.
    if (commande.statut === 'AVANCE_ATTENDUE' && b.montant >= commande.avanceManquante) return avanceComplete(c, commande);
    return null;
  }, { jour: { ...jour, type: 'string' } });

  // Une erreur découverte plus tard. La somme reste dans l'historique, barrée. Le stock ne bouge pas.
  app.post<{ Params: { id: string; somme: string } } & Avec<{ raison: string }>>('/commandes/:id/sommes/:somme/barrer', { schema: {
    params: { type: 'object', required: ['id', 'somme'], properties: { id: parId.properties.id, somme: parId.properties.id } }, body: corps(['version', 'raison'], { version, raison: texte(120) }) } },
  async (req) => changer(Number(req.params.id), req.body.version, async (c, commande) => {
    const s = commande.sommes.find((x) => x.id === Number(req.params.somme));
    if (!s) throw new Refus(404, 'Cette somme n’existe pas dans cette commande.');
    if (s.barreeLe) throw new Refus(409, 'Cette somme est déjà barrée.');
    if (commande.statut === 'ANNULEE' && commande.reglements.length) throw new Refus(409, 'L’argent est déjà réglé avec le client : les sommes ne changent plus.');
    await c.query('UPDATE encaissement SET annule_le = now(), raison = $2 WHERE id = $1', [s.id, req.body.raison.trim()]);
    const { reste, avanceManquante } = (await lireCommande(c, commande.id))!;
    if (commande.statut === 'TERMINEE' && reste) await passer(c, commande, 'LIVREE');
    // L'avance n'est plus complète. Les poulets restent gardés : Babacar décide s'il attend encore.
    if (commande.statut === 'RESERVEE' && avanceManquante) await passer(c, commande, 'AVANCE_ATTENDUE');
  }));

  // Le transport, demandé à la livraison quand il n'était pas noté. Il change seulement le bénéfice, jamais ce que le client paie.
  action<{ fraisTransport?: number }>('livrer', {}, async (c, commande, b) => {
    verifierPassage(commande, 'LIVREE');
    if (commande.statut !== 'CONFIRMEE') throw new Refus(409, 'Seule une commande confirmée peut être livrée.');
    await c.query(`UPDATE commande SET statut = 'LIVREE', livree_le = now(), frais_transport = coalesce($2, frais_transport) WHERE id = $1`, [commande.id, b.fraisTransport ?? null]);
    if (!commande.reste) await passer(c, { ...commande, statut: 'LIVREE' }, 'TERMINEE');
  }, { fraisTransport: montant(0) });

  action('annuler', {}, async (c, commande) => {
    const pris = commande.statut === 'CONFIRMEE';
    await passer(c, commande, 'ANNULEE');
    await c.query('UPDATE commande SET annulee_le = now() WHERE id = $1', [commande.id]);
    if (pris) await deplacer(c, commande.id, commande.parts, 1);
  });

  // « C'est réglé » : l'argent est rendu, ou gardé d'accord avec le client. La note le dit, si Babacar l'écrit.
  action<{ note?: string }>('regler', {}, async (c, commande, b) => {
    if (!commande.aRegler) throw new Refus(409, 'Il n’y a rien à régler avec ce client pour cette commande.');
    await c.query('INSERT INTO reglement_client (commande_id, montant, note) VALUES ($1, $2, $3)', [commande.id, commande.aRegler, b.note?.trim() || null]);
  }, { note: { type: 'string', maxLength: 120 } });

  // Une réservation dont l'arrivage est compté : c'est Babacar qui choisit. « Annuler » et « encaisser » sont les autres choix.
  const relire = (c: pg.PoolClient, commande: CommandeEspace) => async (): Promise<CommandeEspace> => (await lireCommande(c, commande.id))!;
  action('servir', {}, servir);
  action<{ quantite: number }>('reduire', { quantite }, (c, commande, b) => reduire(c, commande, b.quantite, relire(c, commande)));
  action<{ parts: { offreId: number; quantite: number }[] }>('completer', { parts }, (c, commande, b) => completer(c, commande, b.parts, relire(c, commande)));
  action('attendre', {}, nePlusGarder);
};
