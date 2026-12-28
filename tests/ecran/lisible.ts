import sharp from 'sharp';
import type { Onglet } from './navigateur.ts';

const clair = (v: number): number => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const eclat = (c: ArrayLike<number>, i = 0): number => 0.2126 * clair(c[i]!) + 0.7152 * clair(c[i + 1]!) + 0.0722 * clair(c[i + 2]!);
const contraste = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

interface Texte { cote: 'p1' | 'p2'; mots: string; couleur: string; gros: boolean; g: number; d: number; h: number; b: number }
/**
 * « Vivant ou prêt à cuire » : le vrai contraste de chaque texte, point par point, pour chaque place du curseur.
 * L'écran est pris avec les mots, puis sans ceux d'un côté, puis sans ceux de l'autre. Là où deux images diffèrent, il y a une lettre de ce côté, même si elle en est sortie,
 * et l'image sans les mots dit ce qu'il y a derrière.
 * Une image, un bord ou une couleur dessous se voient donc. Rend les textes qui se lisent mal : moins de 4,5, ou moins de 3 pour un grand titre.
 */
export async function malLus(o: Onglet, places: readonly number[]): Promise<{ mal: string[]; mesures: number; pire: number }> {
  await o.lire(`(async()=>{await document.fonts.ready;const s=document.createElement('style');s.textContent='.sans-p1 .duo .p1 *,.sans-p2 .duo .p2 *{color:transparent!important}';document.head.append(s);
    const l=[...document.querySelectorAll('.duo img')];l.forEach(i=>i.loading='eager');await Promise.all(l.map(i=>i.decode()));document.querySelector('.duo').scrollIntoView({block:'start',behavior:'instant'})})()`);
  const photo = async () => sharp(Buffer.from((await o.cmd('Page.captureScreenshot', { format: 'png' })).data, 'base64')).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const mal = new Set<string>();
  let mesures = 0, pire = Infinity;
  for (const p of places) {
    await o.lire(`(()=>{const i=document.querySelector('.duo input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,'${p}');i.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})()`);
    const textes = await o.lire<Texte[]>(`[...document.querySelectorAll('.duo h2,.duo p,.duo small')].map(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e),t=parseFloat(c.fontSize);
      return{cote:e.closest('.p1')?'p1':'p2',mots:e.textContent,couleur:c.color,gros:t>=24||(t>=18.66&&c.fontWeight>=700),g:r.left,d:r.right,h:r.top,b:r.bottom}})`);
    const avec = await photo();
    const cache = async (cote: Texte['cote']) => { await o.lire(`document.documentElement.classList.add('sans-${cote}')`); const p = await photo(); await o.lire(`document.documentElement.classList.remove('sans-${cote}')`); return p; };
    const sansMots = { p1: await cache('p1'), p2: await cache('p2') };
    const { width: large, height: haut } = avec.info;
    for (const t of textes) {
      const sans = sansMots[t.cote], encre = eclat(t.couleur.match(/\d+/g)!.map(Number)), vus: number[] = [];
      for (let y = Math.max(0, Math.floor(t.h)); y < Math.min(haut, t.b); y++) for (let x = Math.max(0, Math.ceil(t.g)); x < Math.min(large, Math.floor(t.d)); x++) {
        const i = (y * large + x) * 3;
        if (Math.abs(avec.data[i]! - sans.data[i]!) + Math.abs(avec.data[i + 1]! - sans.data[i + 1]!) + Math.abs(avec.data[i + 2]! - sans.data[i + 2]!) > 24) vus.push(contraste(encre, eclat(sans.data, i)));
      }
      if (vus.length < 10) continue;
      mesures++;
      vus.sort((a, b) => a - b);
      const faible = vus[Math.floor(vus.length * 0.02)]!;
      pire = Math.min(pire, faible);
      if (faible < (t.gros ? 3 : 4.5)) mal.add(`« ${t.mots} », curseur à ${p} % : ${faible.toFixed(2)}`);
    }
  }
  return { mal: [...mal], mesures, pire };
}
