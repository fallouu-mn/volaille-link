import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { CommandeCreee, CommandeEspace, OffreEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, demander, nouveauType, offre, agir, changer, payer, stock, surLeSite, envoi, numero, fermer } = await ouvrirEspace('public');
after(fermer);
const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));
const passer = async (e: ReturnType<typeof envoi>, attendu = 201): Promise<CommandeCreee> => { const r = await surLeSite('/commandes', e); assert.equal(r.statusCode, attendu, r.body); return r.json(); };
const trouver = async (reference: string): Promise<CommandeEspace> => (await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === reference);

test('une commande du site apparaît chez Babacar, avec le message prêt, et ne retire rien du stock', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  const r = await passer(envoi(o, 50, { telephone: '33 823 45 67', dateSouhaitee: dans(3) }));
  const c = await trouver(r.reference);
  assert.deepEqual([c.origine, c.statut, c.quantite, c.telephone, c.nom, c.region, c.prixVente, c.parts.map((p) => [p.offreId, p.quantite])], ['SITE', 'NOUVELLE', 50, '+221338234567', 'Restaurant Essai', 'DAKAR', 3500, [[o, 50]]]);
  assert.equal(await stock(o), 100);
  assert.match(r.message, new RegExp(`Demande : ${r.reference}\\n.*50 × Type \\d+, prêts à cuire`));
  assert.match(r.message, /Restaurant Essai \(restaurant\)[\s\S]*gratuite[\s\S]*moitié du prix/);
  assert.equal(r.lienWhatsApp, `https://wa.me/221774836390?text=${encodeURIComponent(r.message)}`);
  assert.doesNotMatch(r.message, /3 ?500|3 ?000|Modou/);
});

test('numéros : mobile, fixe et étranger acceptés, les autres refusés sans rien enregistrer', async () => {
  const o = await offre(await nouveauType(), 100);
  for (const [saisi, garde] of [['77-483-63-91', '+221774836391'], ['+33 (0)6 12 34 56 78', '+33612345678'], ['00 221 33 800 11 22', '+221338001122']] as const)
    assert.equal((await trouver((await passer(envoi(o, 1, { telephone: saisi }))).reference)).telephone, garde);
  const avant = (await base.query('SELECT count(*) AS n FROM commande')).rows[0].n;
  for (const telephone of ['0612345678', 'abc', '']) await passer(envoi(o, 1, { telephone }), 400);
  assert.equal((await base.query('SELECT count(*) AS n FROM commande')).rows[0].n, avant);
});

test('le même envoi reçu deux fois, même en même temps, ne crée qu’une commande', async () => {
  const o = await offre(await nouveauType(), 100), e = envoi(o, 4);
  const l = await Promise.all([passer(e), passer(e), passer(e)]);
  assert.equal(new Set(l.map((r) => r.reference)).size, 1);
  assert.deepEqual(l[1], l[0]);
  assert.equal((await base.query('SELECT count(*) AS n FROM commande WHERE cle_envoi = $1', [e.cle])).rows[0].n, 1);
  assert.notEqual((await passer({ ...e, cle: randomUUID() })).reference, l[0]!.reference, 'un nouvel envoi est une nouvelle commande');
});

test('demande sans offre choisie : avec un type choisi, puis « Babacar me conseille »', async () => {
  const t = await nouveauType(), nom = (await demander('GET', '/types')).find((x: { id: number }) => x.id === t).nomFr;
  const choisi = await passer(envoi(null, 200, { typeId: t, pretACuire: false })), c = await trouver(choisi.reference);
  assert.deepEqual([c.typeId, c.nomType, c.quantite], [t, nom, 200]);
  assert.match(choisi.message, new RegExp(`Produit : 200 × ${nom}, vivants\n[\\s\\S]*Date : à voir ensemble`));
  assert.doesNotMatch(choisi.message, /conseillez/);
  const conseil = await passer(envoi(null, 200, { dateSouhaitee: dans(3) })), d = await trouver(conseil.reference);
  assert.deepEqual([d.typeId, d.nomType, d.origine], [null, null, 'SITE']);
  assert.match(conseil.message, /Produit : 200 poulets, prêts à cuire\nType : conseillez-moi\n/);
  assert.doesNotMatch(conseil.message, /à voir ensemble/);
  await passer(envoi(null, 200, { typeId: 999_999 }), 400);
  // Avec une offre, le type est toujours celui de l'offre. Une petite demande sans date n'ajoute rien.
  const o = await offre(await nouveauType(), 30), e = await passer(envoi(o, 1, { typeId: t }));
  assert.notEqual((await trouver(e.reference)).typeId, t);
  assert.match(e.message, /1 × Type \d+, prêt à cuire\n/);
  assert.doesNotMatch(e.message, /à voir ensemble|conseillez/);
});

