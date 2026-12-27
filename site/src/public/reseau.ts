/** Un appel au serveur qui s'arrête au bout de vingt secondes : sur un réseau faible, le client ne reste pas sans réponse. */
export async function appeler(url: string, corps?: object): Promise<Response> {
  const arret = new AbortController(), minuteur = setTimeout(() => arret.abort(), 20_000);
  try {
    return await fetch(url, { signal: arret.signal, ...(corps && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) }) });
  } finally { clearTimeout(minuteur); }
}

/** Un code au hasard pour reconnaître un envoi. Les vieux téléphones, et un site ouvert sans https, n'ont pas `randomUUID`. */
export function code(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map((o) => o.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
