import { useRef, type CSSProperties } from 'react';
import { Silhouette } from '../Poulet.tsx';
import type { Ciel } from './ciel.ts';
import { Baobab } from './Dessins.tsx';
import { useApres, usePause, useTelephone } from './mouvement.ts';

interface Marcheur { typeId: number; x: number; y: number; taille: number; duree: number; deja: number; gauche?: boolean; simple?: boolean; bords?: readonly [number, number] }
/**
 * Un poulet qui traverse la scène : il avance, s'arrête pour picorer, repart. `duree` en secondes, `deja` : la part du chemin déjà faite au début.
 * `bords` : la partie de la scène qu'il traverse. Sans animation, il reste à sa place `x`.
 */
function Marcheur({ typeId, x, y, taille, duree, deja, gauche = false, simple = false, bords: [de, a] = [0, 1440] }: Marcheur) {
  const large = 200 * taille, bord = gauche ? a + large - x : de - large - x, chemin = (gauche ? -1 : 1) * (a - de + 2 * large);
  const style = { '--a': `${bord}px`, '--b': `${bord + chemin * 0.325}px`, '--c': `${bord + chemin * 0.675}px`, '--d': `${bord + chemin}px`,
    '--v': `${duree}s`, '--s': `${-duree * deja}s`, '--p': `${0.34 + taille * 0.3}s` } as CSSProperties;
  return <g className="marche" style={style}><Silhouette typeId={typeId} x={x} y={y} taille={taille} retourne={gauche} simple={simple} marche /></g>;
}
const Pose = ({ rythme, deja, ...p }: { typeId: number; x: number; y: number; taille: number; retourne?: boolean; simple?: boolean; rythme: number; deja: number }) =>
  <g style={{ '--v': `${rythme}s`, '--s': `${-deja}s` } as CSSProperties}><Silhouette {...p} vit /></g>;

const Dort = ({ rythme, ...p }: { typeId: number; x: number; y: number; taille: number; retourne?: boolean; simple?: boolean; rythme: number }) => <g style={{ '--v': `${rythme}s` } as CSSProperties}><Silhouette {...p} dort /></g>;
const ETOILES = [[1068, 84, 2.6], [1130, 176, 2], [1196, 58, 2], [1262, 118, 3], [1330, 70, 2], [1390, 160, 2.4], [1010, 292, 2], [806, 268, 2.4], [560, 296, 2], [470, 262, 2.6], [340, 306, 2]] as const;
const Nuage = ({ x, y, taille }: { x: number; y: number; taille: number }) => <path transform={`translate(${x} ${y}) scale(${taille})`} d="M20 60C-4 60-6 28 20 28C22 4 60-4 72 18C88 2 122 12 118 36C140 36 142 60 122 60Z" fill="#fff" opacity=".85" />;

/** La ferme, au moment qu'il est à Dakar : le soleil se lève, brille, se couche ; la nuit, les poulets dorment. Les couleurs sont dans accueil.css, une par moment.
 * Chaque poulet a son rythme. Tout s'arrête quand la scène quitte l'écran.
 * La première image se montre tout de suite, sans bouger ; les mouvements partent de là, `attente` millisecondes plus tard au plus tôt.
 * Sur téléphone, on ne voit que le milieu : 4 poulets simples suffisent, et ils marchent là où on les voit. */
