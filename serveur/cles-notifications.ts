// « npm run cles-notifications » : crée les deux clés des notifications. Elles s'affichent une seule fois, rien n'est gardé ici.
import { creerCles } from './push.ts';

const { publique, privee } = creerCles();
console.log(`VAPID_PUBLIC=${publique}\nVAPID_PRIVATE=${privee}`);
console.error('\nÀ copier dans les réglages du serveur. Ne les envoyez dans aucune discussion.');
