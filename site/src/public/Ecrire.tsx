import { lienWhatsApp } from '../../../partage/metier.ts';
import { useLangue } from '../langue.tsx';
import { useContenu } from './Donnees.tsx';

/** « Écrire à Babacar », avec le numéro de ses réglages. Rien tant que le numéro n'est pas connu. */
export function Ecrire({ className = 'btn or' }: { className?: string }) {
  const { t } = useLangue();
  const { contenu } = useContenu();
  return contenu && <a className={className} href={lienWhatsApp(contenu.accueil.whatsapp, t('bonjour'))} target="_blank" rel="noopener noreferrer">{t('ecrire')}</a>;
}
