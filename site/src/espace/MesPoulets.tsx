import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Fait, SaisieType, TypePoulet } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { poulets } from './mots.ts';
import { ChampPhoto, envoyerPhoto } from './Photo.tsx';
import { Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';

/** Les champs d'un poulet, ici et dans « Ajouter des poulets ». Le nom français suffit ; le reste est replié. */
export function ChampsPoulet({ type: t, ouvert = false }: { type?: TypePoulet; ouvert?: boolean }) {
  return (
    <>
      <label>Son nom, comme le client le lira<input name="typeNom" defaultValue={t?.nomFr} maxLength={60} autoComplete="off" /></label>
      <details className="plus-d" open={ouvert}>
        <summary>Plus de détails, si vous voulez</summary>
        <label>Son nom en wolof<input name="typeWo" defaultValue={t?.nomWo ?? ''} maxLength={60} autoComplete="off" /></label>
        <label>Quelques mots pour le client<textarea name="typeMots" rows={2} maxLength={200} defaultValue={t?.descriptionFr ?? ''} /></label>
        <label>Les mêmes mots en wolof<textarea name="typeMotsWo" rows={2} maxLength={200} defaultValue={t?.descriptionWo ?? ''} /></label>
        <label className="co"><input className="int" type="checkbox" name="typeRare" defaultChecked={t?.rare} /><span>C’est un poulet rare<small>Le site montre l’étiquette « Rare ».</small></span></label>
      </details>
    </>
  );
}
export function lirePoulet(f: FormData): SaisieType {
  const v = (n: string) => String(f.get(n) ?? '').trim();
  return { nomFr: v('typeNom'), nomWo: v('typeWo') || null, descriptionFr: v('typeMots') || null, descriptionWo: v('typeMotsWo') || null, rare: f.has('typeRare') };
}

/** Dans Réglages : les poulets que Babacar vend, dans l'ordre où le client les voit. */
export function MesPoulets() {
  const { donnees, faire, dire } = useDonnees();
  const [ouvert, setOuvert] = useState<TypePoulet | 'nouveau' | null>(null);
  const [occupe, setOccupe] = useState(false), [ordre, setOrdre] = useState(false);
  const types = donnees?.types ?? [];
  const bouger = (i: number, pas: number) => {
    const ids = types.map((t) => t.id);
    [ids[i], ids[i + pas]] = [ids[i + pas]!, ids[i]!];
    setOccupe(true);
    faire('L’ordre est changé sur le site', () => appeler<Fait>('/espace/types/ranger', 'POST', { ids })).catch((e: unknown) => dire(phraseErreur(e))).finally(() => setOccupe(false));
  };
  return (
    <>
      <Link className="link" to="/espace/reglages">Retour aux réglages</Link>
      <div className="tt"><h1>Mes poulets</h1><button type="button" className="btn or" onClick={() => setOuvert('nouveau')}>Créer un nouveau poulet</button></div>
      <p className="note haut">Le client voit leur nom et leur description, dans cet ordre.</p>
      {/* Sur téléphone, les flèches ne se montrent que pendant qu'on range. Sur ordinateur, elles ont la place. */}
      {types.length > 1 && <button type="button" className="ranger" aria-pressed={ordre} onClick={() => setOrdre(!ordre)}>{ordre ? 'Terminé' : 'Changer l’ordre'}</button>}
      {!donnees ? <Attente /> : (
        <div className={ordre ? 'bloc types ordre' : 'bloc types'}>
          {types.map((t, i) => {
            const stock = donnees.offres.reduce((n, o) => n + (o.typeId === t.id && !o.disponibleLe ? o.stock : 0), 0);
            return (
              <div className="rg" key={t.id} data-type={t.id}>
                <span className="vig" style={{ background: fondPoulet(t.id, 1) }}>{t.photoUrl ? <img src={t.photoUrl} alt="" loading="lazy" /> : <Poulet typeId={t.id} />}</span>
                <span className="m"><b>{t.nomFr}</b><small>{stock ? `${poulets(stock)} en stock` : 'Pas de stock'}{t.rare && ', rare'}</small>{t.masque && <small className="alerte">Caché du site</small>}</span>
                <span className="act">
                  <button type="button" className="fl" aria-label={`Monter ${t.nomFr}`} disabled={!i || occupe} onClick={() => bouger(i, -1)}>↑</button>
                  <button type="button" className="fl" aria-label={`Descendre ${t.nomFr}`} disabled={i === types.length - 1 || occupe} onClick={() => bouger(i, 1)}>↓</button>
                  <button type="button" className="mod" onClick={() => setOuvert(t)}>Modifier</button>
                </span>
              </div>
            );
          })}
          {!types.length && <p className="vide-e">Aucun poulet dans votre liste. Créez le premier.</p>}
        </div>
      )}
      {ouvert && <Fiche type={ouvert === 'nouveau' ? null : ouvert} fermer={() => setOuvert(null)} />}
    </>
  );
}

function Fiche({ type: t, fermer }: { type: TypePoulet | null; fermer: () => void }) {
  const { donnees, faire } = useDonnees();
  const cle = t ? `type-${t.id}` : 'type', { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, cle);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [sansPhoto, setSansPhoto] = useState(false);
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), s = lirePoulet(f);
    if (!s.nomFr) { setErreur('Donnez un nom à ce poulet.'); return; }
    // Pour un nouveau poulet, le serveur rendrait celui qui existe déjà : on le dit au lieu de perdre ce qui est écrit.
    if (!t && donnees?.types.some((x) => x.nomFr.toLowerCase() === s.nomFr.toLowerCase())) { setErreur('Ce poulet est déjà dans votre liste.'); return; }
    void envoyer(async () => {
      let url = photoUrl;
      if (photo && !url) { url = await envoyerPhoto(photo); setPhotoUrl(url); }
      const saisie = { ...s, ...(t && { masque: !f.has('visible') }), ...(url ? { photoUrl: url } : sansPhoto && { photoUrl: null }) };
      await faire(t ? 'Poulet modifié' : `${s.nomFr} est dans votre liste`, () => (t ? appeler<Fait>(`/espace/types/${t.id}`, 'PATCH', saisie) : appeler<Fait>('/espace/types', 'POST', saisie)));
    });
  };
  return (
    <Tiroir titre={t ? t.nomFr : 'Créer un nouveau poulet'} fermer={fermer}>
      <Formulaire cle={cle} onSubmit={valider} onInput={() => setErreur('')}>
        <ChampPhoto key={String(sansPhoto)} actuelle={sansPhoto ? null : t?.photoUrl ?? null} choisir={(b) => { setPhoto(b); setPhotoUrl(null); }} refuser={setErreur} />
        <p className="note">Cette photo sert quand un lot n’a pas la sienne. Le site écrit « Photo d’illustration ». Sans photo, il montre un dessin.</p>
        {t?.photoUrl && !photo && !sansPhoto && <button type="button" className="link" onClick={() => setSansPhoto(true)}>Enlever cette photo</button>}
        {sansPhoto && !photo && <p className="note">La photo partira quand vous enregistrerez. <button type="button" className="link" onClick={() => setSansPhoto(false)}>La garder</button></p>}
        <ChampsPoulet ouvert {...(t && { type: t })} />
        {t && <label className="co"><input className="int" type="checkbox" name="visible" defaultChecked={!t.masque} /><span>Montrer sur le site<small>Sinon, tous ses lots sont cachés aussi.</small></span></label>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : t ? 'Enregistrer' : 'Créer ce poulet'}</button>
      </Formulaire>
      {t && <Supprimer quoi="types" id={t.id} ceci="ce poulet" question={`Supprimer ${t.nomFr} ?`} fait={`${t.nomFr} est supprimé`} fin={fermer} />}
    </Tiroir>
  );
}
