import { fields, errorFor, put } from './diary.js';
import { SLOT, jsonForPage } from './publish.js';

export const site='https://clhlxl.github.io/daily-pages/';
export const tokenLink='https://github.com/settings/personal-access-tokens/new?name=Daily+Pages&target_name=clhlxl&expires_in=90&contents=write';
const api='https://api.github.com/repos/clhlxl/daily-pages/contents/index.html';

export function unpack(html) {
  const match=html.match(/<script type="application\/json" id="volume">([^<]*)<\/script>/g);
  try {
    if(match?.length!==1)throw Error();
    const list=JSON.parse(match[0].slice(match[0].indexOf('>')+1,-9));
    if(!Array.isArray(list)||new Set(list.map(e=>e.id)).size!==list.length)throw Error();
    return list.map(e=>{
      if(typeof e.id!=='string'||!e.id||!e.date||typeof e.body!=='string'||errorFor(fields(e)))throw Error();
      return e;
    }).filter(e=>e.sample!==true).map(fields);
  }catch{throw Error('无法识别线上阅读版，已停止更新。请先备份并检查 index.html。')}
}

export function renderVolume(shell,entries){
  if(shell.split(SLOT).length!==2)throw Error('阅读模板不完整，请刷新写作页。');
  return shell.replace(SLOT,()=>jsonForPage(entries.map(fields)));
}

export function merge(entries,item,remove=false){
  if(!item?.id||item.sample)throw Error('请先保存自己的日记。');
  return remove?entries.filter(e=>e.id!==item.id):put(entries,item);
}

export const same=(a,b)=>JSON.stringify(a&&fields(a))===JSON.stringify(b&&fields(b));

function encode(text){
  const bytes=new TextEncoder().encode(text);
  if(bytes.length>1000000)throw Error('阅读版已接近单次读取上限，请先导出备份并分册。');
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}

export function github(token,request=globalThis.fetch){
  if(!/^github_pat_[a-zA-Z0-9_]+$/.test(token))throw Error('请输入以 github_pat_ 开头的细粒度令牌。');
  async function call(payload){
    const abort=new AbortController();
    const timer=setTimeout(()=>abort.abort(),25000);
    try{
      const response=await request(api+(payload?'':'?ref=main'),{
        method:payload?'PUT':'GET',signal:abort.signal,cache:'no-store',
        credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',
          ...(payload?{'Content-Type':'application/json'}:{})},
        body:payload?JSON.stringify(payload):undefined
      });
      if(!response.ok){
        const status=response.status;
        const message=({
          401:'令牌无效或已到期，请重新连接 GitHub。',
          403:'GitHub 拒绝访问。请检查 daily-pages 的 Contents 读写权限或稍后再试。',
          404:'无法访问 daily-pages，请检查授权的仓库和首页。',
          409:'阅读版刚被更新，请重新查看后再试。',
          422:'GitHub 未接受更改，请刷新后重试。'
        })[status]||'GitHub 暂时无法处理请求，请稍后再试。';
        throw Object.assign(Error(message),{status});
      }
      return await response.json();
    }catch(error){
      if(error.status)throw error;
      throw Error(payload?'未收到 GitHub 确认，请先查看已发布内容再重试。':'无法读取 GitHub，请检查网络后重试。');
    }finally{clearTimeout(timer)}
  }
  return {
    async read(){
      const file=await call();
      if(!file.sha||file.encoding!=='base64'||!file.content)throw Error('线上文件过大或不完整，已停止更新。');
      const html=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0)));
      return {sha:file.sha,pages:unpack(html)};
    },
    async write(sha,html){
      if(!sha)throw Error('缺少线上版本，请刷新后重试。');
      const result=await call({branch:'main',sha,message:'更新日记阅读版',content:encode(html)});
      if(!result.commit?.sha)throw Error('未能确认提交，请检查已发布内容。');
      return result.commit.sha;
    }
  };
}
