Étape 2 : éleveurs, stocks et photos. Lis `docs/avancement.md`, `.claude/rules/serveur.md`, `.claude/rules/design.md`, et les parties « stocks », « el » et « ajout » de `docs/maquette/espace.js`. Mode plan d'abord.

- Éleveurs : liste, ajout, modification. L'adresse exacte et le téléphone restent privés.
- Types de poulet : liste et ajout.
- Offres et prochains arrivages : ajout avec photo, modification du stock et des prix directement dans la liste, + et −, « Toujours bon ».
- Refuse un prix de vente inférieur ou égal au prix de l'éleveur.
- Chaque variation écrit un `mouvement_stock`. Les appuis rapides sur + et − sont regroupés en un seul envoi.
- « Annuler » côté serveur, avec une migration `003_...sql`.
- Photos envoyées à Cloudinary par le serveur, réduites, sans données de localisation.

## Preuves à me donner
- Tests : stock jamais négatif, deux retraits en même temps, mouvement écrit à chaque fois, annulation, photo trop lourde ou faux fichier refusés.
- Une photo de test avec une position GPS n'en a plus après l'envoi.
- Captures de l'écran Stocks et de l'ajout, en 390 px et 1280 px, à côté de la maquette.
- Avancement à jour et commit.
