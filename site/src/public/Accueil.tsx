import './accueil.css';
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router';
import { tant } from '../../../partage/accords.ts';
import { regrouper, type Groupe } from '../../../partage/lots.ts';
import type { Occasion } from '../../../partage/modeles.ts';
import { OCCASIONS, remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet } from '../Poulet.tsx';
import { Avis } from './Avis.tsx';
import { Babacar } from './Babacar.tsx';
import { Attente, Image, Jauge, mentionOffre, resteDesPoulets } from './Carte.tsx';
import { useCiel } from './ciel.ts';
import { CarteLivraison } from './CarteLivraison.tsx';
import { useContenu } from './Donnees.tsx';
import { Fete } from './Fete.tsx';
import { useFeuille, type Chemin } from './Feuille.tsx';
import { FilMarge } from './Fil.tsx';
import { derniereCommande, garder, oublierClient, type Derniere } from './memoire.ts';
import { enChoix, listeMoyens, nombre, nomType, nPoulets } from './mots.ts';
import { useVu } from './mouvement.ts';
import { GRAND, Quantite } from './Quantite.tsx';
import { premiereVisite } from './Rideau.tsx';
import { Scene, Troupe } from './Scene.tsx';
import { useTitre } from './titre.ts';
import { entreprise, PAGES } from '../../../partage/pages.ts';

export function Accueil() {
  const { t } = useLangue();
  useTitre(t('titre'), PAGES['/'].titre);
  return <><Ouverture /><Encore /><LaFete /><Babacar /><div className="suivi"><Offres /><Duo /><Livraison /><Avis /><Gros /><FilMarge /></div><PourGoogle /></>;
}

/** Les informations d'entreprise, lues par Google seulement : rien ne se voit. L'adresse est celle que le serveur a écrite dans la page. */
function PourGoogle() {
  const accueil = useContenu().contenu?.accueil;
  useEffect(() => {
    if (!accueil) return;
    const adresse = new URL(document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href ?? location.href).origin, infos = document.createElement('script');
    infos.type = 'application/ld+json'; infos.textContent = JSON.stringify(entreprise(accueil, adresse));
    document.head.append(infos);
    return () => infos.remove();
  }, [accueil]);
  return null;
}

/** Le nombre de poulets, comme un compteur qui tourne. */
function Compteur({ n }: { n: number }) {
  const ecrit = nombre(n);
  return (
    <span className="num compteur" role="img" aria-label={ecrit}>
      {[...ecrit].map((c, i) => (/\d/.test(c) ? <span className="chiffre" key={i}><i>{c}</i><span className="roue" style={{ '--n': c, '--i': i } as CSSProperties}>{Array.from({ length: 10 }, (_, k) => <b key={k}>{k}</b>)}</span></span> : <span key={i}>{c}</span>))}
    </span>
  );
}

function Ouverture() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const [premiere] = useState(premiereVisite);
  const total = contenu?.accueil.disponibles ?? 0;
  const { ouvrir } = useFeuille();
  const ciel = useCiel();
  return (
    <div className={`hero ciel-${ciel}`}>
      {/* À la première ouverture, le jour se lève quand le rideau s'en va. */}
      <Scene key={ciel} ciel={ciel} attente={premiere ? 450 : 0} />{ciel === 'matin' && <div className="aube" />}
      <div className="txt"><div className="wrap">
        <h1>{t('une_h')}</h1>
        <p className="pour">{t('une_p')}</p>
        <div className="dispo">
          {/* Toujours le même bouton. Avec des poulets, il ouvre la liste ; sans rien à choisir, « Votre demande ». */}
          {contenu && !resteDesPoulets(contenu.offres) ? <button type="button" className="btn" onClick={() => ouvrir({ quoi: 'libre', quantite: 2 })}>{t('cmd_p')}</button> : <Link className="btn" to="/poulets">{t('cmd_p')}</Link>}
          {/* La ligne garde sa place en attendant le nombre : rien ne bouge quand il arrive. */}
          {(!contenu || total > 0) && <p>{total > 0 && <><Compteur n={total} /><span>{t(total > 1 ? 'dispo_jour' : 'dispo_un')}</span></>}</p>}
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
    else if (d.offreId === null) ouvrir({ quoi: 'libre', quantite: d.quantite, pretACuire: d.pretACuire, typeId: d.typeId });
    else { garder('filtres', { typeId: d.typeId, zone: '', quantite: 0, poids: -1 }); void aller('/poulets'); }
  };
  const quoi = !d.nomFr ? nPoulets(d.quantite, langue) : `${tant(d.quantite, nomType(d, langue), langue)}${d.zone && `, ${d.zone}`}`;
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
  const restent = contenu?.offres.filter((o) => o.stock > 0) ?? [], presentes = regrouper(restent.filter((o) => !o.disponibleLe)), arrivages = regrouper(restent.filter((o) => o.disponibleLe));
  const offres = [...(presentes.length ? presentes : arrivages)].sort(({ vitrine: a }, { vitrine: b }) => Number(Boolean(b.photoUrl)) - Number(Boolean(a.photoUrl)) || b.stock - a.stock), autres = offres.slice(1, 5);
  if (contenu && !offres.length) return <div className="band"><div className="wrap"><h2>{t('offres_h')}</h2><p className="grand">{t('aucun')}</p></div></div>;
  return (
    <div className="band"><div className="wrap">
      <h2>{t(contenu && !presentes.length ? 'arr_h' : 'offres_h')}</h2>
      <p className="prix-une">{t('prix')}</p>
      <div className={`etal${autres.length ? '' : ' seul'}${vu ? ' vu' : ''}`} ref={etal}>
        {offres[0] ? <Etal groupe={offres[0]} /> : <Attente nombre={1} />}
        {autres.length > 0 && <div className="lignes">{autres.map((g) => <Etal key={g.cle} groupe={g} />)}{offres.length > 5 && <Link className="link" to="/poulets">{t('voir')}</Link>}</div>}
      </div>
    </div></div>
  );
}
function Etal({ groupe }: { groupe: Groupe }) {
  const o = groupe.vitrine, { langue, t } = useLangue(), poids = enChoix(groupe, langue);
  const mention = mentionOffre(o, langue, t);
  return (
    <Link className="offre" to={`/offre/${o.id}`}>
      <span className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}><Image offre={o} /></span>
      <span className="quoi">
        <span className="combien"><span className="num">{nombre(o.stock)}</span> {t(o.stock > 1 ? 'poulets' : 'poulet')}</span>
        <h3>{nomType(o, langue)}</h3>
        <span className="z">{o.zone}, {poids}</span>
        <Jauge offre={o} />
        {mention && <span className="bientot">{mention}</span>}
      </span>
    </Link>
  );
}

