import { useState } from 'react';
import { Link } from 'react-router';
import type { Langue } from '../../../partage/metier.ts';
import type { Groupe } from '../../../partage/lots.ts';
import type { OffrePublique } from '../../../partage/modeles.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { Icone } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import type { Chemin } from './Feuille.tsx';
import { enChoix, enDate, nombre, nomType } from './mots.ts';

/** Ce que Babacar dit d'un poulet dans « Mes poulets ». Sans description en wolof, le client lit la française. */
export function useType(typeId: number | null | undefined) {
  const { langue } = useLangue(), type = useContenu().contenu?.accueil.types.find((x) => x.id === typeId);
  return type && { rare: type.rare, photoUrl: type.photoUrl, mots: (langue === 'wo' && type.descriptionWo) || type.descriptionFr };
}
/** La photo du lot, sinon celle du poulet : ce ne sont alors pas ces poulets-là, et le site le dit. */
function usePhoto(o: OffrePublique): { url: string; illustration: boolean } | null {
  const type = useType(o.typeId);
  return o.photoUrl ? { url: o.photoUrl, illustration: o.photoIllustration } : type?.photoUrl ? { url: type.photoUrl, illustration: true } : null;
}
/** La vraie photo passe toujours avant le dessin. Le poulet dessiné la remplace seulement si elle manque ou ne s'ouvre pas. */
export function Image({ offre: o, mention = true }: { offre: OffrePublique; mention?: boolean }) {
  const { t } = useLangue(), photo = usePhoto(o);
  const [ratee, setRatee] = useState<string | null>(null);
  if (!photo || ratee === photo.url) return <Poulet typeId={o.typeId} ombre />;
  return <><img className="ph" src={photo.url} alt="" loading="lazy" onError={() => setRatee(photo.url)} />{mention && photo.illustration && <small className="illu">{t('illu')}</small>}</>;
}
export function Rare({ typeId }: { typeId: number }) {
  const { t } = useLangue();
  return useType(typeId)?.rare ? <span className="rare">{t('rare')}</span> : null;
}

/** Il reste quelque chose à choisir dans la liste : des poulets, ou un arrivage à réserver. Sinon, les boutons ouvrent « Votre demande ». */
export const resteDesPoulets = (offres: readonly OffrePublique[]): boolean => offres.some((o) => o.stock > 0);

const presqueFini = (o: OffrePublique): boolean => o.stock > 0 && o.stock / o.stockReference < 0.3;
/** Ce qu'il faut savoir avant de toucher l'offre : épuisé, complet, prêt un autre jour, ou derniers poulets. */
export const mentionOffre = (o: OffrePublique, langue: Langue, t: ReturnType<typeof useLangue>['t']): string | null =>
  !o.stock ? t(o.disponibleLe ? 'complet' : 'epuise') : o.disponibleLe ? remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) }) : presqueFini(o) ? t('reste') : null;
/** La barre de stock, seulement quand il en reste peu : elle prévient, elle ne décore pas. */
export const Jauge = ({ offre: o }: { offre: OffrePublique }) => presqueFini(o) && <span className="jauge"><i style={{ width: `${(o.stock / o.stockReference) * 100}%` }} /></span>;

/** Les lots d'un même poulet dans la liste : l'image à gauche, ce que c'est au milieu, le nombre à droite. Toute la ligne est un seul lien vers la fiche.
 * `chemin` : le nombre et l'occasion déjà choisis, pour que la fiche commence avec eux.
 * Le bouton montre l'action sur ordinateur ; sur téléphone, une petite flèche suffit. */
export function Ligne({ groupe, chemin }: { groupe: Groupe; chemin: Chemin }) {
  const o = groupe.vitrine, { langue, t } = useLangue(), photo = usePhoto(o), poids = enChoix(groupe, langue);
  return (
    <Link className={o.stock ? 'offre ligne' : 'offre ligne fini'} to={`/offre/${o.id}`} state={chemin}>
      <span className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}><Image offre={o} mention={false} /></span>
      <span className="quoi">
        {o.disponibleLe && <span className="jour">{remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) })}</span>}
        <Rare typeId={o.typeId} />
        <h3>{nomType(o, langue)}</h3>
        <span className="z">{o.zone}</span>
        {poids && <span className="z">{poids}</span>}
        {/* L'image est trop petite pour porter la mention : elle s'écrit à côté. */}
        {photo?.illustration && <small className="photo">{t('illu')}</small>}
      </span>
      {o.stock > 0
        ? <span className="combien"><span className="num">{nombre(o.stock)}</span><span>{t(o.stock > 1 ? 'poulets' : 'poulet')}</span>{!o.disponibleLe && presqueFini(o) && <b>{t('reste')}</b>}</span>
        : <span className="combien"><b>{t(o.disponibleLe ? 'complet' : 'prev')}</b></span>}
      {o.stock > 0 && <><span className="btn or">{t(o.disponibleLe ? 'reserver' : 'commander')}</span><span className="fleche"><Icone nom="apres" epaisseur={2.6} /></span></>}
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
