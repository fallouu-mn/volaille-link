import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

/** Le seul service extérieur de la carte. Aussi écrit dans les règles de sécurité de `serveur/app.ts`. */
export const SERVICE = 'https://tiles.openfreemap.org';

/** Une région de la carte dessinée : son nom, son tracé, son centre. Vient de `public/images/regions-senegal.json`. */
export interface Region { n: string; d: string; c: [number, number] }

/** Du dessin (500 × 365) à la longitude et la latitude. */
export const lieu = (x: number, y: number): [number, number] => [-17.692423 + x * 0.0132336, 16.803591 - y * 0.0128142];

/** Les contours d'une région, en vraies coordonnées. */
export const contours = (d: string): [number, number][][] => d.split('Z').filter((p) => p.trim()).map((p) => {
  const points = [...p.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => lieu(Number(m[1]), Number(m[2])));
  return [...points, points[0]!];
});

/** Le plus petit cadre autour des contours : ouest, sud, est, nord. */
export function cadre(regions: Region[]): [number, number, number, number] {
  const p = regions.flatMap((r) => contours(r.d)).flat(), x = p.map((q) => q[0]), y = p.map((q) => q[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
}

/** Les contours du dessin sont simplifiés : au bord de la mer, il manque le Plateau ou la Corniche. On colorie donc jusque dans l'eau, et la mer de la vraie carte recouvre ce qui dépasse. */
const COTES: [string, [number, number][]][] = [
  ['Dakar', [[-17.172, 14.901], [-17.152, 14.856], [-17.146, 14.831], [-17.141, 14.799], [-17.121, 14.755], [-17.129, 14.603], [-17.135, 14.5], [-17.62, 14.58], [-17.62, 14.82], [-17.23, 15.02]]],
  ['Thiès', [[-17.172, 14.901], [-17.23, 15.02], [-17.06, 15.2], [-16.93, 15.16], [-17.0, 14.9]]],
  ['Thiès', [[-17.121, 14.755], [-17.129, 14.603], [-17.135, 14.5], [-17.02, 14.24], [-16.917, 14.296], [-16.95, 14.6]]],
];

/** Dakar et ses quartiers, d'après OpenStreetMap, du plus important au moins important : quand la place manque, les premiers restent. */
const QUARTIERS: [string, number, number][] = [
  ['Dakar', -17.4479, 14.6934], ['Pikine', -17.3964, 14.7515], ['Guédiawaye', -17.3901, 14.7771], ['Rufisque', -17.2738, 14.7164], ['Keur Massar', -17.3112, 14.7822],
  ['Yoff', -17.4682, 14.7604], ['Ouakam', -17.4851, 14.7247], ['Plateau', -17.438, 14.6673], ['Ngor', -17.515, 14.7488], ['Médina', -17.4509, 14.6805], ['Gorée', -17.3983, 14.6664],
  ['Mbao', -17.3261, 14.7415], ['Diamniadio', -17.1842, 14.7202], ['Thiaroye', -17.3688, 14.7473], ['Malika', -17.3376, 14.8015], ['Bargny', -17.2297, 14.6938], ['Sangalkam', -17.2283, 14.7793], ['Bambilor', -17.184, 14.8039], ['Sébikotane', -17.1391, 14.7407], ['Yeumbeul', -17.3571, 14.7758],
  ['Parcelles Assainies', -17.4385, 14.7594], ['Mermoz-Sacré-Cœur', -17.4692, 14.7057], ['Hann Bel-Air', -17.4356, 14.7156], ['Grand Yoff', -17.4528, 14.7367], ['Fann-Point E-Amitié', -17.4621, 14.694], ['Grand Dakar', -17.4541, 14.7055], ['HLM', -17.4442, 14.7101], ['Sicap-Liberté', -17.4616, 14.723], ['Biscuiterie', -17.4498, 14.7095], ['Dieuppeul-Derklé', -17.4532, 14.7198], ['Patte d’Oie', -17.4407, 14.7465], ['Gueule Tapée-Fass-Colobane', -17.4554, 14.6883],
  ['Jaxaay', -17.2824, 14.7706], ['Diamaguène-Sicap Mbao', -17.3516, 14.7561], ['Djida Thiaroye Kaw', -17.383, 14.7653], ['Rufisque Ouest', -17.2979, 14.7438], ['Rufisque Nord', -17.2713, 14.7297], ['Rufisque Est', -17.2551, 14.7177],
];

const NOM: ExpressionSpecification = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];
const parZoom = (...p: number[]): ExpressionSpecification => ['interpolate', ['linear'], ['zoom'], ...p] as unknown as ExpressionSpecification;
const forme = (nom: string, coordinates: [number, number][][]) => ({ type: 'Feature' as const, properties: { nom }, geometry: { type: 'MultiPolygon' as const, coordinates: coordinates.map((c) => [c]) } });
const point = (nom: string, coordinates: [number, number], rang = 0) => ({ type: 'Feature' as const, properties: { nom, rang }, geometry: { type: 'Point' as const, coordinates } });

/** La carte aux couleurs du site. Aucun éleveur ici : seulement la mer, les régions, les routes et les noms des lieux. */
export function style(regions: Region[]): StyleSpecification {
  const nuit = '#07281c', gris = '#4d6357', police = ['Noto Sans Bold'], halo = { 'text-halo-color': 'rgba(255, 255, 255, .85)', 'text-halo-width': 1.4 };
  const couleur: ExpressionSpecification = ['match', ['get', 'nom'], 'Dakar', '#f26b1d', '#7fb592'], dakar: ExpressionSpecification = ['==', ['get', 'nom'], 'Dakar'];
  const horsDakar: ExpressionSpecification = ['!', ['within', { type: 'Polygon', coordinates: [[...COTES[0]![1], COTES[0]![1][0]!]] }]];
  return {
    version: 8, glyphs: `${SERVICE}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      monde: { type: 'vector', url: `${SERVICE}/planet` },
      cotes: { type: 'geojson', data: { type: 'FeatureCollection', features: COTES.map(([nom, c]) => forme(nom, [[...c, c[0]!]])) } },
      regions: { type: 'geojson', data: { type: 'FeatureCollection', features: regions.map((r) => forme(r.n, contours(r.d))) } },
      noms: { type: 'geojson', data: { type: 'FeatureCollection', features: regions.map((r) => point(r.n, lieu(...r.c))) } },
      quartiers: { type: 'geojson', data: { type: 'FeatureCollection', features: QUARTIERS.map(([nom, x, y], i) => point(nom, [x, y], i)) } },
    },
    layers: [
      { id: 'terre', type: 'background', paint: { 'background-color': '#eef3e6' } },
      { id: 'cotes', type: 'fill', source: 'cotes', paint: { 'fill-color': couleur, 'fill-antialias': false } },
      { id: 'regions', type: 'fill', source: 'regions', paint: { 'fill-color': couleur } },
      { id: 'limites', type: 'line', source: 'regions', maxzoom: 8.5, paint: { 'line-color': '#eaf4ea', 'line-width': parZoom(5, 1.2, 8, 2), 'line-opacity': parZoom(7.5, 1, 8.5, 0) } },
      { id: 'mer', type: 'fill', source: 'monde', 'source-layer': 'water', paint: { 'fill-color': '#cfe8ea' } },
      { id: 'pays', type: 'line', source: 'monde', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': gris, 'line-width': 1.2, 'line-dasharray': [3, 2] } },
      { id: 'rues', type: 'line', source: 'monde', 'source-layer': 'transportation', minzoom: 11, filter: ['match', ['get', 'class'], ['secondary', 'tertiary', 'minor'], true, false], paint: { 'line-color': '#fff', 'line-opacity': 0.55, 'line-width': parZoom(11, 0.4, 14, 3) } },
      { id: 'routes', type: 'line', source: 'monde', 'source-layer': 'transportation', minzoom: 7, filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#fff', 'line-opacity': 0.7, 'line-width': parZoom(7, 0.5, 10, 1.3, 14, 6) } },
      // Les noms : le dernier de la liste passe en premier quand la place manque.
      { id: 'nom-pays', type: 'symbol', source: 'monde', 'source-layer': 'place', maxzoom: 9, filter: ['all', ['==', ['get', 'class'], 'country'], ['!=', ['get', 'iso_a2'], 'SN']], layout: { 'text-field': NOM, 'text-font': ['Noto Sans Italic'], 'text-size': 13, 'text-max-width': 6 }, paint: { 'text-color': gris, ...halo } },
      { id: 'nom-villages', type: 'symbol', source: 'monde', 'source-layer': 'place', minzoom: 11, filter: ['match', ['get', 'class'], ['village', 'quarter', 'neighbourhood'], true, false], layout: { 'text-field': NOM, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 7, 'text-padding': 6, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': nuit, ...halo } },
      { id: 'nom-villes', type: 'symbol', source: 'monde', 'source-layer': 'place', minzoom: 8, filter: ['all', ['match', ['get', 'class'], ['city', 'town'], true, false], horsDakar], layout: { 'text-field': NOM, 'text-font': police, 'text-size': 13, 'text-max-width': 7, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': nuit, ...halo } },
      { id: 'nom-quartiers', type: 'symbol', source: 'quartiers', minzoom: 8, layout: { 'text-field': ['get', 'nom'], 'text-font': police, 'text-size': ['case', ['<', ['get', 'rang'], 5], 14, 12], 'text-max-width': 8, 'text-padding': 1, 'text-variable-anchor': ['center', 'left', 'right', 'bottom', 'top'], 'text-radial-offset': 0.3, 'text-justify': 'auto', 'symbol-sort-key': ['get', 'rang'] }, paint: { 'text-color': nuit, ...halo } },
      { id: 'nom-regions', type: 'symbol', source: 'noms', maxzoom: 8, filter: ['!', dakar], layout: { 'text-field': ['get', 'nom'], 'text-font': police, 'text-size': 12, 'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'] }, paint: { 'text-color': nuit, ...halo } },
      // Au-dessus de sa région, pour ne pas cacher l'orange.
      { id: 'nom-dakar', type: 'symbol', source: 'noms', maxzoom: 8, filter: dakar, layout: { 'text-field': 'Dakar', 'text-font': police, 'text-size': 16, 'text-anchor': 'bottom', 'text-offset': [-0.3, -0.7] }, paint: { 'text-color': nuit, ...halo } },
    ],
  };
}
