import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { jourDakar } from '../../../partage/metier.ts';
import type { ChangementBabacar, Fait, SurBabacar } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { borner, CADRES, depart, visible, ZOOM_MAX, type Place, type Vue } from './cadrage.ts';
import { phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { accord } from './mots.ts';
import { envoyerPhoto, ILLISIBLE, reduire } from './Photo.tsx';
import { Tiroir } from './Tiroir.tsx';

const PHOTOS: [Place, string, string][] = [['photoUrl', 'Votre visage', 'La grande photo de l’accueil'], ['photoTravailUrl', 'Au travail', 'Vous, pendant votre travail'], ['photoLivraisonUrl', 'En livraison', 'Près de votre véhicule, par exemple']];
const RAPPEL = 'Aucun éleveur ne doit être reconnaissable.';
const enregistrer = (c: ChangementBabacar): Promise<Fait> => appeler<Fait>('/espace/babacar', 'PATCH', c);

/** Ce que les clients voient de Babacar : ses trois photos, son message vocal et ses années de travail. */
export function SurLeSite() {
  const { donnees, faire, dire } = useDonnees();
  const { valeur: b, panne } = useLecture<SurBabacar>('/espace/babacar');
  const [ouvert, setOuvert] = useState<Place | 'vocal' | null>(null);
  if (!b) return panne ? <p className="note" role="alert">{panne}</p> : null;
  const fermer = () => setOuvert(null), pret = Boolean(donnees?.photos), an = Number(jourDakar().slice(0, 4));
  const changer = (phrase: string, c: ChangementBabacar) => { faire(phrase, () => enregistrer(c)).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <>
      <h2>Vous, sur le site</h2>
      {!pret && <p className="note haut">Pour ajouter vos photos ou un autre message, il manque le service qui les garde (Cloudinary). Demandez à Fallou de le brancher : ça se fait une seule fois. Les boutons « Ajouter » et « Changer » apparaîtront ici.</p>}
      <div className="bloc">
        {PHOTOS.map(([place, nom, aide]) => (
          <div className="regl vous" key={place}>
            {b[place] && <img src={b[place]} alt="" style={{ aspectRatio: CADRES[place] }} />}
            <span><b>{nom}</b><small>{b[place] ? 'Sur le site' : aide}</small></span>
            {(pret || b[place]) && <span className="act">{b[place] && <button type="button" aria-label={`Retirer la photo : ${nom}`} onClick={() => changer('Photo retirée du site', { [place]: null })}>Retirer</button>}
              {pret && <button type="button" aria-label={`${b[place] ? 'Changer' : 'Ajouter'} la photo : ${nom}`} onClick={() => setOuvert(place)}>{b[place] ? 'Changer' : 'Ajouter'}</button>}</span>}
          </div>
        ))}
        <div className="regl">
          <span><b>Message vocal</b><small>{b.vocal ? b.vocal.texteWo ? 'Sur le site, avec son texte' : 'Sur le site. Il manque ses mots en wolof.' : 'En wolof, une minute au maximum'}</small></span>
          {(pret || b.vocal) && <span className="act">{b.vocal && <button type="button" aria-label="Retirer le message vocal" onClick={() => changer('Message retiré du site', { vocal: null })}>Retirer</button>}
            {pret && <button type="button" aria-label={b.vocal ? 'Changer le message vocal' : 'Ajouter le message vocal'} onClick={() => setOuvert('vocal')}>{b.vocal ? 'Changer' : 'Ajouter'}</button>}</span>}
        </div>
        <label className="regl"><span><b>Année de vos débuts</b><small>{b.depuis ? `Le site dit : ${an - b.depuis} ${accord(an - b.depuis, 'an')} d’expérience` : 'Tant qu’elle manque, le site ne dit pas votre expérience'}</small></span>
          <select value={b.depuis ?? ''} onChange={(e) => changer('Changé sur le site', { depuis: e.target.value ? Number(e.target.value) : null })}><option value="">Pas choisie</option>{Array.from({ length: 50 }, (_, i) => an - 1 - i).map((a) => <option key={a}>{a}</option>)}</select></label>
      </div>
      {ouvert === 'vocal' ? <Vocal actuel={b.vocal} fermer={fermer} /> : ouvert && <Photo key={ouvert} place={ouvert} fermer={fermer} />}
    </>
  );
}

const Rappel = () => <p className="avertit">{RAPPEL}</p>;

function Photo({ place, fermer }: { place: Place; fermer: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer);
  const [choisie, setChoisie] = useState<{ url: string; image: HTMLImageElement } | null>(null);
  const [vue, setVue] = useState<Vue>(() => depart(place, CADRES[place]));
  const url = useRef<string | null>(null);
  const envoyee = useRef<{ vue: Vue; adresse: string } | null>(null); // déjà partie : un deuxième essai ne la renvoie pas
  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current); }, []);
  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    setErreur('');
    try {
      const u = URL.createObjectURL(await reduire(fichier, 2400)), image = new Image();
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = image.src = u;
      await image.decode();
      envoyee.current = null;
      setVue(depart(place, image.naturalWidth / image.naturalHeight)); setChoisie({ url: u, image });
    } catch { setErreur(ILLISIBLE); }
  };
  const publier = () => void envoyer(async () => {
    const { image } = choisie!;
    let adresse = envoyee.current?.vue === vue ? envoyee.current.adresse : null;
    if (!adresse) { adresse = await envoyerPhoto(await couper(image, CADRES[place], vue)); envoyee.current = { vue, adresse }; }
    await faire('Photo mise sur le site', () => enregistrer({ [place]: adresse }));
  });
  return (
    <Tiroir titre={PHOTOS.find(([p]) => p === place)![1]} fermer={fermer}>
      {choisie ? <Cadreur image={choisie.image} url={choisie.url} cadre={CADRES[place]} vue={vue} changer={setVue} /> : <p>Vous verrez la photo avant de la publier.</p>}
      {choisie ? <Rappel /> : null}
      <p className="err" role="alert">{erreur}</p>
      {choisie && <button type="button" className="btn or" disabled={envoi} onClick={publier}>{envoi ? 'Envoi de la photo…' : 'Mettre sur le site'}</button>}
      <label className={choisie ? 'autre' : 'photo'}><b>{choisie ? 'Choisir une autre photo' : 'Choisir une photo'}</b><input type="file" accept="image/jpeg,image/png,image/webp" disabled={envoi} onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = ''; }} /></label>
    </Tiroir>
  );
}

