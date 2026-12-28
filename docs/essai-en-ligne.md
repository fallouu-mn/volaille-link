# Version d'essai en ligne, étape par étape

Pour essayer le site et les notifications sur de vrais téléphones, avec des poulets inventés. Ce n'est pas le vrai site.

**À qui sont les comptes ?** L'essai utilise **tes** comptes GitHub, Neon et Render. Le vrai site utilisera ceux **de Babacar**, créés avec lui le moment venu.

**Compte environ une heure.** Fais les étapes dans l'ordre. Chacune dit où cliquer, ce que tu dois voir, et quoi faire si ça échoue. Ne passe à la suivante que si tu vois ce qui est écrit.

Les noms en **gras** sont ceux des boutons, lus dans la documentation de Render et de Neon le 28 décembre 2026. Le signe (?) veut dire que leur documentation ne donne pas le nom ou l'endroit exact : cherche le mot le plus proche.

## Avant de commencer

**Trois mots à connaître**
- **Neon** garde les données : les stocks, les commandes. C'est la « base ».
- **Render** fait tourner le site et lui donne une adresse internet.
- Une **variable** est un réglage : un nom, comme `ESSAI`, et une valeur, comme `oui`.

**Il te faut**
- le PC où se trouve `C:\volaille-link-temp` ;
- ton compte GitHub, celui qui a le dépôt `volaille-link` ;
- un gestionnaire de mots de passe, ou une feuille que tu gardes chez toi.

**Trois règles**
- Aucun mot de passe, aucune clé et aucune adresse de base dans une discussion, ni avec moi, ni sur WhatsApp.
- Si une carte bancaire est demandée, arrête-toi et décide. La documentation de Render dit « No payment is required ».
- N'écris pas aux clients et aux éleveurs inventés depuis l'espace. Leurs numéros sont faux, mais pourraient appartenir à quelqu'un.

## Étape 1. Préparer les clés et les mots de passe

> **Ne fais aucune capture de cet écran.** On y voit les clés.

**Où :** sur ton PC. Ouvre le menu Démarrer, tape `PowerShell`, ouvre-le, puis lance ces deux lignes :

```powershell
cd C:\volaille-link-temp
npm run cles-notifications
```

**Tu dois voir :** une ligne `VAPID_PUBLIC=` suivie d'une longue suite de lettres, puis une ligne `VAPID_PRIVATE=` suivie d'une suite plus courte. Laisse cette fenêtre ouverte jusqu'à l'étape 5.

Choisis ensuite deux mots de passe **différents**, d'au moins 12 caractères, et note-les :
- celui de **l'entrée**, que tu donneras aux personnes qui essaient ;
- celui de **l'espace**, pour toi et Babacar seulement.

**Si ça échoue**
- « l'exécution de scripts est désactivée » : lance `npm.cmd run cles-notifications`.
- « Missing script » : tu n'es pas dans le bon dossier. Refais la ligne `cd`.
- Fenêtre fermée trop tôt : relance la commande et prends les deux **nouvelles** clés. Elles vont ensemble : ne mélange jamais une ancienne et une nouvelle.

## Étape 2. Créer la base, chez Neon

**Où**
1. Ouvre `https://console.neon.tech` et connecte-toi.
2. Clique sur **New Project**. Il faut un **nouveau** projet, même si tu en as déjà un pour le développement.
3. **Project name** : écris `volaille-link-essai`.
4. **Region** : choisis Frankfurt, écrit aussi `aws-eu-central-1`. La région ne se change plus ensuite.
5. Sous **Services**, laisse **Postgres database** allumé. Ne touche pas au reste.
6. Clique sur **Create project**.

**Tu dois voir :** la page **Overview** du projet, avec le nom `volaille-link-essai`.

**Si ça échoue**
- Une erreur apparaît : attends une minute, recharge la page et regarde dans la liste des projets. S'il y est déjà, n'en crée pas un deuxième.
- Tu t'es trompé de région : supprime ce projet (étape 9) et recommence.

## Étape 3. Copier l'adresse de la base

> **Ne fais aucune capture de cet écran.** L'adresse contient un mot de passe.

