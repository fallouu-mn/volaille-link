import { useState } from 'react';
import { useLocation } from 'react-router';
import { regrouper } from '../../../partage/lots.ts';
import { dansTranche, TRANCHES } from '../../../partage/poids.ts';
import { useLangue } from '../langue.tsx';
import { Attente, Ligne, resteDesPoulets } from './Carte.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille, type Chemin } from './Feuille.tsx';
import { garder, lire, type Filtres } from './memoire.ts';
import { enTranche, nomType } from './mots.ts';
import { useTitre } from './titre.ts';
import { PAGES } from '../../../partage/pages.ts';

export function Poulets() {
  const { langue, t } = useLangue();
  const { contenu } = useContenu();
  const { ouvrir } = useFeuille();
  const [choisis, setChoisis] = useState<Filtres>(() => ({ typeId: null, zone: '', quantite: 0, poids: -1, ...lire('filtres') }));
  const occasion = (useLocation().state as Chemin | null)?.occasion ?? null;
  const chemin: Chemin = { occasion, ...(choisis.quantite > 0 && { quantite: choisis.quantite }) };
  useTitre(t('n_poulets_h'), PAGES['/poulets'].titre);
  const changer = (f: Partial<Filtres>) => { const n = { ...choisis, ...f }; setChoisis(n); garder('filtres', n); };

  const offres = contenu?.offres ?? [], reste = resteDesPoulets(offres);
  const types = [...new Map(offres.map((o) => [o.typeId, o])).values()], zones = [...new Set(offres.map((o) => o.zone))];
  // Un filtre gardé d'une ancienne visite ne cache rien si ce type ou cette zone n'est plus sur le site.
  const typeId = types.some((o) => o.typeId === choisis.typeId) ? choisis.typeId : null, zone = zones.includes(choisis.zone) ? choisis.zone : '';
  const tranches = TRANCHES.flatMap((_, i) => (offres.some((o) => dansTranche(o.poids, i)) ? [i] : [])), tranche = tranches.length > 1 && tranches.includes(choisis.poids) ? choisis.poids : -1;
  const quantites = [...new Set([0, ...[10, 50, 100, 200].filter((q) => regrouper(offres, q).length > 0), choisis.quantite])].sort((a, b) => a - b);
  const voulues = regrouper(offres.filter((o) => (typeId === null || o.typeId === typeId) && (!zone || o.zone === zone) && (tranche < 0 || dansTranche(o.poids, tranche))), choisis.quantite);
  // Trois états, trois endroits : ce qu'on peut avoir maintenant, ce qui arrive, ce qui est épuisé.
  const presentes = voulues.filter(({ vitrine: o }) => !o.disponibleLe && o.stock > 0), epuises = voulues.filter(({ vitrine: o }) => !o.disponibleLe && !o.stock);
  const arrivages = voulues.filter((g) => g.vitrine.disponibleLe).sort((a, b) => a.vitrine.disponibleLe!.localeCompare(b.vitrine.disponibleLe!));
  return (
    <>
      <div className="dtop"><div className="wrap">
        <h1>{t('n_poulets_h')}</h1>
        <p className="prix-une">{t('prix')}</p>
        {/* Les filtres gardent leur place en attendant les offres : rien ne bouge quand elles arrivent. */}
        {!contenu && <div className="filtres attend" />}
        {/* Un filtre se montre seulement s'il y a vraiment à choisir. */}
        {offres.length > 0 && (types.length > 1 || zones.length > 1 || tranches.length > 1 || quantites.length > 1) && (
          <div className="filtres">
            {types.length > 1 && <div className="puces" role="group" aria-label={t('a_type')}>
              <button type="button" aria-pressed={typeId === null} onClick={() => changer({ typeId: null })}>{t('tous')}</button>
              {types.map((o) => <button type="button" key={o.typeId} aria-pressed={typeId === o.typeId} onClick={() => changer({ typeId: o.typeId })}>{nomType(o, langue)}</button>)}
            </div>}
            {tranches.length > 1 && <select name="poids" aria-label={t('poids')} value={tranche} onChange={(e) => changer({ poids: Number(e.target.value) })}><option value={-1}>{t('poids_tous')}</option>{tranches.map((i) => <option key={i} value={i}>{enTranche(i, langue)}</option>)}</select>}
            {zones.length > 1 && <select name="zone" aria-label={t('a_zone')} value={zone} onChange={(e) => changer({ zone: e.target.value })}><option value="">{t('zones')}</option>{zones.map((z) => <option key={z}>{z}</option>)}</select>}
            {quantites.length > 1 && <select name="quantite" aria-label={t('a_qte')} value={choisis.quantite} onChange={(e) => changer({ quantite: Number(e.target.value) })}>{quantites.map((q) => <option key={q} value={q}>{q ? `${t('aumoins')}${q}` : t('qtes')}</option>)}</select>}
          </div>
        )}
      </div></div>
      <div className={contenu ? 'liste-offres' : 'liste-offres attente'} aria-live="polite">
        {!contenu ? <div className="part"><div className="wrap rangs"><Attente nombre={5} /></div></div> : (
          <>
            {!reste && <div className="part"><div className="wrap vide" role="status"><p>{t('dem_vide')}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'libre', quantite: choisis.quantite || 2, occasion })}>{t('dem_b')}</button></div></div>}
            {reste && !voulues.length && <div className="part"><div className="wrap vide" role="status"><p>{t('vide')}</p><button type="button" className="btn" onClick={() => ouvrir({ quoi: 'libre', quantite: choisis.quantite || 2, occasion })}>{t('dem_b')}</button></div></div>}
            {arrivages.length > 0 && !offres.some((o) => !o.disponibleLe && o.stock > 0) && <div className="part"><div className="wrap"><p className="grand">{t('aucun_arr')}</p></div></div>}
            {presentes.length > 0 && <section className="part"><div className="wrap"><h2 className="cache">{t('offres_h')}</h2><div className="rangs">{presentes.map((g) => <Ligne key={g.cle} groupe={g} chemin={chemin} />)}</div></div></section>}
            {arrivages.length > 0 && <section className="part arrivages" id="arrivages"><div className="wrap"><h2>{t('arr_h')}</h2><div className="rangs">{arrivages.map((g) => <Ligne key={g.cle} groupe={g} chemin={chemin} />)}</div></div></section>}
            {epuises.length > 0 && <section className="part epuises"><div className="wrap"><h2>{t('epuises_h')}</h2><div className="rangs">{epuises.map((g) => <Ligne key={g.cle} groupe={g} chemin={chemin} />)}</div></div></section>}
          </>
        )}
      </div>
    </>
  );
}
