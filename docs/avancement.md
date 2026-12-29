# Avancement

- [x] 0. Socle vérifié sur le PC : serveur, base et site se parlent
- [x] 1. Connexion de Babacar
- [x] 2. Éleveurs, stocks et photos (**envoi réel vers Cloudinary PAS ENCORE TESTÉ**)
- [x] 3. Commandes, prix, avance et bénéfices
- [x] 4. Site public et commande WhatsApp
- [x] 5. Animations et finitions
- [ ] 6. Notifications, rappel, partage, avis et fêtes
- [ ] 7. Vérification finale et mise en ligne

## Journal
<!-- Date, étape, ce qui marche, ce qui reste, preuve (commande et résultat). -->

### 27 décembre 2026, étape 0 : socle vérifié sur le PC
- **Marche :** Node 26.13.0, Git 2.55.0. Le serveur, la base Neon `dev` et le site se parlent.
- **Changé :** serveur sur le port 8081 au lieu de 8080, déjà pris par un service Apache (voir `decisions.md`).
- **Preuves :**
  - `npm ci` : 121 paquets, 0 faille.
  - `npm run verifier` : types sans erreur, 14 tests réussis sur 14, site construit.
  - `npm run test:base` : 7 tests réussis sur 7.
  - `npm run dev` : « Base mise à jour : 001_schema.sql », puis « Serveur prêt sur http://localhost:8081 ».
  - http://localhost:5173 : « Serveur et base connectés, 0 offre(s) ».
- **Reste :** rien pour cette étape. À suivre : étape 1, connexion de Babacar.

### 27 décembre 2026, étape 1 : connexion de Babacar
- **Marche :** compte créé au premier démarrage, connexion, session de 30 jours, déconnexion, blocage de l'adresse internet après 5 erreurs, contrôle de l'origine, `npm run mot-de-passe`. Côté site : `/espace` chargé à part, écran de connexion, cadre vide. Une session terminée ramène à la connexion sans perdre ce qui était écrit.
- **Corrigé :** le contrôle « fermé par défaut » se contournait avec `/%61pi/…`. Il suit maintenant la route reconnue par Fastify.
- **Preuves :**
  - `npm run verifier` : types sans erreur, 21 tests réussis sur 21, site construit.
  - `npm run test:base` : 22 tests réussis sur 22.
  - `npm run dev` : « Compte de Babacar créé », puis « Serveur prêt sur http://localhost:8081 ».
  - Navigateur, sur la base `test` : connexion, erreur, session terminée, déconnexion. Captures en 390 px et 1280 px dans `captures/etape-1` (hors de Git).
- **Reste :**
  - Étape 2 : la migration s'appellera `003_...sql`. La recherche du haut de l'espace viendra avec sa route.
  - Étape 5 : le rideau à l'entrée de l'espace.
  - Étape 7 : mesurer `PROXYS` sur Render. **Fait le 29 décembre 2026 : 3.**
  - Plus tard : changer le mot de passe depuis Réglages.

### 27 décembre 2026, étape 2 : éleveurs, stocks et photos
- **⚠️ Pas encore testé : l'envoi réel d'une photo vers Cloudinary.** `CLOUDINARY_URL` est vide. Le code est écrit, mais il n'a parlé qu'à un faux Cloudinary sur le PC. Quand l'adresse sera remplie : ajouter une offre avec une photo prise au téléphone, vérifier qu'elle s'affiche, qu'elle est dans le dossier `volaille-link` et qu'elle n'a plus de position GPS.
- **Marche :** éleveurs (liste, ajout, modification), types, offres et arrivages, stock et prix changés dans la liste, appuis rapides sur + et − envoyés en une fois, « Toujours bon », « Ils sont arrivés », « Annuler » côté serveur pendant 30 secondes. Sans Cloudinary, une offre s'ajoute sans photo et montre le poulet dessiné.
- **Une session terminée ne perd rien :** le changement en cours repart après la reconnexion, une seule fois.
- **Dépendance ajoutée :** `sharp`, pour contrôler, réduire et nettoyer les photos.
- **Tests de base :** chaque fichier a sa partie de la base `test`, ils tournent en même temps. La protection de `dev` n'a pas changé.
- **Preuves :**
  - `npm run verifier` : types sans erreur, 28 tests réussis sur 28, site construit.
  - `npm run test:base` : 38 tests réussis sur 38.
  - `npm run dev` : « Base mise à jour : 003_stocks.sql », « Photos : pas encore disponibles, CLOUDINARY_URL est vide », « Serveur prêt sur http://localhost:8081 ».
  - Navigateur, sur la base `test` : 31 contrôles réussis en 390 px et 1280 px. Captures à côté de la maquette dans `captures/etape-2` (hors de Git).
- **Reste :**
  - Étape 3 : écran « Aujourd'hui » et recherche. Une répartition ne doit jamais prendre dans une offre qui a encore une date (`disponible_le`). Le stock change par `varier` de `serveur/stock.ts`.
  - Étape 4 : le total de l'accueil compte seulement les offres sans date.
  - Étape 6 : « Partager » et « Prévenir ».

### 27 décembre 2026, étape 3 : commandes, prix, avance et bénéfices
- **Marche :** écrans Aujourd'hui, Commandes, Bénéfices, Clients, recherche (Ctrl + K). Détail d'une commande : parts par éleveur, « Répartir pour moi », prix et bénéfice en direct, message WhatsApp prêt, avance, livraison, reste, annulation. Commande ajoutée par Babacar. Dernier écran retrouvé.
- **Règles ajoutées par Fallou :** avance à rendre, bénéfice au mois de la livraison, client reconnu par son numéro (fixes et étrangers compris), commande « Nouvelle » modifiable et réouverture sans somme reçue, somme barrée avec sa raison, livraison hors de Dakar avec un montant ou « Offerte ». Toutes sont dans `decisions.md`.
- **Exemples :** `npm run demo` les ajoute, `npm run demo:enlever` les retire. Essayés sur la base `test`, pas sur `dev`.
- **Corrigé :** après VL-9999, la référence aurait été coupée à quatre chiffres. Elle continue à VL-10000.
- **Preuves :**
  - `npm run verifier` : types sans erreur, 34 tests réussis sur 34, site construit.
  - `npm run test:base` : 66 tests réussis sur 66.
  - `npm run dev` : « Base mise à jour : 004_commandes.sql », « Serveur prêt sur http://localhost:8081 ».
  - Navigateur, sur la base `test` : 57 contrôles réussis, aucune erreur JavaScript. Captures en 390 px et 1280 px, à côté de la maquette, dans `captures/etape-3` (hors de Git).
- **Pas testé :** l'ouverture de WhatsApp sur un vrai téléphone. Seul le lien est contrôlé : bon numéro, bon message.
- **Reste :**
  - Étape 4 : la commande du site passe par `creerCommande` de `serveur/commandes.ts`, avec l'origine `SITE`. Le formulaire utilise `normaliserNumeroClient`.
  - Étape 6 : seuil d'avance et moyens de paiement modifiables dans Réglages. L'écran des sommes propose pour l'instant les six moyens.
  - Toujours à tester : l'envoi réel vers Cloudinary (voir étape 2).

