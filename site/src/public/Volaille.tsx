/** Les poulets de la guirlande, du fil des avis et du pied de page, d'après la maquette validée (docs/maquette/fete-avis-et-pied-de-page.html). Un seul corps, quatre couleurs. */
export type Plumage = 'chair' | 'pays' | 'fermier' | 'coquelet';
const COULEURS: Record<Plumage, readonly [corps: string, ombre: string, queue: string, plumes: string]> = {
  chair: ['#ffffff', '#dfe6e2', '#cfd9d3', '#f4f7f5'], pays: ['#b4501f', '#7d3010', '#1d3a34', '#d2682c'], fermier: ['#e3a04a', '#b97324', '#6b3a16', '#f0b765'], coquelet: ['#55655f', '#33423d', '#22302b', '#71837c'],
};

/** `marche` : ses pattes avancent. Sans elle, il est posé, et il peut fermer l'œil (classe « nuit », dans pied.css). */
export function Volaille({ plumage, marche = false }: { plumage: Plumage; marche?: boolean }) {
  const [a, b, q, h] = COULEURS[plumage], patte = plumage === 'chair' ? '#f09a2c' : '#d99a35';
  const jambe = (deux: boolean) => { const x = deux ? 108 : 86; return <g className={marche ? `va${deux ? ' b' : ''}` : undefined}><path d={`M${deux ? 106 : 88} 138L${x} 166l13 5M${x} 166l-9 5M${x} 166l5 6`} fill="none" stroke={patte} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" /></g>; };
  return (
    <>{jambe(false)}{jambe(true)}
      <g className={marche ? 'dod' : 'corps'}>
        <path d="M62 96C40 88 18 66 13 34C27 35 37 42 44 51C40 36 43 24 50 14C62 26 70 42 74 56C76 48 80 42 86 38C92 54 94 74 92 92Z" fill={q} />
        <path d="M42 84C56 68 88 76 110 68C136 60 157 82 151 110C145 138 118 150 93 148C60 146 34 118 42 84Z" fill={a} />
        <path d="M151 110C145 138 118 150 93 148C66.6 146.4 44.7 128.2 41.1 103.5C67 142 126 142 152 106Z" fill={b} />
        <path d="M133 24C126 12 134 5 141 13C142 1 154 1 155 11C163 5 171 13 164 25Z" fill="#d3322a" />
        <path d="M102 82C118 72 124 54 127 39C130 22 145 15 157 21C167 26 170 37 166 48C163 64 163 88 152 112C138 124 110 110 102 82Z" fill={a} />
        <path d="M127 40C122 62 116 76 103 86C108 96 114 104 122 109C132 90 134 62 127 40Z" fill={h} opacity={0.7} />
        <path d="M165 33L184 41L164 47Z" fill="#f09a2c" /><path d="M165 40L184 41L164 47Z" fill="#cf7516" /><path d="M162 47C171 50 171 66 163 66C155 64 155 52 162 47Z" fill="#d3322a" />
        <g className="oeil"><circle cx="153" cy="34" r="4.6" fill="#07281c" /><circle cx="154.6" cy="32.4" r="1.5" fill="#fff" /></g>
        {!marche && <path className="ferme" d="M147.5 33Q153 39 158.5 33" fill="none" stroke="#07281c" strokeWidth={2.8} strokeLinecap="round" />}
        <path d="M58 96C78 82 108 88 120 104C112 126 84 134 66 118C58 110 54 102 58 96Z" fill={h} /><path d="M58 96C54 102 58 110 66 118C84 134 112 126 120 104C108 120 74 122 58 96Z" fill={q} opacity={0.85} />
      </g></>
  );
}

/** Le mouton de la Tabaski : un décor. On ne vend que des poulets. */
export const Mouton = () => (
  <>{[[58, false], [74, true], [126, false], [142, true]].map(([x, b]) => <g key={Number(x)} className={`va${b ? ' b' : ''}`} style={{ transformOrigin: `${Number(x)}px 132px` }}><path d={`M${Number(x)} 128V168`} stroke="#3a2a22" strokeWidth={9} strokeLinecap="round" /></g>)}
    <g className="dod">
      <path d="M30 92C18 84 24 66 40 68C42 50 66 44 78 54C90 42 114 44 122 56C140 48 160 62 156 80C170 90 164 114 148 116C140 134 114 136 104 128C90 140 64 138 56 126C36 130 20 112 30 92Z" fill="#fff8ea" /><path d="M30 104C34 122 46 128 56 126C64 138 90 140 104 128C114 136 140 134 148 116C158 114 164 106 164 98C140 116 70 122 30 104Z" fill="#e6dac3" />
      <path d="M146 62C152 44 176 40 190 52C202 60 206 74 196 80C184 88 160 84 150 78Z" fill="#4a362c" /><path transform="translate(8 22)" d="M150 46C132 38 128 20 146 14C160 10 170 22 162 30C156 34 150 30 152 24" fill="none" stroke="#c99a5b" strokeWidth={8} strokeLinecap="round" />
      <path d="M152 56C142 54 134 60 132 68C142 72 152 68 156 62Z" fill="#3a2a22" /><circle cx="176" cy="58" r="4" fill="#07281c" /><circle cx="177.5" cy="56.5" r="1.4" fill="#fff" />
    </g></>
);
