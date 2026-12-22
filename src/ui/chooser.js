import { $, show, close, make, button } from './shared.js';

// Leave the in-progress entry intact while previewing an installed theme.
export function chooseTheme({skin,current,update,store}) {
  const {themes}=skin;
  if (!themes.canSwitch) return;
  let choice=current().theme;
  const list=make('div',null,'choices');
  const bar=make('div',null,'actions');
  function preview(id){
    skin.apply(id);
    skin.date($('editDate'),current().date);
    [...list.children].forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.id===(id||''))));
  }
  function append(id,name){
    const opt=button(name,()=>{choice=id;preview(choice)});
    opt.dataset.id=id||'';
    list.append(opt);
  }
  append(null,'跟随默认 · '+themes.resolve(null).name);
  themes.all.forEach(t=>append(t.id,t.name));
  const note=make('p','预览后，点「用于这页」并保存日记。设为默认会更新所有跟随默认的日记。','note');
  bar.append(button('设为默认',()=>{
    const id=themes.resolve(choice).id;
    if (!store.preference(id)){note.textContent='无法保存默认主题，请检查浏览器存储。';return}
    themes.setDefault(id);close();
  }),button('用于这页',()=>{update(choice);close()},'primary'));
  show('主题',note,list,bar);
  preview(choice);
  $('panel').addEventListener('close',()=>preview(current().theme),{once:true});
}
