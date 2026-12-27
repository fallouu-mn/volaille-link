import { readFileSync } from 'node:fs';

/**
 * La page du site, avec l'adresse complète de l'image de partage : WhatsApp n'accepte pas une adresse courte.
 * L'adresse vient de la demande elle-même, donc rien à régler le jour de la mise en ligne.
 */
export function lirePage(fichier: string, enLigne: boolean): (hote: string | undefined) => string {
  const html = readFileSync(fichier, 'utf8');
  return (hote) => {
    // Seulement un nom d'hôte ordinaire : cette valeur est écrite dans la page.
    if (!hote || !/^[a-z0-9.-]{1,200}(:\d{1,5})?$/i.test(hote)) return html;
    const image = `${enLigne ? 'https' : 'http'}://${hote}/images/partage.jpg`;
    return html.replace('</head>', `  <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:image" content="${image}" />
  </head>`);
  };
}
