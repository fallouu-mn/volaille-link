import type pg from 'pg';
import { unParUn, type Base } from './base.ts';
import { supprimerFichier, type Cloudinary, type GenreFichier } from './photos.ts';
import { Refus } from './refus.ts';

/** À appeler dans la transaction qui publie : le fichier est à nous, et il n'attend pas d'être supprimé. */
export async function publier(c: pg.PoolClient, url: string): Promise<void> {
  const nom = /\/([\w-]+)\.\w+$/.exec(url)?.[1];
  const { rowCount } = await c.query('UPDATE fichier SET utilise_le = coalesce(utilise_le, now()) WHERE nom = $1 AND condamne_le IS NULL', [nom]);
  if (!rowCount) throw new Refus(409, 'Ce fichier n’est plus disponible. Choisissez-le de nouveau.');
}

/**
 * Supprime de Cloudinary ce qui ne sert plus : remplacé, retiré, ou choisi il y a deux heures sans être publié.
 * Tant que « Annuler » est possible, l'ancien fichier reste. Renvoie combien n'ont pas pu partir : ils seront réessayés.
 */
export async function faireLeMenage(base: Base, cloudinary: Cloudinary): Promise<{ supprimes: number; restes: number }> {
  // Un changement à la fois : personne ne publie un fichier pendant qu'on décide de l'enlever.
  const partis = await unParUn(base, async (c) => {
    await c.query(`UPDATE fichier f SET condamne_le = now() WHERE condamne_le IS NULL AND (utilise_le IS NOT NULL OR envoye_le < now() - interval '2 hours')
      AND NOT EXISTS (SELECT 1 FROM offre o WHERE position(f.nom IN o.photo_url) > 0)
      AND NOT EXISTS (SELECT 1 FROM type_poulet t WHERE position(f.nom IN t.photo_url) > 0)
      AND NOT EXISTS (SELECT 1 FROM reglage r WHERE position(f.nom IN concat_ws(' ', r.babacar_photo_url, r.babacar_travail_url, r.babacar_livraison_url, r.vocal_url)) > 0)
      AND NOT EXISTS (SELECT 1 FROM action_annulable a WHERE a.annulee_le IS NULL AND a.faite_le > now() - interval '1 minute' AND position(f.nom IN a.avant::text || a.apres::text) > 0)`);
    return (await c.query<{ nom: string; genre: GenreFichier }>('SELECT nom, genre FROM fichier WHERE condamne_le IS NOT NULL ORDER BY condamne_le LIMIT 50')).rows;
  });
  let supprimes = 0;
  for (const f of partis) if (await supprimerFichier(cloudinary, f.genre, f.nom)) { await base.query('DELETE FROM fichier WHERE nom = $1', [f.nom]); supprimes++; }
  return { supprimes, restes: partis.length - supprimes };
}

/** Le ménage passe quand Babacar s'arrête de changer des choses, et au démarrage du serveur. Pas de tournée régulière : elle garderait la base éveillée pour rien. */
export function prevoirMenage(base: Base, cloudinary: Cloudinary | null, delai = 90_000): { bientot: () => void; arreter: () => void } {
  let minuteur: NodeJS.Timeout | undefined;
  const bientot = (): void => {
    if (!cloudinary) return;
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      faireLeMenage(base, cloudinary).then(({ restes }) => { if (restes) console.error(`${restes} fichier(s) à supprimer de Cloudinary au prochain passage`); })
        .catch((e: Error) => console.error('Ménage des fichiers impossible :', e.message));
    }, delai).unref();
  };
  return { bientot, arreter: () => clearTimeout(minuteur) };
}
