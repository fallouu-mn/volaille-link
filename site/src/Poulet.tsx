/** Une façon d'être poulet : ses couleurs et sa forme. Le corps est écrit en trois morceaux, pour que l'ombre du ventre suive exactement son bord. */
interface Allure {
  fond: string; couleurs: readonly [corps: string, ombre: string, queue: string, plumes: string];
  queue: string; plis: string;
  /** Du bas du dos à la poitrine, en passant par le dos. */ dos: string; poitrine: string; /** De la poitrine au bas du dos, en passant par le ventre. */ ventre: string; creux: string;
  aile: string; tete: string; crete: string; pattes: number; haut: number; taches?: string;
}
const GRANDE = 'M131 25C122 12 131 1 140 11C141-4 155-4 156 10C166 2 174 12 166 26Z', MOYENNE = 'M133 24C126 12 134 5 141 13C142 1 154 1 155 11C163 5 171 13 164 25Z', PETITE = 'M138 22C135 14 142 11 146 17C149 10 156 12 156 21Z';
const ALLURES: Record<number, Allure> = {
  // Poulet de chair : large, la poitrine lourde, la queue courte, les pattes épaisses.
  1: { fond: '#f7a23b', couleurs: ['#ffffff', '#dfe6e2', '#cfd9d3', '#eef3f0'], pattes: 7, haut: 146, crete: MOYENNE, tete: 'translate(0 7)', aile: 'translate(-8 -4) scale(1.1)',
    queue: 'M52 106C30 100 14 84 12 64C22 64 30 68 36 75C34 62 38 52 47 46C55 55 61 67 63 79C67 73 73 69 80 67C84 82 84 95 78 106Z', plis: 'M36 75C42 86 50 94 60 100M63 79C65 87 67 94 70 100',
    dos: 'M32 98C42 68 84 70 112 66C146 62 168 88 160 118', poitrine: '160 118', ventre: 'C152 147 124 156 94 155C56 154 24 134 32 98', creux: 'C50 138 128 146 160 118' },
  // Poulet du pays : fin et haut sur pattes, une grande queue en faucille, une grande crête.
  2: { fond: '#ffd05e', couleurs: ['#b4501f', '#7d3010', '#1d3a34', '#d2682c'], pattes: 4.5, haut: 126, crete: GRANDE, tete: 'translate(0 2)', aile: 'translate(14 8) scale(.84)',
    queue: 'M70 98C34 98 9 76 8 44C8 26 17 12 31 8C26 22 28 35 36 46C35 28 43 14 57 9C53 25 57 41 65 53C67 42 74 34 84 32C86 52 92 72 94 90Z', plis: 'M36 46C42 66 54 80 70 88M65 53C69 67 75 78 82 86',
    dos: 'M50 92C62 76 88 82 108 71C134 58 150 80 144 104', poitrine: '144 104', ventre: 'C138 128 114 137 92 135C66 133 44 117 50 92', creux: 'C64 122 118 128 144 104' },
  // Poulet fermier : tout rond, la queue droite en éventail, la tête basse et des plumes tachetées.
  3: { fond: '#7fb592', couleurs: ['#e3a04a', '#b97324', '#6b3a16', '#f0b765'], pattes: 5, haut: 144, crete: PETITE, tete: 'translate(3 20)', aile: 'translate(-3 6)',
    queue: 'M60 108C36 94 22 66 25 32C34 34 41 39 45 46C45 35 49 27 57 22C64 31 68 42 69 53C73 46 79 42 87 41C91 64 91 88 84 106Z', plis: 'M45 46C48 66 55 82 65 94M69 53C70 68 73 82 77 92',
    dos: 'M38 106C42 74 82 82 106 78C140 72 160 94 154 120', poitrine: '154 120', ventre: 'C148 144 120 152 94 151C58 150 34 134 38 106', creux: 'C54 142 126 146 154 120', taches: 'M120 122l5 3M130 114l5 2M134 128l4 3M122 136l5 2M110 130l5 3' },
  // Coquelet : un jeune, petit et mince, la queue courte et pointue, presque pas de crête.
  4: { fond: '#e98a78', couleurs: ['#3c4a45', '#222e2a', '#0f1a17', '#566761'], pattes: 4, haut: 130, crete: PETITE, tete: 'translate(14 18) scale(.86)', aile: 'translate(29 24) scale(.72)',
    queue: 'M80 112C60 108 44 94 38 72C47 73 54 77 59 83C59 73 64 66 72 62C80 74 88 88 94 104Z', plis: 'M59 83C64 92 72 100 80 105',
    dos: 'M66 104C74 90 94 94 110 86C132 76 146 92 142 112', poitrine: '142 112', ventre: 'C138 131 118 140 101 139C80 138 60 126 66 104', creux: 'C76 130 122 134 142 112' },
};
/** Un type ajouté par Babacar : une poule huppée, la queue tombante. */
const AUTRE: Allure = { fond: '#9cc0d0', couleurs: ['#d9c39a', '#ad9362', '#6d5636', '#e9d8b6'], pattes: 5, haut: 140, crete: 'M124 30C114 14 128 0 142 4C158-2 172 12 164 28C152 20 136 20 124 30Z', tete: 'translate(0 10)', aile: 'translate(-2 2)',
  queue: 'M58 92C38 84 20 88 10 104C20 106 26 110 30 116C20 118 14 124 12 134C32 136 54 132 74 120Z', plis: 'M30 116C42 116 54 112 64 106',
  dos: 'M42 104C50 76 84 80 108 72C138 64 156 86 150 114', poitrine: '150 114', ventre: 'C144 140 118 149 93 148C60 147 36 130 42 104', creux: 'C58 138 122 142 150 114' };
