import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { unpack } from '../src/core/github.js';
const { JSDOM }=createRequire(import.meta.url)('jsdom');

test('公开发布只传选中一篇，追加、更新、撤回及保留本机版本',async t=>{
  let html=readFileSync('index.html','utf8').replace(/(<script type="application\/json" id="volume">)[^<]*/,(_,tag)=>tag+'[]');
  let writes=0,failNext=false;
  const remote=async(url,opts)=>{
    if(opts.headers.Authorization==='Bearer github_pat_EXPIRED')return {ok:false,status:401};
    if(failNext){failNext=false;throw Error('offline')}
    assert.equal(opts.headers.Authorization,'Bearer github_pat_MOCK');
    if(opts.method==='GET'){
      return {ok:true,json:async()=>({sha:'v'+writes,encoding:'base64',content:Buffer.from(html).toString('base64')})};
    }
    assert.equal(opts.method,'PUT');
    const body=JSON.parse(opts.body);
    assert.equal(body.sha,'v'+writes);
    html=Buffer.from(body.content,'base64').toString();
    writes++;
    return {ok:true,json:async()=>({commit:{sha:'v'+writes}})};
  };
  const w=new JSDOM(readFileSync('writer.html','utf8'),{
    url:'https://clhlxl.github.io/daily-pages/writer.html',runScripts:'dangerously',
    beforeParse(w){
      Object.assign(w,{TextDecoder,TextEncoder,fetch:remote,scrollTo(){},confirm:()=>true});
      w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
      w.HTMLDialogElement.prototype.close=function(){this.open=false};
    }
  }).window;
  t.after(()=>w.close());
  const $=s=>w.document.getElementById(s);
  const click=id=>$(id).click();
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  function action(text){
    const b=[...$('content').querySelectorAll('button')].find(b=>b.textContent===text);
    assert.ok(b,text+' '+$('content').textContent);b.click();
  }
  function save(text){
    $('bodytext').value=text;
    $('bodytext').dispatchEvent(new w.Event('input',{bubbles:true}));click('save');
  }
  save('留给自己');click('new');save('第一封 🌙');
  click('online');await settle();
  $('content').querySelector('input[type=password]').value='github_pat_EXPIRED';
  action('连接并公开这一篇');await settle();
  assert.equal(writes,0);assert.match($('content').textContent,/已到期/);
  action('重新连接 GitHub');
  $('content').querySelector('input[type=password]').value='github_pat_MOCK';
  action('连接并公开这一篇');await settle();
  assert.equal(writes,1);assert.doesNotMatch(html,/留给自己|github_pat_MOCK|dearyou-draft/);
  assert.equal(unpack(html)[0].body,'第一封 🌙');
  action('完成');click('new');save('第二封');
  failNext=true;click('online');await settle();
  assert.equal(writes,1);assert.match($('content').textContent,/检查网络/);
  assert.doesNotMatch($('content').textContent,/重新连接/);
  action('返回');click('online');await settle();
  assert.deepEqual(unpack(html).map(e=>e.body),['第二封','第一封 🌙']);
  action('完成');click('modify');save('重写第二封');click('online');await settle();
  action('用本机这篇更新阅读版');await settle();
  assert.deepEqual(unpack(html).map(e=>e.body),['重写第二封','第一封 🌙']);
  action('完成');click('options');action('已发布的日记');await settle();
  $('content').querySelector('.pick').click();action('撤回这一篇');await settle();
  assert.deepEqual(unpack(html).map(e=>e.body),['第一封 🌙']);
  assert.match(w.localStorage.getItem('dearyou-vol-1'),/重写第二封/);
  assert(!JSON.stringify(w.localStorage).includes('github_pat_MOCK'));
});
