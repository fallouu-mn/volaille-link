import './pied.css';
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { jourDakar, lienWhatsApp } from '../../../partage/metier.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { useFeuille } from './Feuille.tsx';
import { enHeure, enHeureExacte, enNumero, repond, touteHeure } from './mots.ts';
import { calme } from './mouvement.ts';
import { Volaille, type Plumage } from './Volaille.tsx';

/** « Il est 14 h 05 à Dakar. Babacar répond jusqu'à minuit. » L'heure de Dakar est l'heure universelle. */
function HeureDakar() {
  const { t, langue } = useLangue();
  const { contenu } = useContenu();
  const [, regarder] = useState(0);
  useEffect(() => { const i = setInterval(() => regarder((n) => n + 1), 15_000); return () => clearInterval(i); }, []);
  if (!contenu) return null;
  const a = contenu.accueil, la = repond(a);
  return <p className={la ? 'la' : 'la non'}><i /><span><span>{remplir(t('pd_heure'), { h: enHeureExacte(new Date(), langue) })}</span> <span>{remplir(t(touteHeure(a) ? 'h_tout' : la ? 'pd_la' : 'pd_non'), { a: enHeure(a.heureDebut, langue), b: enHeure(a.heureFin, langue) })}</span></span></p>;
}

const PERCHES: Record<'tel' | 'large', readonly (readonly [Plumage, place: number, taille: number])[]> = {
  tel: [['chair', 0.2, 1], ['coquelet', 0.5, 0.72], ['pays', 0.8, 1.05]], large: [['fermier', 0.12, 0.95], ['chair', 0.3, 1.05], ['coquelet', 0.47, 0.72], ['pays', 0.66, 1.12], ['chair', 0.86, 0.9]],
};
const POINTS = 44;
const estNuit = (): boolean => { const h = new Date().getUTCHours(); return h < 6 || h >= 20; };

