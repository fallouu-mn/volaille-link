import { useEffect, useRef } from 'react';
import { taillesPhoto } from '../../../partage/babacar.ts';
import { lienWhatsApp } from '../../../partage/metier.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Poulet } from '../Poulet.tsx';
import { Assiette } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { pointe } from './Fil.tsx';
import { Heure } from './Heure.tsx';
import { calme, useTelephone } from './mouvement.ts';
import { Voix } from './Voix.tsx';

/** Le trait part de l'éleveur, fait le tour du nom de Babacar et arrive chez le client. Il se dessine au défilement. */
function useFil() {
  const chemin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = chemin.current;
    if (!c) return;
    const traits = [...c.querySelectorAll<SVGPathElement>('.fil path')], avance = traits[1]!, sortie = traits[2]!, section = c.closest('.bab')!, etapes = [...c.querySelectorAll('.etape, .nom')], fixe = calme();
    let demande = 0, bas = 1, long = 1;
    const dessiner = () => {
      demande = 0;
      const b = c.getBoundingClientRect();
      const x = fixe ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.86 - b.top) / (b.height + innerHeight * 0.08)));
      avance.style.strokeDashoffset = String(1 - x);
      sortie.style.strokeDashoffset = String(fixe ? 0 : 1 - Math.max(0, Math.min(1, (pointe() - b.top - bas) / long)));
      etapes.forEach((e, i) => e.classList.toggle('ok', x > [0.1, c.querySelector('.lui') ? 0.26 : 0.34, 0.96][i]!));
    };
    const defiler = () => { demande ||= requestAnimationFrame(dessiner); };
    const tracer = () => {
      const b = c.getBoundingClientRect(), boite = (q: string) => { const r = c.querySelector(q)!.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, haut: r.top - b.top, bas: r.bottom - b.top }; };
      if (!b.width) return;
      const a = boite('.un .rond'), n = boite('.nom'), z = boite('.deux .rond'), tel = innerWidth <= 760;
      const r = tel ? 26 : 64, w = b.width, d = w + (tel ? 9 : 34), h = n.haut - (tel ? 4 : 6), s = n.bas + (tel ? 6 : 10);
      const cote = parseFloat(getComputedStyle(section).paddingLeft) / 2 - b.left, lui = c.querySelector('.lui'), x = lui ? cote : z.x, q0 = Math.min(r, z.x - x);
      // Avec sa photo sous son nom, le trait descend dans la marge : il ne passe jamais sur le visage.
      const trait = `M${a.x} ${lui ? section.getBoundingClientRect().top - b.top - 40 : -b.height}V${h - r}Q${a.x} ${h} ${a.x + r} ${h}C${w * 0.4} ${h - r * 0.3} ${w * 0.7} ${h + r * 0.2} ${d - r} ${h}Q${d} ${h} ${d} ${h + r}V${s - r}Q${d} ${s} ${d - r} ${s}`
        + `C${w * 0.8} ${s + r * 0.25} ${x + w * 0.2} ${s - r * 0.2} ${x + r} ${s}Q${x} ${s} ${x} ${s + r}${lui ? `V${z.y - q0}Q${x} ${z.y} ${x + q0} ${z.y}H${z.x}` : `V${z.y}`}`;
      traits.slice(0, 2).forEach((t) => t.setAttribute('d', trait));
      // Du client, il part dans la marge et continue dans la page : voir Fil.tsx.
      const rond = c.querySelector('.deux .rond')!.getBoundingClientRect(), suite = c.nextElementSibling!.getBoundingClientRect().top - b.top, fin = section.getBoundingClientRect().bottom - b.top, m = cote, g = (b.height + suite) / 2, q = Math.min(16, (suite - b.height) / 2);
      bas = rond.bottom - b.top; long = fin - bas;
      sortie.setAttribute('d', `M${z.x} ${bas}V${g - q}Q${z.x} ${g} ${z.x - q} ${g}H${m + q}Q${m} ${g} ${m} ${g + q}V${fin}`);
      dessiner();
    };
    const veille = new ResizeObserver(tracer);
    veille.observe(c);
    void document.fonts?.ready.then(tracer);
    addEventListener('scroll', defiler, { passive: true });
    return () => { veille.disconnect(); removeEventListener('scroll', defiler); cancelAnimationFrame(demande); };
  }, []);
  return chemin;
}

