import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { jourDakar, type Barre } from '../../../partage/metier.ts';
import { compte, francs, maj, nb, nomDuJour } from './mots.ts';

const BAS = 32, HAUT = 26;
/** Un pas rond : 1, 2, 2,5 ou 5, suivi de zéros. */
export const pasRond = (brut: number): number => { const p = 10 ** Math.floor(Math.log10(brut)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= brut)!; };
const enSigne = (n: number): string => (n < 0 ? '−' : '') + nb(Math.abs(n));
/** La place d'un nombre écrit, en pixels, un peu large : un très gros montant ne sort jamais du dessin. */
const large = (texte: string): number => texte.length * 7.6;

export const nomBarre = (b: Barre, parMois: boolean): string => (parMois ? maj(new Date(`${b.du}T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })) : maj(nomDuJour(b.du)));
/** Celle qui a le plus rapporté, ou null si aucune n'a rapporté. */
export const meilleure = (l: readonly Barre[]): Barre | null => { const m = l.reduce<Barre | null>((a, b) => (!a || b.gagne > a.gagne ? b : a), null); return m && m.gagne > 0 ? m : null; };

/** Un montant en grand. Très long, il rapetisse au lieu de sortir de son bloc. Une perte est en rouge, sans signe moins : le titre dit déjà « perdu ». */
export const Total = ({ montant, classe = 'tot' }: { montant: number; classe?: 'tot' | 'n' }) => <p className={montant < 0 ? `${classe} neg` : classe} style={{ '--signes': francs(Math.abs(montant)).length } as CSSProperties}>{francs(Math.abs(montant))}</p>;

function sousLaBarre(b: Barre, i: number, nombre: number, parMois: boolean, serre: boolean): string {
  const jour = new Date(`${b.du}T12:00:00Z`);
  if (parMois) return jour.toLocaleDateString('fr-FR', { month: 'narrow', timeZone: 'UTC' }).toUpperCase();
  if (nombre <= 7) return maj(jour.toLocaleDateString('fr-FR', { weekday: serre ? 'narrow' : 'short', timeZone: 'UTC' }).replace('.', ''));
  return i % 7 ? '' : String(i + 1);
}

/** Des barres d'une seule couleur, un seul axe, la meilleure écrite. Le reste se lit au doigt, à la souris ou avec les flèches. */
export function Barres({ barres: l, parMois = false, hauteur: H = 250, axe = true }: { barres: readonly Barre[]; parMois?: boolean; hauteur?: number; axe?: boolean }) {
  const boite = useRef<HTMLDivElement>(null), bulle = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  const [lue, setLue] = useState(-1);
  useLayoutEffect(() => {
    const e = boite.current!, mesurer = () => setW(e.clientWidth);
    mesurer();
    const r = new ResizeObserver(mesurer);
    r.observe(e);
    return () => r.disconnect();
  }, []);

  const aujourdhui = jourDakar(), mx = Math.max(0, ...l.map((d) => d.gagne)), mn = Math.min(0, ...l.map((d) => d.gagne)), pas = pasRond(Math.max(1, (mx - mn) / 3.2));
  const haut = Math.ceil(mx / pas) * pas, bas = Math.floor(mn / pas) * pas, lignes = Array.from({ length: Math.round((haut - bas) / pas) + 1 }, (_, i) => bas + i * pas);
  const G = axe ? Math.max(58, ...lignes.map((v) => large(enSigne(v)) + 14)) : 0;
  const y = (v: number): number => HAUT + ((haut - v) / (haut - bas || 1)) * (H - HAUT - BAS), pris = (W - G) / Math.max(1, l.length), ep = Math.min(24, Math.max(4, pris - (pris > 20 ? 10 : 3)));
  const centre = (i: number): number => G + pris * i + pris / 2, m = meilleure(l), d = l[lue];

  // La bulle reste dans le dessin : on la mesure une fois écrite.
  useLayoutEffect(() => {
    const b = bulle.current;
    if (!b || !d) return;
    b.style.left = `${Math.max(0, Math.min(W - b.offsetWidth, centre(lue) - b.offsetWidth / 2))}px`;
    b.style.top = `${Math.max(-24, y(Math.max(0, d.gagne)) - b.offsetHeight - 12)}px`;
  });
  useEffect(() => setLue(-1), [l]);

  const suivre = (e: PointerEvent<SVGSVGElement>) => { const x = e.clientX - e.currentTarget.getBoundingClientRect().left - G; setLue(x < 0 ? -1 : Math.min(l.length - 1, Math.floor(x / pris))); };
  const touches = (e: KeyboardEvent) => {
    const n = { ArrowRight: lue + 1, ArrowLeft: lue < 0 ? l.length - 1 : lue - 1, Home: 0, End: l.length - 1, Escape: -1 }[e.key];
    if (n === undefined) return;
    e.preventDefault();
    setLue(e.key === 'Escape' ? -1 : Math.max(0, Math.min(l.length - 1, n)));
  };
  const barre = (b: Barre, i: number) => {
    const long = Math.abs(y(b.gagne) - y(0)), r = Math.min(4, long, ep / 2), x = centre(i) - ep / 2, y0 = y(0), y1 = y(b.gagne), k = b.gagne > 0 ? 1 : -1;
    return <path key={b.du} className={b.gagne > 0 ? 'b' : 'b moins'} style={{ opacity: lue < 0 || lue === i ? 1 : 0.32 }} d={`M${x} ${y0}V${y1 + k * r}Q${x} ${y1} ${x + r} ${y1}H${x + ep - r}Q${x + ep} ${y1} ${x + ep} ${y1 + k * r}V${y0}Z`} />;
  };
  const place = m && large(nb(m.gagne)) / 2 + 2;
  return (
    <div className="graph" ref={boite} style={{ height: H }}>
      {W > 0 && l.length > 0 && <>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" tabIndex={0} aria-label={`Bénéfice par ${parMois ? 'mois' : 'jour'}. ${m ? `Le plus haut : ${nomBarre(m, parMois)}, ${francs(m.gagne)}. ` : ''}Flèches pour lire chaque barre.`}
          onPointerMove={suivre} onPointerDown={suivre} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setLue(-1); }} onBlur={() => setLue(-1)} onKeyDown={touches}>
          {axe ? lignes.map((v) => <g key={v}><line x1={G} x2={W} y1={y(v)} y2={y(v)} className={v === 0 ? 'zero' : undefined} /><text x={G - 10} y={y(v) + 4.5} textAnchor="end">{enSigne(v)}</text></g>) : <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="zero" />}
          {l.map((b, i) => b.gagne !== 0 && barre(b, i))}
          {l.map((b, i) => <text key={b.du} x={centre(i)} y={H - 5} textAnchor="middle" className={b.du <= aujourdhui && b.au >= aujourdhui ? 'lab' : undefined}>{sousLaBarre(b, i, l.length, parMois, pris < 34)}</text>)}
          {m && place && <text className="lab" x={Math.max(G + place, Math.min(W - place, centre(l.indexOf(m))))} y={y(m.gagne) - 9} textAnchor="middle">{nb(m.gagne)}</text>}
        </svg>
        <div className={d ? 'bulle v' : 'bulle'} ref={bulle} role="status">{d && (d.du > aujourdhui ? <>{nomBarre(d, parMois)}<br />Pas encore arrivé</> : <>{nomBarre(d, parMois)}<b>{francs(d.gagne)}</b>{d.commandes ? `${compte(d.poulets, 'poulet')}, ${compte(d.commandes, 'commande')}` : 'Aucune livraison'}</>)}</div>
      </>}
    </div>
  );
}
