import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { build } from 'vite';

/** Le Chrome ou Edge déjà installé sur le PC. La variable CHROME en indique un autre. */
export const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((c) => c && existsSync(c));
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
/** Le site construit (site/dist, ou un autre dossier), avec des réponses d'essai à la place du serveur et de la base. */
export async function servir(reponses: Record<string, unknown>, dossier = 'site/dist') {
  const recus: { methode: string; chemin: string; corps: string }[] = [];
  const s = createServer((q, r) => {
    const chemin = new URL(q.url ?? '/', 'http://x').pathname;
    if (chemin.startsWith('/api/')) { const recu = { methode: q.method ?? '', chemin, corps: '' }; recus.push(recu); q.on('data', (m) => { recu.corps += m; }); }
    if (chemin.startsWith('/api/')) { const v = reponses[chemin]; r.writeHead(v === undefined ? 404 : 200, { 'Content-Type': 'application/json' }).end(JSON.stringify(v ?? {})); return; }
    const voulu = join(dossier, chemin), fichier = !chemin.includes('..') && extname(chemin) && existsSync(voulu) ? voulu : join(dossier, 'index.html');
    r.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] ?? 'application/octet-stream' }).end(readFileSync(fichier));
  });
  await new Promise<void>((suite) => s.listen(0, '127.0.0.1', suite));
  return { adresse: `http://127.0.0.1:${(s.address() as AddressInfo).port}`, /** Tout ce que la page a demandé, dans l'ordre. */ recus, fermer: () => { s.closeAllConnections(); s.close(); } };
}

export interface Onglet { cmd: (methode: string, params?: object) => Promise<any>; lire: <T>(code: string) => Promise<T>; jusqua: (code: string) => Promise<void>; /** À la fin d'un essai : chaque fenêtre ouverte garde de la mémoire. */ fermer: () => Promise<void>; erreurs: string[]; /** Les numéros que Chrome donne à nos fichiers de notifications, après « ServiceWorker.enable ». */ numeros: Set<string>; attendre: typeof attendre }
/** Le site avec ses pages légales, même incomplètes : comme sur le PC de Fallou, dans un dossier à part. */
export async function construireApercu(): Promise<{ dossier: string; enlever: () => void }> {
  const dossier = mkdtempSync(join(tmpdir(), 'vl-apercu-'));
  await build({ root: 'site', configFile: 'site/vite.config.ts', mode: 'apercu', logLevel: 'error', build: { outDir: dossier, emptyOutDir: true } });
  return { dossier, enlever: () => rmSync(dossier, { recursive: true, force: true }) };
}

/** Un vrai navigateur, sans fenêtre et sans internet. */
export async function ouvrirNavigateur() {
  const dossier = mkdtempSync(join(tmpdir(), 'vl-ecran-'));
  const p = spawn(CHROME!, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dossier}`, '--no-first-run', '--disable-extensions', '--disable-gpu', '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let port = '';
  for (let i = 0; i < 100 && !port; i++) { await attendre(100); try { port = readFileSync(join(dossier, 'DevToolsActivePort'), 'utf8').split('\n')[0]!; } catch { /* il démarre */ } }
  // Une fenêtre pour chacun : un onglet en arrière-plan ne dessine plus rien.
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json() as { webSocketDebuggerUrl: string };
  const chef = new WebSocket(webSocketDebuggerUrl), fenetres = new Map<number, (id: string) => void>();
  await new Promise((r) => { chef.onopen = r; });
  chef.onmessage = (m) => { const d = JSON.parse(String(m.data)); fenetres.get(d.id)?.(d.result?.targetId); };
  let combien = 0;
  const onglet = async (largeur: number, hauteur: number): Promise<Onglet> => {
    const cible = await new Promise<string>((r) => { const id = ++combien; fenetres.set(id, r); chef.send(JSON.stringify({ id, method: 'Target.createTarget', params: { url: 'about:blank', newWindow: true } })); });
    const ws = new WebSocket(`ws://127.0.0.1:${port}/devtools/page/${cible}`), attentes = new Map<number, (d: any) => void>(), erreurs: string[] = [], numeros = new Set<string>();
    await new Promise((r) => { ws.onopen = r; });
    let n = 0;
    ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id) { attentes.get(d.id)?.(d); attentes.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') erreurs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); else if (d.method === 'ServiceWorker.workerRegistrationUpdated') for (const r of d.params.registrations) if (r.scopeURL.startsWith('http://127.0.0.1')) numeros.add(r.registrationId); };
    const cmd = (method: string, params: object = {}) => new Promise<any>((r, j) => { const id = ++n, fin = setTimeout(() => j(new Error(`${method} sans réponse`)), 30_000).unref(); attentes.set(id, (d) => { clearTimeout(fin); if (d.error) j(new Error(d.error.message)); else r(d.result); }); ws.send(JSON.stringify({ id, method, params })); });
    const lire = async <T>(expression: string): Promise<T> => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'erreur dans la page'); return r.result.value as T; };
    const jusqua = async (code: string) => { for (let i = 0; i < 100; i++) { if (await lire<boolean>(`Boolean(${code})`).catch(() => false)) return; await attendre(50); } throw new Error(`Attendu en vain : ${code}`); };
    await cmd('Page.enable'); await cmd('Runtime.enable');
    await cmd('Emulation.setDeviceMetricsOverride', { width: largeur, height: hauteur, deviceScaleFactor: 1, mobile: largeur < 760 });
    const fermer = async () => { ws.send(JSON.stringify({ id: ++n, method: 'Page.close' })); await attendre(50); };
    return { cmd, lire, jusqua, fermer, erreurs, numeros, attendre };
  };
  const fermer = async () => { const fini = new Promise((r) => p.once('exit', r)); p.kill(); await fini; for (let i = 0; i < 10; i++) { try { rmSync(dossier, { recursive: true, force: true }); return; } catch { await attendre(200); } } };
  /** Le fichier qui reçoit les notifications : il tourne à part de la page. Renvoie de quoi lui faire exécuter une ligne. */
  const travailleur = async (adresse: string): Promise<(code: string) => Promise<void>> => {
    const cible = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json() as { type: string; url: string; webSocketDebuggerUrl: string }[]).find((c) => c.type === 'service_worker' && c.url === adresse);
    if (!cible) throw new Error(`Rien ne tourne pour ${adresse}`);
    const ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = r; });
    return (expression) => new Promise((r, j) => { ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); if (d.id !== 1) return; ws.close(); const e = d.error?.message ?? d.result?.exceptionDetails?.exception?.description; if (e) j(new Error(e)); else r(); }; ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, userGesture: true } })); });
  };
  return { onglet, travailleur, fermer };
}