export function Scene({ ciel, attente = 0 }: { ciel: Ciel; attente?: number }) {
  const scene = useRef<SVGSVGElement>(null);
  usePause(scene, useApres(attente));
  const tel = useTelephone(), milieu = [430, 1010] as const, nuit = ciel === 'nuit';
  const [cy, r, dedans] = { matin: [250, 170, 126], jour: [178, 92, 68], soir: [322, 170, 126], nuit: [160, 66, 66] }[ciel] as [number, number, number];
  const arbres = <><Baobab x={1240} y={352} taille={1} couleur="var(--arbre)" /><Baobab x={700} y={344} taille={0.42} couleur="var(--arbre2)" /></>;
  return (
    <svg className="scene dort" ref={scene} viewBox="0 0 1440 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {nuit && ETOILES.map(([x, y, t], i) => <circle key={x} fill="#fff6dc" className={i % 3 ? undefined : 'brille'} style={i % 3 ? undefined : { '--s': `${-i}s` } as CSSProperties} cx={x} cy={y} r={t} />)}
      <g className="soleil"><circle cx="930" cy={cy} r={r} fill="var(--astre)" /><circle cx="930" cy={cy} r={dedans} fill="var(--coeur)" />{nuit && <path d="M905 138a13 13 0 1 0 .1 0M948 176a17 17 0 1 0 .1 0M952 124a7 7 0 1 0 .1 0" fill="#e6d9ae" />}</g>
      {ciel === 'jour' && <><Nuage x={712} y={236} taille={0.9} /><Nuage x={1130} y={96} taille={1.25} /></>}
      <path d="M0 372C240 318 480 352 760 330C1040 306 1240 330 1440 300V640H0Z" fill="var(--loin)" />
      {!nuit && arbres}
      <path d="M0 430C300 372 640 420 900 398C1140 378 1300 396 1440 380V640H0Z" fill="var(--champ)" />
      <g transform="translate(120 352) scale(.8)">
        <path d="M0 0H190V96H0Z" fill="#fff3d6" /><path d="M118 0H190V96H118Z" fill="#f0d79f" /><path d="M-22 4L60-54L212 4Z" fill="#d3322a" /><path d="M60-54L212 4H98Z" fill="#a8231d" />
        <path d="M26 96V42H66V96Z" fill="#0b4a32" />{!nuit && <path d="M84 36H104V60H84ZM136 36H168V62H136Z" fill="#0b4a32" />}
      </g>
      {!nuit && (tel ? <Marcheur typeId={3} x={600} y={346} taille={0.42} duree={46} deja={0.55} bords={milieu} simple /> : <>
        <Marcheur typeId={1} x={300} y={356} taille={0.42} duree={96} deja={0.22} />
        <Marcheur typeId={3} x={1330} y={318} taille={0.4} duree={84} deja={0.5} gauche />
        <Marcheur typeId={1} x={860} y={350} taille={0.4} duree={104} deja={0.63} />
      </>)}
      <path d="M0 520C360 452 760 512 1060 486C1240 470 1360 482 1440 470V640H0Z" fill="var(--pres)" />
      {nuit ? <>
        <Dort typeId={3} x={716} y={396} taille={0.74} rythme={5.2} simple={tel} /><Dort typeId={4} x={1012} y={404} taille={0.7} retourne rythme={4.4} simple={tel} />
        {!tel && <><Dort typeId={1} x={60} y={420} taille={0.72} rythme={5.8} /><Dort typeId={3} x={330} y={408} taille={0.6} retourne rythme={4.8} /></>}
      </> : tel ? <Marcheur typeId={4} x={800} y={428} taille={0.62} duree={38} deja={0.6} bords={milieu} simple /> : <>
        <Marcheur typeId={2} x={160} y={416} taille={0.8} duree={70} deja={0.31} />
        <Marcheur typeId={4} x={800} y={428} taille={0.62} duree={58} deja={0.52} />
        <Marcheur typeId={1} x={1040} y={404} taille={0.78} duree={78} deja={0.34} gauche />
      </>}
      <path d="M0 604C420 556 900 616 1440 566V640H0Z" fill="var(--devant)" />
      {nuit ? <>
        <Dort typeId={1} x={400} y={336} taille={1.68} rythme={6} simple={tel} /><Dort typeId={2} x={1200} y={380} taille={1.42} retourne rythme={5.4} simple={tel} />
        {/* L'ombre de la nuit se pose sur la ferme, pas sur le ciel. La fenêtre reste allumée. */}
        <path d="M0 372C240 318 480 352 760 330C1040 306 1240 330 1440 300V640H0Z" fill="#06182b" opacity=".3" />{arbres}
        <path d="M187 381H203V400H187ZM229 381H254V402H229Z" fill="#ffd35c" />
      </> : <><Pose typeId={1} x={400} y={336} taille={1.68} rythme={7} deja={1} simple={tel} /><Pose typeId={2} x={1200} y={380} taille={1.42} retourne rythme={9.4} deja={6.2} simple={tel} /></>}
      <path d="M0 632C420 598 900 646 1440 606V640H0Z" fill="#07281c" />
    </svg>
  );
}

