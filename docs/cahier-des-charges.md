# Cahier des charges — Volaille Link

27 déc. 2026 · @Fallou

Volaille Link sert à vendre des poulets. Les restaurants, hôtels et particuliers voient le stock disponible chez les éleveurs, puis commandent sur le WhatsApp de Babacar. Babacar fixe le prix, livre, et gagne une marge sur chaque poulet.

## Le modèle

Babacar est le seul lien entre les éleveurs et les clients.

*Diagram: Tout passe par Babacar, le client ne voit que le stock (modèle de Volaille Link · qui donne quoi, qui voit quoi)*

Les éleveurs · Donnent leur stock · et leur prix à Babacar · Exemple : 3 000 F\
Babacar · Publie le stock sur le site · Fixe le prix de vente · Exemple : 3 500 F · Marge : 500 F par poulet\
Les clients · Voient le stock sur le site · Commandent sur WhatsApp · Reçoivent leur prix · de Babacar

| Information | Client | Babacar |
| --- | --- | --- |
| Photo, type de poulet, poids | Oui | Oui |
| Stock disponible | Oui | Oui |
| Zone de l’éleveur, par exemple Keur Massar | Oui, choisie par Babacar | Oui |
| Adresse exacte de l’éleveur | Non | Oui |
| Nom et téléphone de l’éleveur | Non | Oui |
| Prix de l’éleveur et marge | Non | Oui |
| Prix de vente | Sur WhatsApp, donné par Babacar | Oui |

Sur le site, un éleveur apparaît seulement comme « Éleveur partenaire, Keur Massar ». Ainsi, un client ne peut pas l’appeler directement et contourner Babacar.

## Périmètre

La V1 fait une seule chose : montrer le stock et amener la commande sur WhatsApp.

| Dans la V1 | Pas dans la V1 |
| --- | --- |
| Site public en français et en wolof, avec les stocks et les prochains arrivages | Compte client |
| Commande envoyée sur le WhatsApp de Babacar, et bouton « Commander à nouveau » | Paiement dans l’application |
| Message vocal en wolof qui explique comment commander | Compte pour les éleveurs |
| « Votre demande », de 1 à 300 poulets et plus, pour tout le monde | Notifications pour les clients |
| Espace privé de Babacar, avec notifications et rappel du matin | Suivi de la commande par lien privé |
| Suivi des éleveurs, stocks, commandes, avances et marges | Quantité conseillée selon le nombre d’invités |
| Réponse WhatsApp préparée avec le prix, le total et l’avance | Commande régulière, par exemple 50 poulets chaque vendredi |
| Mode fêtes, image de l’offre à partager, carte avec QR code | Autres volailles que le poulet |

Les éleveurs n’ont rien à utiliser : ils préviennent Babacar, qui met lui-même le stock sur le site.

## Site public

Le site compte quatre pages, pensées d’abord pour le téléphone. Le client n’a pas de compte à créer.

| Page | Contenu |
| --- | --- |
| Accueil | Total disponible en grand (« 1 250 poulets disponibles aujourd’hui »), offres du moment, comment ça marche en 3 étapes, bouton « Commander des poulets », avec ou sans stock |
| Disponibilités | Toutes les offres et les prochains arrivages, avec filtres par type de poulet, zone et quantité |
| Fiche d’une offre | Photos, type, poids moyen, stock, zone, date de mise à jour, choix de la quantité, vivant ou prêt à cuire |
| À propos | Babacar, son expérience du marché, livraison et paiement, questions fréquentes, contact |

- Là où un prix est attendu, le site affiche « Prix sur WhatsApp ».
- Chaque offre indique « Mis à jour aujourd’hui » ou la date, pour que le client ait confiance dans le stock.
- Une offre épuisée reste visible avec « Bientôt de retour » et un bouton pour écrire à Babacar.
- Un prochain arrivage affiche une quantité et une date, par exemple « 400 poulets prêts le 10 janvier ». Le client peut réserver. Le nombre affiché est ce qu’il reste à réserver ; à zéro, le site affiche « Complet », sans bouton pour réserver.
- « Votre demande » demande combien, où et pour quand, sans choisir d’éleveur. À partir de 50 poulets, Babacar peut réunir plusieurs éleveurs pour servir la commande.
- Toutes les sortes de poulets peuvent être vendues : poulet de chair, poulet du pays, et les autres. Babacar ajoute lui-même un type quand il en a besoin.
- La mention « Halal » est affichée sur le site, confirmée par Babacar.

