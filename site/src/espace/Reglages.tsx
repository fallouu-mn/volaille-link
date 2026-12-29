import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Fait, Moyen, Reglages as LesReglages } from '../../../partage/modeles.ts';
import { enHeure, touteHeure } from '../public/mots.ts';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { Fetes } from './Fete.tsx';
import { Chiffre, Sur, Volontaire } from './Gestes.tsx';
import { MOYENS, numero as enNumero } from './mots.ts';
import { Notifications } from './Notifications.tsx';
import { ATTENDRE, CarteAImprimer } from './Partage.tsx';
import { SurLeSite } from './SurLeSite.tsx';
import { Tiroir } from './Tiroir.tsx';

/** Un numéro ne se coupe pas en fin de ligne : il se relit mieux. */
const numero = (n: string): string => enNumero(n).replaceAll(' ', '\u00a0');
const suite = (de: number, a: number): number[] => Array.from({ length: a - de + 1 }, (_, i) => de + i);

export function Reglages() {
  const { donnees, faire, dire } = useDonnees();
  const [voulu, setVoulu] = useState<Partial<LesReglages>>({});
  const [nuit, setNuit] = useState<Partial<LesReglages> | null>(null); // les heures choisies, en attente de son accord
  const [ouvert, setOuvert] = useState<'numero' | 'motDePasse' | 'carte' | null>(null);
  if (!donnees) return <><div className="tt"><h1>Réglages</h1></div><Attente /></>;
  // Le choix se voit dès l'appui, puis le serveur le confirme ou le refuse.
  const r = { ...donnees.reglages, ...voulu }, fermer = () => setOuvert(null);
  const changer = async (phrase: string, c: Partial<LesReglages>) => {
    setVoulu((v) => ({ ...v, ...c }));
    try { await faire(phrase, () => appeler<Fait>('/espace/reglages', 'PATCH', c)); } finally {
      setVoulu((v) => Object.fromEntries(Object.entries(v).filter(([k, x]) => c[k as keyof LesReglages] !== x)));
    }
  };
  const choisir = (phrase: string, c: Partial<LesReglages>) => { changer(phrase, c).catch((e: unknown) => dire(phraseErreur(e))); };
  const basculer = (m: Moyen, nom: string) => {
    const garde = r.moyensPaiement.includes(m);
    choisir(garde ? `${nom} : enlevé du site` : `${nom} : ajouté sur le site`, { moyensPaiement: garde ? r.moyensPaiement.filter((x) => x !== m) : [...r.moyensPaiement, m] });
  };
  // La même heure des deux côtés, ou de minuit à minuit : le site dira qu'il répond jour et nuit. On le lui demande avant.
  const changerHeures = (c: Partial<LesReglages>) => { if (touteHeure({ ...r, ...c })) setNuit(c); else { setNuit(null); choisir('Heures changées sur le site', c); } };
  const heures = (nom: string, cle: 'heureDebut' | 'heureFin', liste: number[]) => (
    <select aria-label={nom} value={r[cle]} onChange={(e) => changerHeures({ [cle]: Number(e.target.value) })}>{liste.map((h) => <option key={h} value={h}>{enHeure(h, 'fr')}</option>)}</select>
  );
  return (
    <>
      <div className="tt"><h1>Réglages</h1></div>
      <p className="note haut">Chaque changement s’enregistre tout seul.</p>
      <div className="bloc">
        <div className="regl"><span><b>Heures de réponse</b><small>{touteHeure(r) ? 'Le site dit que vous répondez à toute heure' : 'Affichées sur le site'}</small></span><span className="champ">de {heures('Début', 'heureDebut', suite(0, Math.min(r.heureFin, 23)))} à {heures('Fin', 'heureFin', suite(Math.max(r.heureDebut, 1), 24))}</span></div>
        {nuit && <Sur><p><b>Vous répondez vraiment à toute heure ?</b><br />Le site écrira « Babacar répond à toute heure », la nuit aussi.</p>
          <button type="button" className="btn or" onClick={() => { setNuit(null); choisir('Le site dit que vous répondez à toute heure', nuit); }}>Oui, à toute heure</button>
          <button type="button" className="link" onClick={() => setNuit(null)}>Non, garder de {enHeure(r.heureDebut, 'fr')} à {enHeure(r.heureFin, 'fr')}</button></Sur>}
        <div className="regl"><span><b>Avance de la moitié du prix</b><small>À partir de ce nombre de poulets. Les commandes déjà reçues ne changent pas.</small></span><Chiffre valeur={r.seuilAvance} min={1} nom="Avance à partir de" enregistrer={(seuilAvance) => changer('Avance changée sur le site', { seuilAvance })} /></div>
        <div className="regl"><span><b>Numéro WhatsApp</b><small>Reçoit les commandes : {numero(r.whatsapp)}</small></span><span className="act"><button type="button" onClick={() => setOuvert('numero')}>Changer</button></span></div>
      </div>
      <h2>Vos poulets</h2>
      <div className="bloc"><div className="regl"><span><b>Mes poulets</b><small>{donnees.types.length ? donnees.types.map((t) => t.nomFr).join(', ') : 'Aucun pour le moment'}</small></span><span className="act"><Link to="/espace/mes-poulets">Ouvrir</Link></span></div></div>
      <h2>Moyens de paiement</h2>
      <div className="bloc">{MOYENS.map(([m, nom]) => {
        const actif = r.moyensPaiement.includes(m), dernier = actif && r.moyensPaiement.length === 1;
        return <label className="regl" key={m}><span><b>{nom}</b>{dernier && <small>Il en faut au moins un</small>}</span><input className="int" type="checkbox" checked={actif} disabled={dernier} onChange={() => basculer(m, nom)} /></label>;
      })}</div>
      <Notifications cle={r.cleNotifications} rappelA={r.rappelA} changerRappel={(rappelA) => choisir('Heure du rappel changée', { rappelA })} />
      <SurLeSite />
      <Fetes />
      <h2>Votre carte</h2>
      <div className="bloc"><div className="regl"><span><b>Carte avec code QR</b><small>À donner ou à coller. Le code ouvre {r.adresseSite ? 'le site' : 'WhatsApp avec vous'}.{!r.adresseSite && <><br /><b>{ATTENDRE}</b></>}</small></span><span className="act"><button type="button" onClick={() => setOuvert('carte')}>Voir la carte</button></span></div></div>
      <h2>Connexion</h2>
      <div className="bloc"><div className="regl"><span><b>Mot de passe</b><small>Pour entrer dans cet espace</small></span><span className="act"><button type="button" onClick={() => setOuvert('motDePasse')}>Changer</button></span></div></div>
      {ouvert === 'numero' && <Numero actuel={r.whatsapp} fermer={fermer} enregistrer={(whatsapp) => changer('Numéro changé sur le site', { whatsapp })} />}
      {ouvert === 'carte' && <CarteAImprimer numero={r.whatsapp} site={r.adresseSite} fermer={fermer} />}
      {ouvert === 'motDePasse' && <MotDePasse fermer={fermer} />}
    </>
  );
}

