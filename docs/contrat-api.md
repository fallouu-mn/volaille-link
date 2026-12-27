# Contrat entre le site et le serveur

JSON partout. Dates `AAAA-MM-JJ`. Montants entiers en francs CFA. Erreur : `{ "message": "…" }` avec 400, 401, 403 (écriture depuis une autre origine), 404, 409 (stock ou statut), 429 ou 503 (serveur occupé).

## Public, sans connexion

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| GET | `/api/public/sante` | `{ "ok": true }` si la base répond |
| GET | `/api/public/accueil` | total disponible, heures de réponse, fête en cours, vocal, moyens de paiement, avis publiés |
| GET | `/api/public/offres` | liste d'`OffrePublique` (voir `partage/modeles.ts`) |
| GET | `/api/public/offres/{id}` | une `OffrePublique` |
| POST | `/api/public/commandes` | `NouvelleCommande` vers `CommandeCreee` |
| POST | `/api/public/offres/{id}/attentes` | `{ nom, telephone, langue, site }`, si l'offre est épuisée |

Le total disponible compte seulement les offres sans date (`disponibleLe` vide). Un arrivage garde sa date jusqu'à la confirmation de Babacar, et disparaît du site public dès que la date est passée.

Une commande publique ne retire rien du stock. Si la quantité dépasse le stock de l'offre, le serveur accepte quand même : Babacar peut réunir plusieurs éleveurs.

Le message WhatsApp est composé par le serveur avec `messageClient` de `partage/metier.ts`, puis renvoyé dans `CommandeCreee`.

## Espace de Babacar, avec sa session

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| POST | `/api/connexion` | `{ telephone, motDePasse }`, ouvre la session. 429 après 5 erreurs |
| POST | `/api/deconnexion` | ferme la session |
| GET | `/api/moi` | 200 si connecté, 401 sinon |
| GET | `/api/espace/aujourdhui` | demandes, livraisons du jour, stocks à vérifier, bénéfice |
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
| GET | `/api/espace/commandes?statut=` | liste |
| GET, PATCH | `/api/espace/commandes/{id}` | détail avec total, marge, avance, message ; changer prix, transport, parts |
| POST | `/api/espace/commandes/{id}/repartir` | proposition de `repartir` |
| POST | `/api/espace/commandes/{id}/accepter` | vers AVANCE_ATTENDUE ou CONFIRMEE |
| POST | `/api/espace/commandes/{id}/encaisser` | `{ montant, moyen }` : avance ou solde |
| POST | `/api/espace/commandes/{id}/livrer`, `/annuler` | statuts |
| POST | `/api/espace/actions/{id}/annuler` | annuler la dernière action, dans les 30 secondes |
| GET | `/api/espace/benefices?mois=AAAA-MM` | total, par éleveur, par commande |
| GET | `/api/espace/clients` | clients et historique |
| GET, POST, PATCH | `/api/espace/avis` | avis reçus |
| GET | `/api/espace/offres/{id}/attentes` | clients à prévenir |
| GET, PUT | `/api/espace/reglages` | réglages |
| POST, DELETE | `/api/espace/notifications` | abonnement du téléphone |
| GET | `/api/espace/recherche?q=` | clients, éleveurs, commandes |

Chaque changement renvoie `action`, un numéro à donner à `/api/espace/actions/{id}/annuler`, ou `null` si rien n'a changé.

Pour changer un stock, le serveur passe toujours par `varier` de `serveur/stock.ts`.
