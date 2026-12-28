# Version d'essai en ligne, étape par étape

Pour essayer le site et les notifications sur de vrais téléphones, avec des données inventées. Ce n'est pas le vrai site.

**Rien n'est encore en ligne, aucun compte n'est créé.** Fallou fait ces étapes lui-même. Environ une demi-heure.
Les noms des boutons viennent de la documentation de Render et de Neon, lue le 28 décembre 2026. S'ils ont changé, cherche le mot le plus proche.

## Ce qui protège l'essai
- **Une base à part.** Le serveur d'essai refuse une base qui contient déjà quelque chose. Le vrai site refuse de démarrer sur la base d'essai.
- **Un mot de passe à l'entrée**, avant toute page. Cinq essais par quart d'heure.
- **Rien dans Google.** Sans le mot de passe, aucune page ne se lit, et chaque réponse porte la consigne « ne pas montrer ».
- **Des données inventées**, avec un petit signe rouge « Essai : poulets inventés » en haut de chaque page. Aucun faux avis.
- **Ton numéro WhatsApp**, pas celui de Babacar : les commandes d'essai arrivent chez toi.

N'écris pas aux clients et aux éleveurs inventés depuis l'espace : leurs numéros sont faux, mais ils pourraient appartenir à quelqu'un.

## Ce que ça coûte
Rien avec les offres gratuites, mais il y a deux limites.
- **Render gratuit s'endort** après 15 minutes sans visite, puis met environ une minute à se réveiller.
  - Une commande réveille le serveur : la notification part.
  - **Le rappel du matin ne part pas pendant qu'il dort.** Il part au réveil, si quelqu'un ouvre le site dans les trois heures qui suivent l'heure choisie. Sinon, il attend le lendemain.
- **Neon gratuit** endort aussi la base après 5 minutes. Elle se réveille toute seule.

Pour un rappel sûr tous les matins, il faut un serveur qui ne dort pas. Chez Render, le moins cher est à 7 dollars par mois. À décider pour le vrai site, pas pour l'essai.

## 1. Préparer trois choses sur le PC

Ouvre PowerShell dans le dossier du projet :

```powershell
cd C:\volaille-link-temp
npm run cles-notifications
```

Résultat attendu : deux lignes, `VAPID_PUBLIC=…` et `VAPID_PRIVATE=…`. Garde la fenêtre ouverte. Ces clés servent seulement à l'essai : le vrai site aura les siennes.

Choisis aussi deux mots de passe différents, d'au moins 12 caractères, et note-les dans ton gestionnaire de mots de passe :
- celui de **l'entrée** : tu le donnes aux personnes qui essaient ;
- celui de **l'espace** : pour toi et Babacar seulement.

Ne les envoie dans aucune discussion, et pas ici non plus.

## 2. La base, chez Neon
1. Va sur `console.neon.tech` et connecte-toi.
2. Clique sur **New Project**. C'est un **nouveau** projet : n'utilise pas celui du développement.
3. **Project name** : `volaille-link-essai`.
4. **Region** : **AWS Europe (Frankfurt)**.
5. Clique sur **Create project**.
6. Clique sur **Connect**. Laisse **Connection pooling** activé.
7. Copie l'adresse. Elle commence par `postgresql://`. Tu la colleras à l'étape 4.

## 3. Le service, chez Render
1. Va sur `dashboard.render.com` et connecte-toi avec GitHub.
2. Clique sur **New**, puis **Web Service**.
3. Onglet **Git Provider** : choisis le dépôt `volaille-link`, puis **Connect**. S'il n'est pas dans la liste, autorise Render à lire **ce dépôt seulement**.
4. Remplis :

