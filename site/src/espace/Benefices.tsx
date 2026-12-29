import { useState } from 'react';
import { bornes, decaler, jourDakar, PERIODES, type Bornes, type Classement, type Periode, type Rang } from '../../../partage/metier.ts';
import type { Benefices as LesBenefices } from '../../../partage/modeles.ts';
import { Barres, meilleure, nomBarre, Total } from './Barres.tsx';
import { LigneDette } from './Dettes.tsx';
import { Attente, useDonnees, useLecture } from './Donnees.tsx';
import { pourExcel } from './excel.ts';
import { accord, compte, ditGain, enDate, enDateCourte, enMois, francs, maj, MOYENS, nb, nomDuJour } from './mots.ts';
import './tableau.css';

const NOMS: Record<Periode, string> = { jour: 'Jour', semaine: 'Semaine', mois: 'Mois', annee: 'Année' };
const PAR: [Classement, string][] = [['poulets', 'Poulets'], ['eleveurs', 'Éleveurs'], ['clients', 'Clients']];
const COURT = 7, DETTES = 4;

function ditPeriode(p: Periode, { du, au }: Bornes): string {
  if (p === 'jour') return du === jourDakar() ? 'Aujourd’hui' : maj(nomDuJour(du));
  if (p === 'mois') return maj(enMois(du.slice(0, 7)));
  if (p === 'annee') return du.slice(0, 4);
  // « 22 – 28 décembre », ou « 29 décembre – 4 janvier » quand la semaine change de mois.
  return `${du.slice(0, 7) === au.slice(0, 7) ? enDate(du).split(/\s/)[0] : enDate(du)} – ${enDate(au)}`;
}
function ditAvant(p: Periode, { du, memesJours }: LesBenefices['avant']): string {
  const quoi = p === 'jour' ? 'la veille' : p === 'semaine' ? 'la semaine d’avant' : p === 'mois' ? enMois(du.slice(0, 7)).split(' ')[0]! : du.slice(0, 4);
  return memesJours ? `${quoi}, aux mêmes jours` : quoi;
}

const Ecart = ({ b, p }: { b: LesBenefices; p: Periode }) => {
  // Sans bénéfice avant, un pourcentage ne voudrait rien dire.
  if (b.avant.gagne <= 0) return null;
  const n = Math.round(((b.bilan.gagne - b.avant.gagne) / b.avant.gagne) * 100);
  // « −235 % » ou « +4 800 % » ne se comprennent pas : on donne le montant d'avant.
  if (b.bilan.gagne < 0 || n > 999) return <p className="delta"><span>{maj(ditAvant(p, b.avant))} : {ditGain(b.avant.gagne, b.bilan.gagne < 0)}</span></p>;
  return <p className="delta"><svg width="13" height="13" viewBox="0 0 13 13" aria-hidden="true"><path d={n >= 0 ? 'M6.5 1 12 11H1z' : 'M6.5 12 1 2h11z'} fill="currentColor" /></svg><span>{n >= 0 ? '+' : '−'}{nb(Math.abs(n))}&nbsp;% par rapport à {ditAvant(p, b.avant)}</span></p>;
};

const Rangs = ({ rangs }: { rangs: readonly Rang[] }) => {
  const plus = Math.max(1, ...rangs.map((r) => Math.abs(r.gagne)));
  return <div className="rang">{rangs.map((r) => (
    <div key={r.cle}><div className="l"><b>{r.nom}</b><b className={r.gagne < 0 ? 'neg' : undefined}>{francs(r.gagne)}</b></div><div className="p"><i className={r.gagne < 0 ? 'moins' : undefined} style={{ width: `${(Math.abs(r.gagne) / plus) * 100}%` }} /></div>
      <small>{r.zone && `${r.zone}, `}{compte(r.poulets, 'poulet')}, {francs(Math.round(r.gagne / r.poulets))} par poulet</small></div>
  ))}{!rangs.length && <p className="vide">Rien à classer sur cette période.</p>}</div>;
};

function telecharger(b: LesBenefices) {
  const lien = document.createElement('a'), adresse = URL.createObjectURL(new Blob([pourExcel(b.commandes)], { type: 'text/csv;charset=utf-8' }));
  lien.href = adresse; lien.download = `benefices-du-${b.bornes.du}-au-${b.bornes.au}.csv`; lien.click();
  setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
}

