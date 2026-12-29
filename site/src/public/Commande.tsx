import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { devinerRegion, jourDakar, messageClient, normaliserNumeroClient } from '../../../partage/metier.ts';
import type { CommandeCreee, GenreClient, NouvelleAttente, NouvelleCommande, Occasion, OffrePublique } from '../../../partage/modeles.ts';
import { GENRES, nomGenre, nomOccasion, remplir, type CleTexte } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { fondPoulet } from '../Poulet.tsx';
import { Icone, Relie } from './Dessins.tsx';
import { Image, Rare, resteDesPoulets, useType } from './Carte.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { useFeuille, type Demande } from './Feuille.tsx';
import { FilFormulaire } from './Fil.tsx';
import { Heure } from './Heure.tsx';
import { Lettre, TROU, TROU_LIEU, TROU_NUMERO } from './Lettre.tsx';
import { garder, lire, oublierEncours, type Client, type Encours } from './memoire.ts';
import { enDate, enEtat, enPoids, nombre, nomType, nPoulets } from './mots.ts';
import { Choix, GRAND, Quantite, Raccourcis } from './Quantite.tsx';
import { appeler, code } from './reseau.ts';

/** Ce qui reste affiché après l'envoi. Gardé dans l'historique : au retour de WhatsApp, le bouton est toujours là. */
type Fait = CommandeCreee | 'prevenu';
type Champ = 'nom' | 'telephone' | 'lieu' | 'date';
type Erreur = Extract<CleTexte, `err${string}`>;

// Seulement la région de Dakar, où Babacar livre gratuitement. Le client écrit ce qu'il veut.
const LIEUX = ['Almadies, Dakar', 'Plateau, Dakar', 'Mermoz, Dakar', 'Sacré-Cœur, Dakar', 'Médina, Dakar', 'Yoff, Dakar', 'Pikine', 'Guédiawaye', 'Rufisque', 'Keur Massar'];

/** Pour une demande sans offre choisie. Le champ accepte tous les nombres. */
const RACCOURCIS = [1, 2, 5, 10, 20];

export function Commande() {
  const { demande } = useFeuille();
  const { key } = useLocation();
  const fait = (useLocation().state as { fait?: Fait } | null)?.fait;
  // Un formulaire neuf à chaque ouverture ; l'enregistrement remplace l'entrée de l'historique sans repartir de zéro.
  return demande && <Fenetre large={demande.quoi !== 'prevenir'} fini={Boolean(fait)} titre={fait ? (fait === 'prevenu' ? 'f_note' : 'f_ok') : demande.quoi === 'prevenir' ? 'prev_h' : 'f_cmd'}>{fait ? <Merci fait={fait} /> : <Formulaire key={key} demande={demande} />}</Fenetre>;
}

/** `fini` : il ne reste qu'une phrase et un bouton, la fenêtre prend la hauteur de son contenu. */
function Fenetre({ titre, large, fini, children }: { large: boolean; fini: boolean; titre: CleTexte & ('f_ok' | 'f_note' | 'prev_h' | 'f_cmd'); children: ReactNode }) {
  const { t } = useLangue();
  const { fermer } = useFeuille();
  const boite = useRef<HTMLDialogElement>(null), corps = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = boite.current;
    b?.showModal();
    document.documentElement.style.overflow = 'hidden';
    // Fermer avant de disparaître : le téléphone remet le curseur sur le bouton qui avait ouvert la fenêtre.
    return () => { b?.close(); document.documentElement.style.overflow = ''; };
  }, []);
  useEffect(() => { corps.current?.scrollTo(0, 0); }, [titre]);
  return (
    <dialog className={`feuille${large ? ' large' : ''}${fini ? ' fini' : ''}`} ref={boite} aria-labelledby="f-titre" onCancel={(e) => { e.preventDefault(); fermer(); }} onPointerDown={(e) => { if (e.target === boite.current) fermer(); }}>
      <div className="corps" ref={corps}>
        <div className="ft"><h2 id="f-titre">{t(titre)}</h2><button type="button" aria-label={t('a_fermer')} onClick={fermer}><Icone nom="fermer" epaisseur={3} /></button></div>
        {children}
      </div>
    </dialog>
  );
}

