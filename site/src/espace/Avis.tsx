import { useState, type FormEvent } from 'react';
import { estFixe, lienWhatsApp } from '../../../partage/metier.ts';
import type { AvisADemander, AvisEspace, ChangementAvis, Fait, GenreClient, LesAvis, NouvelAvis } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { DeuxiemeAppui } from './Supprimer.tsx';
import { accord as accorder, GENRES, leJour, nomGenre, poulets } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

type Ouvert = { quoi: 'ajout'; commande: AvisADemander | null } | { quoi: 'avis'; id: number } | null;

export function Avis() {
  const lecture = useLecture<LesAvis>('/espace/avis'), l = lecture.valeur;
  const [ouvert, setOuvert] = useState<Ouvert>(null);
  const fermer = () => setOuvert(null), choisi = ouvert?.quoi === 'avis' ? l?.avis.find((a) => a.id === ouvert.id) : undefined;
  return (
    <>
      <div className="tt"><h1>Avis</h1><button type="button" className="btn or" onClick={() => setOuvert({ quoi: 'ajout', commande: null })}>Ajouter un avis reçu</button></div>
      <p className="note haut">Le site montre les trois derniers avis publiés, avec les mots exacts du client.</p>
      {!l ? <Attente lecture={lecture} /> : (
        <>
          <h2 className="premier">Demander un avis</h2>
          <div className="bloc">
            {l.aDemander.map((c) => (
              <div className="rg" key={c.commandeId}><span className="m"><b>{c.nom}</b><small>{poulets(c.quantite)}, {accorder(c.quantite, 'livré')} le {leJour(c.livreeLe)}{c.demandeLe && <><br />Avis demandé le {leJour(c.demandeLe)}</>}</small></span>
                <span className="act"><Demander commande={c} /><button type="button" onClick={() => setOuvert({ quoi: 'ajout', commande: c })}>Noter sa réponse</button></span></div>
            ))}
            {!l.aDemander.length && <p className="vide-e">Personne à qui demander. Les commandes livrées arrivent ici.</p>}
          </div>
          <h2>Avis reçus</h2>
          <div className="bloc">
            {l.avis.map((a) => (
              <button type="button" className="rg" key={a.id} onClick={() => setOuvert({ quoi: 'avis', id: a.id })}>
                <span className="m"><b>{a.nomClient ?? a.nom ?? nomGenre(a.genre)}</b><small className="mots">{a.texte}</small></span><span className="dr"><small>{a.publie ? 'Sur le site' : a.accord ? 'Pas montré' : 'Gardé pour vous'}</small></span>
              </button>
            ))}
            {!l.avis.length && <p className="vide-e">Aucun avis pour le moment. Demandez-en un à un client livré, puis ajoutez sa réponse ici.</p>}
          </div>
        </>
      )}
      {ouvert?.quoi === 'ajout' && <Ajout commande={ouvert.commande} fermer={fermer} />}
      {choisi && <Un avis={choisi} fermer={fermer} />}
    </>
  );
}

