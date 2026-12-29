import type { FastifyPluginAsync } from 'fastify';
import { tant } from '../partage/accords.ts';
import { aVerifier, jourDakar, poulets, type Region } from '../partage/metier.ts';
import type { AbonnementTelephone, EtatNotifications } from '../partage/modeles.ts';
import type { Base } from './base.ts';
import { jetonEmpreinte } from './connexion.ts';
import { abonnementPermis, pousser, type Resultat, type Vapid } from './push.ts';
import { Refus } from './refus.ts';

/** Ce qui s'affiche sur le téléphone, même verrouillé. `sujet` : une nouvelle notification du même sujet remplace l'ancienne. `ou` : la page ouverte quand on la touche. */
export interface Message { titre: string; texte: string; sujet: string; ou: string }

// Ni nom, ni numéro, ni prix, ni lieu exact : n'importe qui peut lire un téléphone posé sur une table.
export const messageDemande = (c: { id: number; quantite: number; type: string | null; region: Region }): Message => ({
  titre: 'Nouvelle demande', texte: `${c.type ? tant(c.quantite, c.type) : `${poulets(c.quantite)}, type à conseiller`}, ${c.region === 'DAKAR' ? 'à livrer à Dakar' : 'à livrer hors de Dakar'}.`, sujet: `commande-${c.id}`, ou: `/espace/commandes?commande=${c.id}` });
export const messageAttente = (o: { offreId: number; type: string; zone: string }): Message => ({ titre: 'Un client attend des poulets', texte: `${o.type}, ${o.zone} : prévenez-le quand ils reviennent.`, sujet: `attente-${o.offreId}`, ou: '/espace/stocks' });
export const messageRappel = (n: number): Message => ({ titre: 'Bonjour Babacar', texte: n > 1 ? `${n} stocks à vérifier ce matin.` : 'Un stock à vérifier ce matin.', sujet: 'rappel', ou: '/espace?verifier=1' });
const messageEssai: Message = { titre: 'Ça marche', texte: 'Les notifications de Volaille Link arrivent sur cet appareil.', sujet: 'essai', ou: '/espace/reglages' };

const JOUR = 86_400, HEURE = 3_600_000;
/** Au-delà, on oublie les plus anciens : Babacar n'a pas tant d'appareils. */
const APPAREILS = 10;
/** Un serveur qui se réveille en retard rattrape le rappel, mais pas l'après-midi. */
const RATTRAPAGE = 3 * HEURE;

const enMinutes = (h: string): number => { const [a, b] = h.split(':').map(Number) as [number, number]; return a * 60 + b; };
/** Le moment du rappel ce jour-là. L'heure de Dakar est l'heure universelle, toute l'année. */
const rappelDuJour = (rappelA: string, quand: number): number => Date.parse(`${jourDakar(new Date(quand))}T00:00:00Z`) + enMinutes(rappelA) * 60_000;
/** Dans combien de temps vient le prochain rappel : aujourd'hui s'il est encore devant, sinon demain. */
export const avantRappel = (rappelA: string, quand: number): number => { const t = rappelDuJour(rappelA, quand); return (t > quand ? t : t + 24 * HEURE) - quand; };
/** Au démarrage : l'heure est-elle passée depuis peu ? */
export const aRattraper = (rappelA: string, quand: number): boolean => { const retard = quand - rappelDuJour(rappelA, quand); return retard >= 0 && retard <= RATTRAPAGE; };

export interface Notifications {
  cle: string | null;
  nouvelleDemande: (commandeId: number) => void; nouvelleAttente: (offreId: number) => void;
  /** Envoie le rappel d'aujourd'hui, une seule fois par jour, même si deux serveurs tournent en même temps. */
  rappeler: () => Promise<boolean>;
  /** Au démarrage, et quand l'heure change dans Réglages. */
  programmer: (demarrage?: boolean) => Promise<void>;
  essayer: (adresse: string) => Promise<Resultat | null>;
  /** Attend les envois en cours : au moment d'arrêter le serveur, et dans les tests. */
  finir: () => Promise<void>; arreter: () => void;
}

