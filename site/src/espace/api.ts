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

/** Tous les échanges de l'espace passent par ici : une session terminée ramène à la connexion, d'où qu'elle vienne. */
export async function appeler<T>(chemin: string, methode: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', corps?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${chemin}`, { method: methode, ...(corps !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }) });
  } catch { throw new ErreurApi(0, 'Pas de réponse. Vérifiez votre connexion internet, puis réessayez.'); }
  const recu = (await r.json().catch(() => null)) as { message?: string } | null;
  if (r.ok) return recu as T;
  if (r.status === 401 && chemin !== '/connexion') fin.dispatchEvent(new Event('fin'));
  // Sans phrase du serveur (panne, intermédiaire), on en donne une simple.
  throw new ErreurApi(r.status, recu?.message ?? 'Le serveur ne répond pas. Réessayez dans un moment.');
}
