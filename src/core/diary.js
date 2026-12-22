// The model knows only stable identifiers. Unknown identifiers survive round trips.
const legacyIds = ['night', 'flora', 'film', 'grid'];
export const themeId = value => Number.isInteger(value)
  ? legacyIds[value] ?? null
  : typeof value === 'string' && value ? value : null;

export function today(now = new Date()) {
  const pad = n => String(n).padStart(2, '0');
  return [now.getFullYear(), pad(now.getMonth()+1), pad(now.getDate())].join('-');
}

export function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const time = new Date(value+'T00:00:00Z');
  return Number.isFinite(+time) && time.toISOString().slice(0,10) === value;
}

export function fields(source = {}) {
  return {
    id: typeof source.id === 'string' && source.id ? source.id : null,
    date: source.date || today(),
    title: String(source.title ?? ''),
    body: String(source.body ?? ''),
    sign: String(source.sign ?? ''),
    theme: themeId(source.theme)
  };
}

export function errorFor(entry) {
  if (!entry.body.trim()) return '写下想说的话，再保存。';
  if (!validDay(entry.date)) return '请选择有效的日期。';
  if (entry.body.length > 1200) return '正文最多 1200 个字符。';
  if (entry.title.length > 32 || entry.sign.length > 14) return '标题最多 32 个字符，落款最多 14 个字符。';
  return '';
}

export function changed(base, next) {
  if (!base.id && ![next.title,next.body,next.sign].some(s => s.trim())) return false;
  return ['date','title','body','sign','theme'].some(key => next[key] !== base[key]);
}

export function put(entries, data, newId) {
  const item = fields(data);
  const error = errorFor(item);
  if (error) throw new Error(error);
  if (!item.id) item.id = newId();
  for (const key of ['title','body','sign']) item[key] = item[key].trim();
  const rest = entries.filter(e => e.id !== item.id);
  return [item, ...rest].sort((a,b) => b.date.localeCompare(a.date));
}

export function caption(entry) {
  return entry.title || entry.body.split('\n')[0] || '未命名日记';
}

export function selectEntries(entries, keys) {
  const selected = entries.filter(e => keys.has(e.id));
  if (!selected.length) throw new Error('请先选择要分享的日记。');
  return selected.map(fields);
}
