import test from 'node:test';
import assert from 'node:assert/strict';
import { merge, unpack, renderVolume, github, same } from '../src/core/github.js';
import { SLOT, jsonForPage } from '../src/core/publish.js';

const shell='<script type="application/json" id="volume">'+SLOT+'</script>';
const one={id:'a',date:'2026-12-22',theme:'grid',body:'晚安🌙',sign:'',title:''};
const two={...one,id:'b',date:'2026-12-23',body:'</script><img> $&'};
test('只合并当前一篇、保留旧文、同篇更新、单独撤回和空书',()=>{
  const list=merge([one],two);
  assert.deepEqual(list,[two,one]);
  const html=renderVolume(shell,list);
  assert(!html.includes('<img>'));
  assert.deepEqual(unpack(html),list);
  assert.deepEqual(merge(list,{...one,body:'再见'}),[two,{...one,body:'再见'}]);
  assert.deepEqual(merge(list,one,true),[two]);
  assert.deepEqual(unpack(renderVolume(shell,merge([one],one,true))),[]);
  assert(same(one,{...one,draft:'x'}));
});
test('只移除示例，拒绝错误格式和重复 id，过滤令牌等额外字段',()=>{
  assert.deepEqual(unpack(shell.replace(SLOT,()=>jsonForPage([{...one,sample:true},two]))),[two]);
  assert.throws(()=>unpack('网页已改变'));
  assert.throws(()=>unpack(renderVolume(shell,[one,one])));
  assert.throws(()=>merge([],{...one,sample:true}));
  assert(!renderVolume(shell,[{...one,token:'SECRET',draft:'SECRET'}]).includes('SECRET'));
});
test('只访问指定仓库，按最新 SHA 写入 UTF-8，冲突不重试',async()=>{
  const calls=[],html=renderVolume(shell,[two]);
  const mock=async(url,options)=>{
    calls.push({url,options});
    const json=options.method==='GET'?{sha:'old',encoding:'base64',content:Buffer.from(html).toString('base64')}:{commit:{sha:'new'}};
    return {ok:true,json:async()=>json};
  };
  const api=github('github_pat_TEST',mock);
  const remote=await api.read();
  assert.deepEqual(remote.pages,[two]);
  assert.equal(await api.write(remote.sha,html),'new');
  const {url,options}=calls[1];
  assert.equal(url,'https://api.github.com/repos/clhlxl/daily-pages/contents/index.html');
  assert.equal(options.method,'PUT');
  const body=JSON.parse(options.body);
  assert.equal(body.sha,'old');assert.equal(body.branch,'main');
  assert.equal(Buffer.from(body.content,'base64').toString(),html);
  assert(!html.includes('github_pat_TEST'));
  let count=0;
  const conflict=github('github_pat_TEST',async()=>{count++;return {ok:false,status:409}});
  await assert.rejects(conflict.write('old',html),/刚被更新/);
  assert.equal(count,1);
  await assert.rejects(api.write('old','文'.repeat(400000)),/上限/);
  assert.throws(()=>github('invalid'));
});
