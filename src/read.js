import { readerStorage } from './core/storage.js';
import { prepare, createSkin, readData } from './ui/shared.js';
import { reader } from './ui/reader.js';

prepare();
const pages=readData('volume');
const storage=readerStorage(()=>window.localStorage);
reader({pages:()=>pages,storage,skin:createSkin()}).open();
