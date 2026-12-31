import { createSign } from 'crypto';
import { HttpError } from './errors';
import { buildLibrary, type SceneLibrary } from './scene-library-core';

/*
 * The scene library is the studio's "סצינות 2027" folder on Google Drive. The server reads it, so users see
 * the scenes in the app and never the folder. Read only.
 *
 * Access, one of:
 * - GOOGLE_SERVICE_ACCOUNT: the JSON key of a service account the folder is shared with (as a viewer).
 *   The folder can then be private.
 * - GOOGLE_DRIVE_API_KEY: an API key. Works only while the folder is open to anyone with the link.
 */
const API = () => (process.env.GOOGLE_DRIVE_API_URL || 'https://www.googleapis.com/drive/v3').replace(/\/$/, '');
const ROOT = () => process.env.SCENES_FOLDER_ID || '1P3NUkdwQNmrHod9FpQcm0R50QFQ4gnc2';

const FOLDER = 'application/vnd.google-apps.folder';
const SHORTCUT = 'application/vnd.google-apps.shortcut';
const GOOGLE_DOC = 'application/vnd.google-apps.document';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
/** Files that are scenes; anything else in the folder (videos, sheets) is left out. */
const READABLE = new Set([GOOGLE_DOC, DOCX, 'application/msword', 'application/pdf', 'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/rtf', 'text/plain', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_DEPTH = 6;
/** New scenes in the folder are seen after at most this long. */
const KEEP_MS = 60_000;

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  shortcutDetails?: { targetId?: string; targetMimeType?: string };
}
interface Entry {
  mimeType: string;
  fileName: string;
}
interface Loaded {
  library: SceneLibrary;
  files: Map<string, Entry>;
}

interface Account {
  client_email: string;
  private_key: string;
}

/**
 * The service account's key as it was pasted into the settings. Forgives the usual slips: quotes around it,
 * real line breaks inside the private key, line breaks escaped twice. Never logged, not even in part.
 */
export function readAccount(pasted: string): Account {
  const text = pasted.replace(/^\uFEFF/, '').trim();
  const inner = text.replace(/^['"`]+(?=\s*\{)|(?<=\}\s*)['"`]+$/g, '');
  const attempts = [inner, inner.replace(/-----BEGIN[^"]*/g, (k) => k.replace(/\r?\n/g, '\\n')), inner.replace(/\\"/g, '"')];
  for (const a of attempts) {
    try {
      const o = JSON.parse(a) as Partial<Account>;
      if (o.client_email && o.private_key) return { client_email: o.client_email, private_key: o.private_key.replace(/\\n/g, '\n') };
    } catch {}
  }
  throw new HttpError(503, 'library_key_bad', 'The library key is not a complete service account key.');
}

let token: { value: string; until: number } | null = null;

async function serviceToken(json: string): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const account = readAccount(json);
  const url = 'https://oauth2.googleapis.com/token';
  const now = Math.floor(Date.now() / 1000);
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ iss: account.client_email, scope: 'https://www.googleapis.com/auth/drive.readonly', aud: url, iat: now, exp: now + 3600 })}`;
  let signature: string;
  try {
    signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url');
  } catch {
    throw new HttpError(503, 'library_key_bad', 'The private key in the library key is damaged.');
  }
  const res = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) {
    console.error('scene library: Google sign-in failed', res.status, (await res.text().catch(() => '')).slice(0, 300));
    throw new HttpError(502, 'library_signin', 'Google did not accept the library key.');
  }
  const body = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: body.access_token, until: Date.now() + (body.expires_in - 120) * 1000 };
  return token.value;
}

async function drive(path: string, params: Record<string, string>): Promise<Response> {
  const saved = process.env.GOOGLE_SERVICE_ACCOUNT?.trim();
  // an API key saved under the service account's name still works, while the folder is open by link
  const isApiKey = !!saved && /^['"]?(AIza|AQ\.)[\w.-]+['"]?$/.test(saved);
  const account = isApiKey ? undefined : saved;
  const key = isApiKey ? saved!.replace(/['"]/g, '') : process.env.GOOGLE_DRIVE_API_KEY?.trim();
  if (!account && !key) throw new HttpError(503, 'library_off', 'The scene library is not connected yet.');
  let res: Response;
  try {
    // The key goes in a header, so it is never part of an address that could be logged.
    const headers: Record<string, string> = account ? { Authorization: `Bearer ${await serviceToken(account)}` } : { 'X-Goog-Api-Key': key! };
    res = await fetch(`${API()}${path}?${new URLSearchParams({ supportsAllDrives: 'true', ...params })}`, { headers, cache: 'no-store' });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error('scene library: Drive could not be reached', e);
    throw new HttpError(502, 'library_failed', 'The scene library could not be read.');
  }
  if (!res.ok) {
    const answer = await res.text().catch(() => '');
    console.error('scene library: Drive answered', res.status, answer.slice(0, 500));
    if (/accessNotConfigured|SERVICE_DISABLED/.test(answer)) throw new HttpError(502, 'library_api_off', 'The Google Drive API is off in the project of the library key.');
    if (/API_KEY_INVALID|keyInvalid/.test(answer)) throw new HttpError(502, 'library_signin', 'Google did not accept the library key.');
    if (path === '/files' && res.status === 404) throw new HttpError(502, 'library_not_shared', 'The scenes folder is not shared with the library account.');
    throw new HttpError(502, 'library_failed', 'The scene library could not be read.');
  }
  return res;
}

async function children(folder: string): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let pageToken = '';
  do {
    const res = await drive('/files', {
      q: `'${folder}' in parents and trashed = false`,
      fields: 'nextPageToken,files(id,name,mimeType,shortcutDetails(targetId,targetMimeType))',
      pageSize: '1000',
      includeItemsFromAllDrives: 'true',
      ...(pageToken && { pageToken }),
    });
    const body = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string };
    out.push(...(body.files ?? []));
    pageToken = body.nextPageToken ?? '';
  } while (pageToken);
  return out;
}

async function load(): Promise<Loaded> {
  const files = new Map<string, Entry>();
  const found: Parameters<typeof buildLibrary>[0] = [];
  const seen = new Set([ROOT()]);
  let level: { id: string; path: string[] }[] = [{ id: ROOT(), path: [] }];
  for (let depth = 0; level.length && depth < MAX_DEPTH; depth++) {
    const next: typeof level = [];
    // a few folders at a time, to stay well under Drive's rate limit
    for (let i = 0; i < level.length; i += 8) {
      const batch = level.slice(i, i + 8);
      const lists = await Promise.all(batch.map((f) => children(f.id)));
      lists.forEach((list, n) => {
        for (const f of list) {
          const link = f.mimeType === SHORTCUT ? f.shortcutDetails : undefined;
          const id = link?.targetId ?? f.id;
          const mimeType = link?.targetMimeType ?? f.mimeType;
          if (seen.has(id)) continue;
          if (mimeType === FOLDER) next.push({ id, path: [...batch[n].path, f.name] });
          else if (READABLE.has(mimeType)) {
            const fileName = mimeType === GOOGLE_DOC && !/\.docx$/i.test(f.name) ? `${f.name.trim()}.docx` : f.name.trim();
            files.set(id, { mimeType, fileName });
            found.push({ id, name: f.name, path: batch[n].path, fileName });
          } else continue;
          seen.add(id);
        }
      });
    }
    level = next;
  }
  return { library: buildLibrary(found), files };
}

let kept: { at: number; value: Loaded } | null = null;
let loading: Promise<Loaded> | null = null;

/** The library, read again at most once a minute; when Drive fails, the last good list is shown. */
async function current(): Promise<Loaded> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.value;
  loading ??= load()
    .then((value) => {
      kept = { at: Date.now(), value };
      return value;
    })
    .finally(() => (loading = null));
  try {
    return await loading;
  } catch (e) {
    if (kept) return kept.value;
    throw e;
  }
}

export const getLibrary = async (): Promise<SceneLibrary> => (await current()).library;

/** The file of one scene. Only files that are in the library can be asked for. A Google Doc comes as Word. */
export async function openScene(id: string): Promise<{ body: ReadableStream | null; mimeType: string; fileName: string }> {
  const entry = (await current()).files.get(id);
  if (!entry) throw new HttpError(404, 'scene_not_found', 'This scene is not in the library.');
  const path = `/files/${encodeURIComponent(id)}`;
  const doc = entry.mimeType === GOOGLE_DOC;
  const res = doc ? await drive(`${path}/export`, { mimeType: DOCX }) : await drive(path, { alt: 'media' });
  return { body: res.body, mimeType: doc ? DOCX : entry.mimeType, fileName: entry.fileName };
}

/** For tests. */
export const forgetLibrary = () => {
  kept = null;
  token = null;
};
