---
paths:
  - "serveur/**"
  - "tests/**"
  - "partage/**"
---
# Serveur
- Un fichier par sujet : `public.ts`, `espace-offres.ts`, `espace-commandes.ts`… Pas de couches inutiles.
- SQL avec paramètres `$1`, jamais de valeur collée dans le texte. Liste les colonnes, jamais `SELECT *`.
- Plusieurs écritures liées passent par `transaction()` de `base.ts`.
- Chaque route a un schéma Fastify pour ce qui entre, avec longueurs maximales et `additionalProperties: false`.
- Node lance le TypeScript directement : imports avec `.ts`, `import type` pour les types, pas d'`enum`, pas de propriétés de constructeur.
- Une commande change de statut seulement si `peutPasserA` l'autorise. Confirmer retire le stock de chaque part ; annuler une commande confirmée le remet.
- À la confirmation, le prix de l'éleveur est copié dans `commande_part` et ne bouge plus.
- Erreurs : `{ "message": "phrase simple en français" }`, sans détail technique.
- Les tests de base partent de `tests/base/preparer.ts`, qui vide la base de TEST. Ne contourne jamais sa protection.
- Le test de fuite de `tests/base/socle.test.ts` doit couvrir chaque nouvelle route publique.
