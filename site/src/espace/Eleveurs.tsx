import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Eleveur, Fait } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Formulaire, oublierBrouillon } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees } from './Donnees.tsx';
import { numero, useAOuvrir } from './mots.ts';
import { Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';

export function Eleveurs() {
  const { donnees, commande } = useDonnees();
  const [choisi, setOuvert] = useState<Eleveur | 'nouveau' | null>(null), [ajoute, setAjoute] = useState<{ id: number; nom: string } | null>(null);
  // Une commande à finir d'abord, ouverte depuis sa fiche, prend la place. En la fermant, on y revient.
  const ouvert = commande === null ? choisi : null;
  useAOuvrir(donnees?.eleveurs, setOuvert);
  return (
    <>
      <div className="tt"><h1>Éleveurs</h1><button type="button" className="btn or" onClick={() => setOuvert('nouveau')}>Ajouter un éleveur</button></div>
      {!donnees ? <Attente /> : (
        <div className="bloc">
          {donnees.eleveurs.map((e) => (
            <button type="button" key={e.id} className="rg" onClick={() => setOuvert(e)}>
              <span className="m"><b>{e.nom}</b><small>{e.telephone && <>{numero(e.telephone)}<br /></>}{e.adresse}</small>{e.exemple && <small className="alerte">Exemple, jamais sur le site</small>}</span>
              <span className="dr"><b>{e.poulets} poulets</b><small>{e.exemple ? e.zone : e.actif ? `Sur le site : ${e.zone}` : 'Caché du site'}</small></span>
            </button>
          ))}
          {!donnees.eleveurs.length && <p className="vide-e">Aucun éleveur pour le moment. Ajoutez le premier pour mettre ses poulets sur le site.</p>}
        </div>
      )}
      <p className="note">Les clients voient seulement la zone. Le nom, le téléphone et l’adresse restent ici.</p>
      {ouvert && <FicheEleveur eleveur={ouvert === 'nouveau' ? null : ouvert} fermer={() => setOuvert(null)} suite={(id, nom) => { setOuvert(null); setAjoute({ id, nom }); }} />}
      {ajoute && <Tiroir garderBandeau titre={`${ajoute.nom} est ajouté`} fermer={() => setAjoute(null)}>
        <p className="note">Il manque ses poulets pour que les clients les voient.</p>
        <Link className="btn or" to="/espace/stocks" state={{ ajouter: true, eleveur: ajoute.id }}>Ajouter ses poulets</Link>
        <button type="button" className="link" onClick={() => setAjoute(null)}>Plus tard</button>
      </Tiroir>}
    </>
  );
}

/** Sa fiche. `suite` : ce qui vient après un ajout, dans le même panneau. `debut` : il manque un éleveur pour ajouter des poulets. */
export function FicheEleveur({ eleveur, fermer, suite, debut = false }: { eleveur: Eleveur | null; fermer: () => void; suite?: (id: number, nom: string) => void; debut?: boolean }) {
  const { faire } = useDonnees();
  const cle = eleveur ? `eleveur-${eleveur.id}` : 'eleveur';
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const envoyer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim();
    if (!v('nom') || !v('zone')) { setErreur('Il faut au moins le nom et la zone.'); return; }
    const saisie = { nom: v('nom'), telephone: v('telephone') || null, adresse: v('adresse') || null, zone: v('zone'), notes: v('notes') || null, actif: !eleveur || f.has('actif') };
    setEnvoi(true);
    try {
      const { id } = await faire(eleveur ? 'Éleveur modifié' : `${saisie.nom} est ajouté`, () => appeler<Fait & { id: number }>(eleveur ? `/espace/eleveurs/${eleveur.id}` : '/espace/eleveurs', eleveur ? 'PUT' : 'POST', saisie));
      oublierBrouillon(cle);
      if (!eleveur && suite) suite(id, saisie.nom); else fermer();
    } catch (x) { setErreur(phraseErreur(x)); setEnvoi(false); }
  };
  return (
    <Tiroir titre={eleveur ? 'Modifier l’éleveur' : debut ? 'D’abord, votre éleveur' : 'Ajouter un éleveur'} fermer={fermer}>
      {debut && <p className="note">Ses poulets seront rangés sous son nom, pour vous seul. Ensuite, on continue avec ses poulets.</p>}
      <Formulaire cle={cle} onSubmit={(e) => void envoyer(e)} onInput={() => setErreur('')}>
        <label>Nom<input name="nom" defaultValue={eleveur?.nom} maxLength={120} autoComplete="off" /></label>
        <label>Téléphone<input name="telephone" type="tel" defaultValue={eleveur?.telephone ? numero(eleveur.telephone) : ''} maxLength={30} autoComplete="off" /></label>
        <label>Adresse exacte, pour vous seul<input name="adresse" defaultValue={eleveur?.adresse ?? ''} maxLength={255} autoComplete="off" /></label>
        <label>Zone affichée sur le site<input name="zone" defaultValue={eleveur?.zone} maxLength={80} placeholder="Keur Massar" autoComplete="off" /></label>
        <label>Notes, pour vous seul<textarea name="notes" defaultValue={eleveur?.notes ?? ''} maxLength={2000} /></label>
        {eleveur && <label className="co"><input className="int" type="checkbox" name="actif" defaultChecked={eleveur.actif} />Montrer ses poulets sur le site</label>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : eleveur ? 'Enregistrer' : debut ? 'Continuer avec ses poulets' : 'Ajouter'}</button>
      </Formulaire>
      {eleveur && <Supprimer quoi="eleveurs" id={eleveur.id} ceci="cet éleveur" question={`Supprimer ${eleveur.nom} ?`} fait={`${eleveur.nom} est supprimé`} fin={fermer} />}
    </Tiroir>
  );
}
