import { Fragment } from 'react';
import { CONDITIONS, INFOS, manques, MENTIONS, QUESTIONS, VERSIONS, type Info, type Section } from '../../../partage/legal.ts';
import { useLangue } from '../langue.tsx';
import { useContenu } from './Donnees.tsx';
import { enNumero, enVersion, listeMoyens } from './mots.ts';
import { useTitre } from './titre.ts';

/** « : », « » » et « n° » ne restent jamais seuls en bout de ligne. */
const lier = (s: string): string => s.replace(/ ([»:;?!])/g, '\u00a0$1').replace(/(«|n°|article) /g, '$1\u00a0');

/** Une phrase, avec ses informations. Celle qui manque se voit tout de suite. */
const Phrase = ({ texte, valeurs }: { texte: string; valeurs: Record<string, string> }) => <p>{lier(texte).split(/\{(\w+)\}/).map((m, i) => (
  i % 2 === 0 ? <Fragment key={i}>{m}</Fragment> : valeurs[m] ? <Fragment key={i}>{valeurs[m]}</Fragment> : <mark key={i}>{lier(`À compléter : ${QUESTIONS[m as Info]}`)}</mark>
))}</p>;

function Page({ titre, version, sections }: { titre: string; version: string; sections: readonly Section[] }) {
  const { langue, t } = useLangue();
  const { contenu, panne } = useContenu();
  const a = contenu?.accueil, tous = manques();
  // Ce qui manque à cette page, ou à l'autre : elles sont publiées ensemble.
  const siens = tous.filter((c) => sections.some((s) => s.some((p) => p.includes(`{${c}}`)))), absents = siens.length ? siens : tous;
  useTitre(titre);
  return (
    <>
      <div className="dtop"><div className="wrap"><h1>{titre}</h1><p className="prix-une">{enVersion(version, t('version'), langue)}</p></div></div>
      <div className="vp"><div className="wrap">
        {langue === 'wo' && <p className="note">{t('en_francais')}</p>}
        {!a ? <p role="status">{t(panne ? 'panne' : 'charge')}</p> : (
          <article lang="fr">
            {absents.length > 0 && <aside className="brouillon"><strong>Brouillon : cette page n’est pas publiée en ligne. Il manque :</strong><ul>{absents.map((c) => <li key={c}>{lier(QUESTIONS[c])}</li>)}</ul></aside>}
            {sections.map(([h, ...phrases]) => <section key={h}><h2>{h}</h2><div>{phrases.map((p) => <Phrase key={p} texte={p} valeurs={{ ...INFOS, seuil: String(a.seuilAvance), moyens: listeMoyens(a.moyensPaiement, 'fr'), telephone: enNumero(a.whatsapp) }} />)}</div></section>)}
          </article>
        )}
      </div></div>
    </>
  );
}

export const Conditions = () => <Page titre={useLangue().t('p_conditions')} version={VERSIONS.conditions} sections={CONDITIONS} />;
export const Mentions = () => <Page titre={useLangue().t('p_mentions')} version={VERSIONS.mentions} sections={MENTIONS} />;
