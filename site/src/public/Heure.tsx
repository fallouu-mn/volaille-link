import { useEffect, useState } from 'react';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { useContenu } from './Donnees.tsx';
import { enHeure, repond, touteHeure } from './mots.ts';

/** Les heures de réponse de Babacar, avec un point vert quand il est là. */
export function Heure() {
  const { t, langue } = useLangue();
  const { contenu } = useContenu();
  const [, regarder] = useState(0);
  // Une page laissée ouverte change d'elle-même à 8 h et à minuit.
  useEffect(() => { const i = setInterval(() => regarder((n) => n + 1), 30_000); return () => clearInterval(i); }, []);
  if (!contenu) return null;
  const { heureDebut: a, heureFin: b } = contenu.accueil, la = repond(contenu.accueil);
  return <p className={la ? 'heure la' : 'heure'}>{remplir(t(touteHeure(contenu.accueil) ? 'h_tout' : la ? 'h_la' : 'h_non'), { a: enHeure(a, langue), b: enHeure(b, langue) })}</p>;
}
