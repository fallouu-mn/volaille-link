import './accueil.css';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import type { OffrePublique } from '../../../partage/modeles.ts';
import { nomGenre, remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet } from '../Poulet.tsx';
import { Babacar } from './Babacar.tsx';
import { Attente, Image, Jauge, mentionOffre } from './Carte.tsx';
import { Icone } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille } from './Feuille.tsx';
import { derniereCommande, garder, oublierClient, type Derniere } from './memoire.ts';
import { enPoids, listeMoyens, nombre, nomType } from './mots.ts';
import { useVu } from './mouvement.ts';
import { Scene, Troupe } from './Scene.tsx';
import { useTitre } from './titre.ts';

export function Accueil() {
  const { t } = useLangue();
  useTitre(t('titre'));
  return <><Ouverture /><Encore /><Babacar /><Offres /><Duo /><Livraison /><Avis /><Fete /><Gros /></>;
}

/** Les mots montent l'un après l'autre. */
const Mots = ({ texte }: { texte: string }) => texte.split(' ').map((m, i) => <Fragment key={i}>{i > 0 && ' '}<span className="mot"><i style={{ '--i': i } as CSSProperties}>{m}</i></span></Fragment>);

/** Le nombre de poulets, comme un compteur qui tourne. */
function Compteur({ n }: { n: number }) {
  const ecrit = nombre(n);
  return (
    <span className="num compteur" role="img" aria-label={ecrit}>
      {[...ecrit].map((c, i) => (/\d/.test(c) ? <span className="roue" key={i} style={{ '--n': c, '--i': i } as CSSProperties}>{Array.from({ length: 10 }, (_, k) => <b key={k}>{k}</b>)}</span> : <span key={i}>{c}</span>))}
    </span>
  );
}

function Ouverture() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const total = contenu?.accueil.disponibles ?? 0, arrivages = contenu?.offres.some((o) => o.disponibleLe && o.stock > 0);
  const { ouvrir } = useFeuille();
  return (
    <div className="hero">
      <div className="aube" /><Scene />
      <div className="txt"><div className="wrap">
        <h1><Mots key={langue} texte={t('une_h')} /></h1>
        <div className="dispo">
          {/* Sans aucun poulet à montrer, « Grande quantité » passe devant. */}
          {contenu && !total && !arrivages ? <button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: 200 })}>{t('gros_b')}</button> : <Link className="btn" to="/poulets">{t('voir')}</Link>}
          {total > 0 && <p><Compteur n={total} /><span>{t('dispo_jour')}</span></p>}
        </div>
      </div></div>
    </div>
  );
}

function Encore() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const { ouvrir, demande } = useFeuille();
  const aller = useNavigate();
  const [d, setD] = useState<Derniere | null>(null);
  useEffect(() => { if (!demande) setD(derniereCommande()); }, [demande]);
  if (!d || !contenu) return null;
  const offre = contenu.offres.find((o) => o.id === d.offreId && o.stock > 0), partie = d.offreId !== null && !offre;
  const refaire = () => {
    if (offre) ouvrir({ quoi: 'offre', offreId: offre.id, quantite: Math.min(d.quantite, offre.stock), pretACuire: d.pretACuire, encore: true });
    else if (d.offreId === null) ouvrir({ quoi: 'gros', quantite: d.quantite, pretACuire: d.pretACuire });
    else { garder('filtres', { typeId: d.typeId, zone: '', quantite: 0 }); void aller('/poulets'); }
  };
  const quoi = d.offreId === null ? `${nombre(d.quantite)} ${t(d.quantite > 1 ? 'poulets' : 'poulet')}` : `${nombre(d.quantite)} × ${nomType(d, langue)}, ${d.zone}`;
  return (
    <div className="encore"><div className="wrap">
      <p>{t('encore_t')}{quoi}{partie && `. ${t('epuise')}`}</p>
      <button type="button" className="btn" onClick={refaire}>{t(partie ? 'voir' : 'encore')}</button>
      <button type="button" className="link" onClick={() => { oublierClient(); setD(null); }}>{t('effacer')}</button>
    </div></div>
  );
}

