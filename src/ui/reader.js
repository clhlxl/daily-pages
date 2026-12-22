import { $, button, make, describe, show, close, notify, decorate } from './shared.js';

export function reader({pages,storage,skin,edit}) {
  const view=$('reader');
  const hearts=storage.loadHearts();
  const current=()=>pages()[pos];
  let pos=0;
  function mark(){
    const saved=hearts.has(current().id);
    $('heart').setAttribute('aria-pressed',String(saved));
    $('heart').setAttribute('aria-label',saved?'取消收藏':'收藏这一页');
  }
  function render(index=pos) {
    const list=pages();
    if (!list.length) return;
    pos=(index+list.length)%list.length;
    const item=current();
    if(edit)$('online').hidden=!!item.sample;
    if(edit)$('new').classList.toggle('primary',!!item.sample);
    skin.apply(item.theme);
    skin.date($('entryDate'),item.date);
    for (const [name,value] of [['entryTitle',item.title],['entryBody',item.body],['entrySign',item.sign]]){
      $(name).textContent=value;
      $(name).hidden=!value;
    }
    mark();
    $('pageNumber').textContent=String(pos+1).padStart(2,'0');
    $('total').textContent=String(list.length).padStart(2,'0');
    $('prev').hidden=$('next').hidden=list.length<2;
    $('folio').setAttribute('aria-label','第 '+(pos+1)+' 页，共 '+list.length+' 页，打开目录');
  }
  function open(index=pos) {
    close();
    view.hidden=false;
    render(index);
    window.scrollTo(0,0);
  }
  function turn(delta) {
    if(view.hidden||$('panel').open||pages().length<2)return;
    open(pos+delta);
    if(window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) {
      $('entry').animate?.([{opacity:.7,transform:'translateX('+delta*13+'px)'},{opacity:1,transform:'none'}],
        {duration:210,easing:'cubic-bezier(.16,1,.3,1)'});
    }
  }
  function catalog(favorites=false) {
    const list=pages(), rows=make('ul'), tabs=make('nav',null,'tabs');
    for (const [label,value] of [['全部',false],['收藏',true]]) {
      const tab=button(label,()=>catalog(value));
      tab.setAttribute('aria-pressed',String(favorites===value));
      tabs.append(tab);
    }
    list.forEach((item,i)=>{
      if (favorites&&!hearts.has(item.id)) return;
      const row=make('li'), pick=button(null,()=>open(i),'pick');
      pick.append(describe(item));
      if(hearts.has(item.id)) decorate(pick,'heart');
      row.append(pick);
      if (edit) {
        const change=button(null,()=>edit(item));
        change.setAttribute('aria-label',item.sample?'用这篇作模板':'编辑这一页');
        decorate(change,'sign');
        row.append(change);
      }
      rows.append(row);
    });
    const info=make('p',!rows.children.length?'点页角书签上的爱心，即可收藏这一页。':
      list[0]?.sample?'以下为示例。保存第一篇日记后，示例会收起。':'','note');
    info.hidden=!info.textContent;
    show('日记簿',tabs,info,rows);
  }
  $('catalog').onclick=$('folio').onclick=()=>catalog();
  $('prev').onclick=()=>turn(-1);
  $('next').onclick=()=>turn(1);
  $('heart').onclick=()=>{
    const id=current().id;
    if(hearts.has(id)) hearts.delete(id);else hearts.add(id);
    mark();
    notify(storage.hearts(hearts)?(hearts.has(id)?'已收藏在本机':'已取消收藏'):'本次收藏更改仅在当前窗口生效');
  };
  let start;
  view.addEventListener('touchstart',e=>{
    start=e.touches.length===1 && !e.target.closest('button') ? e.touches[0]:null;
  },{passive:true});
  view.addEventListener('touchcancel',()=>start=null);
  view.addEventListener('touchend',e=>{
    if(!start)return;
    const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
    start=null;
    if(Math.abs(dx)>52&&Math.abs(dx)>Math.abs(dy)*1.8)turn(dx>0?-1:1);
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')turn(-1);
    if(e.key==='ArrowRight')turn(1);
  });
  return {open,catalog,current,render};
}