/** Tout passe après la réponse au client, et rien n'en sort : une notification ratée n'empêche jamais une commande. */
export function creerNotifications(base: Base, vapid: Vapid | null, options: { vers?: typeof fetch; reessai?: number } = {}): Notifications {
  const enCours = new Set<Promise<unknown>>();
  let minuteur: NodeJS.Timeout | undefined, arrete = false;
  // Seulement la nature de la panne : jamais l'adresse d'un téléphone, ni le message.
  const enFond = (quoi: string, travail: () => Promise<unknown>): void => {
    if (!vapid || arrete) return;
    const t: Promise<unknown> = travail().catch((e: Error) => console.error(`Notification (${quoi}) impossible :`, e.message)).finally(() => enCours.delete(t));
    enCours.add(t);
  };

  const envoyer = async (a: AbonnementTelephone, m: Message, garder: number): Promise<Resultat> => {
    let r = await pousser(a, JSON.stringify(m), garder, vapid!, options.vers);
    if (r === 'panne') { await new Promise((ok) => setTimeout(ok, options.reessai ?? 5000)); r = await pousser(a, JSON.stringify(m), garder, vapid!, options.vers); }
    if (r === 'fini') await base.query('DELETE FROM abonnement_notification WHERE adresse = $1', [a.adresse]);
    if (r === 'refus') console.error('Notification refusée par le service : vérifiez les clés VAPID.');
    return r;
  };
  const abonnes = async (adresse?: string): Promise<AbonnementTelephone[]> => (await base.query<AbonnementTelephone>('SELECT adresse, cle, secret FROM abonnement_notification WHERE $1::text IS NULL OR adresse = $1', [adresse ?? null])).rows;
  const aTous = async (m: Message, garder: number): Promise<void> => { await Promise.all((await abonnes()).map((a) => envoyer(a, m, garder))); };

  const rappeler = async (): Promise<boolean> => {
    if (!vapid) return false;
    const { rowCount } = await base.query('UPDATE reglage SET rappel_envoye_le = $1 WHERE rappel_envoye_le IS DISTINCT FROM $1', [jourDakar()]);
    if (!rowCount) return false;
    const { rows } = await base.query<Parameters<typeof aVerifier>[0]>(`SELECT disponible_le AS "disponibleLe", stock_verifie_le AS "stockVerifieLe", compte_le AS "compteLe", stock FROM offre WHERE retire_le IS NULL`);
    const n = rows.filter((o) => aVerifier({ ...o, stockVerifieLe: new Date(o.stockVerifieLe).toISOString() })).length;
    if (n) await aTous(messageRappel(n), 4 * 3600);
    return n > 0;
  };
  const lireHeure = async (): Promise<string> => (await base.query<{ h: string }>(`SELECT to_char(rappel_a, 'HH24:MI') AS h FROM reglage`)).rows[0]!.h;
  const attendre = (heure: string): void => {
    clearTimeout(minuteur);
    if (arrete) return;
    // Une minuterie, pas une tournée : la base peut dormir entre-temps. Une demi-seconde de plus : elle ne part jamais trop tôt.
    minuteur = setTimeout(() => { enFond('rappel', rappeler); void programmer(); }, avantRappel(heure, Date.now()) + 500).unref();
  };
  const programmer = async (demarrage = false): Promise<void> => {
    if (!vapid || arrete) return;
    try {
      const heure = await lireHeure();
      if (demarrage && aRattraper(heure, Date.now())) enFond('rappel', rappeler);
      attendre(heure);
    } catch (e) {
      console.error('Rappel du matin pas programmé, nouvel essai dans dix minutes :', (e as Error).message);
      clearTimeout(minuteur);
      if (!arrete) minuteur = setTimeout(() => { void programmer(demarrage); }, 600_000).unref();
    }
  };

  return {
    cle: vapid?.publique ?? null, rappeler, programmer,
    nouvelleDemande: (id) => enFond('demande', async () => {
      const c = (await base.query<Parameters<typeof messageDemande>[0]>('SELECT c.id, c.quantite, t.nom_fr AS type, c.region FROM commande c LEFT JOIN type_poulet t ON t.id = c.type_id WHERE c.id = $1', [id])).rows[0];
      if (c) await aTous(messageDemande(c), JOUR);
    }),
    nouvelleAttente: (offreId) => enFond('attente', async () => {
      const o = (await base.query<Parameters<typeof messageAttente>[0]>('SELECT o.id AS "offreId", t.nom_fr AS type, e.zone FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id WHERE o.id = $1', [offreId])).rows[0];
      if (o) await aTous(messageAttente(o), JOUR);
    }),
    essayer: async (adresse) => { const [a] = await abonnes(adresse); return a && vapid ? envoyer(a, messageEssai, 300) : null; },
    finir: async () => { while (enCours.size) await Promise.all(enCours); },
    arreter: () => { arrete = true; clearTimeout(minuteur); },
  };
}

