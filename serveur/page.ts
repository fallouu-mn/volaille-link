import { readFileSync } from 'node:fs';
import { manques } from '../partage/legal.ts';
import { avecNom, PAGES, PAGES_LEGALES, pageFiche, type MotsPage } from '../partage/pages.ts';
import type { Base } from './base.ts';

/** ADRESSE_SITE : la vraie adresse du site, écrite sur la carte, dans les textes à partager et pour Google. Vide tant que Babacar n'en a pas. `undefined` : elle est mal écrite. */
export function lireAdresseSite(valeur: string | undefined): string | null | undefined {
  const v = valeur?.trim().replace(/\/$/, '');
  if (!v) return null;
  return /^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}$/i.test(v) && v.length <= 60 ? v.toLowerCase() : undefined;
}

/**
 * L'adresse écrite pour Google et WhatsApp : ADRESSE_SITE si elle est réglée, sinon celle de la demande. C'est le seul endroit qui la choisit.
 * `null` : le nom d'hôte n'est pas ordinaire. Il serait écrit dans la page, donc on n'écrit rien.
 */
export const adresseDe = (adresseSite: string | null, hote: string | undefined, enLigne: boolean): string | null =>
  adresseSite ?? (hote && /^[a-z0-9.-]{1,200}(:\d{1,5})?$/i.test(hote) ? `${enLigne ? 'https' : 'http'}://${hote}` : null);

/** Les pages que Google peut montrer. Les pages légales s'ajoutent seules le jour où elles sont publiées. */
const publiees = (): Record<string, MotsPage> => ({ ...PAGES, ...(manques().length === 0 && PAGES_LEGALES) });

export interface PageDemandee { chemin: string; mots: MotsPage }
/**
 * Trouve la page publique demandée, ou `null` : l'espace de Babacar, une page pas publiée, une offre retirée.
 * Les noms des poulets viennent de `offre_publique`. Ouvrir une page n'est pas compté par la limite d'envois : une seule lecture sert donc à tous pendant `memoire` ms.
 * La base peut dormir : après `patience` ms, la page part avec des mots qui vont à tous les poulets.
 */
export function chercheurDePages(base: Base, { patience = 700, memoire = 10_000 } = {}): (url: string) => Promise<PageDemandee | null> {
  let noms: Promise<Map<number, string> | null> | undefined, lusLe = 0, enCours = false;
  const lire = (): Promise<Map<number, string> | null> => {
    if (noms && (enCours || Date.now() - lusLe < memoire)) return noms;
    enCours = true;
    const demander = async () => new Map((await base.query<{ id: number; nom: string }>('SELECT id, nom_fr AS nom FROM offre_publique')).rows.map((o) => [o.id, o.nom]));
    return noms = demander().catch(() => null).finally(() => { enCours = false; lusLe = Date.now(); });
  };
  return async (url) => {
    const chemin = url.split('?')[0]!.toLowerCase().replace(/(?<=.)\/+$/, ''), pages = publiees();
    if (Object.hasOwn(pages, chemin)) return { chemin, mots: pages[chemin]! };
    const id = /^\/offre\/([1-9]\d{0,8})$/.exec(chemin)?.[1];
    if (!id) return null;
    let minuteur: NodeJS.Timeout | undefined;
    const lus = await Promise.race([lire(), new Promise<null>((fin) => { minuteur = setTimeout(() => fin(null), patience); })]);
    clearTimeout(minuteur);
    if (!lus) return { chemin, mots: pageFiche(null) };
    const nom = lus.get(Number(id));
    return nom === undefined ? null : { chemin, mots: pageFiche(nom) };
  };
}

const propre = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * La page du site, avec son titre, sa description et l'adresse complète de l'image de partage : WhatsApp n'accepte pas une adresse courte.
 * `bandeau` : ce que la version d'essai ajoute en haut de chaque page.
 */
export function lirePage(fichier: string, bandeau = ''): (adresse: string | null, page: PageDemandee | null) => string {
  const modele = readFileSync(fichier, 'utf8').replace('<body>', () => `<body>${bandeau}`);
  return (adresse, page) => {
    let html = modele;
    if (page) {
      const titre = propre(page.mots.titre), description = propre(page.mots.description);
      html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${propre(avecNom(page.mots.titre))}</title>`)
        .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g, (_, debut: string) => debut + description)
        .replace(/(<meta property="og:title" content=")[^"]*/, (_, debut: string) => debut + titre);
    }
    if (!adresse) return html;
    const image = `${adresse}/images/partage.jpg`, ici = page && adresse + page.chemin;
    return html.replace('</head>', () => `${ici ? `  <link rel="canonical" href="${ici}" />
    <meta property="og:url" content="${ici}" />
  ` : ''}  <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:image" content="${image}" />
  </head>`);
  };
}

/**
 * robots.txt et sitemap.xml. L'espace n'est cité dans aucun des deux : sa consigne « noindex » suffit, et Google doit pouvoir la lire.
 * Les offres n'y sont pas : elles changent chaque jour, et Google les trouve depuis la liste.
 */
export function pourGoogle(url: string, adresse: string | null): { type: string; texte: string } | null {
  const chemin = url.split('?')[0];
  if (chemin === '/robots.txt') return { type: 'text/plain; charset=utf-8', texte: `User-agent: *\nAllow: /\n${adresse ? `\nSitemap: ${adresse}/sitemap.xml\n` : ''}` };
  if (chemin !== '/sitemap.xml' || !adresse) return null;
  return { type: 'application/xml; charset=utf-8', texte: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(publiees()).map((c) => `  <url><loc>${adresse}${c}</loc></url>`).join('\n')}\n</urlset>\n` };
}