/** La partie choisie, à la taille utile pour le site. */
function couper(image: HTMLImageElement, cadre: number, v: Vue): Promise<Blob> {
  const w = image.naturalWidth, h = image.naturalHeight, part = visible(w / h, cadre, v.zoom), l = part.l * w, toile = document.createElement('canvas');
  toile.width = Math.max(1, Math.round(Math.min(1200, l)));
  toile.height = Math.max(1, Math.round(toile.width / cadre));
  toile.getContext('2d')!.drawImage(image, v.x * w - l / 2, (v.y - part.h / 2) * h, l, part.h * h, 0, 0, toile.width, toile.height);
  return new Promise((ok, non) => { toile.toBlob((b) => { if (b) ok(b); else non(new Error(ILLISIBLE)); }, 'image/jpeg', 0.92); });
}

/** Le cadre montre exactement ce qui sera sur le site. On glisse la photo du doigt, on l'agrandit avec la barre. */
function Cadreur({ image, url, cadre, vue, changer }: { image: HTMLImageElement; url: string; cadre: number; vue: Vue; changer: (v: Vue) => void }) {
  const forme = image.naturalWidth / image.naturalHeight, { l, h } = visible(forme, cadre, vue.zoom);
  const prise = useRef<{ x: number; y: number; vue: Vue } | null>(null);
  const aller = (v: Vue) => changer(borner(v, forme, cadre));
  const glisser = (e: PointerEvent<HTMLDivElement>) => {
    const p = prise.current, b = e.currentTarget.getBoundingClientRect();
    if (p) aller({ ...p.vue, x: p.vue.x - ((e.clientX - p.x) / b.width) * l, y: p.vue.y - ((e.clientY - p.y) / b.height) * h });
  };
  return (
    <>
      <div className="cadreur" style={{ aspectRatio: cadre }} role="group" aria-label="Photo à placer. Les flèches du clavier la déplacent." tabIndex={0}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); prise.current = { x: e.clientX, y: e.clientY, vue }; }} onPointerMove={glisser} onPointerUp={() => { prise.current = null; }} onPointerCancel={() => { prise.current = null; }}
        onKeyDown={(e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); aller({ ...vue, x: vue.x + d[0]! * l * 0.05, y: vue.y + d[1]! * h * 0.05 }); } }}>
        <img src={url} alt="Aperçu de la photo" draggable={false} style={{ width: `${100 / l}%`, height: `${100 / h}%`, left: `${((l / 2 - vue.x) / l) * 100}%`, top: `${((h / 2 - vue.y) / h) * 100}%` }} />
      </div>
      <label className="zoom">Agrandir<input type="range" min={1} max={ZOOM_MAX} step={0.05} value={vue.zoom} onChange={(e) => aller({ ...vue, zoom: Number(e.target.value) })} /></label>
      <p className="note">Glissez la photo pour la placer. Les clients verront ce qui est dans le cadre.</p>
    </>
  );
}

