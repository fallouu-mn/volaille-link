# Avancement

- [x] 0. Socle vérifié sur le PC : serveur, base et site se parlent
- [x] 1. Connexion de Babacar
- [x] 2. Éleveurs, stocks et photos (**envoi réel vers Cloudinary PAS ENCORE TESTÉ**)
- [x] 3. Commandes, prix, avance et bénéfices
- [x] 4. Site public et commande WhatsApp
- [ ] 5. Animations et finitions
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
  - Étape 7 : mesurer `PROXYS` sur Render (voir `prompts/7-mise-en-ligne.md`).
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
  - Une réservation de 50 poulets ou plus sur un arrivage ne peut pas être acceptée, ni son avance notée, avant l'arrivée des poulets.

### 27 décembre 2026, réservations sur les arrivages : EN COURS, PAS ENCORE TESTÉ
**À lire en entier avant de reprendre.** Cette tâche passe avant l'étape 5. Branche `etape-4-en-cours`, sans toucher à `main`. Le disque D: s'est coupé pendant les tests : le travail continue provisoirement dans `C:\volaille-link-temp`.

**Le besoin.** Babacar accepte une réservation et note l'avance AVANT l'arrivée des poulets : à partir de 50 poulets, la moitié est payée avant l'arrivée.

**Le plan, accepté par Fallou**
1. *Accepter* : Babacar fixe le prix et accepte. La quantité est gardée tout de suite pour ce client.
2. *Avance* : à partir du seuil (50, dans les réglages), « Avance attendue ». Il note la somme, le moyen et la date (aujourd'hui par défaut, date passée possible, date future refusée).
3. *« Réservée »* (`RESERVEE`) : avance complète, ou moins de 50 poulets. Le vrai stock ne bouge pas.
4. *Arrivée* : Babacar compte.
   - Assez de poulets : toutes les « Réservée » passent à « Confirmée » d'un coup. C'est le seul moment où leur stock baisse.
   - Il en manque : personne n'est servi tout seul. Il voit « 300 arrivés, 400 réservés, il en manque 100 » et la liste (client, quantité, avance reçue). Pour chacune : servir, réduire, compléter chez un autre éleveur, annuler. Rien n'est remis en vente avant la fin. Il peut s'arrêter et reprendre.
5. *Annulation* : la quantité est libérée, l'avance reste dans « Aujourd'hui », « à régler avec le client », jusqu'à « C'est réglé ».

Protections : le total accepté ne dépasse jamais la quantité annoncée, même avec deux acceptations en même temps. Le nombre annoncé ne descend pas sous ce qui est accepté. « Annuler » (30 s) respecte les mêmes limites. Une réservation = un seul arrivage ; on mélange les éleveurs seulement après l'arrivée.

**Les trois choix acceptés**
1. Une avance pas reçue à l'arrivée met aussi la réservation dans la liste à régler : noter l'avance, attendre sans garder les poulets, ou annuler.
2. Le site montre ce qu'il reste à réserver : 120 acceptés sur 400, il affiche 280.
3. « À régler avec le client » remplace « Avance à rendre » pour TOUTES les commandes annulées.

**Les ajouts de Fallou, avec un test pour chacun**
1. *Trop-payé* : si une réduction fait passer le total sous l'argent reçu, la différence va dans « À régler avec le client ». Sous 50 poulets, l'argent déjà reçu reste compté.
2. *Aucun poulet arrivé* : Babacar peut dire 0, puis changer la date ou régler chaque réservation. Si la date change, les réservations restent et il voit la liste des clients à prévenir.
3. *Somme barrée* : une « Réservée » dont l'avance n'est plus complète revient à « Avance attendue ». La quantité reste gardée.
4. *Avance non reçue à l'arrivée* : l'écran « à régler » s'ouvre même s'il y a assez de poulets. Les payées sont confirmées, Babacar décide pour les autres. Leurs poulets ne sont remis en vente qu'après sa décision.
5. *Site public* : à 0, « Complet » en français et en wolof, sans bouton pour réserver. Le serveur refuse aussi. Si un client demande trop, il voit le nombre restant.
6. *« C'est réglé »* : petite note facultative (« rendu par Wave », « gardé pour la prochaine commande ») avec la date.
7. *« Réservée » partout* : Aujourd'hui, recherche, fiche client, bénéfices, exemples, `effacer-client`. Pas d'effacement avec une commande ouverte ou de l'argent à régler.

**Fait : écrit, mais pas prouvé**
- `serveur/migrations/006_reservations.sql` : statut `RESERVEE`, `commande.reservee_sur_id` (l'arrivage qui garde les poulets), `offre.compte_le`, `prevus`, `prevus_le`, `arrives`, table `reglement_client` (remplace `avance_rendue_le`), genre d'annulation `ARRIVAGE`, vue publique avec le reste à réserver. **Pas passée sur `dev`.**
- `serveur/reservations.ts` : les règles. Un arrivage est *attendu* (`disponible_le` seul), *compté* (`disponible_le` et `compte_le`), puis *en vente* (`disponible_le` vide). `suivreArrivage` est appelé après chaque changement et chaque « Annuler ».
- `partage/metier.ts` et `modeles.ts` : `RESERVEE`, `aRegler` (remplace `aRendre`), `resteAReserver`, `messageNouvelleDate`.
- Adresses : sur une commande `servir`, `reduire`, `completer`, `attendre`, `regler` (remplace `rendre`), et `encaisser` avec `jour`. Sur une offre `arriver` (accepte 0), `terminer`, `GET …/reservations`. Refus public 409 avec `reste`.
- Changements de Babacar faits un par un (`unParUn` dans `serveur/base.ts`). Aujourd'hui, effacement et exemples adaptés.
- Tests : `tests/base/reservations.test.ts` et `tests/base/arrivees.test.ts` écrits, anciens tests adaptés aux nouveaux noms.
- Vérifié : `node --test tests/metier.test.ts`, 23 sur 23. Types du serveur sans erreur.

**Les 2 tests qui échouent**, dans `tests/base/arrivees.test.ts` :
- « assez de poulets : tout est confirmé d'un coup, le stock baisse une seule fois, même avec un double appui »
- « « Annuler » une arrivée ramène le nombre annoncé et toutes les réservations »

Cause inconnue : la coupure de D: a arrêté les tests avant le détail de l'erreur. Les relancer d'abord. Les autres tests de ce fichier et tous ceux de `reservations.test.ts` n'ont donné AUCUN résultat. Les anciens tests de base n'ont pas été relancés depuis ces changements.

**Reste, dans cet ordre**
1. Relancer `arrivees` et `reservations`, corriger, puis tous les tests de base, en deux ou trois parties.
2. Écrans de Babacar : ils utilisent encore les anciens noms (`aRendre`, `rendre`, `avanceRendueLe`), donc `npm run types` échoue dans `site/`. À faire : `Detail.tsx`, `Stocks.tsx` (compter, régler, nouvelle date, clients à prévenir), `Aujourdhui.tsx`, `Commandes.tsx`, couleur de « Réservée » dans `espace.css`.
3. Site public : « Complet » fr et wo dans `Carte.tsx` et `Fiche.tsx`, nombre restant dans `Commande.tsx`, test du wolof.
4. `npm run verifier` et tous les tests de base réussis, puis seulement après : démarrer le serveur sur `dev` pour passer 006.
5. Essai dans le navigateur sur la base `test`, captures 390 et 1280 px.
6. Mettre à jour le cahier des charges, `contrat-api.md`, `decisions.md` et ce fichier.
7. Commit et push après chaque partie. À la fin, donner à Fallou seulement un bilan court et le chemin des captures.

**À savoir :** les scripts d'essai dans le navigateur sont dans `D:\outils\essai`, hors de Git. Ne rien supprimer sur D:. Ne pas toucher à Apache (port 8080). Garder au moins 4 Go libres sur C:.