function Merci({ fait }: { fait: Fait }) {
  const { t } = useLangue();
  const { fermer } = useFeuille();
  // La demande est enregistrée, mais seul le client peut envoyer le message : le site ne dit jamais qu'il est parti.
  if (fait === 'prevenu') return <div className="merci"><Relie vous={t('vous')} arrive /><p role="status">{t('ok_prev')}</p><button type="button" className="btn" onClick={fermer}>{t('a_fermer')}</button></div>;
  return (
    <div className="cote">
      <div className="merci">
        <Relie vous={t('vous')} />
        <p role="status"><b>{remplir(t('ok_ref'), { ref: fait.reference })}</b> {t('ok_p')}</p>
        <a className="btn" href={fait.lienWhatsApp} target="_blank" rel="noopener noreferrer">{t('ouvrir')}</a>
        <Heure />
      </div>
      <Lettre message={fait.message} neuf={fait.reference} />
    </div>
  );
}

function Formulaire({ demande }: { demande: Demande }) {
  const { langue, t } = useLangue();
  const { contenu, charger } = useContenu();
  const { pathname } = useLocation();
  const aller = useNavigate();
  const libre = demande.quoi === 'libre', prevenir = demande.quoi === 'prevenir';
  const [client, setClient] = useState<Client>(() => ({ nom: '', telephone: '', genre: 'PARTICULIER', lieu: '', date: '', ...lire('client') }));
  const [quantite, setQuantite] = useState(demande.quoi === 'prevenir' ? 1 : demande.quantite);
  const [pret, setPret] = useState(demande.quoi === 'prevenir' ? false : demande.pretACuire ?? false);
  const [typeId, setTypeId] = useState((demande.quoi === 'libre' && demande.typeId) || null);
  const [occasion, setOccasion] = useState<Occasion | null>((demande.quoi !== 'prevenir' && demande.occasion) || null);
  const [erreur, setErreur] = useState<Erreur | null>(null);
  // Ce qu'il reste à réserver, quand le serveur a refusé un nombre trop grand. 0 : l'arrivage est complet.
  const [reste, setReste] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  // La même demande, commencée puis fermée avant l'envoi : on la propose, le client décide.
  const cible = 'offreId' in demande ? demande.offreId : 0;
  const [deja, setDeja] = useState<Encours | null>(() => { const e = lire('encours') as Encours | null; return !prevenir && e?.cible === cible && Number.isInteger(e.quantite) && e.quantite > 0 && (e.quantite !== quantite || e.typeId !== typeId || e.pret !== pret || e.occasion !== occasion) ? e : null; });
  const motsDuType = useType(libre ? typeId : null)?.mots;
  const touche = useRef(false);
  useEffect(() => { if (touche.current && !prevenir) garder('encours', { cible, quantite, typeId, pret, occasion }); }, [prevenir, cible, quantite, typeId, pret, occasion]);
  const noter = () => { touche.current = true; setDeja(null); };
  const formulaire = useRef<HTMLFormElement>(null), piege = useRef<HTMLInputElement>(null);
  const dernier = useRef({ corps: '', cle: '' });

  const offre = 'offreId' in demande ? contenu?.offres.find((o) => o.id === demande.offreId) : undefined;
  if (!contenu) return <p role="status" className="recap">{t('charge')}</p>;
  // Sans offre choisie, le type est un choix du client. Un type retiré depuis redevient « Babacar me conseille ».
  const type = offre ?? contenu.accueil.types.find((x) => x.id === typeId);
  if (!libre && !offre) return <div className="merci"><p role="alert">{t('err_offre')}</p><Link className="btn" to="/poulets">{t('voir')}</Link><Ecrire className="link" /></div>;
  const seuil = contenu.accueil.seuilAvance;
  // Un arrivage ne dépasse jamais ce qu'il reste à réserver, même si le formulaire était ouvert avant, ou rouvert après un rechargement.
  const limite = !prevenir && offre?.disponibleLe ? reste ?? offre.stock : null, complet = limite === 0, trop = limite !== null && !complet && quantite > limite;
  // Refusé : le nombre se change juste au-dessus du message, là où le client regarde.
  const refait = !complet && (trop || reste !== null);
  const compter = (n: number) => { noter(); setQuantite(n); setErreur(null); if (limite !== null) setReste(limite); };
  const nombreVoulu = <div><label className="lab" htmlFor="f-q">{t('combien')}</label><Quantite id="f-q" valeur={quantite} changer={compter} grand={libre} {...(limite && { max: limite })} />{libre && <Raccourcis nombres={RACCOURCIS} choisir={compter} />}{libre && quantite >= GRAND && <p className="reunir">{t('dem_50')}</p>}</div>;
  const aDire = complet ? 'err_complet' : erreur ?? (trop ? 'err_reste' : null);

  // Mot pour mot ce que le serveur écrira : la même fonction, avec les mêmes valeurs. Seul le numéro de commande n'existe pas encore.
  const message = !prevenir && !complet && messageClient({ reference: TROU_NUMERO, quantite, type: type ? nomType(type, langue) : null, libre, pretACuire: pret, occasion: occasion && nomOccasion(occasion, langue), zone: offre?.zone ?? null, poids: offre?.poids ?? null, arrivage: offre?.disponibleLe ?? null,
    nom: client.nom.trim() || TROU, genre: nomGenre(client.genre, langue), telephone: normaliserNumeroClient(client.telephone) ?? (client.telephone.trim() || TROU), lieu: client.lieu.trim() || TROU_LIEU, region: devinerRegion(client.lieu), date: client.date || null, avance: quantite >= seuil }, langue);

  const reprendre = (e: Encours) => { noter(); setQuantite(e.quantite); setTypeId(e.typeId); setPret(e.pret); setOccasion(e.occasion); };
  const typeCommence = deja && (offre ?? contenu.accueil.types.find((x) => x.id === deja.typeId));
  const changer = (c: Partial<Client>) => { if (!deja && !prevenir) garder('encours', { cible, quantite, typeId, pret, occasion }); const n = { ...client, ...c }; setClient(n); garder('client', n); setErreur(null); };
  const refuser = (e: Erreur, champ: Champ) => { setErreur(e); (formulaire.current?.elements.namedItem(champ) as HTMLElement | null)?.focus(); };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    if (envoi) return;
    const nom = client.nom.trim(), lieu = client.lieu.trim(), manque = prevenir ? 'err_nom' : 'err';
    if (!nom) return refuser(manque, 'nom');
    if (!client.telephone.trim()) return refuser(manque, 'telephone');
    if (!normaliserNumeroClient(client.telephone)) return refuser('err_tel', 'telephone');
    if (!prevenir && !lieu) return refuser('err', 'lieu');
    if (!prevenir && client.date && client.date < jourDakar()) return refuser('err_date', 'date');
    setErreur(null);
    setEnvoi(true);
    const site = piege.current?.value ?? '';
    try {
      let r: Response;
      if (prevenir) r = await appeler(`/api/public/offres/${demande.offreId}/attentes`, { nom, telephone: client.telephone, langue, site } satisfies NouvelleAttente);
      else {
        const corps = { offreId: offre?.id ?? null, typeId: offre ? null : type ? typeId : null, quantite, pretACuire: pret, occasion, nom, telephone: client.telephone, genre: client.genre, lieu, dateSouhaitee: client.date || null, langue, site } satisfies Omit<NouvelleCommande, 'cle'>;
        // Le même envoi, refait après une coupure, garde son code : la commande n'est pas enregistrée deux fois.
        const texte = JSON.stringify(corps);
        if (dernier.current.corps !== texte) dernier.current = { corps: texte, cle: code() };
        r = await appeler('/api/public/commandes', { ...corps, cle: dernier.current.cle } satisfies NouvelleCommande);
      }
      if (!r.ok) {
        const refus = r.status === 409 && !prevenir ? (await r.json().catch(() => ({})) as { reste?: number }).reste : undefined;
        if (refus !== undefined) { setReste(refus); charger(); return; }
        setErreur(r.status === 429 ? 'err_trop' : r.status === 404 ? 'err_offre' : r.status === 409 ? 'err_retour' : 'err_envoi');
        if (r.status === 404 || r.status === 409) charger();
        return;
      }
      const fait: Fait = prevenir ? 'prevenu' : await r.json() as CommandeCreee;
      if (!prevenir) oublierEncours();
      if (!prevenir) garder('derniere', { offreId: offre?.id ?? null, typeId: offre ? offre.typeId : type ? typeId : null, nomFr: type?.nomFr ?? '', nomWo: type?.nomWo ?? '', zone: offre?.zone ?? '', quantite, pretACuire: pret });
      void aller(pathname, { replace: true, state: { demande, fait } });
      // Beaucoup de téléphones refusent cette ouverture automatique : le grand bouton reste affiché.
      if (fait !== 'prevenu') window.open(fait.lienWhatsApp, '_blank', 'noopener');
    } catch { setErreur('err_envoi'); } finally { setEnvoi(false); }
  };

  const faux = (c: Champ, ...e: Erreur[]) => (erreur && e.includes(erreur) && (erreur !== 'err' && erreur !== 'err_nom' || !client[c].trim()) ? true : undefined);
  return (
    <div className={prevenir ? undefined : 'cote'}>
      <div className="rempli">
        {libre ? !resteDesPoulets(contenu.offres) && <p className="recap">{t('dem_vide')}</p> : prevenir ? <><p className="recap">{t('prev_p')}</p><Recap offre={offre!} /></> : <Recap offre={offre!} quantite={quantite} pret={pret} />}
        {deja && <div className="deja"><p>{t('deja_h')} {typeCommence ? `${deja.quantite} × ${nomType(typeCommence, langue)}` : nPoulets(deja.quantite, langue)}, {enEtat(deja.quantite, deja.pret, langue).toLowerCase()}.</p><div><button type="button" className="oui" onClick={() => reprendre(deja)}>{t('deja_oui')}</button><button type="button" onClick={() => { oublierEncours(); setDeja(null); }}>{t('deja_non')}</button></div></div>}
        <form noValidate ref={formulaire} onSubmit={(e) => void envoyer(e)}>
          {libre && <div><span className="lab">{t('quel')}</span><div className="types" role="group" aria-label={t('quel')}><button type="button" aria-pressed={!type} onClick={() => { noter(); setTypeId(null); }}>{t('conseil')}</button>{contenu.accueil.types.map((x) => <button type="button" key={x.id} aria-pressed={type === x} onClick={() => { noter(); setTypeId(x.id); }}>{nomType(x, langue)}</button>)}</div>{motsDuType && <p className="mots-t">{motsDuType}</p>}</div>}
          {libre && <div><span className="lab">{t('comment')}</span><Choix quantite={quantite} pret={pret} changer={(p) => { noter(); setPret(p); }} /></div>}
          {(libre || (demande.quoi === 'offre' && demande.encore)) && !refait && nombreVoulu}
          {/* Choisie sur l'accueil. Facultative : une croix l'enlève. */}
          {occasion && <p className="occasion">{remplir(t('occ_f'), { occasion: nomOccasion(occasion, langue) })}<button type="button" aria-label={t('a_occ')} onClick={() => { noter(); setOccasion(null); }}><Icone nom="fermer" epaisseur={3} /></button></p>}
          <label><span>{t('nom')}</span><input name="nom" autoComplete="name" maxLength={120} value={client.nom} aria-invalid={faux('nom', 'err', 'err_nom')} onChange={(e) => changer({ nom: e.target.value })} /></label>
          <div className={prevenir ? undefined : 'deux'}>
            <label><span>{t('tel')}</span><input name="telephone" type="tel" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="77 000 00 00" value={client.telephone} aria-invalid={faux('telephone', 'err', 'err_nom', 'err_tel')} onChange={(e) => changer({ telephone: e.target.value })} /></label>
            {!prevenir && <label><span>{t('qui')}</span><select name="genre" value={client.genre} onChange={(e) => changer({ genre: e.target.value as GenreClient })}>{GENRES.map((g) => <option key={g} value={g}>{nomGenre(g, langue)}</option>)}</select></label>}
          </div>
          {!prevenir && (
            <div className="deux">
              <label><span>{t('lieu')}</span><input name="lieu" list="lieux" autoComplete="off" maxLength={160} value={client.lieu} aria-invalid={faux('lieu', 'err')} onChange={(e) => changer({ lieu: e.target.value })} /></label>
              <datalist id="lieux">{LIEUX.map((l) => <option key={l} value={l} />)}</datalist>
              <label><span>{t('date')}</span><input name="date" type="date" min={jourDakar()} value={client.date} aria-invalid={faux('date', 'err_date')} onChange={(e) => changer({ date: e.target.value })} /></label>
            </div>
          )}
          <div className="piege" aria-hidden="true"><input ref={piege} name="site" tabIndex={-1} autoComplete="off" defaultValue="" /></div>
          {!prevenir && client.lieu.trim() && <p className="frais">{t(devinerRegion(client.lieu) === 'DAKAR' ? 'fr_dk' : 'fr_reg')}</p>}
          {!prevenir && quantite >= seuil && <p className="moitie">{remplir(t('avance'), { seuil })}</p>}
          {refait && nombreVoulu}
          <div role="alert">{aDire && <p className="err">{remplir(t(aDire), { n: nombre(limite ?? 0) })}</p>}{erreur === 'err_trop' && <Ecrire className="btn" />}</div>
          {complet ? <Link className="btn" to="/poulets">{t('voir')}</Link> : <button className="btn or envoyer" disabled={envoi || trop}>{t(envoi ? 'envoi' : prevenir ? 'prev' : 'cmd_wa')}</button>}
          <Link className="link vp-lien" to="/confidentialite">{t('vp_lien')}</Link>
        </form>
        {!complet && <FilFormulaire formulaire={formulaire} faits={[['nom', Boolean(client.nom.trim())], ['telephone', Boolean(normaliserNumeroClient(client.telephone))], ...(prevenir ? [] : [['lieu', Boolean(client.lieu.trim())] as const])]} />}
      </div>
      {message && <Lettre message={message} />}
    </div>
  );
}

/** Ce que le client a choisi, comme une ligne de la liste : l'image, le type, le nombre en grand. Sans `quantite` : le poulet attendu. */
function Recap({ offre: o, quantite, pret }: { offre: OffrePublique; quantite?: number; pret?: boolean }) {
  const { langue, t } = useLangue(), mots = useType(o.typeId)?.mots;
  return (
    <div className="choisi">
      <span className="img" style={{ background: fondPoulet(o.typeId, 1) }}><Image offre={o} mention={false} /></span>
      <p><Rare typeId={o.typeId} /><b>{nomType(o, langue)}</b>{quantite !== undefined && <span>{enEtat(quantite, pret ?? false, langue)}</span>}<span>{o.poids ? enPoids(o.poids) : t('poids_dem')}</span><span>{o.zone}</span>{o.disponibleLe && <span>{remplir(t('pret_le'), { date: enDate(o.disponibleLe, langue) })}</span>}</p>
      {quantite !== undefined && <p className="combien"><span className="num">{nombre(quantite)}</span><span>{t(quantite > 1 ? 'poulets' : 'poulet')}</span></p>}
      {mots && <p className="mots-t">{mots}</p>}
    </div>
  );
}
