import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { accordFete, empeche, modeleFete, nomFete, titreFete } from '../../../partage/fetes.ts';
import { jourDakar, joursEntre, type Langue } from '../../../partage/metier.ts';
import type { Aujourdhui, ChangementFete, Fait, FeteEspace, FetePublique, OffrePublique } from '../../../partage/modeles.ts';
import { Fete } from '../public/Fete.tsx';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { enDate, maj } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

type Nommee = Pick<FetePublique, 'code' | 'nomFr'>;
const JOURS = [7, 15, 30, 45, 60, 90];
const avecAnnee = (j: string): string => `${enDate(j)} ${j.slice(0, 4)}`;

/** Où en est cette fête, en une phrase. */
export function etatFete(f: FeteEspace, aujourdhui: string = jourDakar()): string {
  if (f.active) return f.jour ? `Sur le site jusqu’au ${avecAnnee(f.jour)}${modeleFete(f.code).lune && !f.confirmee ? ', date à confirmer' : ''}` : 'Sur le site, jusqu’à ce que vous l’arrêtiez';
  if (f.code === 'FIN_ANNEE') return 'Le 31 décembre, chaque année';
  if (f.code === 'ANNIVERSAIRE') return 'Sans date';
  if (f.code === 'AUTRE' && !f.nomFr) return 'Un mariage, un baptême… Vous écrivez le nom.';
  if (!f.jour) return f.code === 'AUTRE' ? 'Sans date' : 'Il manque la date';
  if (f.jour < aujourdhui) return modeleFete(f.code).lune ? 'Passée. Mettez la date de l’année prochaine.' : 'La date est passée.';
  return `Le ${avecAnnee(f.jour)}${modeleFete(f.code).lune ? f.confirmee ? ', date confirmée' : ', à confirmer' : ''}`;
}

/** « Activer » : tout de suite, ou après son accord quand une autre fête doit s'arrêter. */
function useActiver(active: Nommee | null) {
  const { faire, dire } = useDonnees();
  const [voulue, setVoulue] = useState<Nommee | null>(null), [envoi, setEnvoi] = useState(false);
  const lancer = async (f: Nommee) => {
    setEnvoi(true);
    try { await faire(`${nomFete(f)} est sur le site`, () => appeler<Fait>(`/espace/fetes/${f.code}/activer`, 'POST', { remplace: active?.code ?? null })); } catch (e) { dire(phraseErreur(e)); }
    setEnvoi(false); setVoulue(null);
  };
  return {
    activer: (f: Nommee) => { if (active && active.code !== f.code) setVoulue(f); else void lancer(f); },
    demande: voulue && active && (
      <Tiroir titre={`Activer ${debutMinuscule(nomFete(voulue))} ?`} fermer={() => setVoulue(null)}>
        <p>Une seule fête à la fois sur le site. <b>{nomFete(active)} sera {accordFete(active, 'arrêté')}.</b></p>
        <button type="button" className="btn or" disabled={envoi} onClick={() => void lancer(voulue)}>{envoi ? 'Un instant…' : 'Oui, activer'}</button>
        <button type="button" className="link" onClick={() => setVoulue(null)}>Non, ne rien changer</button>
      </Tiroir>
    ),
  };
}
const debutMinuscule = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

