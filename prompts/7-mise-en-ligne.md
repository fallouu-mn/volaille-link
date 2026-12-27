Étape 7 : vérification finale et mise en ligne sur Render. Lis `docs/avancement.md` et « Tests avant la mise en ligne » dans le cahier des charges. Mode plan d'abord.

1. Passe chaque test de la liste. Rends un tableau : test, résultat, preuve. Corrige ce qui échoue avant de continuer.
2. Relis la sécurité comme quelqu'un qui veut trouver les éleveurs et les prix : réponses publiques, erreurs, journaux, fichiers du site, code JavaScript livré, anciennes versions dans Git.
3. Construis le site et lance le serveur avec `NODE_ENV=production` : une adresse comme `/offre/12` ouverte directement doit marcher, et `/api/inconnu` doit rester fermée.
4. Render lance Node directement, sans Docker : construction `npm ci --include=dev && npm run build`, démarrage `npm start`. Le serveur écoute déjà sur `PORT`.
5. Prépare la liste exacte des variables à remplir sur Render, sans leurs valeurs, avec `NODE_ENV=production`. Base de production séparée, jamais celle des tests.
6. Guide-moi clic par clic pour Render et Neon.

## Preuves à me donner
- Le tableau des tests, sans case vide.
- Le site en ligne, la santé qui répond, une commande de test reçue puis supprimée.
- La mémoire utilisée au démarrage.
- La liste de ce qui reste à faire avec Babacar : wolof relu, vocal, photos, vrais stocks, mot de passe changé.
