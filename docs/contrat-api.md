# Contrat entre le site et le serveur

JSON partout. Dates `AAAA-MM-JJ`. Montants entiers en francs CFA. Erreur : `{ "message": "…" }` avec 400, 401, 403 (écriture depuis une autre origine), 404, 409 (stock ou statut), 429 ou 503 (serveur occupé).

## Public, sans connexion

Hors de l'API : `/robots.txt` et `/sitemap.xml`, écrits par le serveur.

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| GET | `/api/public/sante` | `{ "ok": true }` si la base répond |
| GET | `/api/public/accueil` | `Accueil` : total disponible, numéro WhatsApp, heures de réponse, seuil d'avance, moyens de paiement, types de poulets (pour « Quel poulet ? »), fête activée par Babacar et pas encore passée (`FetePublique` ou `null`), vocal avec son texte, années d'expérience (`null` sans l'année des débuts), trois photos de Babacar (visage, au travail, en livraison), trois avis publiés au plus (texte, genre et zone du client ; `nom` seulement avec son accord à part). Une partie vide vaut `null` ou `[]` |
| GET | `/api/public/version` | `{ version }` : change à chaque écriture de Babacar et au démarrage du serveur. Lu en mémoire, sans la base, jamais gardé en cache. Une page ouverte le compare et relit les stocks s'il a changé |
| GET | `/api/public/offres` | liste d'`OffrePublique` (voir `partage/modeles.ts`) |
| GET | `/api/public/offres/{id}` | une `OffrePublique` |
| POST | `/api/public/commandes` | `NouvelleCommande` vers `CommandeCreee`. Sans `offreId` (« Votre demande », de 1 à 300 poulets et plus), `typeId` est le type voulu, ou `null` pour « Babacar me conseille ». Avec une offre, le type est celui de l'offre. `occasion` : une de la liste `OCCASIONS`, ou `null` |
| POST | `/api/public/offres/{id}/attentes` | `{ nom, telephone, langue, site }`, si l'offre est épuisée |

`OffrePublique` donne aussi `ageSemaines` et `sexe` quand Babacar les a remplis, jamais sa note. Le site regroupe lui-même les lots (`partage/lots.ts`).

Le total disponible compte seulement les offres sans date (`disponibleLe` vide). Un arrivage garde sa date jusqu'à la confirmation de Babacar, et disparaît du site public dès que la date est passée.

`NouvelleCommande.cle` : un code au hasard (uuid) par envoi. Le même code renvoyé après une coupure redonne la même commande, sans en créer une deuxième. `site` est le piège à robots, toujours vide.

Limites : 30 envois par heure et par adresse, 5 par heure et par numéro, commandes et « Prévenez-moi » ensemble. Au-delà : 429. « Prévenez-moi » sur une offre de nouveau en stock : 409. Offre retirée du site : 404.

Une commande publique ne retire rien du stock. Si la quantité dépasse le stock de l'offre, le serveur accepte quand même : Babacar peut réunir plusieurs éleveurs.

Pour un arrivage, `stock` est ce qu'il reste à réserver. Une quantité plus grande est refusée : 409 avec `{ message, reste }`. `reste` vaut 0 quand l'arrivage est complet. Un arrivage compté mais pas encore réglé n'est pas montré.

Le message WhatsApp est composé par le serveur avec `messageClient` de `partage/metier.ts`, puis renvoyé dans `CommandeCreee`. Il reprend seulement ce que le client vient d'écrire, même si son numéro est déjà connu : le site l'affiche mot pour mot avant l'envoi.

## Espace de Babacar, avec sa session

| Méthode | Adresse | Rôle |
| --- | --- | --- |
| POST | `/api/connexion` | `{ telephone, motDePasse }`, ouvre la session. 429 après 5 erreurs |
| POST | `/api/deconnexion` | ferme la session |
| POST | `/api/mot-de-passe` | `{ actuel, nouveau }`, renvoie `{ fermees }`. Garde cet appareil connecté, ferme les autres. Même limite d'essais que la connexion. Mauvais mot de passe : 400, jamais 401 |
| GET | `/api/moi` | 200 si connecté, 401 sinon |
| GET | `/api/espace/aujourdhui` | `Aujourdhui` : demandes, livraisons du jour, réservations en attente, argent à régler, 7 derniers jours et 7 jours d'avant, bénéfice du mois, ce que les clients doivent encore, poulets déjà réservés par type, fêtes à rappeler et fête active. Les stocks à vérifier viennent de la liste des offres |
| GET, POST | `/api/espace/eleveurs` | liste, ajout |
| PUT | `/api/espace/eleveurs/{id}` | modifier |
| GET, POST | `/api/espace/types` | `TypePoulet`, `SaisieType` : nom, nom wolof, descriptions, photo, `rare`, `masque`. Un nom déjà connu redonne le même type ; supprimé, il revient |
| PATCH | `/api/espace/types/{id}` | seulement les champs envoyés. 409 si un autre type a ce nom. `masque` cache aussi ses lots du site. « Annuler » remet |
| POST | `/api/espace/types/ranger` | `{ ids }` : l'ordre, pour Babacar et pour le client |
| GET, POST | `/api/espace/offres` | liste complète, ajout d'un seul lot (gardé pour les pages restées ouvertes) |
| POST | `/api/espace/lots` | `AjoutLots` : un éleveur connu ou nouveau, un nouveau type s'il le faut, 1 à 30 lots avec `poidsMin` et `poidsMax` en grammes, ou `null` deux fois si le poids n'est pas connu. Tout est enregistré, ou rien. La même `cle` reçue deux fois n'ajoute rien de plus. Un seul « Annuler » retire tout |
| PATCH | `/api/espace/offres/{id}` | prix, poids (`poidsMin` et `poidsMax` ensemble), âge, coq ou poule, note privée, visibilité, photo, et nouvelle date d'un arrivage. Après « aucun arrivé », la nouvelle date remet le nombre annoncé et garde les réservations |
| POST | `/api/espace/offres/{id}/stock` | `{ "stock": 120 }` ou `{ "variation": -1 }` |
| POST | `/api/espace/offres/{id}/verifier` | « Toujours bon ». Refusé pour un arrivage |
| POST | `/api/espace/offres/{id}/arriver` | `{ "stock": 380 }`, « Ils sont arrivés », 0 compris. Renvoie `Arrivee` : combien de commandes sont confirmées, et combien attendent une décision |
| POST | `/api/espace/offres/{id}/terminer` | aucun arrivé, plus aucune réservation et pas de nouvelle date |
| GET | `/api/espace/offres/{id}/reservations` | `ReservationsArrivage` : réservations acceptées, et demandes pas encore acceptées |
| GET | `/api/espace/photos` | `{ "disponibles": false }` tant que Cloudinary n'est pas réglé |
| POST | `/api/espace/photos` | la photo elle-même (JPEG, PNG ou WebP, 8 Mo), pour un poulet ou pour Babacar. Renvoie `{ photoUrl }`. 503 sans Cloudinary |
| POST | `/api/espace/vocal` | le son lui-même (`application/octet-stream`, 8 Mo) : Ogg, M4A, 3GP, AMR, MP3 ou AAC. Converti en MP3, renvoie `{ vocalUrl, duree }`. 400 au-dessus d'une minute, 503 sans Cloudinary. Rien n'est encore publié |
| GET | `/api/espace/babacar` | `SurBabacar`, ce qui est vraiment sur le site : les trois photos, le vocal avec son texte en français et en wolof, l'année des débuts |
| PATCH | `/api/espace/babacar` | seulement ce qui change ; `null` retire, et enlève aussi la photo ou le vocal livrés avec le site (`partage/babacar.ts`). `vocal` va toujours avec ses deux textes. Renvoie `{ action }`. 409 si le fichier n'est plus disponible |
| GET | `/api/espace/fetes` | `FeteEspace[]`, les sept, dans l'ordre : date, textes, « Date confirmée », jours du rappel, et `active` |
| PATCH | `/api/espace/fetes/{code}` | `ChangementFete`, seulement ce qui change. Date : pas passée, 400 jours au plus. Pas de date pour la fin d'année. `nomFr` et `nomWo` : « Autre fête » seulement |
| POST | `/api/espace/fetes/{code}/activer` | `{ remplace }` : la fête que Babacar accepte d'arrêter, ou `null`. 409 si une autre est active et qu'elle n'est pas nommée, ou si la date manque ou est passée |
| POST | `/api/espace/fetes/{code}/arreter`, `/plus-tard` | arrête la fête ; ne plus rappeler pendant trois jours. Toutes ces écritures renvoient `{ action }` |
| GET | `/api/espace/commandes?statut=&client=` | `ListeCommandes` : les 200 plus récentes, et le nombre par statut |
| POST | `/api/espace/commandes` | `AjoutCommande` : reçue par téléphone ou en personne |
| GET | `/api/espace/commandes/{id}` | `DetailCommande` : comptes, sommes, les stocks où prendre, et l'arrivage choisi |
| PATCH | `/api/espace/commandes/{id}` | `ChangementCommande`. « Avance attendue » : seulement `parts` |
| POST | `/api/espace/commandes/{id}/repartir` | refait et enregistre la répartition |
| POST | `/api/espace/commandes/{id}/accepter` | vers AVANCE_ATTENDUE ou CONFIRMEE. Sur un arrivage : AVANCE_ATTENDUE ou RESERVEE, et les poulets sont gardés |
| POST | `/api/espace/commandes/{id}/encaisser` | `{ montant, moyen, jour }`. `jour` est facultatif, jamais dans le futur. L'avance complète confirme et retire le stock ; avant l'arrivée, elle donne RESERVEE |
| POST | `/api/espace/commandes/{id}/confirmer` | avance complète, mais les poulets manquaient |
| POST | `/api/espace/commandes/{id}/rouvrir` | AVANCE_ATTENDUE ou RESERVEE vers NOUVELLE, sans somme reçue |
| POST | `/api/espace/commandes/{id}/livrer`, `/annuler` | statuts. Livrer une commande déjà payée la termine. `livrer` accepte `fraisTransport` (facultatif, 0 ou plus) : le coût dit à la livraison remplace celui de la commande |
| POST | `/api/espace/commandes/{id}/regler` | `{ note }`, facultative. « C'est réglé » |
| POST | `/api/espace/commandes/{id}/reduire` | `{ quantite }`, plus petite. Une fois les poulets comptés, confirme aussi si l'avance est complète |
| POST | `/api/espace/commandes/{id}/servir` | arrivage compté : donne ses poulets et confirme |
| POST | `/api/espace/commandes/{id}/completer` | `{ parts }`, arrivage compté : le reste vient d'autres éleveurs |
| POST | `/api/espace/commandes/{id}/attendre` | arrivage compté, avance pas reçue : ses poulets ne sont plus gardés |
| POST | `/api/espace/commandes/{id}/sommes/{somme}/barrer` | `{ raison }` |
| POST | `/api/espace/actions/{id}/annuler` | annuler la dernière action, dans les 30 secondes |
| GET | `/api/espace/benefices?periode=mois&jour=AAAA-MM-JJ` | `Benefices` de la période qui contient ce jour : `jour`, `semaine` (du lundi), `mois` ou `annee`. Totaux, période d'avant aux mêmes jours, barres, classements, argent reçu, commandes comptées, et ce que les clients doivent encore, toutes périodes ensemble. Un jour futur donne aujourd'hui |
| GET | `/api/espace/clients` | `LesClients` : clients avec leurs totaux, et le nombre de clients effacés, qui ne sont plus dans la liste ni dans la recherche. Leurs commandes : `commandes?client=` |
| GET | `/api/espace/avis` | `LesAvis` : avis reçus, et clients livrés depuis moins de 60 jours sans avis, avec la question prête pour WhatsApp |
| POST | `/api/espace/commandes/{id}/demander-avis` | note que l'avis est demandé. 409 avant la livraison |
| POST | `/api/espace/avis` | `NouvelAvis`. `commandeId: null` pour un ancien client. Sans l'accord du client, l'avis est gardé et n'est pas publié. 400 si le nom doit être montré sans être écrit, ou sans l'accord pour l'avis |
| GET | `/api/espace/clients/{id}/effacement` | `AEffacer` : ce qui disparaît, ce qui reste, et ce qui empêche. Ne change rien |
| POST | `/api/espace/clients/{id}/effacer` | `{ avisASupprimer }` : les avis à supprimer aussi, parmi ceux de `AEffacer`. Mêmes règles que `npm run effacer-client`, et son nom quitte les avis gardés. Définitif. 409 avec une commande en cours ou de l'argent à régler |
| GET | `/api/espace/{offres,eleveurs,types,commandes}/{id}/suppression` | `AvantSuppression` : ce qui va se passer, en une phrase, ou les commandes à finir d'abord. Ne change rien |
| POST | `/api/espace/{offres,eleveurs,types,commandes}/{id}/supprimer` | Définitif, sans « Annuler ». Jamais servi : effacé. Déjà dans une commande : retiré des listes et du site, les comptes restent justes. 409 avec une commande promise pas encore livrée, de l'argent noté, ou une commande livrée |
| PATCH | `/api/espace/avis/{id}` | `ChangementAvis`. Un nouveau `texte` exige `accordTexte` (400 sinon) : vrai, l'accord prend la date du jour ; faux, l'avis quitte le site. Les premiers mots restent dans `textePremier`, jamais envoyés au site. Retirer `accord` cache l'avis et le nom. 409 pour publier sans accord |
| POST | `/api/espace/avis/{id}/supprimer` | définitif, sans « Annuler » |
| GET | `/api/espace/offres/{id}/attentes` | `ClientAPrevenir[]` : qui attend, dans l'ordre, avec le message prêt dans sa langue. Ceux prévenus depuis moins d'un jour restent dans la liste |
| POST | `/api/espace/attentes/{id}/prevenir` | noté comme prévenu : `{ action }`. 409 si les poulets ne sont plus en vente. Le serveur n'envoie rien : Babacar envoie depuis WhatsApp |
| GET, PATCH | `/api/espace/reglages` | `Reglages` : numéro WhatsApp, heures, seuil de l'avance, moyens de paiement. `rappelA` : l'heure du rappel du matin, « 07:30 », heure de Dakar. Le GET ajoute `adresseSite`, réglée sur le serveur (`ADRESSE_SITE`), et `cleNotifications`, la clé publique ou `null`. La même heure au début et à la fin veut dire « à toute heure » ; une fin avant le début est refusée. On envoie seulement ce qui change. S'annule comme le reste |
| GET, POST, DELETE | `/api/espace/notifications` | GET : `EtatNotifications`, combien d'appareils. POST : `AbonnementTelephone`, lié à la session : déconnecté, il ne reçoit plus rien. Dix appareils au plus. Seulement les services de Google, Apple, Mozilla et Microsoft, sinon 400. 409 sans clés sur le serveur. DELETE : `{ adresse }` |
| POST | `/api/espace/notifications/essai` | `{ adresse }` : une notification à ce seul appareil. 409 s'il n'est plus enregistré, 502 si le service refuse ou ne répond pas |
| GET | `/api/espace/recherche?q=` | clients, éleveurs, commandes |

Chaque changement renvoie `action`, un numéro à donner à `/api/espace/actions/{id}/annuler`, ou `null` si rien n'a changé.

Les `POST` sur une commande envoient aussi `version`, celle vue à l'écran : si la commande a changé depuis, 409. Ils renvoient `CommandeChangee`. `probleme` est rempli quand la somme est notée mais que les poulets manquent.

Pour créer une commande, `/api/public/commandes` passe par `creerCommande` de `serveur/commandes.ts`, avec l'origine `SITE`.

Pour changer un stock, le serveur passe toujours par `varier` de `serveur/stock.ts`. Les règles des arrivages sont dans `serveur/reservations.ts`.
