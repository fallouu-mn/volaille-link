import { Silhouette } from '../Poulet.tsx';

const COQ = 'M4 104C22 104 30 92 27 72C24 52 12 40 18 24C30 40 46 56 68 55C90 54 94 40 97 27C100 10 116 4 128 12C136 17 138 25 137 32L152 39L136 45C136 72 128 104 92 108C64 111 40 100 30 78C38 116 90 122 166 108';
export const Logo = () => <svg viewBox="0 0 170 120" aria-hidden="true"><path d={COQ} /><path className="c" d="M100 14C96 2 106-2 110 5C113-6 124-5 124 4C131-2 138 4 134 13" /></svg>;

const Baobab = ({ x, y, taille, couleur }: { x: number; y: number; taille: number; couleur: string }) => (
  <g transform={`translate(${x} ${y}) scale(${taille})`} fill={couleur}>
    <path d="M-26 0C-16-40-22-80-20-112C-42-120-66-132-84-156L-78-160C-60-142-38-134-18-132C-24-152-34-170-50-186L-45-190C-26-176-12-156-6-136C-4-160-6-180-12-204L-5-205C4-182 6-160 6-138C16-156 30-172 50-184L54-179C38-166 26-150 20-130C40-134 62-144 78-162L84-157C68-134 44-122 22-112C22-78 18-40 30 0Z" />
    {[[-80, -166, 34, 15], [-46, -196, 36, 16], [-6, -212, 38, 17], [50, -192, 36, 16], [82, -168, 34, 15]].map(([cx, cy, rx, ry]) => <ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} />)}
  </g>
);

/** La scène d'ouverture de la maquette. Elle s'animera à l'étape 5. */
export const Scene = () => (
  <svg className="scene" viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g className="soleil"><circle cx="930" cy="250" r="170" fill="#ff8a24" /><circle cx="930" cy="250" r="126" fill="#ffa53c" /></g>
    <path d="M0 372C240 318 480 352 760 330C1040 306 1240 330 1440 300V640H0Z" fill="#8fb96a" />
    <Baobab x={1240} y={352} taille={1} couleur="#4f8a55" /><Baobab x={700} y={344} taille={0.42} couleur="#6fa15f" />
    <path d="M0 430C300 372 640 420 900 398C1140 378 1300 396 1440 380V640H0Z" fill="#3f8a55" />
    <g transform="translate(120 352) scale(.8)">
      <path d="M0 0H190V96H0Z" fill="#fff3d6" /><path d="M118 0H190V96H118Z" fill="#f0d79f" /><path d="M-22 4L60-54L212 4Z" fill="#d3322a" /><path d="M60-54L212 4H98Z" fill="#a8231d" />
      <path d="M26 96V42H66V96Z" fill="#0b4a32" /><path d="M84 36H104V60H84ZM136 36H168V62H136Z" fill="#0b4a32" />
    </g>
    <Silhouette typeId={1} x={300} y={356} taille={0.42} /><Silhouette typeId={3} x={1330} y={318} taille={0.4} /><Silhouette typeId={1} x={860} y={350} taille={0.4} />
    <path d="M0 520C360 452 760 512 1060 486C1240 470 1360 482 1440 470V640H0Z" fill="#17683f" />
    <Silhouette typeId={2} x={160} y={416} taille={0.8} /><Silhouette typeId={1} x={650} y={408} taille={0.78} /><Silhouette typeId={4} x={800} y={428} taille={0.62} />
    <path d="M0 604C420 556 900 616 1440 566V640H0Z" fill="#0b4a32" />
    <Silhouette typeId={1} x={400} y={336} taille={1.68} /><Silhouette typeId={2} x={1200} y={380} taille={1.42} retourne />
    <path d="M0 632C420 598 900 646 1440 606V640H0Z" fill="#07281c" />
  </svg>
);