**Français et wolof :**

- Tout le site public existe dans les deux langues. Un bouton « Français | Wolof » reste visible en haut, et le téléphone retient le choix.
- Le message de commande est écrit dans la langue choisie.
- Un bouton « Écouter en wolof » lance un message vocal de Babacar, de moins d’une minute, sur l’accueil et sur la page de commande. Le son ne part jamais tout seul.
- Fallou et Babacar relisent tous les textes en wolof avant la mise en ligne.
- L’espace de Babacar est en français dans la V1.

**Commander à nouveau :** le téléphone retient la dernière commande, sans compte. Le client la retrouve sur l’accueil, change la quantité ou la date, et l’envoie. Il peut l’effacer d’un geste.

**Mode fêtes :** avant la Korité, le Gamou ou la fin d’année, l’accueil met en avant les réservations et les prochains arrivages. Babacar choisit la fête, les dates et le texte, et le mode s’arrête seul.

**Rencontrez l’expert du marché :** une section de l’accueil présente Babacar avec sa vraie photo, son message vocal en wolof et trois questions prêtes à envoyer sur WhatsApp, par exemple « Quel poulet choisir pour un mariage ? ».

**Heure de réponse :** le site affiche si Babacar est disponible, de 8 h à minuit. Il change ces heures dans ses réglages.

**Prévenez-moi :** sur une offre épuisée, le client laisse son nom et son téléphone. Au retour du stock, Babacar voit combien de clients attendent et leur écrit sur WhatsApp.

**Témoignages :** Babacar demande un avis après une livraison terminée, ajoute la réponse du client sans la changer, et l’affiche seulement avec son accord. Aucun avis inventé n’est publié.

## Commande WhatsApp

Le client passe commande en moins d’une minute, et le message arrive déjà écrit chez Babacar.

Numéro WhatsApp de Babacar : **+221 77 483 63 90**. Il se connecte aussi à son espace avec ce numéro.

1. Le client ouvre une offre, choisit la quantité (dès 1 poulet) et indique vivant ou prêt à cuire.
2. Il remplit un court formulaire : nom, téléphone, type de client, lieu de livraison, date souhaitée.
3. Il appuie sur « Commander sur WhatsApp ». Le site enregistre la demande, prévient Babacar par une notification et ouvre WhatsApp.
4. Le client envoie le message. Babacar répond avec le prix et confirme.

Message envoyé :

> Bonjour Babacar, je souhaite commander sur Volaille Link.
>
> Commande : VL-0042
>
> Produit : Poulet de chair, prêt à cuire
>
> Quantité : 50
>
> Nom : Restaurant Le Baobab (restaurant)
>
> Livraison : Almadies, Dakar (gratuite), vendredi 8 janvier
>
> J’ai noté que la moitié du prix est à verser d’avance à partir de 50 poulets.
>
> Quel est votre prix ?

La demande est enregistrée avant l’ouverture de WhatsApp. Babacar garde donc une trace même si le client n’envoie pas le message, et peut le relancer.

## Livraison et paiement

Babacar s’occupe de la livraison partout au Sénégal, et aucun paiement ne passe par l’application.

| Cas | Règle |
| --- | --- |
| Livraison à Dakar, banlieue comprise (Pikine, Guédiawaye, Rufisque, Keur Massar) | Gratuite |
| Livraison dans les autres régions | Payante. Le site affiche « Payante », et Babacar donne le montant sur WhatsApp |
| Poulets prêts à cuire | Préparés par Babacar en moins de 24 heures |
| Moins de 50 poulets | Le client paie après la livraison |
| 50 poulets ou plus | Le client verse la moitié du prix avant l’arrivée des poulets, puis l’autre moitié après la livraison |
| Moyens de paiement | Espèces, Wave, Orange Money, Mixx by Yas (l’ancien Free Money), carte bancaire, chèque |

