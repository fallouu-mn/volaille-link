import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Link, useNavigate } from 'react-router';
import { lienWhatsApp } from '../../../partage/metier.ts';
import { nomGenre, remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Poulet } from '../Poulet.tsx';
import { Attente, Carte } from './Carte.tsx';
import { Assiette, Icone, Scene, Telephone, Troupe } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille } from './Feuille.tsx';
import { derniereCommande, garder, oublierClient, type Derniere } from './memoire.ts';
import { listeMoyens, nombre, nomType, repond } from './mots.ts';
import { useTitre } from './titre.ts';
import { Voix } from './Voix.tsx';

export function Accueil() {
  const { t } = useLangue();
  useTitre(t('titre'));
  return <><Ouverture /><Encore /><Lien /><Offres /><Duo /><Expert /><Livraison /><Avis /><Fete /><Gros /></>;
}

function Ouverture() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const total = contenu?.accueil.disponibles ?? 0, arrivages = contenu?.offres.some((o) => o.disponibleLe && o.stock > 0);
  const { ouvrir } = useFeuille();
  return (
    <div className="hero">
      <Scene />
      <div className="txt"><div className="wrap">
        <h1>{t('titre')}</h1>
        <div className="dispo">
          {/* Sans aucun poulet à montrer, « Grande quantité » passe devant. */}
          {contenu && !total && !arrivages ? <button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: 200 })}>{t('gros_b')}</button> : <Link className="btn" to="/poulets">{t('voir')}</Link>}
          {total > 0 && <p><span className="num">{nombre(total)}</span><span>{t('dispo_jour')}</span></p>}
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

/** Le trait qui passe par le centre des trois ronds. Il se dessinera au défilement à l'étape 5. */
function useFil(liste: RefObject<HTMLOListElement | null>): string {
  const [d, setD] = useState('');
  useLayoutEffect(() => {
    const ol = liste.current;
    if (!ol) return;
    const tracer = () => {
      const b = ol.getBoundingClientRect(), debout = innerWidth <= 760;
      const p = [...ol.querySelectorAll('.rond')].map((r) => { const q = r.getBoundingClientRect(); return [q.left - b.left + q.width / 2, q.top - b.top + q.height / 2] as const; });
      if (!b.width || p.length < 3) return;
      const [x0, y0] = p[0]!;
      let trait = debout ? `M${x0} -34L${x0} ${y0}` : `M${-innerWidth * 0.2} ${y0 + 60}Q${x0 - 80} ${y0 + 70} ${x0} ${y0}`;
      for (let i = 1; i < 3; i++) {
        const [ax, ay] = p[i - 1]!, [cx, cy] = p[i]!;
        trait += debout ? `C${ax} ${ay + 110} ${cx} ${cy - 110} ${cx} ${cy}` : `C${ax + (cx - ax) * 0.6} ${ay - 70} ${ax + (cx - ax) * 0.4} ${cy + 70} ${cx} ${cy}`;
      }
      setD(trait);
    };
    const veille = new ResizeObserver(tracer);
    veille.observe(ol);
    return () => veille.disconnect();
  }, [liste]);
  return d;
}

function Lien() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const liste = useRef<HTMLOListElement>(null);
  const d = useFil(liste);
  // Les zones viennent des offres visibles, jamais d'une liste écrite d'avance.
  const zones = [...new Set(contenu?.offres.filter((o) => o.stock > 0).map((o) => o.zone))];
  return (
    <div className="lien band"><div className="wrap">
      <h2>{t('lien_h')}</h2>
      <ol ref={liste}>
        <li><div className="rond"><Poulet typeId={1} /></div><div><h3>{t('e1_h')}</h3><p>{zones.length ? remplir(t('e1_p'), { zones: zones.join(', ') }) : t('e1_vide')}</p></div></li>
        <li><div className="rond"><Telephone /></div><div><h3>{t('e2_h')}</h3><p>{t('e2_p')}</p></div></li>
        <li><div className="rond"><Assiette /></div><div><h3>{t('e3_h')}</h3><p>{t('e3_p')}</p></div></li>
        <li className="fil" aria-hidden="true"><svg><path d={d} /></svg></li>
      </ol>
    </div></div>
  );
}

