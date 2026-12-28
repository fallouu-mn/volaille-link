// La vraie carte. Ce fichier et la bibliothèque sont à part : ils se chargent seulement près de la section, voir `CarteLivraison.tsx`.
import 'maplibre-gl/dist/maplibre-gl.css';
import { Map as Carte, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import travailleur from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { cadre, lieu, style, type Region } from './fond.ts';

export type Vue = 'pays' | 'dakar';
export interface Geo {
  viser: (vue: Vue) => void; entrer: () => void;
  /** Où tombe un point du dessin, en pixels dans la boîte. `surBouge` prévient quand la carte bouge. */
  ou: (point: readonly [number, number]) => [number, number]; surBouge: (f: () => void) => () => void;
}
interface Choix { regions: Region[]; mots: Record<'nom' | 'plus' | 'moins' | 'doigts' | 'molette', string>; surVue: (vue: Vue | null) => void; arret: AbortSignal }

setWorkerUrl(travailleur);

/** Pose la carte dans la boîte. Répond quand elle est entièrement dessinée ; échoue au premier problème avant ça. */
export function ouvrir(boite: HTMLElement, { regions, mots, surVue, arret }: Choix): Promise<Geo> {
  return new Promise((ok, non) => {
    if (arret.aborted) { non(arret.reason); return; }
    const cadres = { pays: cadre(regions), dakar: cadre(regions.filter((r) => r.n === 'Dakar')) };
    // En haut, la place des boutons.
    const marges = { padding: { top: 70, bottom: 40, left: 32, right: 16 } };
    let vue: Vue | null = 'pays';
    const c = new Carte({
      container: boite, style: style(regions), bounds: cadres.pays, fitBoundsOptions: marges,
      // Ni trop loin du Sénégal, ni plus près que les quartiers.
      maxBounds: [[-25, 7], [-4, 22]], maxZoom: 14, renderWorldCopies: false, attributionControl: false,
      // Un doigt ou la molette font défiler la page. Deux doigts, ou Ctrl et la molette, bougent la carte.
      cooperativeGestures: true, dragRotate: false, touchPitch: false, pitchWithRotate: false,
      locale: { 'Map.Title': mots.nom, 'NavigationControl.ZoomIn': mots.plus, 'NavigationControl.ZoomOut': mots.moins, 'CooperativeGesturesHandler.MobileHelpText': mots.doigts, 'CooperativeGesturesHandler.WindowsHelpText': mots.molette, 'CooperativeGesturesHandler.MacHelpText': mots.molette.replace('Ctrl', '⌘') },
    });
    arret.addEventListener('abort', () => { c.remove(); non(arret.reason); }, { once: true });
    c.touchZoomRotate.disableRotation();
    c.keyboard.disableRotation();
    c.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    // Un mouvement qui ne vient pas de `viser` vient du client : plus aucun des deux boutons n'est choisi.
    let guide = false;
    const viser = (v: Vue, vite = false) => {
      vue = v; surVue(v); guide = true;
      c.fitBounds(cadres[v], { padding: { ...marges.padding, ...(v === 'dakar' && { right: 44 }) }, ...(vite && { duration: 0 }) });
      guide = false;
    };
    c.on('movestart', () => { if (!guide) { vue = null; surVue(null); } });
    c.on('resize', () => { if (vue) viser(vue, true); });
    c.on('error', (e) => non(e.error)); // après l'ouverture, ça ne change plus rien
    c.once('load', () => ok({ viser, entrer: () => c.getCanvas().focus({ preventScroll: true }),
      ou: ([x, y]) => { const p = c.project(lieu(x, y)); return [p.x, p.y]; }, surBouge: (f) => { c.on('move', f); return () => { c.off('move', f); }; } }));
  });
}
