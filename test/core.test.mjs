import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {fields, put, today, validDay, caption, changed, errorFor} from '../src/core/diary.js';
import {storageFor} from '../src/core/storage.js';
import {registry} from '../src/core/themes.js';
import {edition,SLOT} from '../src/core/publish.js';
const data = {date:'2026-12-22',id:'a',body:'第一行\n第二行',title:'',sign:'',theme:null};
function memory(preset={}){
  const map=new Map(Object.entries(preset));
  const db={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  return {map,store:storageFor(()=>db)};
}
test('本地日期与合法日历日',()=>{
  assert.equal(today(new Date(2026,0,1,0,1)),'2026-01-01');
  assert(validDay('2024-02-29'));assert(!validDay('2026-02-29'));
  assert(!validDay('2026-12-33'));assert(!validDay('0000-01-01'));
});
test('同日多篇、时间排序、修改不重复、没有标题时用首行',()=>{
  const old={...data,date:'2026-11-03'};
  const list=put(put([old],{...data,id:null},()=> 'b'),{...data,id:null},()=> 'c');
  assert.deepEqual(list.map(e=>e.id),['c','b','a']);
  const updated=put(list,{...data,id:'b',title:' 新标题 '});
  assert.equal(updated.length,3);assert.equal(updated[0].title,'新标题');
  assert.equal(caption(data),'第一行');
  assert.equal(list[1].title,'');
});
test('空正文、纯空白草稿与可选字段',()=>{
  assert(errorFor({...data,body:'  '}));assert(!errorFor(data));
  assert(!changed(fields(),fields({body:'  '})));
  assert(changed(fields(),fields({sign:'想你'})));
  assert.throws(()=>put([],{...data,body:'x'.repeat(1201)}));
});
test('旧版主题序号保留原有 ID，主题缺失时回退，不重写存储',()=>{
  const key='dearyou-vol-1';const old=JSON.stringify([0,1,2,3].map((v,i)=>({...data,id:String(i),theme:v})));
  const {store,map}=memory({[key]:old,'dearyou-draft':JSON.stringify({...data,theme:3})});
  const book=store.loadBook();
  assert.deepEqual(book.pages.map(e=>e.theme),['night','flora','film','grid']);
  assert.equal(book.draft.theme,'grid');assert.equal(map.get(key),old);
  const r=registry([{id:'grid'}]);assert(!r.canSwitch);assert.equal(r.resolve('night').id,'grid');
  assert.equal(book.pages[0].theme,'night');
});
test('默认主题和单篇主题可独立变化',()=>{
  const r=registry([{id:'a'},{id:'b'}],'a');
  assert(r.canSwitch);r.setDefault('b');assert.equal(r.resolve(null).id,'b');assert.equal(r.resolve('a').id,'a');
  assert.throws(()=>r.setDefault('missing'));assert.throws(()=>registry([{id:'a'},{id:'a'}]));
});
test('损坏的旧记录、并行写入、存储被禁用均不能覆盖原数据',()=>{
  const key='dearyou-vol-1';const broken=memory({[key]:'{'});
  assert(broken.store.loadBook().unreadable);assert(!broken.store.pages([]));assert.equal(broken.map.get(key),'{');
  const {map,store}=memory();store.loadBook();map.set(key,'[1]');assert(!store.pages([data]));assert.equal(map.get(key),'[1]');
  const off=storageFor(()=>{throw Error('disabled')});assert(off.loadBook().unreadable);assert(!off.draft(data));
});
test('导出只含选定条目，转义特殊字符，不携带自定义私有字段',()=>{
  const entries=[{...data,body:'</script>💛$&',privateNote:'不应导出'}, {...data,id:'b',title:'私密'}];
  const json=edition(SLOT,entries,new Set(['a']),()=> 'grid');
  assert.doesNotMatch(json,/<|私密|不应导出/);assert.equal(JSON.parse(json)[0].body,entries[0].body);
  assert.throws(()=>edition(SLOT,entries,new Set(),()=> 'grid'));
});
test('核心模块不引用 DOM、UI、特定主题目录',()=>{
  for(const file of readdirSync('src/core')){
    assert.doesNotMatch(readFileSync('src/core/'+file,'utf8'),/document\.|window\.|from ['"].*(?:ui|themes)\//);
  }
});