**Où**
1. Vérifie en haut de la page que tu es bien dans `volaille-link-essai`.
2. Clique sur **Connect**. Une fenêtre **Connect to your branch** s'ouvre.
3. Laisse **Connection pooling** allumé.
4. Copie l'adresse **entière** et garde-la dans ton gestionnaire de mots de passe : elle contient un mot de passe.

**Tu dois voir :** une adresse qui commence par `postgresql://` et contient `-pooler`. C'est la bonne : je l'ai essayée avec le site le 28 décembre 2026.

**Si ça échoue**
- Tu vois des étoiles à la place du mot de passe : cherche un bouton pour l'afficher (?), puis copie de nouveau. Une adresse avec des étoiles ne marche pas.
- Il n'y a pas `-pooler` : allume **Connection pooling**.
- Le texte commence par `psql` : ne garde que la partie qui commence par `postgresql://`, sans les guillemets.

## Étape 4. Créer le service, chez Render

**Avec quel compte ?** L'essai utilise **ton** compte Render, relié à **ton** GitHub. Le vrai site sera créé plus tard, à part, avec les comptes **de Babacar** : ne commence pas le vrai site ici.

**Où**
1. Ouvre `https://dashboard.render.com` et connecte-toi avec **ton** GitHub.
2. En haut à droite, clique sur **+ New**, puis **Web Service**.
3. Reste sur l'onglet **Git Provider**. Choisis `volaille-link` dans la liste, puis **Connect**.
4. Remplis la page :

| Champ | Ce que tu mets |
|---|---|
| **Name** | un nom qui ne dit rien, par exemple `essai-vl-` et quatre lettres au hasard |
| **Region** | Frankfurt |
| **Branch** | `main` |
| **Language** | Node |
| **Root Directory** | laisse vide |
| **Build Command** | `npm ci --include=dev && npm run build` |
| **Start Command** | `npm start` |
| **Compute** | **Free** |

**Tu dois voir :** tous les champs remplis, avec `main` et **Free** (0 dollar). **Ne clique pas encore sur « Deploy web service ».**

**Si ça échoue**
- `volaille-link` n'est pas dans la liste : Render n'a pas le droit de le lire. Suis le lien qui propose de régler l'accès à GitHub (?). Chez GitHub, choisis **Only select repositories**, puis `volaille-link` seulement.
- `main` n'est pas proposé : tu as choisi un autre dépôt.
- **Free** n'est pas proposé : vérifie que tu crées bien un **Web Service**.

## Étape 5. Remplir les réglages

> **Ne fais aucune capture de cet écran.** On y voit tous les mots de passe.

**Où :** sur la même page, plus bas. Ouvre **Advanced** et ajoute ces variables une par une. Le nom va à gauche, la valeur à droite. Copie les noms exactement, en majuscules.

| Nom | Valeur |
|---|---|
| `NODE_VERSION` | `26.13.0` |
| `ESSAI` | `oui` |
| `ESSAI_MOT_DE_PASSE` | le mot de passe de l'entrée |
| `ESSAI_WHATSAPP` | **ton** numéro, par exemple `77 000 00 00`, pas celui de Babacar |
| `DATABASE_URL` | l'adresse de l'étape 3 |
| `ADMIN_TELEPHONE` | ton numéro : il servira à entrer dans l'espace |
| `ADMIN_MOT_DE_PASSE` | le mot de passe de l'espace |
| `PROXYS` | `1`. C'est un départ sûr, tu le vérifies à l'étape 7 |
| `VAPID_PUBLIC` | la longue suite de l'étape 1, **sans** `VAPID_PUBLIC=` |
| `VAPID_PRIVATE` | la suite plus courte, **sans** `VAPID_PRIVATE=` |
| `VAPID_CONTACT` | `mailto:` collé à ton adresse courriel. Google et Apple la reçoivent avec chaque notification |

**Tu dois voir :** onze variables. Relis les noms un par un, sans espace avant ni après.

N'ajoute rien d'autre. Laisse surtout **Health Check Path** vide : cette visite régulière empêcherait la base de dormir et userait le temps gratuit.

**Si ça échoue :** une erreur ici n'est pas grave. Elle se corrige après, dans le menu de gauche **Environment**.

