import { useId } from 'react';

// Couleurs de la maquette : corps, ombre, queue, plumes, et le fond de la vignette. Un type ajouté par Babacar prend celles du poulet du pays.
const PAYS = { fond: '#ffd05e', couleurs: ['#b4501f', '#7d3010', '#1d3a34', '#d2682c'] } as const;
const ALLURES: Record<number, { fond: string; couleurs: readonly [string, string, string, string] }> = {
  1: { fond: '#f7a23b', couleurs: ['#ffffff', '#dfe6e2', '#cfd9d3', '#f4f7f5'] },
  2: PAYS,
  3: { fond: '#7fb592', couleurs: ['#e3a04a', '#b97324', '#6b3a16', '#f0b765'] },
  4: { fond: '#e98a78', couleurs: ['#3c4a45', '#222e2a', '#0f1a17', '#566761'] },
};
export const fondPoulet = (typeId: number, stock: number): string => (stock ? (ALLURES[typeId] ?? PAYS).fond : '#cdd8d1');

const GAUCHE = 'M88 138L86 166M86 166l13 5M86 166l-9 5M86 166l5 6', DROITE = 'M106 138L108 166M108 166l13 5M108 166l-9 5M108 166l5 6';
/** `simple` : le même poulet avec moitié moins de traits, pour les téléphones. `vit` : le poulet picore et bouge la tête. `marche` : en plus, ses pattes avancent. Les mouvements sont dans accueil.css. */
interface Allure { simple?: boolean; vit?: boolean; marche?: boolean; typeId: number; x?: number; y?: number; taille?: number; retourne?: boolean; ombre?: boolean }
/** Un poulet à placer dans un dessin plus grand. */
export function Silhouette({ typeId, x = 0, y = 0, taille = 1, retourne = false, ombre = true, vit = false, marche = false, simple = false }: Allure) {
  const id = useId();
  const [a, b, q, h] = (ALLURES[typeId] ?? PAYS).couleurs;
  const patte = typeId === 1 ? '#f09a2c' : '#d99a35';
  return (
    <g transform={`translate(${x} ${y}) scale(${retourne ? -taille : taille} ${taille})`}>
      {ombre && <ellipse cx="98" cy="171" rx="62" ry="6" fill="#07281c" opacity={0.22} />}
      <g fill="none" stroke={patte} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        {marche && <g className="elan"><path className="pas" d={GAUCHE} /><path className="pas b" d={DROITE} /></g>}
        <path className={marche ? 'pose' : undefined} d={GAUCHE + DROITE} />
      </g>
    {simple ? <Traits a={a} b={b} q={q} h={h} vit={vit || marche} marche={marche} /> : <>
    <path d="M62 96C40 88 18 66 13 34C27 35 37 42 44 51C40 36 43 24 50 14C62 26 70 42 74 56C76 48 80 42 86 38C92 54 94 74 92 92Z" fill={q}/>
    <path d="M44 51C50 66 58 78 70 88M74 56C76 68 78 78 82 88" fill="none" stroke={b} strokeWidth={3} strokeLinecap="round" opacity={0.6}/>
    <clipPath id={id}>
    <path d="M42 84C56 68 88 76 110 68C136 60 157 82 151 110C145 138 118 150 93 148C60 146 34 118 42 84Z"/></clipPath>
    <path d="M42 84C56 68 88 76 110 68C136 60 157 82 151 110C145 138 118 150 93 148C60 146 34 118 42 84Z" fill={a}/>
    <g clipPath={`url(#${id})`}>
    <path d="M30 104C60 146 130 146 162 96V160H30Z" fill={b}/></g>
    <g className={vit || marche ? 'tete' : undefined}><g className={marche ? 'hoche' : undefined}>
    <path d="M133 24C126 12 134 5 141 13C142 1 154 1 155 11C163 5 171 13 164 25Z" fill="#d3322a"/>
    <path d="M102 82C118 72 124 54 127 39C130 22 145 15 157 21C167 26 170 37 166 48C163 64 163 88 152 112C138 124 110 110 102 82Z" fill={a}/>
    <path d="M127 40C122 62 116 76 103 86C108 96 114 104 122 109C132 90 134 62 127 40Z" fill={h} opacity={0.7}/>
    <path d="M165 33L184 41L164 47Z" fill="#f09a2c"/>
    <path d="M165 40L184 41L164 47Z" fill="#cf7516"/>
    <path d="M162 47C171 50 171 66 163 66C155 64 155 52 162 47Z" fill="#d3322a"/>
    <circle cx="153" cy="34" r="4.6" fill="#07281c"/>
    <circle cx="154.6" cy="32.4" r="1.5" fill="#fff"/></g></g>
    <path d="M58 96C78 82 108 88 120 104C112 126 84 134 66 118C58 110 54 102 58 96Z" fill={h}/>
    <path d="M58 96C54 102 58 110 66 118C84 134 112 126 120 104C108 120 74 122 58 96Z" fill={q} opacity={0.85}/>
    <path d="M76 100C84 106 94 107 104 104M72 109C80 116 92 117 104 113" fill="none" stroke={b} strokeWidth={3} strokeLinecap="round"/></>}
    </g>
  );
}

/** La version simple : mêmes contours, sans découpe, sans reflets ni plumes dessinées. */
const Traits = ({ a, b, q, h, vit, marche }: { a: string; b: string; q: string; h: string; vit: boolean; marche: boolean }) => (
  <>
    <path d="M62 96C40 88 18 66 13 34C27 35 37 42 44 51C40 36 43 24 50 14C62 26 70 42 74 56C76 48 80 42 86 38C92 54 94 74 92 92Z" fill={q} />
    <path d="M42 84C56 68 88 76 110 68C136 60 157 82 151 110C145 138 118 150 93 148C60 146 34 118 42 84Z" fill={a} />
    <path d="M44 118C68 142 122 142 151 110C145 138 118 150 93 148C68 146 50 134 44 118Z" fill={b} />
    <g className={vit ? 'tete' : undefined}><g className={marche ? 'hoche' : undefined}>
      <path d="M133 24C126 12 134 5 141 13C142 1 154 1 155 11C163 5 171 13 164 25ZM162 47C171 50 171 66 163 66C155 64 155 52 162 47Z" fill="#d3322a" />
      <path d="M102 82C118 72 124 54 127 39C130 22 145 15 157 21C167 26 170 37 166 48C163 64 163 88 152 112C138 124 110 110 102 82Z" fill={a} />
      <path d="M165 33L184 41L164 47Z" fill="#f09a2c" /><circle cx="153" cy="34" r="4.6" fill="#07281c" />
    </g></g>
    <path d="M58 96C78 82 108 88 120 104C112 126 84 134 66 118C58 110 54 102 58 96Z" fill={h} />
    <path d="M58 96C54 102 58 110 66 118C84 134 112 126 120 104C108 120 74 122 58 96Z" fill={q} opacity={0.85} />
  </>
);

/** Le poulet dessiné de la maquette, quand l'offre n'a pas de photo. */
export const Poulet = ({ typeId, ombre = false }: { typeId: number; ombre?: boolean }) => <svg viewBox="0 0 200 180" aria-hidden="true"><Silhouette typeId={typeId} ombre={ombre} /></svg>;