### 27 décembre 2026, étape 4 : site public et commande WhatsApp
- **Marche :** accueil, poulets avec filtres, fiche, expert, page « Votre nom et votre numéro ». Commande, réservation d'un arrivage, « Grande quantité », « Prévenez-moi », « Commander à nouveau » et « Effacer ». Tout en français et en wolof, avec les vraies données du serveur. La commande est enregistrée avant l'ouverture de WhatsApp, et le bouton « Ouvrir WhatsApp » reste affiché.
- **Dans l'espace :** « 120 demandés sur 400 » sur un arrivage. `npm run effacer-client`.
- **Corrigé :** avec le site construit, l'adresse `/` répondait « interdit » (403). Un test ouvre maintenant chaque page.
- **Preuves :**
  - `npm run verifier` : types sans erreur, 40 tests réussis sur 40, site construit.
  - Tests avec la base `test`, lancés en deux parties : 25 sur 25 et 59 sur 59, donc 84 sur 84. Le test de fuite en fait partie.
  - Test du wolof : 23 écrans dessinés en wolof, aucun texte français.
  - Serveur sur `dev` : « Base mise à jour : 005_site.sql », « Serveur prêt sur http://localhost:8081 ».
  - Navigateur, sur la base `test` : 17 contrôles réussis, dont la commande passée sur le site et retrouvée dans l'espace. Rien ne déborde à 320, 390 et 1280 px. Captures à côté de la maquette dans `captures/etape-4` (hors de Git).
- **Pas testé :**
  - L'ouverture de WhatsApp sur un vrai iPhone et un vrai Android. Seuls le lien et le message sont contrôlés.
  - L'aperçu du lien partagé dans WhatsApp : possible seulement quand le site sera en ligne.
  - Une offre avec une vraie photo : Cloudinary n'est toujours pas réglé (voir étape 2).
- **Reste :**
  - Relire le wolof avec Babacar, surtout les textes ajoutés à cette étape.
  - Étape 5 : scène animée, trait qui se dessine, curseur « vivant ou prêt à cuire », transitions.
  - Étape 6 : « Prévenir », avis, fête, vocal, photo et réglages depuis l'espace.
  - ~~Accepter une réservation de 50 poulets ou plus, et noter son avance, avant l'arrivée des poulets.~~ Fait, voir plus bas.

### 27 décembre 2026, réservations sur les arrivages
Travail fait dans `C:\volaille-link-temp`, branche `etape-4-en-cours`, parce que le disque D: s'était coupé pendant les tests. **Le dossier de D: n'a pas ces changements** : y récupérer la branche avant d'y retravailler.

- **Marche :** accepter une réservation et noter son avance avant l'arrivée, avec la date. « Réservée » partout. Compter les poulets, 0 compris. Pour chaque client : donner, réduire, compléter chez un autre éleveur, attendre ou annuler, puis s'arrêter et reprendre. Nouvelle date avec les clients à prévenir. « À régler avec le client » avec une note. Les règles sont dans `decisions.md`.
- **Arrivés en avance :** avant la date prévue, un bouton discret « Déjà arrivés ? » ouvre le même écran pour compter et rappelle la date. « Annuler » remet la date, le nombre annoncé et les réservations.
- **Sur le site :** le nombre qu'il reste à réserver, puis « Complet », en français et en wolof. Si le client demande trop, il voit le nombre restant et peut le changer.
- **Corrigé :**
  - Noter une avance ou annuler donnait une erreur 500 : PostgreSQL refusait la requête de `passer`. C'était la cause des 2 tests qui échouaient.
  - Un formulaire rouvert après un rechargement proposait encore de réserver un arrivage complet.
- **Preuves :**
  - `npm run verifier` : types sans erreur, 43 tests réussis sur 43, site construit.
  - Tests avec la base `test`, en trois parties : 30 sur 30, 26 sur 26 et 58 sur 58, donc 114 sur 114.
  - Serveur sur `dev` : « Base mise à jour : 006_reservations.sql », « Serveur prêt sur http://localhost:8081 ».
  - Navigateur, sur la base `test` : 19 contrôles réussis, puis 6 pour « Déjà arrivés ? », aucune erreur JavaScript, rien ne déborde à 320, 390 et 1280 px. Captures dans `C:\volaille-link-temp\captures\reservations` (hors de Git).
- **Bouton « Admin » :** depuis le site public vers `/espace`, et « Voir le site » dans l'espace pour revenir. La connexion n'a pas changé.
  - `npm run verifier` : 44 tests réussis sur 44. Tests avec la base refaits pour la connexion, le socle et le site public : 31 sur 31.
  - Navigateur : 8 contrôles réussis, de 320 à 1280 px, en français et en wolof. Captures dans `C:\volaille-link-temp\captures\admin` (hors de Git).
- **Pas testé :** l'ouverture de WhatsApp sur un vrai téléphone, pour le message « nouvelle date ». Seul le lien est contrôlé.
- **Reste :**
  - Relire avec Babacar les nouveaux textes en wolof : « Fees na », « Ginaar yiy ñëw yépp am nañu boroom », et les deux messages quand il ne reste pas assez de poulets.

## Étape 5 : design et animations
Branche `etape-5-design`, dans `C:\volaille-link-temp`. **Toutes les pages sont faites.** L'accueil, « Les poulets » et la fiche sont validés par Fallou, avec des corrections faites. Les autres écrans attendent son avis.