/** Une erreur ici enverrait les commandes à quelqu'un d'autre : deux appuis, et le numéro relu entre les deux. */
function Numero({ actuel, fermer, enregistrer }: { actuel: string; fermer: () => void; enregistrer: (n: string) => Promise<void> }) {
  const [saisi, setSaisi] = useState('');
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, 'numero');
  return (
    <Tiroir titre="Numéro WhatsApp" fermer={fermer}>
      <p>Aujourd’hui, les commandes arrivent au <b>{numero(actuel)}</b>.</p>
      <Formulaire cle="numero" onSubmit={(e) => e.preventDefault()}>
        <label>Nouveau numéro<input name="numero" type="tel" inputMode="tel" autoComplete="off" maxLength={30} placeholder="77 000 00 00" value={saisi} onChange={(e) => { setSaisi(e.target.value); setErreur(''); }} /></label>
        <p className="note">Pour entrer dans cet espace, votre numéro de connexion ne change pas.</p>
        <p className="err" role="alert">{erreur}</p>
        <Volontaire key={saisi} texte="Changer le numéro" question={`Les commandes iront au ${saisi.trim()} ?`} note="Relisez chaque chiffre. Les clients écriront à ce numéro dès maintenant." oui="Oui, c’est le bon numéro" libre={!envoi && saisi.replace(/\D/g, '').length >= 9} faire={() => void envoyer(() => enregistrer(saisi))} />
      </Formulaire>
    </Tiroir>
  );
}

function MotDePasse({ fermer }: { fermer: () => void }) {
  const { dire } = useDonnees();
  const [vu, setVu] = useState(false);
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer);
  const type = vu ? 'text' : 'password';
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), actuel = String(f.get('actuel') ?? ''), nouveau = String(f.get('nouveau') ?? '');
    if (!actuel || !nouveau) { setErreur('Remplissez les deux mots de passe.'); return; }
    if (nouveau !== f.get('encore')) { setErreur('Les deux nouveaux mots de passe sont différents.'); return; }
    void envoyer(async () => {
      const { fermees } = await appeler<{ fermees: number }>('/mot-de-passe', 'POST', { actuel, nouveau });
      dire(fermees ? 'Mot de passe changé. Vos autres appareils sont déconnectés.' : 'Mot de passe changé');
    });
  };
  return (
    <Tiroir titre="Changer le mot de passe" fermer={fermer}>
      <form noValidate onSubmit={valider} onInput={() => setErreur('')}>
        <label>Mot de passe actuel<input name="actuel" type={type} autoComplete="current-password" maxLength={200} /></label>
        <label>Nouveau mot de passe<input name="nouveau" type={type} autoComplete="new-password" maxLength={200} /></label>
        <label>Encore une fois<input name="encore" type={type} autoComplete="new-password" maxLength={200} /></label>
        <p className="note">Au moins 12 caractères, sans votre numéro. Trois ou quatre mots faciles à retenir vont très bien.</p>
        <label className="co"><input className="int" type="checkbox" checked={vu} onChange={(e) => setVu(e.target.checked)} />Voir ce que j’écris</label>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Changer le mot de passe'}</button>
      </form>
    </Tiroir>
  );
}
