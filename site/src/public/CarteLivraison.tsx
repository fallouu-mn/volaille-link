import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useLangue } from '../langue.tsx';
import type { Region } from './fond.ts';
import type { Geo, Vue } from './geo.ts';
import { economise, useVu } from './mouvement.ts';

/** `attente` : pas encore là. `bouton` : la carte attend qu'on la demande. `seule` ou `demandee` : elle s'ouvre. `dessin` : elle n'est pas venue, on n'en parle pas. */
type Suite = 'attente' | 'bouton' | 'seule' | 'demandee' | 'dessin';
/** Le service a quelques secondes. Quand le client l'a demandée sur un réseau lent, on lui laisse plus de temps. */
const PATIENCE = { seule: 7000, demandee: 25000 };

/** Du point de Dakar à la région choisie : un trait qui s'arrondit vers le haut, comme lancé. */
const trait = ([x, y]: readonly [number, number], [u, v]: readonly [number, number]): string => { const long = Math.hypot(u - x, v - y); return `M${x} ${y}Q${(x + u) / 2} ${Math.min(y, v) - long * 0.28} ${u} ${v}`; };

/** La carte dessinée, puis la vraie par-dessus quand elle est prête. Si elle ne vient pas, le dessin reste. */
export function CarteLivraison() {
  const { langue, t } = useLangue();
  const cadre = useRef<HTMLDivElement>(null), boite = useRef<HTMLDivElement>(null);
  const pres = useVu(cadre, '500px 0px'), vu = useVu(cadre, '0px 0px -25% 0px');
  const [regions, setRegions] = useState<Region[]>([]);
  const [suite, setSuite] = useState<Suite>('attente');
  const [geo, setGeo] = useState<Geo | null>(null);
  const [vue, setVue] = useState<Vue | null>('pays');
  // Le client dit où il est : un trait part de Dakar, et la réponse s'affiche à l'arrivée.
  const [choisie, setChoisie] = useState('');
  const dessin = useRef<SVGSVGElement>(null), couche = useRef<SVGSVGElement>(null), reponse = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (!pres) return;
    const arret = new AbortController();
    // Sans la carte, le texte dit déjà tout : une panne ici ne dérange personne.
    fetch('/images/regions-senegal.json', { signal: arret.signal }).then((r) => (r.ok ? r.json() : [])).then((r: Region[]) => { setRegions(r); if (r.length) setSuite(economise() ? 'bouton' : 'seule'); }).catch(() => {});
    return () => arret.abort();
  }, [pres]);

  useEffect(() => {
    if (suite !== 'seule' && suite !== 'demandee') return;
    const arret = new AbortController(), rater = () => { if (!arret.signal.aborted) setSuite(suite === 'demandee' ? 'bouton' : 'dessin'); };
    const minuterie = setTimeout(rater, PATIENCE[suite]);
    const mots = { nom: t('carte_nom'), plus: t('carte_plus'), moins: t('carte_moins'), doigts: t('carte_doigts'), molette: t('carte_molette') };
    import('./geo.ts').then((m) => m.ouvrir(boite.current!, { regions, mots, surVue: setVue, arret: arret.signal })).then((g) => {
      clearTimeout(minuterie);
      setVue('pays');
      setGeo(g);
    }).catch(rater);
    return () => { clearTimeout(minuterie); arret.abort(); setGeo(null); };
  }, [suite, regions, langue, t]);

  // Le bouton « Ouvrir la carte » a disparu : le clavier continue sur la carte.
  const appuye = useRef(false);
  useEffect(() => { if (geo && appuye.current) { appuye.current = false; geo.entrer(); } }, [geo]);

  const dakar = regions.find((r) => r.n === 'Dakar'), ici = regions.find((r) => r.n === choisie), gratuit = ici === dakar;
  // Le même trait sur le dessin et sur la vraie carte. Seul l'endroit des deux points change, à chaque mouvement de la carte.
  const placer = useCallback(() => {
    const c = cadre.current, s = dessin.current, r = reponse.current;
    if (!c || !s || !r || !ici || !dakar) return;
    const b = c.getBoundingClientRect(), d = s.getBoundingClientRect(), k = d.width / 500;
    const ou = geo ? geo.ou : ([x, y]: readonly [number, number]): [number, number] => [d.left - b.left + x * k, d.top - b.top + y * k];
    const de = ou(dakar.c), a = ou(ici.c), demi = r.offsetWidth / 2 + 4;
    couche.current?.querySelectorAll('path').forEach((p) => p.setAttribute('d', trait(de, a)));
    // La réponse reste entière au bord de la carte. Partie hors de la vraie carte, elle ne revient pas. Trop près de Dakar, elle descend pour laisser voir le trait.
    const x = a[0] < 0 || a[0] > b.width ? a[0] : Math.max(demi, Math.min(b.width - demi, a[0])), pres = Math.abs(x - de[0]) < demi + 8 && Math.abs(a[1] - de[1]) < 32;
    r.style.left = `${x}px`;
    r.style.top = `${a[1] + (pres ? 46 : 0)}px`;
  }, [dakar, geo, ici]);
  useLayoutEffect(() => {
    placer();
    const veille = new ResizeObserver(placer);
    if (cadre.current) veille.observe(cadre.current);
    const arret = geo?.surBouge(placer);
    return () => { veille.disconnect(); arret?.(); };
  }, [geo, placer]);
  const choisir = (n: string) => { setChoisie(n); if (n) geo?.viser('pays'); };
  // Les régions se colorent en partant de Dakar, la plus proche d'abord.
  const loin = (r: Region): number => (dakar ? Math.round(Math.hypot(r.c[0] - dakar.c[0], r.c[1] - dakar.c[1])) : 0);
  const choix = (v: Vue, nom: string) => <button type="button" aria-pressed={vue === v} onClick={() => geo?.viser(v)}>{nom}</button>;
  return (
    <div className="vers">
    <div className="ou">{regions.length > 0 && <label><span>{t('ou_livrer')}</span><select value={choisie} onChange={(e) => choisir(e.target.value)}><option value="">{t('ta_region')}</option>{[...regions].sort((a, b) => Number(b === dakar) - Number(a === dakar) || a.n.localeCompare(b.n, 'fr')).map((r) => <option key={r.n}>{r.n}</option>)}</select></label>}</div>
    <div className={geo ? 'geo vraie' : 'geo'} ref={cadre}>
      <svg ref={dessin} className={vu && dakar ? 'carte vu' : 'carte'} viewBox="0 0 500 365" role="img" aria-label={t('a_carte')}>
        {regions.map((r) => <path key={r.n} d={r.d} className={r === dakar ? 'dk' : r === ici ? 'ici' : undefined} style={{ '--k': `${loin(r) * 2}ms` } as CSSProperties} />)}
        {dakar && <><circle cx={dakar.c[0]} cy={dakar.c[1]} r="20" /><text x={dakar.c[0] + 4} y={dakar.c[1] - 24} textAnchor="middle">Dakar</text></>}
      </svg>
      <div className="boite" ref={boite} inert={!geo} />
      <div className="trajet" role="status">{ici && <>
        {!gratuit && <svg ref={couche} key={ici.n} aria-hidden="true"><path pathLength={1} /><path pathLength={1} /></svg>}
        <p key={`${ici.n} r`} className={gratuit ? 'gratuit' : undefined} ref={reponse}>{ici.n} <b>{t(gratuit ? 'gratuite' : 'payante')}</b></p>
      </>}</div>
      {geo && <>
        <div className="vues" role="group" aria-label={t('carte_vue')}>{choix('dakar', 'Dakar')}{choix('pays', t('carte_pays'))}</div>
        <p className="merci"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">© OpenMapTiles</a></p>
      </>}
      {(suite === 'bouton' || (suite === 'demandee' && !geo)) && <button type="button" className="btn ouvrir" aria-disabled={suite === 'demandee'} onClick={() => { appuye.current = true; setSuite('demandee'); }}>{t(suite === 'demandee' ? 'carte_vient' : 'carte_ouvrir')}</button>}
    </div>
    </div>
  );
}
