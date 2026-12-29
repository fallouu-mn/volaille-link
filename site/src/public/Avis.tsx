import './avis.css';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { Accueil } from '../../../partage/modeles.ts';
import { nomGenre } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Icone } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { ditGenre, dureeAvis, sansGuillemets } from './mots.ts';
import { calme, usePause } from './mouvement.ts';
import { Volaille } from './Volaille.tsx';

type LAvis = Accueil['avis'][number];

function Un({ avis: a, etat }: { avis: LAvis; etat: 'on' | 'off' | '' }) {
  const { langue } = useLangue();
  const qui = [!ditGenre(a) && nomGenre(a.genre, langue), a.zone].filter(Boolean).join(', '), texte = sansGuillemets(a.texte);
  return (
    <figure className={`un ${texte.length > 90 ? 'long ' : ''}${etat}`} aria-hidden={etat === 'on' ? undefined : true}>
      <blockquote>«&nbsp;{texte}&nbsp;»</blockquote>
      <figcaption>{a.nom && <b>{a.nom}</b>}{qui && <span>{qui}</span>}</figcaption>
    </figure>
  );
}

/** Un avis à la fois. Le poulet marche sur le fil, d'un nœud à l'autre ; quand il arrive, l'avis change. Un seul avis : rien ne défile. */
export function Avis() {
  const avis = useContenu().contenu?.accueil.avis;
  return avis?.length ? <LesAvis key={avis.map((a) => a.id).join()} avis={avis} /> : null;
}

