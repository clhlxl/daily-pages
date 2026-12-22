import { fields, errorFor, changed, validDay, today } from '../core/diary.js';
import { $, show, close, make, button } from './shared.js';
import { chooseTheme } from './chooser.js';

export function editor({book,skin,store,savePage,removePage,browse,exit,options:openPublishing}) {
  const form=$('writer'), body=$('bodytext'), date=$('when');
  let base,theme,draftOK=true;
  function fit(){
    if(form.hidden)return;
    const vv=window.visualViewport;
    const h=Math.floor(vv?.height||window.innerHeight);
    form.style.setProperty('--visible',h+'px');
    form.style.setProperty('--lift',(vv?.offsetTop||0)+'px');
    form.classList.toggle('short',h<=510);
    form.classList.toggle('tiny',h<=300);
  }
  function problem(msg=''){
    $('error').textContent=msg;
    $('error').hidden=!msg;
  }
  function updateDate(){
    if(!validDay(date.value))date.value=base.date;
    skin.date($('editDate'),date.value);
  }
  function value(){
    return {id:base.id,date:date.value,title:$('heading').value,body:body.value,sign:$('signature').value,theme};
  }
  function status(){
    const len=body.value.length;
    $('hint').textContent=!draftOK?'未保存草稿':len>=1050?len+' / 1200':
      book.draft?'草稿已保存':len?len+' 字':'';
  }
  function persist(){
    const item=value();
    book.draft=changed(base,item)?item:null;
    draftOK=store.draft(book.draft);
    problem(draftOK?'':'无法保存草稿。请检查存储，或保存后导出。');
    status();
  }
  function reveal(input,toggle,visible){
    $(input).hidden=!visible;
    $(toggle).setAttribute('aria-pressed',String(visible));
  }
  function jump(input,toggle){
    const field=$(input);
    if(!field.hidden&&!field.value){reveal(input,toggle,false);body.focus();return}
    reveal(input,toggle,true);
    field.focus();field.setSelectionRange(field.value.length,field.value.length);
  }
  function clearDraft(){
    book.draft=null;
    return store.draft(null);
  }
  function open(source=null,focus=true){
    if(book.draft&&source&&source.id!==book.draft.id){
      const actions=make('div',null,'actions');
      actions.append(button('舍弃草稿',()=>{
        if(confirm('确定舍弃草稿？')){
          if(!clearDraft()){close();problem('无法移除旧草稿。');return}
          open(source);
        }
      }),button('继续写',()=>open(),'primary'));
      show('还有一页没写完',make('p',(book.draft.title||book.draft.body||book.draft.sign).slice(0,40)),actions);
      return;
    }
    const saved=book.pages.find(it=>it.id===(source?.id||book.draft?.id));
    base=fields(saved || (source?.sample?{...source,id:null,date:today()}:{}));
    const item=book.draft||base;
    close();$('reader').hidden=true;form.hidden=false;
    document.body.classList.add('writing');
    window.scrollTo(0,0);
    theme=item.theme;
    skin.apply(theme);
    date.value=item.date;
    updateDate();
    $('heading').value=item.title;body.value=item.body;$('signature').value=item.sign;
    reveal('heading','toggleTitle',!!item.title);
    reveal('signature','toggleSign',!!item.sign);
    problem(book.unreadable?'本机记录无法读取，不会覆盖旧数据。请保存后及时导出。':'');
    status();fit();
    if(focus){
      body.focus({preventScroll:true});
      body.setSelectionRange(body.value.length,body.value.length);
      body.scrollTop=body.scrollHeight;
    }else body.scrollTop=0;
  }
  function leave(){
    close();
    document.activeElement?.blur();
    form.hidden=true;
    document.body.classList.remove('writing');
    $('newLabel').textContent=book.draft?'继续写':'写一页';
  }
  function more(){
    const options=make('div',null,'choices');
    options.append(button('修改日期',()=>{
      close();
      try{date.showPicker()}catch{date.focus();date.click()}
    }));
    if (skin.themes.canSwitch) options.append(button('主题',()=>{
      // Reuse the same dialog so a previous close event cannot cancel a preview.
      chooseTheme({skin,current:value,store,update:id=>{theme=id;persist()}});
    }));
    options.append(button('发布与备份',openPublishing));
    options.append(button('放弃本次编辑',()=>{
      if(book.draft&&!confirm('确定放弃这次修改？'))return;
      if(book.draft&&!clearDraft()){close();problem('旧草稿未能清除。');return}
      leave();exit();
    }));
    if(base.id){
      const remove=button('删除这一页',()=>{
        if(!confirm('只删除本机日记？已公开的版本会保留，可在「发布与备份」中撤回。'))return;
        if(!removePage(base.id)){close();problem('删除失败，请刷新后重试。');return}
        clearDraft();leave();exit();
      },'danger');
      remove.id='remove';options.append(remove);
    }
    show('更多操作',options);
  }
  $('shelf').onclick=()=>{leave();browse()};
  $('toggleTitle').onclick=()=>jump('heading','toggleTitle');
  $('toggleSign').onclick=()=>jump('signature','toggleSign');
  $('more').onclick=more;
  body.onfocus=()=>body.placeholder='写下想说的话…';
  body.onblur=()=>body.placeholder='点这里，写下想说的话…';
  form.oninput=e=>{if(e.target===date)updateDate();persist()};
  date.onchange=()=>{updateDate();persist()};
  form.onkeydown=e=>{
    if($('panel').open||e.isComposing||e.keyCode===229)return;
    if(e.key==='Enter'&&e.target===$('heading')){e.preventDefault();body.focus()}
    else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();form.requestSubmit()}
    else if(e.key==='Escape'){e.preventDefault();leave();exit()}
  };
  form.onsubmit=e=>{
    e.preventDefault();updateDate();
    const item=value(),error=errorFor(item);
    if(error){problem(error);body.focus();return}
    const result=savePage(item);
    const cleared=result.ok?clearDraft():false;
    if (!result.ok)book.draft=null;
    leave();exit(result.index,result.ok?
      (cleared?'已保存到本机，未自动发布':'日记已保存，旧草稿未清除'):
      '仅保存在当前窗口，请立即导出');
  };
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',fit);
  window.addEventListener('resize',fit);
  return {open};
}
