import { useState } from 'react';
import { useLocation } from 'react-router';
import { useLangue } from '../langue.tsx';
import { Attente, Ligne, resteDesPoulets } from './Carte.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille, type Chemin } from './Feuille.tsx';
import { garder, lire, type Filtres } from './memoire.ts';
import { nomType } from './mots.ts';
import { useTitre } from './titre.ts';

export function Poulets() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const { ouvrir } = useFeuille();
  const [choisis, setChoisis] = useState<Filtres>(() => ({ typeId: null, zone: '', quantite: 0, ...lire('filtres') }));
  const occasion = (useLocation().state as Chemin | null)?.occasion ?? null;
  const chemin: Chemin = { occasion, ...(choisis.quantite > 0 && { quantite: choisis.quantite }) };
  useTitre(t('n_poulets_h'));
  const changer = (f: Partial<Filtres>) => { const n = { ...choisis, ...f }; setChoisis(n); garder('filtres', n); };

  const offres = contenu?.offres ?? [], reste = resteDesPoulets(offres);
  const types = [...new Map(offres.map((o) => [o.typeId, o])).values()], zones = [...new Set(offres.map((o) => o.zone))];
  // Un filtre gardé d'une ancienne visite ne cache rien si ce type ou cette zone n'est plus sur le site.
  const typeId = types.some((o) => o.typeId === choisis.typeId) ? choisis.typeId : null, zone = zones.includes(choisis.zone) ? choisis.zone : '';
  const voulues = offres.filter((o) => (typeId === null || o.typeId === typeId) && (!zone || o.zone === zone) && o.stock >= choisis.quantite);
  // Trois états, trois endroits : ce qu'on peut avoir maintenant, ce qui arrive, ce qui est épuisé.
  const presentes = voulues.filter((o) => !o.disponibleLe && o.stock > 0), epuises = voulues.filter((o) => !o.disponibleLe && !o.stock);
  const arrivages = voulues.filter((o) => o.disponibleLe).sort((a, b) => a.disponibleLe!.localeCompare(b.disponibleLe!));
  return (
    <>
      <div className="dtop"><div className="wrap">
        <h1>{t('n_poulets_h')}</h1>
        <p className="prix-une">{t('prix')}</p>
        {/* Les filtres gardent leur place en attendant les offres : rien ne bouge quand elles arrivent. */}
        {!contenu && <div className="filtres attend" />}
        {offres.length > 0 && (
          <div className="filtres">
            <div className="puces" role="group" aria-label={t('a_type')}>
              <button type="button" aria-pressed={typeId === null} onClick={() => changer({ typeId: null })}>{t('tous')}</button>
              {types.map((o) => <button type="button" key={o.typeId} aria-pressed={typeId === o.typeId} onClick={() => changer({ typeId: o.typeId })}>{nomType(o, langue)}</button>)}
            </div>
            <select aria-label={t('a_zone')} value={zone} onChange={(e) => changer({ zone: e.target.value })}><option value="">{t('zones')}</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>
            <select aria-label={t('a_qte')} value={choisis.quantite} onChange={(e) => changer({ quantite: Number(e.target.value) })}>{[...new Set([0, 10, 50, 100, 200, choisis.quantite])].sort((a, b) => a - b).map((q) => <option key={q} value={q}>{q ? `${t('aumoins')}${q}` : t('qtes')}</option>)}</select>
          </div>
        )}
      </div></div>
      <div className={contenu ? 'liste-offres' : 'liste-offres attente'} aria-live="polite">
        {!contenu ? <div className="part"><div className="wrap rangs"><Attente nombre={5} /></div></div> : (
          <>
            {!reste && <div className="part"><div className="wrap vide" role="status"><p>{t('dem_vide')}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'libre', quantite: choisis.quantite || 2, occasion })}>{t('dem_b')}</button></div></div>}
            {reste && !voulues.length && <div className="part"><div className="wrap vide" role="status"><p>{t('vide')}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'libre', quantite: choisis.quantite || 2, occasion })}>{t('dem_b')}</button></div></div>}
            {arrivages.length > 0 && !offres.some((o) => !o.disponibleLe && o.stock > 0) && <div className="part"><div className="wrap"><p className="grand">{t('aucun_arr')}</p></div></div>}
            {presentes.length > 0 && <section className="part"><div className="wrap"><h2 className="cache">{t('offres_h')}</h2><div className="rangs">{presentes.map((o) => <Ligne key={o.id} offre={o} chemin={chemin} />)}</div></div></section>}
            {arrivages.length > 0 && <section className="part arrivages" id="arrivages"><div className="wrap"><h2>{t('arr_h')}</h2><div className="rangs">{arrivages.map((o) => <Ligne key={o.id} offre={o} chemin={chemin} />)}</div></div></section>}
            {epuises.length > 0 && <section className="part epuises"><div className="wrap"><h2>{t('epuises_h')}</h2><div className="rangs">{epuises.map((o) => <Ligne key={o.id} offre={o} chemin={chemin} />)}</div></div></section>}
          </>
        )}
      </div>
    </>
  );
}
