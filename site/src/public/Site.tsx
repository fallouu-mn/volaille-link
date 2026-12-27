import './site.css';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { lienWhatsApp } from '../../../partage/metier.ts';
import { useLangue } from '../langue.tsx';
import { Accueil } from './Accueil.tsx';
import { Commande } from './Commande.tsx';
import { Confidentialite } from './Confidentialite.tsx';
import { Icone, Logo } from './Dessins.tsx';
import { FournisseurContenu, useContenu, type Contenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { Expert } from './Expert.tsx';
import { Fiche } from './Fiche.tsx';
import { Message } from './Message.tsx';
import { enNumero } from './mots.ts';
import { Poulets } from './Poulets.tsx';

/** Le site des clients. `depart` sert aux tests : le contenu est déjà là, sans serveur. */
export function Site({ depart }: { depart?: Contenu }) {
  const { t } = useLangue();
  const { pathname } = useLocation();
  const maniere = useNavigationType();
  const page = useRef<HTMLElement>(null), ici = useRef(pathname);
  useEffect(() => {
    if (ici.current === pathname) return;
    ici.current = pathname;
    // Avec le bouton retour, le téléphone retrouve lui-même la bonne hauteur.
    if (maniere !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
    page.current?.focus({ preventScroll: true });
  }, [pathname, maniere]);
  return (
    <FournisseurContenu depart={depart ?? null}>
      <div className="site">
        <Tete />
        <main ref={page} tabIndex={-1}>
          <Routes>
            <Route path="/" element={<Accueil />} />
            <Route path="/poulets" element={<Poulets />} />
            <Route path="/offre/:id" element={<Fiche />} />
            <Route path="/babacar" element={<Expert />} />
            <Route path="/confidentialite" element={<Confidentialite />} />
            <Route path="*" element={<Message texte={t('introuvable')} />} />
          </Routes>
        </main>
        <Pied />
        <MenuBas />
        <Commande />
      </div>
    </FournisseurContenu>
  );
}

/** La fiche d'une offre fait partie des poulets : le menu le montre. */
const dansPoulets = (chemin: string): 'page' | 'true' | undefined => (chemin === '/poulets' ? 'page' : chemin.startsWith('/offre/') ? 'true' : undefined);

/** L'entrée de Babacar, avec le même mot dans les deux langues. Un lien ordinaire : la page des clients ne prépare et ne demande rien de son espace. */
const ENTREE = { href: '/espace', rel: 'nofollow' };

function Tete() {
  const { langue, changer, t } = useLangue();
  const { pathname } = useLocation();
  const [descendu, setDescendu] = useState(false);
  useEffect(() => {
    const voir = () => setDescendu(window.scrollY > 40);
    voir();
    addEventListener('scroll', voir, { passive: true });
    return () => removeEventListener('scroll', voir);
  }, []);
  return (
    <header className={descendu ? 'on' : pathname === '/babacar' ? 'clair' : undefined}><div className="wrap">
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

function Pied() {
  const { t } = useLangue();
  const a = useContenu().contenu?.accueil;
  return (
    <footer className="band"><div className="wrap haut">
      <div><h2>{t('fin_h')}</h2><Ecrire /></div>
      <ul>
        <li><Link to="/poulets">{t('n_poulets')}</Link></li>
        <li><Link to="/babacar">{t('n_babacar')}</Link></li>
        {a && <li><a href={lienWhatsApp(a.whatsapp, t('bonjour'))} target="_blank" rel="noopener noreferrer">WhatsApp : {enNumero(a.whatsapp)}</a></li>}
        <li><Link to="/confidentialite">{t('vp_h')}</Link></li>
      </ul>
    </div></footer>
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
      {a && <a href={lienWhatsApp(a.whatsapp, t('bonjour'))} target="_blank" rel="noopener noreferrer"><Icone nom="whatsapp" />WhatsApp</a>}
      <a {...ENTREE}><Icone nom="cadenas" />Admin</a>
    </nav>
  );
}
