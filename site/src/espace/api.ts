/** Une réponse du serveur autre que « c'est bon », avec sa phrase à montrer. `code` vaut 0 si le serveur n'a pas répondu. */
export class ErreurApi extends Error {
  readonly code: number;
  constructor(code: number, message: string) { super(message); this.code = code; }
}

const fin = new EventTarget();
/** Prévient quand le serveur dit que la session est terminée. Renvoie de quoi arrêter d'écouter. */
export function quandSessionFinie(suite: () => void): () => void {
  fin.addEventListener('fin', suite);
  return () => fin.removeEventListener('fin', suite);
}

/** À appeler après une reconnexion : les demandes arrêtées par la fin de la session repartent. */
export const reprendre = (): void => { fin.dispatchEvent(new Event('reprise')); };

const SANS_REPRISE = ['/connexion', '/deconnexion', '/moi'];

/** Tous les échanges de l'espace passent par ici : une session terminée ramène à la connexion, d'où qu'elle vienne. */
export async function appeler<T>(chemin: string, methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', corps?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${chemin}`, { method: methode, ...(corps instanceof Blob ? { headers: { 'Content-Type': corps.type }, body: corps }
      // keepalive : un changement part même si la page se ferme juste après.
      : corps !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps), keepalive: true }) });
  } catch { throw new ErreurApi(0, 'Pas de réponse. Vérifiez votre connexion internet, puis réessayez.'); }
  const recu = (await r.json().catch(() => null)) as { message?: string } | null;
  if (r.ok) return recu as T;
  if (r.status === 401 && chemin !== '/connexion') {
    const reprise = new Promise<void>((ok) => { fin.addEventListener('reprise', () => ok(), { once: true }); });
    fin.dispatchEvent(new Event('fin'));
    // 401 veut dire « rien n'a été fait » : on peut renvoyer la même demande sans la compter deux fois.
    if (!SANS_REPRISE.includes(chemin)) { await reprise; return appeler<T>(chemin, methode, corps); }
  }
  // Sans phrase du serveur (panne, intermédiaire), on en donne une simple.
  throw new ErreurApi(r.status, recu?.message ?? 'Le serveur ne répond pas. Réessayez dans un moment.');
}
