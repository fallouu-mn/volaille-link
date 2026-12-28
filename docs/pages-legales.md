# Pages légales : ce qui manque encore

Les conditions générales et les mentions légales sont écrites, mais **pas publiées en ligne** tant qu'une réponse manque. Sur le PC, elles se voient avec `npm run site` : http://localhost:5173/conditions et http://localhost:5173/mentions-legales.

La page Confidentialité ne manque de rien : elle reste sur le site, car le formulaire de commande y renvoie.

## À demander à Babacar
- [ ] L'adresse postale (`adresse`)
- [ ] L'e-mail pour les réclamations (`email`)
- [ ] Le NINEA ou le registre du commerce, s'il existe (`immatriculation`)
- [ ] La règle si c'est le client qui annule (`annulation`)
- [ ] À partir de quand une livraison est « en retard » (`retard`)
- [ ] Le délai et le moyen de remboursement (`remboursement`)
- [ ] Pour un poulet mort ou malade : le délai pour prévenir, et si le client peut choisir un remplacement (`malade`). Préciser aussi le cas des commandes de moins de 50 poulets, sans avance

## Demandé par le décret, en plus de la première liste
Texte : https://osiris.sn/Decret-no-2008-718-du-30-juin-2008.html
- [ ] Le prix annoncé comprend-il toutes les taxes ? (article 8, 6°) (`taxes`)
- [ ] Combien de temps un prix donné reste-t-il valable ? (article 8, 8°) (`validite`)
- [ ] Le client peut-il changer d'avis après avoir reçu des poulets vivants ? (`retractation`) L'article 12 donne 7 jours ouvrables. L'article 16 l'écarte pour ce qui s'abîme vite : c'est le cas du prêt à cuire, mais il ne parle pas des animaux vivants. À faire confirmer par un juriste.

## À compléter à l'étape 7
- [ ] L'hébergeur : nom, adresse, téléphone (`hebergeur`). Render est prévu, rien n'est encore en ligne.

## À vérifier avant l'ouverture
- [ ] Les démarches auprès de la Commission de protection des données personnelles (CDP).
- [ ] Une relecture des trois pages par un juriste. Le décret renvoie souvent à la loi 2008-08, qui n'a pas été lue.

## À savoir
Le seuil de l'avance, les moyens de paiement et le numéro des conditions suivent les Réglages de Babacar. S'il les change après la publication, il faut aussi changer la date de version : à décider avant l'ouverture (étape 7).

## Pour compléter
Écrire chaque réponse, en phrase courte, dans `INFOS` de `partage/legal.ts`, puis changer la date de la page dans `VERSIONS`. Quand plus rien ne manque, les deux pages et leurs liens entrent tout seuls dans le site construit. Garder les anciennes versions : l'article 36 demande de pouvoir montrer celle qui valait le jour de la vente (Git les garde).
