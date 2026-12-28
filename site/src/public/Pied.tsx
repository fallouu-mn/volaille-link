import { Link } from 'react-router';
import { jourDakar, lienWhatsApp } from '../../../partage/metier.ts';
import { useLangue } from '../langue.tsx';
import { Logo } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { enNumero } from './mots.ts';

export function Pied() {
  const { t, langue } = useLangue();
  const a = useContenu().contenu?.accueil;
  const auteur = <a href="https://falloumn.netlify.app" target="_blank" rel="noopener noreferrer">Fallou Mbacké Ndiaye</a>;
  return (
    <footer className="band"><div className="wrap">
      <div className="appel"><h2>{t('fin_h')}</h2><Ecrire /></div>
      <div className="pied">
        <div className="marque"><Link className="logo" to="/" aria-label={t('a_accueil')}><Logo />Volaille Link</Link><p>{t('pied_p')}</p></div>
        <nav aria-label={t('a_pied')}>
          <ul>
            <li><Link to="/poulets">{t('n_poulets')}</Link></li>
            <li><Link to="/babacar">{t('n_babacar')}</Link></li>
            {a && <li><a href={lienWhatsApp(a.whatsapp, t('bonjour'))} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp : ${enNumero(a.whatsapp)}`}>WhatsApp</a></li>}
          </ul>
          <ul>
            {__LEGAL__ && <li><Link to="/conditions">{t('p_conditions')}</Link></li>}
            <li><Link to="/confidentialite">{t('p_confidentialite')}</Link></li>
            {__LEGAL__ && <li><Link to="/mentions-legales">{t('p_mentions')}</Link></li>}
          </ul>
        </nav>
      </div>
      {/* Le nom vient à la fin en français, au début en wolof. */}
      <div className="fin"><p>© {jourDakar().slice(0, 4)} Volaille Link</p><p>{langue === 'fr' ? <>{t('realise')} {auteur}</> : <>{auteur} {t('realise')}</>}</p></div>
    </div></footer>
  );
}