test('une commande de 1 poulet et une de 5, avec ou sans occasion, jusqu’au message WhatsApp', async () => {
  const o = await offre(await nouveauType(), 100);
  const un = await passer(envoi(o, 1, { pretACuire: false, genre: 'PARTICULIER', nom: 'Awa' })), cinq = await passer(envoi(o, 5, { occasion: 'ANNIVERSAIRE' })), wo = await passer(envoi(o, 2, { occasion: 'FAMILLE', langue: 'wo' }));
  assert.match(un.message, /Produit : 1 × Type \d+, vivant\nZone/);
  assert.doesNotMatch(un.message, /Occasion|null/);
  assert.match(cinq.message, /Produit : 5 × Type \d+, prêts à cuire\nOccasion : anniversaire\nZone/);
  assert.match(wo.message, /\nNgir : reeru njaboot\n/);
  for (const r of [un, cinq, wo]) assert.equal(new URL(r.lienWhatsApp).searchParams.get('text'), r.message);
  assert.deepEqual((await Promise.all([un, cinq, wo].map((r) => trouver(r.reference)))).map((c) => [c.quantite, c.occasion]), [[1, null], [5, 'ANNIVERSAIRE'], [2, 'FAMILLE']]);
  // Une occasion inconnue est refusée, et Babacar ne voit que celles du site.
  assert.equal((await surLeSite('/commandes', { ...envoi(o, 5), occasion: 'KORITE' })).statusCode, 400);
});

test('demande sans offre choisie : sans offre, plus que tout le stock, et en wolof', async () => {
  const r = await passer(envoi(null, 5000, { langue: 'wo', lieu: 'Thiès', pretACuire: false }));
  const c = await trouver(r.reference);
  assert.deepEqual([c.typeId, c.parts, c.region], [null, [], 'AUTRE_REGION']);
  assert.match(r.message, /5000 ginaar, buy dund\nXeetu ginaar : digal ma\n[\s\S]*dañuy fay[\s\S]*Kañ : dinanu ko waxtaan/);
});

test('1, 2, 49, 50 et 300 poulets, avec ou sans stock : le même chemin chez Babacar, l’avance seulement à partir de 50', async () => {
  const demandes = [1, 2, 49, 50, 300], vues: unknown[] = [];
  // Sans offre choisie : comme quand le site n'a aucun poulet à montrer.
  for (const n of demandes) {
    const r = await passer(envoi(null, n)), c = await trouver(r.reference);
    assert.match(r.message, new RegExp(`Produit : ${n} ${n > 1 ? 'poulets, prêts' : 'poulet, prêt'} à cuire\nType : conseillez-moi\n`));
    assert.equal(/moitié du prix/.test(r.message), n >= 50, `${n} : l’avance dans le message`);
    // Il choisit le type, le prix et où prendre les poulets, puis accepte et livre.
    const t = await nouveauType(), o = await offre(t, n);
    const pret = await changer(c, { typeId: t, prixVente: 3500, parts: [{ offreId: o, quantite: n }] });
    let acceptee = (await agir(pret, 'accepter')).commande;
    // La seule différence, voulue : à partir de 50, l'avance d'abord, les poulets ensuite.
    assert.deepEqual([acceptee.statut, await stock(o)], n >= 50 ? ['AVANCE_ATTENDUE', n] : ['CONFIRMEE', 0], `${n} : l’avance`);
    if (n >= 50) acceptee = (await payer(acceptee, (n * 3500) / 2)).commande;
    assert.equal(await stock(o), 0);
    const { commande: fin } = await agir(acceptee, 'livrer');
    vues.push([c.origine, c.statut, c.typeId, c.parts, pret.statut, acceptee.statut, fin.statut]);
  }
  for (const v of vues) assert.deepEqual(v, vues[0]);
  // Avec une offre choisie dans la liste.
  const o = await offre(await nouveauType(), 1000), etats: unknown[] = [];
  for (const n of demandes) {
    const r = await passer(envoi(o, n)), c = await trouver(r.reference);
    assert.equal(/moitié du prix/.test(r.message), n >= 50);
    assert.equal((await agir(c, 'accepter')).commande.statut, n >= 50 ? 'AVANCE_ATTENDUE' : 'CONFIRMEE');
    etats.push([c.origine, c.statut, c.parts.length]);
  }
  for (const v of etats) assert.deepEqual(v, etats[0]);
});

