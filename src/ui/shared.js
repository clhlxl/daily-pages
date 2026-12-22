import { registry } from '../core/themes.js';
import { caption } from '../core/diary.js';

export const $ = id => document.getElementById(id);
export const readData = id => JSON.parse($(id).textContent);
const icons = {
  book:'M12 5Q6 2 1.5 4V20Q7 18 12 21Q17 18 22.5 20V4Q17 2 12 5V21M5 8Q7 7.5 9 9M15 9Q17 7.5 19 8',
  heart:'M12 20C-7 8 6 -2 12 6C18 -2 31 8 12 20Z',
  prev:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',down:'M5 9L12 16L19 9',
  close:'M5 5L19 19M5 19L19 5',plus:'M12 4V20M4 12H20',
  export:'M8 9H4V21H20V9H16M12 15V2M8 6L12 2L16 6',
  title:'M2 7V4H16V7M9 4V20M6 20H12M14 11H22M18 11V20M16 20H20',
  sign:'M4 15L16 3Q18 1 20 3Q22 5 20 7L8 19L3 20ZM14 5L18 9M12 21H22',
  more:'M4 12h.01 M12 12h.01 M20 12h.01'
};
export function decorate(el, name) {
  el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+(name==='more'?3.6:1.6)+'"><path d="'+icons[name]+'"/></svg>');
}
export function make(tag, text, cls) {
  const el=document.createElement(tag);
  if (text != null) el.textContent=text;
  if (cls) el.className=cls;
  return el;
}
export function button(text,action,cls) {
  const btn=make('button',text,cls);
  btn.type='button';
  btn.onclick=action;
  return btn;
}
export function describe(item) {
  const row=make('span',null,'summary');
  row.append(make('span',caption(item)),make('small',item.date));
  return row;
}
export function close() { if ($('panel').open) $('panel').close(); }
export function show(title,...nodes) {
  const panel=$('panel');
  $('panelTitle').textContent=title;
  $('content').replaceChildren(...nodes);
  if (!panel.open) panel.showModal();
  panel.scrollTop=0;
}
let timer;
export function notify(message) {
  const el=$('toast');
  clearTimeout(timer);
  el.textContent=message;
  el.hidden=false;
  timer=setTimeout(()=>{el.hidden=true},2300);
}
export function prepare() {
  document.querySelectorAll('[data-icon]').forEach(el=>decorate(el,el.dataset.icon));
  $('dismiss').onclick=close;
  $('panel').onclick=e=>{
    if(e.target===$('panel') && e.clientY<$('panel').getBoundingClientRect().top) close();
  };
}

// Only trusted, build-time theme assets enter innerHTML. Diary text always uses textContent.
export function createSkin(preference) {
  const themes=registry(readData('themes'),preference);
  let mounted;
  function apply(id) {
    const t=themes.resolve(id);
    if (t===mounted) return;
    mounted=t;
    const root=document.documentElement;
    root.dataset.theme=t.id;
    for (const name of ['ink','paper','accent','dim','surface','outside']) root.style.setProperty('--'+name,t[name]);
    root.style.colorScheme=t.scheme||'light';
    document.querySelector('meta[name=theme-color]').content=t.paper;
    document.title='写给你 · '+t.name;
    $('skin').textContent=t.css;
    document.querySelectorAll('[data-logo]').forEach(el=>el.innerHTML=t.logo);
  }
  function date(el, value) {
    const [year,month,day]=value.split('-');
    const weekday='星期'+'日一二三四五六'[new Date(value+'T12:00:00').getDay()];
    el.innerHTML=mounted.date;
    el.setAttribute('aria-label',value+' '+weekday);
    if (el.tagName==='TIME') el.dateTime=value;
    el.querySelectorAll('[data-field]').forEach(span=>{
      span.textContent=({year,month,day,weekday})[span.dataset.field]||'';
    });
  }
  return {themes,apply,date};
}