const adresse = { type: 'string', maxLength: 700 };
const ABONNEMENT = { type: 'object', additionalProperties: false, required: ['adresse', 'cle', 'secret'], properties: { adresse, cle: { type: 'string', maxLength: 200 }, secret: { type: 'string', maxLength: 100 } } };
const UNE = { type: 'object', additionalProperties: false, required: ['adresse'], properties: { adresse } };

export const routesNotifications: FastifyPluginAsync<{ base: Base; notifications: Notifications }> = async (app, { base, notifications }) => {
  app.get('/notifications', async (): Promise<EtatNotifications> => (await base.query<EtatNotifications>('SELECT count(*)::int AS appareils FROM abonnement_notification')).rows[0]!);

  // L'abonnement suit la session : un appareil déconnecté, ou un mot de passe changé, et le téléphone ne reçoit plus rien.
  app.post<{ Body: AbonnementTelephone }>('/notifications', { schema: { body: ABONNEMENT } }, async (req, rep) => {
    if (!notifications.cle) throw new Refus(409, 'Les notifications ne sont pas encore réglées sur le serveur.');
    if (!abonnementPermis(req.body)) throw new Refus(400, 'Ce navigateur n’est pas reconnu. Essayez avec Chrome ou Safari.');
    await base.query(`INSERT INTO abonnement_notification (adresse, cle, secret, session) VALUES ($1, $2, $3, $4)
      ON CONFLICT (adresse) DO UPDATE SET cle = excluded.cle, secret = excluded.secret, session = excluded.session, cree_le = now()`, [req.body.adresse, req.body.cle, req.body.secret, jetonEmpreinte(req)]);
    await base.query('DELETE FROM abonnement_notification WHERE id NOT IN (SELECT id FROM abonnement_notification ORDER BY cree_le DESC, id DESC LIMIT $1)', [APPAREILS]);
    return rep.code(201).send({ enregistre: true });
  });
  app.delete<{ Body: { adresse: string } }>('/notifications', { schema: { body: UNE } }, async (req) => {
    await base.query('DELETE FROM abonnement_notification WHERE adresse = $1', [req.body.adresse]);
    return { enregistre: false };
  });
  app.post<{ Body: { adresse: string } }>('/notifications/essai', { schema: { body: UNE } }, async (req) => {
    const r = await notifications.essayer(req.body.adresse);
    if (r === null || r === 'fini') throw new Refus(409, 'Cet appareil n’est plus enregistré. Coupez les notifications, puis activez-les de nouveau.');
    if (r !== 'parti') throw new Refus(502, r === 'refus' ? 'Le service de notifications a refusé l’essai. Les clés du serveur sont à vérifier.' : 'Le service de notifications ne répond pas. Réessayez dans un moment.');
    return { parti: true };
  });
};
