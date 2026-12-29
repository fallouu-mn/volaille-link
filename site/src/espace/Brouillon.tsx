import { useLayoutEffect, useRef, useState, type ComponentProps } from 'react';

/*
 * Ce que Babacar écrit reste dans ce téléphone, champ par champ, jusqu'à l'enregistrement : fermer, changer de page, recharger
 * ou perdre la connexion ne perd rien. Tout s'efface à l'enregistrement et à la déconnexion. Un mot de passe n'est jamais gardé.
 */
const PREFIXE = 'vl-brouillon-';
type Valeurs = Record<string, string>;
/** `photo` : une photo était choisie. Elle ne se garde pas, on demande de la remettre. */
interface Garde { v: Valeurs; photo: boolean }

export function lireBrouillon(cle: string): Garde | null {
  try {
    const g = JSON.parse(localStorage.getItem(PREFIXE + cle) ?? 'null') as Garde | null;
    return g && typeof g.v === 'object' && g.v && Object.keys(g.v).length ? g : null;
  } catch { return null; }
}
export function garderBrouillon(cle: string, g: Garde): void {
  try { if (Object.keys(g.v).length) localStorage.setItem(PREFIXE + cle, JSON.stringify(g)); else localStorage.removeItem(PREFIXE + cle); } catch { /* navigation privée : le formulaire marche quand même */ }
}
export const oublierBrouillon = (cle: string): void => garderBrouillon(cle, { v: {}, photo: false });
/** À la déconnexion : plus rien de Babacar dans ce téléphone. */
export function oublierBrouillons(): void {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIXE)) localStorage.removeItem(k); } catch { /* rien n'était gardé */ }
}

type Champ = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const champs = (f: HTMLFormElement): Champ[] => [...f.elements].filter((e): e is Champ => 'name' in e && Boolean(e.name) && !(e instanceof HTMLButtonElement) && !['file', 'password', 'hidden'].includes((e as HTMLInputElement).type));
const aCocher = (e: Champ): e is HTMLInputElement => e instanceof HTMLInputElement && (e.type === 'checkbox' || e.type === 'radio');
function valeurs(f: HTMLFormElement): Valeurs {
  const v: Valeurs = {};
  for (const e of champs(f)) {
    if (!aCocher(e)) v[e.name] = e.value;
    else if (e.type === 'checkbox') v[e.name] = e.checked ? 'oui' : 'non';
    else if (e.checked) v[e.name] = e.value;
  }
  return v;
}
/** Remplit un champ comme si Babacar l'écrivait : React voit le changement, et les champs qui en dépendent apparaissent. */
function ecrire(e: Champ, valeur: string): void {
  if (aCocher(e)) { if (e.type === 'radio' ? e.value === valeur && !e.checked : e.checked !== (valeur === 'oui')) e.click(); return; }
  if (e.value === valeur || (e instanceof HTMLSelectElement && ![...e.options].some((o) => o.value === valeur))) return;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value')!.set!.call(e, valeur);
  for (const quoi of ['input', 'change']) e.dispatchEvent(new Event(quoi, { bubbles: true }));
}
const suite = () => new Promise<void>((ok) => { setTimeout(ok, 0); });

export const Commence = ({ continuer, recommencer }: { continuer: () => void; recommencer: () => void }) => (
  <div className="sur commence">
    <p><b>Vous aviez commencé.</b><br />Ce que vous avez écrit est gardé dans ce téléphone.</p>
    <button type="button" className="btn or" onClick={continuer}>Continuer</button>
    <button type="button" className="link" onClick={recommencer}>Recommencer</button>
  </div>
);

/** Un formulaire qui se souvient. `cle` dit lequel : « eleveur-12 » pour modifier, « eleveur » pour un nouveau. */
export function Formulaire({ cle, onInput, children, ...reste }: ComponentProps<'form'> & { cle: string }) {
  const forme = useRef<HTMLFormElement>(null), depart = useRef<Valeurs>({}), photo = useRef(false), enReprise = useRef(false);
  const [garde] = useState(() => lireBrouillon(cle));
  const [etat, setEtat] = useState<'question' | 'neuf' | 'repris'>(garde ? 'question' : 'neuf');

  useLayoutEffect(() => {
    const f = forme.current;
    if (!f) return;
    depart.current = valeurs(f);
    if (etat !== 'repris' || !garde) return;
    enReprise.current = true;
    void (async () => {
      // Un choix en fait apparaître un autre : la date, le nom d'un nouveau poulet… On repasse jusqu'à ce que tout soit là.
      for (let i = 0; i < 4; i++) {
        for (const nom of Object.keys(garde.v)) for (const e of champs(f)) if (e.name === nom && e.isConnected) ecrire(e, garde.v[nom]!);
        await suite();
      }
      enReprise.current = false;
    })();
  }, [etat, garde]);

  const noter: ComponentProps<'form'>['onInput'] = (e) => {
    onInput?.(e);
    if ((e.target as HTMLInputElement).type === 'file') photo.current = true;
    if (enReprise.current || !forme.current) return;
    // Seulement ce qui a changé : une fiche modifiée ailleurs entre-temps garde ses autres valeurs.
    const v = Object.fromEntries(Object.entries(valeurs(forme.current)).filter(([nom, x]) => x !== (depart.current[nom] ?? '')));
    garderBrouillon(cle, { v, photo: photo.current });
  };

  if (etat === 'question') return <Commence continuer={() => setEtat('repris')} recommencer={() => { oublierBrouillon(cle); setEtat('neuf'); }} />;
  return <form noValidate {...reste} ref={forme} onInput={noter}>{etat === 'repris' && garde?.photo && <p className="avertit">La photo n’a pas pu être gardée. Remettez-la.</p>}{children}</form>;
}