/** « 7 ans », compté depuis l'année de ses débuts. `null` tant que Babacar ne l'a pas donnée : le site n'annonce alors aucun chiffre. */
function useAns(): { ans: string } | null {
  const { t } = useLangue();
  const n = useContenu().contenu?.accueil.experience;
  return !n ? null : { ans: remplir(t(n > 1 ? 'des_ans' : 'un_an'), { n }).replace(' ', '\u00a0') };
}

/** Sa licence et son expérience, en deux mots, pour la page de l'expert. Sur l'accueil, sa phrase le dit déjà. */
export function Reperes() {
  const { t } = useLangue();
  const ans = useAns();
  return <ul className="reperes">{t('bab_r').map((r) => (ans || !r.includes('{ans}')) && <li key={r}>{remplir(r, ans ?? {})}</li>)}</ul>;
}

/** Sa grande photo, dans la taille qui suffit à l'écran. */
export function Portrait({ url, loading }: { url: string; loading?: 'lazy' }) {
  return <div className="portrait"><img src={url} srcSet={taillesPhoto(url)} sizes="(max-width: 860px) 92vw, 600px" alt="Babacar" loading={loading} /></div>;
}

/** Une question toute prête, qui s'ouvre dans WhatsApp. */
export function Question({ texte, numero }: { texte: string; numero: string }) {
  const { t } = useLangue();
  return <a className="question" href={lienWhatsApp(numero, `${t('bonjour')} ${texte}`)} target="_blank" rel="noopener noreferrer">{texte}</a>;
}

/** Babacar, au centre. Ses photos et son vocal prennent leur place quand ils existent ; sans eux, son nom porte la page. */
export function Babacar() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const chemin = useFil(), ans = useAns(), tel = useTelephone();
  const a = contenu?.accueil;
  // Sur téléphone, sa photo vient juste après son nom, puis son vocal. Sur ordinateur, elle est à droite : il regarde vers sa phrase.
  const dessous = tel && !!a?.photoUrl;
  const lui = <>
    {a?.photoUrl && <Portrait url={a.photoUrl} loading="lazy" />}
    <div className="dit">
      <p className="qui">{ans ? remplir(t('bab_p'), ans) : t('bab_sans')}</p>
      {a && <Voix accueil={a} />}
      <Heure />
      <Ecrire />
    </div>
  </>;
  // Les zones viennent des offres visibles, jamais d'une liste écrite d'avance.
  const zones = [...new Set(contenu?.offres.filter((o) => o.stock > 0).map((o) => o.zone))];
  return (
    <div className="bab band"><div className="wrap">
      <h2>{t('bab_h')}</h2>
      <div className="chemin" ref={chemin}>
        <svg className="fil" aria-hidden="true"><path /><path className="a" pathLength={1} /><path className="a s" pathLength={1} /></svg>
        <div className="etape un"><div className="rond"><Poulet typeId={1} /></div><div><strong>{t('e1_h')}</strong><p>{zones.length ? remplir(t('e1_p'), { zones: zones.join(', ') }) : t('e1_vide')}</p></div></div>
        <h3 className="nom">{t('e2_h')}</h3>
        {dessous && <div className="lui">{lui}</div>}
        <div className="etape deux"><div className="rond"><Assiette /></div><div><strong>{t('e3_h')}</strong><p>{t('e3_p')}</p></div></div>
      </div>
      <div className={`rencontre${a?.photoUrl ? ` visage${a.vocalUrl ? ' parlant' : ''}` : ''}`}>
        {!dessous && lui}
        {a && <div className="quest"><h3>{t('ex_q')}</h3>{t('ex_qs').map((q) => <Question key={q} texte={q} numero={a.whatsapp} />)}</div>}
      </div>
      {(a?.photoTravailUrl || a?.photoLivraisonUrl) && (
        <div className="autour">
          {a.photoTravailUrl && <img src={a.photoTravailUrl} alt={t('a_travail')} loading="lazy" />}
          {a.photoLivraisonUrl && <img className="livre-l" src={a.photoLivraisonUrl} alt={t('a_livraison')} loading="lazy" />}
        </div>
      )}
    </div></div>
  );
}
