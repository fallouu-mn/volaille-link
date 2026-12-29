import { useState, type FormEvent } from 'react';
import { calculer, repartir, suivrePaiement } from '../../../partage/metier.ts';
import type { CommandeEspace, OffreEspace, OffrePossible } from '../../../partage/modeles.ts';
import { Formulaire, oublierBrouillon } from './Brouillon.tsx';
import { Nombre, Sur, Volontaire } from './Gestes.tsx';
import { enDate, francs, leJour, poulets } from './mots.ts';
import { Parts } from './Parts.tsx';

export type Agir = (chemin: string, phrase: string | ((c: CommandeEspace) => string), corps?: object) => Promise<boolean>;
interface Props { commande: CommandeEspace; arrivage: OffreEspace; occupe: boolean; agir: Agir }

/** Une commande gardée sur un arrivage. Avant l'arrivée on peut la réduire ; une fois les poulets comptés, Babacar décide. */
export function Reservation({ offres, ...p }: Props & { offres: OffrePossible[] }) {
  const { commande: c, arrivage: o, occupe, agir } = p;
  const [geste, setGeste] = useState<'reduire' | 'completer' | null>(null);
  const fermer = () => setGeste(null);
  const compte = o.compteLe !== null, payee = c.statut === 'RESERVEE', assez = o.stock >= c.quantite;
  return (
    <>
      <h3>{compte ? 'Que faire de cette réservation ?' : 'Réservation'}</h3>
      {!compte && <p className="note">{poulets(c.quantite)} {c.quantite > 1 ? 'sont gardés' : 'est gardé'} pour ce client sur l’arrivage du {enDate(o.disponibleLe!)}. Le stock baissera quand vous les aurez comptés.</p>}
      {compte && <p className={assez ? 'somme' : 'somme non'}>Il reste {poulets(o.stock)} de cet arrivage, et il en faut {c.quantite} pour ce client.</p>}
      {compte && !payee && <p className="avertit">Son avance n’est pas complète. Notez-la, attendez-la sans garder ses poulets, ou annulez.</p>}
      {geste === 'reduire' && <Reduire {...p} fermer={fermer} />}
      {geste === 'completer' && <Completer {...p} offres={offres} fermer={fermer} />}
      {geste === null && <>
        {compte && payee && assez && <Volontaire texte={`Donner ses ${poulets(c.quantite)}`} libre={!occupe} question={`Donner ${poulets(c.quantite)} à ${c.nom} ?`} note="La commande sera confirmée et le stock baissera." oui={`Oui, donner ${poulets(c.quantite)}`} faire={() => void agir('servir', 'Commande confirmée, stock mis à jour')} />}
        <div className="sec">
          {compte && payee && <button type="button" disabled={occupe} onClick={() => setGeste('completer')}>Compléter chez un autre éleveur</button>}
          {compte && !payee && <button type="button" disabled={occupe} onClick={() => void agir('attendre', 'Ses poulets ne sont plus gardés')}>Attendre sans garder ses poulets</button>}
          {c.quantite > 1 && (!compte || o.stock > 0) && <button type="button" disabled={occupe} onClick={() => setGeste('reduire')}>Réduire le nombre</button>}
        </div>
      </>}
    </>
  );
}

function Reduire({ commande: c, arrivage: o, occupe, agir, fermer }: Props & { fermer: () => void }) {
  const compte = o.compteLe !== null, max = Math.min(c.quantite - 1, compte ? o.stock : c.quantite - 1);
  const [nombre, setNombre] = useState<number | null>(compte ? max : null);
  const bon = nombre !== null && nombre > 0 && nombre <= max;
  const k = bon ? calculer({ ...c, quantite: nombre, prixVente: c.prixVente ?? 0, parts: [{ offreId: o.id, quantite: nombre, prixEleveur: o.prixEleveur }] }) : null;
  const argent = k && suivrePaiement(k, c.statut, [{ montant: c.recu, barree: false }], c.reglements.reduce((t, r) => t + r.montant, 0));
  return (
    <Sur>
      <div className="calc">
        <div><span>Nouveau nombre<small>{c.quantite} pour le moment</small></span><Nombre valeur={nombre} max={max} nom="Nouveau nombre de poulets" changer={setNombre} /></div>
        {k && <div><span>Nouveau total</span><b>{francs(k.total)}</b></div>}
        {argent && argent.avanceManquante > 0 && <div><span>Avance qui manque</span><b>{francs(argent.avanceManquante)}</b></div>}
        {argent && argent.aRegler > 0 && <div><span>Payé en trop<small>à régler avec le client</small></span><b>{francs(argent.aRegler)}</b></div>}
      </div>
      {nombre !== null && !bon && <p className="somme non">Écrivez un nombre entre 1 et {max}.</p>}
      <button type="button" className="btn or" disabled={!bon || occupe} onClick={() => void agir('reduire', (x) => (x.aRegler ? `Réduite, ${francs(x.aRegler)} à régler avec le client` : x.statut === 'CONFIRMEE' ? 'Réduite et confirmée, stock mis à jour' : 'Réservation réduite'), { quantite: nombre }).then((ok) => { if (ok) fermer(); })}>
        {bon ? `Réduire à ${poulets(nombre)}` : 'Écrivez le nouveau nombre'}</button>
      <button type="button" className="link" onClick={fermer}>Ne rien changer</button>
    </Sur>
  );
}

