import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { unpack, renderVolume } from './src/core/github.js';
import { jsonForPage, SLOT } from './src/core/publish.js';
import { registry } from './src/core/themes.js';
const { buildSync }=createRequire(import.meta.url)('esbuild');
const root=fileURLToPath(new URL('.',import.meta.url));
const read=name=>readFileSync(root+'src/'+name,'utf8');
const files=readdirSync(root+'src/themes',{withFileTypes:true}).filter(f=>f.isDirectory());
const themes=files.sort((a,b)=>a.name.localeCompare(b.name)).map(dir=>{
  const part=file=>read('themes/'+dir.name+'/'+file);
  const meta=JSON.parse(part('theme.json'));
  if(meta.id!==dir.name||!/^[-a-z0-9]+$/.test(meta.id))throw Error('主题目录与 id 不一致');
  for(const key of ['name','paper','ink','accent','dim','surface','outside'])if(!meta[key])throw Error('主题缺少 '+key);
  return {...meta,css:part('style.css'),logo:part('brand.svg'),date:part('date.html')};
});
const config=JSON.parse(read('settings.json'));
const first=registry(themes,config.defaultTheme).resolve();
themes.splice(themes.indexOf(first),1);
themes.unshift(first);
function data(id,value){return '<script type="application/json" id="'+id+'">'+jsonForPage(value)+'</script>'}
function bundle(entry){
  return buildSync({absWorkingDir:root,entryPoints:['src/'+entry+'.js'],bundle:true,write:false,format:'iife',target:'es2020',charset:'utf8',legalComments:'none'}).outputFiles[0].text;
}
function page(author,readerSource=''){
  const tools=author?read('ui/tools.html'):'';
  const body=read('ui/reader.html').replace('<!--AUTHOR_TOOLS-->',()=>tools);
  const extra=author ? data('shell',readerSource) : data('volume',SLOT).replace('"'+SLOT+'"',SLOT);
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="${first.paper}">
<title>写给你</title>
<style>${read('ui/shared.css')}${author?read('ui/editor.css'):''}</style>
<style id="skin"></style>
</head>
<body>
${author?read('ui/editor.html'):''}
${body}
${data('themes',themes)}
${extra}
<script>${bundle(author?'write':'read')}</script>
</body>
</html>\n`;
}
const shell=page(false);
if(shell.split(SLOT).length!==2)throw Error('阅读模板的数据位置不唯一');
const old=existsSync(root+'index.html')?readFileSync(root+'index.html','utf8'):null;
const existing=old===null?null:unpack(old);
const firstRun=old===null||(!existing.length&&old.includes('"sample":true'));
const initial=shell.replace(SLOT,()=>jsonForPage(JSON.parse(read('examples.json')).map(e=>({...e,sample:true}))));
writeFileSync(root+'index.html',firstRun?initial:renderVolume(shell,existing));
writeFileSync(root+'writer.html',page(true,shell));
console.log('已构建 writer.html、index.html。已安装主题',themes.map(t=>t.name));
