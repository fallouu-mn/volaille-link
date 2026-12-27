import { Link } from 'react-router';
import { useLangue } from '../langue.tsx';
import { useTitre } from './titre.ts';

/** Une page qui n'a qu'une phrase à dire, et où aller ensuite. */
export function Message({ texte }: { texte: string }) {
  const { t } = useLangue();
  useTitre(texte);
  return <div className="band seule"><div className="wrap"><h1>{texte}</h1><Link className="btn" to="/poulets">{t('voir')}</Link></div></div>;
}
