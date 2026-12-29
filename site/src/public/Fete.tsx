import './fete.css';
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { tant } from '../../../partage/accords.ts';
import { titreFete, texteFete } from '../../../partage/fetes.ts';
import { regrouper } from '../../../partage/lots.ts';
import { jourDakar, joursEntre, type Langue } from '../../../partage/metier.ts';
import type { CodeFete, FetePublique, OffrePublique } from '../../../partage/modeles.ts';
import { remplir, TEXTES, type CleTexte } from '../../../partage/textes.ts';
import { enDate, nomType } from './mots.ts';
import { calme, usePause, useVu } from './mouvement.ts';
import { Mouton, Volaille, type Plumage } from './Volaille.tsx';

/** L'ambiance : ses couleurs sont dans fete.css. `lampe` : ce qui pend à la guirlande. `sobre` : pas de fanions, et un défilé plus lent. */
const AMBIANCES: Record<CodeFete, { nom: string; lampe: 'ampoule' | 'lanterne' | 'ballon'; sobre?: boolean; etoiles?: boolean; lune?: boolean; mouton?: boolean; fanions: readonly string[] }> = {
  FIN_ANNEE: { nom: 'fin', lampe: 'ampoule', fanions: ['#ffc13b', '#ffffff', '#1f8a5b'] },
  KORITE: { nom: 'korite', lampe: 'lanterne', etoiles: true, lune: true, fanions: ['#ffcf5c', '#ffffff', '#1f8a6d'] },
  TABASKI: { nom: 'tabaski', lampe: 'lanterne', lune: true, mouton: true, fanions: ['#ffcf5c', '#ffffff', '#f26b1d'] },
  MAGAL: { nom: 'magal', lampe: 'lanterne', etoiles: true, sobre: true, fanions: [] },
  GAMOU: { nom: 'gamou', lampe: 'lanterne', etoiles: true, sobre: true, fanions: [] },
  ANNIVERSAIRE: { nom: 'anniv', lampe: 'ballon', fanions: ['#d3322a', '#ffffff', '#0b4a32'] },
  AUTRE: { nom: 'anniv', lampe: 'ballon', fanions: ['#d3322a', '#ffffff', '#0b4a32'] },
};
type Ambiance = (typeof AMBIANCES)[CodeFete];
const BALLONS = ['#d3322a', '#0b4a32', '#ffffff', '#f26b1d'];
const retard = (s: number): CSSProperties => ({ '--r': `-${s.toFixed(2)}s` }) as CSSProperties;

const Ciel = ({ l, h }: { l: number; h: number }) => {
  let g = 7;
  const hasard = () => (g = (g * 16807) % 2147483647) / 2147483647;
  return <>{Array.from({ length: Math.round(l / 34) }, (_, i) => <circle key={i} cx={hasard() * l} cy={hasard() * h * 0.2} r={1 + hasard() * 1.7} fill="#fff" style={retard(hasard() * 3)} opacity={0.8} />)}</>;
};

