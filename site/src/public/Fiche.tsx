import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ages, lotPour, regrouper, type ChoixPoids, type Groupe } from '../../../partage/lots.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet } from '../Poulet.tsx';
import { Attente, Image, Rare, useType } from './Carte.tsx';
import { Icone } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { useFeuille, type Chemin } from './Feuille.tsx';
import { Message } from './Message.tsx';
import { calme } from './mouvement.ts';
import { enAge, enDate, enPoids, miseAJour, nombre, nomType, nPoulets } from './mots.ts';
import { Choix, Quantite, Raccourcis } from './Quantite.tsx';
import { Rang } from './Scene.tsx';
import { useTitre } from './titre.ts';
import { pageFiche } from '../../../partage/pages.ts';

/**
 * La barre « Commander 5 poulets » du téléphone. Elle vient dès que le client a choisi, et s'en va quand le vrai bouton est au-dessus du menu, ou déjà passé.
 * `choix` compte ses choix. Si la barre recouvre ce qu'il vient de toucher, la page monte un peu, seulement une fois ses appuis finis : rien ne bouge sous son doigt.
 */
function useBarre(choix: number) {
  const bouton = useRef<HTMLButtonElement>(null), barre = useRef<HTMLDivElement>(null), touche = useRef<Element | null>(null);
  const [dessous, setDessous] = useState(false);
  useEffect(() => {
    const voir = () => {
      const menu = document.querySelector('nav.bas')?.getBoundingClientRect(), b = bouton.current?.getBoundingClientRect();
      setDessous(Boolean(b && b.top >= (menu?.height ? menu.top : innerHeight)));
    };
    voir();
    addEventListener('scroll', voir, { passive: true });
    addEventListener('resize', voir);
    return () => { removeEventListener('scroll', voir); removeEventListener('resize', voir); };
  }, [choix]);
  const montree = choix > 0 && dessous;
  useEffect(() => {
    if (!montree) return;
    const minuteur = setTimeout(() => {
      const haut = barre.current?.getBoundingClientRect(), bas = touche.current?.getBoundingClientRect().bottom ?? 0;
      touche.current = null;
      if (haut?.height && bas > haut.top - 10) scrollBy({ top: bas - haut.top + 10, behavior: calme() ? 'instant' : 'smooth' });
    }, 600);
    return () => clearTimeout(minuteur);
  }, [choix, montree]);
  return { bouton, barre, touche, montree };
}

export function Fiche() {
  const { t } = useLangue();
  const { contenu, panne } = useContenu();
  const id = Number(useParams().id), groupe = contenu && regrouper(contenu.offres).find((g) => g.choix.some((c) => c.offres.some((o) => o.id === id)));
  if (!contenu) return panne ? <div className="band seule"><div className="wrap"><Attente /></div></div> : <div className="fiche attente"><div className="img" /><div className="d ombre"><Attente nombre={0} /><span className="trait" /><span className="trait court" /></div></div>;
  if (!groupe) return <Message texte={t('partie')} />;
  return <Offre key={groupe.cle} id={id} groupe={groupe} seuil={contenu.accueil.seuilAvance} />;
}

