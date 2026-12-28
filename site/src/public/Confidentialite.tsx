import { useState } from 'react';
import { useLangue } from '../langue.tsx';
import { Ecrire } from './Ecrire.tsx';
import { oublierClient } from './memoire.ts';
import { useTitre } from './titre.ts';

export function Confidentialite() {
  const { t } = useLangue();
  const [fait, setFait] = useState(false);
  useTitre(t('vp_h'));
  return (
    <>
    <div className="dtop"><div className="wrap"><h1>{t('vp_h')}</h1></div></div>
    <div className="vp"><div className="wrap">
      {t('vp').map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}
      <div className="gestes"><button type="button" className="btn" onClick={() => { oublierClient(); setFait(true); }}>{t('vp_far')}</button><Ecrire /></div>
      <p role="status">{fait && t('vp_fait')}</p>
    </div></div>
    </>
  );
}