Exemple : 50 poulets à 3 500 F coûtent 175 000 F. Le client verse 87 500 F d’avance.

Le client règle directement avec Babacar. L’application sert seulement à noter ce qui est payé et ce qui reste à payer. Babacar encaisse lui-même la carte ou le chèque, et le site ne demande jamais de numéro de carte.

## Espace de Babacar

Babacar est le seul à avoir un compte. Il gère tout depuis son téléphone, avec des mots simples et de gros boutons, et se connecte avec son numéro et un mot de passe.

Il installe son espace sur l’écran d’accueil comme une application et reçoit une notification à chaque nouvelle demande. Sur iPhone, cette installation est obligatoire pour recevoir les notifications.

| Écran | Ce que Babacar y fait |
| --- | --- |
| Aujourd’hui | Voit les nouvelles demandes, les livraisons du jour, les stocks à vérifier, les arrivages et l’argent à régler avec un client, et le bénéfice du mois |
| Éleveurs | Ajoute un éleveur : nom, téléphone, adresse exacte, zone affichée sur le site, notes privées |
| Stocks | Ajoute ou modifie une offre ou un prochain arrivage : photo, type, quantité, prix de l’éleveur, prix de vente. Compte les poulets arrivés et règle les réservations |
| Commandes | Fixe le prix final, répartit une grosse commande entre plusieurs éleveurs, note l’avance et le reste à payer, confirme ou annule |
| Clients | Retrouve les restaurants, hôtels et particuliers, avec leurs commandes passées |
| Bénéfices | Voit la marge par commande, par éleveur et par mois |
| Réglages | Change le numéro WhatsApp, le seuil de l’avance, les moyens de paiement, les textes, l’heure du rappel, le mode fêtes, le message vocal et le mot de passe, et télécharge le QR code |

Mettre à jour un stock doit prendre moins de 10 secondes : un bouton + et un bouton − directement sur la liste.

**Trois aides pour Babacar :**

- **Réponse déjà prête :** il fixe le prix, et l’espace calcule le total, l’avance et le reste. WhatsApp s’ouvre avec le message écrit, qu’il relit et envoie lui-même.
- **Rappel du matin :** une notification ouvre la liste des stocks à vérifier. Pour chacun, il touche « Toujours bon » ou change le chiffre. Il choisit l’heure du rappel.
- **Partager une offre :** un bouton crée une image avec la photo, le stock, la zone et le QR code, prête pour son statut WhatsApp. Elle ne montre ni prix ni nom d’éleveur.

Exemple de réponse préparée :

> Bonjour, voici le prix de votre commande VL-0042.
>
> 50 poulets de chair prêts à cuire : 175 000 F
>
> Livraison à Dakar : gratuite
>
> Avance à verser : 87 500 F
>
> Reste à payer après la livraison : 87 500 F
>
> Vous confirmez ?

**Les 8 réflexes de confort :**

| Réflexe | Dans Volaille Link |
| --- | --- |
| Trouver tout de suite | Une barre de recherche unique pour un client, un éleveur ou une commande. Ctrl + K sur ordinateur |
| Enregistrement automatique | Stocks, prix et notes s’enregistrent seuls, et la valeur changée s’illumine un instant |
| Annuler au lieu de « Êtes-vous sûr ? » | Un bouton « Annuler » reste visible quelques secondes après chaque changement |
| Page en attente | La forme des cartes apparaît pendant le chargement, sans roue qui tourne. Aussi sur le site public |
| Raccourcis affichés | Sur ordinateur, le raccourci est écrit dans la bulle d’aide du bouton |
| Modifier sur place | Babacar touche le stock ou le prix dans la liste et le change directement |
| Reprendre où on était | Babacar retrouve son dernier écran. Le client retrouve ses filtres et sa commande commencée |
| Exemple déjà rempli | Au premier lancement, un éleveur et une offre d’exemple, supprimables d’un geste et jamais visibles sur le site public |

