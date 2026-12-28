import { useEffect, useState } from 'react';

export type Ciel = 'matin' | 'jour' | 'soir' | 'nuit';
export const CIELS: readonly Ciel[] = ['matin', 'jour', 'soir', 'nuit'];

/** Le lever et le coucher du soleil à Dakar ce jour-là, en heures. Calcul simple d'après la saison, juste à un quart d'heure près. */
export function soleilDakar(quand: Date): { lever: number; coucher: number } {
  const jour = (Date.UTC(quand.getUTCFullYear(), quand.getUTCMonth(), quand.getUTCDate()) - Date.UTC(quand.getUTCFullYear(), 0, 0)) / 86_400_000, rad = Math.PI / 180;
  const penche = -23.44 * Math.cos((2 * Math.PI * (jour + 10)) / 365), demi = Math.acos(-Math.tan(14.7 * rad) * Math.tan(penche * rad)) / rad / 15, midi = 12 + 17.45 / 15;
  return { lever: midi - demi, coucher: midi + demi };
}

/** Le ciel de l'accueil. L'heure de Dakar est l'heure universelle, où que soit le client. */
export function cielDe(quand: Date): Ciel {
  const h = quand.getUTCHours() + quand.getUTCMinutes() / 60, { lever, coucher } = soleilDakar(quand);
  if (h < lever - 0.6 || h >= coucher + 0.6) return 'nuit';
  return h < lever + 2.5 ? 'matin' : h < coucher - 1.5 ? 'jour' : 'soir';
}

/** Pendant le développement seulement, « ?ciel=nuit » montre un moment choisi. Le site en ligne ne connaît pas cette adresse. */
const voulu = (): Ciel | undefined => (__ESSAI__ && typeof location === 'object' ? CIELS.find((c) => c === new URLSearchParams(location.search).get('ciel')) : undefined);

export function useCiel(): Ciel {
  const [ciel, setCiel] = useState<Ciel>(() => voulu() ?? cielDe(new Date()));
  useEffect(() => { const m = setInterval(() => setCiel(voulu() ?? cielDe(new Date())), 60_000); return () => clearInterval(m); }, []);
  return ciel;
}
