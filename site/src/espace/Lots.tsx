import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { AjoutLots, ChangementOffre, Fait, LotsAjoutes, NouveauLot, OffreEspace, SaisieEleveur, SaisieType, Sexe, TypePoulet } from '../../../partage/modeles.ts';
import { ditPoids, enGrammes } from '../../../partage/poids.ts';
import { appeler } from './api.ts';
import { Commence, garderBrouillon, lireBrouillon, oublierBrouillon } from './Brouillon.tsx';
import { phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { accord, demain, enDate, entier as lireEntier, francs, nb, poulets } from './mots.ts';
import { ChampPhoto, envoyerPhoto } from './Photo.tsx';
import { Tiroir } from './Tiroir.tsx';
import { pourquoi, PRIX, Vignette } from './Vignette.tsx';

/** Ce que Babacar tape, tel quel. `n` ne change pas quand un autre lot est enlevé. */
interface Lot { n: number; type: string; de: string; a: string; sansPoids: boolean; stock: string; pa: string; pv: string; prets: boolean; date: string; age: string; sexe: '' | Sexe; note: string; illustration: boolean }
interface Saisie { cle: string; eleveur: string; nom: string; zone: string; telephone: string; typeNom: string; typeWo: string; typeMots: string; typeMotsWo: string; typeRare: boolean; lots: Lot[] }
type Photos = Record<number, { blob: Blob; /** Déjà envoyée : un deuxième essai ne la renvoie pas. */ url: string | null }>;

/** « 1 500 » se lit aussi. */
const entier = (t: string): number | null => lireEntier(t.replace(/\s/g, ''));
const CLE = 'lots', NEUF = '+', TROP = 30;
const lotVide = (n: number, comme: Pick<Lot, 'type' | 'prets' | 'date'>): Lot => ({ n, type: comme.type, prets: comme.prets, date: comme.date, de: '', a: '', sansPoids: false, stock: '', pa: '', pv: '', age: '', sexe: '', note: '', illustration: false });
/** Sans « à », c'est le même poids pour tous. */
const poidsDe = (l: Pick<Lot, 'de' | 'a'>): [number, number] | null => { const de = enGrammes(l.de), a = l.a.trim() ? enGrammes(l.a) : de; return de && a ? [de, a] : null; };
export const POIDS_FAUX = 'Indiquez le poids en kilos, par exemple de 1,5 à 1,8.', POIDS_ENVERS = 'Le poids commence par le plus petit : de 1,5 à 1,8.';
/** Le poids d'un lot, comme Babacar le relit. */
const relirePoids = (l: Lot): string => { const p = poidsDe(l); return l.sansPoids ? 'poids pas connu' : p ? ditPoids(...p) : ''; };
const nomSexe = { COQ: 'coqs', POULE: 'poules' } as const;
const semaines = (n: number): string => `${n} ${accord(n, 'semaine')}`;

/** Ce qui manque à ce lot, ou rien. */
function probleme(l: Lot, s: Saisie): string {
  const p = poidsDe(l), pa = entier(l.pa), pv = entier(l.pv), age = entier(l.age);
  if (l.type === NEUF && !s.typeNom.trim()) return 'Donnez un nom à ce poulet.';
  if (!l.sansPoids && !p) return POIDS_FAUX;
  if (!l.sansPoids && p![0] > p![1]) return POIDS_ENVERS;
  if (!entier(l.stock)) return 'Indiquez le nombre de poulets.';
  if (!pa || !pv) return 'Indiquez les deux prix.';
  if (pv <= pa) return PRIX;
  if (!l.prets && !l.date) return 'Choisissez le jour où ils seront prêts.';
  if (!l.prets && l.date < demain()) return 'Choisissez une date à partir de demain.';
  if (l.age.trim() && (!age || age > 200)) return 'Écrivez l’âge en semaines, par exemple 7.';
  return '';
}

/** Âge, coq ou poule, note : les mêmes champs pour ajouter et pour modifier. `lier` les branche sur l'un ou l'autre formulaire. */
export function Precisions({ lier, arrivage }: { lier: (nom: 'age' | 'sexe' | 'note') => object; arrivage: boolean }) {
  return (
    <>
      <div className="deux">
        <label>{arrivage ? 'Âge à l’arrivée, en semaines' : 'Âge, en semaines'}<input inputMode="numeric" maxLength={3} autoComplete="off" {...lier('age')} /></label>
        <label>Coq ou poule<select {...lier('sexe')}><option value="">Pas précisé</option><option value="COQ">Coqs</option><option value="POULE">Poules</option></select></label>
      </div>
      <label>Note, pour vous seul<textarea rows={2} maxLength={500} {...lier('note')} /></label>
    </>
  );
}
export const Illustration = (p: { defaultChecked?: boolean; checked?: boolean; onChange?: (e: { target: { checked: boolean } }) => void }) => <label className="co"><input className="int" type="checkbox" name="illustration" {...p} /><span>C’est une photo d’exemple, pas les vrais poulets<small>Le site écrira « Photo d’illustration ».</small></span></label>;
/** « Je ne connais pas le poids » cache les deux nombres sans les effacer. */
export const ChampPoids = ({ de, a, sans }: { de: object; a: object; sans: object }) => (
  <fieldset className="poids"><legend>Poids d’un poulet, en kilos</legend>
    <label>de<input inputMode="decimal" maxLength={6} placeholder="1,5" autoComplete="off" {...de} /></label><label>à<input inputMode="decimal" maxLength={6} placeholder="1,8" autoComplete="off" {...a} /></label>
    <label className="co"><input className="int" type="checkbox" name="sansPoids" {...sans} /><span>Je ne connais pas le poids<small>{'Le client lira «\u00a0Poids à demander à Babacar\u00a0».'}</small></span></label></fieldset>
);

/** « Ajouter des poulets » : un éleveur, un ou plusieurs lots, un résumé, puis tout part ensemble. */
export function AjouterPoulets({ eleveur, fermer, fini }: { eleveur: number | undefined; fermer: () => void; fini: (offres: OffreEspace[]) => void }) {
  const { donnees, faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {}, CLE);
  const vrais = donnees?.eleveurs.filter((e) => !e.exemple) ?? [], types = donnees?.types ?? [];
  const [garde] = useState(() => { try { const g = lireBrouillon(CLE); return g && { saisie: JSON.parse(g.v.saisie!) as Saisie, photo: g.photo }; } catch { return null; } });
  const [neuve] = useState<Saisie>(() => ({ cle: crypto.randomUUID(), eleveur: String(eleveur ?? (vrais.length === 1 ? vrais[0]!.id : vrais.length ? '' : NEUF)), nom: '', zone: '', telephone: '', typeNom: '', typeWo: '', typeMots: '', typeMotsWo: '', typeRare: false,
    lots: [lotVide(1, { type: String(types[0]?.id ?? NEUF), prets: true, date: '' })] }));
  const [s, setS] = useState(neuve), [photos, setPhotos] = useState<Photos>({}), [ouvert, setOuvert] = useState(1);
  const [etape, setEtape] = useState<'question' | 'saisie' | 'resume'>(garde ? 'question' : 'saisie'), [photoPerdue, setPhotoPerdue] = useState(false);
  useEffect(() => { document.querySelector('.tir')?.scrollTo(0, 0); }, [etape]);
  if (!donnees) return null;

  const changer = (c: Partial<Saisie>) => { const n = { ...s, ...c }; setS(n); setErreur(''); garderBrouillon(CLE, { v: { saisie: JSON.stringify(n) }, photo: Object.keys(photos).length > 0 }); };
  const lot = (n: number, c: Partial<Lot>) => changer({ lots: s.lots.map((l) => (l.n === n ? { ...l, ...c } : l)) });
  const photographier = (n: number, blob: Blob) => { setPhotos((p) => ({ ...p, [n]: { blob, url: null } })); setErreur(''); garderBrouillon(CLE, { v: { saisie: JSON.stringify(s) }, photo: true }); };
  const reprendre = () => {
    const g = garde!.saisie, connu = (l: { id: number }[], id: string) => id === NEUF || l.some((x) => String(x.id) === id);
    // Un éleveur ou un type supprimé entre-temps : on redemande, sans perdre le reste.
    setS({ ...g, eleveur: eleveur ? String(eleveur) : connu(donnees.eleveurs, g.eleveur) ? g.eleveur : neuve.eleveur, lots: g.lots.map((l) => (connu(types, l.type) ? l : { ...l, type: neuve.lots[0]!.type })) });
    setOuvert(g.lots.at(-1)!.n); setPhotoPerdue(garde!.photo); setEtape('saisie');
  };
  if (etape === 'question') return <Tiroir titre="Ajouter des poulets" fermer={fermer}><Commence continuer={reprendre} recommencer={() => { oublierBrouillon(CLE); setEtape('saisie'); }} /></Tiroir>;

  const suivant = Math.max(...s.lots.map((l) => l.n)) + 1, seul = s.lots.length === 1;
  const nomDuType = (l: Lot): string => (l.type === NEUF ? s.typeNom.trim() || 'Nouveau poulet' : types.find((t) => String(t.id) === l.type)?.nomFr ?? '');
  const manqueEleveur = (): string => (!s.eleveur ? 'Choisissez l’éleveur.' : s.eleveur === NEUF && (!s.nom.trim() || !s.zone.trim()) ? 'Il faut au moins le nom et la zone de l’éleveur.' : '');
  /** Ouvre le premier lot où il manque quelque chose, et dit quoi. */
  const verifier = (lots: readonly Lot[]): boolean => {
    const e = manqueEleveur(), i = e ? -1 : lots.findIndex((l) => probleme(l, s)), l = lots[i];
    if (l) setOuvert(l.n);
    setErreur(e || (l ? `${seul ? '' : `Lot ${s.lots.indexOf(l) + 1} : `}${probleme(l, s)}` : ''));
    return !e && !l;
  };
  /** Le nouveau lot vient après celui d'où il part. */
  const poser = (nouveau: Lot, apres: number) => { const i = s.lots.findIndex((l) => l.n === apres) + 1; changer({ lots: [...s.lots.slice(0, i), nouveau, ...s.lots.slice(i)] }); setOuvert(nouveau.n); };
  const dupliquer = (l: Lot) => { if (s.lots.length >= TROP) return; poser({ ...l, n: suivant }, l.n); if (photos[l.n]) setPhotos((p) => ({ ...p, [suivant]: p[l.n]! })); };
  const enlever = (l: Lot) => { const reste = s.lots.filter((x) => x !== l); changer({ lots: reste }); if (ouvert === l.n) setOuvert(reste.at(-1)!.n); };
  const autre = () => { const l = s.lots.at(-1)!; if (s.lots.length < TROP && verifier(s.lots)) poser(lotVide(suivant, l), l.n); };

  const enregistrer = () => void envoyer(async () => {
    const adresses: Record<number, string> = {};
    for (const l of s.lots) {
      const p = photos[l.n];
      if (!p) continue;
      // Un lot dupliqué a la même photo : elle part une seule fois.
      const meme = s.lots.find((x) => adresses[x.n] && photos[x.n]?.blob === p.blob), url = p.url ?? (meme ? adresses[meme.n]! : await envoyerPhoto(p.blob));
      adresses[l.n] = url;
      setPhotos((x) => ({ ...x, [l.n]: { blob: p.blob, url } }));
    }
    const lots = s.lots.map((l): NouveauLot => { const [poidsMin, poidsMax] = l.sansPoids ? [null, null] : poidsDe(l)!; return { typeId: l.type === NEUF ? null : Number(l.type), poidsMin, poidsMax, stock: entier(l.stock)!, prixEleveur: entier(l.pa)!, prixVente: entier(l.pv)!, disponibleLe: l.prets ? null : l.date,
      ageSemaines: entier(l.age) || null, sexe: l.sexe || null, note: l.note.trim() || null, photoUrl: adresses[l.n] ?? null, photoIllustration: Boolean(adresses[l.n]) && l.illustration }; });
    const nouveau = s.lots.find((l) => l.type === NEUF);
    const corps: AjoutLots = { cle: s.cle, eleveurId: s.eleveur === NEUF ? null : Number(s.eleveur), lots,
      ...(s.eleveur === NEUF && { eleveur: { nom: s.nom.trim(), zone: s.zone.trim(), telephone: s.telephone.trim() || null, adresse: null, notes: null, actif: true } satisfies SaisieEleveur }),
      // La photo du lot sert aussi au nouveau poulet.
      ...(nouveau && { type: { nomFr: s.typeNom.trim(), nomWo: s.typeWo.trim() || null, descriptionFr: s.typeMots.trim() || null, descriptionWo: s.typeMotsWo.trim() || null, rare: s.typeRare, photoUrl: adresses[nouveau.n] ?? null } satisfies SaisieType }) };
    const total = lots.reduce((t, l) => t + l.stock, 0);
    fini((await faire(lots.every((l) => l.disponibleLe) ? (lots.length > 1 ? 'Arrivages ajoutés' : 'Arrivage ajouté') : `${poulets(total)} ${accord(total, 'ajouté')}`, () => appeler<LotsAjoutes>('/espace/lots', 'POST', corps))).offres);
  });

  if (etape === 'resume') return <Resume s={s} lots={s.lots} nomDuType={nomDuType} chez={s.eleveur === NEUF ? `${s.nom.trim()}, ${s.zone.trim()}` : donnees.eleveurs.filter((e) => String(e.id) === s.eleveur).map((e) => `${e.nom}, ${e.zone}`).join('')}
    photos={photos} erreur={erreur} envoi={envoi} fermer={fermer} corriger={() => { setErreur(''); setEtape('saisie'); }} enregistrer={enregistrer} />;
  return (
    <Tiroir titre="Ajouter des poulets" fermer={fermer}>
      <form noValidate className="lots" onSubmit={(e: FormEvent) => { e.preventDefault(); if (verifier(s.lots)) setEtape('resume'); }}>
        {photoPerdue && <p className="avertit">La photo n’a pas pu être gardée. Remettez-la.</p>}
        {donnees.eleveurs.length > 0 && <label>Éleveur<select name="eleveur" value={s.eleveur} onChange={(e) => changer({ eleveur: e.target.value })}>{!s.eleveur && <option value="">Choisissez</option>}{donnees.eleveurs.map((x) => <option key={x.id} value={x.id}>{x.nom}, {x.zone}</option>)}<option value={NEUF}>+ Ajouter un éleveur</option></select></label>}
        {s.eleveur === NEUF && <div className="nouveau">
          {!vrais.length && <p><b>D’abord, votre éleveur</b></p>}
          <label>Son nom, pour vous seul<input name="nom" maxLength={120} autoComplete="off" value={s.nom} onChange={(e) => changer({ nom: e.target.value })} /></label>
          <label>Sa zone, affichée sur le site<input name="zone" maxLength={80} placeholder="Keur Massar" autoComplete="off" value={s.zone} onChange={(e) => changer({ zone: e.target.value })} /></label>
          <label>Son téléphone, si vous voulez<input name="telephone" type="tel" maxLength={30} autoComplete="off" value={s.telephone} onChange={(e) => changer({ telephone: e.target.value })} /></label>
        </div>}
        {s.lots.map((l, i) => l.n === ouvert
          ? <section className="lot" key={l.n} data-lot={i + 1}>{!seul && <h3>Lot {i + 1}</h3>}
            <ChampsLot l={l} s={s} types={types} changer={(c) => lot(l.n, c)} changerType={changer} photo={<ChampPhoto key={l.n} actuelle={null} depart={photos[l.n]?.blob ?? null} choisir={(b) => photographier(l.n, b)} refuser={setErreur} />} avecPhoto={Boolean(photos[l.n])} />
            <Gestes l={l} dupliquer={dupliquer} enlever={seul ? null : enlever} /></section>
          : <section className="lot ferme" key={l.n} data-lot={i + 1}><p><b>Lot {i + 1} : {l.stock ? `${l.stock} × ` : ''}{nomDuType(l)}</b><small>{[relirePoids(l), entier(l.pv) && `vendu ${francs(entier(l.pv)!)}`].filter(Boolean).join(', ') || 'Pas encore rempli'}</small></p>
            <Gestes l={l} modifier={() => setOuvert(l.n)} dupliquer={dupliquer} enlever={enlever} /></section>)}
        {s.lots.length < TROP && <button type="button" className="btn clair" onClick={autre}>+ Ajouter un autre lot</button>}
        <p className="note">Un autre poids, un autre type ou un autre prix, chez le même éleveur.</p>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or">Voir le résumé</button>
      </form>
    </Tiroir>
  );
}

const Gestes = ({ l, modifier, dupliquer, enlever }: { l: Lot; modifier?: () => void; dupliquer: (l: Lot) => void; enlever: ((l: Lot) => void) | null }) => (
  <div className="sec">{modifier && <button type="button" onClick={modifier}>Modifier</button>}<button type="button" onClick={() => dupliquer(l)}>Dupliquer</button>{enlever && <button type="button" className="non" onClick={() => enlever(l)}>Enlever</button>}</div>
);

function ChampsLot({ l, s, types, changer, changerType, photo, avecPhoto }: { l: Lot; s: Saisie; types: readonly TypePoulet[]; changer: (c: Partial<Lot>) => void; changerType: (c: Partial<Saisie>) => void; photo: ReactNode; avecPhoto: boolean }) {
  const pa = entier(l.pa), pv = entier(l.pv);
  const champ = (nom: 'de' | 'a' | 'stock' | 'pa' | 'pv' | 'age' | 'sexe' | 'note' | 'date') => ({ name: { de: 'poidsDe', a: 'poidsA', stock: 'stock', pa: 'prixEleveur', pv: 'prixVente', age: 'age', sexe: 'sexe', note: 'note', date: 'date' }[nom], value: l[nom], onChange: (e: { target: { value: string } }) => changer({ [nom]: e.target.value }) });
  const mot = (nom: 'typeNom' | 'typeWo' | 'typeMots' | 'typeMotsWo') => ({ name: nom, value: s[nom], autoComplete: 'off', onChange: (e: { target: { value: string } }) => changerType({ [nom]: e.target.value }) });
  return (
    <>
      <label>Type<select name="type" value={l.type} onChange={(e) => changer({ type: e.target.value })}>{types.map((t) => <option key={t.id} value={t.id}>{t.nomFr}{t.masque && ' (caché)'}</option>)}<option value={NEUF}>+ Créer un nouveau poulet</option></select></label>
      {l.type === NEUF && <div className="nouveau">
        <label>Son nom, comme le client le lira<input maxLength={60} {...mot('typeNom')} /></label>
        <details className="plus-d"><summary>Sa description, si vous voulez</summary>
          <label>Son nom en wolof<input maxLength={60} {...mot('typeWo')} /></label>
          <label>Quelques mots pour le client<textarea rows={2} maxLength={200} {...mot('typeMots')} /></label>
          <label>Les mêmes mots en wolof<textarea rows={2} maxLength={200} {...mot('typeMotsWo')} /></label>
          <label className="co"><input className="int" type="checkbox" name="typeRare" checked={s.typeRare} onChange={(e) => changerType({ typeRare: e.target.checked })} /><span>C’est un poulet rare<small>Le site montre l’étiquette « Rare ».</small></span></label>
        </details></div>}
      <ChampPoids de={champ('de')} a={champ('a')} sans={{ checked: Boolean(l.sansPoids), onChange: (e: { target: { checked: boolean } }) => changer({ sansPoids: e.target.checked }) }} />
      <label>Combien de poulets<input inputMode="numeric" maxLength={6} autoComplete="off" {...champ('stock')} /></label>
      <div className="deux">
        <label>Prix de l’éleveur<input inputMode="numeric" maxLength={8} autoComplete="off" {...champ('pa')} /></label>
        <label>Votre prix<input inputMode="numeric" maxLength={8} autoComplete="off" {...champ('pv')} /></label>
      </div>
      {pa !== null && pv !== null && <p className={pv > pa ? 'somme' : 'somme non'}>{pv > pa ? `Vous gagnez ${francs(pv - pa)} par poulet` : PRIX}</p>}
      <fieldset className="choix"><legend>{'Ces poulets sont\u00a0:'}</legend>
        <label><input type="radio" name={`prets-${l.n}`} value="oui" checked={l.prets} onChange={() => changer({ prets: true })} /><span>Déjà disponibles</span></label>
        <label><input type="radio" name={`prets-${l.n}`} value="non" checked={!l.prets} onChange={() => changer({ prets: false })} /><span>Pas encore prêts</span></label>
      </fieldset>
      {!l.prets && <div><label>{'Ils seront prêts le\u00a0:'}<input type="date" min={demain()} required {...champ('date')} /></label><p className="note">Les clients pourront les réserver.</p></div>}
      <details className="plus-d"><summary>Plus de détails</summary>
        <Precisions arrivage={!l.prets} lier={champ} />
        {photo}{avecPhoto && <Illustration checked={l.illustration} onChange={(e) => changer({ illustration: e.target.checked })} />}
      </details>
    </>
  );
}

/** Tout se relit avant de partir. */
function Resume({ s, lots, nomDuType, chez, photos, erreur, envoi, fermer, corriger, enregistrer }: { s: Saisie; lots: readonly Lot[]; nomDuType: (l: Lot) => string; chez: string; photos: Photos; erreur: string; envoi: boolean; fermer: () => void; corriger: () => void; enregistrer: () => void }) {
  const compte = lots.map((l) => { const stock = entier(l.stock)!, gain = entier(l.pv)! - entier(l.pa)!; return { l, stock, gain, tout: stock * gain }; });
  const total = compte.reduce((t, x) => t + x.stock, 0);
  return (
    <Tiroir titre="Tout est bon ?" fermer={fermer}>
      <p>Chez <b>{chez}</b>{s.eleveur === NEUF && <> <small className="alerte">Nouvel éleveur</small></>}</p>
      <div className="resume">{compte.map(({ l, stock, gain }) => <div key={l.n}>
        <b>{nb(stock)} × {nomDuType(l)}</b>
        <span>{relirePoids(l)}, {l.prets ? 'déjà disponibles' : `prêts le ${enDate(l.date)}`}</span>
        {(l.age || l.sexe || photos[l.n]) && <span>{[l.age && semaines(entier(l.age)!), l.sexe && nomSexe[l.sexe], photos[l.n] && 'avec une photo'].filter(Boolean).join(', ')}</span>}
        <span>Éleveur {francs(entier(l.pa)!)}, vente {francs(entier(l.pv)!)} : <b>vous gagnez {francs(gain)} par poulet</b></span>
        {l.note.trim() && <span>Note : {l.note.trim()}</span>}
      </div>)}</div>
      <p className="somme">{poulets(total)} : {francs(compte.reduce((t, x) => t + x.tout, 0))} pour vous si tout est vendu, avant le transport.</p>
      <p className="err" role="alert">{erreur}</p>
      <button type="button" className="btn or" disabled={envoi} onClick={enregistrer}>{envoi ? 'Un instant…' : 'Mettre sur le site'}</button>
      <button type="button" className="link" disabled={envoi} onClick={corriger}>Corriger</button>
    </Tiroir>
  );
}

/** Après l'ajout : c'est sur le site, ou voici pourquoi ce n'y est pas et comment le corriger. */
export function Ajoutes({ ids, fermer }: { ids: readonly number[]; fermer: () => void }) {
  const { donnees, faire, dire } = useDonnees();
  const lots = ids.flatMap((id) => donnees?.offres.find((x) => x.id === id) ?? []);
  if (!donnees || !lots.length) return <Tiroir garderBandeau titre="C’est annulé" fermer={fermer}><p className="note">Ces poulets ne sont plus dans votre stock.</p><button type="button" className="btn" onClick={fermer}>Fermer</button></Tiroir>;
  // Le premier lot caché dit quoi corriger ; une fois corrigé, le suivant prend sa place.
  const o = lots.find((x) => pourquoi(x, donnees.types)) ?? lots[0]!, quoi = pourquoi(o, donnees.types), eleveur = donnees.eleveurs.find((e) => e.id === o.eleveurId);
  const montrer = (phrase: string, chemin: string, methode: 'PUT' | 'PATCH', corps: object) => { faire(phrase, () => appeler<Fait>(chemin, methode, corps)).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <Tiroir garderBandeau titre={quoi ? 'Pas encore sur le site' : 'C’est sur le site'} fermer={fermer}>
      {lots.map((x) => <div className="part" key={x.id}><Vignette offre={x} /><span className="m"><b>{x.stock} × {x.nomType}</b><small>{x.poids && `${x.poids}, `}{x.zone}{x.disponibleLe && `, prêts le ${enDate(x.disponibleLe)}`}</small></span></div>)}
      {!quoi && <>
        <p className="note">Les clients les voient déjà. Une page ouverte sur leur téléphone se met à jour toute seule.</p>
        <a className="btn or" href={`/offre/${o.id}`} target="_blank" rel="noopener">Voir comme un client</a>
      </>}
      {quoi === 'eleveur' && eleveur && <>
        <p className="avertit">Les poulets de {o.nomEleveur} sont cachés : vous avez décoché « Montrer ses poulets sur le site ».</p>
        <button type="button" className="btn or" onClick={() => montrer(`Les poulets de ${eleveur.nom} sont sur le site`, `/espace/eleveurs/${eleveur.id}`, 'PUT', { nom: eleveur.nom, zone: eleveur.zone, telephone: eleveur.telephone, adresse: eleveur.adresse, notes: eleveur.notes, actif: true } satisfies SaisieEleveur)}>Montrer ses poulets</button>
      </>}
      {quoi === 'type' && <>
        <p className="avertit">{o.nomType} est caché dans « Mes poulets ».</p>
        <button type="button" className="btn or" onClick={() => montrer(`${o.nomType} est sur le site`, `/espace/types/${o.typeId}`, 'PATCH', { masque: false })}>Montrer ce poulet</button>
      </>}
      {quoi === 'offre' && <button type="button" className="btn or" onClick={() => montrer('Ces poulets sont sur le site', `/espace/offres/${o.id}`, 'PATCH', { visible: true } satisfies ChangementOffre)}>Montrer sur le site</button>}
      {quoi === 'exemple' && <p className="avertit">{o.nomEleveur} est un éleveur d’exemple : ses poulets ne vont jamais sur le site. Choisissez un vrai éleveur.</p>}
      <button type="button" className="link" onClick={fermer}>Fermer</button>
    </Tiroir>
  );
}