export const Troupe = () => (
  <svg className="troupe" viewBox="0 0 560 300" aria-hidden="true">
    <Silhouette typeId={1} x={20} y={90} taille={0.8} /><Silhouette typeId={3} x={140} y={70} taille={0.86} /><Silhouette typeId={2} x={270} y={84} taille={0.84} retourne />
    <Silhouette typeId={1} x={330} y={60} taille={0.95} /><Silhouette typeId={4} x={110} y={140} taille={0.7} /><Silhouette typeId={1} x={230} y={120} />
  </svg>
);

export const Telephone = () => (
  <svg viewBox="0 0 180 180" aria-hidden="true">
    <rect x="52" y="26" width="76" height="136" rx="15" fill="#07281c" /><rect x="59" y="38" width="62" height="110" rx="6" fill="#fff" />
    <path d="M66 52H104A6 6 0 0 1 110 58V72A6 6 0 0 1 104 78H72L66 84Z" fill="#e9f3ea" /><path d="M114 92H82A6 6 0 0 0 76 98V118A6 6 0 0 0 82 124H108L114 130Z" fill="#a9dd86" />
    <path d="M73 62H100M73 69H92M84 104H106M84 112H98" stroke="#0b4a32" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

export const Assiette = () => (
  <svg viewBox="-20 -40 440 440" aria-hidden="true">
    <ellipse cx="200" cy="262" rx="176" ry="24" fill="#0b4a32" /><ellipse cx="200" cy="250" rx="176" ry="26" fill="#fff" /><ellipse cx="200" cy="246" rx="142" ry="17" fill="#e8efe9" />
    <path d="M74 232C66 150 128 92 204 96C284 100 334 158 322 232C300 256 104 258 74 232Z" fill="#ffd9b0" />
    <path d="M74 232C72 214 74 200 80 186C120 236 270 240 318 190C323 204 324 218 322 232C300 256 104 258 74 232Z" fill="#f2b585" />
    <path d="M246 164C286 138 326 150 334 180C338 206 306 222 270 220C240 218 226 184 246 164Z" fill="#ffe3c4" />
    <path d="M270 220C306 222 338 206 334 180C322 204 290 212 256 208C260 214 264 219 270 220Z" fill="#eba873" />
    <path d="M328 172L362 156" stroke="#fff6ea" strokeWidth="15" strokeLinecap="round" /><circle cx="364" cy="149" r="10" fill="#fff6ea" /><circle cx="369" cy="162" r="9" fill="#fff6ea" />
    <path d="M118 168C98 180 98 206 122 214C142 218 164 206 172 190" fill="none" stroke="#eba873" strokeWidth="8" strokeLinecap="round" />
    <path d="M150 122C172 112 200 110 222 116" fill="none" stroke="#fff3e2" strokeWidth="9" strokeLinecap="round" />
    <path d="M52 246C40 226 46 210 62 202C66 220 64 236 58 248ZM66 248C64 226 76 214 92 214C90 232 80 244 72 250Z" fill="#2f8a57" />
  </svg>
);

/** Le trait qui relie le client à Babacar, quand la commande est enregistrée. */
export const Relie = ({ vous }: { vous: string }) => (
  <svg className="ok-l" viewBox="0 0 460 130" aria-hidden="true">
    <path d="M58 60C130 -10 170 120 235 66S350 10 400 60" /><circle cx="44" cy="60" r="34" fill="#ffc13b" /><path className="v" d="M32 72V54L44 44L56 54V72Z" />
    <circle cx="416" cy="60" r="34" fill="#0b4a32" /><path className="k" d="M402 61l10 10L431 50" /><text x="44" y="118">{vous}</text><text x="416" y="118">Babacar</text>
  </svg>
);

const TRAITS = { accueil: 'M4 11L12 4l8 7v9h-5v-6H9v6H4z', poulets: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13 14h7v6h-7z', babacar: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6z',
  whatsapp: 'M4 20l1.3-4.2A8 8 0 1 1 8.5 19z', cadenas: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3', avant: 'M15 5l-7 7 7 7', apres: 'M9 5l7 7-7 7', fermer: 'M5 5l14 14M19 5L5 19' } as const;
export const Icone = ({ nom, epaisseur = 2.2 }: { nom: keyof typeof TRAITS; epaisseur?: number }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={epaisseur} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={TRAITS[nom]} /></svg>
);