/** Réglages → Fêtes. Rien ne se montre sur le site sans « Activer ». */
export function Fetes() {
  const { faire, dire } = useDonnees();
  const { valeur: fetes, panne } = useLecture<FeteEspace[]>('/espace/fetes');
  const [ouverte, setOuverte] = useState<{ fete: FeteEspace; pourquoi?: string } | null>(null), [vue, setVue] = useState<FeteEspace | null>(null);
  const active = fetes?.find((f) => f.active) ?? null, { activer, demande } = useActiver(active);
  if (!fetes) return panne ? <p className="note" role="alert">{panne}</p> : null;
  const arreter = (f: FeteEspace) => { faire(`${nomFete(f)} est ${accordFete(f, 'arrêté')}`, () => appeler<Fait>(`/espace/fetes/${f.code}/arreter`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  // Il manque la date ou le nom : on ouvre la fête pour le demander, au lieu de seulement refuser.
  const toucher = (f: FeteEspace) => { const pourquoi = empeche(f, jourDakar()); if (pourquoi) setOuverte({ fete: f, pourquoi }); else activer(f); };
  return (
    <>
      <h2>Fêtes</h2>
      <p className="note haut">{active ? `Sur le site en ce moment : ${debutMinuscule(nomFete(active))}.` : 'Aucune fête sur le site en ce moment.'} C’est vous qui activez, une seule à la fois.</p>
      <div className="bloc">{fetes.map((f) => (
        <div className={f.active ? 'regl fe la-f' : 'regl fe'} key={f.code}>
          <span><b>{f.code === 'AUTRE' ? f.nomFr ?? 'Autre fête' : nomFete(f)}</b>{f.active && <em>Active</em>}<small>{etatFete(f)}</small></span>
          <span className="act">
            {f.active ? <button type="button" aria-label={`Arrêter : ${nomFete(f)}`} onClick={() => arreter(f)}>Arrêter</button> : <button type="button" className="ok" aria-label={`Activer : ${nomFete(f)}`} onClick={() => toucher(f)}>Activer</button>}
            <button type="button" aria-label={`Modifier : ${nomFete(f)}`} onClick={() => setOuverte({ fete: f })}>Modifier</button>
            {(f.code !== 'AUTRE' || f.nomFr) && <button type="button" aria-label={`Voir comme un client : ${nomFete(f)}`} onClick={() => setVue(f)}>Voir comme un client</button>}
          </span>
        </div>
      ))}</div>
      {demande}
      {ouverte && <Modifier key={ouverte.fete.code} fete={ouverte.fete} pourquoi={ouverte.pourquoi} fermer={() => setOuverte(null)} />}
      {vue && <Apercu fete={vue} fermer={() => setVue(null)} />}
    </>
  );
}

function Modifier({ fete: f, pourquoi, fermer }: { fete: FeteEspace; pourquoi?: string | undefined; fermer: () => void }) {
  const { faire } = useDonnees();
  const cle = `fete-${f.code}`, m = modeleFete(f.code), autre = f.code === 'AUTRE', aDate = Boolean(m.lune) || autre, passee = Boolean(f.jour && f.jour < jourDakar());
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer, cle);
  const [s, setS] = useState({ nomFr: f.nomFr ?? '', nomWo: f.nomWo ?? '', jour: passee ? '' : f.jour ?? '', confirmee: f.confirmee && !passee, texteFr: f.texteFr ?? m.texte[0], texteWo: f.texteWo ?? m.texte[1], rappelJours: f.rappelJours });
  const poser = (c: Partial<typeof s>) => { setS((x) => ({ ...x, ...c })); setErreur(''); };
  const valider = (e: FormEvent) => {
    e.preventDefault();
    if (autre && !s.nomFr.trim()) { setErreur('Écrivez le nom de la fête en français.'); return; }
    if (m.lune && !s.jour) { setErreur('Mettez la date de la fête.'); return; }
    if (s.jour && s.jour < jourDakar()) { setErreur('Cette date est déjà passée.'); return; }
    const propre = (t: string, propose: string) => (t.trim() && t.trim() !== propose ? t.trim() : null);
    const c: ChangementFete = { texteFr: propre(s.texteFr, m.texte[0]), texteWo: propre(s.texteWo, m.texte[1]), ...(f.code !== 'ANNIVERSAIRE' && { rappelJours: s.rappelJours }), ...(aDate && { jour: s.jour || null }), ...(m.lune && { confirmee: s.confirmee }), ...(autre && { nomFr: s.nomFr.trim(), nomWo: s.nomWo.trim() || null }) };
    void envoyer(() => faire('Fête enregistrée', () => appeler<Fait>(`/espace/fetes/${f.code}`, 'PATCH', c)));
  };
  const listeJours = JOURS.includes(s.rappelJours) ? JOURS : [...JOURS, s.rappelJours].sort((a, b) => a - b);
  return (
    <Tiroir titre={autre ? 'Autre fête' : nomFete(f)} fermer={fermer}>
      {pourquoi && <p className="avertit">{pourquoi} Ensuite, touchez « Activer ».</p>}
      <Formulaire cle={cle} onSubmit={valider}>
        {autre && <><label>Nom de la fête, en français<input name="nomFr" value={s.nomFr} maxLength={80} autoComplete="off" placeholder="Un mariage à préparer ?" onChange={(e) => poser({ nomFr: e.target.value })} /></label>
          <label>En wolof<input name="nomWo" value={s.nomWo} maxLength={80} autoComplete="off" onChange={(e) => poser({ nomWo: e.target.value })} /></label>
          <p className="note">C’est le grand titre sur le site.{!s.nomWo.trim() && ' Sans nom en wolof, la fête ne se montre pas à ceux qui lisent le site en wolof.'}</p></>}
        {f.code === 'FIN_ANNEE' && <p>Le 31 décembre, chaque année. Rien à changer.</p>}
        {aDate && <label>{autre ? 'Date (facultatif)' : passee ? 'Date de l’année prochaine' : 'Date'}<input name="jour" type="date" min={jourDakar()} value={s.jour} onChange={(e) => poser({ jour: e.target.value, ...(m.lune && { confirmee: false }) })} /></label>}
        {m.lune && <label className="co"><input className="int" name="confirmee" type="checkbox" checked={s.confirmee} disabled={!s.jour} onChange={(e) => poser({ confirmee: e.target.checked })} /><span>Date confirmée</span></label>}
        {m.lune && s.jour && <p className="note">Le site écrit : {s.confirmee ? `« le ${enDate(s.jour)} ».` : `« vers le ${enDate(s.jour)}, selon la lune ».`}</p>}
        <label>Texte en français<textarea name="texteFr" className="court" value={s.texteFr} maxLength={240} onChange={(e) => poser({ texteFr: e.target.value })} /></label>
        <label>Texte en wolof<textarea name="texteWo" className="court" value={s.texteWo} maxLength={240} onChange={(e) => poser({ texteWo: e.target.value })} /></label>
        {f.code !== 'ANNIVERSAIRE' && (!autre || s.jour) && <><label>Me prévenir<select name="rappelJours" value={s.rappelJours} onChange={(e) => poser({ rappelJours: Number(e.target.value) })}>{listeJours.map((j) => <option key={j} value={j}>{j} jours avant</option>)}</select></label>
          <p className="note">Le rappel vient sur « Aujourd’hui ». Rien ne change sur le site sans vous.</p></>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
      </Formulaire>
    </Tiroir>
  );
}

/** La vraie partie du site, avec ses mots, sa date et les vrais arrivages. Rien n'est changé sur le site. */
function Apercu({ fete, fermer }: { fete: FeteEspace; fermer: () => void }) {
  const [langue, setLangue] = useState<Langue>('fr'), { valeur: offres } = useLecture<OffrePublique[]>('/public/offres');
  const { taire, placer } = useDonnees(), cadre = useRef<HTMLDivElement>(null), echap = useEffectEvent((e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); });
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.cadre'), avant = document.activeElement as HTMLElement | null, touche = (e: KeyboardEvent) => echap(e);
    if (page) page.inert = true;
    taire();
    cadre.current?.focus({ preventScroll: true });
    document.addEventListener('keydown', touche);
    return () => { if (page) page.inert = false; document.removeEventListener('keydown', touche); if (avant?.isConnected) avant.focus({ preventScroll: true }); };
  }, [taire]);
  const passee = Boolean(fete.jour && fete.jour < jourDakar()), montree = passee ? { ...fete, jour: null } : fete;
  return createPortal(
    <div className="apercu-fete" role="dialog" aria-modal="true" aria-label={`${nomFete(fete)}, comme un client`} tabIndex={-1} ref={cadre}>
      <div className="haut-f"><b>Comme un client</b>
        <span className="lg" role="group" aria-label="Langue">{([['fr', 'Français'], ['wo', 'Wolof']] as const).map(([l, nom]) => <button type="button" key={l} aria-pressed={langue === l} onClick={() => setLangue(l)}>{nom}</button>)}</span>
        <button type="button" className="fermer-f" onClick={fermer}>Fermer</button></div>
      <p className="note-f">{fete.active ? 'Cette fête est sur le site, juste après le haut de l’accueil.' : 'C’est un aperçu. Rien n’est sur le site tant que vous n’activez pas.'}{passee && ' La date est passée : le nombre de jours n’est pas montré.'}</p>
      {/* Un message arrivé après l'ouverture prend sa place ici, au-dessus de l'aperçu, jamais dessus. */}
      <div ref={placer} />
      {titreFete(fete, langue).length ? <div className="site" inert><Fete key={langue} fete={montree} offres={offres ?? []} langue={langue} commander={() => {}} /></div> : <p className="note-f"><b>Il manque le nom en wolof.</b> Cette fête ne se montre pas à ceux qui lisent le site en wolof.</p>}
    </div>, document.getElementById('tiroirs')!);
}

