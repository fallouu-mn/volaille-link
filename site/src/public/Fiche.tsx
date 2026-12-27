import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { OffrePublique } from '../../../partage/modeles.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet } from '../Poulet.tsx';
import { Attente, Image } from './Carte.tsx';
import { Icone } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille } from './Feuille.tsx';
import { Message } from './Message.tsx';
import { enDate, enPoids, miseAJour, nombre, nomType } from './mots.ts';
import { Choix, Quantite } from './Quantite.tsx';
import { useTitre } from './titre.ts';

export function Fiche() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const id = Number(useParams().id), offre = contenu?.offres.find((o) => o.id === id);
  if (!contenu) return <div className="band seule"><div className="wrap grille"><Attente nombre={1} /></div></div>;
  if (!offre) return <Message texte={t('partie')} />;
  return <Offre key={id} offre={offre} seuil={contenu.accueil.seuilAvance} />;
}

function Offre({ offre: o, seuil }: { offre: OffrePublique; seuil: number }) {
  const { langue, t } = useLangue();
  const { ouvrir } = useFeuille();
  const [voulue, setVoulue] = useState(10);
  const [pret, setPret] = useState(false);
  // Le stock peut baisser pendant que la page est ouverte.
  const quantite = Math.min(voulue, Math.max(1, o.stock));
  useTitre(nomType(o, langue));
  return (
    <>
      <Link className="retour" to="/poulets"><Icone nom="avant" epaisseur={2.8} /><span>{t('retour')}</span></Link>
      <div className="fiche">
        <div className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}><Image offre={o} />{o.photoUrl && o.photoIllustration && <small className="illu">{t('illu')}</small>}</div>
        <div className="d">
          <p>{t('eleveur')}, {o.zone}</p>
          <h1>{nomType(o, langue)}</h1>
          <p className="num stk">{o.stock ? <>{nombre(o.stock)} <small>{t(o.stock > 1 ? 'poulets' : 'poulet')}</small></> : <small>{t(o.disponibleLe ? 'complet' : 'epuise')}</small>}</p>
          {o.disponibleLe && <p className="arrive">{remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) })}{!o.stock && <>. {t('complet_p')}</>}</p>}
          <dl className="faits">
            {o.poids && <div><dt>{t('poids')}</dt><dd>{enPoids(o.poids)}</dd></div>}
            <div><dt>{t('stock')}</dt><dd>{miseAJour(o.stockVerifieLe, langue)}</dd></div>
            <div><dt>{t('zone')}</dt><dd>{o.zone}</dd></div>
            <div><dt>{t('livr')}</dt><dd>{t('gratuite')}</dd></div>
          </dl>
          {o.stock > 0 && (
            <>
              <span className="lab">{t('comment')}</span>
              <Choix pret={pret} changer={setPret} />
              <label className="lab" htmlFor="q">{t('combien')}</label>
              <Quantite id="q" valeur={quantite} changer={setVoulue} max={o.stock} />
              <div className="vite">{[10, 25, 50, 100].filter((n) => n <= o.stock).map((n) => <button type="button" key={n} onClick={() => setVoulue(n)}>{n}</button>)}</div>
              <div className={quantite >= seuil ? 'avance on' : 'avance'} aria-hidden={quantite < seuil}><div><p>{remplir(t('avance'), { seuil })}</p></div></div>
              <p className="plus"><span>{remplir(t('plus_que'), { n: nombre(o.stock) })}</span> <button type="button" className="link" onClick={() => ouvrir({ quoi: 'gros', quantite: o.stock + 10, pretACuire: pret })}>{t('gros_b')}</button></p>
            </>
          )}
          <div className="agir">
            {o.stock > 0
              ? <button type="button" className="btn or" onClick={() => ouvrir({ quoi: 'offre', offreId: o.id, quantite, pretACuire: pret })}>{t(o.disponibleLe ? 'reserver' : 'commander')}</button>
              : <button type="button" className="btn or" onClick={() => ouvrir({ quoi: 'prevenir', offreId: o.id })}>{t('prev')}</button>}
            {o.stock > 0 && <p>{t('sanscompte')}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
