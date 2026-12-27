Étape 7 : vérification finale et mise en ligne sur Render. Lis `docs/avancement.md` et « Tests avant la mise en ligne » dans le cahier des charges. Mode plan d'abord.

1. Passe chaque test de la liste. Rends un tableau : test, résultat, preuve. Corrige ce qui échoue avant de continuer.
2. Relis la sécurité comme quelqu'un qui veut trouver les éleveurs et les prix : réponses publiques, erreurs, journaux, fichiers du site, code JavaScript livré, anciennes versions dans Git.
3. Construis le site et lance le serveur avec `NODE_ENV=production` : une adresse comme `/offre/12` ouverte directement doit marcher, et `/api/inconnu` doit rester fermée.
4. Render lance Node directement, sans Docker : construction `npm ci --include=dev && npm run build`, démarrage `npm start`. Le serveur écoute déjà sur `PORT`.
5. Prépare la liste exacte des variables à remplir sur Render, sans leurs valeurs, avec `NODE_ENV=production`. Base de production séparée, jamais celle des tests.
6. Guide-moi clic par clic pour Render et Neon.
7. Vérifie sur Render, avec une fausse adresse, que le blocage de la connexion tient, et règle `PROXYS` :
   - Commence avec `PROXYS=1`. N'augmente que d'un à la fois : trop petit bloque trop de monde, trop grand laisse passer les fausses adresses.
   - Depuis le Wi-Fi, envoie 6 mauvais mots de passe à `/api/connexion`, chacun avec un `X-Forwarded-For` différent et inventé. Le 6e doit répondre 429.
   - Aussitôt, essaie une fois depuis un téléphone en 4G. S'il répond 401, le réglage est bon. S'il répond 429, tout le monde partage l'adresse d'un intermédiaire : ajoute 1 à `PROXYS` et recommence.
   - La preuve sûre est dans Neon : `SELECT adresse FROM essai_connexion` doit montrer l'adresse internet publique du Wi-Fi. Une adresse inventée : `PROXYS` est trop grand, enlève 1. Une adresse de l'hébergeur : il est trop petit, ajoute 1.

## Preuves à me donner
- Le bon `PROXYS`, avec les réponses des 6 essais et celle du téléphone en 4G.
- Le tableau des tests, sans case vide.
- Le site en ligne, la santé qui répond, une commande de test reçue puis supprimée.
- La mémoire utilisée au démarrage.
- La liste de ce qui reste à faire avec Babacar : wolof relu, vocal, photos, vrais stocks, mot de passe changé.
