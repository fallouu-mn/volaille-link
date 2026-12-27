import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { appeler, ErreurApi } from './api.ts';

/** `reprise` : la session s'est terminée pendant le travail. L'écran est posé par-dessus, rien n'est perdu dessous. */
export function Connexion({ reprise = false, entrer }: { reprise?: boolean; entrer: () => void }) {
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const motDePasse = useRef<HTMLInputElement>(null);

  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const champs = new FormData(e.currentTarget);
    setErreur('');
    setEnvoi(true);
    try {
      await appeler('/connexion', 'POST', { telephone: champs.get('telephone'), motDePasse: champs.get('motDePasse') });
      entrer();
    } catch (x) {
      setErreur(x instanceof ErreurApi ? x.message : 'Un problème est survenu. Réessayez.');
      setEnvoi(false);
      motDePasse.current?.select();
    }
  };

  return (
    <div className={reprise ? 'porte dessus' : 'porte'} {...(reprise && { role: 'dialog', 'aria-modal': true, 'aria-label': 'Connexion' })}>
      <form onSubmit={(e) => void envoyer(e)}>
        <h1>Espace de Babacar</h1>
        {reprise && <p role="status">Reconnectez-vous pour continuer. Ce que vous avez écrit est gardé.</p>}
        <label>Numéro de téléphone<input name="telephone" type="tel" autoComplete="username" placeholder="77 000 00 00" maxLength={30} required autoFocus /></label>
        <label>Mot de passe<input ref={motDePasse} name="motDePasse" type="password" autoComplete="current-password" maxLength={200} required /></label>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Entrer'}</button>
        {!reprise && <Link className="link" to="/">Retour au site</Link>}
      </form>
    </div>
  );
}