/** Une offre en grand, les autres en lignes : l'étal du jour. La première est celle qui a une photo, sinon la plus grande. */
function Offres() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const etal = useRef<HTMLDivElement>(null), vu = useVu(etal);
  const presentes = contenu?.offres.filter((o) => !o.disponibleLe && o.stock > 0) ?? [], arrivages = contenu?.offres.filter((o) => o.disponibleLe && o.stock > 0) ?? [];
  const offres = [...(presentes.length ? presentes : arrivages)].sort((a, b) => Number(Boolean(b.photoUrl)) - Number(Boolean(a.photoUrl)) || b.stock - a.stock), autres = offres.slice(1, 5);
  if (contenu && !offres.length) return <div className="band"><div className="wrap"><h2>{t('offres_h')}</h2><p className="grand">{t('aucun')}</p></div></div>;
  return (
    <div className="band"><div className="wrap">
      <h2>{t(contenu && !presentes.length ? 'arr_h' : 'offres_h')}</h2>
      <div className={`etal${autres.length ? '' : ' seul'}${vu ? ' vu' : ''}`} ref={etal}>
        {offres[0] ? <Etal offre={offres[0]} /> : <Attente nombre={1} />}
        {autres.length > 0 && <div className="lignes">{autres.map((o) => <Etal key={o.id} offre={o} />)}{offres.length > 5 && <Link className="link" to="/poulets">{t('voir')}</Link>}</div>}
      </div>
    </div></div>
  );
}
function Etal({ offre: o }: { offre: OffrePublique }) {
  const { langue, t } = useLangue();
  const mention = mentionOffre(o, langue, t);
  return (
    <Link className="offre" to={`/offre/${o.id}`}>
      <span className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}><Image offre={o} />{o.photoUrl && o.photoIllustration && <small className="illu">{t('illu')}</small>}</span>
      <span className="quoi">
        <span className="combien"><span className="num">{nombre(o.stock)}</span> {t(o.stock > 1 ? 'poulets' : 'poulet')}</span>
        <h3>{nomType(o, langue)}</h3>
        <span className="z">{o.zone}{o.poids && `, ${enPoids(o.poids)}`}</span>
        <Jauge offre={o} />
        <span className="prix">{mention && <span className="bientot">{mention}</span>}{t('prix')}</span>
      </span>
    </Link>
  );
}

/** On fait glisser la limite : le poulet vivant d'un côté, prêt à cuire de l'autre. */
function Duo() {
  const { t } = useLangue();
  const [part, setPart] = useState(50);
  return (
    <>
      <div className="band haut-duo"><div className="wrap"><h2>{t('duo_h')}</h2><p>{t('duo_p')}</p></div></div>
      <div className="duo" style={{ '--x': `${part}%` } as CSSProperties}>
        <div className="p1"><h2>{t('vivant')}</h2><p>{t('vivant_p')}</p><img className="g" src="/images/vivant.webp" width="1024" height="1024" loading="lazy" alt={t('a_vivant')} /></div>
        <div className="p2"><h2>{t('pret')}</h2><p>{t('pret_p')}</p><img className="g" src="/images/pret.webp" width="1024" height="1024" loading="lazy" alt={t('a_pret')} /><small className="illu">{t('illu')}</small></div>
        <input type="range" min="6" max="94" value={part} aria-label={t('a_duo')} onChange={(e) => setPart(Number(e.target.value))} />
        <div className="barre"><b><svg viewBox="0 0 30 20" fill="none" stroke="#07281c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3L2 10l7 7M21 3l7 7-7 7" /></svg></b></div>
      </div>
    </>
  );
}

