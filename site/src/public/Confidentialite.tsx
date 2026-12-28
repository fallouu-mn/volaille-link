import { useState } from 'react';
import { VERSIONS } from '../../../partage/legal.ts';
import { useLangue } from '../langue.tsx';
import { Ecrire } from './Ecrire.tsx';
import { oublierClient } from './memoire.ts';
import { enVersion } from './mots.ts';
import { useTitre } from './titre.ts';

export function Confidentialite() {
  const { langue, t } = useLangue();
  const [fait, setFait] = useState(false);
  useTitre(t('p_confidentialite'));
  return (
    <>
    <div className="dtop"><div className="wrap"><h1>{t('p_confidentialite')}</h1><p className="prix-une">{enVersion(VERSIONS.confidentialite, t('version'), langue)}</p></div></div>
    <div className="vp"><div className="wrap">
      <p className="note">{t('vp_h')}</p>
      {t('vp').map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
      <div className="gestes"><button type="button" className="btn" onClick={() => { oublierClient(); setFait(true); }}>{t('vp_far')}</button><Ecrire /></div>
      <p role="status">{fait && t('vp_fait')}</p>
    </div></div>
    </>
  );
}
