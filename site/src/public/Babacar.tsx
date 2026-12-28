import { useEffect, useRef } from 'react';
import { lienWhatsApp } from '../../../partage/metier.ts';
import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { Poulet } from '../Poulet.tsx';
import { Assiette } from './Dessins.tsx';
import { useContenu } from './Donnees.tsx';
import { Ecrire } from './Ecrire.tsx';
import { Heure } from './Heure.tsx';
import { calme } from './mouvement.ts';
import { Voix } from './Voix.tsx';

/** Le trait part de l'éleveur, fait le tour du nom de Babacar et arrive chez le client. Il se dessine au défilement. */
function useFil() {
  const chemin = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = chemin.current;
    if (!c) return;
    const traits = [...c.querySelectorAll<SVGPathElement>('.fil path')], avance = traits[1]!, etapes = [...c.querySelectorAll('.etape, .nom')], fixe = calme();
    let demande = 0;
    const dessiner = () => {
      demande = 0;
      const b = c.getBoundingClientRect();
      const x = fixe ? 1 : Math.max(0, Math.min(1, (innerHeight * 0.86 - b.top) / (b.height + innerHeight * 0.08)));
      avance.style.strokeDashoffset = String(1 - x);
      etapes.forEach((e, i) => e.classList.toggle('ok', x > [0.1, 0.34, 0.96][i]!));
    };
    const defiler = () => { demande ||= requestAnimationFrame(dessiner); };
    const tracer = () => {
      const b = c.getBoundingClientRect(), boite = (q: string) => { const r = c.querySelector(q)!.getBoundingClientRect(); return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, haut: r.top - b.top, bas: r.bottom - b.top }; };
      if (!b.width) return;
      const a = boite('.un .rond'), n = boite('.nom'), z = boite('.deux .rond'), tel = innerWidth <= 760;
      const r = tel ? 26 : 64, w = b.width, d = w + (tel ? 9 : 34), h = n.haut - (tel ? 4 : 6), s = n.bas + (tel ? 6 : 10);
      const trait = `M${a.x} ${-b.height}V${h - r}Q${a.x} ${h} ${a.x + r} ${h}C${w * 0.4} ${h - r * 0.3} ${w * 0.7} ${h + r * 0.2} ${d - r} ${h}Q${d} ${h} ${d} ${h + r}V${s - r}Q${d} ${s} ${d - r} ${s}`
        + `C${w * 0.8} ${s + r * 0.25} ${z.x + w * 0.2} ${s - r * 0.2} ${z.x + r} ${s}Q${z.x} ${s} ${z.x} ${s + r}V${z.y}`;
      traits.forEach((t) => t.setAttribute('d', trait));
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

/** Sa licence et son expérience, en deux mots, pour la page de l'expert. Sur l'accueil, sa phrase le dit déjà. */
export function Reperes() {
  const { t } = useLangue();
  return <ul className="reperes">{t('bab_r').map((r) => <li key={r}>{r}</li>)}</ul>;
}

/** Babacar, au centre. Ses photos et son vocal prennent leur place quand ils existent ; sans eux, son nom porte la page. */
export function Babacar() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  const chemin = useFil();
  const a = contenu?.accueil;
  // Les zones viennent des offres visibles, jamais d'une liste écrite d'avance.
  const zones = [...new Set(contenu?.offres.filter((o) => o.stock > 0).map((o) => o.zone))];
  return (
    <div className="bab band"><div className="wrap">
      <div className="chemin" ref={chemin}>
        <svg className="fil" aria-hidden="true"><path /><path className="a" pathLength={1} /></svg>
        <div className="etape un"><div className="rond"><Poulet typeId={1} /></div><div><strong>{t('e1_h')}</strong><p>{zones.length ? remplir(t('e1_p'), { zones: zones.join(', ') }) : t('e1_vide')}</p></div></div>
        <h2 className="nom">{t('e2_h')}</h2>
        <div className="etape deux"><div className="rond"><Assiette /></div><div><strong>{t('e3_h')}</strong><p>{t('e3_p')}</p></div></div>
      </div>
      <div className={a?.photoUrl ? 'rencontre visage' : 'rencontre'}>
        {a?.photoUrl && <div className="portrait"><img src={a.photoUrl} alt="Babacar" loading="lazy" /></div>}
        <div className="dit">
          <p className="qui">{t('bab_p')}</p>
          {a?.vocalUrl && <Voix url={a.vocalUrl} />}
          <Heure />
          <Ecrire />
        </div>
        {a && <div className="quest"><h3>{t('ex_q')}</h3>{t('ex_qs').map((q) => <a key={q} href={lienWhatsApp(a.whatsapp, `${t('bonjour')} ${q}`)} target="_blank" rel="noopener noreferrer">{q}</a>)}</div>}
      </div>
      {(a?.photoTravailUrl || a?.photoLivraisonUrl) && (
        <div className="autour">
          {a.photoTravailUrl && <img src={a.photoTravailUrl} alt={t('a_travail')} loading="lazy" />}
          {a.photoLivraisonUrl && <img src={a.photoLivraisonUrl} alt={t('a_livraison')} loading="lazy" />}
        </div>
      )}
    </div></div>
  );
}
