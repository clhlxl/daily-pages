import { storageFor } from './core/storage.js';
import { put } from './core/diary.js';
import { $, createSkin, notify, prepare } from './ui/shared.js';
import { reader } from './ui/reader.js';
import { editor } from './ui/editor.js';
import { publish } from './ui/export.js';
import examples from './examples.json';

prepare();
const store=storageFor(()=>window.localStorage);
const book=store.loadBook();
const skin=createSkin(store.loadPreference());
const demo=examples.map(item=>({...item,sample:true}));
const pages=()=>book.pages.length?book.pages:demo;
const journal=reader({pages,storage:store,skin,edit:item=>writer.open(item)});
const writer=editor({
  book,skin,store,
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
writer.open(null,false);