/** Ce qui est là vient de l'arrivage, le reste d'autres éleveurs. */
function Completer({ commande: c, arrivage: o, offres, occupe, agir, fermer }: Props & { offres: OffrePossible[]; fermer: () => void }) {
  const proposer = (): Record<number, number> => {
    const ici = Math.min(o.stock, c.quantite);
    const autres = offres.filter((x) => x.offreId !== o.id && x.typeId === c.typeId).map((x) => ({ offreId: x.offreId, typeId: x.typeId, disponible: x.stock, prixEleveur: x.prixEleveur, poids: x.poids }));
    return Object.fromEntries([...(ici ? [[o.id, ici]] : []), ...repartir(c.quantite - ici, o.typeId, autres, c.poids).map((p) => [p.offreId, p.quantite])]) as Record<number, number>;
  };
  const [parts, setParts] = useState(proposer);
  const choisies = offres.filter((x) => (parts[x.offreId] ?? 0) > 0).map((x) => ({ offreId: x.offreId, typeId: x.typeId, quantite: parts[x.offreId]!, prixEleveur: x.prixEleveur }));
  const k = calculer({ ...c, prixVente: c.prixVente ?? 0, parts: choisies }), trop = offres.find((x) => (parts[x.offreId] ?? 0) > x.stock);
  return (
    <Sur>
      <Parts offres={offres} parts={parts} quantite={c.quantite} typeId={c.typeId} nomType={c.nomType} poids={c.poids} exemple={c.exemple} changer={setParts} repartir={() => setParts(proposer())} occupe={occupe} trop={trop}
        autreType={choisies.reduce((t, p) => t + (p.typeId === c.typeId ? 0 : p.quantite), 0)} />
      {k.repartitionComplete && !trop && <div className="calc"><div><span>Votre bénéfice</span><b className={k.marge <= 0 ? 'marge perte' : 'marge'}>{francs(k.marge)}</b></div></div>}
      <button type="button" className="btn or" disabled={!k.repartitionComplete || Boolean(trop) || occupe} onClick={() => void agir('completer', 'Commande confirmée, stock mis à jour', { parts: choisies.map(({ offreId, quantite }) => ({ offreId, quantite })) }).then((ok) => { if (ok) fermer(); })}>Confirmer {poulets(c.quantite)}</button>
      <button type="button" className="link" onClick={fermer}>Ne rien changer</button>
    </Sur>
  );
}

/** « À régler avec le client » : l'argent d'une commande annulée, ou payé en trop après une réduction. Puis ce qui est réglé. */
export function ARegler({ commande: c, occupe, agir }: Omit<Props, 'arrivage'>) {
  const cle = `regler-${c.id}`;
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get('note') ?? '').trim();
    void agir('regler', 'C’est réglé avec le client', note ? { note } : {}).then((ok) => { if (ok) oublierBrouillon(cle); });
  };
  return (
    <>
      {c.aRegler > 0 && (
        <Formulaire cle={cle} className="aregler" onSubmit={valider}>
          <p><b>À régler avec le client : {francs(c.aRegler)}</b><br />{c.statut === 'ANNULEE' ? 'La commande est annulée et cet argent est déjà reçu.' : 'Il a payé plus que le total de sa commande.'} Elle reste dans « Aujourd’hui » jusqu’à ce que ce soit réglé.</p>
          <label>Comment ? Si vous voulez l’écrire<input name="note" maxLength={120} placeholder="Rendu par Wave" autoComplete="off" /></label>
          <button className="btn or" disabled={occupe}>C’est réglé</button>
        </Formulaire>
      )}
      {c.reglements.map((r) => <div className="aregler fait" key={r.id}><p><b>Réglé avec le client : {francs(r.montant)}</b><br />Le {leJour(r.faitLe)}{r.note && ` : ${r.note}`}</p></div>)}
    </>
  );
}
