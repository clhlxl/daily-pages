import { selectEntries } from './diary.js';
export const SLOT = '__DIARY_JSON_PAYLOAD__';

// Only a new reader shell and a whitelisted set of fields cross this boundary.
export function jsonForPage(value) {
  return JSON.stringify(value).replaceAll('<','\\u003c').replaceAll('>','\\u003e')
    .replaceAll('&','\\u0026').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
}

export function edition(shell, entries, ids, resolveTheme) {
  const pages = selectEntries(entries,ids).map(item => ({
    ...item, theme: resolveTheme(item.theme)
  }));
  return shell.replace(SLOT, () => jsonForPage(pages));
}