function LesAvis({ avis }: { avis: readonly LAvis[] }) {
  const { t } = useLangue();
  const n = avis.length, fixe = calme(), bouge = n > 1 && !fixe;
  const partie = useRef<HTMLElement>(null), fil = useRef<SVGSVGElement>(null), trait = useRef<SVGPathElement>(null), marcheur = useRef<SVGGElement>(null);
  const [{ ici, avant, sens }, choisir] = useState({ ici: 0, avant: -1, sens: 1 }), [joue, setJoue] = useState(true), [large, setLarge] = useState(0);
  const avance = useRef(0), attend = useRef(false), prise = useRef<number | null>(null);
  usePause(partie);
  const aller = useCallback((i: number, s?: number) => { avance.current = 0; choisir((x) => { const v = (i + n) % n; return v === x.ici ? x : { ici: v, avant: x.ici, sens: s ?? (v > x.ici ? 1 : -1) }; }); }, [n]);

  useEffect(() => {
    const e = fil.current;
    if (!e) return;
    const veille = new ResizeObserver(() => setLarge(e.clientWidth));
    veille.observe(e);
    return () => veille.disconnect();
  }, []);

  // La place du poulet et du trait orange. Un seul avis, ou « réduire les animations » : il attend au milieu du fil.
  const poser = useCallback(() => {
    const p = trait.current, m = marcheur.current;
    if (!p || !m || !large) return;
    const long = p.getTotalLength(), q = bouge ? ((ici + avance.current) / n) * long : long / 2, a = p.getPointAtLength(q), b = p.getPointAtLength(Math.min(long, q + 3)), c = p.getPointAtLength(Math.max(0, q - 3));
    p.style.strokeDasharray = String(long); p.style.strokeDashoffset = String(bouge ? long - q : 0);
    m.setAttribute('transform', `translate(${Math.max(30, Math.min(large - 34, a.x))} ${a.y - 2}) rotate(${Math.atan2(b.y - c.y, b.x - c.x) * 57.3})`);
  }, [bouge, ici, large, n]);
  useEffect(poser, [poser]);

  useEffect(() => {
    if (!bouge || !joue) return;
    const duree = dureeAvis(avis[ici]!.texte);
    let image = 0, depuis = performance.now();
    const pas = (maintenant: number) => {
      const ecoule = Math.min(60, maintenant - depuis), e = partie.current;
      depuis = maintenant; image = requestAnimationFrame(pas);
      if (attend.current || e?.classList.contains('dort')) return;
      avance.current += ecoule / duree;
      if (avance.current >= 1) aller(ici + 1, 1); else poser();
    };
    // Hors de l'écran, plus aucune image n'est calculée.
    const veille = new IntersectionObserver((v) => { cancelAnimationFrame(image); if (v.at(-1)!.isIntersecting) { depuis = performance.now(); image = requestAnimationFrame(pas); } });
    veille.observe(partie.current!);
    return () => { veille.disconnect(); cancelAnimationFrame(image); };
  }, [aller, avis, bouge, ici, joue, poser]);

  const attendre = (oui: boolean) => { attend.current = oui; partie.current?.classList.toggle('attend', oui); };
  const lacher = (e: PointerEvent) => { if (prise.current === null) return; const d = e.clientX - prise.current; prise.current = null; if (e.pointerType !== 'mouse') attendre(false); if (Math.abs(d) > 45) aller(ici + (d < 0 ? 1 : -1), d < 0 ? 1 : -1); };
  const gestes = bouge ? {
    onPointerEnter: (e: PointerEvent) => { if (e.pointerType === 'mouse') attendre(true); }, onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') { prise.current = null; attendre(false); } },
    onPointerDown: (e: PointerEvent) => { prise.current = e.clientX; attendre(true); }, onPointerUp: lacher, onPointerCancel: () => { prise.current = null; attendre(false); },
  } : {};
  const touche = (e: KeyboardEvent) => { if (bouge && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); const s = e.key === 'ArrowRight' ? 1 : -1; aller(ici + s, s); } };
  const pas = large / n;
  let d = 'M0 86';
  for (let i = 0; i < n; i++) d += `Q${pas * i + pas / 2} ${i % 2 ? 66 : 106} ${pas * (i + 1)} 86`;
  return (
    <section className={`avis band${bouge ? '' : ' fixe'}${joue ? '' : ' arret'}`} ref={partie} aria-label={t('av_h')} aria-roledescription={bouge ? 'carousel' : undefined} onKeyDown={touche}><div className="wrap">
      <div className="h-av"><div><h2>{t('av_h')}</h2><p>{t('av_p')}</p></div>
        {bouge && <div className="cmd">
          <button type="button" aria-label={t('av_avant')} onClick={() => aller(ici - 1, -1)}><Icone nom="avant" epaisseur={2.6} /></button>
          <button type="button" aria-label={t(joue ? 'av_pause' : 'av_suite')} onClick={() => setJoue(!joue)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={joue ? 'M9 6v12M15 6v12' : 'M8 5l11 7-11 7z'} /></svg></button>
          <button type="button" aria-label={t('av_apres')} onClick={() => aller(ici + 1, 1)}><Icone nom="apres" epaisseur={2.6} /></button>
        </div>}</div>
      <div className="tour" style={{ '--de': `${sens * 70}px` } as CSSProperties} aria-live={joue ? undefined : 'polite'} {...gestes}>{avis.map((a, i) => <Un key={a.id} avis={a} etat={!bouge || i === ici ? 'on' : i === avant ? 'off' : ''} />)}</div>
      <svg className="corde" ref={fil} aria-hidden="true">{large > 0 && <>
        <path d={d} fill="none" stroke="#dbe8de" strokeWidth={5} strokeLinecap="round" /><path ref={trait} d={d} fill="none" stroke="var(--orange)" strokeWidth={5} strokeLinecap="round" />
        {bouge && avis.map((a, i) => <g key={a.id} className="noeud" onClick={() => aller(i)}><rect x={pas * i} y={50} width={pas} height={70} fill="transparent" /><circle cx={Math.min(large - 9, Math.max(9, pas * (i + 1)))} cy={86} r={8} fill="#fff" stroke="var(--orange)" strokeWidth={5} /></g>)}
        <g ref={marcheur}><g transform="scale(.42) translate(-98 -172)"><Volaille plumage="pays" marche /></g></g></>}</svg>
    </div></section>
  );
}