const Lampe = ({ a, x, y, n }: { a: Ambiance; x: number; y: number; n: number }) => (
  <g className="lum" style={{ ...retard((n * 0.37) % 2.6), '--d': `${1.9 + (n % 5) * 0.28}s` } as CSSProperties}>
    {a.lampe === 'ballon' ? <><path d={`M${x} ${y}q-5 12 2 22`} fill="none" stroke="#07281c" strokeWidth={2} /><path d={`M${x + 2} ${y + 20}C${x - 26} ${y + 26} ${x - 24} ${y + 66} ${x + 2} ${y + 74}C${x + 28} ${y + 66} ${x + 30} ${y + 26} ${x + 2} ${y + 20}Z`} fill={BALLONS[n % 4]} /><path d={`M${x - 8} ${y + 32}q-7 7-5 16`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.5} /></>
      : a.lampe === 'lanterne' ? <><path d={`M${x} ${y}v14`} stroke="var(--orange)" strokeWidth={2.5} /><path d={`M${x - 9} ${y + 22}Q${x} ${y + 8} ${x + 9} ${y + 22}Z`} fill="#e9a93a" /><path className="f" d={`M${x - 14} ${y + 24}H${x + 14}L${x + 10} ${y + 58}H${x - 10}Z`} fill="#ffe08a" />
        <path d={`M${x - 14} ${y + 24}H${x + 14}L${x + 10} ${y + 58}H${x - 10}ZM${x} ${y + 24}v34M${x - 7} ${y + 24}l2 34M${x + 7} ${y + 24}l-2 34`} fill="none" stroke="#b9791d" strokeWidth={2.5} strokeLinejoin="round" /><path d={`M${x - 12} ${y + 59}h24l-4 6h-16z`} fill="#e9a93a" /></>
        : <><rect x={x - 4} y={y - 1} width={8} height={8} rx={2} fill="#5c0f0c" /><g className="f" fill={n % 2 ? 'var(--l1)' : 'var(--l2)'}><circle cx={x} cy={y + 19} r={25} opacity={0.13} /><path d={`M${x - 5} ${y + 7}C${x - 14} ${y + 16} ${x - 10} ${y + 31} ${x} ${y + 32}C${x + 10} ${y + 31} ${x + 14} ${y + 16} ${x + 5} ${y + 7}Z`} /></g></>}
  </g>
);

function Guirlande({ a, l, h }: { a: Ambiance; l: number; h: number }) {
  const n = Math.max(2, Math.round(l / 420)), pas = l / n, haut = h * 0.02, traits: ReactNode[] = [], lampes: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x0 = i * pas, creux = h * 0.42 + (i % 2) * h * 0.1, m = a.lampe === 'ampoule' ? Math.max(4, Math.round(pas / 72)) : Math.max(3, Math.round(pas / (a.lampe === 'ballon' ? 92 : 130)));
    traits.push(<path key={i} d={`M${x0} ${haut}Q${x0 + pas / 2} ${creux * 2} ${x0 + pas} ${haut}`} fill="none" stroke="var(--orange)" strokeWidth={3.5} />);
    for (let k = 0; k < m; k++) { const t = (k + 0.5) / m; lampes.push(<Lampe key={`${i}-${k}`} a={a} n={lampes.length} x={x0 + pas * t} y={(1 - t) ** 2 * haut + 2 * (1 - t) * t * creux * 2 + t * t * haut} />); }
  }
  return <>{traits}{lampes}</>;
}

type Marcheur = Plumage | 'mouton';
const TAILLES: Record<Marcheur, number> = { chair: 1, pays: 1.05, fermier: 0.96, coquelet: 0.7, mouton: 1.12 };
/** Les poulets défilent en tenant la guirlande dans leur bec. Un seul mouvement pour tout le groupe. */
function Defile({ a, l, h }: { a: Ambiance; l: number; h: number }) {
  const file: Marcheur[] = a.mouton ? ['chair', 'fermier', 'mouton', 'pays', 'coquelet', 'chair', 'fermier', 'pays'] : ['chair', 'fermier', 'pays', 'coquelet', 'chair', 'pays', 'fermier', 'coquelet'];
  const pas = a.mouton ? 275 : 250, long = file.length * pas, echelle = h / 250, tour = long * echelle, fois = Math.ceil(l / tour) + 1;
  const bec = (i: number) => { const t = file[i % file.length]!, s = TAILLES[t], [x, y] = t === 'mouton' ? [197, 58] : [176, 42]; return [i * pas + x! * s, 210 - 172 * s + y! * s] as const; };
  const groupe = file.map((t, i) => {
    const [x, y] = bec(i), [x2, y2] = bec(i + 1), bas = Math.max(y, y2) - 2, s = TAILLES[t];
    return (
      <g key={i}><path d={`M${x} ${y}Q${(x + x2) / 2} ${bas} ${x2} ${y2}`} fill="none" stroke={a.lampe === 'ballon' ? '#0b4a32' : 'var(--orange)'} strokeWidth={3} />
        {!a.sobre && [1, 2, 3, 4, 5].map((k) => { const q = k / 6; return <path key={k} className="fan" style={retard(k * 0.23)} d={`M${x + (x2 - x) * q - 9} ${(1 - q) ** 2 * y + 2 * (1 - q) * q * bas + q * q * y2}h18l-9 20z`} fill={a.fanions[(k + i) % 3]} />; })}
        <g transform={`translate(${i * pas} ${210 - 172 * s}) scale(${s})`}>{t === 'mouton' ? <Mouton /> : <Volaille plumage={t} marche />}</g></g>
    );
  });
  return <svg viewBox={`0 0 ${long * fois} 250`} width={tour * fois} height={h} style={{ '--tour': `${-tour}px`, '--duree': `${(tour / (a.sobre ? 34 : 52)).toFixed(1)}s` } as CSSProperties}>{Array.from({ length: fois }, (_, i) => <g key={i} transform={`translate(${i * long} 0)`}>{groupe}</g>)}</svg>;
}

