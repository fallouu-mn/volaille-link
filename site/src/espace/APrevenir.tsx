import { estFixe, lienWhatsApp } from '../../../partage/metier.ts';
import type { ClientAPrevenir, Fait, OffreEspace } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { leJour, numero, poulets } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

export const attendent = (n: number): string => `${n} client${n > 1 ? 's attendent' : ' attend'}`;

/** Ceux qui ont demandé « Prévenez-moi ». Toucher « Écrire » ouvre WhatsApp avec le message ; c'est Babacar qui l'envoie. */
export function APrevenir({ offre: o, fermer }: { offre: OffreEspace; fermer: () => void }) {
  const lecture = useLecture<ClientAPrevenir[]>(`/espace/offres/${o.id}/attentes`), clients = lecture.valeur;
  return (
    <Tiroir garderBandeau titre="Clients à prévenir" fermer={fermer}>
      <p>{o.nomType}, {o.nomEleveur} : <b>{poulets(o.stock)}</b></p>
      <p className="note">Le message est déjà écrit. C’est vous qui l’envoyez.</p>
      {!clients ? <Attente lecture={lecture} /> : clients.map((c) => <Client key={c.id} client={c} />)}
      {clients?.length === 0 && <p className="note">Plus personne n’attend ces poulets.</p>}
      <button type="button" className="btn" onClick={fermer}>J’ai fini</button>
    </Tiroir>
  );
}

function Client({ client: c }: { client: ClientAPrevenir }) {
  const { faire, dire } = useDonnees();
  const fixe = estFixe(c.telephone), prevenu = c.prevenuLe !== null;
  const noter = () => { if (!prevenu) faire(`${c.nom} : noté comme prévenu`, () => appeler<Fait>(`/espace/attentes/${c.id}/prevenir`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <div className={prevenu ? 'part prevenu' : 'part'}>
      <span><b>{c.nom}</b><small>{numero(c.telephone)}{c.langue === 'wo' && ', en wolof'}<br />{prevenu ? 'Prévenu' : `Attend depuis le ${leJour(c.demandeLe)}`}</small></span>
      <a className={prevenu ? 'link' : 'ecrire'} href={fixe ? `tel:${c.telephone}` : lienWhatsApp(c.telephone, c.message)} {...(!fixe && { target: '_blank', rel: 'noopener noreferrer' })} aria-label={`${fixe ? 'Appeler' : 'Écrire à'} ${c.nom}`} onClick={noter}>{fixe ? 'Appeler' : prevenu ? 'Rouvrir' : 'Écrire'}</a>
    </div>
  );
}