Deux actions demandent toujours un appui volontaire : confirmer une commande et noter une somme reçue. Elles touchent au stock et à l’argent.

## Prix et stock

**Prix.** Marge = prix payé par le client − prix payé aux éleveurs − frais à la charge de Babacar.

Exemple à Dakar : 50 poulets achetés 3 000 F et vendus 3 500 F rapportent 25 000 F. Si la livraison gratuite coûte 5 000 F à Babacar, il lui reste 20 000 F.

Pour 1 ou 2 poulets, la marge est de 500 à 1 000 F et peut être plus petite que le coût de la livraison. L’espace privé affiche donc la marge réelle avant que Babacar confirme, pour qu’il ajuste son prix ou groupe les livraisons.

- Babacar peut changer le prix de vente pour une commande, par exemple pour un gros client.
- L’espace privé l’avertit si le prix de vente est inférieur ou égal au prix de l’éleveur.
- Le prix d’une commande confirmée ne bouge plus, même si l’éleveur change son prix ensuite.

**Stock.** Une demande ne bloque rien : seule la confirmation de Babacar retire les poulets du stock. Pour une commande répartie, chaque éleveur perd seulement sa part.

| Statut | Sens | Effet sur le stock |
| --- | --- | --- |
| Nouvelle | Le client a rempli le formulaire | Aucun |
| Avance attendue | Prix accepté, 50 poulets ou plus, avance pas encore reçue | Aucun |
| Réservée | Sur un arrivage : prix accepté, et avance reçue si elle est demandée. Les poulets ne sont pas encore arrivés | Aucun, mais la quantité est gardée pour ce client |
| Confirmée | Prix accepté, et avance reçue si elle est demandée | Quantité retirée |
| Livrée | Le client a reçu ses poulets, il peut rester une somme à payer | Aucun |
| Terminée | Tout est payé | Aucun |
| Annulée | La commande est abandonnée | Quantité remise si elle avait été retirée |

**Réservation sur un arrivage.** Dès que Babacar accepte, la quantité est gardée pour ce client, même avant l’avance. Le total accepté ne dépasse jamais la quantité annoncée. À l’arrivée, Babacar compte :

- s’il y en a assez, les réservations payées sont confirmées d’un coup et le stock baisse à ce moment ;
- s’il en manque, personne n’est servi tout seul : pour chaque client, il donne les poulets, réduit, complète chez un autre éleveur ou annule ;
- si une avance n’est pas reçue, il la note, attend sans garder les poulets, ou annule ;
- si rien n’est arrivé, il donne une nouvelle date et prévient les clients, ou règle chaque réservation.

Rien n’est remis en vente avant sa dernière décision. L’argent d’une commande annulée, ou payé en trop après une réduction, reste « à régler avec le client » jusqu’à « C’est réglé ».

Le stock ne descend jamais sous zéro. Une offre non mise à jour depuis 3 jours est signalée à Babacar.

## Design

Le design est premium, fluide et très animé, et chaque animation raconte Volaille Link : de l’éleveur au client, en passant par Babacar. La maquette Stitch de Fallou sert de point de départ.

**Gardé de la maquette Stitch :** le vert profond et l’orange, les cartes avec photo et jauge de stock, le filtre par zone, le choix vivant ou prêt à cuire, le QR code et la barre de navigation en bas.

**La page d’accueil, de haut en bas :**

1. **Vidéo d’ouverture :** des poulets dans un élevage, en plein écran, avec le titre qui apparaît mot par mot.
2. **Compteur :** le total disponible défile jusqu’au vrai chiffre du jour.
3. **Le lien :** un trait se dessine pendant le défilement et relie l’éleveur, Babacar et le client. C’est la signature de la marque.
4. **Offres du moment :** les cartes arrivent l’une après l’autre et leur jauge se remplit.
5. **Vivant ou prêt à cuire :** deux grandes images que le client fait glisser.
6. **Livraison :** la carte du Sénégal s’anime, Dakar en « Gratuite », les autres régions en « Payante ».
7. **Appel final :** le bouton WhatsApp et le bouton « Commander des poulets ».