/** Le bas de la page de l'expert : quelques poulets qui picorent sur la colline. Les plus proches sont à droite, là où le téléphone regarde. */
export function Colline() {
  const colline = useRef<SVGSVGElement>(null);
  usePause(colline);
  return (
    <svg className="colline" ref={colline} viewBox="0 0 1440 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <path d="M0 190C300 120 700 210 1000 158C1200 124 1340 142 1440 122V300H0Z" fill="#17683f" />
      <Pose typeId={1} x={250} y={84} taille={0.5} rythme={8.2} deja={3} /><Pose typeId={3} x={620} y={92} taille={0.56} retourne rythme={6.6} deja={1.4} />
      <Pose typeId={4} x={815} y={104} taille={0.5} rythme={7.4} deja={4} /><Pose typeId={2} x={935} y={54} taille={0.86} rythme={9} deja={2.2} />
      <path d="M0 262C420 226 900 284 1440 232V300H0Z" fill="#0b4a32" /><Pose typeId={1} x={1410} y={30} taille={1.28} retourne rythme={7.8} deja={5} />
      <path d="M0 290C420 270 900 296 1440 276V300H0Z" fill="#07281c" />
    </svg>
  );
}

// La troupe grandit avec le nombre demandé : un poulet de plus à chaque pas jusqu'à cinq, puis elle prend du monde de loin en loin. Jamais plus de douze. Du fond vers l'avant, pour que chacun se place derrière le suivant.
const TROUPE: readonly (readonly [seuil: number, typeId: number, x: number, y: number, taille: number, retourne?: boolean])[] = [
  [200, 3, 60, 28, 0.6], [50, 1, 176, 20, 0.62], [150, 2, 330, 22, 0.62, true], [300, 4, 392, 26, 0.58], [5, 1, 20, 90, 0.8], [10, 3, 140, 70, 0.86], [3, 2, 270, 84, 0.84, true],
  [2, 1, 330, 60, 0.95], [100, 2, 462, 112, 0.7, true], [4, 4, 110, 140, 0.7], [1, 1, 230, 120, 1], [20, 3, 400, 150, 0.78],
];
/** Sur la fiche : la même règle, avec le poulet de l'offre, en ligne. Il en vient un à chaque appui jusqu'à cinq, puis le deuxième rang se remplit. */
const RANG: readonly (readonly [seuil: number, x: number, y: number, taille: number, retourne?: boolean])[] = [
  [20, 72, 8, 0.52], [100, 176, 5, 0.54], [50, 372, 8, 0.52, true], [200, 372, 6, 0.53], [150, 562, 5, 0.54, true], [300, 536, 9, 0.5],
  [1, 0, 30, 0.7], [2, 108, 36, 0.67], [3, 326, 32, 0.69, true], [4, 314, 37, 0.66], [5, 414, 31, 0.69], [10, 634, 36, 0.67, true],
];
export function Rang({ quantite, typeId }: { quantite: number; typeId: number }) {
  const rang = useRef<SVGSVGElement>(null), simple = useTelephone();
  usePause(rang);
  return (
    <svg className="troupe" ref={rang} viewBox="0 0 640 158" aria-hidden="true">
      {RANG.map(([seuil, x, y, taille, retourne], i) => quantite >= seuil && (
        <g className="venu" key={seuil} style={{ '--v': `${5.4 + i * 0.83}s`, '--s': `${-i * 1.7}s`, '--i': i % 6 } as CSSProperties}><Silhouette typeId={typeId} x={x} y={y} taille={taille} retourne={retourne} simple={simple} vit /></g>
      ))}
    </svg>
  );
}

export function Troupe({ quantite }: { quantite: number }) {
  const troupe = useRef<SVGSVGElement>(null);
  usePause(troupe);
  return (
    <svg className="troupe" ref={troupe} viewBox="0 0 610 324" aria-hidden="true">
      {TROUPE.map(([seuil, typeId, x, y, taille, retourne], i) => quantite >= seuil && (
        <g className="venu" key={i} style={{ '--v': `${5.4 + i * 0.83}s`, '--s': `${-i * 1.7}s`, '--i': i % 5 } as CSSProperties}><Silhouette typeId={typeId} x={x} y={y} taille={taille} retourne={retourne} vit /></g>
      ))}
    </svg>
  );
}
