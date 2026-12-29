import { useState } from 'react';
import type { CommandeChangee, CommandeEspace } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { oublierBrouillon, Formulaire } from './Brouillon.tsx';
import { phraseErreur, useDonnees } from './Donnees.tsx';
import { Nombre } from './Gestes.tsx';
import { francs } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

export const ditLivree = (c: CommandeEspace): string => (c.statut === 'TERMINEE' ? 'Livrée et payée' : 'Livraison notée');
/** Le transport n'a pas été écrit au moment du prix : on le demande à la livraison, sinon le bénéfice est faux. */
export const transportInconnu = (c: Pick<CommandeEspace, 'fraisTransport'>): boolean => c.fraisTransport === 0;

/** « Combien a coûté le transport ? ». Zéro reste possible, mais Babacar le dit lui-même. */
export function Transport({ id, occupe, livrer }: { id: number; occupe: boolean; livrer: (frais: number) => Promise<unknown> }) {
  const [frais, setFrais] = useState<number | null>(null), cle = `transport-${id}`;
  const partir = (n: number) => { void livrer(n).then((ok) => { if (ok) oublierBrouillon(cle); }); };
  return (
    <Formulaire cle={cle} className="transport" onSubmit={(e) => { e.preventDefault(); if (frais !== null && !occupe) partir(frais); }}>
      <div className="calc"><div><span>Combien a coûté le transport, en F&nbsp;?</span><Nombre cle="frais" valeur={frais} nom="Coût du transport" changer={setFrais} /></div></div>
      <p className="note">Le client ne le voit pas. Votre bénéfice en tient compte.</p>
      <button className="btn or" disabled={occupe || frais === null}>{frais === null ? 'Écrivez le coût' : `Livré, transport ${francs(frais)}`}</button>
      <button type="button" className="link" disabled={occupe} onClick={() => partir(0)}>Livré, le transport n’a rien coûté</button>
    </Formulaire>
  );
}

/** « C'est livré » depuis « Aujourd'hui » : tout de suite, ou après le transport quand il manque. */
export function useLivrer() {
  const { faire, dire } = useDonnees();
  const [enCours, setEnCours] = useState<number | null>(null), [demandee, setDemandee] = useState<CommandeEspace | null>(null);
  const livrer = async (c: CommandeEspace, fraisTransport?: number): Promise<boolean> => {
    setEnCours(c.id);
    try {
      await faire<CommandeChangee>((r) => ditLivree(r.commande), () => appeler<CommandeChangee>(`/espace/commandes/${c.id}/livrer`, 'POST', { version: c.version, ...(fraisTransport !== undefined && { fraisTransport }) }));
      setDemandee(null);
      return true;
    } catch (e) { dire(phraseErreur(e)); return false; } finally { setEnCours(null); }
  };
  return {
    enCours, toucher: (c: CommandeEspace) => { if (transportInconnu(c)) setDemandee(c); else void livrer(c); },
    demande: demandee && <Tiroir titre={`Livré à ${demandee.nom}`} fermer={() => setDemandee(null)}><Transport id={demandee.id} occupe={enCours !== null} livrer={(n) => livrer(demandee, n)} /></Tiroir>,
  };
}
