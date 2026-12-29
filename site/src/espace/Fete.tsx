import { useState, type FormEvent } from 'react';
import { jourDakar } from '../../../partage/metier.ts';
import type { Fait, FeteEspace } from '../../../partage/modeles.ts';
import { FETES } from '../../../partage/fetes.ts';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { enDate } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

/** Où en est la fête aujourd'hui. */
export const etatFete = (f: FeteEspace, jour: string = jourDakar()): string =>
  jour < f.debut ? `Sur le site du ${enDate(f.debut)} au ${enDate(f.fin)}` : jour > f.fin ? `Terminée le ${enDate(f.fin)}. Elle n’est plus sur le site.` : `Sur le site jusqu’au ${enDate(f.fin)}`;

export function Fetes() {
  const { faire, dire } = useDonnees();
  const { valeur, panne } = useLecture<{ fete: FeteEspace | null }>('/espace/fete');
  const [ouvert, setOuvert] = useState(false);
  if (!valeur) return panne ? <p className="note" role="alert">{panne}</p> : null;
  const f = valeur.fete, finie = Boolean(f && f.fin < jourDakar());
  const arreter = () => { faire('Fête retirée du site', () => appeler<Fait>('/espace/fete', 'DELETE')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <>
      <h2>Fêtes</h2>
      <div className="bloc"><div className="regl">
        <span><b>{f ? f.titreFr : 'Aucune fête prévue'}</b><small>{f ? etatFete(f) : 'La Korité, le Gamou, la fin d’année… L’accueil met alors en avant les réservations et les prochains arrivages.'}</small></span>
        <span className="act">{f && !finie && <button type="button" onClick={arreter}>Arrêter</button>}<button type="button" onClick={() => setOuvert(true)}>{f && !finie ? 'Modifier' : 'Préparer une fête'}</button></span>
      </div></div>
      {ouvert && <Preparer actuelle={finie ? null : f} fermer={() => setOuvert(false)} />}
    </>
  );
}

const VIDE: FeteEspace = { titreFr: '', titreWo: '', texteFr: '', texteWo: '', debut: '', fin: '' };
function Preparer({ actuelle, fermer }: { actuelle: FeteEspace | null; fermer: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, 'fete');
  const [modele, setModele] = useState(actuelle ? '' : null);
  const [f, setF] = useState<FeteEspace>(actuelle ?? { ...VIDE, debut: jourDakar() });
  const poser = (c: Partial<FeteEspace>) => { setF((x) => ({ ...x, ...c })); setErreur(''); };
  const choisir = (nom: string) => {
    const m = FETES.find((x) => x.nom === nom);
    setModele(nom);
    poser(m ? { titreFr: m.titre[0], titreWo: m.titre[1], texteFr: m.texte[0], texteWo: m.texte[1] } : { titreFr: '', titreWo: '', texteFr: '', texteWo: '' });
  };
  const valider = (e: FormEvent) => {
    e.preventDefault();
    if (!f.titreFr.trim()) { setErreur('Écrivez le titre en français.'); return; }
    if (!f.debut || !f.fin) { setErreur('Choisissez le premier et le dernier jour.'); return; }
    if (f.fin < f.debut) { setErreur('Le dernier jour doit venir après le premier.'); return; }
    if (f.fin < jourDakar()) { setErreur('Le dernier jour est déjà passé.'); return; }
    void envoyer(() => faire(f.debut > jourDakar() ? 'Fête prête, elle s’affichera toute seule' : 'Fête mise sur le site', () => appeler<Fait>('/espace/fete', 'PUT', { ...f, titreWo: f.titreWo?.trim() || null, texteFr: f.texteFr?.trim() || null, texteWo: f.texteWo?.trim() || null })));
  };
  const sansWolof = Boolean(f.titreFr.trim() && !f.titreWo?.trim());
  return (
    <Tiroir titre={actuelle ? 'Modifier la fête' : 'Préparer une fête'} fermer={fermer}>
      <Formulaire cle="fete" onSubmit={valider}>
        <fieldset className="choix"><legend>Quelle fête ?</legend>{[...FETES.map((m) => m.nom), 'Autre'].map((nom) => <label key={nom}><input type="radio" name="modele" value={nom} checked={modele === nom} onChange={() => choisir(nom)} /><span>{nom}</span></label>)}</fieldset>
        {modele !== null && (
          <>
            <div className="deux">
              <label>Premier jour<input name="debut" type="date" value={f.debut} onChange={(e) => poser({ debut: e.target.value })} /></label>
              <label>Dernier jour<input name="fin" type="date" min={f.debut > jourDakar() ? f.debut : jourDakar()} value={f.fin} onChange={(e) => poser({ fin: e.target.value })} /></label>
            </div>
            <p className="note">La fête s’affiche le premier jour et s’arrête toute seule après le dernier.</p>
            {([['Fr', 'en français'], ['Wo', 'en wolof']] as const).map(([l, nom]) => (
              <div className="langue" key={l}><label>Titre {nom}<input name={`titre${l}`} value={f[`titre${l}`] ?? ''} maxLength={80} autoComplete="off" onChange={(e) => poser({ [`titre${l}`]: e.target.value })} /></label>
                <label>Texte {nom}<textarea name={`texte${l}`} className="court" value={f[`texte${l}`] ?? ''} maxLength={240} onChange={(e) => poser({ [`texte${l}`]: e.target.value })} /></label></div>
            ))}
            {f.titreFr.trim() && <><h3>Sur le site</h3><div className="apercu-f">{([['Français', f.titreFr, f.texteFr], ['Wolof', f.titreWo, f.texteWo]] as const).map(([l, titre, texte]) => titre?.trim() && <div key={l}><small>{l}</small><b>{titre}</b>{texte && <p>{texte}</p>}</div>)}</div></>}
            {sansWolof && <p className="avertit">Sans titre en wolof, la fête ne s’affichera pas pour ceux qui lisent le site en wolof.</p>}
            <p className="err" role="alert">{erreur}</p>
            <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : f.debut > jourDakar() ? 'Enregistrer la fête' : 'Mettre sur le site'}</button>
          </>
        )}
      </Formulaire>
    </Tiroir>
  );
}
