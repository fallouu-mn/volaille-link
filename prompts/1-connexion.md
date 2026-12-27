Étape 1 : la connexion de Babacar. Lis `docs/avancement.md`, `.claude/rules/securite.md` et `docs/contrat-api.md`. Mode plan d'abord.

- Compte créé au premier démarrage depuis `.env`, avec les refus prévus dans les règles.
- Connexion par numéro et mot de passe, session par cookie, contrôle de l'origine, blocage après 5 erreurs, déconnexion.
- Côté site : route `/espace` chargée à part, écran de connexion de la maquette, puis le cadre vide de l'espace (menu à gauche sur ordinateur, barre en bas sur téléphone).
- Si la session se termine, on revient à la connexion sans perdre ce qui était écrit.

## Preuves à me donner
- Tests : bon mot de passe, mauvais, blocage, accès à `/api/espace/` refusé sans session, écriture refusée depuis une autre origine.
- Le message d'erreur est le même si le numéro n'existe pas.
- Captures de l'écran de connexion en 390 px et en 1280 px.
- Avancement à jour et commit.