/** Un vrai fil tendu. On le touche, il vibre, et les poulets perchés suivent. La nuit, à Dakar, ils dorment ; le doigt les réveille un instant. */
function Perche() {
  const dessin = useRef<SVGSVGElement>(null), corde = useRef<SVGPathElement>(null), [t, setT] = useState<{ l: number; h: number } | null>(null), [nuit, setNuit] = useState(estNuit);
  const gestes = useRef<{ bouger: (e: PointerEvent) => void } | null>(null);
  useEffect(() => { const m = setInterval(() => setNuit(estNuit()), 60_000); return () => clearInterval(m); }, []);
  useEffect(() => {
    const e = dessin.current!, veille = new ResizeObserver(() => setT((x) => (x?.l === e.clientWidth && x.h === e.clientHeight ? x : { l: e.clientWidth, h: e.clientHeight })));
    veille.observe(e);
    return () => veille.disconnect();
  }, []);
  const tel = !t || t.l < 700, poulets = PERCHES[tel ? 'tel' : 'large'], echelle = t ? Math.min(t.l / (tel ? 680 : 1080), 1, t.h / 215) : 1;
  useEffect(() => {
    if (!t) return;
    const e = dessin.current!, places = [...e.querySelectorAll<SVGGElement>('.p')], base = t.h - 22, y = new Float32Array(POINTS + 1), v = new Float32Array(POINTS + 1), reveils = new Map<Element, ReturnType<typeof setTimeout>>();
    let image = 0, avant = 0;
    const haut = (q: number): number => { const f = q * POINTS, i = Math.min(POINTS - 1, Math.floor(f)); return base + Math.sin(Math.PI * q) * 13 + y[i]! + (y[i + 1]! - y[i]!) * (f - i); };
    const dessiner = () => {
      let d = '';
      for (let i = 0; i <= POINTS; i++) d += `${i ? 'L' : 'M'}${((i / POINTS) * t.l).toFixed(1)} ${haut(i / POINTS).toFixed(1)}`;
      corde.current!.setAttribute('d', d);
      places.forEach((p, i) => { const x = poulets[i]![1]; p.setAttribute('transform', `translate(${x * t.l} ${haut(x)}) rotate(${Math.atan2(haut(x + 0.012) - haut(x - 0.012), 0.024 * t.l) * 57.3 * 0.8})`); });
    };
    const vibrer = () => {
      let fort = 0;
      for (let r = 0; r < 3; r++) {
        for (let i = 1; i < POINTS; i++) { v[i]! += (y[i - 1]! + y[i + 1]! - 2 * y[i]!) * 0.28 - y[i]! * 0.006; v[i]! *= 0.984; }
        for (let i = 1; i < POINTS; i++) { y[i]! += v[i]!; fort = Math.max(fort, Math.abs(y[i]!), Math.abs(v[i]!)); }
      }
      if (fort <= 0.12) { y.fill(0); v.fill(0); }
      dessiner();
      image = fort > 0.12 ? requestAnimationFrame(vibrer) : 0;
    };
    const pincer = (x: number, force: number) => {
      if (calme()) return;
      const c = (x / t.l) * POINTS;
      for (let i = 1; i < POINTS; i++) v[i]! += force * Math.exp(-((i - c) ** 2) / 7);
      image ||= requestAnimationFrame(vibrer);
    };
    gestes.current = { bouger: (g) => {
      const b = e.getBoundingClientRect(), x = g.clientX - b.left, ici = g.clientY - b.top, h = haut(Math.max(0, Math.min(1, x / t.l)));
      places.forEach((p, i) => { if (Math.abs(poulets[i]![1] * t.l - x) < 90) { p.classList.add('leve'); clearTimeout(reveils.get(p)); reveils.set(p, setTimeout(() => p.classList.remove('leve'), 2600)); } });
      if (g.type === 'pointerdown') pincer(x, 7); else if ((avant - h) * (ici - h) < 0) pincer(x, (ici > avant ? 1 : -1) * 4.5);
      avant = ici;
    } };
    dessiner();
    // Il vibre une fois quand on arrive au bout de la page.
    const veille = new IntersectionObserver((l) => { if (l.at(-1)!.isIntersecting) { pincer(t.l * 0.7, -7); veille.disconnect(); } }), bout = e.closest('.site')?.querySelector('.bout');
    if (bout) veille.observe(bout);
    return () => { cancelAnimationFrame(image); veille.disconnect(); reveils.forEach(clearTimeout); gestes.current = null; };
  }, [poulets, t]);
  const bouger = (e: PointerEvent) => gestes.current?.bouger(e);
  return (
    <svg className={nuit ? 'perche nuit' : 'perche'} ref={dessin} aria-hidden="true" onPointerMove={bouger} onPointerDown={bouger}>
      {t && <><path ref={corde} fill="none" stroke="var(--orange)" strokeWidth={5} strokeLinecap="round" />
        {poulets.map(([plumage, x, s], i) => <g className="p" key={x} style={{ '--r': `-${i * 0.8}s` } as CSSProperties}><g transform={`scale(${(i % 2 ? -1 : 1) * s * echelle} ${s * echelle}) translate(-98 -170)`}><Volaille plumage={plumage} /></g></g>)}</>}
    </svg>
  );
}

