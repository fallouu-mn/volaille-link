import './espace.css';
import { useCallback, useEffect, useState } from 'react';
import { premiereVisite, Rideau } from '../public/Rideau.tsx';
import { appeler, ErreurApi, quandSessionFinie, reprendre } from './api.ts';
import { oublierBrouillons } from './Brouillon.tsx';
import { Cadre } from './Cadre.tsx';
import { Connexion } from './Connexion.tsx';

const VU = 'vl-espace-vu';
/** Le rideau à l'entrée, une fois par visite. Son style est celui du site. */
function Entree() {
  const [premiere] = useState(() => premiereVisite(VU));
  return <div className="site"><Rideau premiere={premiere} cle={VU} /></div>;
}

type Etat = 'inconnu' | 'panne' | 'dehors' | 'dedans' | 'finie';

export default function Espace() {
  const [etat, setEtat] = useState<Etat>('inconnu');
  const [erreur, setErreur] = useState('');

  const verifier = useCallback(() => {
    appeler('/moi').then(() => setEtat('dedans')).catch((e: unknown) => {
      // Une panne pendant le travail ne ferme rien : on garde l'écran ouvert.
      if (!(e instanceof ErreurApi && e.code === 401)) setEtat((avant) => (avant === 'inconnu' ? 'panne' : avant));
    });
  }, []);

  useEffect(() => {
    // Si on travaillait, l'écran reste ouvert sous la connexion avec tout ce qui était écrit.
    const arret = quandSessionFinie(() => setEtat((avant) => (avant === 'dedans' || avant === 'finie' ? 'finie' : 'dehors')));
    const retour = () => { if (document.visibilityState === 'visible') verifier(); };
    document.addEventListener('visibilitychange', retour);
    verifier();
    return () => { arret(); document.removeEventListener('visibilitychange', retour); };
  }, [verifier]);

  const sortir = () => {
    setErreur('');
    const dehors = () => { oublierBrouillons(); setEtat('dehors'); };
    appeler('/deconnexion', 'POST').then(dehors).catch((e: unknown) => {
      if (e instanceof ErreurApi && e.code === 401) dehors();
      else setErreur('La déconnexion n’a pas marché. Réessayez.');
    });
  };

  return (
    <div className="espace">
      <title>Espace de Babacar</title>
      <meta name="robots" content="noindex" />
      {/* L'espace se met sur l'écran d'accueil du téléphone. Sur iPhone, c'est obligatoire pour les notifications. */}
      <link rel="manifest" href="/espace.webmanifest" crossOrigin="use-credentials" />
      <link rel="apple-touch-icon" href="/icones/espace-iphone.png" />
      <meta name="apple-mobile-web-app-title" content="Volaille Link" />
      {etat === 'inconnu' && <div className="porte" aria-busy="true" />}
      {etat === 'panne' && <div className="porte"><div className="carte"><h1>Le serveur ne répond pas.</h1><button type="button" className="btn or" onClick={() => { setEtat('inconnu'); verifier(); }}>Réessayer</button></div></div>}
      {etat === 'dehors' && <Connexion entrer={() => setEtat('dedans')} />}
      {(etat === 'dedans' || etat === 'finie') && <div inert={etat === 'finie'}><Cadre sortir={sortir} erreur={erreur} /><Entree /></div>}
      {etat === 'finie' && <Connexion reprise entrer={() => { setEtat('dedans'); reprendre(); }} />}
    </div>
  );
}
