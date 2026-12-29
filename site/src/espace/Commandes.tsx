import { useState, type FormEvent } from 'react';
import { devinerRegion, jourDakar, NOMS_STATUT, normaliserNumeroClient, STATUTS, type Region, type Statut } from '../../../partage/metier.ts';
import type { AjoutCommande, ChangementCommande, CommandeChangee, CommandeEspace, GenreClient, ListeCommandes, TypePoulet } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { appeler } from './api.ts';
import { Formulaire, oublierBrouillon } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { ditJour, entier, francs, GENRES, quoiTout } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

export const Etiquette = ({ statut }: { statut: Statut }) => <span className={`st ${statut.toLowerCase()}`}>{NOMS_STATUT[statut]}</span>;

/** Ce qu'il faut savoir sur l'argent, en deux mots. */
const argent = (c: CommandeEspace): string => (c.aRegler ? `À régler ${francs(c.aRegler)}` : c.statut === 'LIVREE' ? `Reste ${francs(c.reste)}` : c.statut === 'TERMINEE' ? 'Payée' : c.reference);

export function LigneCommande({ commande: c, avant }: { commande: CommandeEspace; avant?: () => void }) {
  const { ouvrir } = useDonnees();
  return (
    <button type="button" className="rg" onClick={() => { avant?.(); ouvrir(c.id); }}>
      <span className="vig" style={{ background: fondPoulet(c.typeId ?? 1, 1) }}><Poulet typeId={c.typeId ?? 1} /></span>
      <span className="m"><b>{c.nom}</b><small>{quoiTout(c)}<br />{c.lieu}, {ditJour(c.dateSouhaitee)}</small></span>
      <span className="dr"><Etiquette statut={c.statut} /><small>{argent(c)}</small></span>
    </button>
  );
}

export function Commandes() {
  const [statut, setStatut] = useState<Statut | null>(null);
  const [ajout, setAjout] = useState(false);
  const lecture = useLecture<ListeCommandes>(statut ? `/espace/commandes?statut=${statut}` : '/espace/commandes');
  // Pendant qu'un autre statut se charge, les nombres restent affichés.
  const [comptes, setComptes] = useState<ListeCommandes['comptes'] | null>(null);
  if (lecture.valeur && lecture.valeur.comptes !== comptes) setComptes(lecture.valeur.comptes);
  const toutes = comptes && Object.values(comptes).reduce((t, n) => t + n, 0), l = lecture.valeur;
  return (
    <>
      <div className="tt"><h1>Commandes</h1><button type="button" className="btn or" onClick={() => setAjout(true)}>Ajouter une commande</button></div>
      <div className="chips" role="group" aria-label="Statut">
        {[null, ...STATUTS].map((s) => <button type="button" key={s ?? 'toutes'} aria-pressed={s === statut} onClick={() => setStatut(s)}>{s ? NOMS_STATUT[s] : 'Toutes'} {s ? comptes?.[s] : toutes}</button>)}
      </div>
      {!l ? <Attente lecture={lecture} /> : (
        <div className="bloc">{l.commandes.map((c) => <LigneCommande key={c.id} commande={c} />)}{!l.commandes.length && <p className="vide-e">Aucune commande ici.</p>}</div>
      )}
      {l && l.total > l.commandes.length && <p className="note">Voici les {l.commandes.length} plus récentes sur {l.total}. Pour les autres, cherchez un nom ou un numéro en haut.</p>}
      {ajout && <Ajout fermer={() => setAjout(false)} />}
    </>
  );
}

const Quoi = ({ types, typeId, quantite, pret }: { types: TypePoulet[]; typeId?: number | null; quantite?: number; pret?: boolean }) => (
  <>
    <div className="deux">
      <label>Combien de poulets<input name="quantite" inputMode="numeric" maxLength={6} autoComplete="off" defaultValue={quantite} /></label>
      <label>Type<select name="type" defaultValue={typeId ?? ''}>{!typeId && <option value="">Pas encore choisi</option>}{types.map((t) => <option key={t.id} value={t.id}>{t.nomFr}</option>)}</select></label>
    </div>
    <Choix nom="pret" titre="Vivant ou prêt à cuire" valeur={pret ? 'oui' : pret === false ? 'non' : undefined} choix={[['non', 'Vivant'], ['oui', 'Prêt à cuire']]} />
  </>
);
const Choix = ({ nom, titre, valeur, choix }: { nom: string; titre: string; valeur?: string | undefined; choix: [string, string][] }) => (
  <fieldset className="choix"><legend>{titre}</legend>{choix.map(([v, t]) => <label key={v}><input type="radio" name={nom} value={v} defaultChecked={v === valeur} /><span>{t}</span></label>)}</fieldset>
);

