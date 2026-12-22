import { edition } from '../core/publish.js';
import { make, show, button, describe, readData } from './shared.js';

export function publish(pages,current,skin) {
  const list=make('ul'), bar=make('div',null,'actions');
  const note=make('p',(current.sample?'当前是示例日记。':'')+
    '勾选要公开的日记，下载后将 index.html 放进 GitHub Pages 发布目录。更新时请一并选上要保留的旧日记。','note');
  const ids=new Set([current.id]);
  const all=button('全选',()=>{
    const select=ids.size!==pages.length;
    ids.clear();
    list.querySelectorAll('input').forEach((box,i)=>{box.checked=select;if(select)ids.add(pages[i].id)});
    sync();
  });
  const download=button('',()=>{
    const result=edition(readData('shell'),pages,ids,id=>skin.themes.resolve(id).id);
    const url=URL.createObjectURL(new Blob([result],{type:'text/html;charset=utf-8'}));
    const a=make('a');
    a.href=url;a.download='index.html';
    document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    note.textContent='请先打开下载的文件检查，再替换网站首页。草稿和未勾选的日记没有导出。';
  },'primary');
  download.id='download';
  function sync() {
    all.textContent=ids.size===pages.length?'取消全选':'全选';
    download.disabled=!ids.size;
    download.textContent='下载 '+ids.size+' 篇';
  }
  for(const item of pages){
    const row=make('li'),label=make('label'),box=make('input');
    box.type='checkbox';box.checked=ids.has(item.id);
    box.onchange=()=>{if(box.checked)ids.add(item.id);else ids.delete(item.id);sync()};
    label.append(box,describe(item));row.append(label);list.append(row);
  }
  sync();
  bar.append(all,download);
  show('导出阅读版',note,list,bar);
}
