import { github, merge, renderVolume, same, site, tokenLink } from '../core/github.js';
import { recall, remember } from '../core/device.js';
import { $, make, button, show, close, describe, readData, notify } from './shared.js';

const note=text=>make('p',text,'note');
function link(label,url){
  const el=make('a',label,'onlineLink');
  el.href=url;el.target='_blank';el.rel='noopener noreferrer';
  return el;
}
function group(...children){
  const div=make('div',null,'online');
  div.append(...children);
  return div;
}

export function publishing({skin,current,restore}){
  const download=$('publish');
  const allowed=location.href.split(/[?#]/)[0]===site+'writer.html'&&window.top===window.self;
  let client,busy=false;
  let saved=false;
  const ready=allowed?recall().then(token=>{
    if(token){client=github(token);saved=true}
  }).catch(()=>{}):Promise.resolve();

  function setup(item){
    const input=make('input',null,'token');
    input.type='password';input.autocomplete='off';input.placeholder='粘贴 GitHub 令牌';
    input.setAttribute('aria-label','GitHub 细粒度令牌');
    const check=make('input');check.type='checkbox';
    const label=make('label',null,'trust');
    label.append(check,'在这台私人设备上记住授权');
    const action=button(item?'连接并公开这一篇':'连接 GitHub',()=>{
      const token=input.value.trim();
      if(!token){input.focus();return}
      input.value='';
      run(async()=>{
        const candidate=github(token);
        const remote=await candidate.read();
        if(check.checked){
          try{await remember(token);saved=true}
          catch{throw Error('无法记住授权，请取消勾选后重新连接。')}
        }else if(saved){
          await remember('');saved=false;
        }
        client=candidate;
        if(item)await preview(remote,item);
        else manage(remote);
      },item);
    },'primary');
    show('连接 GitHub',group(
      link('去 GitHub 创建令牌 ↗',tokenLink),
      note('选择 Only select repositories，只勾选 clhlxl/daily-pages。确认 Contents 为 Read and write，点 Generate token，然后复制令牌。'),
      input,label,note('勾选后，同一浏览器内的 clhlxl.github.io 页面可使用授权。未勾选仅当前页面有效。'),
      ...(item?[describe(item),note('只公开这篇已保存的日记。任何人都能读到，撤回后 GitHub 历史仍可能保留原文。')]:[]),
      action
    ));
  }

  async function run(task,item){
    if(busy)return;
    busy=true;
    const panel=$('panel');
    $('dismiss').disabled=true;
    const lock=e=>{e.preventDefault();e.stopImmediatePropagation()};
    panel.addEventListener('cancel',lock);
    panel.addEventListener('click',lock,true);
    show('正在连接',note('正在读取 GitHub 上的阅读版…'));
    try{
      await task();
    }catch(error){
      if(error.status===401)client=null;
      const actions=group(note(error.message));
      if(!client||[403,404].includes(error.status)){
        actions.append(button('重新连接 GitHub',()=>setup(item)));
      }else{
        actions.append(button('查看已发布的日记',()=>start()));
      }
      if(client||saved)actions.append(button('断开 GitHub',disconnect));
      actions.append(button('返回',close,'primary'));
      show('操作未完成',actions);
    }finally{
      busy=false;
      $('dismiss').disabled=false;
      panel.removeEventListener('cancel',lock);
      panel.removeEventListener('click',lock,true);
    }
  }

  async function send(remote,item,remove=false){
    const list=merge(remote.pages,item,remove);
    const html=renderVolume(readData('shell'),list);
    show(remove?'正在撤回':'正在发布',note('正在提交阅读版，请稍候…'));
    const commit=await client.write(remote.sha,html);
    show(remove?'已提交撤回':'已提交发布',group(
      note('阅读版共 '+list.length+' 篇。GitHub Pages 更新需要一点时间，稍后刷新即可查看。'),
      link('打开阅读版 ↗',site+'?v='+commit.slice(0,10)),
      button('完成',close,'primary')
    ));
  }

  function preview(remote,source){
    const item={...source,theme:skin.themes.resolve(source.theme).id};
    const old=remote.pages.find(e=>e.id===item.id);
    if(same(old,item)){manage(remote,'这篇已是最新版本。');return}
    if(!old)return send(remote,item);
    show('更新已发布的日记',group(
      note('线上版本与本机不同。以下是将被替换的线上内容。'),
      describe(old),make('p',old.body,'excerpt'),note(old.sign),
      button('用本机这篇更新阅读版',()=>run(()=>send(remote,item),item),'primary'),
      button('取消',close)
    ));
  }

  function manage(remote,message=''){
    const list=make('ul');
    for(const item of remote.pages){
      const row=make('li');
      const pick=button(null,()=>{
        show('已发布的日记',group(describe(item),make('p',item.body,'excerpt'),note(item.sign),
          button('存到本机编辑',()=>restore(item),'primary'),
          button('撤回这一篇',()=>{
            if(confirm('从阅读版撤回这一篇？本机日记会保留，GitHub 提交历史仍可能包含原文。')){
              run(()=>send(remote,item,true));
            }
          },'danger'),button('返回列表',()=>manage(remote))));
      },'pick');
      pick.append(describe(item),make('span','›'));row.append(pick);list.append(row);
    }
    show('已发布 · '+remote.pages.length+' 篇',group(
      note(message||(remote.pages.length?'点开日记可存到本机或从阅读版撤回。':'还没有公开的日记。保存后点「公开发布」即可。')),
      list,link('打开阅读版 ↗',site),button('断开 GitHub',disconnect)
    ));
  }

  async function disconnect(){
    if(!confirm('清除此浏览器中的发布授权？以前发布的日记会保留。'))return;
    client=null;
    try{
      if(saved)await remember('');
      saved=false;close();notify('已断开 GitHub');
    }catch{show('清除失败',note('请在 GitHub 设置中撤销该令牌。'))}
  }

  async function start(item){
    if(!allowed){
      show('在正式写作页发布',note('本机页面仍可离线写作和导出。请在原站点连接 GitHub。'),link('打开正式写作页 ↗',site+'writer.html'));
      return;
    }
    await ready;
    if(!client){setup(item);return}
    run(async()=>{
      const remote=await client.read();
      if(item)await preview(remote,item);
      else manage(remote);
    },item);
  }

  function options(){
    show('发布与备份',group(
      button('已发布的日记',()=>start()),
      download,
      link('查看阅读版 ↗',site),
      button(client?'断开 GitHub':'连接 GitHub',()=>client?disconnect():start())
    ));
  }
  $('online').onclick=()=>start(current());
  $('options').onclick=options;
  return {options};
}