/** On fait glisser la limite : le poulet vivant d'un côté, prêt à cuire de l'autre. « Livré par Babacar. » change de couleur avec la limite : sombre sur le jaune, blanc sur le rouge. */
function Duo() {
  const { t } = useLangue();
  const [part, setPart] = useState(50);
  return (
    <>
      <div className="band haut-duo"><div className="wrap"><h2>{t('duo_h')}</h2><p>{t('duo_p')}</p></div></div>
      <div className="duo" style={{ '--x': `${part}%` } as CSSProperties}>
        <div className="p1"><h2>{t('vivant')}</h2><p>{t('vivant_p')}</p><img className="g" src="/images/vivant.webp" width="1024" height="1024" loading="lazy" alt={t('a_vivant')} /></div>
        <div className="p2"><p className="suite" aria-hidden="true">{t('vivant_p')}</p><h2>{t('pret')}</h2><p>{t('pret_p')}</p><img className="g" src="/images/pret.webp" width="1024" height="1024" loading="lazy" alt={t('a_pret')} /><small className="illu">{t('illus')}</small></div>
        <input type="range" min="6" max="94" value={part} aria-label={t('a_duo')} onChange={(e) => setPart(Number(e.target.value))} />
        <div className="barre"><b><svg viewBox="0 0 30 20" fill="none" stroke="#07281c" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 3L2 10l7 7M21 3l7 7-7 7" /></svg></b></div>
      </div>
    </>
  );
}

function Livraison() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const a = contenu?.accueil;
  return (
    <div className="livre band" id="livraison"><div className="wrap">
      <CarteLivraison />
      <div className="tx"><h2>{t('livre_h')}</h2>
        <dl>
          <div><dt>Dakar</dt><dd className="r">{t('gratuite')}</dd><dd className="x">{t('dk_p')}</dd></div>
          <div><dt>{t('regions')}</dt><dd className="r p">{t('payante')}</dd><dd className="x">{t('reg_p')}</dd></div>
          {a && a.moyensPaiement.length > 0 && <div><dt>{t('paiement')}</dt><dd className="x">{remplir(t('pay_apres'), { moyens: listeMoyens(a.moyensPaiement, langue) })}</dd></div>}
        </dl>
      </div>
    </div></div>
  );
}

/** La fête activée par Babacar, juste après l'ouverture. Pour un anniversaire, « Votre demande » commence avec cette occasion. */
function LaFete() {
  const { langue } = useLangue();
  const { ouvrir } = useFeuille();
  const { contenu } = useContenu(), fete = contenu?.accueil.fete;
  return fete && <Fete key={fete.code} fete={fete} offres={contenu!.offres} langue={langue} commander={() => ouvrir({ quoi: 'libre', ...(fete.code === 'ANNIVERSAIRE' ? { quantite: 10, occasion: 'ANNIVERSAIRE' as const } : { quantite: 2 }) })} />;
}

/**
 * Le client touche une occasion, un nombre de départ se propose, et la troupe suit ce nombre. L'occasion est facultative : on la retouche pour l'enlever.
 * Jusqu'à 49 poulets, il va choisir dans la liste. À partir de 50, ou sans rien à choisir dans la liste, « Votre demande » s'ouvre.
 */
function Gros() {
  const { langue, t } = useLangue();
  const { ouvrir } = useFeuille();
  const aller = useNavigate();
  const [n, setN] = useState(10);
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const { contenu } = useContenu();
  const demander = n >= GRAND || Boolean(contenu && !resteDesPoulets(contenu.offres)), quoi = nPoulets(n, langue);
  const suivre = () => {
    if (demander) return ouvrir({ quoi: 'libre', quantite: n, occasion });
    garder('filtres', { typeId: null, zone: '', quantite: n, poids: -1 });
    void aller('/poulets', { state: { occasion } satisfies Chemin });
  };
  return (
    <div className="gros band"><div className="wrap">
      <h2 id="occ">{t('occ_h')}</h2>
      <div className="occasions" role="group" aria-labelledby="occ">{OCCASIONS.map(([o, depart], i) => <button type="button" key={o} aria-pressed={occasion === o} onClick={() => { if (occasion === o) return setOccasion(null); setOccasion(o); setN(depart); }}>{t('occ')[i]}</button>)}</div>
      <label className="cache" htmlFor="occ-n">{t('combien')}</label>
      <Quantite id="occ-n" valeur={n} changer={setN} grand />
      <p>{t('occ_p')}</p>
      <button type="button" className="btn" onClick={suivre}>{remplir(t(demander ? 'dem_n' : 'occ_n'), { quoi })}</button>
    </div><Troupe quantite={n} /></div>
  );
}