/** Tout ce qui est dessiné autour des mots. Il attend d'être presque à l'écran : l'ouverture de la page ne l'attend jamais. */
const Decor = memo(function Decor({ a, l, h, hg, hd }: { a: Ambiance; l: number; h: number; hg: number; hd: number }) {
  return (
    <>{a.etoiles && <svg className="ciel" aria-hidden="true"><Ciel l={l} h={h} /></svg>}
      {a.lune && <svg className="lune" viewBox="0 0 400 400" aria-hidden="true"><path d="M262 40A170 170 0 1 0 356 262A136 136 0 0 1 262 40Z" /><path d="M356 262A170 170 0 0 1 60 268A172 172 0 0 0 356 262Z" /></svg>}
      <svg className="guir" aria-hidden="true"><Guirlande a={a} l={l} h={hg} /></svg>
      <div className="defile" aria-hidden="true"><Defile a={a} l={l} h={hd} /></div></>
  );
});

/** Le nombre de jours monte de 0 jusqu'au bon chiffre, une seule fois. Le vrai nombre est toujours dans la page. */
function Jours({ n, part }: { n: number; part: boolean }) {
  const chiffre = useRef<HTMLSpanElement>(null), fait = useRef(false);
  useEffect(() => {
    const e = chiffre.current;
    if (!part || fait.current || !e) return;
    fait.current = true;
    if (calme() || n < 4) return;
    const debut = performance.now();
    let image = requestAnimationFrame(function tourner(t) { const k = Math.min(1, Math.max(0, (t - debut) / 900)); e.textContent = String(Math.round(n * (1 - (1 - k) ** 3))); if (k < 1) image = requestAnimationFrame(tourner); });
    return () => { cancelAnimationFrame(image); e.textContent = String(n); };
  }, [part, n]);
  return <span className="n" style={{ minWidth: `${String(n).length * 0.52}em` }} ref={chiffre}>{n}</span>;
}

/** Une ligne à la fois, qui change toute seule. Le doigt, la souris ou le clavier dessus l'arrête. « Réduire les animations » : toutes à la fois. */
function Arrivages({ offres, langue }: { offres: OffrePublique[]; langue: Langue }) {
  const pile = useRef<HTMLDivElement>(null), [{ ici, avant }, tourner] = useState({ ici: 0, avant: -1 }), fixe = calme(), n = offres.length;
  useEffect(() => {
    if (fixe || n < 2) return;
    const m = setInterval(() => { if (document.hidden || pile.current?.matches(':hover, :focus-within, .dort *')) return; tourner((x) => ({ ici: (x.ici + 1) % n, avant: x.ici })); }, 3800);
    return () => clearInterval(m);
  }, [fixe, n]);
  return (
    <div className={fixe ? 'pile toutes' : 'pile'} ref={pile}>{offres.map((o, i) => (
      <Link key={o.id} to={`/offre/${o.id}`} className={i === ici % n ? 'on' : i === avant ? 'off' : undefined}><b>{remplir(TEXTES.pret_le[langue === 'wo' ? 1 : 0], { date: enDate(o.disponibleLe!, langue) })}</b><span>{tant(o.stock, nomType(o, langue), langue)}, {o.zone}</span></Link>
    ))}</div>
  );
}

