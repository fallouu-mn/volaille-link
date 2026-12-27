import { useState } from 'react';
import { useLangue } from '../langue.tsx';
import { Attente, Carte } from './Carte.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { useFeuille } from './Feuille.tsx';
import { garder, lire, type Filtres } from './memoire.ts';
import { nomType } from './mots.ts';
import { useTitre } from './titre.ts';

export function Poulets() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const { ouvrir } = useFeuille();
  const [choisis, setChoisis] = useState<Filtres>(() => ({ typeId: null, zone: '', quantite: 0, ...lire('filtres') }));
  useTitre(t('n_poulets_h'));
  const changer = (f: Partial<Filtres>) => { const n = { ...choisis, ...f }; setChoisis(n); garder('filtres', n); };

  const offres = contenu?.offres ?? [];
  const types = [...new Map(offres.map((o) => [o.typeId, o])).values()], zones = [...new Set(offres.map((o) => o.zone))];
  // Un filtre gardé d'une ancienne visite ne cache rien si ce type ou cette zone n'est plus sur le site.
  const typeId = types.some((o) => o.typeId === choisis.typeId) ? choisis.typeId : null, zone = zones.includes(choisis.zone) ? choisis.zone : '';
  const voulues = offres.filter((o) => (typeId === null || o.typeId === typeId) && (!zone || o.zone === zone) && o.stock >= choisis.quantite);
  const presentes = voulues.filter((o) => !o.disponibleLe), arrivages = voulues.filter((o) => o.disponibleLe);
  return (
    <>
      <div className="dtop"><div className="wrap">
        <h1>{t('n_poulets_h')}</h1>
        {offres.length > 0 && (
          <div className="filtres">
            <div className="puces" role="group" aria-label={t('a_type')}>
              <button type="button" aria-pressed={typeId === null} onClick={() => changer({ typeId: null })}>{t('tous')}</button>
              {types.map((o) => <button type="button" key={o.typeId} aria-pressed={typeId === o.typeId} onClick={() => changer({ typeId: o.typeId })}>{nomType(o, langue)}</button>)}
            </div>
            <select aria-label={t('a_zone')} value={zone} onChange={(e) => changer({ zone: e.target.value })}><option value="">{t('zones')}</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>
            <select aria-label={t('a_qte')} value={choisis.quantite} onChange={(e) => changer({ quantite: Number(e.target.value) })}>{[0, 50, 100, 200].map((q) => <option key={q} value={q}>{q ? `${t('aumoins')}${q}` : t('qtes')}</option>)}</select>
          </div>
        )}
      </div></div>
      <div className="band liste-offres"><div className="wrap">
        {!contenu ? <div className="grille"><Attente nombre={6} /></div> : (
          <>
            {!offres.length && <div className="vide"><p>{t('aucun')}</p><Ecrire /></div>}
            {offres.length > 0 && !voulues.length && <div className="vide" role="status"><p>{t('vide')}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'gros', quantite: 200 })}>{t('gros_b')}</button></div>}
            {arrivages.length > 0 && !offres.some((o) => !o.disponibleLe) && <p className="grand">{t('aucun_arr')}</p>}
            <div className="grille" aria-live="polite">{presentes.map((o) => <Carte key={o.id} offre={o} />)}</div>
            {arrivages.length > 0 && <><h2>{t('arr_h')}</h2><div className="grille">{arrivages.map((o) => <Carte key={o.id} offre={o} />)}</div></>}
          </>
        )}
      </div></div>
    </>
  );
}
