import { useState, type FormEvent } from 'react';
import { estFixe, lienWhatsApp } from '../../../partage/metier.ts';
import type { AvisADemander, AvisEspace, ChangementAvis, Fait, GenreClient, LesAvis, NouvelAvis } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Attente, phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { Sur, useDeuxAppuis } from './Gestes.tsx';
import { GENRES, leJour, nomGenre, poulets } from './mots.ts';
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
              <div className="rg" key={c.commandeId}><span className="m"><b>{c.nom}</b><small>{poulets(c.quantite)}, livrés le {leJour(c.livreeLe)}{c.demandeLe && <><br />Avis demandé le {leJour(c.demandeLe)}</>}</small></span>
                <span className="act"><Demander commande={c} /><button type="button" onClick={() => setOuvert({ quoi: 'ajout', commande: c })}>Noter sa réponse</button></span></div>
            ))}
            {!l.aDemander.length && <p className="vide-e">Personne à qui demander. Les commandes livrées arrivent ici.</p>}
          </div>
          <h2>Avis reçus</h2>
          <div className="bloc">
            {l.avis.map((a) => (
              <button type="button" className="rg" key={a.id} onClick={() => setOuvert({ quoi: 'avis', id: a.id })}>
                <span className="m"><b>{a.nomClient ?? a.nom ?? nomGenre(a.genre)}</b><small className="mots">{a.texte}</small></span><span className="dr"><small>{a.publie ? 'Sur le site' : 'Pas montré'}</small></span>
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
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer);
  const [accordNom, setAccordNom] = useState(false);
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim();
    const probleme = !v('texte') ? 'Écrivez les mots du client.' : !v('zone') ? 'Indiquez la zone du client.' : !f.has('accord') ? 'Il faut l’accord du client pour afficher son avis.' : accordNom && !v('nom') ? 'Écrivez le nom à montrer, ou décochez cette case.' : '';
    if (probleme) { setErreur(probleme); return; }
    const avis: NouvelAvis = { commandeId: c?.commandeId ?? null, genre: v('genre') as GenreClient, zone: v('zone'), nom: v('nom') || null, texte: v('texte'), accord: true, accordNom };
    void envoyer(() => faire('L’avis est sur le site', () => appeler<Fait>('/espace/avis', 'POST', avis)));
  };
  return (
    <Tiroir titre="Ajouter un avis reçu" fermer={fermer}>
      <p className="note">{c ? `${c.nom}, ${poulets(c.quantite)} livrés le ${leJour(c.livreeLe)}` : 'Pour un ancien client, même sans commande sur le site.'}</p>
      <form noValidate onSubmit={valider} onInput={() => setErreur('')}>
        <label>Ses mots, sans les changer<textarea name="texte" rows={4} maxLength={600} /></label>
        <div className="deux">
          <label>Genre de client<select name="genre" defaultValue={c?.genre}>{GENRES.map(([g, nom]) => <option key={g} value={g}>{nom}</option>)}</select></label>
          <label>Zone<input name="zone" maxLength={80} autoComplete="off" placeholder="Almadies" defaultValue={c?.region === 'DAKAR' ? 'Dakar' : ''} /></label>
        </div>
        <p className="note">La ville ou le quartier, jamais l’adresse exacte.</p>
        <label className="co"><input className="int" type="checkbox" name="accord" />Le client accepte qu’on affiche son avis</label>
        <label className="co"><input className="int" type="checkbox" checked={accordNom} onChange={(e) => setAccordNom(e.target.checked)} />Il accepte aussi qu’on montre son nom</label>
        {(accordNom || !c) && <label>{accordNom ? 'Nom à montrer' : 'Son nom, pour vous seul'}<input name="nom" maxLength={120} autoComplete="off" defaultValue={c?.nom} /></label>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Mettre sur le site'}</button>
      </form>
    </Tiroir>
  );
}

function Un({ avis: a, fermer }: { avis: AvisEspace; fermer: () => void }) {
  const { faire, dire } = useDonnees();
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  const [voulu, setVoulu] = useState<ChangementAvis>({});
  const vu = { ...a, ...voulu }, nom = a.nomClient ?? a.nom;
  const changer = async (phrase: string, c: ChangementAvis) => {
    setVoulu(c);
    try { await faire(phrase, () => appeler<Fait>(`/espace/avis/${a.id}`, 'PATCH', c)); } catch (e) { dire(phraseErreur(e)); } finally { setVoulu({}); }
  };
  const supprimer = () => { faire('Avis supprimé', () => appeler<Fait>(`/espace/avis/${a.id}/supprimer`, 'POST')).then(fermer, (e: unknown) => dire(phraseErreur(e))); };
  return (
    <Tiroir garderBandeau titre={nom ?? nomGenre(a.genre)} fermer={fermer}>
      <blockquote className="mots">{a.texte}</blockquote>
      <p className="note">{nomGenre(a.genre)}{a.zone && `, ${a.zone}`}{a.reference && `, commande ${a.reference}`}<br />Noté le {leJour(a.recuLe)}</p>
      <label className="co"><input className="int" type="checkbox" checked={vu.publie} onChange={(e) => void changer(e.target.checked ? 'L’avis est sur le site' : 'L’avis n’est plus sur le site', { publie: e.target.checked })} />Montrer sur le site</label>
      {a.nom && <label className="co"><input className="int" type="checkbox" checked={vu.accordNom} onChange={(e) => void changer(e.target.checked ? 'Son nom est montré' : 'Son nom est caché', { accordNom: e.target.checked })} />Le client accepte qu’on montre son nom : {a.nom}</label>}
      {ouvert ? <Sur><p><b>Supprimer cet avis ?</b> C’est définitif.</p><button type="button" className="btn or" disabled={!pret} onClick={supprimer}>Oui, supprimer</button><button type="button" className="link" onClick={() => setOuvert(false)}>Non, le garder</button></Sur>
        : <div className="sec"><button type="button" className="non" onClick={() => setOuvert(true)}>Supprimer cet avis</button></div>}
    </Tiroir>
  );
}
