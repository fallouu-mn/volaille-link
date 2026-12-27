Étape 0 : vérifier le socle sur ce PC. Lis `CLAUDE.md`, puis `docs/decisions.md`.

Le socle existe déjà et il a été testé ailleurs. Ton travail est de prouver qu'il marche ici, pas de le réécrire.

1. Vérifie `node -v` (22.18 ou plus) et `git --version`. Vérifie que `.env` existe, sans le lire. S'il manque quelque chose, arrête-toi et dis-moi quoi faire.
2. Lance `npm ci`, `npm run verifier`, puis `npm run test:base`.
3. Lance `npm run dev`, puis `npm run site`, et vérifie http://localhost:5173.
4. Si quelque chose échoue, explique la cause avant de changer du code.

N'ajoute aucune fonction.

## Preuves à me donner
- 14 tests rapides et 7 tests de base réussis.
- « Serveur prêt » dans la sortie du serveur.
- L'écran de départ affiche « Serveur et base connectés, 0 offre(s) ».
- `docs/avancement.md` à jour et un commit.
