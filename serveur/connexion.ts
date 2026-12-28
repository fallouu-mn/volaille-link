import { createHash, randomBytes } from 'node:crypto';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { normaliserNumero } from '../partage/metier.ts';
import { cleAdresse } from './adresse.ts';
import { transaction, type Base } from './base.ts';
import { Refus } from './refus.ts';
import { hacher, Occupe, refusMotDePasse, verifier } from './secret.ts';

const COOKIE = 'vl_session';
const JOURS = 30;
const ESSAIS = 5;
const empreinte = (jeton: string): string => createHash('sha256').update(jeton).digest('hex');
/** La session de cette demande, telle qu'elle est gardée dans la base. */
export const jetonEmpreinte = (req: FastifyRequest): string => empreinte(req.cookies[COOKIE] ?? '');
const options = (enLigne: boolean) => ({ path: '/', httpOnly: true, secure: enLigne, sameSite: 'lax' as const });
const poser = (rep: FastifyReply, jeton: string, enLigne: boolean): void => { void rep.setCookie(COOKIE, jeton, { ...options(enLigne), maxAge: JOURS * 86_400 }); };

/** Crée le compte de Babacar s'il n'y en a pas encore. Ensuite, .env ne sert plus : voir « npm run mot-de-passe ». */
export async function creerCompte(base: Base, telephone: string | undefined, motDePasse: string | undefined): Promise<boolean> {
  if ((await base.query('SELECT 1 FROM administrateur LIMIT 1')).rowCount) return false;
  const numero = normaliserNumero(telephone ?? '');
  if (!numero) throw new Error('ADMIN_TELEPHONE manque ou n’est pas un mobile sénégalais.');
  if (!motDePasse) throw new Error('Il manque ADMIN_MOT_DE_PASSE pour créer le compte de Babacar.');
  const refus = refusMotDePasse(motDePasse, numero);
  if (refus) throw new Error(`ADMIN_MOT_DE_PASSE refusé. ${refus}`);
  await base.query('INSERT INTO administrateur (telephone, mot_de_passe) VALUES ($1, $2) ON CONFLICT (telephone) DO NOTHING', [numero, await hacher(motDePasse)]);
  return true;
}

/** Change le mot de passe et ferme toutes les sessions, sauf `garder`. Renvoie le nombre de sessions fermées. */
export async function changerMotDePasse(base: Base, motDePasse: string, garder = ''): Promise<number> {
  const compte = (await base.query<{ id: number; telephone: string }>('SELECT id, telephone FROM administrateur LIMIT 1')).rows[0];
  if (!compte) throw new Error('Le compte n’existe pas encore. Démarrez d’abord le serveur.');
  const refus = refusMotDePasse(motDePasse, compte.telephone);
  if (refus) throw new Refus(400, refus);
  const nouveau = await hacher(motDePasse);
  return transaction(base, async (c) => {
    await c.query('UPDATE administrateur SET mot_de_passe = $1 WHERE id = $2', [nouveau, compte.id]);
    return (await c.query('DELETE FROM session WHERE administrateur_id = $1 AND empreinte <> $2', [compte.id, garder])).rowCount ?? 0;
  });
}

/** Vrai si le cookie correspond à une session encore ouverte. La prolonge au plus une fois par jour. */
export async function sessionOuverte(base: Base, cookies: Record<string, string | undefined>, rep: FastifyReply, enLigne: boolean): Promise<boolean> {
  const jeton = cookies[COOKIE];
  if (!jeton || jeton.length > 100) return false;
  const { rows } = await base.query<{ ancienne: boolean }>(
    `SELECT vue_le < now() - interval '1 day' AS ancienne FROM session WHERE empreinte = $1 AND vue_le > now() - make_interval(days => $2)`, [empreinte(jeton), JOURS]);
  if (!rows[0]) return false;
  if (rows[0].ancienne) {
    await base.query('UPDATE session SET vue_le = now() WHERE empreinte = $1', [empreinte(jeton)]);
    poser(rep, jeton, enLigne);
  }
  return true;
}

/** Compte l'essai AVANT de vérifier : des essais envoyés tous ensemble ne passent pas la limite. */
export async function essaiPermis(base: Base, adresse: string): Promise<boolean> {
  await base.query(`DELETE FROM essai_connexion WHERE dernier_le < now() - interval '15 minutes'`);
  const { rows } = await base.query<{ essais: number }>(
    `INSERT INTO essai_connexion AS e (adresse, essais) VALUES ($1, 1) ON CONFLICT (adresse) DO UPDATE
     SET essais = least(e.essais + 1, $2 + 1), dernier_le = CASE WHEN e.essais >= $2 THEN e.dernier_le ELSE now() END RETURNING essais`, [adresse, ESSAIS]);
  return rows[0]!.essais <= ESSAIS;
}