- **Marche :** nouveau titre. Scène vivante, en pause hors de l'écran. Section de Babacar avec le trait qui se dessine, sa licence et ses 5 ans d'expérience (les deux repères sont aussi sur la page de l'expert). Offres en étal. Poignée « vivant ou prêt à cuire ». Vraie carte de la livraison, avec « Dakar » et « Tout le Sénégal », et la carte dessinée en secours. Troupe qui grandit avec le nombre demandé.
- **Transitions :** rideau, tracé vert, dépliage, zoom de la photo, pile de couleurs. Un appui pendant une transition la remplace.
- **Base :** `007_photos_babacar.sql` ajoute deux photos aux réglages. Elle passera sur `dev` au prochain `npm run dev`.
- **Preuves :**
  - `npm run verifier` : 49 tests réussis sur 49, site construit.
  - Tests avec la base `test`, en cinq groupes : 14, 24, 16, 27 et 33, donc 114 sur 114.
  - Navigateur : 13 contrôles réussis, de 320 à 1280 px, en français et en wolof. Transitions entre 570 et 800 ms, retour en 300 ms environ. 60 images par seconde avec un processeur ralenti quatre fois.
  - Captures dans `C:\volaille-link-temp\captures\etape5` (hors de Git).
- **Carte de livraison :**
  - `npm run verifier` : 53 tests réussis sur 53, site construit. Tests avec la base `test` refaits : 16, 54 et 44, donc 114 sur 114.
  - Navigateur : 12 contrôles réussis (un doigt et la molette font défiler la page, deux doigts et Ctrl + molette bougent la carte, clavier, wolof, 320 px, rien de chargé à l'ouverture), puis 3 pannes du service simulées : le dessin reste, sans message.
  - Captures dans `C:\volaille-link-temp\captures\etape5\carte` (hors de Git).
- **Lighthouse mobile, accueil construit, 28 décembre 2026 :** trois mesures avant, trois après.
  - Performance : 76, 77 et 59 avant ; **92, 99 et 99** après. Le 59 vient d'un ralentissement du PC. Accessibilité 97, bonnes pratiques 100, référencement 100.
  - Blocage : 780 à 5 010 ms avant, 70 à 130 ms après. Décalage : 0,089 à 0,11 avant, 0,004 après.
  - **Ce qui prenait 2 secondes :** l'ouverture d'Arial avant nos polices, pas la scène. Voir « Polices » dans `decisions.md`. La scène comptait pour environ 1,2 seconde d'activité étalée sur 5 secondes.
  - Au départ de la scène : 0,0 px d'écart entre l'image fixe et le premier mouvement.
  - Mesuré avec un relais qui retire l'en-tête `Cross-Origin-Opener-Policy`, sinon Lighthouse échoue. Le site, lui, garde cet en-tête.
- **« Les poulets » et la fiche, 28 décembre 2026 :**
  - Liste compacte : 4 offres visibles sans défiler sur un téléphone de 390 × 844. Trois parties bien séparées : disponibles, arrivages (bande jaune, date), épuisés (petits et gris). « Prix sur WhatsApp » une seule fois.
  - Fiche : l'image prend 32 % de l'écran du téléphone. Nombre, date de mise à jour, poids, zone et livraison visibles tout de suite.
  - Une silhouette par type, aussi à l'accueil et dans les vignettes de l'espace. La vraie photo passe avant.
  - `npm run verifier` : 57 tests réussis sur 57, site construit. Le serveur et la base n'ont pas changé.
  - Navigateur : rien ne déborde ni n'est caché à 390, 1280 et 320 px (en wolof). Les 13 contrôles de l'accueil et des transitions refaits, tous réussis.
  - Captures dans `C:\volaille-link-temp\captures\etape5\pages` (hors de Git).
- **Fin de l'étape, 28 décembre 2026 :**
  - Accueil : plus rien ne se superpose, le prix est dit une seule fois, les deux repères sont seulement sur la page de l'expert, la troupe garde ses pattes.
  - Liste : toute la ligne s'ouvre, bouton « Commander » ou « Réserver » sur ordinateur, flèche sur téléphone. Fiche : barre « Commander 10 poulets » sur téléphone après un choix.
  - Même style pour l'expert, le formulaire, la confirmation, « Prévenez-moi » et « Votre nom et votre numéro ». Rideau à l'entrée de l'espace.
  - **Contrôle automatique :** `npm run test:ecran`, compris dans `npm run verifier`. Il ouvre le site construit dans le Chrome du PC, sans base ni internet : superpositions en français et en wolof à 320, 390 et 1280 px, lignes, barre, cinq transitions et retour. Il a trouvé deux défauts de plus, corrigés : le titre wolof sur le soleil à 1280 px, et le dernier lien du pied de page caché par le menu du téléphone.
  - `npm run verifier` : 59 tests rapides sur 59, site construit, 9 contrôles à l'écran sur 9. `npm run test:base` : 114 sur 114.
  - Lighthouse mobile, trois mesures : accueil 91, 99, 99 ; liste 99, 99, 99 ; fiche 91, 90, 90. Avant de réserver la place des offres pendant le chargement : liste 97, fiche 84.
  - Captures dans `C:\volaille-link-temp\captures\etape5\final` (hors de Git).
- **Pas testé :** une vraie photo envoyée par Cloudinary (essayé avec une image d'essai).
- **Pas mesuré :** un vrai téléphone Android ou iPhone, et la carte sur un vrai réseau lent.
- **Reste :**
  - Avis de Fallou sur les derniers écrans.
  - Recevoir de Babacar : 3 photos, un vocal, et de vraies photos des poulets.
  - Relire en wolof avec Babacar : `une_h` (le titre), `bab_p` et `bab_r` (sa licence et ses 5 ans d'expérience), `gros_h`, `gros_n`, `gros_p`, `a_travail`, `a_livraison`, `a_duo`, tous les textes `carte_…` et « Kàrtu yóbbu bi » (dernière partie de `vp`), `epuises_h` (« Yi jeex léegi »), `prix` (« Babacar dina la wax njëg li ci WhatsApp. »), `illu` (« Nataal bu ñu defar »), et la barre « Komaande 10 ginaar » / « Reserwe 10 ginaar » dans `partage/textes.ts`.

## Avant l'étape 6 : bug, horaires, pied de page, pages légales
Branche `etape-6-babacar`, dans `C:\volaille-link-temp`. L'étape 5 est validée par Fallou et `main` est à jour avec elle (`a463c3b`).

- **Bug des transitions, corrigé :** la première moitié du tracé vert restait gardée par le navigateur et revenait couvrir l'écran quand la deuxième finissait. 24 passages sur 34 bloqués avant, 0 après. L'ancien test ne regardait pas si l'écran restait couvert. `main` est à jour avec cette correction.
- **Sécurité :** transition coupée après 1,2 seconde. Une page en panne ne vide plus l'écran.
- **Test ajouté :** `tests/ecran/blocages.test.ts`, 146 passages (73 à 390 px, 73 à 1280 px) avec réseau lent et carte en attente. Il échoue bien avec l'ancien code.
- **Horaires :** 8 h à minuit, `008_heures.sql` passée sur `dev`. Testé à 7 h 59, 8 h, 23 h 59 et minuit.
- **Pied de page et pages légales :** faits. Conditions générales et mentions légales pas publiées : la liste des manques est dans `docs/pages-legales.md`.
- **Preuves :**
  - `npm run verifier` : 62 tests rapides sur 62, site construit, 14 contrôles à l'écran sur 14.
  - `npm run test:base` : 114 sur 114.
  - Serveur sur `dev` : « Base mise à jour : 008_heures.sql », « Serveur prêt ».
  - Captures dans `C:\volaille-link-temp\captures\etape6` (hors de Git).
- **Pas testé :** un vrai téléphone.
- **Reste :**
  - Relire en wolof avec Babacar : `h_la`, `h_non`, `minuit` (« xaaju guddi »), `pied_p`, `p_conditions` (« Sàrti jaay gi »), `p_confidentialite` (« Sutura »), `p_mentions` (« Ñi yor sit bi »), `realise`, `version`, `en_francais`.

## Étape 6, parties 1 à 4 et trois idées de design
Branche `etape-6-babacar`, dans `C:\volaille-link-temp`. Validé par Fallou. Ses corrections sont dans la partie suivante.

- **Réglages :** heures, seuil de l'avance, moyens de paiement, numéro WhatsApp, mot de passe.
- **Design :** le message WhatsApp se remplit à chaque choix, la barre de stock seulement sous 30 %, le fil orange de l'accueil à la coche.
- **Prévenir :** la liste des clients qui attendent, un message prêt pour chacun. C'est Babacar qui envoie.
- **Avis :** bouton « Demander un avis » après une livraison, avis d'un ancien client, deux accords séparés, retrait à tout moment. Sans avis publié, rien sur l'accueil. La page « Confidentialité » en parle, dans les deux langues.
- **Effacer un client :** bouton dans sa fiche, mêmes règles que `npm run effacer-client`, son nom quitte aussi ses avis.
- **Preuves :**
  - `npm run verifier` : 63 tests rapides sur 63, site construit, 15 contrôles à l'écran sur 15, dont 146 passages entre les pages.
  - `npm run test:base` : 127 sur 127.
  - Serveur sur `dev` : « Base mise à jour : 010_genre_donne.sql, 011_prevenir.sql, 012_avis.sql », « Serveur prêt ».
  - Lighthouse mobile, trois mesures par page : accueil, liste et fiche à 99 à chaque fois.
  - Captures dans `C:\volaille-link-temp\captures\etape6` (hors de Git). Les clients et les avis y sont inventés, dans la base de test seulement.
- **Pas testé :** un vrai téléphone, et l'envoi réel d'un message WhatsApp.
- **À savoir :** un avis ajouté sans commande n'a pas de numéro. Effacer un client ne l'efface pas : l'écran le signale si le nom est le même, et Babacar le supprime dans « Avis ».
- **Reste :**
  - Accord de Fallou, puis idées 3, 4, 5 et 7, puis parties 5 à 7 (photos et vocal, partage et fêtes, notifications).
  - Relire en wolof avec Babacar : `lettre_h`, `lettre_n`, `lettre_v` et la page « Sutura » dans `partage/textes.ts`, `messageRetour` et `messageAvis` dans `partage/metier.ts`.

## Étape 6, corrections demandées par Fallou
- **Espace :** nom et numéro en grand dans « Clients à prévenir », « Aujourd'hui » avec une ligne par partie vide et ce qui presse en haut, « Annuler » dans le panneau ouvert, rouge pour les actions définitives.
- **Site :** « Quel poulet ? » pour une grande quantité, « Date : à voir ensemble », « Dernière étape : envoyez votre message », « demande » avant le prix, « vivant » ou « vivants », fenêtre à la hauteur de son contenu, plus de contour orange autour.
- **Avis :** accords éteints au départ et datés, « Garder sans publier », genre pas répété.
- **Effacer un client :** son avis au même endroit, clients effacés comptés en bas de la liste, rappel pour WhatsApp.
- **Aussi corrigé :** trois calculs utilisaient une écriture que les iPhone d'avant iOS 16.4 ne lisent pas. Tout le site serait resté blanc.
- **Preuves :** `npm run verifier` : 67 tests rapides sur 67, site construit, 17 contrôles à l'écran sur 17. Tests avec la base touchés par ces changements : 58 sur 58. Les tests complets avec la base sont refaits à la fin.
- **À relire en wolof avec Babacar :** `encore_t`, `av_p`, `gros_p`, `quel`, `conseil`, `f_cmd`, `f_ok`, `f_note`, `ok_p`, `ok_ref`, `ok_prev`, `dispo_un` dans `partage/textes.ts`, et dans le message (`partage/metier.ts`) : « Laaj », « Xeetu ginaar : digal ma », « Kañ : dinanu ko waxtaan ».

## Étape 6, familles et occasions
- **Accueil :** une phrase sous le titre, « C'est pour quelle occasion ? » avec un nombre de départ, la troupe qui suit ce nombre. Jusqu'à 49, la liste s'ouvre avec ce nombre ; à partir de 50, « Grande quantité ».
- **Fiche :** commence à 1 poulet, raccourcis 2, 5, 10, 25 et 50.
- **Occasion :** facultative, elle s'enlève dans le formulaire, part dans le message, et Babacar la voit dans « Aujourd'hui » et dans la commande. Elle s'efface avec le client. Migration `014_occasion.sql`.
- **Questions :** « Quel poulet choisir pour la famille ? » sur l'accueil, celle du restaurant sur la page de l'expert.
- **Preuves :** 68 tests rapides sur 68, site construit, 19 contrôles à l'écran sur 19, 42 tests avec la base sur 42 (ceux touchés). Serveur sur `dev` : « Base mise à jour : 014_occasion.sql », « Serveur prêt ». Commandes de 1 et de 5 poulets essayées jusqu'au message, à 390 et 1280 px. Lighthouse mobile : 98, 98 et 99.
- **À relire en wolof avec Babacar :** `une_p`, `occ_h`, `occ`, `occ_mot`, `occ_p`, `occ_n`, `occ_f`, `a_occ`, première question d'`ex_qs`, première phrase de `vp` dans `partage/textes.ts`, et « Ngir » dans le message.

## Étape 6, idées 7, 4, 5 et 3
- **Idée 7, la vibration :** une petite secousse (40 ms) dans l'espace quand une commande est confirmée ou une somme notée. Android seulement ; ailleurs, et avec « réduire les animations », rien. Testé avec un faux vibreur dans un vrai navigateur, pas sur un vrai téléphone.
- **Idée 4, la troupe sur la fiche :** le nombre en grand dans la couleur du poulet, un poulet de plus à chaque appui jusqu'à cinq, puis de loin en loin. Jamais plus de douze dessinés.
- **Idée 5, la livraison en mouvement :** « Où êtes-vous ? » au-dessus de la carte. Un trait part de Dakar et « Gratuite » ou « Payante » s'ouvre à l'arrivée, sur la vraie carte comme sur le dessin. Ni prix, ni délai. À relire en wolof : `ou_livrer`, `ta_region`.
- **Idée 3, le ciel de Dakar :** matin, plein jour, coucher de soleil, nuit avec la lune et les poulets qui dorment. L'heure du lever et du coucher est calculée pour Dakar, selon la saison. Pour voir un moment pendant le développement : `npm run site`, puis `http://localhost:5173/?ciel=nuit` (ou `matin`, `jour`, `soir`). Le site en ligne ignore cette adresse. Un test vérifie que le titre et le bouton se lisent sur chaque couleur du ciel.
- **Preuves (28 décembre 2026) :** `npm run verifier`, code 0 : 71 tests rapides sur 71, site construit, 24 contrôles à l'écran sur 24. `npm run test:base`, code 0 : 131 tests sur 131.
- **Lighthouse mobile, trois mesures par page :** accueil 98, 98, 95 ; liste 97, 99, 99 ; fiche 71, 99, 99. La mesure à 71 n'est pas revenue dans les six suivantes (99, 98, 99, 99, 99, 99). Le PC semblait plus lent à ce moment-là, cause exacte non établie. Les quatre moments du ciel : 98 chacun.
- **Test réparé :** « l'accueil suit les réglages » écrivait un avis sans date d'accord, refusé par la base depuis `e98f56f`. Seule la donnée d'essai a changé. `main` contient encore l'ancien test.
- **Pas vérifié :** aucun essai sur un vrai téléphone, aucun message WhatsApp réellement envoyé.
- **Reste à faire, après l'accord de Fallou :** parties 5 à 7 (photos et vocal de Babacar, partage et fêtes, notifications).

## Étape 6, partie 5 : photos et vocal de Babacar
- **⚠️ Pas encore testé avec le vrai Cloudinary :** `CLOUDINARY_URL` est vide. L'envoi, la suppression et surtout **la conversion du son en MP3** n'ont parlé qu'à un faux service sur le PC, qui ne convertit rien.
- **Photos :** visage, au travail, en livraison, depuis Réglages. Aperçu, cadre à glisser, agrandir, changer, retirer, « Annuler ». La même porte sert aux photos des poulets : chaque photo est réécrite sans position GPS ni donnée cachée.
- **Vocal :** WhatsApp, iPhone, Android, une minute au maximum. Babacar écoute la version convertie avant de publier, et écrit les mêmes mots en français et en wolof. Il ne démarre jamais tout seul.
- **Rappel** avant de publier : « Aucun éleveur ne doit être reconnaissable. »
- **Année des débuts :** le site compte seul les années. Sans elle, il n'annonce aucun chiffre (depuis le 29 décembre 2026).
- **Fichiers remplacés, retirés ou jamais publiés :** supprimés de Cloudinary un peu après, une fois « Annuler » passé.
- **Page Confidentialité :** une partie de plus, sur Cloudinary.
- **Défaut trouvé dans un vrai navigateur et corrigé :** les règles de sécurité du site empêchaient de lire la durée du vocal avant l'envoi.
- **Quand `CLOUDINARY_URL` sera là, à vérifier :** une photo prise au téléphone ; un vocal WhatsApp, un iPhone et un Android, écoutés aussi sur un iPhone ; aucun titre ni lieu dans le MP3 ; l'ancien fichier parti après un remplacement.
- **À relire en wolof avec Babacar :** `un_an`, `des_ans`, `voix_dit`, et la partie « Nataal yi ak kàddug Babacar » de `vp`, dans `partage/textes.ts`.
- **Preuves :** types corrects, 76 tests rapides sur 76, site construit, 27 contrôles à l'écran sur 27, 41 tests avec la base sur 41 (ceux touchés). Serveur sur `dev` : « Base mise à jour : 015_babacar.sql », « Serveur prêt ».
- **Contrôles sensibles à la vitesse du PC :** quand il ralentit, un des tests de passages entre les pages peut échouer (limite de 1,2 seconde). Comparé en alternance : l'ancienne version a échoué 2 fois sur 4, la nouvelle 0 fois sur 4. Les tests n'ont pas été changés.

### La photo de Babacar, mise en page
- **Sur ordinateur :** à droite de sa phrase, il regarde vers le texte. **Sur téléphone :** juste après son nom, puis son vocal, puis sa phrase. Même ordre sur la page de l'expert.
- **La photo reste entière**, au format 4:5, sans filtre ni retouche. Elle tient toujours entre le menu du haut et celui du bas. Le fil orange descend dans la marge, jamais sur elle.
- **Une seule photo suffit :** aucun cadre vide pour les deux autres.
- **Dans Réglages :** pour le visage, le cadre part du haut de la photo. Une photo 4:5 est donc gardée en entier.
- **Essayé sur le PC avec les vrais fichiers de Fallou** (portrait 1240 × 1550, vocal MP3 de 29,7 secondes), sans rien publier et sans les mettre dans Git. Fallou les ajoute lui-même dans Réglages, quand Cloudinary sera branché.
- **Preuves :** un nouveau contrôle à l'écran, de 320 à 1366 px, avec et sans vocal.

## Étape 6, partie 6 : partage et fêtes
- **Partager une offre** (Stocks, bouton « Partager ») : une image 1080 × 1350 pour le statut WhatsApp, avec le stock, le type, la date, la zone, le jour du stock et le code QR. Ni prix, ni éleveur. Le bouton n'existe que pour les offres visibles sur le site.
- **Carte de Babacar** (Réglages, « Votre carte ») : 85 × 55 mm, à partager, à enregistrer, ou à imprimer par dix sur une feuille A4.
- **Le code QR ouvre WhatsApp**, pas le site : son adresse n'existe pas encore. Si le numéro WhatsApp change, il faut refaire les cartes.
- **Fêtes** (Réglages, « Fêtes ») : Korité, Gamou, fin d'année ou une autre. Babacar choisit les dates et peut changer les textes. L'accueil montre alors la fête juste après l'ouverture, avec trois arrivages à réserver au plus. Elle s'arrête toute seule. « Annuler » remet tout.
- **Wolof à relire avec Babacar** (`partage/fetes.ts`) : « Kori gi jege na », « Gàmmu gi jege na », « Xewi mujjug at mi jege nañu », « Waxal Babacar ñaata ginaar nga soxla, ak ban bés. »
- **Pas encore vérifié :** le bouton « Partager » et le code QR sur un vrai téléphone, l'impression sur du papier, et une image faite avec une vraie photo de Cloudinary.
- **Preuves :** `npm run verifier` code 0 : types corrects, 80 tests rapides sur 80, site construit, 31 contrôles à l'écran sur 31. `npm run test:base` code 0 : 144 sur 144. Serveur sur `dev` : « Base déjà à jour », « Serveur prêt », `/api/espace/fete` fermée sans session (401).
- **Lighthouse mobile, sur le PC :** accueil 98, liste 99, fiche 98. Accueil avec la photo de Babacar, son vocal et une fête : 98 et 97.

### Corrections demandées par Fallou
- **« Livré par Babacar. »** : ce texte passait en réalité sur deux couleurs, le jaune et le rouge. Il est maintenant sombre sur le jaune et blanc sur le rouge. Sur téléphone, le rond du curseur ne touche plus « Photos d'illustration ».
- **Heures :** la même heure au début et à la fin donne « Babacar répond à toute heure », après une question à Babacar. Migration `016_heures_egales.sql`.
- **Partage :** un texte court part avec l'image, sinon « Copier le texte ».
- **Accords :** « 600 poulets de chair », « 200 poulets fermiers », « 300 coquelets », dans l'accueil, « Votre dernière demande », l'image et le texte à partager.
- **Carte :** « Poulets vivants ou prêts à cuire ». Prête pour l'adresse du site (`ADRESSE_SITE`), et Réglages dit d'attendre.
- **À relire en wolof avec Babacar :** `h_tout` (« Babacar dafay tontu saa yu nekk. ») dans `partage/textes.ts`, et le pluriel dans `partage/accords.ts` : « 600 ginaari yàpp », « 600 ginaari réew mi », « 200 ginaari tool », « 300 ginaar yu ndaw ».
- **Preuves :** types sans erreur, 85 tests rapides sur 85, 35 contrôles d'écran sur 35, 145 tests avec la base sur 145. Lisibilité du curseur mesurée à 89 positions, à 320, 390 et 1280 px, dans les deux langues : contraste le plus faible 4,93 (il faut 4,5).

## Étape 6, partie 7 : notifications, rappel du matin et version d'essai
- **Notifications** (Réglages, « Notifications ») : nouvelle demande, nouveau « Prévenez-moi », rappel du matin. Les toucher ouvre la commande, ou les stocks à vérifier. Appareil par appareil, avec « Envoyer un essai » et « Couper ». Sur iPhone, les étapes pour l'écran d'accueil sont écrites.
- **Rappel du matin :** à l'heure choisie, une fois par jour, jamais s'il n'y a rien à vérifier. Dans « Aujourd'hui », Babacar touche « Toujours bon » ou change le chiffre sur place.
- **Petits téléphones (320 px) :** les mots ne se cassent plus dans « Aujourd'hui », et les noms du menu ne se touchent plus.
- **Version d'essai :** prête dans le code, **rien n'est en ligne**. Étapes pour Fallou : `docs/essai-en-ligne.md`.
- **Prouvé sur le PC :** le chiffrement (exemple de la norme), une vraie notification affichée dans Chrome, l'appui qui ouvre la bonne commande, le rappel, les pannes, et le formulaire d'entrée de l'essai.
- **PAS ENCORE VÉRIFIÉ, il faut le site en ligne :** le trajet par Google et Apple, l'arrivée sur un vrai téléphone Android et un vrai iPhone, l'installation sur l'écran d'accueil, le téléphone verrouillé, et le nombre d'intermédiaires de Render (`PROXYS`).
- **À savoir :** le serveur gratuit de Render s'endort. Le rappel du matin n'est sûr qu'avec un serveur qui ne dort pas (7 dollars par mois chez Render).
- **Preuves :** types sans erreur, 96 tests rapides sur 96, site construit, 39 contrôles d'écran sur 39 (lancés en deux groupes), `npm run test:base` code 0 : 157 sur 157. Serveur sur `dev` : « Base mise à jour : 017_notifications.sql », « Serveur prêt », `/api/espace/notifications` fermée sans session (401). Version d'essai démarrée sur la base de test, réglée comme en ligne : remplie une fois, tout fermé sans mot de passe.
- **Lighthouse mobile, sur le PC :** accueil 97 et 98, liste 98 et 99, fiche 99. Accessibilité, bonnes pratiques et référencement : 100.
- **À surveiller :** le contrôle « aucun passage ne laisse un écran bloqué » échoue parfois sur ce PC. Recherche d'une heure le 28 décembre :
  - **Ce que montrent deux traces Chrome :** pendant l'arrêt (jusqu'à 13 secondes), l'onglet ne calcule rien. Il est dans une tâche de Chrome qui démonte la page précédente, juste après un chargement complet. Ni carte, ni animation, ni JavaScript du site.
  - **Le PC :** processeur à 100 %, mémoire libre autour de 1 Go et stable, disque presque inactif.
  - **Même nombre de passages (300) :** normal 3 arrêts, sans la carte 5, sans la scène du haut 8. Les enlever n'aide pas.
  - **En touchant seulement les liens, sans recharger (250 passages) :** le plus long a pris 0,7 seconde.
  - **Cause exacte pas trouvée.** Une page nue n'a pas montré d'arrêt certain, mais l'essai est trop court pour conclure. Rien changé dans le site ni dans le test. À regarder sur un vrai téléphone.
- **Guide de l'essai réécrit** pour quelqu'un qui ne connaît ni Render ni Neon. `/essai/adresse` montre maintenant l'adresse que donnerait chaque `PROXYS` : une seule visite suffit.
- **Preuves de ce dernier changement :** types sans erreur, 97 tests rapides sur 97, copie neuve du dépôt construite avec les commandes du guide, 4 contrôles d'écran de l'essai et des notifications sur 4. Avec la base : 48 tests sur 48 dans 8 fichiers, dont ceux de l'essai (5 sur 5).
- **L'essai n'existe pas sur le vrai site :** `/essai` et `/essai/adresse` y répondent maintenant 404, même avec une adresse déguisée. Avant, le vrai site montrait sa page « Cette page n'existe pas » avec un code 200, sans rien révéler.
- **Adresse Neon « -pooler » vérifiée** avec le vrai serveur et une base neuve : 17 migrations, deuxième démarrage, deux démarrages en même temps, 80 lectures et 15 changements de stock à la fois. Les 158 tests avec la base passent aussi par cette adresse. Depuis ce PC, 30 changements de stock envoyés au même instant dépassent les 15 secondes d'attente (4 refus sur 30, stock juste). L'adresse directe donne le même résultat : c'est la distance.
- **Guide :** comptes de Fallou pour l'essai et de Babacar pour le vrai site, aucune capture des écrans avec des mots de passe, adresses IPv6, et une commande PowerShell qui prouve qu'une fausse adresse ne trompe pas le site. Commande essayée sur le PC, derrière un faux hébergeur.
- **Wolof :** `wolof-a-relire.html`, hors de Git, 216 textes numérotés à envoyer à Babacar. Les 20 premiers sont choisis d'après le parcours d'un client, pas d'après des visites mesurées.
- **Preuves :** types sans erreur, 100 tests rapides sur 100, site construit, `npm run test:base` code 0 : 158 sur 158. Serveur sur `dev` : « Base déjà à jour », « Serveur prêt », `/essai/adresse` 404. Contrôles d'écran : 6 sur 6, puis 33 sur 33. Le groupe de 33 a échoué deux fois avant (2 échecs, puis 1) : le PC n'avait plus de mémoire pour l'échec dont j'ai gardé le détail. Les mêmes fichiers lancés seuls passent.

## Photo de Babacar, « Commander des poulets » et « Ces poulets sont » (29 décembre 2026)
- **Photo et vocal :** sur l'accueil et la page de l'expert, livrés avec le site. Photo en 480, 760 et 1080 px (22 à 75 Ko), petit visage de 3 Ko, vocal de 29,6 secondes. Sans position ni étiquette cachée. Le vocal n'est téléchargé qu'à l'appui.
- **Réglages :** Babacar voit la photo et le vocal du site, et peut les retirer même sans Cloudinary. Une phrase dit ce qui manque pour en ajouter. Migration `018_babacar_par_defaut.sql` : elle ajoute deux colonnes, elle n'efface rien.
- **« Votre demande »** remplace « Grande quantité » partout.
- **Ajouter des poulets :** « Ces poulets sont : », et « C'est une photo d'exemple, pas les vrais poulets ».
- **À relire en wolof avec Babacar** (`partage/textes.ts`) : `bab_h` (« Xamal kàngamu marse bi »), `cmd_p` (« Komaande ay ginaar »), `dem_n` (« Laaj … »), `dem_b` (« Def ab laaj »), `dem_vide` (« Amul ginaar yuy feeñ fii léegi. Yónneel sa laaj, Babacar dina la wax li mu mën a gis. »). Il manque aussi ses mots en wolof pour le vocal.
- **Preuves :** types sans erreur, 102 tests rapides sur 102, site construit, 43 contrôles d'écran sur 43 (un fichier à la fois : tout d'un coup, ce PC manque de mémoire), 161 tests avec la base sur 161. Neon refuse les mots de passe de ce PC : les tests ont tourné sur une base PostgreSQL 14 d'essai, sur le PC. La migration 018 y a été passée sur une base arrêtée à la 017 : aucune valeur changée.
- **`npm run verifier` en une fois** manque de mémoire sur ce PC pendant les écrans. Les mêmes contrôles passent un fichier après l'autre.

## « Supprimer » partout (29 décembre 2026)
- Éleveur, lot, arrivage, type de poulet (côté serveur ; son écran vient avec « Mes poulets »), client, avis, photo d'un lot, demande. Règles dans `docs/decisions.md`, code dans `serveur/suppression.ts` et `site/src/espace/Supprimer.tsx`.
- Migration `019_supprimer.sql` : trois colonnes ajoutées, rien d'effacé. Passée sur une base arrêtée à la 018 avec des commandes, une réservation et un avis : aucune ligne changée.
- **Preuves :** types sans erreur, 102 tests rapides sur 102, 172 tests avec la base sur 172 (dont 11 nouveaux : chaque cas, avec et sans commande), site construit, écrans de l'espace 14 sur 14 et « Supprimer » 3 sur 3 (320, 390 et 1280 px).

## Brouillons, « Mes poulets », « C'est sur le site », avis et « Pour tout le monde » (29 décembre 2026)
- **Brouillons :** tous les formulaires de l'espace se souviennent (`site/src/espace/Brouillon.tsx`). « Vous aviez commencé » : « Continuer » ou « Recommencer ». Le formulaire du client fait pareil pour le nombre, le type et vivant ou prêt à cuire.
- **Mes poulets** (Réglages) : créer, modifier, ranger, masquer, supprimer. Dans « Ajouter des poulets », « Autre type » devient « + Créer un nouveau poulet ». Le client lit le vrai nom, la description et « Rare ».
- **C'est sur le site :** après l'ajout, « Voir comme un client », ou la raison et le bouton qui corrige. Une page client ouverte se met à jour seule en 25 secondes environ.
- **Avis :** « Modifier ». Un nouveau texte demande l'accord du client. La première version reste, pour Babacar seul.
- **Pour tout le monde :** « Pour la maison » en premier, raccourcis 1, 2, 5, 10 et 20, plus de règle des 50 sur l'accueil ni dans les questions.
- **Migration `020_mes_poulets_et_avis.sql` :** elle ajoute sept colonnes. Passée sur une base remplie arrêtée à la 019 : aucune ligne changée.
- **À relire en wolof avec Babacar** (`partage/textes.ts`) : `ex_aide`, `occ` et `occ_mot` (« Restoraa »), `quis` (« Ngir kër gi »), `qui` (« Ngir »), `rare` (« Lu néew »), `deja_h`, `deja_oui`, `deja_non`, et la première partie de `vp`.
- **Pas essayé :** la photo d'un poulet avec le vrai Cloudinary.
- **Preuves :** types sans erreur, 102 tests rapides sur 102, 180 tests avec la base sur 180, site construit, 55 contrôles d'écran sur 55 (fichier par fichier). Base d'essai PostgreSQL 14 sur le PC, pas Neon.

## « Aujourd'hui » et « Bénéfices » d'après le modèle (29 décembre 2026)
- Aucune migration.
- **Fait :** jour, semaine, mois, année ; comparaison aux mêmes jours ; « Où va l'argent des ventes » ; graphique au doigt, à la souris et aux flèches, avec « Voir les chiffres » ; classement par poulet, éleveur et client ; « Lui écrire » ouvre WhatsApp avec un rappel poli que Babacar envoie lui-même ; fichier pour Excel. Dans « Aujourd'hui », « C'est livré » se note d'un appui, avec « Annuler ».
- **Pas fait :** le bloc « Pertes » (voir `docs/decisions.md`).
- **Captures** (hors de Git) : `captures/tableau/`, avec des données d'essai : ordinaire, vide, un seul jour, perte, très gros montants.
- **À relire en wolof avec Babacar :** `messageReste` dans `partage/metier.ts`.
- **Preuves :** types sans erreur, 106 tests rapides sur 106, 183 tests avec la base sur 183, site construit, 59 contrôles d'écran sur 59. Dans ce total, deux essais de `ecran` avaient échoué quand deux groupes tournaient ensemble (« out of memory », puis Chrome sans réponse) ; relancés seuls, ils passent. Cinq cas regardés à 320, 390, 768, 1280 et 1920 px : rien ne dépasse, rien ne se superpose. Le vrai serveur démarre sur la base d'essai. Base PostgreSQL 14 sur le PC, pas Neon.

## Fêtes, avis et pied de page d'après le modèle (29 décembre 2026)
- **Fêtes :** Réglages, « Fêtes » : Activer, Arrêter, Modifier, « Voir comme un client ». Babacar décide, le site ne choisit jamais. Rappel dans « Aujourd'hui ».
- **Avis :** un à la fois, le poulet marche sur le fil. **Pied de page :** nouveau dessin, heure de Dakar, liens « Prochains arrivages » et « Livraison ».
- **Migration `021_fetes.sql` :** elle ajoute une table, elle n'efface rien. Passée sur une base remplie arrêtée à la 020 : aucune ligne changée, et la fête déjà préparée est reprise.
- **Captures** (hors de Git) : `captures/finitions/`, avec des données d'essai.
- **À relire en wolof avec Babacar :** tous les textes de `partage/fetes.ts`, et dans `partage/textes.ts` ceux qui commencent par `av_`, `f_` et `pd_`, plus `pied_p`.
- **Preuves :** types sans erreur, 110 tests rapides sur 110, 188 tests avec la base sur 188, site construit, 66 contrôles d'écran sur 66. Cinq essais d'écran et la moitié des tests de base avaient échoué quand trop de choses tournaient ensemble (mémoire du PC) ; relancés seuls, ils passent. Le vrai serveur démarre. Base PostgreSQL 14 sur le PC, pas Neon.
- **Lighthouse mobile, sur le PC, avec fête, avis et photo :** accueil 94 et 96, liste 97, fiche 98. Accessibilité, bonnes pratiques et référencement : 100.

## Dix corrections avant la mise en ligne (29 décembre 2026)
- **Fait :** premier jour en trois pas, transport demandé à « C'est livré » quand il est à 0, arrivages d'une fête seulement avant la fête, « date à confirmer » aussi sur la fête active, aperçu plus caché par le message, fil des avis relié à la marge, pertes écrites sans signe, « 29 déc. », plus de « 5 ans » sans l'année des débuts, « Aujourd'hui » à chaque nouveau jour, « Changer l'ordre » sur téléphone. Règles dans `docs/decisions.md`.
- **À relire en wolof avec Babacar :** `bab_sans` dans `partage/textes.ts`.
- **Preuves :** types sans erreur, 110 tests rapides sur 110, 189 tests avec la base sur 189, site construit, 73 contrôles d'écran sur 73. Le vrai serveur démarre sur la base d'essai, et l'espace sans session répond 401. Lighthouse mobile sur le PC : accueil 93 et 96, liste 99, fiche 97. Base PostgreSQL 14 sur le PC, pas Neon.

## Poulets par lots, a) le formulaire (29 décembre 2026, branche `lots`, pas en ligne)
- **Fait :** « Ajouter des poulets » avec un ou plusieurs lots, poids de… à…, « Dupliquer », « + Ajouter un autre lot », note privée, âge et coq ou poule sous « Plus de détails », résumé, éleveur créé sur place. Le poids demandé suit la commande.
- **Migration `022_lots.sql` :** elle ajoute des colonnes, elle n'efface rien. Passée sur une base remplie arrêtée à la 021 (251 commandes, 9 offres, 1 réservation) : les 20 tables ont la même empreinte avant et après, et les anciens poids se lisent toujours.
- **Preuves :** types sans erreur, 114 tests rapides sur 114, 195 tests avec la base sur 195, site construit.
- **À relire en wolof avec Babacar :** « Diisaay » dans le message WhatsApp.

## Poulets par lots, b) le site (29 décembre 2026, branche `lots`, pas en ligne)
- **Fait :** lots regroupés sur l'accueil, dans la liste et dans la fête ; poids choisi sur la fiche, âge et coqs ou poules s'ils sont remplis ; filtre par poids ; poids dans la fenêtre de commande et dans le message.
- **Preuves, a) et b) ensemble :** types sans erreur, 121 tests rapides sur 121, 195 tests avec la base sur 195, site construit, 80 contrôles d'écran sur 80. Base PostgreSQL 14 sur le PC, pas Neon.
- **Lighthouse mobile sur le PC :** liste 97, fiche 93. Accueil : 78 et 87 pour les deux premières mesures, à froid, puis 96, 97 et 96.
- **À relire en wolof avec Babacar** (`partage/textes.ts`) : `poids_quel`, `poids_n`, `poids_ou`, `poids_dem`, `poids_tous`, `poids_moins`, `poids_plus`, `age`, `semaine`, `semaines`, `sexe`, `coqs`, `poules`.