## Étape 6. Mettre en ligne

**Où :** en bas de la page, clique sur **Deploy web service**. Reste sur la page : le journal défile pendant quelques minutes.

**Tu dois voir :** ces phrases, dans cet ordre, parmi d'autres lignes :
1. « Base mise à jour : 001_schema.sql, … »
2. « Version d'essai : données inventées ajoutées »
3. « Compte de Babacar créé »
4. « Notifications : prêtes »
5. « Serveur prêt sur … »

« Photos : pas encore disponibles » et « Adresse du site : pas encore choisie » sont normales.

Ensuite, ouvre **Settings**, cherche **Auto-Deploy** et choisis **Off**. Sans ça, chaque changement de `main` changerait aussi l'essai.

**Si ça échoue :** ouvre la page **Deploys**, clique sur le déploiement raté et lis la **dernière** phrase en français.

| Ce que tu lis | Ce que tu fais |
|---|---|
| « Il manque DATABASE_URL » | Le nom de la variable est mal écrit ou absent |
| « ESSAI_MOT_DE_PASSE manque, ou fait moins de 12 caractères » | Mets un mot de passe plus long |
| « ESSAI_WHATSAPP manque, ou n'est pas un mobile sénégalais » | Écris le numéro comme `77 000 00 00` |
| « ADMIN_TELEPHONE manque » ou « ADMIN_MOT_DE_PASSE refusé » | Corrige la valeur. La phrase dit pourquoi |
| « Il manque PROXYS » | Mets `1` |
| « Cette base contient déjà des données » | **Mauvaise base.** Ne force pas. Recopie l'adresse de `volaille-link-essai` (étape 3) |
| « password authentication failed » ou « ENOTFOUND » | L'adresse de la base est incomplète. Recopie-la (étape 3) |
| « Notifications : les clés VAPID sont mal écrites » | Le site marche, sans notifications. Recopie les trois valeurs `VAPID_` |
| « Module Not Found », ou une erreur pendant `npm ci` | Compare **Build Command** avec l'étape 4, lettre par lettre |

Pour corriger une variable : menu de gauche **Environment**, puis **Edit**, change la valeur, puis **Save and deploy**. Pour réessayer sans rien changer : page **Deploys**, **Manual Deploy**, **Deploy latest commit**.

Si ta phrase n'est pas dans ce tableau, copie-moi cette phrase, **jamais les valeurs**.

## Étape 7. Vérifier avant de donner l'adresse

L'adresse du site est affichée sur la page du service (?) et finit par `.onrender.com`. Dans la suite, remplace `TON-ADRESSE` par elle.

### 7.1 Le site est fermé
**Où :** ouvre une fenêtre privée du navigateur, puis `https://TON-ADRESSE`. Recommence avec `/poulets`, puis `/espace` à la fin.

**Tu dois voir :** les trois fois, une page jaune « Version d'essai » qui demande un mot de passe. Si le serveur dormait, une page d'attente de Render passe d'abord, pendant environ une minute.

**Si ça échoue :** tu vois des poulets sans avoir donné de mot de passe. **Ne donne l'adresse à personne.** La variable `ESSAI` manque : ajoute-la avec la valeur `oui`, puis **Save and deploy**.

### 7.2 Le site s'ouvre
**Où :** entre le mot de passe de l'entrée.

**Tu dois voir :** le site, avec un petit signe rouge « Essai : poulets inventés » en haut.

**Si ça échoue**
- « Ce n'est pas le bon mot de passe » : c'est celui de **l'entrée**, pas celui de l'espace.
- « Trop d'essais » : attends 15 minutes.

### 7.3 Le réglage PROXYS

**À quoi il sert :** le site bloque une personne après cinq mauvais mots de passe. Pour ça, il doit reconnaître son adresse internet. `PROXYS` lui dit où la lire.

**Où**
1. Sur ton PC, ouvre `https://api.ipify.org`. Tu vois ton adresse internet : quatre nombres séparés par des points, comme `41.82.0.9`. Laisse cet onglet ouvert.
2. Dans la fenêtre où tu es entré sur le site, sur **le même PC et le même Wi-Fi**, ouvre `https://TON-ADRESSE/essai/adresse`.
3. Tu vois un petit tableau. Cherche ton adresse dedans.

