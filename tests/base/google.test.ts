import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { pageFiche } from '../../partage/pages.ts';
import { chercheurDePages } from '../../serveur/page.ts';
import { ouvrirEspace } from './espace.ts';

const { base, nouveauType, offre, demander, fermer } = await ouvrirEspace('google');
after(fermer);
// Sans mémoire, pour voir chaque changement tout de suite.
const chercher = chercheurDePages(base, { patience: 5000, memoire: 0 });

test('Google lit le nom du poulet, jamais un prix ni un éleveur ; une offre cachée ou retirée n’a plus de page pour lui', async () => {
  const t = await nouveauType(), o = await offre(t, 40), { nom } = (await base.query('SELECT nom_fr AS nom FROM type_poulet WHERE id = $1', [t])).rows[0];
  const page = await chercher(`/offre/${o}?x=1`);
  assert.deepEqual(page, { chemin: `/offre/${o}`, mots: pageFiche(nom) });
  assert.doesNotMatch(JSON.stringify(page), /3 ?000|3 ?500|Modou|Aïssatou|221/);
  await demander('PATCH', `/offres/${o}`, { visible: false });
  assert.equal(await chercher(`/offre/${o}`), null);
  assert.equal(await chercher('/offre/999999999'), null);
});