interface RegionDessinee { n: string; d: string; c: [number, number] }
function Livraison() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const [regions, setRegions] = useState<RegionDessinee[]>([]);
  useEffect(() => {
    const arret = new AbortController();
    // Sans la carte, le texte dit déjà tout : une panne ici ne dérange personne.
    fetch('/images/regions-senegal.json', { signal: arret.signal }).then((r) => (r.ok ? r.json() : [])).then(setRegions).catch(() => {});
    return () => arret.abort();
  }, []);
  const dakar = regions.find((r) => r.n === 'Dakar'), a = contenu?.accueil;
  const carte = useRef<SVGSVGElement>(null), vu = useVu(carte, '0px 0px -25% 0px');
  // Les régions se colorent en partant de Dakar, la plus proche d'abord.
  const loin = (r: RegionDessinee): number => (dakar ? Math.round(Math.hypot(r.c[0] - dakar.c[0], r.c[1] - dakar.c[1])) : 0);
  return (
    <div className="livre band"><div className="wrap">
      <svg className={vu && dakar ? 'carte vu' : 'carte'} ref={carte} viewBox="0 0 500 365" role="img" aria-label={t('a_carte')}>
        {regions.map((r) => <path key={r.n} d={r.d} className={r === dakar ? 'dk' : undefined} style={{ '--k': `${loin(r) * 2}ms` } as CSSProperties} />)}
        {dakar && <><circle cx={dakar.c[0]} cy={dakar.c[1]} r="20" /><text x={dakar.c[0] + 4} y={dakar.c[1] - 24} textAnchor="middle">Dakar</text></>}
      </svg>
      <div className="tx"><h2>{t('livre_h')}</h2>
        <dl>
          <div><dt>Dakar</dt><dd className="r">{t('gratuite')}</dd><dd className="x">{t('dk_p')}</dd></div>
          <div><dt>{t('regions')}</dt><dd className="r p">{t('payante')}</dd><dd className="x">{t('reg_p')}</dd></div>
          {a && <div><dt>{t('paiement')}</dt><dd className="x">{a.moyensPaiement.length > 0 && `${remplir(t('pay_apres'), { moyens: listeMoyens(a.moyensPaiement, langue) })} `}{remplir(t('pay_avance'), { seuil: a.seuilAvance })}</dd></div>}
        </dl>
      </div>
    </div></div>
  );
}

function Avis() {
  const { langue, t } = useLangue();
  const avis = useContenu().contenu?.accueil.avis;
  if (!avis?.length) return null;
  return (
    <div className="avis band"><div className="wrap"><h2>{t('av_h')}</h2><p>{t('av_p')}</p>
      <div className="liste">{avis.map((a) => <blockquote key={a.id}>{a.texte}<cite>{nomGenre(a.genre, langue)}</cite></blockquote>)}</div>
    </div></div>
  );
}

function Fete() {
  const { langue, t } = useLangue();
  const { ouvrir } = useFeuille();
  const fete = useContenu().contenu?.accueil.fete;
  // Une fête sans titre en wolof n'apparaît pas en wolof, plutôt que de montrer du français.
  const titre = langue === 'wo' ? fete?.titreWo : fete?.titreFr, texte = langue === 'wo' ? fete?.texteWo : fete?.texteFr;
  if (!titre) return null;
  return <div className="fete"><div className="wrap"><h3>{titre}</h3><p>{texte}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: 50 })}>{t('reserver')}</button></div></div>;
}

/** On choisit un nombre et la troupe grandit. Le formulaire s'ouvre avec ce nombre, et le client peut encore le changer. */
function Gros() {
  const { t } = useLangue();
  const { ouvrir } = useFeuille();
  const [n, setN] = useState(100);
  return (
    <div className="gros band"><div className="wrap">
      <h2>{t('gros_h')}</h2>
      <div className="nombres" role="group" aria-label={t('combien')}>{[50, 100, 200, 300].map((q) => <button type="button" key={q} aria-pressed={n === q} onClick={() => setN(q)}>{q}</button>)}</div>
      <p>{t('gros_p')}</p>
      <button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: n })}>{remplir(t('gros_n'), { n })}</button>
    </div><Troupe quantite={n} /></div>
  );
}
