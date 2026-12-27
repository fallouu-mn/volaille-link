Étape 6 : notifications, rappel, partage, avis et fêtes. Lis `docs/avancement.md`, le cahier des charges (« Espace de Babacar » et « Site public »), et les parties « partage », « avis » et « reg » de `docs/maquette/espace.js`. Mode plan d'abord.

- L'espace s'installe comme une application. Notification à chaque commande et chaque « Prévenez-moi ». Le texte de la notification ne contient ni téléphone ni prix.
- Explique à Babacar, dans Réglages, comment l'installer sur iPhone : c'est obligatoire pour recevoir les notifications.
- Si la notification échoue, la commande est quand même enregistrée.
- Rappel du matin à l'heure choisie, heure de Dakar. Il ne part que si le serveur est éveillé : signale-le-moi si l'hébergement se met en veille.
- « Prévenir » : dans Stocks, une offre qui a des clients en attente et du stock montre « Prévenir 3 clients ». Un message WhatsApp est prêt pour chacun, et Babacar l'envoie lui-même. Un client prévenu n'est plus en attente (`attente_retour.prevenu_le`). Les demandes arrivent avec « Prévenez-moi » de l'étape 4. Reprends `prevenir` de la maquette.
- Image d'une offre avec QR code, sans prix ni éleveur.
- Avis : demande sur WhatsApp, ajout, accord obligatoire, affichage. Par défaut le site montre seulement « Restaurant », « Particulier »… Babacar peut montrer le nom d'un client si ce client l'accepte : c'est un accord à part, à enregistrer.
- Fiche d'un client : un bouton « Effacer ce client », avec les mêmes règles que `npm run effacer-client` (`serveur/effacement.ts`) : montrer ce qui sera effacé, demander une confirmation, refuser s'il a une commande en cours ou une avance à rendre.
- Photo de Babacar : il l'envoie depuis Réglages (`reglage.babacar_photo_url`). Sans photo, la partie « expert » du site s'affiche sans image.
- Mode fêtes avec dates, qui s'arrête tout seul. Demander aussi le titre et le texte en wolof : sans eux, la fête n'apparaît pas en wolof.
- Message vocal : Babacar l'envoie depuis Réglages. Sans fichier, le bouton « Écouter en wolof » n'apparaît pas.
- Carte avec QR code à imprimer.

## Preuves à me donner
- Notification reçue sur mon téléphone, application fermée.
- Tests : fête terminée non affichée, avis sans accord refusé, client prévenu une seule fois, notification en échec sans perdre la commande.
- Avancement à jour et commit.