export function Benefices() {
  const { ouvrir } = useDonnees();
  const aujourdhui = jourDakar();
  const [periode, setPeriode] = useState<Periode>('mois');
  const [jour, setJour] = useState(aujourdhui);
  const [par, setPar] = useState<Classement>('poulets');
  const [toutes, setToutes] = useState(false);
  const lecture = useLecture<LesBenefices>(`/espace/benefices?periode=${periode}&jour=${jour}`);
  // Pendant qu'une autre période se charge, l'ancienne reste à l'écran, plus claire.
  const [vu, setVu] = useState<LesBenefices | null>(null);
  if (lecture.valeur && lecture.valeur !== vu) setVu(lecture.valeur);
  const ici = bornes(periode, jour), attend = !lecture.valeur, b = lecture.panne && attend ? null : vu;
  const aller = (j: string) => { setJour(j); setToutes(false); };
  return (
    <div className="tb">
      <div className="tt"><div><h1>Bénéfices</h1><p>Une commande compte le jour de sa livraison.</p></div>
        <button type="button" className="bt" disabled={attend || !vu?.commandes.length} onClick={() => vu && telecharger(vu)}><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 2v9M5 7.5l4 4 4-4M2.500 15.500h13" /></svg>Télécharger pour Excel</button></div>
      <div className="per">
        <div className="seg" role="group" aria-label="Période">{PERIODES.map((p) => <button type="button" key={p} aria-pressed={p === periode} onClick={() => { setPeriode(p); aller(aujourdhui); }}>{NOMS[p]}</button>)}</div>
        <div className="nav"><button type="button" aria-label="Période d’avant" disabled={!vu?.premiere || ici.du <= vu.premiere} onClick={() => aller(decaler(periode, jour, -1))}>‹</button><span aria-live="polite">{ditPeriode(periode, ici)}</span><button type="button" aria-label="Période d’après" disabled={ici.au >= aujourdhui} onClick={() => aller(decaler(periode, jour, 1))}>›</button></div>
      </div>
      {!b ? <Attente lecture={lecture} /> : <div className={attend ? 'suite pale' : 'suite'} aria-busy={attend}><Tout b={b} par={par} setPar={setPar} toutes={toutes} setToutes={setToutes} ouvrir={ouvrir} /></div>}
    </div>
  );
}