const NOM = [...'Volaille Link'];
export function Pied() {
  const { t, langue, changer } = useLangue();
  const { ouvrir } = useFeuille();
  const a = useContenu().contenu?.accueil;
  const pied = useRef<HTMLElement>(null), bout = useRef<HTMLDivElement>(null), mot = useRef<HTMLParagraphElement>(null);

  // Assez petit pour l'écran, il attend sous la page et se découvre à la fin. Ses mouvements ne vivent que lorsqu'on y arrive.
  useEffect(() => {
    const e = pied.current!, b = bout.current!;
    const coller = () => { e.classList.toggle('colle', !calme() && e.offsetHeight <= innerHeight); };
    const taille = new ResizeObserver(coller);
    taille.observe(e); addEventListener('resize', coller);
    // Le haut du pied de page est vu dès que la fin de la page est à moins de sa hauteur du bas de l'écran.
    const minuteries: ReturnType<typeof setTimeout>[] = [];
    let allume = false;
    const voir = () => {
      const loin = b.getBoundingClientRect().top - innerHeight;
      e.classList.toggle('dort', loin > e.offsetHeight);
      if (loin < 90 && !allume && !calme()) { allume = true; [...mot.current!.children].forEach((l, i) => minuteries.push(setTimeout(() => l.classList.add('lu'), i * 70), setTimeout(() => l.classList.remove('lu'), i * 70 + 420))); }
    };
    const veille = new ResizeObserver(voir);
    voir(); veille.observe(document.documentElement); addEventListener('scroll', voir, { passive: true });
    return () => { taille.disconnect(); veille.disconnect(); minuteries.forEach(clearTimeout); removeEventListener('resize', coller); removeEventListener('scroll', voir); };
  }, []);
  // Au clavier, un lien caché sous la page se découvre avant qu'on l'utilise.
  const decouvrir = () => { if (pied.current!.classList.contains('colle') && bout.current!.getBoundingClientRect().top > innerHeight + 4) scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); };
  const allumer = (e: PointerEvent) => { if (!calme()) for (const l of mot.current!.children) { const b = l.getBoundingClientRect(); l.classList.toggle('lu', Math.abs(e.clientX - (b.left + b.width / 2)) < b.width * 0.9); } };
  const eteindre = () => { for (const l of mot.current!.children) l.classList.remove('lu'); };

  const auteur = <a href="https://falloumn.netlify.app" target="_blank" rel="noopener noreferrer">Fallou Mbacké Ndiaye</a>;
  return (
    <>
      <footer ref={pied} onFocus={decouvrir}>
        <div className="wrap">
          <div className="appel"><h2>{t('fin_h')}</h2><div className="d"><Ecrire /><HeureDakar /></div></div>
          <div className="cols">
            <p>{t('pied_p')}</p>
            <nav aria-label={t('commander')}><h3>{t('commander')}</h3><ul>
              <li><Link to="/poulets">{t('n_poulets')}</Link></li><li><Link to="/poulets#arrivages">{t('arr_h')}</Link></li>
              <li><button type="button" onClick={() => ouvrir({ quoi: 'libre', quantite: 2 })}>{t('dem_b')}</button></li></ul></nav>
            <nav aria-label="Babacar"><h3>Babacar</h3><ul>
              <li><Link to="/babacar">{t('pd_expert')}</Link></li><li><Link to="/#livraison">{t('pd_livr')}</Link></li>
              {a && <li><a href={lienWhatsApp(a.whatsapp, t('bonjour'))} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp : ${enNumero(a.whatsapp)}`}>{enNumero(a.whatsapp).replace(/^\+221\s/, '')}</a></li>}</ul></nav>
            <nav aria-label={t('pd_site')}><h3>{t('pd_site')}</h3><ul>
              {__LEGAL__ && <li><Link to="/conditions">{t('p_conditions')}</Link></li>}<li><Link to="/confidentialite">{t('p_confidentialite')}</Link></li>
              {__LEGAL__ && <li><Link to="/mentions-legales">{t('p_mentions')}</Link></li>}</ul></nav>
          </div>
        </div>
        <Perche />
        <p className="mot" aria-hidden="true" ref={mot} onPointerMove={allumer} onPointerDown={allumer} onPointerLeave={eteindre} onPointerUp={eteindre} onPointerCancel={eteindre}>{NOM.map((c, i) => (c === ' ' ? ' ' : <span key={i}>{c}</span>))}</p>
        <div className="wrap"><div className="fin">
          <span>© {jourDakar().slice(0, 4)} Volaille Link</span>
          <div className="lg" role="group" aria-label={t('a_langue')}><button type="button" lang="fr" aria-pressed={langue === 'fr'} onClick={() => changer('fr')}>Français</button><button type="button" lang="wo" aria-pressed={langue === 'wo'} onClick={() => changer('wo')}>Wolof</button></div>
          {/* Le nom vient à la fin en français, au début en wolof. */}
          <span>{langue === 'fr' ? <>{t('realise')} {auteur}</> : <>{auteur} {t('realise')}</>}</span>
        </div></div>
      </footer>
      <div className="bout" ref={bout} />
    </>
  );
}
