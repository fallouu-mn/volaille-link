# Par où commencer

## Avant tout, une seule fois
1. Mets ce dossier à `D:\volaille-link`. Si une ancienne version est là, renomme-la d'abord en `D:\volaille-link-java`.
2. Vérifie dans PowerShell : `node -v` (22.18 ou plus) et `git --version`. Java n'est plus nécessaire.
3. Sur Neon, crée un projet `volaille-link` avec **deux bases** : `dev` et `test`.
4. Crée ton fichier `.env` :
   ```powershell
   cd D:\volaille-link
   Copy-Item .env.example .env
   notepad .env
   ```
   Colle les deux adresses telles que Neon les donne. La première finit par `/dev`, la deuxième par `/test`. Invente un mot de passe d'au moins 12 caractères pour Babacar.
5. Crée le dépôt :
   ```powershell
   git init -b main
   git add .
   git status      # « .env » ne doit PAS apparaître
   git commit -m "Départ Volaille Link"
   ```

## À chaque étape
1. Ouvre le dossier dans VS Code et démarre une **nouvelle** discussion Claude Code.
2. Écris : `Lis prompts/0-socle.md et fais cette étape.` Puis 1, 2, 3… dans l'ordre, une seule à la fois.
3. Lis son plan avant d'accepter.
4. Demande les preuves si elles manquent. Sans preuve, l'étape n'est pas finie.
5. Essaie toi-même, sur ton téléphone aussi, puis passe à la suivante.

## Si ça bloque
- **Il dit « terminé » sans preuve :** `Montre-moi la commande lancée et la fin de sa sortie.`
- **Il oublie des choses :** termine, fais un commit, ouvre une nouvelle discussion et relance le même prompt.
- **Un écran n'est pas assez beau :** envoie une capture de la maquette et une du site, et demande les différences.

## Déjà vérifié dans ce kit
14 tests rapides, 7 tests sur une vraie base PostgreSQL 16, le serveur démarré, et l'écran de départ ouvert dans un navigateur.