function Offres() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const rail = useRef<HTMLDivElement>(null);
  const presentes = contenu?.offres.filter((o) => !o.disponibleLe && o.stock > 0) ?? [], arrivages = contenu?.offres.filter((o) => o.disponibleLe && o.stock > 0) ?? [];
  const offres = presentes.length ? presentes : arrivages;
  const pousser = (sens: number) => {
    const largeur = rail.current?.querySelector<HTMLElement>('.offre')?.offsetWidth ?? 0;
    rail.current?.scrollBy({ left: sens * largeur * 1.05, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };
  if (contenu && !offres.length) return <div className="band"><div className="wrap"><h2>{t('offres_h')}</h2><p className="grand">{t('aucun')}</p></div></div>;
  return (
    <div className="band"><div className="wrap">
      <div className="tetiere">
        <h2>{t(contenu && !presentes.length ? 'arr_h' : 'offres_h')}</h2>
        {offres.length > 3 && <div className="fl"><button type="button" aria-label={t('a_avant')} onClick={() => pousser(-1)}><Icone nom="avant" epaisseur={2.6} /></button><button type="button" aria-label={t('a_apres')} onClick={() => pousser(1)}><Icone nom="apres" epaisseur={2.6} /></button></div>}
      </div>
      <div className="rail" ref={rail} tabIndex={0} role="region" aria-label={t('n_poulets')}>{contenu ? offres.map((o) => <Carte key={o.id} offre={o} />) : <Attente />}</div>
    </div></div>
  );
}

function Duo() {
  const { t } = useLangue();
  return (
    <>
      <div className="band haut-duo"><div className="wrap"><h2>{t('duo_h')}</h2><p>{t('duo_p')}</p></div></div>
      <div className="duo">
        <div className="p1"><h2>{t('vivant')}</h2><p>{t('vivant_p')}</p><img className="g" src="/images/vivant.webp" width="1024" height="1024" loading="lazy" alt={t('a_vivant')} /></div>
        <div className="p2"><h2>{t('pret')}</h2><p>{t('pret_p')}</p><img className="g" src="/images/pret.webp" width="1024" height="1024" loading="lazy" alt={t('a_pret')} /><small className="illu">{t('illu')}</small></div>
        <div className="barre" />
      </div>
    </>
  );
}

export function Heure() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  if (!contenu) return null;
  const { heureDebut: a, heureFin: b } = contenu.accueil, la = repond(contenu.accueil);
  return <p className={la ? 'heure la' : 'heure'}>{remplir(t(la ? 'h_la' : 'h_non'), { a, b })}</p>;
}

function Expert() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const a = contenu?.accueil;
  return (
    <div className="expert band"><div className={a?.photoUrl ? 'wrap' : 'wrap sans'}>
      {a?.photoUrl && <div className="portrait"><img src={a.photoUrl} alt="Babacar" loading="lazy" /></div>}
      <div className="tx"><h2>{t('ex_h')}</h2><p>{t('ex_p')}</p>{a?.vocalUrl && <Voix url={a.vocalUrl} />}<Heure />{a?.photoUrl && <Questions whatsapp={a.whatsapp} />}</div>
      {a && !a.photoUrl && <div className="cote"><Questions whatsapp={a.whatsapp} /></div>}
    </div></div>
  );
}
function Questions({ whatsapp }: { whatsapp: string }) {
  const { t } = useLangue();
  return <><h3>{t('ex_q')}</h3><div className="quest">{t('ex_qs').map((q) => <a key={q} href={lienWhatsApp(whatsapp, `${t('bonjour')} ${q}`)} target="_blank" rel="noopener noreferrer">{q}</a>)}</div></>;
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
  return (
    <div className="livre band"><div className="wrap">
      <svg className="carte" viewBox="0 0 500 365" role="img" aria-label={t('a_carte')}>
        {regions.map((r) => <path key={r.n} d={r.d} className={r === dakar ? 'dk' : undefined} />)}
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

function Gros() {
  const { t } = useLangue();
  const { ouvrir } = useFeuille();
  return (
    <div className="gros band"><div className="wrap"><h2>{t('gros_h')}</h2><p>{t('gros_p')}</p>
      <button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: 200 })}>{t('gros_b')}</button></div><Troupe /></div>
  );
}
