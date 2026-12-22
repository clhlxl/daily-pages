import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const {JSDOM,VirtualConsole}=createRequire(import.meta.url)('jsdom');
const writer=readFileSync('writer.html','utf8');
const reader=readFileSync('index.html','utf8').replace(/(<script type="application\/json" id="volume">)[^<]*/,(_,tag)=>tag+readFileSync('src/examples.json','utf8'));
function fixture(page,choose) {
  return page.replace(/(<script type="application\/json" id="themes">)(.*?)(<\/script>)/,(_,start,json,end)=>{
    const grid=JSON.parse(json).find(t=>t.id==='grid');
    return start+JSON.stringify(choose(grid)).replaceAll('<','\\u003c')+end;
  });
}
const key='dearyou-vol-1',draftKey='dearyou-draft';
function run(t,html=writer,store={},width=390,height=844){
  const vc=new VirtualConsole(),errors=[];
  vc.on('jsdomError',err=>errors.push(err.message));
  let blob;
  const w=new JSDOM(html,{
    url:'https://example.test/journal/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,
    beforeParse(w){
      w.innerWidth=width;w.innerHeight=height;
      w.visualViewport=Object.assign(new w.EventTarget(),{height,offsetTop:0,width});
      w.scrollTo=()=>{};w.confirm=()=>true;
      w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
      w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'))};
      w.URL.createObjectURL=b=>{blob=b;return 'blob:journal'};
      w.HTMLAnchorElement.prototype.click=function(){assert.equal(this.download,'index.html')};
      Object.entries(store).forEach(([k,v])=>w.localStorage.setItem(k,v));
    }
  }).window;
  t.after(()=>{w.close();assert.deepEqual(errors,[])});
  const $=s=>w.document.getElementById(s);
  const click=s=>$(s).click();
  const type=(s,value)=>{$(s).value=value;$(s).dispatchEvent(new w.Event('input',{bubbles:true}))};
  const getFile=()=>new Promise((ok,fail)=>{
    const f=new w.FileReader();f.onload=()=>ok(f.result);f.onerror=fail;f.readAsText(blob);
  });
  return {w,$,click,type,getFile};
}
test('只装方格主题时，首屏只有一个正文，键盘缩放后仍有保存',t=>{
  const {w,$,click}=run(t,fixture(writer,grid=>[grid]));
  assert.deepEqual(JSON.parse($('themes').textContent).map(t=>t.id),['grid']);
  assert.equal(w.document.title,'写给你 · 一日一页');
  assert(!$('writer').hidden&&$('reader').hidden&&$('heading').hidden&&$('signature').hidden);
  assert.equal(w.document.querySelectorAll('textarea').length,1);
  click('save');assert(!$('error').hidden);assert.equal(w.document.activeElement,$('bodytext'));
  click('more');assert(!/主题/.test($('content').textContent));click('dismiss');
  for(const h of [568,430,280,844]){
    w.visualViewport.height=h;w.visualViewport.dispatchEvent(new w.Event('resize'));
    assert.equal($('writer').style.getPropertyValue('--visible'),h+'px');
    assert.equal($('writer').classList.contains('tiny'),h<=300);
    assert(!$('save').hidden);
  }
});
test('自动草稿跨刷新、旧笔记、落款、标题、日期、保存和删除',t=>{
  const {w,$,click,type}=run(t);
  type('bodytext','第一篇\n\n晚安');click('toggleTitle');type('heading','标题');
  click('toggleSign');type('signature','想你');type('when','2025-01-02');
  assert.match($('hint').textContent,/已保存/);
  const a=run(t,writer,{...w.localStorage});
  assert.equal(a.$('bodytext').value,'第一篇\n\n晚安');assert.equal(a.$('when').value,'2025-01-02');
  a.click('save');assert.equal(a.$('entrySign').textContent,'想你');assert.equal(a.$('entryTitle').textContent,'标题');
  assert(!a.w.localStorage.getItem(draftKey));a.click('modify');a.type('bodytext','被修改');a.click('save');
  assert.equal(JSON.parse(a.w.localStorage.getItem(key)).length,1);
  a.click('modify');a.click('more');a.w.confirm=()=>false;a.click('remove');assert(a.$('panel').open);
  a.w.confirm=()=>true;a.click('remove');assert.equal(a.w.localStorage.getItem(key),'[]');
});
test('空白写作页、旧版四种记录、草稿和收藏不被替换',t=>{
  const items=[0,1,2,3].map(i=>({id:String(i),date:'2026-12-01',theme:i,title:'',body:'兼容'+i,sign:''}));
  const initial={[key]:JSON.stringify(items),'dearyou-hearts':'["2"]',[draftKey]:JSON.stringify({...items[2],body:'未写完'})};
  const {w,$,click}=run(t,writer,initial);
  assert.equal($('bodytext').value,'未写完');click('shelf');
  $('content').querySelectorAll('.tabs button')[1].click();assert.equal($('content').querySelectorAll('li').length,1);
  $('content').querySelector('.pick').click();assert.equal($('entryBody').textContent,'兼容2');
  assert.equal(w.localStorage.getItem(key),initial[key]);click('new');click('save');
  assert.equal(JSON.parse(w.localStorage.getItem(key)).length,4);
});
test('只导出勾选的正文，无写作表单、示例、草稿及注入',async t=>{
  const {w,$,click,type,getFile}=run(t);
  type('bodytext','不公开的内容');click('save');click('new');
  const attack='</script><img onerror=alert(1)> $& 🌙';
  type('bodytext',attack);click('save');click('new');type('bodytext','草稿也保密');
  click('shelf');click('dismiss');click('publish');
  assert.equal($('download').textContent,'下载 1 篇');
  const checkbox=$('content').querySelector('input:checked');checkbox.click();assert($('download').disabled);checkbox.click();
  click('download');const file=await getFile();
  assert.doesNotMatch(file,/不公开的内容|草稿也保密|月亮替我见你|<form|dearyou-draft|dearyou-vol-1|<img onerror/);
  const v=run(t,file,{...w.localStorage});assert.equal(v.$('entryBody').textContent,attack);
  assert(!v.$('writer')&&!v.$('actions'));assert(v.$('next').hidden);assert.equal(v.$('themes').textContent.includes('grid'),true);
});
test('目录、收藏、按键与触摸翻页、长文',t=>{
  for(const width of [320,390,430]){
    const {w,$,click}=run(t,reader,{},width,800);
    click('next');assert.equal($('entryTitle').textContent,'慢一点回家');
    w.document.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowLeft'}));assert.equal($('pageNumber').textContent,'01');
    for(const [name,prop,x] of [['touchstart','touches',256],['touchend','changedTouches',60]]){
      const e=new w.Event(name,{bubbles:true});e[prop]=[{clientX:x,clientY:100}];$('entryBody').dispatchEvent(e);
    }
    assert.equal($('pageNumber').textContent,'02');click('heart');assert.equal($('heart').getAttribute('aria-pressed'),'true');
    click('catalog');assert.equal($('content').querySelectorAll('li').length,3);
  }
  const a=run(t);a.type('bodytext','想你'.repeat(600));a.click('save');assert.equal(a.$('entryBody').textContent.length,1200);
});
test('模拟注册另一个 ID，取消预览、单篇和默认选择互不丢字',t=>{
  // Reuse the same fixture in memory. No second visual theme in the project.
  const multi=fixture(writer,grid=>[grid,{...grid,id:'test',name:'测试'}]);
  const {w,$,click,type}=run(t,multi);
  const choose=()=>{click('more');[...$('content').querySelectorAll('button')].find(b=>b.textContent==='主题').click();$('content').querySelector('[data-id="test"]').click()};
  type('bodytext','选择主题不能丢掉文字');choose();assert.equal(w.document.documentElement.dataset.theme,'test');
  click('dismiss');assert.equal(w.document.documentElement.dataset.theme,'grid');
  choose();$('content').querySelector('.primary').click();click('save');
  assert.equal(JSON.parse(w.localStorage.getItem(key))[0].theme,'test');assert.equal($('entryBody').textContent,'选择主题不能丢掉文字');
  click('new');assert.equal(w.document.documentElement.dataset.theme,'grid');choose();$('content').querySelector('.actions button').click();
  assert.equal(w.localStorage.getItem('dearyou-default-theme'),'"test"');
});
test('浏览器存储损坏时警示并提供导出，不覆盖原记录',async t=>{
  const {w,$,click,type,getFile}=run(t,writer,{[key]:'{bad'});
  assert(!$('error').hidden);type('bodytext','这篇只在当前窗口');click('save');
  assert(!$('localWarning').hidden);assert.equal(w.localStorage.getItem(key),'{bad');
  click('publish');click('download');assert.match(await getFile(),/这篇只在当前窗口/);
});
test('离线产物无第三方资源，不向读者提供作者存储和编辑器',()=>{
  for(const page of [reader,writer]){
    assert.doesNotMatch(page,/<(?:link|img|script)\b[^>]*?\b(?:src|href)=|\bfetch\s*\(|@import\b/);
    assert.ok(page.includes('id="themes"'));
  }
  assert.doesNotMatch(reader,/dearyou-vol-1|dearyou-draft|<textarea/);
});