test('un numéro déjà connu : le message garde ce que le client vient d’écrire, et rien de l’ancienne fiche', async () => {
  const type = await nouveauType(), id = await offre(type, 40), premier = envoi(id, 2, { genre: 'HOTEL', nom: 'Hôtel Ancien' });
  await surLeSite('/commandes', premier);
  const { message } = (await surLeSite('/commandes', envoi(id, 3, { telephone: premier.telephone, genre: 'PARTICULIER', nom: 'Awa' }))).json();
  assert.match(message, /Nom : Awa \(pour la maison\)/);
  assert.doesNotMatch(message, /hôtel/i);
});

test('un arrivage réservé ne prend rien dans le stock du jour, et Babacar voit combien sont demandés', async () => {
  const t = await nouveauType(), present = await offre(t, 500), arrivage = await offre(t, 400, { disponibleLe: dans(10), prixVente: 3900 });
  const demandes = async (): Promise<number> => ((await demander('GET', '/offres')) as OffreEspace[]).find((o) => o.id === arrivage)!.demandes;
  assert.equal(await demandes(), 0);
  const r = await passer(envoi(arrivage, 120));
  assert.match(r.message, new RegExp(`Arrivage du : ${dans(10).split('-').reverse().join('/')}`));
  let c = await trouver(r.reference);
  assert.deepEqual([c.parts, c.prixVente, c.arrivageLe, await demandes()], [[], 3900, dans(10), 120]);
  c = await changer(c, { quantite: 150 });
  assert.deepEqual([c.parts, await demandes()], [[], 150], 'changer le nombre ne prend toujours rien aujourd’hui');
  c = await changer(c, { parts: [{ offreId: present, quantite: 50 }] });
  assert.equal(await demandes(), 100, 'les poulets trouvés ailleurs ne sont plus attendus');
  await passer(envoi(arrivage, 350));
  assert.equal(await demandes(), 450, 'plus que l’arrivage : Babacar doit le voir');
  await agir(c, 'annuler');
  assert.equal(await demandes(), 350);
  await demander('POST', `/offres/${arrivage}/arriver`, { stock: 380 });
  assert.equal(await demandes(), 0, 'arrivé : c’est maintenant un stock ordinaire');
});

test('une offre cachée, passée ou inconnue ne se commande pas', async () => {
  const t = await nouveauType(), cachee = await offre(t, 10), passee = await offre(t, 10, { disponibleLe: dans(2) });
  await demander('PATCH', `/offres/${cachee}`, { visible: false });
  await base.query('UPDATE offre SET disponible_le = $2 WHERE id = $1', [passee, dans(-1)]);
  for (const id of [cachee, passee, 999_999]) await passer(envoi(id, 1), 404);
});

test('une demande mal remplie est refusée : piège à robots, date passée, champ en trop', async () => {
  const o = await offre(await nouveauType(), 10), e = envoi(o, 1);
  for (const faux of [{ site: 'http://robot' }, { dateSouhaitee: dans(-1) }, { dateSouhaitee: '2027-02-31' }, { quantite: 0 }, { nom: '  ' }, { lieu: '' }, { langue: 'en' }, { cle: 'x' }, { prixVente: 1 }]) await passer({ ...e, ...faux } as typeof e, 400);
  assert.equal((await app.inject({ method: 'POST', url: '/api/public/commandes', payload: e, headers: { origin: 'https://pirate.example' } })).statusCode, 403);
});

test('« Prévenez-moi » : une demande par numéro, seulement si l’offre est épuisée', async () => {
  const o = await offre(await nouveauType(), 5), tel = numero(), demande = { nom: 'Awa', telephone: tel, langue: 'wo', site: '' };
  assert.equal((await surLeSite(`/offres/${o}/attentes`, demande)).statusCode, 409);
  await demander('POST', `/offres/${o}/stock`, { stock: 0 });
  for (const nom of ['Awa', 'Awa S.']) assert.equal((await surLeSite(`/offres/${o}/attentes`, { ...demande, nom })).statusCode, 201);
  assert.deepEqual((await base.query('SELECT nom, langue, prevenu_le FROM attente_retour WHERE offre_id = $1', [o])).rows, [{ nom: 'Awa S.', langue: 'wo', prevenu_le: null }]);
  assert.equal((await surLeSite('/offres/999999/attentes', demande)).statusCode, 404);
});
