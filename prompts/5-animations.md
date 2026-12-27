Étape 5 : animations et finitions. Lis `docs/avancement.md`, `.claude/rules/design.md`, puis le code des transitions dans `docs/maquette/index.html` (fonctions `va`, `defile`, `fil`, et l'objet du rideau). Mode plan d'abord.

- Les cinq transitions, aux endroits prévus. Un clic pendant une transition la remplace, il n'est jamais perdu.
- Le bouton retour du téléphone marche, avec une transition plus courte, et retrouve la position dans la page.
- Accueil : lever de soleil et poulets, compteur, trait qui se dessine au défilement, carte du Sénégal, curseur vivant et prêt à cuire.
- Si une vidéo est fournie dans `site/public/videos/`, elle remplace la scène : sans son, 4 Mo au maximum, avec une image d'attente, et jamais chargée si le téléphone économise les données.
- Bouton qui devient une coche, puis trait entre le client et Babacar.

## Preuves à me donner
- Aucune transition au-dessus d'une seconde.
- Avec « réduire les animations » activé, tout le contenu reste visible et utilisable.
- Mesure Lighthouse mobile de l'accueil construit pour la production : performance et accessibilité à 90 ou plus. Sinon, dis ce qui bloque.
- Avancement à jour et commit.

Ensuite, je teste moi-même sur un vrai téléphone Android et un iPhone.
