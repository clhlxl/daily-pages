import { storageFor } from './core/storage.js';
import { put } from './core/diary.js';
import { $, close, createSkin, notify, prepare } from './ui/shared.js';
import { reader } from './ui/reader.js';
import { editor } from './ui/editor.js';
import { publish } from './ui/export.js';
import { publishing } from './ui/online.js';
import { same } from './core/github.js';
import examples from './examples.json';

prepare();
const store=storageFor(()=>window.localStorage);
const book=store.loadBook();
const skin=createSkin(store.loadPreference());
const demo=examples.map(item=>({...item,sample:true}));
const pages=()=>book.pages.length?book.pages:demo;
const journal=reader({pages,storage:store,skin,edit:item=>writer.open(item)});
const writer=editor({
  book,skin,store,options:()=>online.options(),
  savePage(item){
    const id=item.id||globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
    book.pages=put(book.pages,item,()=>id);
    const ok=store.pages(book.pages);
    $('localWarning').hidden=ok;
    return {ok,index:book.pages.findIndex(it=>it.id===id)};
  },
  removePage(id){
    const next=book.pages.filter(item=>item.id!==id);
    if(!store.pages(next))return false;
    book.pages=next;
    return true;
  },
  browse(){journal.open();journal.catalog()},
  exit(i,message){journal.open(i);if(message)notify(message)}
});
$('modify').onclick=()=>writer.open(journal.current());
$('new').onclick=()=>writer.open();
$('publish').onclick=()=>publish(pages(),journal.current(),skin);
const online=publishing({skin,current:journal.current,restore(item){
  if(book.draft){alert('请先保存或处理当前草稿，再编辑线上日记。');return}
  const local=book.pages.find(e=>e.id===item.id);
  if(local&&!same(local,item)){
    if(!confirm('本机已有不同版本。打开本机版本进行编辑？不会覆盖本机内容。'))return;
  }
  if(!local){
    const list=put(book.pages,item);
    if(!store.pages(list)){alert('本机无法保存，请检查存储后再试。');return}
    book.pages=list;
  }
  close();writer.open(item);
}});
writer.open(null,false);