/** Ouvre WhatsApp avec la question déjà écrite. C'est Babacar qui l'envoie. */
function Demander({ commande: c }: { commande: AvisADemander }) {
  const { faire, dire } = useDonnees();
  const fixe = estFixe(c.telephone);
  const noter = () => { if (!c.demandeLe) faire(`${c.nom} : avis demandé`, () => appeler<Fait>(`/espace/commandes/${c.commandeId}/demander-avis`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return <a className={c.demandeLe ? undefined : 'ok'} href={fixe ? `tel:${c.telephone}` : lienWhatsApp(c.telephone, c.message)} {...(!fixe && { target: '_blank', rel: 'noopener noreferrer' })} onClick={noter}>{c.demandeLe ? 'Redemander' : fixe ? 'Appeler' : 'Demander un avis'}</a>;
}

/** Dans une commande livrée : le même bouton, tant qu'aucun avis n'est noté. */
export function DemanderAvis({ commandeId }: { commandeId: number }) {
  const c = useLecture<LesAvis>('/espace/avis').valeur?.aDemander.find((x) => x.commandeId === commandeId);
  return c ? <div className="sec act"><Demander commande={c} /></div> : null;
}

function Ajout({ commande: c, fermer }: { commande: AvisADemander | null; fermer: () => void }) {
  const { faire } = useDonnees();
  const cle = c ? `avis-commande-${c.commandeId}` : 'avis', { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, cle);
  // Désactivés à chaque nouvel avis : c'est la réponse du client qui les active, jamais une habitude.
  const [accord, setAccord] = useState(false), [nomVoulu, setNomVoulu] = useState(false), accordNom = accord && nomVoulu;
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim();
    const probleme = !v('texte') ? 'Écrivez les mots du client.' : !v('zone') ? 'Indiquez la zone du client.' : accordNom && !v('nom') ? 'Écrivez le nom à montrer, ou décochez cette case.' : '';
    if (probleme) { setErreur(probleme); return; }
    const avis: NouvelAvis = { commandeId: c?.commandeId ?? null, genre: v('genre') as GenreClient, zone: v('zone'), nom: v('nom') || null, texte: v('texte'), accord, accordNom };
    void envoyer(() => faire(accord ? 'L’avis est sur le site' : 'Avis gardé, pas sur le site', () => appeler<Fait>('/espace/avis', 'POST', avis)));
  };
  return (
    <Tiroir titre="Ajouter un avis reçu" fermer={fermer}>
      <p className="note">{c ? `${c.nom}, ${poulets(c.quantite)} ${accorder(c.quantite, 'livré')} le ${leJour(c.livreeLe)}` : 'Pour un ancien client, même sans commande sur le site.'}</p>
      <Formulaire cle={cle} onSubmit={valider} onInput={() => setErreur('')}>
        <label>Ses mots, sans les changer<textarea name="texte" rows={4} maxLength={600} /></label>
        <div className="deux">
          <label>Genre de client<select name="genre" defaultValue={c?.genre}>{GENRES.map(([g, nom]) => <option key={g} value={g}>{nom}</option>)}</select></label>
          <label>Zone<input name="zone" maxLength={80} autoComplete="off" placeholder="Almadies" defaultValue={c?.region === 'DAKAR' ? 'Dakar' : ''} /></label>
        </div>
        <p className="note">La ville ou le quartier, jamais l’adresse exacte.</p>
        <label className="co"><input className="int" type="checkbox" name="accord" checked={accord} onChange={(e) => { setAccord(e.target.checked); if (!e.target.checked) setNomVoulu(false); }} />Le client accepte qu’on affiche son avis</label>
        <label className="co"><input className="int" type="checkbox" name="accordNom" checked={accordNom} disabled={!accord} onChange={(e) => setNomVoulu(e.target.checked)} />Il accepte aussi qu’on montre son nom</label>
        {(accordNom || !c) && <label>{accordNom ? 'Nom à montrer' : 'Son nom, pour vous seul'}<input name="nom" maxLength={120} autoComplete="off" defaultValue={c?.nom} /></label>}
        <p className="note">{accord ? 'La date de son accord est gardée.' : 'Sans son accord, vous seul voyez cet avis. Vous pourrez noter son accord plus tard.'}</p>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : accord ? 'Mettre sur le site' : 'Garder sans publier'}</button>
      </Formulaire>
    </Tiroir>
  );
}

function Un({ avis: a, fermer }: { avis: AvisEspace; fermer: () => void }) {
  const { faire, dire } = useDonnees();
  const [ouvert, setOuvert] = useState(false);
  const [modifie, setModifie] = useState(false);
  const [voulu, setVoulu] = useState<ChangementAvis>({});
  // Sans l'accord du client, rien n'est montré.
  const vu = { ...a, ...voulu, ...(voulu.accord === false && { publie: false, accordNom: false }) }, nom = a.nomClient ?? a.nom;
  const changer = async (phrase: string, c: ChangementAvis) => {
    setVoulu(c);
    try { await faire(phrase, () => appeler<Fait>(`/espace/avis/${a.id}`, 'PATCH', c)); } catch (e) { dire(phraseErreur(e)); } finally { setVoulu({}); }
  };
  const supprimer = () => { faire('Avis supprimé', () => appeler<Fait>(`/espace/avis/${a.id}/supprimer`, 'POST')).then(fermer, (e: unknown) => dire(phraseErreur(e))); };
  return (
    <Tiroir garderBandeau titre={nom ?? nomGenre(a.genre)} fermer={fermer}>
      {modifie ? <Modifier avis={a} retour={() => setModifie(false)} /> : <>
      <blockquote className="mots">{a.texte}</blockquote>
      {a.textePremier && <details className="plus-d"><summary>Ses premiers mots</summary><blockquote className="mots">{a.textePremier}</blockquote><p className="note">Corrigé le {leJour(a.modifieLe!)}. Vous seul voyez cette version.</p></details>}
      <p className="note">{nomGenre(a.genre)}{a.zone && `, ${a.zone}`}{a.reference && `, commande ${a.reference}`}<br />Noté le {leJour(a.recuLe)}</p>
      <label className="co"><input className="int" type="checkbox" checked={vu.accord} onChange={(e) => void changer(e.target.checked ? 'Son accord est noté' : a.publie ? 'Accord retiré, l’avis n’est plus sur le site' : 'Accord retiré', { accord: e.target.checked })} /><span>Le client accepte qu’on affiche son avis{vu.accord && a.accordLe && <small>Accord noté le {leJour(a.accordLe)}</small>}</span></label>
      {a.nom && <label className="co"><input className="int" type="checkbox" checked={vu.accordNom} disabled={!vu.accord} onChange={(e) => void changer(e.target.checked ? 'Son nom est montré' : 'Son nom est caché', { accordNom: e.target.checked })} /><span>{'Il accepte aussi qu’on montre son nom\u00a0: '}{a.nom}{vu.accordNom && a.accordNomLe && <small>Accord noté le {leJour(a.accordNomLe)}</small>}</span></label>}
      <label className="co"><input className="int" type="checkbox" checked={vu.publie} disabled={!vu.accord} onChange={(e) => void changer(e.target.checked ? 'L’avis est sur le site' : 'L’avis n’est plus sur le site', { publie: e.target.checked })} />Montrer sur le site</label>
      <div className="sec"><button type="button" onClick={() => setModifie(true)}>Modifier</button></div>
      {ouvert ? <DeuxiemeAppui question="Supprimer cet avis ?" phrase={`${a.publie ? 'Il quitte le site tout de suite. ' : ''}Il est effacé pour de bon.`} faire={supprimer} retour={() => setOuvert(false)} />
        : <div className="sec"><button type="button" className="non" onClick={() => setOuvert(true)}>Supprimer cet avis</button></div>}
      </>}
    </Tiroir>
  );
}

/** Corriger une faute de frappe, le genre, la zone, le nom et les accords. Un texte changé redemande l'accord du client. */
function Modifier({ avis: a, retour }: { avis: AvisEspace; retour: () => void }) {
  const { faire } = useDonnees();
  const cle = `avis-${a.id}`, { erreur, setErreur, envoi, envoyer } = useEnvoi(retour, cle);
  const [texte, setTexte] = useState(a.texte), [daccord, setDaccord] = useState<boolean | null>(null);
  const [accord, setAccord] = useState(a.accord), [nomVoulu, setNomVoulu] = useState(a.accordNom), corrige = texte.trim() !== a.texte;
  const refuse = corrige && daccord === false, accordNom = accord && nomVoulu && !refuse;
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim();
    const probleme = !texte.trim() ? 'Écrivez les mots du client.' : !v('zone') ? 'Indiquez la zone du client.' : corrige && daccord === null ? 'Dites si le client est d’accord avec ce texte.' : accordNom && !v('nom') ? 'Écrivez le nom à montrer, ou décochez cette case.' : '';
    if (probleme) { setErreur(probleme); return; }
    // Un accord noté ou retiré ici ne met rien sur le site : c'est « Montrer sur le site » qui décide. Le retirer cache l'avis.
    const c: ChangementAvis = { genre: v('genre') as GenreClient, zone: v('zone'), nom: v('nom') || null, ...(!refuse && { accord, accordNom }), ...(corrige && { texte: texte.trim(), accordTexte: daccord! }) };
    void envoyer(() => faire(a.publie && (refuse || !accord) ? 'Avis modifié, il n’est plus sur le site' : 'Avis modifié', () => appeler<Fait>(`/espace/avis/${a.id}`, 'PATCH', c)));
  };
  return (
    <Formulaire cle={cle} onSubmit={valider} onInput={() => setErreur('')}>
      <label>Ses mots<textarea name="texte" rows={4} maxLength={600} value={texte} onChange={(e) => { setTexte(e.target.value); setDaccord(null); }} /></label>
      <p className="note">Pour corriger une faute de frappe, pas pour changer ce que le client a dit. Ses premiers mots sont gardés.</p>
      {corrige && <fieldset className="choix"><legend>{'Le client est d’accord avec ce texte\u00a0?'}</legend>
        <label><input type="radio" name="daccord" value="oui" checked={daccord === true} onChange={() => setDaccord(true)} /><span>Oui</span></label>
        <label><input type="radio" name="daccord" value="non" checked={daccord === false} onChange={() => setDaccord(false)} /><span>Pas encore</span></label>
      </fieldset>}
      {refuse && <p className="avertit">L’avis ne sera pas sur le site tant que le client n’a pas dit oui.</p>}
      <div className="deux">
        <label>Genre de client<select name="genre" defaultValue={a.genre}>{GENRES.map(([g, nom]) => <option key={g} value={g}>{nom}</option>)}</select></label>
        <label>Zone<input name="zone" maxLength={80} autoComplete="off" defaultValue={a.zone ?? ''} /></label>
      </div>
      <label>{accordNom ? 'Nom à montrer' : 'Son nom, pour vous seul'}<input name="nom" maxLength={120} autoComplete="off" defaultValue={a.nom ?? ''} /></label>
      {!refuse && <>
        <label className="co"><input className="int" type="checkbox" name="accord" checked={accord} onChange={(e) => { setAccord(e.target.checked); if (!e.target.checked) setNomVoulu(false); }} />Le client accepte qu’on affiche son avis</label>
        <label className="co"><input className="int" type="checkbox" name="accordNom" checked={accordNom} disabled={!accord} onChange={(e) => setNomVoulu(e.target.checked)} />Il accepte aussi qu’on montre son nom</label>
      </>}
      <p className="err" role="alert">{erreur}</p>
      <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
      <button type="button" className="link" onClick={retour}>Retour sans changer</button>
    </Formulaire>
  );
}
