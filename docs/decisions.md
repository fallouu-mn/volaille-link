# Décisions prises

| Sujet | Décision | Pourquoi |
| --- | --- | --- |
| Départ | Nouveau dépôt. L'ancien projet de septembre n'est pas repris | Son serveur ne démarrait pas et il montrait des données d'éleveurs |
| Technologies | React et Node.js, à la place d'Angular et Spring Boot (27 décembre 2026) | PC de 8 Go de RAM, plus simple à lancer et à mettre en ligne |
| TypeScript côté serveur | Lancé directement par Node, sans étape de construction | Moins de mémoire, moins de choses qui cassent |
| Accès à la base | SQL simple avec `pg`, sans ORM | Léger, et les règles de stock restent visibles |
| Style | CSS de la maquette, sans Tailwind | Reprendre le design validé sans le réécrire |
| Animations | Web Animations API et CSS, comme la maquette | Aucune bibliothèque à charger |
| Site et serveur | Une seule adresse : Node sert le site React construit | Connexion plus simple et plus sûre |
| Port du serveur sur le PC | 8081, à la place de 8080 (27 décembre 2026). En ligne, la variable `PORT` décide | Le service Apache `PEMHTTPD-x64` occupe déjà 8080 sur le PC de Fallou, on n’y touche pas |
| Base | PostgreSQL chez Neon, deux bases : développement et tests | Pas de Docker, 8 Go de RAM |
| Nom de l'éleveur | Jamais public, seulement la zone | Sinon le client contourne Babacar |
| Prix | Jamais publics, même absents de la réponse du serveur | Les cacher à l'écran ne suffit pas |
| Livraison | Gratuite dans la région de Dakar, banlieue comprise. « Payante » ailleurs | Babacar donne le montant sur WhatsApp |
| Avance | La moitié du total, arrondie au franc supérieur, à partir de 50 poulets | Seuil modifiable dans les réglages |
| Stock | Retiré à la confirmation, pas à la demande | Une demande n'est pas une vente |
| Commande supérieure au stock | Acceptée, Babacar répartit | Grosses commandes d'hôtels |
| Langues | Site en français et en wolof, espace en français | V1 |
| Poulets dessinés | Provisoires, remplacés par des photos | Un seul style, plus premium |
| Heure | Dakar, sans changement d'heure | Heures de réponse et rappel |
| Blocage après 5 erreurs | L'adresse internet qui se trompe, 15 minutes, pas le compte | Le numéro de Babacar est public : n'importe qui pourrait l'empêcher d'entrer |
| Adresse du visiteur en ligne | `PROXYS` = nombre d'intermédiaires de l'hébergeur, obligatoire. `X-Forwarded-For` se lit depuis la fin | Le début de cette liste peut être inventé par le visiteur |
| Session | 30 jours après la dernière visite | Babacar ne retape pas son mot de passe chaque matin |
| Mot de passe | `.env` sert seulement à créer le compte. Ensuite : `npm run mot-de-passe`, qui ferme toutes les sessions | L'écran dans Réglages viendra plus tard |
| Calcul du mot de passe | 32 Mo par vérification, 2 à la fois, 20 en attente, puis refus | Des essais en masse ne doivent pas faire tomber le serveur |
| Arrivage à sa date | Il ne devient jamais disponible tout seul. L'offre passe dans « à vérifier » : Babacar touche « Ils sont arrivés » et confirme le nombre, ou change la date. D'ici là, elle ne compte ni dans le total ni dans une répartition, et le site la cache dès que la date est passée | On ne vend pas des poulets qui ne sont pas arrivés |
| Jauge | `stock_reference` monte avec le stock, par une règle de la base | La jauge ne déborde jamais, quelle que soit la requête |
| Prix de vente | Refusé s'il est inférieur ou égal au prix de l'éleveur, par le serveur et par la base | Jamais de vente à perte par erreur |
| « Annuler » un stock | Le serveur applique la variation inverse, pas l'ancien chiffre | Une vente faite entre-temps n'est pas effacée |
| Photos | `sharp` les réécrit sur le serveur : 1600 px, sans position GPS. Dossier `volaille-link`. Sans `CLOUDINARY_URL`, tout marche sans photo | Réduire dans le navigateur ne suffit pas à protéger l'adresse des éleveurs |
| Données reçues | Le serveur ne convertit rien et refuse un champ inconnu | Une valeur vide deviendrait un stock à zéro |

## Pas dans la V1
Compte client, paiement en ligne, compte éleveur, suivi par lien, quantité conseillée, commande régulière, autres volailles.
