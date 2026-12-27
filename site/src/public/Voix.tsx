import { useRef, useState } from 'react';
import { useLangue } from '../langue.tsx';

const ONDE = [0.3, 0.6, 0.9, 0.5, 0.75, 0.35, 0.8, 0.55, 0.3];
/** Le message vocal de Babacar. Il ne part jamais tout seul, et n'est téléchargé qu'à l'appui. */
export function Voix({ url }: { url: string }) {
  const { t } = useLangue();
  const son = useRef<HTMLAudioElement>(null);
  const [joue, setJoue] = useState(false);
  const appuyer = () => { const a = son.current; if (!a) return; if (a.paused) a.play().catch(() => setJoue(false)); else a.pause(); };
  return (
    <div className="voix">
      <button type="button" className={joue ? 'joue' : undefined} onClick={appuyer} aria-label={joue ? t('a_pause') : undefined}>
        <span><svg viewBox="0 0 24 24" fill="#210c00" aria-hidden="true"><path d={joue ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 4.5v15l13-7.5z'} /></svg></span>
        <span>{t('ecouter')}</span><span className="onde" aria-hidden="true">{ONDE.map((h, i) => <i key={i} style={{ transform: `scaleY(${h})` }} />)}</span>
      </button>
      <p>{t('voix_note')}</p>
      <audio ref={son} src={url} preload="none" onPlay={() => setJoue(true)} onPause={() => setJoue(false)} onEnded={() => setJoue(false)} />
    </div>
  );
}
