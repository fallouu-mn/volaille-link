import { useId, useRef, useState } from 'react';
import type { Accueil } from '../../../partage/modeles.ts';
import { useLangue } from '../langue.tsx';

const ONDE = [0.3, 0.6, 0.9, 0.5, 0.75, 0.35, 0.8, 0.55, 0.3];
/** Le message vocal de Babacar, avec les mêmes mots écrits à côté. Il ne part jamais tout seul, et n'est téléchargé qu'à l'appui. */
export function Voix({ accueil: a }: { accueil: Accueil }) {
  const { langue, t } = useLangue();
  const id = useId();
  const son = useRef<HTMLAudioElement>(null);
  const [joue, setJoue] = useState(false);
  const appuyer = () => { const s = son.current; if (!s) return; if (s.paused) s.play().catch(() => setJoue(false)); else s.pause(); };
  // Ses mots en wolof manquent encore : le texte français s'affiche, et le site le dit.
  const sansWolof = !a.vocalTexteWo, dit = langue === 'wo' && !sansWolof ? a.vocalTexteWo : a.vocalTexteFr;
  if (!a.vocalUrl) return null;
  return (
    <div className="voix">
      <button type="button" className={joue ? 'joue' : undefined} onClick={appuyer} aria-label={joue ? t('a_pause') : undefined} aria-describedby={id}>
        <span><svg viewBox="0 0 24 24" fill="#210c00" aria-hidden="true"><path d={joue ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4.5v15l13-7.5z'} /></svg></span>
        <span>{t('ecouter')}</span><span className="onde" aria-hidden="true">{ONDE.map((h, i) => <i key={i} style={{ transform: `scaleY(${h})` }} />)}</span>
      </button>
      <div className="mots">
        {a.visageUrl && <img src={a.visageUrl} alt="" width="56" height="56" loading="lazy" />}
        <p id={id}><b>{t('voix_dit')}</b> <span lang={langue === 'wo' && sansWolof ? 'fr' : undefined}>{dit}</span>{sansWolof && <small lang="fr">En français</small>}</p>
      </div>
      <audio ref={son} src={a.vocalUrl} preload="none" onPlay={() => setJoue(true)} onPause={() => setJoue(false)} onEnded={() => setJoue(false)} />
    </div>
  );
}
