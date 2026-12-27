# Contrat entre le site et le serveur

JSON partout. Dates `AAAA-MM-JJ`. Montants entiers en francs CFA. Erreur : `{ "message": "…" }` avec 400, 401, 403 (écriture depuis une autre origine), 404, 409 (stock ou statut), 429 ou 503 (serveur occupé).

## Public, sans connexion

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| GET | `/api/public/sante` | `{ "ok": true }` si la base répond |
| GET | `/api/public/accueil` | `Accueil` : total disponible, numéro WhatsApp, heures de réponse, seuil d'avance, moyens de paiement, fête en cours, vocal, photo de Babacar, avis publiés (texte et genre du client, jamais son nom). Une partie vide vaut `null` ou `[]` |
| GET | `/api/public/offres` | liste d'`OffrePublique` (voir `partage/modeles.ts`) |
| GET | `/api/public/offres/{id}` | une `OffrePublique` |
| POST | `/api/public/commandes` | `NouvelleCommande` vers `CommandeCreee` |
| POST | `/api/public/offres/{id}/attentes` | `{ nom, telephone, langue, site }`, si l'offre est épuisée |

Le total disponible compte seulement les offres sans date (`disponibleLe` vide). Un arrivage garde sa date jusqu'à la confirmation de Babacar, et disparaît du site public dès que la date est passée.

`NouvelleCommande.cle` : un code au hasard (uuid) par envoi. Le même code renvoyé après une coupure redonne la même commande, sans en créer une deuxième. `site` est le piège à robots, toujours vide.

Limites : 30 envois par heure et par adresse, 5 par heure et par numéro, commandes et « Prévenez-moi » ensemble. Au-delà : 429. « Prévenez-moi » sur une offre de nouveau en stock : 409. Offre retirée du site : 404.

Une commande publique ne retire rien du stock. Si la quantité dépasse le stock de l'offre, le serveur accepte quand même : Babacar peut réunir plusieurs éleveurs.

Le message WhatsApp est composé par le serveur avec `messageClient` de `partage/metier.ts`, puis renvoyé dans `CommandeCreee`.

## Espace de Babacar, avec sa session

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| POST | `/api/connexion` | `{ telephone, motDePasse }`, ouvre la session. 429 après 5 erreurs |
| POST | `/api/deconnexion` | ferme la session |
| GET | `/api/moi` | 200 si connecté, 401 sinon |
| GET | `/api/espace/aujourdhui` | `Aujourdhui` : demandes, livraisons du jour, argent à rendre, bénéfice du mois. Les stocks à vérifier viennent de la liste des offres |
| GET, POST | `/api/espace/eleveurs` | liste, ajout |
| PUT | `/api/espace/eleveurs/{id}` | modifier |
| GET, POST | `/api/espace/types` | types de poulet. Un nom déjà connu redonne le même type |
| GET, POST | `/api/espace/offres` | liste complète, ajout |
| PATCH | `/api/espace/offres/{id}` | prix, poids, visibilité, photo, et nouvelle date d'un arrivage |
| POST | `/api/espace/offres/{id}/stock` | `{ "stock": 120 }` ou `{ "variation": -1 }` |
| POST | `/api/espace/offres/{id}/verifier` | « Toujours bon ». Refusé pour un arrivage |
| POST | `/api/espace/offres/{id}/arriver` | `{ "stock": 380 }`, « Ils sont arrivés » : la seule façon de rendre un arrivage disponible |
| GET | `/api/espace/photos` | `{ "disponibles": false }` tant que Cloudinary n'est pas réglé |
| POST | `/api/espace/photos` | la photo elle-même (JPEG, PNG ou WebP, 8 Mo), renvoie `{ photoUrl }`. 503 sans Cloudinary |
| GET | `/api/espace/commandes?statut=&client=` | `ListeCommandes` : les 200 plus récentes, et le nombre par statut |
| POST | `/api/espace/commandes` | `AjoutCommande` : reçue par téléphone ou en personne |
| GET | `/api/espace/commandes/{id}` | `DetailCommande` : comptes, sommes, et les stocks où prendre |
| PATCH | `/api/espace/commandes/{id}` | `ChangementCommande`. « Avance attendue » : seulement `parts` |
| POST | `/api/espace/commandes/{id}/repartir` | refait et enregistre la répartition |
| POST | `/api/espace/commandes/{id}/accepter` | vers AVANCE_ATTENDUE ou CONFIRMEE |
| POST | `/api/espace/commandes/{id}/encaisser` | `{ montant, moyen }`. L'avance complète confirme et retire le stock |
| POST | `/api/espace/commandes/{id}/confirmer` | avance complète, mais les poulets manquaient |
| POST | `/api/espace/commandes/{id}/rouvrir` | AVANCE_ATTENDUE vers NOUVELLE, sans somme reçue |
| POST | `/api/espace/commandes/{id}/livrer`, `/annuler` | statuts. Livrer une commande déjà payée la termine |
| POST | `/api/espace/commandes/{id}/rendre` | « C'est rendu » |
| POST | `/api/espace/commandes/{id}/sommes/{somme}/barrer` | `{ raison }` |
| POST | `/api/espace/actions/{id}/annuler` | annuler la dernière action, dans les 30 secondes |
| GET | `/api/espace/benefices?mois=AAAA-MM` | `Benefices` du mois de livraison, et le reste à encaisser de tous les mois |
| GET | `/api/espace/clients` | clients avec leurs totaux. Leurs commandes : `commandes?client=` |
| GET, POST, PATCH | `/api/espace/avis` | avis reçus |
| GET | `/api/espace/offres/{id}/attentes` | clients à prévenir |
| GET, PUT | `/api/espace/reglages` | réglages |
| POST, DELETE | `/api/espace/notifications` | abonnement du téléphone |
| GET | `/api/espace/recherche?q=` | clients, éleveurs, commandes |

Chaque changement renvoie `action`, un numéro à donner à `/api/espace/actions/{id}/annuler`, ou `null` si rien n'a changé.

Les `POST` sur une commande envoient aussi `version`, celle vue à l'écran : si la commande a changé depuis, 409. Ils renvoient `CommandeChangee`. `probleme` est rempli quand la somme est notée mais que les poulets manquent.

Pour créer une commande, `/api/public/commandes` passe par `creerCommande` de `serveur/commandes.ts`, avec l'origine `SITE`.

Pour changer un stock, le serveur passe toujours par `varier` de `serveur/stock.ts`.
