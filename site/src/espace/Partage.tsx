import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { OffreEspace } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { COQ, CRETE } from '../public/Dessins.tsx';
import { dessinerAffiche, dessinerCarte, direAffiche, motsAffiche, siteEcrit, texteAffiche } from './affiche.ts';
import { useDonnees } from './Donnees.tsx';
import { Tiroir } from './Tiroir.tsx';

const LOGO = { corps: COQ, crete: CRETE };
export const ATTENDRE = 'Attendez l’adresse du site avant d’imprimer beaucoup de cartes.';

/** Prépare une image, la montre, puis propose de la partager ou de l'enregistrer. Elle est prête avant l'appui : le téléphone refuse un partage qui se fait attendre.
 * `texte` part avec l'image quand le téléphone sait le faire. Sinon, un bouton le copie. */
function UneImage({ dessiner, nom, dit, forme, texte, children }: { dessiner: () => Promise<Blob>; nom: string; dit: string; forme: string; texte?: string; children?: (url: string) => ReactNode }) {
  const { dire } = useDonnees();
  const [image, setImage] = useState<{ url: string; fichier: File } | null>(null);
  const [panne, setPanne] = useState(false);
  const [parti, setParti] = useState(false);
  const preparer = useEffectEvent(dessiner);
  useEffect(() => {
    let url = '', actuel = true;
    preparer().then((b) => { if (!actuel) return; url = URL.createObjectURL(b); setImage({ url, fichier: new File([b], nom, { type: b.type }) }); }).catch(() => { if (actuel) setPanne(true); });
    return () => { actuel = false; if (url) URL.revokeObjectURL(url); };
  }, [nom]);
  if (panne) return <p className="err" role="alert">L’image n’a pas pu être préparée. Fermez, puis réessayez.</p>;
  const seule = image && { files: [image.fichier] }, ensemble = seule && texte ? { ...seule, text: texte } : null;
  const avecTexte = Boolean(ensemble && navigator.canShare?.(ensemble)), partager = avecTexte ? ensemble : seule && navigator.canShare?.(seule) ? seule : null;
  const copier = async () => { try { await navigator.clipboard.writeText(texte!); dire('Texte copié. Collez-le sous l’image.'); } catch { dire('Le texte n’a pas pu être copié. Appuyez longtemps dessus pour le copier.'); } };
  return (
    <>
      <div className="image" style={{ aspectRatio: forme }} aria-busy={!image}>{image && <img src={image.url} alt={dit} />}</div>
      {partager && <button type="button" className="btn or" onClick={() => { navigator.share(partager).then(() => setParti(true)).catch((e: unknown) => { if ((e as Error).name !== 'AbortError') dire('Le partage n’a pas marché. Enregistrez l’image, puis envoyez-la.'); }); }}>Partager</button>}
      {image && <a className={partager ? 'btn clair' : 'btn or'} href={image.url} download={nom}>Enregistrer l’image</a>}
      {/* Certaines applications ne gardent que l'image, sans le dire : le bouton revient donc après un partage. */}
      {image && texte && <><p className="texte">{texte}</p>{(!avecTexte || parti) && <><button type="button" className="btn clair" onClick={() => void copier()}>Copier le texte</button>{parti && avecTexte && <p className="note">Si le texte n’est pas arrivé avec l’image, copiez-le ici.</p>}</>}</>}
      {image && children?.(image.url)}
    </>
  );
}

export function PartagerOffre({ offre: o, fermer }: { offre: OffreEspace; fermer: () => void }) {
  const { donnees } = useDonnees();
  const cadre = useRef<HTMLSpanElement>(null);
  const [mots] = useState(() => motsAffiche(o)); // l'image garde le stock du moment où elle a été faite
  const [sansPhoto, setSansPhoto] = useState(false);
  const dessiner = async () => {
    const r = await dessinerAffiche({ mots, photoUrl: o.photoUrl, fond: fondPoulet(o.typeId, 1), dessin: cadre.current!.querySelector('svg')!, numero: donnees!.reglages.whatsapp, coq: LOGO });
    setSansPhoto(r.sansPhoto);
    return r.image;
  };
  return (
    <Tiroir titre="Partager cette offre" fermer={fermer}>
      <span hidden ref={cadre}><Poulet typeId={o.typeId} /></span>
      <p>Pour votre statut WhatsApp. L’image et son texte ne disent ni prix ni éleveur.</p>
      <UneImage dessiner={dessiner} nom={`volaille-link-${o.id}.jpg`} dit={direAffiche(mots)} forme="4/5" texte={texteAffiche(mots, donnees!.reglages.whatsapp, o.id, donnees!.reglages.adresseSite)} />
      {sansPhoto && <p className="note">La photo n’a pas pu être lue. L’image montre le dessin à la place.</p>}
      <p className="note">Le stock change vite : refaites l’image avant chaque partage.</p>
    </Tiroir>
  );
}

/** Dix cartes sur une feuille A4. Hors de l'impression, la feuille est cachée. */
function Planche({ url }: { url: string }) {
  useEffect(() => { document.body.classList.add('imprime'); return () => document.body.classList.remove('imprime'); }, []);
  return createPortal(<div className="planche" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <img key={i} src={url} alt="" />)}</div>, document.body);
}

export function CarteAImprimer({ numero, site, fermer }: { numero: string; site: string | null; fermer: () => void }) {
  return (
    <Tiroir titre="Votre carte" fermer={fermer}>
      <p>{site ? 'Le client scanne le code : le site s’ouvre, avec les poulets disponibles.' : 'Le client scanne le code : une discussion WhatsApp s’ouvre avec vous.'}</p>
      <UneImage dessiner={() => dessinerCarte(numero, site, LOGO)} nom="carte-volaille-link.png" dit={`Carte Volaille Link. Poulets vivants ou prêts à cuire. Babacar, l’expert du marché. ${numero}. ${site ? `${siteEcrit(site)}. Un code à scanner ouvre le site.` : 'Un code à scanner ouvre WhatsApp.'}`} forme="1004/650">
        {(url) => <><Planche url={url} />{!site && <p className="avertit">{ATTENDRE}</p>}<button type="button" className="btn" onClick={() => window.print()}>Imprimer 10 cartes</button></>}
      </UneImage>
      <p className="note">Une feuille A4 donne 10 cartes de 85 × 55 mm. À l’impression, choisissez « Taille réelle » ou « 100 % ». Si vous changez de numéro WhatsApp, refaites vos cartes.</p>
    </Tiroir>
  );
}