**Mouvement dans tout le site :**

Chaque transition a un rôle précis, pour que le client reconnaisse où il va.

| Transition | Où elle sert |
| --- | --- |
| Rideau avec le logo | À la première ouverture du site, et à l’entrée dans l’espace de Babacar |
| Tracé qui remplit l’écran | Entre les grandes pages. Le trait vert est le « lien » de la marque |
| Images dépliantes | À l’arrivée sur Disponibilités : la page monte, les cartes suivent une par une |
| Zoom de fenêtre | D’une carte vers la fiche de l’offre : la photo s’ouvre jusqu’à remplir l’écran |
| Pile de couleurs | De la fiche vers la commande : l’ancienne page descend et rétrécit, la nouvelle arrive par le bas |

Le fondu avec balayage et l’ouverture oblique ne sont pas retenus : ils feraient le même travail que le tracé. Le flou sur le titre de l’ouverture oblique est gardé pour l’arrivée des titres.

- Une transition dure moins d’une seconde et ne bloque jamais le client. Le retour en arrière est plus court.
- Les boutons répondent au toucher, et la commande se termine par une courte animation de confirmation.
- L’espace de Babacar reste sobre et rapide : le rideau à l’entrée, puis très peu d’animations.

**Les gestes et les détails :**

| Principe | Dans Volaille Link |
| --- | --- |
| Faire sentir que ça a marché | La commande envoyée : le bouton se transforme en coche, et le trait vert relie le client à Babacar. Un stock modifié : le chiffre roule jusqu’à sa nouvelle valeur et la jauge suit |
| Faire grandir au lieu de remplacer | La carte s’agrandit en fiche, et le bouton « Commander » s’ouvre en formulaire |
| Fondre une icône dans l’autre | Un léger flou entre deux icônes, par exemple de « + » à la coche |
| Faire entrer en glissant | Les éléments arrivent par le côté ou par le bas, jamais par un simple fondu |
| Une seule chose en avant | Pendant la commande, le reste de l’écran s’assombrit. Un seul élément animé à la fois |
| Moins bouger ce qui sert souvent | Les boutons + et − du stock changent aussitôt, sans effet. Le rideau du logo ne passe qu’une fois par visite |
| Boutons gros et proches | Le bouton principal est large, en bas de l’écran, sous le pouce |
| Peu de choix | Un seul bouton principal par écran, et cinq champs au maximum pour commander |
| Fin de page souple | Le rebond naturel du téléphone est conservé, sans effet ajouté |
| Réagir en moins d’une seconde | Le bouton répond dès qu’on le touche, et la forme de la page apparaît avant ses données |

**Limites pour rester fluide :**

- Les vidéos sont courtes, sans son, et pèsent 4 Mo au maximum. Une photo s’affiche tout de suite, et remplace la vidéo si la connexion est lente.
- Les animations sont coupées si le téléphone demande moins de mouvement.
- Les vidéos sont libres de droits, nettes et lumineuses, avec une licence qui permet l’usage commercial. Sur une offre, une photo qui ne montre pas les vrais poulets porte la mention « Photo d’illustration ».

**Contenu vrai seulement :** aucun faux avis, aucun chiffre inventé, aucune promesse que Babacar ne peut pas tenir. Le site parle avec des mots simples : « poulets », pas « lots » ni « têtes ».

## Technique

Le projet utilise React et Node.js, dans un nouveau dépôt qui repart de zéro.

| Besoin | Outil |
| --- | --- |
| Site et espace privé | React, TypeScript, Vite, CSS de la maquette |
| Serveur | Node.js, TypeScript, Fastify |
| Base de données | PostgreSQL en ligne sur Neon |
| Photos et vidéos | Cloudinary |
| Hébergement | Render |
| Commande | Lien WhatsApp avec message prérempli |
| Application et notifications de Babacar | Application web installable, notifications push |

