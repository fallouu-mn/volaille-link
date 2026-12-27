Étape 4 : le site public. Lis `docs/avancement.md`, `.claude/rules/design.md`, `docs/contrat-api.md`, puis `docs/maquette/index.html` section par section. Mode plan d'abord.

Remplace l'écran de départ de `site/src/main.tsx`. Dans cette étape, construis les pages et la commande. Les grandes transitions viennent à l'étape 5.

- Pages : accueil, poulets avec filtres, fiche, expert. Textes par `useLangue`, déjà extraits dans `partage/textes.ts`.
- Données réelles du serveur. Pas de texte ou de stock écrit en dur.
- Commande, « Grande quantité », « Prévenez-moi » et « Commander à nouveau » (gardé sur le téléphone, effaçable).
- La commande est enregistrée AVANT d'ouvrir WhatsApp. Le lien reste visible si l'ouverture échoue.
- Section des avis masquée tant qu'il n'y en a aucun.
- Les images `vivant.webp` et `pret.webp` et la carte des régions sont dans `site/public/images/`.
- Tant qu'une offre n'a pas de photo, affiche le poulet dessiné de la maquette.
- Page courte sur l'usage du nom et du téléphone, avec un lien sous le formulaire.

## Preuves à me donner
- Le test de fuite passe : aucune réponse publique ne contient de prix, de marge ou d'éleveur.
- Un test vérifie qu'aucun texte français ne reste quand le wolof est choisi.
- Une commande passée sur le site apparaît dans l'espace de Babacar.
- Captures de chaque page en 390 px et 1280 px, à côté de la maquette.
- Avancement à jour et commit.
