import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { NOMS_STATUT } from '../../../partage/metier.ts';
import type { Trouvailles } from '../../../partage/modeles.ts';
import { useDonnees, useLecture } from './Donnees.tsx';
import { numero } from './mots.ts';

/** Une seule barre pour un client, un éleveur ou une commande. Ctrl + K sur ordinateur. */
export function Recherche() {
  const { ouvrir } = useDonnees();
  const aller = useNavigate();
  const [texte, setTexte] = useState('');
  const [cherche, setCherche] = useState(''); // ce qui part au serveur, un instant après la dernière lettre
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null), bloc = useRef<HTMLDivElement>(null);
  const { valeur: r, panne } = useLecture<Trouvailles>(cherche ? `/espace/recherche?q=${encodeURIComponent(cherche)}` : null);

  useEffect(() => { const m = setTimeout(() => setCherche(texte.trim()), 250); return () => clearTimeout(m); }, [texte]);
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); champ.current?.focus(); champ.current?.select(); }
    };
    const dehors = (e: PointerEvent) => { if (!bloc.current?.contains(e.target as Node)) setOuvert(false); };
    document.addEventListener('keydown', touche);
    document.addEventListener('pointerdown', dehors);
    return () => { document.removeEventListener('keydown', touche); document.removeEventListener('pointerdown', dehors); };
  }, []);

  const choisir = (suite: () => void) => { setOuvert(false); setTexte(''); champ.current?.blur(); suite(); };
  const lignes = r && [
    ...r.commandes.map((c) => ({ cle: `c${c.id}`, nom: c.nom, quoi: `${c.reference}, ${NOMS_STATUT[c.statut]}`, suite: () => ouvrir(c.id) })),
    ...r.clients.map((c) => ({ cle: `p${c.id}`, nom: c.nom, quoi: c.telephone ? `Client, ${numero(c.telephone)}` : 'Client', suite: () => void aller('/espace/clients', { state: { ouvrir: c.id } }) })),
    ...r.eleveurs.map((e) => ({ cle: `e${e.id}`, nom: e.nom, quoi: `Éleveur, ${e.zone}`, suite: () => void aller('/espace/eleveurs', { state: { ouvrir: e.id } }) })),
  ];
  return (
    <div className="hautbar">
      <div className="cherche" ref={bloc} title="Chercher (Ctrl + K)" onKeyDown={(e) => { if (e.key === 'Escape') { setOuvert(false); champ.current?.blur(); } }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5" /></svg>
        <input ref={champ} type="search" placeholder="Chercher un client, un éleveur, une commande" aria-label="Chercher un client, un éleveur ou une commande" autoComplete="off" maxLength={80} value={texte}
          onChange={(e) => { setTexte(e.target.value); setOuvert(true); }} onFocus={() => setOuvert(true)} onKeyDown={(e) => { if (e.key === 'Enter' && lignes?.[0] && cherche === texte.trim()) choisir(lignes[0].suite); }} />
        <kbd>Ctrl K</kbd>
        {ouvert && texte.trim() && <div id="trouve" aria-live="polite">
          {lignes?.map((l) => <button type="button" key={l.cle} onClick={() => choisir(l.suite)}><b>{l.nom}</b><small>{l.quoi}</small></button>)}
          {panne ? <p>{panne}</p> : !lignes ? <p>Un instant…</p> : !lignes.length && <p>Rien trouvé. Essayez un nom, une zone ou un numéro.</p>}
        </div>}
      </div>
    </div>
  );
}
