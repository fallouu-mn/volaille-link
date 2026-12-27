import { Link } from 'react-router';
import type { Langue } from '../../../partage/metier.ts';
import type { OffrePublique } from '../../../partage/modeles.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { useContenu } from './Donnees.tsx';
import { enDate, enPoids, nombre, nomType } from './mots.ts';

/** La photo de l'offre, ou le poulet dessiné tant qu'il n'y en a pas. */
export const Image = ({ offre: o }: { offre: OffrePublique }) => (o.photoUrl ? <img className="ph" src={o.photoUrl} alt="" loading="lazy" /> : <Poulet typeId={o.typeId} ombre />);

const presqueFini = (o: OffrePublique): boolean => o.stock > 0 && o.stock / o.stockReference < 0.3;
/** Ce qu'il faut savoir avant de toucher l'offre : épuisé, complet, prêt un autre jour, ou derniers poulets. */
export const mentionOffre = (o: OffrePublique, langue: Langue, t: ReturnType<typeof useLangue>['t']): string | null =>
  !o.stock ? t(o.disponibleLe ? 'complet' : 'epuise') : o.disponibleLe ? remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) }) : presqueFini(o) ? t('reste') : null;
export const Jauge = ({ offre: o }: { offre: OffrePublique }) => <span className={presqueFini(o) ? 'jauge bas-stock' : 'jauge'}><i style={{ width: `${Math.min(100, (o.stock / o.stockReference) * 100)}%` }} /></span>;

export function Carte({ offre: o }: { offre: OffrePublique }) {
  const { langue, t } = useLangue();
  const mention = mentionOffre(o, langue, t);
  return (
    <Link className="offre" to={`/offre/${o.id}`}>
      <span className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}>
        {mention && <span className="tag">{mention}</span>}<Image offre={o} />{o.photoUrl && o.photoIllustration && <small className="illu">{t('illu')}</small>}
      </span>
      <span className="l"><h3>{nomType(o, langue)}</h3><span className="num">{o.stock > 0 && nombre(o.stock)}</span></span>
      <Jauge offre={o} />
      <span className="z"><span>{o.zone}{o.poids && `, ${enPoids(o.poids)}`}</span><span className="prix">{t('prix')}</span></span>
    </Link>
  );
}

/** La forme des cartes pendant le chargement, ou la panne avec « Réessayer ». */
export function Attente({ nombre: n = 3 }: { nombre?: number }) {
  const { t } = useLangue();
  const { panne, charger } = useContenu();
  if (panne) return <div className="vide" role="alert"><p>{t('panne')}</p><button type="button" className="btn" onClick={charger}>{t('reessayer')}</button></div>;
  return (
    <>
      <span className="cache" role="status">{t('charge')}</span>
      {Array.from({ length: n }, (_, i) => <div className="offre ombre" key={i} aria-hidden="true"><span className="img" /><span className="trait" /><span className="trait court" /></div>)}
    </>
  );
}