/** Sur « Aujourd'hui » : une fête approche, ou sa date est passée. Rien ne change sur le site sans son accord. */
export function RappelsFetes({ rappels, active }: { rappels: Aujourdhui['fetes']; active: Nommee | null }) {
  const { faire, dire } = useDonnees(), { activer, demande } = useActiver(active);
  const { valeur: fetes } = useLecture<FeteEspace[]>(rappels.some((r) => r.quoi === 'PASSEE') ? '/espace/fetes' : null), [ouverte, setOuverte] = useState<FeteEspace | null>(null);
  if (!rappels.length) return null;
  const plusTard = (f: Nommee) => { faire('On vous le redemande dans 3 jours', () => appeler<Fait>(`/espace/fetes/${f.code}/plus-tard`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <section className="bloc rappels-f">{rappels.map((r) => {
      const j = joursEntre(jourDakar(), r.jour), nom = nomFete(r), lune = modeleFete(r.code).lune;
      return r.quoi === 'APPROCHE' ? (
        <div className="li" key={r.code}><span className="m"><b>{nom} approche. L’activer ?</b><small>{maj(j > 1 ? `dans ${j} jours` : j ? 'demain' : 'aujourd’hui')}, le {enDate(r.jour)}</small></span>
          <span className="deux-b"><button type="button" className="bt d o-f" aria-label={`Activer : ${nom}`} onClick={() => activer(r)}>Activer</button><button type="button" className="bt d" aria-label={`Plus tard : ${nom}`} onClick={() => plusTard(r)}>Plus tard</button></span></div>
      ) : (
        <div className="li" key={r.code}><span className="m"><b>{nom} est {accordFete(r, 'passé')}. Quelle est la prochaine date ?</b><small>{lune && 'Mettez la date de l’année prochaine quand vous la connaissez.'}</small></span>
          <span className="deux-b"><button type="button" className="bt d o-f" aria-label={`Mettre la date : ${nom}`} disabled={!fetes} onClick={() => setOuverte(fetes?.find((f) => f.code === r.code) ?? null)}>Mettre la date</button><button type="button" className="bt d" aria-label={`Plus tard : ${nom}`} onClick={() => plusTard(r)}>Plus tard</button></span></div>
      );
    })}{demande}{ouverte && <Modifier fete={ouverte} fermer={() => setOuverte(null)} />}</section>
  );
}
