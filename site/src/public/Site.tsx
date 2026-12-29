import './site.css';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { lienWhatsApp } from '../../../partage/metier.ts';
import { useLangue } from '../langue.tsx';
import { Accueil } from './Accueil.tsx';
import { useCiel } from './ciel.ts';
import { Commande } from './Commande.tsx';
import { Confidentialite } from './Confidentialite.tsx';
import { Icone, Logo } from './Dessins.tsx';
import { FournisseurContenu, useContenu, type Contenu } from './Donnees.tsx';
import { Expert } from './Expert.tsx';
import { Fiche } from './Fiche.tsx';
import { Conditions, Mentions } from './Legal.tsx';
import { Message } from './Message.tsx';
import { Pied } from './Pied.tsx';
import { Poulets } from './Poulets.tsx';
import { premiereVisite, Rideau } from './Rideau.tsx';
import { Secours } from './Secours.tsx';
import { useTransitions } from './transitions.ts';

/** Le site des clients. `depart` sert aux tests : le contenu est déjà là, sans serveur. */
export function Site({ depart }: { depart?: Contenu }) {
  const { t } = useLangue();
  const page = useRef<HTMLElement>(null), trait = useRef<SVGPathElement>(null);
  const [premiere] = useState(premiereVisite);
  const montree = useTransitions(page, trait);
  // « Prochains arrivages » et « Livraison », dans le pied de page : la partie peut arriver un peu après la page.
  useEffect(() => {
    if (!montree.hash) return;
    let essais = 0;
    const m = setInterval(() => { const e = document.getElementById(montree.hash.slice(1)); if (e || ++essais > 40) clearInterval(m); e?.scrollIntoView({ block: 'start', behavior: 'instant' }); }, 50);
    return () => clearInterval(m);
  }, [montree.hash, montree.key]);
  return (
    <FournisseurContenu depart={depart ?? null}>
      <div className={premiere ? 'site premiere' : 'site'}>
        <Tete />
        <main ref={page} tabIndex={-1}>
          <Secours adresse={montree.pathname} sinon={<EnPanne />}><Routes location={montree}>
            <Route path="/" element={<Accueil />} />
            <Route path="/poulets" element={<Poulets />} />
            <Route path="/offre/:id" element={<Fiche />} />
            <Route path="/babacar" element={<Expert />} />
            <Route path="/confidentialite" element={<Confidentialite />} />
            {__LEGAL__ && <Route path="/conditions" element={<Conditions />} />}
            {__LEGAL__ && <Route path="/mentions-legales" element={<Mentions />} />}
            <Route path="*" element={<Message texte={t('introuvable')} />} />
          </Routes></Secours>
        </main>
        <Pied />
        <MenuBas />
        <Commande />
        <svg className="trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path ref={trait} pathLength={1} d="M-20 8C30-6 80 4 118 10C70 18 20 24-14 34C30 32 80 34 116 40C70 46 24 52-14 62C30 58 80 62 116 68C70 76 24 82-14 92C40 88 80 92 124 100" /></svg>
        <Rideau premiere={premiere} />
      </div>
    </FournisseurContenu>
  );
}

function EnPanne() {
  const { t } = useLangue();
  return <div className="band seule"><div className="wrap"><h1>{t('panne')}</h1><button type="button" className="btn" onClick={() => location.reload()}>{t('reessayer')}</button></div></div>;
}

/** La fiche d'une offre fait partie des poulets : le menu le montre. */
const dansPoulets = (chemin: string): 'page' | 'true' | undefined => (chemin === '/poulets' ? 'page' : chemin.startsWith('/offre/') ? 'true' : undefined);

/** L'entrée de Babacar, avec le même mot dans les deux langues. Un lien ordinaire : la page des clients ne prépare et ne demande rien de son espace. */
const ENTREE = { href: '/espace', rel: 'nofollow' };

function Tete() {
  const { langue, changer, t } = useLangue();
  const { pathname } = useLocation();
  const [descendu, setDescendu] = useState(false);
  const sombre = useCiel() === 'nuit' && pathname === '/' || pathname === '/babacar';
  useEffect(() => {
    const voir = () => setDescendu(window.scrollY > 40);
    voir();
    addEventListener('scroll', voir, { passive: true });
    return () => removeEventListener('scroll', voir);
  }, []);
  return (
    <header className={descendu ? 'on' : sombre ? 'clair' : undefined}><div className="wrap">
      <Link className="logo" to="/" aria-label={t('a_accueil')}><Logo />Volaille Link</Link>
      <nav aria-label={t('a_menu')}><Link to="/poulets" aria-current={dansPoulets(pathname)}>{t('n_poulets')}</Link><NavLink to="/babacar">{t('n_babacar')}</NavLink></nav>
      <div className="lang" role="group" aria-label={t('a_langue')}>
        <button type="button" lang="fr" aria-pressed={langue === 'fr'} onClick={() => changer('fr')}>Français</button>
        <button type="button" lang="wo" aria-pressed={langue === 'wo'} onClick={() => changer('wo')}>Wolof</button>
      </div>
      <a className="admin" {...ENTREE}>Admin</a>
    </div></header>
  );
}

function MenuBas() {
  const { t } = useLangue();
  const { pathname } = useLocation();
  const a = useContenu().contenu?.accueil;
  return (
    <nav className="bas" aria-label={t('a_menu')}>
      <NavLink to="/" end><Icone nom="accueil" />{t('n_accueil')}</NavLink>
      <Link to="/poulets" aria-current={dansPoulets(pathname)}><Icone nom="poulets" />{t('n_poulets')}</Link>
      <NavLink to="/babacar"><Icone nom="babacar" />{t('n_babacar')}</NavLink>
      {/* Sa place est là avant le numéro : les autres boutons ne bougent pas quand il arrive. */}
      <a href={a && lienWhatsApp(a.whatsapp, t('bonjour'))} aria-disabled={!a || undefined} target="_blank" rel="noopener noreferrer"><Icone nom="whatsapp" />WhatsApp</a>
      <a {...ENTREE}><Icone nom="cadenas" />Admin</a>
    </nav>
  );
}
