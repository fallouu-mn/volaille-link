---
paths:
  - "site/**"
---
# Design
La maquette `docs/maquette/index.html` est la référence. Avant un écran, ouvre la partie correspondante et reprends ses mesures, couleurs et textes.
- D'abord le téléphone (390 px), puis l'ordinateur. Rien ne déborde sur le côté.
- Transitions : rideau avec le logo (première ouverture, entrée dans l'espace), tracé vert (entre grandes pages), dépliage (arrivée sur les poulets), zoom de la photo (carte vers fiche), pile de couleurs (commande). Moins d'une seconde, jamais bloquantes, plus courtes au retour.
- Anime seulement `transform` et `opacity`, sauf les tracés SVG. Respecte `prefers-reduced-motion`.
- Un seul bouton principal par écran, 44 px minimum. Le bouton répond dès qu'on le touche.
- + et − du stock : effet immédiat, sans animation.
- « Annuler » pendant 7 secondes au lieu de « Êtes-vous sûr ? ». Une vraie annulation côté serveur, pas seulement à l'écran.
- Pendant le chargement : la forme des cartes, pas de roue.
- Textes publics : toujours par `useLangue`, en français et en wolof. L'espace de Babacar est en français.
- Mots simples : « poulets », jamais « lots », « têtes » ou « SKU ». Aucun mot technique à l'écran.
- Photo qui ne montre pas les vrais poulets : mention « Photo d'illustration ».
- L'espace de Babacar est chargé à part (`lazy`). Le site public y mène seulement par le lien « Admin » (en haut, et dans le menu du bas sur téléphone), jamais par le pied de page.