const allure = (typeId: number): Allure => ALLURES[typeId] ?? AUTRE;
export const fondPoulet = (typeId: number, stock: number): string => (stock ? allure(typeId).fond : '#cdd8d1');

/** `simple` : le même poulet avec moins de traits, pour les téléphones. `vit` : il picore et bouge la tête. `marche` : en plus, ses pattes avancent. Les mouvements sont dans accueil.css. */
/** `dort` : couché sur ses pattes, la tête rentrée et l'œil fermé. */
interface Place { dort?: boolean; simple?: boolean; vit?: boolean; marche?: boolean; typeId: number; x?: number; y?: number; taille?: number; retourne?: boolean; ombre?: boolean }
/** Un poulet à placer dans un dessin plus grand. Chaque type a sa forme. */
export function Silhouette({ typeId, x = 0, y = 0, taille = 1, retourne = false, ombre = true, vit = false, marche = false, simple = false, dort = false }: Place) {
  const f = allure(typeId), [a, b, q, h] = f.couleurs;
  const gauche = `M88 ${f.haut}L86 166M86 166l13 5M86 166l-9 5M86 166l5 6`, droite = `M106 ${f.haut}L108 166M108 166l13 5M108 166l-9 5M108 166l5 6`;
  return (
    <g transform={`translate(${x} ${y}) scale(${retourne ? -taille : taille} ${taille})`}>{dort && <ellipse cx="94" cy="171" rx="74" ry="7" fill="#07281c" opacity={0.3} />}<g className={dort ? 'souffle' : undefined}><g transform={dort ? `translate(0 ${162 - f.haut})` : undefined}>
      {ombre && !dort && <ellipse cx="98" cy="171" rx="62" ry="6" fill="#07281c" opacity={0.22} />}
      {!dort && <g fill="none" stroke={typeId === 1 ? '#f09a2c' : '#d99a35'} strokeWidth={f.pattes} strokeLinecap="round" strokeLinejoin="round">
        {marche && <g className="elan"><path className="pas" d={gauche} /><path className="pas b" d={droite} /></g>}
        <path className={marche ? 'pose' : undefined} d={gauche + droite} />
      </g>}
      <path d={f.queue} fill={q} />
      {!simple && <path d={f.plis} fill="none" stroke={b} strokeWidth={3} strokeLinecap="round" opacity={0.6} />}
      <path d={`${f.dos}${f.ventre}Z`} fill={a} />
      <path d={`M${f.poitrine}${f.ventre}${f.creux}Z`} fill={b} />
      <g transform={f.tete}><g transform={dort ? `translate(-16 ${34 - Number(/ (\d+)\)/.exec(f.tete)![1])}) rotate(14 126 96)` : undefined} className={vit || marche ? 'tete' : undefined}><g className={marche ? 'hoche' : undefined}>
        <path d={f.crete} fill={typeId in ALLURES ? '#d3322a' : h} />
        <path d="M102 82C118 72 124 54 127 39C130 22 145 15 157 21C167 26 170 37 166 48C163 64 163 88 152 112C138 124 110 110 102 82Z" fill={a} />
        {!simple && <path d="M127 40C122 62 116 76 103 86C108 96 114 104 122 109C132 90 134 62 127 40Z" fill={h} opacity={0.7} />}
        <path d="M165 33L184 41L164 47Z" fill="#f09a2c" />
        {!simple && <path d="M165 40L184 41L164 47Z" fill="#cf7516" />}
        <path d="M162 47C171 50 171 66 163 66C155 64 155 52 162 47Z" fill="#d3322a" />
        {dort ? <path d="M147 34c3 4 9 4 12 0" fill="none" stroke="#07281c" strokeWidth={3} strokeLinecap="round" /> : <circle cx="153" cy="34" r="4.6" fill="#07281c" />}
        {!simple && !dort && <circle cx="154.6" cy="32.4" r="1.5" fill="#fff" />}
      </g></g></g>
      <g transform={f.aile}>
        <path d="M58 96C78 82 108 88 120 104C112 126 84 134 66 118C58 110 54 102 58 96Z" fill={h} />
        <path d="M58 96C54 102 58 110 66 118C84 134 112 126 120 104C108 120 74 122 58 96Z" fill={q} opacity={0.85} />
        {!simple && <path d="M76 100C84 106 94 107 104 104M72 109C80 116 92 117 104 113" fill="none" stroke={b} strokeWidth={3} strokeLinecap="round" />}
      </g>
      {f.taches && <path d={f.taches} stroke={q} strokeWidth={3.4} strokeLinecap="round" />}
    </g></g></g>
  );
}

/** Le poulet dessiné, quand l'offre n'a pas de photo. Le cadre laisse de la place autour du bec et de la queue. */
export const Poulet = ({ typeId, ombre = false }: { typeId: number; ombre?: boolean }) => <svg viewBox="0 -6 198 186" aria-hidden="true"><Silhouette typeId={typeId} ombre={ombre} /></svg>;