/** Le client choisit son poids ici. L'adresse suit : elle se partage et se recharge avec le bon poids. */
function Offre({ id, groupe, seuil }: { id: number; groupe: Groupe; seuil: number }) {
  const choisi = groupe.choix.find((c) => c.offres.some((x) => x.id === id))!, lot = choisi.offres.find((x) => x.id === id)!, o = { ...lot, stock: choisi.stock };
  const plusieurs = groupe.choix.length > 1, age = ages(choisi), aller = useNavigate();
  const { langue, t } = useLangue();
  const { ouvrir } = useFeuille(), mots = useType(o.typeId)?.mots;
  // Un poulet, ou le nombre déjà choisi dans la liste. Lu une seule fois : l'historique change quand le formulaire s'ouvre.
  const etat = useLocation().state as Chemin | null, [{ quantite: depart, occasion }] = useState({ quantite: etat?.quantite ?? 1, occasion: etat?.occasion ?? null });
  const [voulue, setVoulue] = useState(depart);
  const [pret, setPret] = useState(false);
  const [choix, setChoix] = useState(0);
  const { bouton, barre, touche, montree } = useBarre(choix);
  const partie = useRef<HTMLDivElement>(null), nombres = useRef<HTMLDivElement>(null), poids = useRef<HTMLDivElement>(null);
  const peser = (c: ChoixPoids) => { touche.current = poids.current; setChoix((x) => x + 1); if (c !== choisi) void aller(`/offre/${lotPour(c, quantite).id}`, { replace: true, state: etat }); };
  const choisir = (n: number) => { touche.current = nombres.current; setVoulue(n); setChoix((c) => c + 1); };
  const preparer = (p: boolean) => { touche.current = partie.current; setPret(p); setChoix((c) => c + 1); };
  // Le stock peut baisser pendant que la page est ouverte.
  const quantite = Math.min(voulue, Math.max(1, o.stock));
  const commander = () => ouvrir({ quoi: 'offre', offreId: lotPour(choisi, quantite).id, quantite, pretACuire: pret, occasion }), action = t(o.disponibleLe ? 'reserver' : 'commander');
  useTitre(nomType(o, langue), pageFiche(o.nomFr).titre);
  return (
    <>
      <Link className="retour" to="/poulets" state={{ occasion } satisfies Chemin}><Icone nom="avant" epaisseur={2.8} /><span>{t('retour')}</span></Link>
      <div className="fiche">
        <div className="img" style={{ background: fondPoulet(o.typeId, o.stock) }}><Image offre={o} /></div>
        <div className="d">
          <Rare typeId={o.typeId} />
          <h1>{nomType(o, langue)}</h1>
          {mots && <p className="mots-t">{mots}</p>}
          <p className="num stk">{o.stock ? <>{nombre(o.stock)} <small>{t(o.stock > 1 ? 'poulets' : 'poulet')}</small></> : <small>{t(o.disponibleLe ? 'complet' : 'epuise')}</small>}</p>
          {/* La date vraie de la dernière vérification du stock. */}
          <p className="maj">{miseAJour(o.stockVerifieLe, langue)}</p>
          {o.disponibleLe && <p className="arrive">{remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) })}{!o.stock && <>. {t('complet_p')}</>}</p>}
          {!plusieurs && !o.poids && <p className="poids-dem">{t('poids_dem')}</p>}
          <dl className="faits">
            {!plusieurs && o.poids && <div><dt>{t('poids')}</dt><dd>{enPoids(o.poids)}</dd></div>}
            <div><dt>{t('zone')}</dt><dd>{o.zone}</dd></div>
            <div><dt>{t('livr')}</dt><dd>{t('gratuite')}</dd></div>
          </dl>
          {(age || o.sexe) && <dl className="faits suite">
            {age && <div><dt>{t('age')}</dt><dd>{enAge(age, langue)}</dd></div>}
            {o.sexe && <div><dt>{t('sexe')}</dt><dd>{t(o.sexe === 'COQ' ? 'coqs' : 'poules')}</dd></div>}
          </dl>}
          {plusieurs && <div ref={poids}><span className="lab">{t('poids_quel')}</span><div className="choix poids-c" role="group" aria-label={t('poids_quel')}>{groupe.choix.map((c) => {
            const { poids: p, sexe } = c.offres[0]!, jumeau = groupe.choix.some((x) => x !== c && x.offres[0]!.sexe !== sexe && x.cle.split('|')[0] === c.cle.split('|')[0]);
            return <button type="button" key={c.cle} aria-pressed={c === choisi} onClick={() => peser(c)}>{p ? enPoids(p) : t('poids_dem')}{jumeau && sexe && `, ${t(sexe === 'COQ' ? 'coqs' : 'poules')}`}<small>{c.stock ? nPoulets(c.stock, langue) : t(o.disponibleLe ? 'complet' : 'epuise')}</small></button>;
          })}</div></div>}
          {o.stock > 0 && (
            <>
              <div ref={partie}><span className="lab">{t('comment')}</span><Choix quantite={quantite} pret={pret} changer={preparer} /></div>
              <div ref={nombres}>
              <label className="lab" htmlFor="q">{t('combien')}</label>
              <div className="champ" style={{ background: fondPoulet(o.typeId, o.stock) }}><Quantite id="q" valeur={quantite} changer={choisir} max={o.stock} /><Rang quantite={quantite} typeId={o.typeId} /></div>
              <Raccourcis nombres={[2, 5, 10, 25, 50].filter((n) => n <= o.stock)} choisir={choisir} />
              <div className={quantite >= seuil ? 'avance on' : 'avance'} aria-hidden={quantite < seuil}><div><p>{remplir(t('avance'), { seuil })}</p></div></div>
              </div>
              <p className="plus"><span>{remplir(t('plus_que'), { n: nombre(o.stock) })}</span> <button type="button" className="link" onClick={() => ouvrir({ quoi: 'libre', quantite: o.stock + 10, pretACuire: pret, typeId: o.typeId, occasion })}>{t('dem_b')}</button></p>
            </>
          )}
          <div className="agir">
            {o.stock > 0
              ? <button type="button" className="btn or" ref={bouton} onClick={commander}>{action}</button>
              : <button type="button" className="btn or" onClick={() => ouvrir({ quoi: 'prevenir', offreId: o.id })}>{t('prev')}</button>}
            {o.stock > 0 && <p>{t('sanscompte')}</p>}
          </div>
        </div>
      </div>
      {montree && o.stock > 0 && <div className="barre-c" ref={barre}><button type="button" onClick={commander}>{action} {nPoulets(quantite, langue)}<Icone nom="apres" epaisseur={2.8} /></button></div>}
    </>
  );
}
