import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Portrait, Question, Reperes } from './Babacar.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { Heure } from './Heure.tsx';
import { Colline } from './Scene.tsx';
import { useTitre } from './titre.ts';
import { PAGES } from '../../../partage/pages.ts';
import { Voix } from './Voix.tsx';

/** La page de Babacar. Comme sur l'accueil, sa photo et son vocal n'apparaissent que s'ils existent. */
export function Expert() {
  const { t } = useLangue();
  const accueil = useContenu().contenu?.accueil;
  useTitre(t('ap_h'), PAGES['/babacar'].titre);
  return (
    <>
      <div className="apropos">
        <div className="wrap">
          <h1>{t('ap_h')}</h1>
          <div className={accueil?.photoUrl ? 'parle visage' : 'parle'}>
            <div><p>{t('ap_p')}</p>{accueil && <Voix accueil={accueil} />}<Heure /><Ecrire />{accueil && <Question texte={t('ex_aide')} numero={accueil.whatsapp} />}</div>
            <Reperes />
            {accueil?.photoUrl && <Portrait url={accueil.photoUrl} />}
          </div>
        </div>
        <Colline />
      </div>
      {/* La réponse sur le paiement dépend des réglages : les questions attendent de les connaître. */}
      {accueil && <div className="band"><div className="wrap qr"><h2>{t('qr_h')}</h2><div>{t('qr').map(([q, r]) => <details key={q}><summary>{q}</summary><p>{remplir(r, { seuil: accueil.seuilAvance })}</p></details>)}</div></div></div>}
    </>
  );
}