| Champ | Valeur |
|---|---|
| Name | un nom qui ne dit pas ce que c'est, par exemple `essai-vl-` et quatre lettres au hasard |
| Region | **Frankfurt** |
| Branch | `main` (voir la remarque) |
| Language | **Node** |
| Root Directory | vide |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm start` |
| Compute plan | **Free** |

Remarque : la version d'essai est dans la branche `etape-6-babacar` tant que tu n'as pas validé la partie 7. Avant ça, écris `etape-6-babacar` à la place de `main`.

Ne clique pas encore sur le bouton du bas.

## 4. Les réglages secrets
Toujours sur la même page, ouvre **Advanced** et ajoute ces variables. Rien de tout ça ne va dans Git.

| Nom | Valeur |
|---|---|
| `NODE_VERSION` | `26.13.0`, la version essayée sur ton PC |
| `ESSAI` | `oui` |
| `ESSAI_MOT_DE_PASSE` | le mot de passe de l'entrée |
| `ESSAI_WHATSAPP` | **ton** numéro, par exemple `77 000 00 00` |
| `DATABASE_URL` | l'adresse copiée chez Neon |
| `ADMIN_TELEPHONE` | ton numéro, pour entrer dans l'espace |
| `ADMIN_MOT_DE_PASSE` | le mot de passe de l'espace |
| `PROXYS` | `1`, à vérifier à l'étape 6 |
| `VAPID_PUBLIC` | la première ligne de l'étape 1, sans `VAPID_PUBLIC=` |
| `VAPID_PRIVATE` | la deuxième, sans `VAPID_PRIVATE=` |
| `VAPID_CONTACT` | `mailto:` suivi de ton adresse courriel. Google et Apple la reçoivent avec chaque notification |

Laisse vides `ADRESSE_SITE` et `TEST_DATABASE_URL`. `CLOUDINARY_URL` peut attendre. `NODE_ENV` est posé par Render.

Ne remplis pas **Health Check Path** : cette visite régulière empêcherait la base de dormir et userait le temps gratuit.

## 5. Mettre en ligne
1. Clique sur **Deploy web service**.
2. Attends la fin. Dans le journal, tu dois lire :
   - « Base mise à jour : 001_schema.sql, … »
   - « Version d'essai : données inventées ajoutées »
   - « Compte de Babacar créé »
   - « Notifications : prêtes »
   - « Serveur prêt »
3. Ouvre **Settings**, puis **Auto-Deploy**, et choisis **Off** : l'essai ne changera pas sans toi.

Si le serveur ne démarre pas, la dernière ligne du journal dit quel réglage manque. Copie-moi cette ligne, **jamais les valeurs**.

## 6. Vérifier avant de donner l'adresse
Ton adresse est en haut de la page de Render et finit par `.onrender.com`.

1. Ouvre-la dans une fenêtre privée. **Attendu :** « Version d'essai » et un mot de passe, rien d'autre.
2. Ouvre `/poulets`, puis `/espace`, à la fin de l'adresse. **Attendu :** la même page d'entrée.
3. Entre le mot de passe. **Attendu :** le site, avec le signe rouge en haut.
4. Ouvre `/essai/adresse`. Compare avec l'adresse que donne un site comme `ifconfig.me`, sur le même appareil.
   - Identiques : `PROXYS` est bon.
   - Différentes : dans **Environment**, mets `PROXYS` à `2`, puis `3`, avec **Save and deploy**. Garde **le plus petit** chiffre qui donne la bonne adresse.
   - Aucun ne marche : arrête-toi et dis-le-moi. Avec un mauvais chiffre, la limite de cinq mots de passe ne protège pas bien.

## 7. Essayer les notifications

**Sur Android, avec Chrome :**
1. Ouvre l'adresse, entre le mot de passe de l'essai, puis va sur `/espace` et connecte-toi.
2. **Réglages**, **Notifications**, **Activer**. Accepte la question du téléphone.
3. Touche **Envoyer un essai**. **Attendu :** « Ça marche ».
4. Ferme tout et verrouille le téléphone. Depuis un autre appareil, passe une commande d'essai. **Attendu :** « Nouvelle demande », sans nom, ni numéro, ni prix. Touche-la : la commande s'ouvre.

**Sur iPhone, iOS 16.4 ou plus récent :**
1. Dans Safari, entre le mot de passe de l'essai et va sur `/espace`.
2. **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Ouvre Volaille Link **depuis l'écran d'accueil**. Il redemande les deux mots de passe une fois : c'est normal.
4. Puis comme sur Android, à partir de « Réglages ».

**Le rappel du matin :** dans Réglages, choisis une heure cinq minutes plus tard. Garde le site ouvert sur un autre appareil et touche une page de temps en temps, pour que le serveur ne dorme pas. **Attendu :** « … stocks à vérifier ce matin ». Il part une seule fois par jour : pour un deuxième essai, attends le lendemain.

**À noter pour chaque téléphone :** la marque, le navigateur, ce qui est arrivé, et après combien de temps.

## 8. Tout arrêter
- **Une pause :** chez Render, dans **Settings**, tout en bas, cherche **Suspend**.
- **Pour toujours :** supprime le service chez Render, **puis** le projet `volaille-link-essai` chez Neon. Relis bien son nom : l'autre projet est celui du développement.

## Ce que la documentation ne dit pas
- Combien d'intermédiaires Render met devant le site : d'où l'étape 6.
- Si une carte bancaire est demandée pour un service gratuit. Si Render en demande une, arrête-toi et décide.
- L'endroit exact des boutons pour suspendre et supprimer.
