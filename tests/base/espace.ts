import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import type { AjoutCommande, CommandeChangee, CommandeEspace, NouvelleCommande } from '../../partage/modeles.ts';
import { creerApp } from '../../serveur/app.ts';
import type { Base } from '../../serveur/base.ts';
import type { Notifications } from '../../serveur/notifications.ts';
import type { Cloudinary } from '../../serveur/photos.ts';
import { baseDeTest } from './preparer.ts';

/** Un espace vide avec trois éleveurs et une session ouverte, et de quoi passer des commandes en une ligne. */
export async function ouvrirEspace(partie: 'commandes' | 'suivi' | 'public' | 'limites' | 'effacement' | 'reservations' | 'arrivees' | 'reglages' | 'prevenir' | 'avis' | 'babacar' | 'fete' | 'notifications' | 'supprimer' | 'types' | 'lots' | 'google', cloudinary: Cloudinary | null = null, prevenir?: (base: Base) => Notifications) {
  const base = await baseDeTest(partie);
  const app = await creerApp(base, { cloudinary, ...(prevenir && { notifications: prevenir(base) }) });
  await base.query(`INSERT INTO administrateur (telephone, mot_de_passe) VALUES ('+221770001122', 'x')`);
  await base.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, 1)', [createHash('sha256').update('jeton').digest('hex')]);
  const eleveurs: number[] = [];
  let suivant = 0;
  /** Un numéro neuf à chaque appel. */
  const numero = (): string => `76 1${String(++suivant).padStart(6, '0')}`;

  const appeler = (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object) =>
    app.inject({ method, url: `/api/espace${url}`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, ...(payload && { payload }) });
  const demander = async (method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, payload?: object, attendu = 200) => {
    const r = await appeler(method, url, payload);
    assert.equal(r.statusCode, attendu, `${method} ${url} ${r.body}`);
    return r.json();
  };
  /** Chaque essai a son propre type : les stocks des autres essais ne s'y mélangent pas. */
  const nouveauType = async (): Promise<number> => (await demander('POST', '/types', { nomFr: `Type ${++suivant}` }, 201)).id;
  const offre = async (typeId: number, stock: number, plus: object = {}): Promise<number> => (await demander('POST', '/offres', { typeId, eleveurId: eleveurs[0], stock, prixEleveur: 3000, prixVente: 3500, ...plus }, 201)).offre.id;
  const saisie = (typeId: number | null, quantite: number, plus: Partial<AjoutCommande> = {}): AjoutCommande => ({ typeId, quantite, pretACuire: true, nom: 'Client Essai', telephone: numero(), genre: 'RESTAURANT', lieu: 'Almadies, Dakar', dateSouhaitee: null, origine: 'TELEPHONE', ...plus });
  const commander = async (typeId: number | null, quantite: number, plus: Partial<AjoutCommande> = {}): Promise<CommandeEspace> => (await demander('POST', '/commandes', saisie(typeId, quantite, plus), 201)).commande;
  const agir = (c: CommandeEspace, quoi: string, corps: object = {}, attendu = 200): Promise<CommandeChangee> => demander('POST', `/commandes/${c.id}/${quoi}`, { version: c.version, ...corps }, attendu);
  const changer = async (c: CommandeEspace, corps: object, attendu = 200): Promise<CommandeEspace> => (await demander('PATCH', `/commandes/${c.id}`, corps, attendu)).commande;
  const relire = async (c: CommandeEspace): Promise<CommandeEspace> => (await demander('GET', `/commandes/${c.id}`)).commande;
  const stock = async (id: number): Promise<number> => (await base.query('SELECT stock FROM offre WHERE id = $1', [id])).rows[0].stock;
  const mouvements = async (id: number): Promise<[number, string][]> => (await base.query('SELECT variation, motif FROM mouvement_stock WHERE offre_id = $1 ORDER BY id', [id])).rows.map((m) => [m.variation, m.motif]);
  const annuler = (action: number | null, attendu = 200) => demander('POST', `/actions/${action}/annuler`, undefined, attendu);
  const payer = (c: CommandeEspace, montant: number, attendu = 200) => agir(c, 'encaisser', { montant, moyen: 'WAVE' }, attendu);
  for (const nom of ['Modou', 'Fatou', 'Ibrahima']) eleveurs.push((await demander('POST', '/eleveurs', { nom, zone: 'Keur Massar' }, 201)).id);
  /** Un envoi depuis le site public. `ip` : l'adresse du téléphone. */
  const surLeSite = (url: string, payload: object, ip = '41.82.0.1') => app.inject({ method: 'POST', url: `/api/public${url}`, payload, remoteAddress: ip, headers: { origin: 'http://localhost:5173' } });
  const envoi = (offreId: number | null, quantite: number, plus: Partial<NouvelleCommande> = {}): NouvelleCommande => ({ offreId, typeId: null, quantite, pretACuire: true, nom: 'Restaurant Essai', telephone: numero(), genre: 'RESTAURANT', lieu: 'Almadies, Dakar', dateSouhaitee: null, occasion: null, langue: 'fr', cle: randomUUID(), site: '', ...plus });
  const fermer = async () => { await app.close(); await base.end(); };
  return { base, app, eleveurs, appeler, demander, nouveauType, offre, saisie, commander, agir, changer, relire, stock, mouvements, annuler, payer, surLeSite, envoi, numero, fermer };
}
