/* Ordinary treasure artwork: M11 is the sole owner. Both authenticated accounts
   can read his cloud collection. Old browser items are imported only from M11. */
window.MoonTreasures=(()=>{
  let db, key, isRecipient=false, items=[], pending=[], chain=Promise.resolve();
  const valid=entry=>entry&&typeof entry.src==='string'&&/^r6-(coupon-(10|[0-9])|stamp-(1[0-5]|[0-9])|fortune-[0-3]|gift-[0-5]|cert-[0-5])[.]webp$/.test(entry.src)&&typeof entry.title==='string'&&entry.title.length>0;
  function tidy(entries){const map=new Map();for(const e of Array.isArray(entries)?entries:[]){if(valid(e))map.set(e.src,{src:e.src,title:e.title.slice(0,180),redeemed:e.redeemed===true});}return [...map.values()]}
  function local(){if(!isRecipient)return [];try{return tidy(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return []}}
  function cache(next){if(!isRecipient)return;try{localStorage.setItem(key,JSON.stringify(next))}catch{}}
  async function rpc(name,args){const {data,error}=await db.rpc(name,args);if(error||!data||typeof data.is_recipient!=='boolean'||!Array.isArray(data.items))throw error||Error('Collection unavailable');return data}
  function apply(data){if(data.is_recipient!==isRecipient)throw Error('Account changed');items=tidy(data.items);cache(items);return items;}
  async function sync(){
    if(isRecipient){const old=tidy([...local(),...pending]);if(old.length)await rpc('moon_m11_treasure_import',{p_items:old});}
    const data=await rpc('moon_m11_treasure_collection');const next=apply(data);pending=[];return next;
  }
  function queued(fn){const result=chain.then(fn);chain=result.catch(()=>{});return result}
  return {
    get isRecipient(){return isRecipient},get items(){return items},
    async init(client,userId){db=client;key='r6-'+userId;const data=await rpc('moon_m11_treasure_collection');isRecipient=data.is_recipient;items=tidy(data.items);return queued(sync)},
    refresh(){return queued(sync)},
    add(src,title){return queued(async()=>{if(!isRecipient)throw Error('Preview only');const entry={src,title,redeemed:false};if(!valid(entry))throw Error('Unknown treasure');if(items.some(v=>v.src===src))return items;pending=tidy([...pending,entry]);cache(tidy([...local(),...items,...pending]));return sync();})},
    redeem(src,redeemed){return queued(async()=>{if(!isRecipient)throw Error('Preview only');await rpc('moon_m11_treasure_redeem',{p_src:src,p_redeemed:!!redeemed});return sync();})}
  };
})();
