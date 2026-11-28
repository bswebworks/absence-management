/**
 * Runtime settings, read from src/assets/app-config.json before the app starts.
 * That file is git-ignored because it holds this app's API key: copy app-config.example.json to create it.
 */
export interface AppConfig {
  apiBase: string;   // htmlBuilder-api, e.g. http://localhost:8000/api/
  appKey: string;    // sent as the X-App-Key header
  viewerUrl: string; // where the <approval-viewer> micro-frontend is served (main.js)
  error: string;     // shown as a banner when the file is missing or incomplete
}

export const CONFIG: AppConfig = { apiBase: 'http://localhost:8000/api/', appKey: '', viewerUrl: 'http://localhost:4203/', error: '' };

export async function loadConfig(): Promise<void> {
  try {
    const r = await fetch('assets/app-config.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const c = await r.json();
    if (c.apiBase) CONFIG.apiBase = String(c.apiBase).endsWith('/') ? c.apiBase : c.apiBase + '/';
    CONFIG.appKey = c.appKey || '';
    if (c.viewerUrl) CONFIG.viewerUrl = String(c.viewerUrl).endsWith('/') ? c.viewerUrl : c.viewerUrl + '/';
    if (!CONFIG.appKey || CONFIG.appKey.startsWith('paste ')) CONFIG.error = 'Set this app\'s API key ("appKey") in src/assets/app-config.json.';
  } catch {
    CONFIG.error = 'src/assets/app-config.json is missing. Copy app-config.example.json next to it and fill in this app\'s API key.';
  }
}
