Étape 3 : commandes, prix, avance et bénéfices. Lis `docs/avancement.md`, `docs/contrat-api.md`, `partage/metier.ts`, et les parties « detail », « cmd », « benef », « cl » et « jour » de `docs/maquette/espace.js`. Mode plan d'abord.

- Liste par statut et détail : parts par éleveur, « Répartir pour moi », prix, transport, total, bénéfice qui bouge en direct.
- Message WhatsApp préparé avec `messagePrix`. Le lien ouvre la discussion du client. Rien n'est envoyé tout seul.
- Statuts avec `peutPasserA`. Accepter retire le stock, sauf si une avance est attendue : dans ce cas, le stock est retiré quand l'avance est reçue.
- Confirmer une commande et noter une somme demandent un appui volontaire.
- Encaissements avec le moyen de paiement. TERMINEE seulement quand tout est payé.
- Écrans Aujourd'hui, Commandes, Clients, Bénéfices, et la recherche (Ctrl + K sur ordinateur).
- Ajoute des données d'exemple, ajoutées par une commande à part `npm run demo`, qui refuse de tourner en ligne.

## Preuves à me donner
- Tests : 50 poulets à 3 500 F avec 5 000 F de transport donnent 20 000 F de bénéfice et 87 500 F d'avance ; 49 poulets n'ont pas d'avance ; 300 poulets sur 3 éleveurs retirent la bonne part à chacun ; une annulation remet le stock ; deux confirmations en même temps ne vendent pas deux fois.
- Un changement de prix de l'éleveur ne modifie pas une commande confirmée.
- Captures du détail d'une commande en 390 px et 1280 px.
- Avancement à jour et commit.
