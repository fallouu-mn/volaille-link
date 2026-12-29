/**
 * Exécuté dans la page. Rend la liste de ce qui se superpose : deux textes, un texte et un bouton, une image, un dessin ou le trait de Babacar ;
 * un texte caché par autre chose ; un poulet coupé dans la troupe. Les dessins de fond (collines, ciel) et les noms sur la carte ne comptent pas.
 */
export async function superpositions(): Promise<string[]> {
  // On mesure ce qui est affiché : le trait orange se redessine juste avant chaque image, et un PC chargé peut la rendre en retard.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const pb = new Set<string>(), fenetre = document.querySelector('dialog[open] .corps');
  type Boite = { l: number; r: number; t: number; b: number };
  const boite = (e: Element): Boite => { const b = e.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; };
  const croise = (a: Boite, b: Boite): boolean => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const fixe = (e: Element | null, haut: Element): boolean => { for (; e && e !== haut; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return true; return false; };
  const dire = (s: string): string => `« ${s.trim().replace(/\s+/g, ' ').slice(0, 40)} »`;
  const voir = (e: Element): boolean => e.checkVisibility({ visibilityProperty: true, opacityProperty: true } as CheckVisibilityOptions);

  /** « Vivant ou prêt à cuire » : chaque côté s'arrête au curseur. La part coupée d'un texte ne se voit pas, elle ne compte pas. */
  const visible = (e: Element, b: Boite): Boite => {
    const duo = e.closest('.duo'), barre = duo?.querySelector('.barre');
    if (!duo || !barre || !e.closest('.p1, .p2')) return b;
    const x = boite(barre), limite = (x.l + x.r) / 2;
    return e.closest('.p1') ? { ...b, r: Math.min(b.r, limite) } : { ...b, l: Math.max(b.l, limite) };
  };
  /** Une image détourée a des bords transparents : seul ce qui est peint compte. */
  const peint = async (img: HTMLImageElement, z: Boite): Promise<boolean> => {
    img.loading = 'eager';
    await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    const b = boite(img), c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = 200; c.height = 200; x.drawImage(img, 0, 0, 200, 200);
    const l = Math.max(0, Math.floor((z.l - b.l) / (b.r - b.l) * 200)), t = Math.max(0, Math.floor((z.t - b.t) / (b.b - b.t) * 200)), r = Math.min(200, Math.ceil((z.r - b.l) / (b.r - b.l) * 200)), h = Math.min(200, Math.ceil((z.b - b.t) / (b.b - b.t) * 200));
    if (r <= l || h <= t) return false;
    const d = x.getImageData(l, t, r - l, h - t).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! > 60) n++;
    return n > 6;
  };

  // Collé sous la page, le pied de page passe exprès derrière elle : on le mesure à sa place. Collé, il a son essai dans finitions.test.ts.
  const pied = document.querySelector('footer');
  if (pied) pied.style.position = 'relative';

  for (const zone of fenetre ? [[fenetre]] : [[document.querySelector('header')!], [document.querySelector('main')!, document.querySelector('footer')!], [document.querySelector('nav.bas')!]]) {
    const textes: { e: Element; mot: string; b: Boite }[] = [];
    for (const racine of zone) {
      if (!voir(racine)) continue;
      const marche = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
      for (let n = marche.nextNode(); n; n = marche.nextNode()) {
        const e = n.parentElement!, mot = n.textContent ?? '';
        if (!mot.trim() || e.closest('.cache, .geo, .roue, .piege, datalist, option, script, title') || !voir(e) || fixe(e, racine)) continue;
        const taille = parseFloat(getComputedStyle(e).fontSize), r = document.createRange();
        r.selectNodeContents(n);
        // La hauteur des lettres, pas celle de la ligne : deux lignes serrées ne se touchent pas.
        for (const q of r.getClientRects()) if (q.width > 2 && e.clientWidth !== 1) { const m = (q.top + q.bottom) / 2, b = visible(e, { l: q.left, r: q.right, t: m - taille * 0.38, b: m + taille * 0.38 }); if (b.r - b.l > 2) textes.push({ e, mot, b }); }
      }
      for (const e of racine.querySelectorAll('.compteur')) textes.push({ e, mot: e.getAttribute('aria-label') ?? '', b: boite(e) });
    }
    for (let i = 0; i < textes.length; i++) for (let j = i + 1; j < textes.length; j++) if (textes[i]!.e !== textes[j]!.e && croise(textes[i]!.b, textes[j]!.b)) pb.add(`${dire(textes[i]!.mot)} et ${dire(textes[j]!.mot)}`);

    const choses = zone.flatMap((z) => [...z.querySelectorAll('.btn, button, input:not([type=range]), select, img, dd.r, .jour, .rond, .img, .portrait, svg:not(.scene, .fil, .colline, .troupe, .ciel, .lune, .sol, .guir, .defile svg, .corde, .perche), .lum, .defile .dod, .corde .dod, .perche .p, .scene > g, .scene circle, .troupe .venu, .colline > g')])
      .filter((e) => voir(e) && !e.closest('.geo, .piege') && !fixe(e, zone[0]!));
    for (const t of textes) for (const c of choses) {
      if (c.contains(t.e) || t.e.contains(c)) continue;
      const b = boite(c);
      // Un poulet qui marche passe partout sur sa ligne.
      if (c.matches('.marche')) { b.l = 0; b.r = innerWidth; }
      if (!croise(t.b, b)) continue;
      // La mention « Photo d'illustration » est posée exprès sur sa photo.
      if (t.e.matches('.illu') && t.e.parentElement?.contains(c)) continue;
      if (c instanceof HTMLImageElement && c.matches('.g') && !await peint(c, t.b)) continue;
      pb.add(`${dire(t.mot)} et ${c.tagName.toLowerCase()}${c.getAttribute('class') ? `.${c.getAttribute('class')!.split(' ')[0]}` : ''} ${dire(c.textContent ?? '')}`);
    }
    const portraits = zone.flatMap((z) => [...z.querySelectorAll('.portrait')]).map(boite);
    for (const trait of zone.flatMap((z) => [...z.querySelectorAll<SVGPathElement>('.fil .a')])) {
      const m = trait.getScreenCTM()!, long = trait.getTotalLength(), cadre = boite(trait.closest('.bab, .suivi, .rempli')!);
      if (long < 100) pb.add('le trait orange n’est pas dessiné');
      for (let i = 0; i < long; i += 5) { const p = trait.getPointAtLength(i).matrixTransform(m); if (p.y < cadre.t) continue; const ici = { l: p.x - 4, r: p.x + 4, t: p.y - 4, b: p.y + 4 }; if (portraits.some((f) => croise(ici, f))) pb.add('le trait orange et la photo de Babacar'); for (const t of textes) if (croise(ici, t.b)) pb.add(`le trait orange et ${dire(t.mot)}`); }
    }

    // Rien ne recouvre un texte : on l'amène au milieu de l'écran, puis on regarde ce qui est au-dessus.
    const vus = new Set<Element>();
    for (const { e, mot } of textes) {
      if (vus.has(e) || !voir(e) || e.closest('header, nav.bas, svg, .compteur')) continue;
      vus.add(e);
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = document.createRange(); r.selectNodeContents(e);
      for (const q of [...r.getClientRects()].map((z) => { const v = visible(e, { l: z.left, r: z.right, t: z.top, b: z.bottom }); return { left: v.l, right: v.r, top: v.t, bottom: v.b, width: v.r - v.l }; })) for (const x of [q.left + 3, (q.left + q.right) / 2, q.right - 3]) {
        const y = (q.top + q.bottom) / 2, dessus = q.width > 6 && y > 0 && y < innerHeight ? document.elementFromPoint(x, y) : null;
        if (dessus && !e.contains(dessus) && !dessus.contains(e)) pb.add(`${dire(mot)} est caché par ${dessus.tagName.toLowerCase()}.${dessus.getAttribute('class') ?? ''}`);
      }
    }
  }

  const troupe = document.querySelector('.troupe');
  if (troupe && !fenetre) {
    const s = boite(troupe), sol = boite(document.querySelector('footer')!);
    for (const p of troupe.querySelectorAll('.venu')) { const b = boite(p); if (b.b > Math.min(s.b, sol.t) + 0.5) pb.add('un poulet de la troupe a les pattes coupées'); if (b.l < Math.max(s.l, 0) - 0.5 || b.r > Math.min(s.r, innerWidth) + 0.5) pb.add('un poulet de la troupe est coupé sur le côté'); }
  }
  const colline = document.querySelector('.colline');
  if (colline && !fenetre) for (const p of colline.querySelectorAll('g')) if (boite(p).b > boite(colline).b + 0.5) pb.add('un poulet de la colline a les pattes coupées');
  if (document.documentElement.scrollWidth > innerWidth || (fenetre && fenetre.scrollWidth > fenetre.clientWidth)) pb.add('la page déborde sur le côté');
  if (pied) pied.style.position = '';
  return [...pb];
}
