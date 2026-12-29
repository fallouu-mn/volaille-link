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
| Arrivage à sa date | Il ne devient jamais disponible tout seul. L'offre passe dans « à vérifier » : Babacar touche « Ils sont arrivés » et compte, ou change la date. Avant la date, un bouton discret « Déjà arrivés ? » ouvre le même écran, avec un rappel de la date prévue. D'ici là, elle ne compte ni dans le total ni dans une répartition, et le site la cache dès que la date est passée | On ne vend pas des poulets qui ne sont pas arrivés |
| Jauge | `stock_reference` monte avec le stock, par une règle de la base | La jauge ne déborde jamais, quelle que soit la requête |
| Prix de vente | Refusé s'il est inférieur ou égal au prix de l'éleveur, par le serveur et par la base | Jamais de vente à perte par erreur |
| « Annuler » un stock | Le serveur applique la variation inverse, pas l'ancien chiffre | Une vente faite entre-temps n'est pas effacée |
| Photos | `sharp` les réécrit sur le serveur : 1600 px, sans position GPS. Dossier `volaille-link`. Sans `CLOUDINARY_URL`, tout marche sans photo | Réduire dans le navigateur ne suffit pas à protéger l'adresse des éleveurs |
| Données reçues | Le serveur ne convertit rien et refuse un champ inconnu | Une valeur vide deviendrait un stock à zéro |
| À régler avec le client | L'argent d'une commande annulée, ou payé en trop après une réduction, reste dans « Aujourd'hui » jusqu'à « C'est réglé », avec une note facultative et la date. Remplace « Avance à rendre » pour toutes les commandes | L'argent reçu ne disparaît jamais, et il peut être rendu ou gardé pour la prochaine commande |
| Réserver sur un arrivage | Accepter garde la quantité tout de suite, même avant l'avance. « Réservée » : avance complète, ou moins de 50 poulets. Le stock baisse seulement à l'arrivée. Une réservation = un seul arrivage | L'avance se paie avant l'arrivée |
| Limite d'un arrivage | Le total accepté ne dépasse jamais le nombre annoncé, et ce nombre ne descend pas sous ce qui est accepté, même avec « Annuler » | Ne pas promettre deux fois les mêmes poulets |
| Il en manque à l'arrivée | Personne n'est servi tout seul : Babacar choisit pour chaque client. Rien n'est en vente avant son dernier choix. Il peut s'arrêter et reprendre | C'est lui qui connaît ses clients |
| Avance pas reçue à l'arrivée | Les réservations payées sont confirmées. Pour les autres, Babacar note l'avance, attend sans garder les poulets, ou annule | Les poulets ne restent pas bloqués |
| Aucun poulet arrivé | Babacar compte 0, puis donne une nouvelle date (les réservations restent, et il voit les clients à prévenir) ou règle chaque réservation | Un retard n'efface rien |
| Avance barrée | Une « Réservée » dont l'avance n'est plus complète redevient « Avance attendue ». Ses poulets restent gardés | Babacar décide s'il attend |
| Arrivage complet | Le site montre ce qu'il reste à réserver. À 0 : « Complet », sans bouton pour réserver, et le serveur refuse aussi. « Prévenez-moi » reste proposé | Le client sait tout de suite |
| Jour d'une somme | Aujourd'hui par défaut. Un jour passé est possible, un jour futur est refusé | Babacar note parfois le lendemain |
| Bénéfice | Une commande compte à partir de sa livraison, dans le mois de la livraison à Dakar. Le reste à encaisser est à part, tous les mois ensemble | Une vieille dette ne disparaît pas quand le mois change |
| Commande ajoutée par Babacar | Par téléphone ou en personne. Même fonction que le site : `creerCommande` de `serveur/commandes.ts` | Exactement les mêmes règles |
| Client | Reconnu par son numéro, sous une seule forme. La fiche garde son nom, chaque commande garde le nom donné | Pas de doublon, et personne ne renomme un client depuis le site |
| Numéro d'un client | Mobile (7…) ou fixe (33…) sénégalais, ou étranger avec + ou 00. Sans indicatif, il est sénégalais. Règle : `normaliserNumeroClient`. La connexion de Babacar et les éleveurs gardent `normaliserNumero`, mobile sénégalais seulement | Hôtels avec un fixe, clients de l'étranger |
| Modifier une commande | « Nouvelle » : nombre, type, vivant ou prêt à cuire, lieu, date, prix. Si le nombre ou le type change, l'avance et les parts sont refaites ; si le type change, son prix est reproposé | Le client change souvent d'avis avant d'accepter |
| Rouvrir une commande | « Avance attendue » ou « Réservée » redevient « Nouvelle » seulement sans somme reçue. Une somme barrée ne compte pas comme reçue. Sinon : annuler et en créer une autre | Le prix promis ne change plus quand le client a payé |
| Parts des éleveurs | Elles changent jusqu'à la confirmation, puis plus rien ne change | Un éleveur peut vendre ses poulets pendant qu'on attend l'avance |
| Avance reçue, mais poulets partis | La somme est notée quand même. La commande reste en « Avance attendue » et apparaît dans « Aujourd'hui » | L'argent est vraiment reçu |
| Somme notée par erreur | Barrée avec la date et une raison, jamais effacée. Le reste à payer est recalculé, « Terminée » redevient « Livrée » s'il manque de l'argent. Le stock ne bouge pas | Garder la trace de chaque somme |
| Livraison hors de Dakar | Babacar met un montant ou choisit « Offerte ». Sans choix, il ne peut ni envoyer le prix ni accepter. La base le refuse aussi | Le message dirait « gratuite » par erreur |
| Prix d'une commande trop bas | Averti, pas refusé, même au prix de l'éleveur ou en dessous. Le refus reste pour les offres | Cahier des charges : Babacar peut baisser son prix pour un gros client |
| Appui volontaire | Confirmer et noter une somme : deux appuis, le deuxième bouton s'active après une demi-seconde. Chaque action porte la version vue à l'écran | Un double appui ou deux téléphones ne comptent pas deux fois |
| Exemples | `npm run demo` et `npm run demo:enlever`. Chaque ligne est marquée `exemple`, numéros EX-. Jamais sur le site, jamais mélangés aux vraies commandes. L'ajout est refusé en ligne | Les enlever sans toucher aux vraies données |
| Offre épuisée | « Épuisé pour le moment », à la place de « Bientôt de retour » du cahier des charges | On ne promet pas un retour qui n'est pas prévu |
| Parties vides du site | Sans photo, avis, vocal ou fête, la partie n'apparaît pas. Une fête sans titre en wolof ne s'affiche pas en wolof | Rien de provisoire en ligne |
| Parcours de Babacar | Licence en agro-industrie, et ses années d'expérience seulement quand il a donné l'année de ses débuts. Rien d'autre : ni école, ni « certifié », ni « ingénieur ». Phrase entière sur l'accueil, repères sur la page de l'expert seulement | Vraies informations données par Fallou le 27 décembre 2026 |
| Carte de livraison | OpenFreeMap (données OpenStreetMap, gratuit, sans clé, sans garantie) avec `maplibre-gl`, dans des fichiers à part chargés près de la section. Le site n'autorise que `https://tiles.openfreemap.org` en plus de lui-même | Accepté par Fallou. Rien ne ralentit l'ouverture |
| Carte de secours | La carte dessinée reste si le service ne répond pas en 7 secondes, sans message. Économie de données ou réseau lent (2G, 3G) : dessin et bouton « Ouvrir la carte » | Le texte à côté dit déjà tout |
| Contenu de la carte | Régions de la maquette, Dakar en orange, routes et noms des lieux. Jamais d'éleveur. Au bord de la mer, la vraie côte corrige le dessin simplifié : sans ça, le Plateau semblait hors de la livraison gratuite. Les quartiers de Dakar sont écrits dans `fond.ts` | Demandé par Fallou. Le service ne donne les quartiers que de très près |
| Polices | `site/src/polices.css` : le morceau principal seul sous le nom de la police, les lettres rares sous « … Plus ». Demandées dès l'ouverture et activées avant de dessiner, 200 ms d'attente au maximum | Sinon Chrome ouvre Arial par précaution : 2 secondes perdues dans Lighthouse, et le titre changeait de forme |
| Scène de l'accueil | 8 poulets sur ordinateur, 4 plus simples sur téléphone. Une image fixe d'abord, puis le mouvement part de cette image | Demandé par Fallou |
| Zones de l'accueil | Seulement celles des offres visibles avec du stock | Aucune zone promise sans poulet |
| Réglages du site | Heures, seuil, moyens de paiement et numéro WhatsApp viennent de la base, jamais du code | Babacar pourra les changer (étape 6) |
| Heures de réponse | De 8 h à minuit. Dans la base, minuit s'écrit 24 ; sur le site, toujours « minuit ». Une page laissée ouverte change seule à l'heure juste | Demandé par Fallou |
| Limite d'envois | 30 par heure et par adresse, 5 par heure et par numéro | Beaucoup de clients partagent la même adresse sur le réseau mobile |
| Commande envoyée | Enregistrée d'abord, puis WhatsApp. Un grand bouton « Ouvrir WhatsApp » reste toujours affiché, même après un rechargement | Beaucoup de téléphones bloquent l'ouverture automatique |
| Envoi répété | Chaque envoi porte un code au hasard | Une coupure de réseau ne crée pas deux commandes |
| Avis | Le site montre le genre (« Restaurant »), pas le nom | Le nom demande l'accord du client (étape 6) |
| Effacer un client | `npm run effacer-client` : retire nom, numéro et lieu partout, garde quantités et montants. Refusé avec une commande en cours ou de l'argent à régler | Le client peut le demander, les comptes restent justes |
| Lien partagé | Titre, phrase et image `partage.jpg`, sans chiffre | Un stock écrit dans l'image serait vite faux |
| Espace de Babacar | Un petit lien « Admin » vers `/espace`, le même mot en français et en wolof : en haut sur ordinateur, dans le menu du bas sur téléphone. Pas dans le pied de page. Le site public ne charge rien de l'espace et ne dit pas si quelqu'un est connecté. `/espace` reste hors de Google | Demandé par Fallou : Babacar entre depuis le site, sans retenir l'adresse |
| Accueil (étape 5, à valider par Fallou) | Babacar vient juste après l'ouverture. « Éleveur, Babacar, vous » et « L'expert » ne font plus qu'une section : le trait part de l'éleveur, entoure son nom et arrive chez le client | Fallou trouvait le site générique et veut Babacar au centre |
| Offres de l'accueil | Une en grand (celle qui a une photo, sinon la plus grande), quatre au plus en lignes, puis le lien vers toutes les offres | Éviter une rangée de cartes identiques |
| « Les poulets » | Des lignes, pas une grille. Trois parties : disponibles, arrivages, épuisés. Toute la ligne est un seul lien ; le bouton « Commander » ou « Réserver » est dessiné dedans et ouvre la fiche, où l'on choisit le nombre | Demandé par Fallou |
| Prix | « Babacar vous donne le prix sur WhatsApp. », une seule fois, sous le titre des offres (accueil et liste) | Demandé par Fallou |
| Barre « Commander 10 poulets » | Sur téléphone, après un choix du client. Elle s'en va quand le vrai bouton est visible ou dépassé. Si elle recouvre ce qu'il vient de toucher, la page monte un peu, 0,6 seconde après son dernier appui | Demandé par Fallou. Rien ne bouge sous le doigt |
| « Photo d'illustration » | Seulement si Babacar a coché « C'est une photo d'exemple, pas les vrais poulets ». Au pluriel seulement pour les deux images « vivant ou prêt à cuire », qui sont au site | Demandé par Fallou |
| Contrôle des superpositions | Dans `tests/ecran`, avec le Chrome du PC et aucune dépendance de plus. Sans Chrome, il est sauté et le dit | Demandé par Fallou |
| Pages légales | Conditions générales et mentions légales absentes du site construit tant qu'une information manque (`docs/pages-legales.md`). Seuil, moyens de paiement et numéro viennent des réglages. Le nom complet de Babacar n'est que dans ces deux pages | Demandé par Fallou. Rien d'inventé |
| Langue des pages légales | En français pour tous. En wolof, le titre et une phrase le disent. Confidentialité existe dans les deux langues | Une règle mal traduite serait un risque. Validé par Fallou |
| « Commander » sur la fiche | À sa place dans la page, plus collé en bas de l'écran | Collé, il cachait la zone et la livraison |
| Images des poulets | La vraie photo d'abord. Le dessin si elle manque ou ne s'ouvre pas. Une silhouette pour chacun des 4 types, une autre, commune, pour les types ajoutés par Babacar | Demandé par Fallou : reconnaître le type sans la couleur |
| Photos de Babacar | Trois places dans les réglages : visage, au travail, en livraison. Une photo ou un vocal absent ne laisse aucun cadre, aucune silhouette, aucun bouton | Rien de faux en ligne |
| Transitions | Toutes sous une seconde. Le rideau de la maquette (2,2 s) est raccourci. Au retour : un glissement court | Demande de Fallou |
| Sécurité des transitions | Une transition pas finie après 1,2 seconde est coupée et la page s'affiche. Une page en panne montre « Le site ne répond pas » et « Réessayer », le menu reste. `tests/ecran/blocages.test.ts` refait 146 passages et regarde aussi l'image de l'écran | Le tracé vert restait à l'écran après « L'expert » (décembre 2026). Demandé par Fallou |
| Confirmation d'une commande | Le trait et la coche se dessinent. Le bouton ne devient pas une coche | Validé par Fallou avec l'étape 5 |
| Réglages | Chaque changement s'enregistre seul, avec « Annuler ». Le numéro WhatsApp demande deux appuis : une erreur enverrait les commandes à quelqu'un d'autre. Le numéro de connexion ne change pas avec lui. Les commandes déjà reçues gardent leur seuil | Même façon de faire que les stocks |
| Mot de passe depuis Réglages | L'ancien est demandé, cinq essais par quart d'heure. L'appareil utilisé reste connecté, les autres sont déconnectés. `npm run mot-de-passe` reste pour un oubli | Un téléphone laissé ouvert ne suffit pas |
| Idées de design | Les sept sont faites. D'abord : message WhatsApp qui se remplit, barre de stock seulement quand il en reste peu, fil orange. Puis, après accord : ciel à l'heure de Dakar, troupe sur la fiche, livraison en mouvement, vibration. Lighthouse mobile à 90 ou plus, « réduire les animations » respecté, rien ne gêne la commande. Une idée lente ou pas belle est montrée à Fallou, pas gardée à tout prix | Demandé par Fallou le 28 décembre 2026 |
| Message en direct | `Lettre.tsx` montre le texte exact de `messageClient`, avec des trous. Sous le bouton sur téléphone, à côté sur ordinateur. Il n'est pas annoncé pendant la frappe | Rien ne bouge sous le doigt, et le clavier ne le cache pas |
| Genre du client | Chaque commande garde le genre choisi (`genre_donne`). La fiche du client ne change pas | Sinon le message d'un numéro connu montrait le genre d'une autre commande |
| Fil orange | Dans la marge de gauche seulement : accueil, formulaire (jusqu'au premier champ qui manque), puis la coche | Jamais sur un texte, contrôlé par les tests à l'écran |
| Vitesse | Fichiers compressés à la construction (`.br`, `.gz`) et poulets demandés d'avance par l'en-tête `Link` | La fiche passe de 90 à 98 sur Lighthouse mobile, sans dépendance |
| Prévenir un client | Toucher « Écrire » ouvre WhatsApp et note le client comme prévenu, avec « Annuler ». Il reste un jour dans la liste, pour rouvrir le message | Personne n'est prévenu deux fois ni oublié. Le site ne peut pas savoir si le message est parti |
| Avis | Deux accords séparés : montrer l'avis, montrer le nom. Éteints à chaque nouvel avis, datés, et la base refuse de publier sans eux. Sans le premier, l'avis est gardé pour Babacar seul. Le site montre les trois derniers publiés | Demandé par Fallou. Le nom ne sort jamais sans accord |
| Zone d'un avis | La ville ou le quartier, écrit par Babacar. Jamais repris du lieu de livraison, qui peut être une adresse exacte | Protéger le client |
| Avis d'un client effacé | Ses mots restent, sans son nom, sauf si Babacar choisit « Supprimer aussi son avis » sur le même écran. Un avis ajouté sans commande n'a pas de numéro : le même nom est seulement signalé | On ne sait pas si c'est la même personne |
| Accord sur les conditions | Rien n'est demandé au client tant que les conditions ne sont pas publiées | Demandé par Fallou |
| « Demande », pas « commande » | Avant l'accord sur le prix, le site public et le message disent « demande ». Le bouton « Commander sur WhatsApp » reste | Demandé par Fallou |
| Après l'envoi | « Dernière étape : envoyez votre message ». La coche est du côté du client, le trait vers Babacar reste en pointillés. Le site ne dit jamais que le message est parti | Il ne peut pas le savoir |
| Votre demande (avant : « Grande quantité ») | Commence à 2 poulets, accepte 1 à 300 et plus, avec 1, 2, 5, 10 et 20 en un appui. L'avance et « plusieurs éleveurs » se montrent seulement à partir de 50. « Quel poulet ? » avec les types existants, « Babacar me conseille » au départ. Ouverte depuis une fiche, elle garde le type de cette fiche. Sans date, le message dit « Date : à voir ensemble » | Demandé par Fallou |
| Rouge | Seulement les actions définitives, sans « Annuler » : effacer un client, supprimer un avis. L'orange reste aux gestes de tous les jours | Babacar ne doit pas appuyer par habitude |
| Fin de ligne | « sont-ils », les numéros, « 8 h » et les signes comme « ? » ne se coupent jamais. `sansCouper` s'applique à tous les textes du site | Demandé par Fallou |
| Occasions | L'accueil propose cinq occasions avec un nombre de départ : famille 2, anniversaire 10, baptême 50, mariage 100, restaurant 50. C'est un exemple, le site ne calcule rien d'après les invités. L'occasion est facultative, s'enlève, et part dans le message et chez Babacar. Elle s'efface avec le client | Demandé par Fallou : parler autant aux familles qu'aux restaurants |
| Jusqu'à 49 poulets | Le bouton mène à la liste avec ce nombre. À partir de 50, ou sans aucun poulet à choisir, il ouvre « Votre demande ». La fiche commence à 1 poulet | Demandé par Fallou |
| Ciel de l'accueil | Il suit le vrai soleil de Dakar, où que soit le client. Le matin est le dessin de la maquette | Demandé par Fallou |
| Fichiers chez Cloudinary | Chaque envoi est d'abord noté dans la table `fichier`. Ce qui est remplacé, retiré ou jamais publié (après 2 heures) est supprimé environ une minute et demie après le dernier changement, et au démarrage. Une suppression ratée est réessayée au passage suivant | « Annuler » marche encore 30 secondes, et rien ne reste oublié |
| Vocal de Babacar | Converti en MP3 par Cloudinary avant d'être gardé, sans nouvelle dépendance. Babacar écoute ce MP3, pas son fichier. Le bouton de publication attend qu'il l'ait lancé. Toujours avec son texte, dans les deux langues | Un vocal WhatsApp (Opus) ne se lit pas sur tous les iPhone, et tout le monde ne peut pas écouter |
| Lieu caché dans un vocal | Le nom et la position écrits par le téléphone sont effacés avant l'envoi (M4A, 3GP, MP3, AAC) | Un iPhone nomme ses enregistrements d'après le lieu : ça pourrait être celui d'un éleveur |
| Cadre des photos de Babacar | Visage 4:5, au travail 3:2, en livraison carré, les mêmes formes dans l'espace et sur le site | L'aperçu montre exactement ce qui sera publié |
| Années d'expérience | Année en cours moins l'année des débuts. Sans année : aucun chiffre (demandé par Fallou le 29 décembre 2026, « 5 ans » n'était pas le vrai) | Le site compte seul |
| Photo de Babacar, sa place | Ordinateur : à droite de sa phrase, il regarde vers elle. Téléphone : après son nom, puis le vocal, puis la phrase. Le fil orange passe alors dans la marge | Choix de Fallou. Le visage n'est ni coupé, ni couvert |
| Code QR | Écrit dans le projet (`site/src/espace/qr.ts`), sans dépendance. 99 textes sur 99 relus par un autre programme (jsQR) | Un petit besoin, pas une bibliothèque de plus |
| Ce que le QR ouvre | Sur l'image d'une offre : WhatsApp. Sur la carte : le site quand il a son adresse, écrite aussi sur la carte ; WhatsApp en attendant, et Réglages dit d'attendre avant d'imprimer beaucoup | Demandé par Fallou. Une carte imprimée ne se corrige pas |
| Adresse du site | Une seule source : `ADRESSE_SITE`, sur le serveur. Vide aujourd'hui. Mal écrite, elle est ignorée | L'adresse d'un essai ne doit jamais finir sur une carte |
| Texte à partager | Il part avec l'image : nombre, type, date, zone, lien WhatsApp, puis lien de l'offre quand le site a son adresse. « Copier le texte » apparaît si le téléphone ne prend que l'image, et aussi après un partage | Demandé par Fallou. Certaines applications jettent le texte sans le dire, et le site ne peut pas le savoir |
| Accords | « 600 poulets de chair », « 200 poulets fermiers » : `partage/accords.ts`. Un type ajouté par Babacar s'accorde s'il commence par un nom de volaille ; sinon il reste comme il l'a écrit, « 20 poulets, Brahma » | Demandé par Fallou, et ne rien inventer |
| À toute heure | La même heure au début et à la fin, ou de minuit à minuit : le site écrit « Babacar répond à toute heure ». L'espace demande avant d'enregistrer | Demandé par Fallou. Un simple oubli promettrait une réponse la nuit |
| « Livré par Babacar. » | Sombre sur le jaune, blanc sur le rouge : la couleur change avec le curseur | En blanc partout, il disparaîtrait sur le jaune (1,6 au lieu de 4,5) |
| Image d'une offre | Faite dans le téléphone de Babacar, rien n'est envoyé ailleurs. Stock, type, date ou « Disponibles maintenant », zone, poids, jour du stock, QR. Ni prix, ni éleveur. Le bouton existe seulement si le site montre l'offre | Règle absolue 1. Le jour est écrit, car un stock change vite |
| Carte à imprimer | 85 × 55 mm, dix par feuille A4, fond blanc | Une imprimante ordinaire suffit |
| Notifications | Une nouvelle demande du site, un nouveau « Prévenez-moi », le rappel du matin. Jamais de nom, de numéro, de prix ni de lieu exact | Un téléphone verrouillé se lit par n'importe qui |
| Envoi des notifications | Écrit dans le projet (`serveur/push.ts`), sans dépendance. L'exemple exact de la norme (RFC 8291) est dans les tests. L'envoi part après la réponse au client | Une notification ratée ne bloque jamais une commande |
| Rappel du matin | 7 h 30 au départ, changeable. Une fois par jour. Rien s'il n'y a rien à vérifier. Si le serveur dormait, il part au réveil, jusqu'à 3 heures après | Un rappel vide ou l'après-midi apprend à les ignorer |
| Version d'essai | `ESSAI=oui` : base vide obligatoire, données inventées, mot de passe avant toute page, rien pour Google, signe rouge. Le vrai site refuse une base d'essai, et l'essai refuse une vraie base | Demandé par Fallou. Une erreur de réglage ne mélange pas les deux |
| « Commander des poulets » | Toujours le même bouton sur l'accueil. Il ouvre la liste s'il y a des poulets ou un arrivage à réserver, « Votre demande » sinon | Demandé par Fallou : un client peut vouloir 2 poulets comme 300 |
| Photo et vocal de Babacar | Livrés avec le site (`site/public/`, `partage/babacar.ts`). Ceux qu'il ajoute dans Réglages passent devant. « Retirer » enlève aussi ceux du site, et ils ne reviennent pas seuls | Demandé par Fallou. Babacar est d'accord pour qu'ils soient publics |
| Nom complet de Babacar | Mentions légales, conditions générales, et depuis le 29 décembre 2026 le texte de son vocal, où il se présente lui-même. Ailleurs : « Babacar » | Demandé par Fallou |
| Vocal sans texte en wolof | Le texte français s'affiche avec « En français », dans les deux langues | On n'invente pas ses mots |
| Ajouter des poulets | « Ces poulets sont : Déjà disponibles / Pas encore prêts ». La date est demandée, et obligatoire, seulement dans le deuxième cas | « Prêts plus tard ? Mettez la date » n'était pas compris |
| Supprimer | Partout le même bouton, une phrase qui dit ce qui va se passer, puis un bouton rouge. Jamais servi : effacé. Déjà dans une commande : la ligne reste (`retire_le`), hors des listes et du site. Une commande promise bloque ; une demande pas encore acceptée perd seulement sa répartition. Avec de l'argent noté, même barré, une commande s'annule mais ne se supprime pas | Demandé par Fallou. Les anciennes commandes et les comptes restent justes |
| Brouillons | Chaque formulaire de l'espace garde dans le téléphone les champs changés. Au retour : « Continuer » ou « Recommencer ». Effacés à l'enregistrement et à la déconnexion. Jamais un mot de passe, ni une photo (on demande de la remettre). Chez le client : la dernière demande commencée, jusqu'à l'envoi | Demandé par Fallou |
| Mes poulets | Dans Réglages : nom français obligatoire, nom wolof, description (200 lettres), photo et « Rare » facultatifs. Sans wolof, le site montre le français. Masquer un poulet cache aussi ses lots du site | Demandé par Fallou : le client ne lit jamais « autre type » |
| Photo d'un poulet | Elle sert aux lots sans photo, toujours avec « Photo d'illustration » : ce ne sont pas ces poulets-là. Sans photo, un dessin différent des quatre types de départ | Aucune fausse promesse |
| Page du client qui se met à jour | Toutes les 25 secondes, si la page est visible, le site demande un numéro de version gardé en mémoire. Il relit les stocks seulement si ce numéro a changé | La base gratuite peut dormir |
| Modifier un avis | Un nouveau texte demande « Le client est d'accord avec ce texte ? ». Oui : nouvelle date d'accord. Pas encore : l'avis quitte le site. Les tout premiers mots restent, visibles par Babacar seul | Corriger une faute, pas changer ce que le client a dit |
| Pour tout le monde | « Pour la maison » remplace « Particulier », en premier. L'avance et « plusieurs éleveurs » se lisent seulement à partir de 50 poulets, et dans les conditions générales | Demandé par Fallou |
| Bénéfices et « Aujourd'hui » | D'après `docs/maquette/tableau-de-bord-et-benefices.html`. Les calculs sont dans `partage/metier.ts` : un seul endroit pour les totaux, donc la même somme par jour, poulet, éleveur, client et commande. Graphique écrit dans le projet, sans dépendance | Demandé par Fallou |
| Comparer deux périodes | Sur les mêmes jours si la période n'est pas finie. Rien si la période d'avant n'a rien rapporté. En cas de perte, ou au-delà de 999 %, le montant d'avant remplace le pourcentage | « −235 % » ne se comprend pas |
| « Argent reçu » | Les sommes notées pendant la période, avances comprises, sans les sommes barrées. Ce n'est donc pas toujours le total des ventes livrées | C'est l'argent qui est vraiment entré ces jours-là |
| « Déjà réservés » | Les poulets sortis du stock pour une commande confirmée, pas encore livrée. Ceux d'un arrivage se lisent dans « Prochains arrivages » | Ne pas les compter deux fois |
| « Pertes » dans Bénéfices | Pas encore affiché : le projet ne note pas les poulets morts ou malades. Ce bloc viendra avec « commande livrée avec un problème » | Écrire « Aucun poulet perdu » sans le savoir serait faux |
| Fêtes | Babacar active et arrête lui-même, une seule à la fois. Le site ne choisit jamais. Aucune active : la partie n'apparaît pas. Avec une date, elle s'arrête seule le lendemain, à l'heure de Dakar. Sans date, on la demande d'abord, sauf pour l'anniversaire et « Autre fête ». Une date passée bloque toujours | Demandé par Fallou |
| Rappel d'une fête | Dans « Aujourd'hui » seulement, 30 jours avant (à changer dans Réglages). « Plus tard » attend trois jours. Après une fête, on demande la prochaine date sans la proposer | Rien ne change sur le site sans son accord |
| Dates des fêtes musulmanes | « vers le …, selon la lune » tant que Babacar n'a pas touché « Date confirmée ». Dates de 2027 données par Fallou | La date dépend de la lune |
| Ambiances | Six, d'après `docs/maquette/fete-avis-et-pied-de-page.html`. « Autre fête » prend celle de l'anniversaire. Magal et Gamou : ni fanions, ni défilé rapide. Le mouton de la Tabaski est un décor | Demandé par Fallou |
| Avis sur l'accueil | Trois au plus, un à la fois, avec pause, flèches et glissement du doigt. Un seul avis : rien ne défile. Aucun : pas de partie | Demandé par Fallou |
| Pied de page | D'après la même maquette. Il attend sous la page s'il tient dans l'écran, sinon il suit la page. L'heure de Dakar et « Babacar répond » viennent des Réglages. Les poulets dorment de 20 h à 6 h | Demandé par Fallou |
| Réduire les animations | Fête, avis et pied de page : tout est visible en même temps, et rien ne bouge. Hors de l'écran, les mouvements s'arrêtent | Confort et batterie |
| Arrivages d'une fête | Seulement ceux qui sont prêts avant le jour de la fête | Des poulets prêts après ne servent à rien pour elle |
| Transport à la livraison | « C'est livré » demande combien il a coûté s'il est encore à 0. Zéro reste possible, mais Babacar le dit lui-même. « Annuler » remet l'ancien montant | Sans lui, le bénéfice est faux |
| Premier jour | Sans vrai éleveur, « Ajouter des poulets » le crée d'abord, puis continue. Sans stock ni arrivage, « Aujourd'hui » montre les trois pas | Demandé par Fallou |
| Écran d'ouverture | Le dernier écran dans la même journée, « Aujourd'hui » chaque nouveau jour (heure de Dakar). Une notification garde son chemin. Un panneau ouvert n'est jamais fermé | Demandé par Fallou |
| Perte | « Vous avez perdu 197 600 F », en rouge et sans signe. À côté, un gain se dit : « 146 700 F gagnés » | « Perdu −197 600 F » dit la même chose deux fois |
| Poids d'un lot | Écrit « 1,5 à 1,8 kg » par `partage/poids.ts`, à partir de deux nombres. Les anciens poids écrits à la main restent lisibles et ne changent que si Babacar les corrige | Aucune donnée perdue |
| Plusieurs lots | Un éleveur choisi une fois, 1 à 30 lots, un résumé, puis tout part ensemble ou rien. « Annuler » retire tout l'ajout | Demandé par Fallou |
| Âge d'un lot | Babacar donne des semaines, on garde le jour de naissance : l'âge avance tout seul. Pour un arrivage, c'est l'âge le jour de l'arrivée | Un âge fixe serait vite faux |
| Note d'un lot | Pour Babacar seul. Elle n'est pas dans la vue `offre_publique`, et le test de fuite la cherche | Règle absolue n° 1 |
| Poids demandé | Copié dans la commande et dans le message WhatsApp. « Répartir pour moi » prend le même type, puis le même poids, puis le moins cher. Un autre poids : Babacar est prévenu et décide | Demandé par Fallou |

## Pas dans la V1
Compte client, paiement en ligne, compte éleveur, suivi par lien, quantité conseillée, commande régulière, autres volailles.
