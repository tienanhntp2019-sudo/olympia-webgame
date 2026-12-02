import {randomInt} from 'node:crypto';
import {makeDeck,normalizeAnswer} from './questions.js';
import { mediaKind } from './media-types.js';
const empty=()=>({warmup:[],speed:[],finish:[],tie:[],puzzles:[]});
const signature=q=>normalizeAnswer(q[0])+(q[3]?'|'+q[3]:'');
const distinct=list=>[...new Map(list.map(q=>[signature(q),q])).values()];
export function mergeBanks(entries){
  const result=empty();
  for(const e of entries){for(const key of Object.keys(result))result[key].push(...(e.bank[key]??[]));}
  for(const k of ['warmup','speed','finish','tie'])result[k]=distinct(result[k].filter(q=>q[1].length));
  result.puzzles=[...new Map(result.puzzles.filter(p=>p.rows.every(q=>q[1].length)&&p.center[1].length).map(p=>[p.rows.map(signature).join('|')+'|'+signature(p.center),p])).values()];
  return result;
}
export function counts(bank){return {warmup:bank.warmup.length,puzzles:bank.puzzles.length,speed:bank.speed.filter(q=>!q[4]).length,video:bank.speed.filter(q=>q[4]&&(q[5]??mediaKind(q[3]))==='video').length,audio:bank.speed.filter(q=>q[4]&&(q[5]??mediaKind(q[3]))==='audio').length,finish20:bank.finish.filter(q=>q[2]===20).length,finish30:bank.finish.filter(q=>q[2]===30).length,tie:bank.tie?.length??0};}
export function ready(bank,{playerCount=4,rounds=[0,1,2,3]}={}){const c=counts(bank);return (!rounds.includes(0)||c.warmup>=6*playerCount+12)&&(!rounds.includes(1)||c.puzzles>=1)&&(!rounds.includes(2)||c.speed+c.video+c.audio>=4)&&(!rounds.includes(3)||c.finish20>=3*playerCount&&c.finish30>=3*playerCount);}
// Preserve entire puzzle; prevent duplicate question text across all rounds, including reserves.
export function selectDeck(bank,random=randomInt,settings={playerCount:4,rounds:[0,1,2,3]}){
  if(!ready(bank,settings))throw Error('Ngân hàng chưa đủ câu cho số người và vòng thi đã chọn.');
  for(let attempt=0;attempt<24;attempt++){
    const deck=makeDeck(random,bank,settings);
    if(settings.rounds.includes(3)&&[20,30].some(p=>deck.finish[p].length<3*settings.playerCount))continue;
    const all=[...deck.personal,...deck.shared,...(deck.puzzle?[...deck.puzzle.rows,deck.puzzle.center]:[]),...deck.speed,...deck.finish[20],...deck.finish[30]];
    const keys=all.map(q=>signature([q.text,q.accepted,q.points,q.media]));
    if(new Set(keys).size!==keys.length)continue;
    const used=new Set(keys);deck.tie=deck.tie.filter(q=>{const k=normalizeAnswer(q.text);if(used.has(k))return false;used.add(k);return true;});
    return deck;
  }
  throw Error('Không thể bốc đề không trùng. Hãy bổ sung câu hỏi khác nhau.');
}
export function deckMedia(deck){const p=deck.puzzle;return new Set([...deck.personal,...deck.shared,...(p?[...p.rows,p.center]:[]),...deck.speed,...deck.finish[20],...deck.finish[30],...deck.tie].map(q=>q.media).concat(p?.tiles??[],p?.board,p?.picture?Array.from({length:5},(_,i)=>p.picture+'-'+(i+1)+'.webp'):[]).filter(Boolean));}
export function createCatalog(drive,baseAssets,{clock=Date.now}={}){
  let cache=new Map(),snapshot=null,inflight=null;
  async function refresh(afterCurrent=false){
    if(inflight)return afterCurrent?inflight.then(()=>refresh()):inflight;
    inflight=(async()=>{
      const entries=await drive.catalog(),next=new Map(),errors=[];
      for(const f of entries){
        try{
          const old=cache.get(f.id);
          const item=old&&old.source.modifiedTime===f.modifiedTime&&old.category===f.category?old:{...await drive.importBank(f.id,baseAssets,f,true),category:f.category};
          next.set(f.id,item);
        }catch(e){errors.push({name:f.name,error:e.message});}
      }
      const all=[...next.values()],bank=mergeBanks(all),assets=new Map(baseAssets);
      for(const item of all)for(const [name,asset] of item.assets)assets.set(name,asset);
      const packs=all.filter(e=>e.category==='BoDe'&&(e.bank.fixed||ready(mergeBanks([e]))));
      snapshot={bank,assets,packs,errors,syncedAt:new Date(clock()).toISOString()};cache=next;return snapshot;
    })().finally(()=>{inflight=null;});return inflight;
  }
  function status(){return snapshot?{counts:counts(snapshot.bank),ready:ready(snapshot.bank),packs:snapshot.packs.map(e=>({id:e.source.id,name:e.source.name})),errors:snapshot.errors,syncedAt:snapshot.syncedAt}:{counts:counts(empty()),ready:false,packs:[],errors:[],syncedAt:null};}
  async function prepare(mode,id,lastId,settings={playerCount:4,rounds:[0,1,2,3]}){
    if(!snapshot)await refresh();const snap=snapshot;
    let bank=snap.bank,assets=snap.assets,name='Ngân hàng từng vòng',packId=null;
    if(mode==='pack'||mode==='manual'){
      const candidates=snap.packs.filter(e=>e.source.id!==lastId);const pool=candidates.length?candidates:snap.packs;
      const item=mode==='manual'?snap.packs.find(e=>e.source.id===id):pool.length?pool[randomInt(pool.length)]:null;
      if(!item)throw Error('Không có bộ đề hoàn chỉnh phù hợp.');bank=item.bank.fixed?item.bank:mergeBanks([item]);assets=new Map([...snap.assets,...item.assets]);name=item.source.name;packId=item.source.id;
    }
    const deck=bank.fixed?makeDeck(randomInt,bank,{...settings,fallbackBank:snap.bank}):selectDeck(bank,randomInt,settings),media=new Map();let total=0;
    for(const key of deckMedia(deck)){
      const ref=assets.get(key);if(!ref)continue;
      if(ref.driveId||ref.path){const limit=(bank.fixed?64:32)*1024*1024;if(total>=limit)throw Error('Media trận vượt giới hạn.');const data=await drive.hydrate(ref,limit-total);total+=data.body.length;media.set(key,data);}else media.set(key,ref);
    }
    return {deck,assets:media,name,packId,bytes:total};
  }
  return {refresh,status,prepare};
}