/** La fête activée par Babacar. Sert aussi à « Voir comme un client », dans son espace : tout vient de ses propriétés. */
export function Fete({ fete, offres, langue, commander }: { fete: FetePublique; offres: readonly OffrePublique[]; langue: Langue; commander: () => void }) {
  const partie = useRef<HTMLElement>(null), pres = useVu(partie, '500px 0px'), vu = useVu(partie, '0px 0px -12% 0px');
  const [aujourdhui, setAujourdhui] = useState(() => jourDakar()), [t, setT] = useState<{ l: number; h: number; hg: number; hd: number } | null>(null);
  usePause(partie);
  // Une page laissée ouverte compte les jours, et la fête s'en va le lendemain.
  useEffect(() => { const m = setInterval(() => setAujourdhui(jourDakar()), 60_000); return () => clearInterval(m); }, []);
  useEffect(() => {
    const e = partie.current;
    if (!pres || !e) return;
    const mesurer = () => { const l = e.clientWidth, v = Math.min(190, Math.max(130, l * 0.15)), d = Math.min(270, Math.max(170, l * 0.21)); setT((x) => (x && x.l === l && Math.abs(x.h - e.clientHeight) < 80 ? x : { l, h: e.clientHeight, hg: v, hd: d })); };
    mesurer();
    const veille = new ResizeObserver(mesurer);
    veille.observe(e);
    return () => veille.disconnect();
  }, [pres]);
  const titre = titreFete(fete, langue), dit = (cle: CleTexte): string => String(TEXTES[cle][langue === 'wo' ? 1 : 0]);
  const reste = fete.jour ? joursEntre(aujourdhui, fete.jour) : null;
  // Sans nom en wolof, « Autre fête » ne se montre pas en wolof, plutôt que de montrer du français.
  if (!titre.length || (reste !== null && reste < 0)) return null;
  // Des poulets prêts après la fête ne servent à rien pour elle.
  const a = AMBIANCES[fete.code], arrivages = regrouper(offres.filter((o) => o.disponibleLe && o.stock > 0 && (!fete.jour || o.disponibleLe < fete.jour))).map((g) => g.vitrine).sort((x, y) => x.disponibleLe!.localeCompare(y.disponibleLe!)).slice(0, 3);
  const quand = fete.jour && remplir(dit(fete.code === 'FIN_ANNEE' ? 'f_avant' : ['ANNIVERSAIRE', 'AUTRE'].includes(fete.code) || fete.confirmee ? 'f_le' : 'f_vers'), { date: enDate(fete.jour, langue) });
  return (
    <section className={`fete f-${a.nom}${vu ? ' vu' : ''}`} ref={partie}>
      {t && <Decor a={a} {...t} />}
      <svg className="sol" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40C260 8 520 52 780 34S1240 6 1440 30V80H0Z" /></svg>
      <div className={reste === null && !arrivages.length ? 'wrap seule-f' : 'wrap'}>
        <div><h2>{titre.map((x, i) => <span key={x}><i style={{ '--i': i } as CSSProperties}>{x}{i < titre.length - 1 && ' '}</i></span>)}</h2><p className="p">{texteFete(fete, langue)}</p><button type="button" className="btn" onClick={commander}>{dit('cmd_p')}</button></div>
        {(reste !== null || arrivages.length > 0) && <div>
          {reste !== null && <div className="jours">{reste > 0 && <Jours n={reste} part={vu} />}<p>{dit(reste > 1 ? 'f_jours' : reste ? 'f_jour' : 'f_jour_j')}{reste > 0 && <small>{quand}</small>}</p></div>}
          {arrivages.length > 0 && <div className="arr"><p>{dit('arr_h')}</p><Arrivages offres={arrivages} langue={langue} /></div>}
        </div>}
      </div>
    </section>
  );
}
