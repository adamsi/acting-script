import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateKeyPairSync } from 'crypto';
import { forgetLibrary, getLibrary, openScene, readAccount } from '../lib/scene-library';
import { buildLibrary, findScenes } from '../lib/scene-library-core';

const FOLDER = 'application/vnd.google-apps.folder';
const DOC = 'application/vnd.google-apps.document';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const tree: Record<string, object[]> = {
  root: [
    { id: 'c1', name: 'אישה וגבר', mimeType: FOLDER },
    { id: 'c2', name: 'ריק', mimeType: FOLDER },
  ],
  c1: [
    { id: 'f1', name: 'חברים ', mimeType: FOLDER },
    { id: 's1', name: "קרמר נגד קרמר - טד וג'ואנה.docx", mimeType: DOCX },
    { id: 'v', name: 'סרטון.mp4', mimeType: 'video/mp4' },
  ],
  c2: [{ id: 'loop', name: 'קיצור', mimeType: 'application/vnd.google-apps.shortcut', shortcutDetails: { targetId: 'c1', targetMimeType: FOLDER } }],
  f1: [{ id: 's2', name: "פיבי וצ'נדלר", mimeType: DOC }],
};
const calls: string[] = [];

beforeEach(() => {
  forgetLibrary();
  calls.length = 0;
  vi.stubEnv('SCENES_FOLDER_ID', 'root');
  vi.stubEnv('GOOGLE_DRIVE_API_KEY', 'secret');
  vi.stubGlobal('fetch', async (input: string) => {
    const url = new URL(input);
    calls.push(input);
    const q = url.searchParams.get('q');
    if (!q) return new Response('file');
    return Response.json({ files: tree[q.split("'")[1]] ?? [] });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('scene library', () => {
  it('lists scenes with their category and folders, without empty categories or other files', async () => {
    const l = await getLibrary();
    expect(l.categories).toEqual(['אישה וגבר']);
    expect(l.scenes.map((s) => [s.id, s.title, s.category, s.folders])).toEqual([
      ['s1', "קרמר נגד קרמר - טד וג'ואנה", 'אישה וגבר', []],
      ['s2', "פיבי וצ'נדלר", 'אישה וגבר', ['חברים']],
    ]);
    expect(JSON.stringify(l)).not.toContain('google');
  });

  it('opens only files of the library, a Google Doc as Word, and never puts the key in the address', async () => {
    const f = await openScene('s2');
    expect(f).toMatchObject({ mimeType: DOCX, fileName: "פיבי וצ'נדלר.docx" });
    expect(calls.at(-1)).toContain('/files/s2/export?');
    expect(calls.join()).not.toContain('secret');
    await expect(openScene('someone-elses-file')).rejects.toMatchObject({ status: 404 });
  });

  it('follows the folder: a new scene appears a minute later, and a failure keeps the last list', async () => {
    vi.useFakeTimers();
    try {
      expect((await getLibrary()).scenes).toHaveLength(2);
      tree.f1.push({ id: 's3', name: 'רוס ורייצ׳ל', mimeType: DOC });
      expect((await getLibrary()).scenes).toHaveLength(2);
      vi.advanceTimersByTime(61_000);
      expect((await getLibrary()).scenes).toHaveLength(3);
      vi.advanceTimersByTime(61_000);
      vi.stubGlobal('fetch', async () => new Response('no', { status: 500 }));
      expect((await getLibrary()).scenes).toHaveLength(3);
    } finally {
      tree.f1.pop();
      vi.useRealTimers();
    }
  });

  it('says so when it is not connected', async () => {
    vi.stubEnv('GOOGLE_DRIVE_API_KEY', '');
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT', '');
    await expect(getLibrary()).rejects.toMatchObject({ code: 'library_off' });
  });

  it('reads a service account key pasted with the usual slips, and signs in with it', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
    const good = JSON.stringify({ type: 'service_account', client_email: 'a@b.iam.gserviceaccount.com', private_key: privateKey }, null, 2);
    const slips = [good, `\n${good}\n`, `'${good}'`, `"${good}"`, good.replace(/\\n/g, '\n'), good.replace(/\\n/g, '\\\\n'), good.replace(/"/g, '\\"')];
    for (const s of slips) expect(readAccount(s).private_key.trim()).toBe(privateKey.trim());

    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT', slips[4]);
    vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
      if (input.includes('oauth2')) return Response.json({ access_token: 'tok', expires_in: 3600 });
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok');
      return Response.json({ files: [] });
    });
    expect((await getLibrary()).scenes).toEqual([]);
  });

  it('says what is wrong with the connection', async () => {
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT', '"private_key_id": "abc",');
    await expect(getLibrary()).rejects.toMatchObject({ code: 'library_key_bad' });
    vi.stubEnv('GOOGLE_SERVICE_ACCOUNT', 'AIzaSomething');
    expect((await getLibrary()).scenes).toHaveLength(2);
    forgetLibrary();
    vi.stubGlobal('fetch', async () => new Response('{"reason":"accessNotConfigured"}', { status: 403 }));
    await expect(getLibrary()).rejects.toMatchObject({ code: 'library_api_off' });
  });

  it('searches by words in any order, ignoring quote marks', () => {
    const l = buildLibrary([
      { id: '1', name: 'פיבי וצ׳נדלר', path: ['אישה וגבר', 'חברים'], fileName: 'a' },
      { id: '2', name: 'רוס וג׳ואי', path: ['שני גברים', 'חברים'], fileName: 'b' },
    ]);
    expect(findScenes(l, '', "וצ'נדלר חברים").map((s) => s.id)).toEqual(['1']);
    expect(findScenes(l, 'שני גברים', 'חברים').map((s) => s.id)).toEqual(['2']);
    expect(findScenes(l, '', '')).toHaveLength(2);
  });
});
