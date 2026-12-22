import { readerStorage } from './core/storage.js';
import { prepare, createSkin, readData } from './ui/shared.js';
import { reader } from './ui/reader.js';

prepare();
const pages=readData('volume');
const storage=readerStorage(()=>window.localStorage);
const skin=createSkin();
if(pages.length){
  reader({pages:()=>pages,storage,skin}).open();
}else{
  skin.apply();
  document.getElementById('reader').hidden=false;
  for(const node of document.querySelectorAll('#heart,#catalog,#entryDate,.pager'))node.hidden=true;
  document.getElementById('entryBody').textContent='这一页，留给下一封信。';
}
