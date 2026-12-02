import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRows, headings } from '../server/bank.js';
import { makeDeck, normalizeAnswer, workbookRows } from '../server/questions.js';
import { expire, expiryAt, mediaEnded, newRoom, player, setReady, start, view } from '../server/game.js';
import { driveMediaId, mediaMime } from '../server/media-types.js';

test('fixed workbook keeps ordered questions, assorted media, and selectable Về đích packages',async()=>{
  const rows=workbookRows();
  const old=rows.slice(1);
  const keys=['khoi_dong','vcnv_hang','vcnv_trung_tam','vcnv_tu_khoa','tang_toc','ve_dich'];
  const counts=[36,4,1,1,4,12];
  const pack=[headings,['bo_de_co_dinh','Bộ kiểm thử']];
  for(const [i,key] of keys.entries()){
    pack.push(...old.filter(row=>row[0]===key).slice(0,counts[i]));
  }
  const speed=pack.findIndex(row=>row[0]==='tang_toc');
  pack[speed]=['tang_toc','Nghe và trả lời','+, ×, −',null,'https://example.com/cau.mp3?signature=1',17.5];
  pack[speed+1]=['tang_toc','Xem và trả lời','3',null,'https://example.com/cau.mp4/revision/latest',31.24];
  const first=pack.find(row=>row[0]==='khoi_dong');
  first[2]='';
  const assets=new Set(pack.flatMap(row=>[row[4],row[6]]).filter(source=>source&&!source.startsWith('https://')));
  const bank=await parseRows(pack,assets);
  const deck=makeDeck(n=>n-1,bank);
  assert.equal(deck.personal[0].text,first[1]);
  assert.deepEqual(deck.personal[0].accepted,[]);
  assert.equal(deck.speed[0].mediaType,'audio');
  assert.equal(deck.speed[0].videoMs,17500);
  assert.equal(deck.speed[0].accepted[0],normalizeAnswer('+x-'));
  assert.equal(deck.speed[1].mediaType,'video');
  assert.equal(deck.speed[1].videoMs,31240);
  assert.equal(deck.finish[20].length,12);
  assert.equal(deck.finish[30].length,12);
  assert.equal(mediaMime('https://example.com/image.webp/revision/latest?path-prefix=vi'),'image/webp');
  assert.equal(driveMediaId('https://drive.google.com/file/d/media00001/view'),'media00001');
});

test('audio is exposed as audio and plays for its full duration before the answer phase',()=>{
  const host=player('Host','s1');
  const room=newRoom('QABC',host,0);
  room.players.push(...[2,3,4].map(i=>player('Người '+i,'s'+i)));
  const deck=makeDeck(n=>n-1);
  Object.assign(deck.personal[0],{media:'voice.mp3',mediaType:'audio',videoMs:1900});
  start(room,0,deck);
  for(const p of room.players)setReady(room,p.id,view(room,p.id,0).answerKey,0);
  expire(room,room.deadline);
  assert.equal(view(room,host.id,room.started).question.media.type,'audio');
  expire(room,room.deadline);
  assert.equal(room.phase,'video');
  assert.equal(room.question.videoMs,1900);
  assert.equal(room.duration,21900);
  assert.ok(view(room,host.id,room.started).videoStartedAt>0);
  assert.equal(view(room,host.id,room.started).canAnswer,true);
  const key=view(room,host.id,room.started).answerKey;
  for(const p of room.players)mediaEnded(room,p.id,key,room.started+1900);
  assert.equal(room.phase,'answer');
  assert.equal(room.duration,10000);
});