**Tu dois voir :** par exemple, si ton adresse est `41.82.0.9` :

| PROXYS | Adresse que le site verrait |
|---|---|
| 1 | 172.70.1.1 |
| 2 | **41.82.0.9** |

Ici, le bon chiffre est **2**. La règle : **le plus petit chiffre en face de ton adresse**.

4. Si le « Réglage actuel », écrit en haut, est déjà ce chiffre, passe au point 6. Sinon, chez Render : **Environment**, **Edit**, change `PROXYS`, puis **Save and deploy**.
5. Attends « Serveur prêt », recharge `/essai/adresse`. **Attendu :** « Avec lui, le site voit » suivi de **ton** adresse.
6. Coupe le Wi-Fi d'un téléphone, ouvre la même page avec la 4G. **Attendu :** une adresse **différente** de celle du PC.

**Ton adresse n'est pas dans le tableau ?** Ta connexion utilise peut-être l'autre sorte d'adresse, dite IPv6. Ouvre `https://api64.ipify.org` : l'adresse est plus longue, avec des lettres et des « : », comme `2001:db8::77`. Cherche celle-là dans le tableau. La règle ne change pas.

**Dernière preuve : une fausse adresse ne trompe pas le site.** Fais-la **après** le réglage. Sur ton PC, colle ce bloc dans le Bloc-notes et remplace `TON-ADRESSE` sur la deuxième ligne. Copie ensuite le tout dans PowerShell, puis appuie sur Entrée :

```powershell
& {
  $site = 'https://TON-ADRESSE'
  $secret = Read-Host "Mot de passe de l'entrée" -AsSecureString
  $mot = [Net.NetworkCredential]::new('', $secret).Password
  try {
    $null = Invoke-WebRequest "$site/essai" -Method Post -Body @{ mot = $mot; vers = '/essai/adresse' } -Headers @{ Origin = $site } -SessionVariable visite -UseBasicParsing
    $page = Invoke-WebRequest "$site/essai/adresse" -WebSession $visite -Headers @{ 'X-Forwarded-For' = '1.2.3.4' } -UseBasicParsing
    if ($page.Content -match 'le site voit <b>([^<]+)</b>') { "Le site voit : $($Matches[1])" }
  } catch { "Erreur : $($_.Exception.Message)" }
}
```

Il demande le mot de passe de l'entrée, puis visite le site en prétendant venir de `1.2.3.4`.

**Tu dois voir :** « Le site voit : » suivi de **ta vraie adresse**, celle d'`api.ipify.org` ou celle d'`api64.ipify.org`.

**Si ça échoue**
- Tu lis `1.2.3.4` : `PROXYS` est trop grand. Enlève 1, **Save and deploy**, et recommence. Ne donne l'adresse du site à personne avant que ce soit réglé.
- Tu lis une autre adresse, qui n'est pas la tienne : `PROXYS` est trop petit. Reprends le tableau.
- « Erreur » avec 401 : le mot de passe n'est pas celui de **l'entrée**. Avec 429 : attends 15 minutes.
- « Erreur : Le nom distant n'a pas pu être résolu » : `TON-ADRESSE` est mal écrite.
- Ton adresse n'est nulle part, ni l'une ni l'autre : coupe un éventuel VPN, recharge les pages et compare de nouveau.
- Elle n'y est toujours pas, ou tu lis « Aucun intermédiaire » : laisse `PROXYS` à `1` et dis-le-moi.
- N'essaie pas un chiffre plus grand « pour voir ». Trop grand, quelqu'un pourrait inventer son adresse et essayer autant de mots de passe qu'il veut. Trop petit, tout le monde partage les cinq essais : c'est gênant, mais sans danger.

### 7.4 L'espace
**Où :** ouvre `https://TON-ADRESSE/espace`. Entre `ADMIN_TELEPHONE` et le mot de passe de **l'espace**.

**Tu dois voir :** « Bonjour Babacar », avec des commandes inventées.

