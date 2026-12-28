# Volaille Link

Site qui vend des poulets au Sénégal. Les clients voient le stock, jamais le prix, et commandent sur le WhatsApp de Babacar. Babacar gère éleveurs, stocks, commandes et bénéfices dans un espace privé.

Fallou développe avec toi. Parle-lui en français simple, sans jargon inutile.

## Où trouver quoi
- `docs/cahier-des-charges.md` : ce que le projet doit faire. Il fait foi.
- `docs/maquette/index.html` : le design validé, à reproduire fidèlement. `espace.js` et `espace.css` : l'espace de Babacar.
- `docs/contrat-api.md` : les échanges entre le site et le serveur.
- `docs/decisions.md` : les choix déjà faits. Ne les rouvre pas sans demander.
- `docs/avancement.md` : où on en est. Lis-le au début, mets-le à jour à la fin de chaque étape.
Lis seulement la partie utile à l'étape en cours, pas tout.

## Technique
- `site/` : React, TypeScript, Vite, CSS simple. Pas de Tailwind, pas de bibliothèque d'animation sans accord.
- `serveur/` : Node.js, Fastify, PostgreSQL (Neon) avec `pg`. Migrations SQL dans `serveur/migrations/`, passées au démarrage.
- `partage/` : règles métier, textes français et wolof, types. Utilisé par le site et le serveur.
- En ligne, le serveur sert le site construit : une seule adresse, pas de CORS.
- PC Windows, 8 Go de RAM, PowerShell. Jamais Docker. Tout reste sur le disque D:.
- Demande avant d'ajouter une dépendance.

## Règles absolues
1. Le site public ne reçoit JAMAIS : prix éleveur, prix de vente, marge, frais, nom, téléphone ou adresse d'un éleveur, données d'un autre client. `/api/public/` lit les offres seulement par la vue `offre_publique`.
2. Tout `/api/` hors de `/api/public/` exige la session de Babacar, sauf la connexion. C'est fermé par défaut dans `serveur/app.ts` : garde-le ainsi.
3. Le stock change seulement dans une transaction qui écrit aussi une ligne `mouvement_stock`. Pour retirer : `UPDATE offre SET stock = stock - $1 WHERE id = $2 AND stock >= $1`. Zéro ligne modifiée = plus assez de stock, on annule tout.
4. Les montants sont des entiers en francs CFA. Les calculs restent dans `partage/metier.ts`, déjà testé : utilise-le, ne le réécris pas ailleurs.
5. Une migration déjà passée ne se modifie plus : crée `002_...sql`, `003_...sql`.
6. Aucun mot de passe, clé ou adresse de base dans le code, dans Git ou dans une réponse. Tout passe par `.env`, que tu ne lis pas.
7. Aucun faux avis, faux chiffre ou fausse promesse sur le site.

## « Terminé » veut dire prouvé
Ne dis jamais qu'une étape est finie sans montrer :
- la commande lancée et la fin réelle de sa sortie ;
- le serveur qui démarre, si tu as touché au serveur ;
- les tests qui passent, avec leur nombre.
Si tu n'as pas pu vérifier, écris-le clairement. Ne supprime pas et n'affaiblis pas un test pour qu'il passe.

## Commandes
```powershell
npm run dev         # serveur, http://localhost:8081
npm run site        # site, http://localhost:5173 (dans une deuxième fenêtre)
npm run verifier    # types, tests rapides, construction du site et contrôle des écrans
npm run test:ecran  # contrôle des écrans seul, sur le site déjà construit
npm run test:base   # tests avec la base de TEST, qui est vidée
```
Quand Fallou doit lancer une commande lui-même, donne le dossier exact, la commande exacte et le résultat attendu.

## Git
Un commit à la fin de chaque étape vérifiée, message court en français. Ne pousse que si Fallou le demande.
