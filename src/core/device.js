// Optional device storage. Key and ciphertext stay on this origin. Any script
// running on the origin has the same access. Never use this on a shared device.
function vault(mode,action){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('daily-pages-github',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('auth');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('auth',mode);
      const result=action(tx.objectStore('auth'));
      tx.oncomplete=()=>{db.close();resolve(result.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}

export async function recall(){
  const data=await vault('readonly',store=>store.get('publisher'));
  if(!data)return '';
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.iv},data.key,data.blob);
  return new TextDecoder().decode(bytes);
}

export async function remember(token){
  if(!token)return vault('readwrite',store=>store.delete('publisher'));
  const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const blob=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(token));
  return vault('readwrite',store=>store.put({key,iv,blob},'publisher'));
}