## Poids facultatif (29 décembre 2026, branche `lots`, pas en ligne)
- **Fait :** « Je ne connais pas le poids », à l'ajout et dans « Modifier ». Le client lit « Poids à demander à Babacar ». Le lot reste dans la liste quand on ne filtre pas par poids. Le message WhatsApp n'a alors pas de ligne « Poids ». Les offres déjà en ligne sans poids liront la même phrase.
- **Deux défauts déjà en ligne, corrigés ici :** le jour, le point vert du pied de page bougeait encore hors de l'écran ; le trait orange du formulaire barrait « Votre message pour Babacar » quand « Vous aviez commencé » s'en allait. Chacun a son essai, qui échoue sans la correction.
- **Essais d'écran réparés :** certains échouaient au hasard. Les fenêtres se ferment après chaque essai de `ecran` ; la mesure attend l'image affichée ; `notifications` attend la page avant de la recharger ; `blocages` refait un passage, trois fois au plus, si la page a été figée (2 à 12 secondes d'un coup quand le PC est chargé). Mêmes limites qu'avant, et l'essai échoue toujours si on casse le site exprès.
- **À savoir :** lancer les fichiers d'écran un à la fois. Le PC n'a que 2 Go libres.
- **Preuves, version `f51aa96`, passage complet sans aucun échec :** types sans erreur, 122 tests rapides sur 122, 196 tests avec la base sur 196, site construit, 86 contrôles d'écran sur 86. Base PostgreSQL 14 sur le PC, pas Neon.

## PROXYS et carte blanche (29 décembre 2026, en ligne, `main` = `b01fdd4`)
- **`PROXYS` = 3 sur Render, prouvé.** Avec 1, une seule adresse internet pour nous donnait deux compteurs. Le journal du serveur a demandé 3, Fallou l'a changé, et le journal dit maintenant que c'est le bon chiffre.
- **Mesuré sur le vrai site avec 3 :** un seul compteur pour nous sur 24 connexions neuves ; 12 essais d'adresse inventée sans effet, et un faux `CF-Connecting-IP` refusé (403).
- **Deux visiteurs comptés à part :** un visiteur sur une autre connexion a envoyé 20 demandes de 17 h 23 min 43 s à 17 h 23 min 58 s (nombre et heures donnés par Fallou). Aucune sur notre compteur, surveillé toutes les 2 secondes. Cinq demandes de contrôle envoyées ensuite ont été repérées toutes les cinq.
- **Essai de 17 h 17 à 17 h 20, sans valeur :** le téléphone et le PC étaient sur le même Wi-Fi, donc avec la même adresse. 44 demandes sur notre compteur, c'est normal.
- **Si l'hébergeur change son trajet :** chercher « PROXYS » dans les journaux de Render, la phrase donne le nouveau chiffre.
- **Carte blanche sur un iPhone, vue une fois, jamais reproduite, cause pas prouvée :** par précaution, le formulaire, les panneaux de l'espace et l'aperçu d'une fête ne bougent plus à l'ouverture. Fallou vérifie sur le vrai iPhone, dix ouvertures par page.
- **Preuves :** types sans erreur, 126 tests rapides sur 126, 196 tests avec la base sur 196, site construit, 90 contrôles d'écran sur 90. Un test rapide avait échoué au passage complet : il cherchait encore l'animation enlevée. Le nouvel essai des fenêtres échoue sur le site d'avant. Le vrai serveur démarre. Base PostgreSQL 14 sur le PC, pas Neon.

## À faire ensuite, dans l'ordre
1. **Arrêt demandé par Fallou :** Babacar essaie les lots avec son vrai stock. La mise en ligne attend l'accord de Fallou.
2. c) Pertes : à chaque poulet mort, Babacar choisit qui paie, lui ou l'éleveur.
3. **Lot 4, aider les gens à trouver le site** (demandé le 29 décembre 2026) : `robots.txt` et `sitemap.xml` avec les pages publiques seulement, l'espace jamais dans Google ; un titre et une description simples par page ; les informations d'entreprise pour Google (nom, WhatsApp, heures, zone de livraison, sans inventer d'adresse ni d'avis) ; l'image et le texte du partage WhatsApp ; l'adresse du site à changer à un seul endroit.
