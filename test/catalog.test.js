import test from 'node:test';
import assert from 'node:assert/strict';
import {createCatalog,mergeBanks,ready,selectDeck,counts} from '../server/catalog.js';
import {workbookRows,normalizeAnswer} from '../server/questions.js';
function fixture(){
 const data=workbookRows().slice(1),qs=k=>data.filter(r=>r[0]===k).map(r=>[r[1],r[2].split('|').map(s=>s.trim()),Number(r[3]||10),r[4]||undefined,Number(r[5]||0)*1000]);
 return {warmup:qs('khoi_dong'),speed:qs('tang_toc'),finish:qs('ve_dich'),puzzles:[{rows:qs('vcnv_hang'),center:qs('vcnv_trung_tam')[0],keyword:qs('vcnv_tu_khoa')[0][1],tiles:['rainbow-1.webp','rainbow-2.webp','rainbow-3.webp','rainbow-4.webp','rainbow-5.webp']}],tie:[['Câu phụ mẫu?',['Đúng'],10]]};
}
test('Gộp đề, loại câu trùng, bốc đúng số lượng và giữ nguyên cụm VCNV',()=>{
 const bank=fixture(),merged=mergeBanks([{bank},{bank}]);
 assert.deepEqual(counts(merged),counts(bank));assert.ok(ready(merged));
 for(let i=0;i<30;i++){
  const d=selectDeck(merged);assert.equal(d.personal.length,24);assert.equal(d.shared.length,12);assert.equal(d.speed.length,4);assert.equal(d.speed[3].videoMs,30000);assert.equal(d.finish[20].length,12);assert.equal(d.finish[30].length,12);assert.equal(d.tie.length,1);
  assert.deepEqual(d.puzzle.rows.map(q=>q.text),bank.puzzles[0].rows.map(q=>q[0]));
  const qs=[...d.personal,...d.shared,...d.puzzle.rows,d.puzzle.center,...d.speed,...d.finish[20],...d.finish[30]].map(q=>normalizeAnswer(q.text));assert.equal(qs.length,new Set(qs).size);
 }
});
test('Catalog cache, đề lỗi, chọn tay, random không lặp pack, snapshot và hydrate media theo trận',async()=>{
 let imports=0, downloads=0, fail=false;
 let entries=[{id:'pack00001',name:'A',category:'BoDe',modifiedTime:'1'},{id:'pack00002',name:'B',category:'BoDe',modifiedTime:'1'},{id:'bad00001',name:'bad',category:'VCNV',modifiedTime:'1'}];
 const asset={driveId:'media00001',type:'video/mp4',size:12};
 const drive={catalog:async()=>{if(fail)throw Error('offline');return entries;},importBank:async(id,_,entry)=>{imports++;if(id==='bad00001')throw Error('Invalid');const bank=fixture();bank.speed.filter(q=>q[4]>0).forEach(q=>q[3]='drive-media00001.mp4');return {bank,assets:new Map([['drive-media00001.mp4',asset]]),source:{id,name:entry.name,modifiedTime:entry.modifiedTime}}},hydrate:async()=>{downloads++;return {body:Buffer.from('demo'),type:'video/mp4'}}};
 const c=createCatalog(drive,new Map());await c.refresh();assert.equal(c.status().packs.length,2);assert.equal(c.status().errors.length,1);assert.equal(downloads,0);await c.refresh();assert.equal(imports,4);
 const a=await c.prepare('manual','pack00001');assert.equal(a.packId,'pack00001');assert.equal(downloads,1);const b=await c.prepare('pack',null,a.packId);assert.equal(b.packId,'pack00002');assert.notEqual(a.deck,b.deck);assert.equal(downloads,2);
 entries=entries.filter(e=>e.id!=='pack00001');await c.refresh();assert.equal(c.status().packs.length,1);assert.equal(a.deck.personal.length,24);fail=true;await assert.rejects(c.refresh(),/offline/);assert.equal(c.status().packs.length,1);
});
import {parseRows} from '../server/bank.js';
test('Mỗi thư mục chấp nhận file nhỏ đúng nhóm, không cần đủ đề hoàn chỉnh',async()=>{
 const all=workbookRows(),header=all[0],assets=new Set(all.slice(1).flatMap(r=>[r[4],r[6]]).filter(Boolean));
 const groups={KhoiDong:['khoi_dong'],VCNV:['vcnv_hang','vcnv_trung_tam','vcnv_tu_khoa'],TangToc:['tang_toc'],VeDich:['ve_dich']};
 const parts=[];for(const [cat,kinds] of Object.entries(groups))parts.push({bank:await parseRows([header,...all.slice(1).filter(r=>kinds.includes(r[0]))],assets,undefined,cat)});
 assert.ok(ready(mergeBanks(parts)));const first=all.find(r=>r[0]==='khoi_dong');
 assert.equal((await parseRows([header,first],assets,undefined,'KhoiDong')).warmup.length,1);
 await assert.rejects(parseRows([header,first],assets,undefined,'VeDich'),/Sai nhóm/);
 await assert.rejects(parseRows([header,first],assets),/Nhóm/);
 await assert.rejects(parseRows([header,all.find(r=>r[0]==='vcnv_hang')],assets,undefined,'VCNV'),/Nhóm/);
});
