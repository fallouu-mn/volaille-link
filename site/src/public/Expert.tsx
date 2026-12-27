import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Reperes } from './Babacar.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { useTitre } from './titre.ts';

export function Expert() {
  const { t } = useLangue();
  const accueil = useContenu().contenu?.accueil;
  useTitre(t('ap_h'));
  return (
    <>
      <div className="apropos band"><div className="wrap"><h1>{t('ap_h')}</h1><p>{t('ap_p')}</p><Reperes /><Ecrire /></div></div>
      {/* La réponse sur le paiement dépend des réglages : les questions attendent de les connaître. */}
      {accueil && <div className="band"><div className="wrap qr"><h2>{t('qr_h')}</h2><div>{t('qr').map(([q, r]) => <details key={q}><summary>{q}</summary><p>{remplir(r, { seuil: accueil.seuilAvance })}</p></details>)}</div></div></div>}
    </>
  );
}
