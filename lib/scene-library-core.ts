/** The scene library as the app shows it: built from the studio's Drive folder, without anything that leads to Drive. */
export interface LibraryScene {
  id: string;
  title: string;
  /** the folder directly under the library ("אישה וגבר"); '' for a file that is not in one */
  category: string;
  /** the folders under the category ("כולי קנאה"), outermost first */
  folders: string[];
  /** the name the file is downloaded under */
  fileName: string;
}
export interface SceneLibrary {
  /** the categories that have scenes, in Hebrew order */
  categories: string[];
  scenes: LibraryScene[];
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();
const EXTENSION = /\.(docx?|pdf|odt|rtf|txt|html?|jpe?g|png|webp)$/i;
export const sceneTitle = (fileName: string) => tidy(fileName.replace(EXTENSION, '')) || tidy(fileName);

export function buildLibrary(files: { id: string; name: string; path: string[]; fileName: string }[]): SceneLibrary {
  const he = new Intl.Collator('he', { numeric: true });
  const scenes = files
    .map((f) => {
      const [category = '', ...folders] = f.path.map(tidy);
      return { id: f.id, title: sceneTitle(f.name), category, folders, fileName: f.fileName };
    })
    .sort((a, b) => he.compare(a.category, b.category) || he.compare(a.folders.join(' '), b.folders.join(' ')) || he.compare(a.title, b.title));
  return { categories: [...new Set(scenes.map((s) => s.category).filter(Boolean))], scenes };
}

/** Same letters whatever the quote marks, dashes, vowel marks and capitals. */
const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g, '')
    .replace(/['"`׳״‘’“”]/g, '')
    .replace(/[-–—־_.,:/()]+/g, ' ');

/** Scenes of a category ('' for all) where every word of the search is in the title or in a folder's name. */
export function findScenes(library: SceneLibrary, category: string, search: string): LibraryScene[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  return library.scenes.filter((s) => {
    if (category && s.category !== category) return false;
    const text = plain([s.title, s.category, ...s.folders].join(' '));
    return words.every((w) => text.includes(w));
  });
}