const DUREE_MAX = 60;
/** La durée, si ce téléphone sait lire ce fichier. Sinon null : le serveur la contrôle de toute façon. */
const duree = (fichier: File): Promise<number | null> => new Promise((ok) => {
  const son = new Audio(), url = URL.createObjectURL(fichier), finir = (d: number | null) => { clearTimeout(m); URL.revokeObjectURL(url); ok(d); }, m = setTimeout(() => finir(null), 4000);
  son.preload = 'metadata';
  son.onloadedmetadata = () => finir(Number.isFinite(son.duration) ? son.duration : null);
  son.onerror = () => finir(null);
  son.src = url;
});

function Vocal({ actuel, fermer }: { actuel: SurBabacar['vocal']; fermer: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, 'vocal');
  const [url, setUrl] = useState(actuel?.url ?? null);
  const [ecoute, setEcoute] = useState(Boolean(actuel));
  const [prepare, setPrepare] = useState(false);
  const [textes, setTextes] = useState({ fr: actuel?.texteFr ?? '', wo: actuel?.texteWo ?? '' });
  const choisir = async (fichier: File | undefined) => {
    if (!fichier) return;
    setErreur(''); setPrepare(true);
    try {
      const d = await duree(fichier);
      if (d !== null && Math.floor(d) > DUREE_MAX) { setErreur(`Ce message dure ${Math.floor(d)} secondes. Une minute au maximum.`); return; }
      // Les téléphones donnent des noms très différents au même son : le serveur regarde le fichier lui-même.
      const r = await appeler<{ vocalUrl: string }>('/espace/vocal', 'POST', new Blob([fichier], { type: 'application/octet-stream' }));
      setUrl(r.vocalUrl); setEcoute(false);
    } catch (e) { setErreur(phraseErreur(e)); } finally { setPrepare(false); }
  };
  const publier = () => {
    if (!textes.fr.trim() || !textes.wo.trim()) { setErreur('Écrivez ce que vous dites, en français et en wolof.'); return; }
    void envoyer(() => faire('Message mis sur le site', () => enregistrer({ vocal: { url: url!, texteFr: textes.fr.trim(), texteWo: textes.wo.trim() } })));
  };
  return (
    <Tiroir titre="Message vocal" fermer={fermer}>
      <p>Un vocal WhatsApp ou un enregistrement du téléphone. Une minute au maximum.</p>
      {url && <audio className="ecoute" key={url} src={url} controls preload="none" onPlay={() => setEcoute(true)} onError={() => setErreur('Le message ne se lit pas encore. Attendez un peu, puis réessayez.')} />}
      <label className={url ? 'autre' : 'photo petit'}><b>{prepare ? 'Préparation du message…' : url ? 'Choisir un autre message' : 'Choisir un message'}</b>
        <input type="file" accept="audio/*,.opus,.ogg,.oga,.m4a,.mp3,.aac,.amr,.3gp,.qta" disabled={prepare || envoi} onChange={(e) => { void choisir(e.target.files?.[0]); e.target.value = ''; }} /></label>
      {url && (
        <Formulaire cle="vocal" onSubmit={(e) => { e.preventDefault(); publier(); }}>
          <p>Écrivez la même chose, pour ceux qui ne peuvent pas écouter.</p>
          {([['fr', 'En français'], ['wo', 'En wolof']] as const).map(([l, nom]) => <label key={l}>{nom}<textarea name={l} maxLength={600} value={textes[l]} onChange={(e) => { setTextes({ ...textes, [l]: e.target.value }); setErreur(''); }} /></label>)}
          <Rappel />
          <p className="err" role="alert">{erreur}</p>
          <button className="btn or" disabled={!ecoute || envoi || prepare}>{envoi ? 'Un instant…' : ecoute ? 'Mettre sur le site' : 'Écoutez-le d’abord'}</button>
        </Formulaire>
      )}
      {!url && <p className="err" role="alert">{erreur}</p>}
    </Tiroir>
  );
}