Le PC de développement a 8 Go de RAM. La base reste donc en ligne, Docker n’est pas installé, et Claude Code travaille dans une seule session à la fois.

Sur une offre gratuite qui met le serveur en veille, le premier visiteur attendrait : une offre payante est à prévoir pour l’ouverture au public.

**Données à stocker :** éleveurs, offres et arrivages, clients, commandes et leur répartition par éleveur, sommes reçues, mouvements de stock, réglages, compte de Babacar.

**Règles de sécurité, non négociables :**

- Le serveur n’envoie jamais au site public le prix de l’éleveur, le prix de vente, la marge, ni le nom, le contact ou l’adresse exacte de l’éleveur. Les cacher seulement à l’écran ne suffit pas.
- Un test automatique vérifie cette règle à chaque modification.
- Les données de localisation sont retirées des photos avant leur publication.
- Le mot de passe a au moins 12 caractères, n’apparaît jamais dans le code, et les essais de connexion sont limités.
- Le formulaire est protégé contre les robots.
- Le client est informé de l’usage de son nom et de son numéro. Les obligations auprès de la Commission de protection des données personnelles (CDP) du Sénégal sont à vérifier avant l’ouverture.

## Étapes

Chaque étape commence quand la précédente est validée.

1. **Cahier des charges :** Fallou et Babacar valident ce document.
2. **Maquette :** site public et espace de Babacar, cliquables sur téléphone.
3. **Kit Claude Code :** CLAUDE.md, prompts, schéma de la base, maquette.
4. **Socle :** projet, base de données, connexion de Babacar.
5. **Espace de Babacar :** éleveurs, stocks, commandes, avances, bénéfices, notifications.
6. **Site public :** pages, filtres, commande WhatsApp.
7. **Tests et mise en ligne :** avec de vrais éleveurs et de vrais stocks.

Objectif : ouvrir avant la Korité, attendue vers le 10 mars 2027 selon la lune.

## Tests avant la mise en ligne

- [ ] Un client commande depuis un iPhone et un Android, et le message arrive complet chez Babacar
- [ ] Aucune réponse du serveur au site public ne contient un prix, une marge ou un nom d’éleveur
- [ ] Une commande confirmée retire la bonne quantité, une annulation la remet
- [ ] Deux confirmations en même temps ne rendent pas le stock négatif
- [ ] La marge affichée est juste sur 5 commandes calculées à la main
- [ ] Babacar ajoute un éleveur et une offre seul, sans aide
- [ ] Le site reste utilisable avec une connexion mobile lente
- [ ] Babacar reçoit une notification sur son téléphone à chaque nouvelle demande
- [ ] Une commande de 49 poulets ne demande pas d’avance, une commande de 50 en demande une
- [ ] Une réservation de 50 poulets est acceptée et son avance notée avant l’arrivée, puis confirmée quand Babacar compte les poulets
- [ ] Une commande de 300 poulets répartie entre 3 éleveurs retire la bonne part à chacun
- [ ] Le site affiche « Gratuite » pour Dakar et « Payante » pour les régions
- [ ] Les transitions restent fluides sur un téléphone Android d’entrée de gamme
- [ ] Le bouton « Annuler » remet bien l’ancien stock et l’ancien prix
- [ ] L’éleveur et l’offre d’exemple n’apparaissent jamais sur le site public
- [ ] Chaque action donne une réponse visible en moins d’une seconde, même avec une connexion mobile lente
- [ ] Aucun texte français ne reste sur le site public quand le wolof est choisi
- [ ] Le total, l’avance et le reste sont justes dans la réponse préparée
- [ ] « Commander à nouveau » marche après avoir fermé puis rouvert le site
- [ ] L’image partagée ne montre ni prix ni nom d’éleveur

## Validation

La maquette commence quand les deux cases sont cochées.

- [ ] Fallou valide le cahier des charges
- [ ] Babacar valide le cahier des charges