/** Une commande reçue par téléphone ou en personne. Le serveur applique les mêmes règles qu'à une commande du site. */
function Ajout({ fermer }: { fermer: () => void }) {
  const { donnees, faire, ouvrir } = useDonnees();
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  if (!donnees) return null;
  const valider = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim(), quantite = entier(v('quantite'));
    const probleme = !v('origine') ? 'Dites si la commande vient du téléphone ou d’une visite.' : !v('nom') ? 'Écrivez le nom du client.' : !normaliserNumeroClient(v('telephone')) ? 'Ce numéro ne va pas. Pour l’étranger, commencez par + ou 00.'
      : !quantite ? 'Indiquez le nombre de poulets.' : !v('pret') ? 'Choisissez vivant ou prêt à cuire.' : !v('lieu') ? 'Indiquez le lieu de livraison.' : '';
    if (probleme || !quantite) { setErreur(probleme); return; }
    const saisie: AjoutCommande = { origine: v('origine') as AjoutCommande['origine'], nom: v('nom'), telephone: v('telephone'), genre: v('genre') as GenreClient, quantite, typeId: v('type') ? Number(v('type')) : null, pretACuire: v('pret') === 'oui', lieu: v('lieu'), dateSouhaitee: v('date') || null };
    setEnvoi(true);
    try {
      const { commande } = await faire('Commande ajoutée', () => appeler<CommandeChangee>('/espace/commandes', 'POST', saisie));
      oublierBrouillon('commande');
      fermer();
      ouvrir(commande.id);
    } catch (x) { setErreur(phraseErreur(x)); setEnvoi(false); }
  };
  return (
    <Tiroir titre="Ajouter une commande" fermer={fermer}>
      <Formulaire cle="commande" onSubmit={(e) => void valider(e)} onInput={() => setErreur('')}>
        <Choix nom="origine" titre="Comment l’avez-vous reçue ?" choix={[['TELEPHONE', 'Par téléphone'], ['VISITE', 'En personne']]} />
        <label>Nom du client<input name="nom" maxLength={120} autoComplete="off" /></label>
        <div className="deux">
          <label>Téléphone<input name="telephone" type="tel" maxLength={40} placeholder="77 000 00 00" autoComplete="off" /></label>
          <label>Client<select name="genre">{GENRES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        </div>
        <Quoi types={donnees.types} />
        <label>Lieu de livraison<input name="lieu" maxLength={160} placeholder="Almadies, Dakar" autoComplete="off" /></label>
        <label>Date souhaitée<input name="date" type="date" min={jourDakar()} /></label>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Ajouter la commande'}</button>
      </Formulaire>
    </Tiroir>
  );
}

/** Corriger une commande « Nouvelle ». Seuls les champs changés partent : le serveur refait l'avance et les parts. */
export function Corriger({ commande: c, envoyer, retour }: { commande: CommandeEspace; envoyer: (d: ChangementCommande) => Promise<unknown>; retour: () => void }) {
  const { donnees } = useDonnees();
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [region, setRegion] = useState<Region>(c.region);
  const [choisie, setChoisie] = useState(false), cle = `commande-${c.id}`;
  const valider = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim(), quantite = entier(v('quantite')), typeId = v('type') ? Number(v('type')) : null, date = v('date') || null;
    if (!quantite) { setErreur('Indiquez le nombre de poulets.'); return; }
    if (!v('lieu')) { setErreur('Indiquez le lieu de livraison.'); return; }
    const d: ChangementCommande = { ...(quantite !== c.quantite && { quantite }), ...(typeId && typeId !== c.typeId && { typeId }), ...((v('pret') === 'oui') !== c.pretACuire && { pretACuire: v('pret') === 'oui' }),
      ...(v('lieu') !== c.lieu && { lieu: v('lieu') }), ...(region !== c.region && { region }), ...(date !== c.dateSouhaitee && { dateSouhaitee: date }) };
    if (!Object.keys(d).length) { oublierBrouillon(cle); retour(); return; }
    // Le lieu change mais pas la zone de livraison : on le dit aussi, sinon le serveur la devinerait.
    if (d.lieu) d.region = region;
    setEnvoi(true);
    try { await envoyer(d); oublierBrouillon(cle); retour(); } catch (x) { setErreur(phraseErreur(x)); setEnvoi(false); }
  };
  return (
    <Formulaire cle={cle} onSubmit={(e) => void valider(e)} onInput={() => setErreur('')}>
      <Quoi types={donnees?.types ?? []} typeId={c.typeId} quantite={c.quantite} pret={c.pretACuire} />
      <label>Lieu de livraison<input name="lieu" maxLength={160} defaultValue={c.lieu} autoComplete="off" onChange={(e) => { if (!choisie) setRegion(devinerRegion(e.target.value)); }} /></label>
      <label>Livraison<select name="region" value={region} onChange={(e) => { setChoisie(true); setRegion(e.target.value as Region); }}><option value="DAKAR">Dakar et banlieue : gratuite</option><option value="AUTRE_REGION">Autre région : payante ou offerte</option></select></label>
      <label>Date souhaitée<input name="date" type="date" min={c.dateSouhaitee && c.dateSouhaitee < jourDakar() ? c.dateSouhaitee : jourDakar()} defaultValue={c.dateSouhaitee ?? ''} /></label>
      <p className="note">Si le nombre ou le type change, l’avance et les parts des éleveurs sont refaites.</p>
      <p className="err" role="alert">{erreur}</p>
      <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
      <button type="button" className="link" onClick={retour}>Retour sans changer</button>
    </Formulaire>
  );
}
