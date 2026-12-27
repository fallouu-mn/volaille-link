# Avancement

- [x] 0. Socle vérifié sur le PC : serveur, base et site se parlent
- [ ] 1. Connexion de Babacar
- [ ] 2. Éleveurs, stocks et photos
- [ ] 3. Commandes, prix, avance et bénéfices
- [ ] 4. Site public et commande WhatsApp
- [ ] 5. Animations et finitions
- [ ] 6. Notifications, rappel, partage, avis et fêtes
- [ ] 7. Vérification finale et mise en ligne

## Journal
<!-- Date, étape, ce qui marche, ce qui reste, preuve (commande et résultat). -->

### 27 décembre 2026, étape 0 : socle vérifié sur le PC
- **Marche :** Node 26.13.0, Git 2.55.0. Le serveur, la base Neon `dev` et le site se parlent.
- **Changé :** serveur sur le port 8081 au lieu de 8080, déjà pris par un service Apache (voir `decisions.md`).
- **Preuves :**
  - `npm ci` : 121 paquets, 0 faille.
  - `npm run verifier` : types sans erreur, 14 tests réussis sur 14, site construit.
  - `npm run test:base` : 7 tests réussis sur 7.
  - `npm run dev` : « Base mise à jour : 001_schema.sql », puis « Serveur prêt sur http://localhost:8081 ».
  - http://localhost:5173 : « Serveur et base connectés, 0 offre(s) ».
- **Reste :** rien pour cette étape. À suivre : étape 1, connexion de Babacar.
