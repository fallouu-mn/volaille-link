---
paths:
  - "serveur/**"
---
# Sécurité
- Un seul compte, créé au premier démarrage avec `ADMIN_TELEPHONE` et `ADMIN_MOT_DE_PASSE`. Refuse un mot de passe de moins de 12 caractères ou contenant le numéro.
- Mot de passe haché avec `scrypt` de Node. Session par cookie `HttpOnly`, `Secure` en production, `SameSite=Lax`. Sessions gardées en base, sous forme hachée. Chaque écriture vérifie que `Origin` est bien notre adresse.
- 5 erreurs de connexion : blocage 15 minutes. Message unique : « Numéro ou mot de passe incorrect ».
- Formulaires publics : champ piège `site`, longueurs limitées, 30 envois par heure et par adresse IP, 5 par heure et par numéro de téléphone, commandes et « Prévenez-moi » ensemble. `derriereProxy` est déjà réglé dans `serveur/app.ts` pour la mise en ligne.
- Photos : 8 Mo maximum, JPEG, PNG ou WebP vérifiés par leur contenu. Les données de localisation sont supprimées avant publication.
- Pas de nom, téléphone ou prix dans les journaux du serveur.
