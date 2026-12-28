type Bilingue = readonly [francais: string, wolof: string];

/** Les modèles proposés à Babacar, qu'il peut changer. Les dates viennent toujours de lui : la Korité et le Gamou dépendent de la lune. Le wolof est à relire avec lui. */
export const FETES: readonly { nom: string; titre: Bilingue; texte: Bilingue }[] = [
  { nom: 'Korité', titre: ['La Korité approche', 'Kori gi jege na'], texte: ['Dites à Babacar combien de poulets il vous faut, et pour quel jour.', 'Waxal Babacar ñaata ginaar nga soxla, ak ban bés.'] },
  { nom: 'Gamou', titre: ['Le Gamou approche', 'Gàmmu gi jege na'], texte: ['Dites à Babacar combien de poulets il vous faut, et pour quel jour.', 'Waxal Babacar ñaata ginaar nga soxla, ak ban bés.'] },
  { nom: 'Fin d’année', titre: ['Les fêtes de fin d’année approchent', 'Xewi mujjug at mi jege nañu'], texte: ['Dites à Babacar combien de poulets il vous faut, et pour quel jour.', 'Waxal Babacar ñaata ginaar nga soxla, ak ban bés.'] },
];