const corps = { type: 'object', required: ['telephone', 'motDePasse'], additionalProperties: false,
  properties: { telephone: { type: 'string', maxLength: 30 }, motDePasse: { type: 'string', maxLength: 200 } } };

export const routesConnexion: FastifyPluginAsync<{ base: Base; enLigne: boolean }> = async (app, { base, enLigne }) => {
  app.post<{ Body: { telephone: string; motDePasse: string } }>('/connexion', { schema: { body: corps } }, async (req, rep) => {
    const adresse = cleAdresse(req.ip);
    if (!(await essaiPermis(base, adresse))) return rep.code(429).send({ message: 'Trop d’essais. Réessayez dans 15 minutes.' });
    const compte = (await base.query<{ id: number; mot_de_passe: string }>('SELECT id, mot_de_passe FROM administrateur WHERE telephone = $1', [normaliserNumero(req.body.telephone) ?? ''])).rows[0];
    let bon: boolean;
    try { bon = await verifier(req.body.motDePasse, compte?.mot_de_passe); } catch (e) {
      if (!(e instanceof Occupe)) throw e;
      await base.query('UPDATE essai_connexion SET essais = greatest(essais - 1, 0) WHERE adresse = $1', [adresse]); // rien n'a été vérifié
      return rep.code(503).send({ message: 'Le serveur est occupé. Réessayez dans un moment.' });
    }
    if (!compte || !bon) return rep.code(401).send({ message: 'Numéro ou mot de passe incorrect.' });

    const jeton = randomBytes(32).toString('base64url');
    await transaction(base, async (c) => {
      await c.query('DELETE FROM essai_connexion WHERE adresse = $1', [adresse]);
      await c.query('DELETE FROM session WHERE vue_le < now() - make_interval(days => $1)', [JOURS]);
      await c.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, $2)', [empreinte(jeton), compte.id]);
    });
    poser(rep, jeton, enLigne);
    return { connecte: true };
  });

  app.post('/deconnexion', async (req, rep) => {
    await base.query('DELETE FROM session WHERE empreinte = $1', [empreinte(req.cookies[COOKIE] ?? '')]);
    void rep.clearCookie(COOKIE, options(enLigne));
    return { connecte: false };
  });

  // Changer le mot de passe depuis Réglages. L'ancien est demandé, avec la même limite d'essais que la connexion : un téléphone laissé ouvert ne suffit pas.
  app.post<{ Body: { actuel: string; nouveau: string } }>('/mot-de-passe', { schema: { body: { type: 'object', required: ['actuel', 'nouveau'], additionalProperties: false,
    properties: { actuel: { type: 'string', maxLength: 200 }, nouveau: { type: 'string', maxLength: 200 } } } } }, async (req, rep) => {
    const adresse = cleAdresse(req.ip), ici = empreinte(req.cookies[COOKIE] ?? '');
    if (!(await essaiPermis(base, adresse))) return rep.code(429).send({ message: 'Trop d’essais. Réessayez dans 15 minutes.' });
    const compte = (await base.query<{ telephone: string; mot_de_passe: string }>('SELECT a.telephone, a.mot_de_passe FROM administrateur a JOIN session s ON s.administrateur_id = a.id WHERE s.empreinte = $1', [ici])).rows[0];
    try {
      // Jamais 401 ici : l'espace croirait que la session est finie.
      if (!compte || !(await verifier(req.body.actuel, compte.mot_de_passe))) return rep.code(400).send({ message: 'Le mot de passe actuel n’est pas le bon.' });
      await base.query('DELETE FROM essai_connexion WHERE adresse = $1', [adresse]);
      return { fermees: await changerMotDePasse(base, req.body.nouveau, ici) };
    } catch (e) {
      if (!(e instanceof Occupe)) throw e;
      await base.query('UPDATE essai_connexion SET essais = greatest(essais - 1, 0) WHERE adresse = $1', [adresse]);
      return rep.code(503).send({ message: 'Le serveur est occupé. Réessayez dans un moment.' });
    }
  });

  app.get('/moi', async () => ({ connecte: true }));
};
