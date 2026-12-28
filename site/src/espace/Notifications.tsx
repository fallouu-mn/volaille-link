import { useEffect, useEffectEvent, useState } from 'react';
import type { EtatNotifications } from '../../../partage/modeles.ts';
import { phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { activer, couper, essayer, etatAppareil, type EtatAppareil } from './notifications.ts';

const DIT: Record<EtatAppareil, string> = {
  actif: 'Activées. Ce téléphone sonne à chaque nouvelle demande, à chaque « Prévenez-moi » et pour le rappel du matin.',
  eteint: 'Pour savoir tout de suite quand un client écrit, même quand l’espace est fermé.',
  refuse: 'Elles sont bloquées dans les réglages de ce téléphone. Ouvrez-les, cherchez Volaille Link ou votre navigateur, autorisez les notifications, puis revenez ici.',
  iphone: 'Sur iPhone, mettez d’abord l’espace sur votre écran d’accueil :',
  impossible: 'Ce navigateur ne reçoit pas de notifications. Essayez avec Chrome sur Android, ou Safari sur iPhone.',
};

/** Les notifications se règlent appareil par appareil. Le rappel du matin est le même pour tous. */
export function Notifications({ cle, rappelA, changerRappel }: { cle: string | null; rappelA: string; changerRappel: (h: string) => void }) {
  const { dire } = useDonnees();
  const { valeur, panne, relire } = useLecture<EtatNotifications>('/espace/notifications');
  const [etat, setEtat] = useState<EtatAppareil | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [heure, setHeure] = useState<string | null>(null); // en train d'être changée
  useEffect(() => { etatAppareil().then(setEtat).catch(() => setEtat('impossible')); }, []);
  const agir = async (travail: () => Promise<unknown>) => {
    setOccupe(true);
    try { await travail(); } catch (e) { dire((e as Error).name === 'AbortError' || (e as Error).name === 'NotAllowedError' ? 'Le téléphone n’a pas accepté. Vérifiez votre connexion internet, puis réessayez.' : phraseErreur(e)); }
    try { setEtat(await etatAppareil()); relire(); } finally { setOccupe(false); }
  };
  const garderHeure = () => { if (heure && heure !== rappelA) changerRappel(heure); setHeure(null); };
  const garder = useEffectEvent(garderHeure);
  // Un téléphone change l'heure chiffre par chiffre : elle part quand Babacar quitte le champ, ou après un instant sans y toucher.
  useEffect(() => { if (!heure) return; const t = setTimeout(() => garder(), 1500); return () => clearTimeout(t); }, [heure]);
  return (
    <>
      <h2>Notifications</h2>
      <div className="bloc">
        <div className="regl"><span><b>Sur cet appareil</b><small>{!cle ? 'Pas encore réglées sur le serveur.' : panne || (etat && DIT[etat])}</small>
          {cle && etat === 'iphone' && <ol className="etapes"><li>Ouvrez cette page avec Safari.</li><li>Touchez Partager, le carré avec une flèche vers le haut.</li><li>Choisissez « Sur l’écran d’accueil », puis « Ajouter ».</li><li>Ouvrez Volaille Link depuis l’écran d’accueil et connectez-vous.</li><li>Revenez ici et touchez « Activer ».</li></ol>}</span>
          {cle && etat === 'eteint' && <span className="act"><button type="button" className="ok" disabled={occupe} onClick={() => void agir(async () => { if ((await activer(cle)) === 'actif') dire('Notifications activées sur cet appareil'); })}>Activer</button></span>}
          {cle && etat === 'actif' && <span className="act"><button type="button" disabled={occupe} onClick={() => void agir(async () => { await essayer(); dire('Essai envoyé. Il arrive dans quelques secondes.'); })}>Envoyer un essai</button><button type="button" disabled={occupe} onClick={() => void agir(async () => { await couper(); dire('Notifications coupées sur cet appareil'); })}>Couper</button></span>}</div>
        <div className="regl"><span><b>Rappel du matin</b><small>Pour vérifier les stocks, à l’heure de Dakar. Il ne vient pas s’il n’y a rien à vérifier.{valeur && valeur.appareils === 0 && ' Activez d’abord les notifications.'}</small></span>
          <input className="heure-r" type="time" aria-label="Heure du rappel" value={heure ?? rappelA} onChange={(e) => setHeure(e.target.value)} onBlur={garderHeure} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></div>
      </div>
    </>
  );
}
