import { useState } from 'react';
import { useLangue } from '../langue.tsx';

/** Les places encore vides du message. Aucun clavier n'écrit ces trois signes. */
export const TROU = '\uE000', TROU_LIEU = '\uE001', TROU_NUMERO = '\uE002';

const sujet = (ligne: string, i: number): string => (ligne.includes(' : ') ? ligne.slice(0, ligne.indexOf(' : ')) : ligne || `blanc${i}`);

/**
 * Le message WhatsApp, mot pour mot, qui se remplit pendant que le client choisit. La ligne touchée s'éclaire un instant.
 * Il vient après le bouton : sur téléphone, il s'allonge sans déplacer un champ. Il n'est annoncé à personne pendant la frappe : un lecteur d'écran le lit quand on y va.
 */
export function Lettre({ message, neuf }: { message: string; neuf?: string }) {
  const { t } = useLangue();
  const lignes = message.split('\n');
  const [depart] = useState(() => new Map(lignes.map((l, i) => [sujet(l, i), l])));
  return (
    <section className="lettre" aria-labelledby="lettre-t">
      <h3 id="lettre-t">{t('lettre_h')}</h3>
      <p className="bulle">
        {lignes.map((l, i) => {
          const s = sujet(l, i), trou = /[\uE000-\uE002]/.exec(l);
          return (
            <span className={(neuf && l.includes(neuf)) || depart.get(s) !== l ? 'dit neuve' : 'dit'} key={`${s}|${l}`}>
              {/* Sans lieu, on ne sait pas encore si la livraison est gratuite : la suite de la ligne attend. */}
              {trou ? <>{l.slice(0, trou.index)}{trou[0] === TROU_NUMERO ? <i>{t('lettre_n')}</i> : <i className="trou"><span className="cache">{t('lettre_v')}</span></i>}{trou[0] !== TROU_LIEU && l.slice(trou.index + 1)}</> : l}{'\n'}
            </span>
          );
        })}
      </p>
    </section>
  );
}
