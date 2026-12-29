import { useEffect, useState } from 'react';
import { appeler } from './api.ts';
import { useDonnees } from './Donnees.tsx';

export const ILLISIBLE = 'Cette image ne s’ouvre pas. Essayez une photo JPEG ou PNG.';

/** Réduit la photo sur le téléphone, pour un envoi rapide. Le serveur la contrôle et la nettoie de toute façon. */
export async function reduire(fichier: File, cote = 1600): Promise<Blob> {
  const image = await createImageBitmap(fichier).catch(() => { throw new Error(ILLISIBLE); });
  const r = Math.min(1, cote / Math.max(image.width, image.height));
  const toile = document.createElement('canvas');
  toile.width = Math.max(1, Math.round(image.width * r));
  toile.height = Math.max(1, Math.round(image.height * r));
  const dessin = toile.getContext('2d')!;
  dessin.fillStyle = '#fff'; // le JPEG n'a pas de transparence : sans ça, le fond deviendrait noir
  dessin.fillRect(0, 0, toile.width, toile.height);
  dessin.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  return new Promise((ok, non) => { toile.toBlob((b) => { if (b) ok(b); else non(new Error(ILLISIBLE)); }, 'image/jpeg', 0.88); });
}

/** Envoie la photo choisie et renvoie son adresse. */
export const envoyerPhoto = async (photo: Blob): Promise<string> => (await appeler<{ photoUrl: string }>('/espace/photos', 'POST', photo)).photoUrl;

export function ChampPhoto({ actuelle = null, depart = null, choisir, refuser }: { actuelle?: string | null; /** Déjà choisie avant que le champ ne se referme. */ depart?: Blob | null; choisir: (photo: Blob) => void; refuser: (phrase: string) => void }) {
  const { donnees } = useDonnees();
  const [apercu, setApercu] = useState<string | null>(() => depart && URL.createObjectURL(depart));
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);
  if (!donnees?.photos) return <p className="photo sans">Les photos seront bientôt disponibles</p>;
  const image = apercu ?? actuelle;
  return (
    <label className="photo">
      <span><b>{image ? 'Changer la photo' : 'Ajouter une photo'}</b><br />Sans adresse ni éleveur reconnaissable</span>
      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
        const fichier = e.target.files?.[0];
        if (fichier) reduire(fichier).then((b) => { setApercu(URL.createObjectURL(b)); choisir(b); }).catch((x: Error) => refuser(x.message));
      }} />
      {image && <img src={image} alt="" />}
    </label>
  );
}
