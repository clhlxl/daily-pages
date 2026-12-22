import { fields, validDay, themeId } from './diary.js';

const heartKeys = {hearts:'dearyou-hearts'};

// Keep the v1 keys and never rewrite on read. Protect unreadable or concurrently
// changed values instead of silently replacing another tab's copy.
function guarded(getStorage, keys) {
  const seen = new Map();
  const blocked = new Set();
  function read(key, decode, fallback) {
    try {
      const raw = getStorage().getItem(keys[key]);
      seen.set(key, raw);
      return raw === null ? fallback : decode(JSON.parse(raw));
    } catch {
      blocked.add(key);
      return fallback;
    }
  }
  function write(key, value) {
    if (blocked.has(key)) return false;
    try {
      const db = getStorage();
      if (seen.has(key) && db.getItem(keys[key]) !== seen.get(key)) {
        blocked.add(key);
        return false;
      }
      const raw = value === null ? null : JSON.stringify(value);
      if (raw === null) db.removeItem(keys[key]);
      else db.setItem(keys[key], raw);
      seen.set(key,raw);
      return true;
    } catch { return false; }
  }
  return {read,write,blocked};
}

function favorites({read,write}) {
  return {
    loadHearts: () => read('hearts', v => new Set(v), new Set()),
    hearts: ids => write('hearts',[...ids])
  };
}

export function readerStorage(getStorage) {
  return favorites(guarded(getStorage,heartKeys));
}

export function storageFor(getStorage) {
  const {read,write,blocked}=guarded(getStorage,{
    ...heartKeys, pages:'dearyou-vol-1', draft:'dearyou-draft', preference:'dearyou-default-theme'
  });
  function decodePage(data, draft = false) {
    if (!data || typeof data.body !== 'string' || (!draft && (!data.id || !validDay(data.date)))) {
      throw new Error('无法识别日记');
    }
    const entry = fields(data);
    if (!draft && !entry.id) throw new Error('缺少日记编号');
    return entry;
  }
  return {
    loadBook() {
      const pages = read('pages', list => {
        const result = list.map(v => decodePage(v));
        if (new Set(result.map(v=>v.id)).size !== result.length) throw new Error('重复编号');
        return result;
      }, []);
      const draft = read('draft', v => v && decodePage(v,true), null);
      return {pages,draft,unreadable:blocked.has('pages') || blocked.has('draft')};
    },
    pages: list => write('pages',list),
    draft: item => write('draft',item),
    ...favorites({read,write}),
    loadPreference: () => read('preference',themeId,null),
    preference: id => write('preference',id)
  };
}