function Tout({ b, par, setPar, toutes, setToutes, ouvrir }: { b: LesBenefices; par: Classement; setPar: (c: Classement) => void; toutes: boolean; setToutes: (x: boolean) => void; ouvrir: (id: number) => void }) {
  const { bilan: k, periode } = b, parMois = periode === 'annee', m = meilleure(b.barres), livre = b.barres.some((x) => x.commandes > 0), recu = b.recu.reduce((t, r) => t + r.montant, 0);
  const parts = [['Pour vous', k.gagne, 's1'], ['Part des éleveurs', k.eleveurs, 's2'], ['Transport', k.transport, 's3']] as const;
  return (
    <>
      <section className="hero">
        <div className="g"><h2 className="sous">{k.gagne < 0 ? 'Vous avez perdu' : 'Vous avez gagné'}</h2><Total montant={k.gagne} classe="n" /><Ecart b={b} p={periode} />
          <p className="detail">{compte(k.poulets, 'poulet')} {accord(k.poulets, 'livré')}, {compte(k.commandes, 'commande')}.{k.poulets > 0 && (k.gagne >= 0 ? <><br />En moyenne, <b>{francs(Math.round(k.gagne / k.poulets))}</b> gagnés par poulet.</> : <><br />En moyenne, <b>{francs(Math.round(-k.gagne / k.poulets))}</b> perdus par poulet.</>)}</p></div>
        <div className="r"><h2>Où va l’argent des ventes</h2>{k.commandes ? <>
          <div className="part" role="img" aria-label={parts.map(([n, x]) => `${n} ${francs(x)}`).join(', ')}>{parts.map(([n, x, c]) => x > 0 && <i key={n} className={c} style={{ flexGrow: x }} />)}</div>
          <div className="leg">{parts.map(([n, x, c]) => <div key={n}><i className={c} /><span>{n}</span><b className={x < 0 ? 'neg' : undefined}>{francs(x)}</b></div>)}<div><span /><span>Total des ventes</span><b>{francs(k.ventes)}</b></div></div>
        </> : <p className="vide">Aucune livraison sur cette période.</p>}</div>
      </section>
      <section className="bloc"><h2>{parMois ? 'Bénéfice de chaque mois' : 'Bénéfice de chaque jour'}{periode === 'jour' && ', cette semaine-là'}</h2>
        <p>{m ? `${parMois ? 'Meilleur mois' : 'Meilleur jour'} : ${nomBarre(m, parMois).toLowerCase()}, ${francs(m.gagne)}` : livre ? 'Aucun bénéfice pour le moment' : 'Aucune livraison pour le moment'}</p>
        {livre && <><Barres key={b.barres[0]!.du} barres={b.barres} parMois={parMois} />
          <details><summary>Voir les chiffres</summary><table><thead><tr><th>{parMois ? 'Mois' : 'Jour'}</th><th className="d">Poulets</th><th className="d">Bénéfice</th></tr></thead>
            <tbody>{b.barres.filter((x) => x.commandes > 0).map((x) => <tr key={x.du}><td>{nomBarre(x, parMois)}</td><td className="d">{nb(x.poulets)}</td><td className={x.gagne < 0 ? 'd neg' : 'd'}>{francs(x.gagne)}</td></tr>)}</tbody></table></details></>}
      </section>
      <div className="g2">
        <section className="bloc"><h2>{k.gagne < 0 ? 'Ce qui vous coûte le plus' : 'Ce qui vous rapporte le plus'}</h2><div className="seg" role="group" aria-label="Classer par">{PAR.map(([c, n]) => <button type="button" key={c} aria-pressed={c === par} onClick={() => setPar(c)}>{n}</button>)}</div><Rangs rangs={k.gagne < 0 ? b.classement[par].toSorted((x, y) => x.gagne - y.gagne) : b.classement[par]} /></section>
        <section className="bloc"><h2>On vous doit encore</h2>{b.dettes.length ? <><Total montant={b.resteAEncaisser} /><p>{b.dettes.length > 1 ? `${nb(b.dettes.length)} commandes livrées, les plus anciennes d’abord` : '1 commande livrée'}</p>
          {b.dettes.slice(0, DETTES).map((d) => <LigneDette key={d.id} dette={d} />)}
          {b.dettes.length > DETTES && <details><summary>{b.dettes.length - DETTES > 1 ? `Voir les ${b.dettes.length - DETTES} autres` : 'Voir la dernière'}</summary>{b.dettes.slice(DETTES).map((d) => <LigneDette key={d.id} dette={d} />)}</details>}</> : <p className="vide">Tout est payé.</p>}</section>
      </div>
      <div className="g2">
        <section className="bloc cmds"><h2>Commandes comptées</h2>{b.commandes.length ? <table><thead><tr><th>Client</th><th>Livrée</th><th className="d">Vente</th><th className="d">Bénéfice</th></tr></thead>
          <tbody>{(toutes ? b.commandes : b.commandes.slice(0, COURT)).map((c) => <tr key={c.id}><td><button type="button" onClick={() => ouvrir(c.id)}><b>{c.nom}</b><small>{nb(c.quantite)} × {c.nomType}</small></button></td><td className="cache jr">{enDateCourte(c.jour)}</td><td className="d cache">{francs(c.vente)}</td><td className={c.gagne < 0 ? 'd neg' : 'd'}>{francs(c.gagne)}</td></tr>)}</tbody></table> : <p className="vide">Aucune commande livrée sur cette période.</p>}
          {!toutes && b.commandes.length > COURT && <button type="button" className="bt d" onClick={() => setToutes(true)}>Voir les {nb(b.commandes.length)} commandes</button>}</section>
        <section className="bloc"><h2>Argent reçu</h2>{recu > 0 ? <><Total montant={recu} /><p>Noté pendant cette période, avances comprises.</p>
          <div className="rang">{b.recu.map((r) => <div key={r.moyen}><div className="l"><span>{MOYENS.find(([x]) => x === r.moyen)![1]}</span><b>{francs(r.montant)}</b></div><div className="p"><i style={{ width: `${(r.montant / b.recu[0]!.montant) * 100}%` }} /></div></div>)}</div></> : <p className="vide">Aucun argent reçu sur cette période.</p>}</section>
      </div>
    </>
  );
}