**Si ça échoue :** « Numéro ou mot de passe incorrect ». Le compte est créé une seule fois, au premier démarrage. Changer `ADMIN_MOT_DE_PASSE` après ne le change pas. Dis-le-moi.

## Étape 8. Essayer les notifications

### Sur Android, avec Chrome
**Où**
1. Ouvre `https://TON-ADRESSE/espace`, donne le mot de passe de l'entrée, puis connecte-toi.
2. En bas, touche **Plus**, **Réglages**, puis descends à **Notifications** et touche **Activer**.
3. Le téléphone demande la permission : accepte.
4. Touche **Envoyer un essai**.

**Tu dois voir :** une notification « Ça marche ».

5. Ferme Chrome, verrouille le téléphone. Depuis un **autre** appareil, passe une commande sur le site.

**Tu dois voir :** « Nouvelle demande », sans nom, ni numéro, ni prix. Touche-la : la bonne commande s'ouvre.

### Sur iPhone, avec iOS 16.4 ou plus récent
**Où**
1. Dans **Safari**, ouvre `https://TON-ADRESSE/espace` et donne le mot de passe de l'entrée.
2. Touche **Partager**, **Sur l'écran d'accueil**, puis **Ajouter**.
3. Ferme Safari. Ouvre Volaille Link **depuis l'écran d'accueil**. Il redemande les mots de passe une fois.
4. Continue comme sur Android, à partir de **Plus**.

### Le rappel du matin
**Où :** dans **Réglages**, **Rappel du matin**, choisis une heure cinq minutes plus tard. L'heure est celle de Dakar. Garde le site ouvert sur un autre appareil et touche une page de temps en temps, pour que le serveur ne s'endorme pas.

**Tu dois voir :** « … stocks à vérifier ce matin ». Il part une seule fois par jour : pour un deuxième essai, attends le lendemain.

**Si ça échoue**

| Ce qui se passe | Ce que tu fais |
|---|---|
| « Pas encore réglées sur le serveur » | Les trois variables `VAPID_` manquent ou sont fausses (étape 5) |
| « Elles sont bloquées » | Réglages du téléphone, applications, Chrome ou Volaille Link, notifications : autorise |
| « Envoyer un essai » marche, mais rien n'arrive | Regarde si le mode « Ne pas déranger » ou l'économie de batterie est allumé. Attends deux minutes |
| « Le service de notifications a refusé l'essai » | Les deux clés ne vont pas ensemble. Refais l'étape 1, change les deux, puis **Couper** et **Activer** sur le téléphone |
| Le rappel ne vient pas | Le serveur dormait, il était déjà parti aujourd'hui, ou tous les stocks sont déjà vérifiés |

**Note pour chaque téléphone :** la marque, le navigateur, ce qui est arrivé et après combien de temps. C'est ce que j'attends pour dire que les notifications marchent.

## Étape 9. Arrêter l'essai

**Une pause :** chez Render, ouvre **Settings** et cherche **Suspend** (?). **Tu dois voir :** l'adresse du site ne répond plus.

**Pour toujours**
1. Chez Render, ouvre **Settings** et cherche la suppression du service (?). Vérifie que le nom est bien `essai-vl-…`.
2. Chez Neon, ouvre `volaille-link-essai`, **Settings**, onglet **General**, puis **Delete project**. **Relis le nom avant de confirmer :** l'autre projet est celui du développement.

**Si ça échoue :** un projet Neon supprimé par erreur se récupère pendant 7 jours, depuis la page **Projects**.

## Bon à savoir
- **Render gratuit s'endort** après 15 minutes sans visite et met environ une minute à se réveiller. Une commande le réveille, donc sa notification part. **Le rappel du matin, lui, peut manquer.** S'il est en retard de moins de trois heures au réveil, il part quand même.
- **Un serveur qui ne dort pas** coûte au moins 7 dollars par mois chez Render. À décider pour le vrai site.
- **Google :** chaque page demande à ne pas apparaître, et rien ne se lit sans le mot de passe.
- **La bonne base :** l'essai refuse une base déjà remplie, et le vrai site refuse la base d'essai.
- **Mettre l'essai à jour :** page **Deploys**, **Manual Deploy**, **Deploy latest commit**.
