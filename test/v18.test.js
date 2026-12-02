import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { answer,buzz,choosePackage,chooseRow,chooseStar,expire,expiryAt,hostNext,mediaEnded,mediaFor,newRoom,player,questionID,roomSettings,setReady,start,view } from '../server/game.js';
import { makeDeck,makeMediaTestDeck,mediaTestWorkbookRows } from '../server/questions.js';
import { parseRows } from '../server/bank.js';
import {mediaMime,matchesMediaSignature} from '../server/media-types.js';
function sim(n,mode,deck=null){
  const players=Array.from({length:n},(_,i)=>player('P'+i,'s'+i)),settings=roomSettings(n,mode),r=newRoom('ABCD',players[0],1000,settings);r.players=players;
  let now=1000;start(r,now,deck??makeMediaTestDeck(k=>k-1,settings));
  const act=(fn,i,...args)=>fn(r,players[i].id,questionID(r),...args,++now);
  const tick=()=>{now=expiryAt(r);assert.ok(now);assert.equal(expire(r,now),true);};
  const state=i=>view(r,players[i].id,now);
  const send=(i,text=r.question.answer,at=++now,key=state(i).submissionKey)=>answer(r,players[i].id,key,text,at);
  for(let i=0;i<n;i++)act(setReady,i);if([1,2].includes(r.round))act(hostNext,0);
  return {r,players,act,tick,state,send,get now(){return now}};
}
test('warmup: personal wrong or right, only one submission, immediate grade during reading or answer phase',()=>{
  const {r,players,tick,state,send}=sim(1,'warmup');tick();
  const old=state(0).submissionKey;
  send(0,'__wrong__');assert.equal(r.phase,'result');assert.equal(r.answers[players[0].id].correct,false);assert.equal(state(0).canAnswer,false);
  assert.throws(()=>send(0,r.question.answer,expiryAt(r)-1,old),/quyền|hết giờ/);assert.equal(players[0].score,0);
  tick();assert.equal(r.phase,'reading');assert.throws(()=>send(0,'old packet',r.started+1,old),/quyền|hết giờ/);
  tick();send(0);assert.equal(r.phase,'result');assert.equal(players[0].score,10);
});
test('warmup shared: wrong answer grades immediately and locks both players',()=>{
  const {r,players,tick,state,send,act}=sim(2,'warmup');let i=0;
  while(r.question?.kind!=='shared'&&i++<100){if(r.phase==='reading')send(r.players.findIndex(p=>p.id===r.target));else tick();}
  if(r.phase==='question-countdown')tick();act(buzz,0,'question');send(0,'__wrong__');assert.equal(r.phase,'result');assert.equal(r.answers[players[0].id].correct,false);assert.equal(r.deltas[players[0].id],-5);assert.ok(!state(0).canAnswer&&!state(1).canAnswer);
  assert.throws(()=>send(0),/quyền|hết giờ/);assert.throws(()=>send(1),/quyền|hết giờ/);
});
test('VCNV single board: each correct horizontal and center tile gets board image and mask; other tiles stay hidden',()=>{
  const {r,tick,state,send,act}=sim(4,'puzzle');
  for(const i of [2,0,3,1,4]){
    if(i<4)act(chooseRow,0,i);
    assert.equal(state(1).puzzle.pieces[i].media,null);
    send(0);while(['reading','video-countdown','video'].includes(r.phase))tick();assert.equal(r.phase,'answer');tick();assert.equal(r.phase,'puzzle-reveal');tick();
    assert.equal(r.phase,'result');const views=Array.from({length:4},(_,i)=>state(i));
    for(const v of views){const tile=v.puzzle.pieces[i];assert.equal(tile.status,'open');assert.equal(tile.fullImage,true);assert.equal(tile.media.type,'image');assert.equal(mediaFor(r,tile.media.src.split('/').at(-1)),'test-puzzle-board.webp');assert.equal(v.puzzle.board,null);for(const other of v.puzzle.pieces)if(other.status==='hidden')assert.equal(other.media,null);}
    if(i<4)act(hostNext,0);
  }
  assert.ok(state(3).puzzle.pieces.every(p=>p.status==='open'&&p.fullImage));
  act(hostNext,0);send(1,r.question.answer);tick();tick();assert.ok(state(2).puzzle.board);
});
test('VCNV wrong answer locks board tile; correct on another row opens only that row',()=>{
  const {r,tick,state,send,act}=sim(2,'puzzle');act(chooseRow,0,1);send(0,'__wrong__');tick();tick();tick();assert.equal(state(0).puzzle.pieces[1].status,'locked');assert.equal(state(0).puzzle.pieces[1].media,null);act(hostNext,0);act(chooseRow,0,0);send(1);tick();tick();tick();assert.equal(state(0).puzzle.pieces[0].status,'open');assert.equal(state(0).puzzle.pieces[1].status,'locked');assert.ok(state(0).puzzle.pieces[0].media);
});
test('VCNV legacy separate tile images still work',()=>{
  const settings=roomSettings(1,'puzzle'),d=makeDeck(k=>0,undefined,settings);const {r,tick,state,send,act}=sim(1,'puzzle',d);act(chooseRow,0,0);send(0);tick();tick();tick();const t=state(0).puzzle.pieces[0];assert.equal(t.status,'open');assert.equal(t.fullImage,false);assert.ok(t.media);assert.match(mediaFor(r,t.media.src.split('/').at(-1)),/-1\.webp$/);
});
test('speed question 4: video and answer timer start together, actual duration, early 0, no grace at end',()=>{
  const {r,players,tick,state,send,act}=sim(4,'speed');for(let i=0;i<3;i++){send(0);tick();tick();act(hostNext,0);}assert.equal(r.question.roundIndex,4);r.question.videoMs=31160;
  send(0);assert.equal(r.answers[players[0].id].elapsed,0);tick();assert.equal(r.phase,'video-countdown');send(1);assert.equal(r.answers[players[1].id].elapsed,0);tick();assert.equal(r.phase,'video');assert.equal(state(0).mediaConcurrent,true);assert.equal(state(0).mediaWaiting,false);assert.equal(r.duration,31160);assert.equal(r.deadline-r.started,31160);assert.equal(expiryAt(r),r.deadline);
  send(2,r.question.answer,r.started+1234);assert.equal(r.answers[players[2].id].elapsed,123);assert.equal(expire(r,r.deadline-1),false);send(3,r.question.answer,r.deadline-1);assert.equal(r.answers[players[3].id].elapsed,3115);
  assert.throws(()=>send(3,'late',r.deadline),/hết giờ/);assert.throws(()=>send(3,'late',r.deadline+1),/hết giờ/);assert.equal(expire(r,r.deadline),true);assert.equal(r.phase,'result');assert.equal(r.deadline,0);assert.equal(state(0).canAnswer,false);assert.equal(players[0].score,40+3*40);assert.equal(players[1].score,40);assert.equal(players[2].score,20);assert.equal(players[3].score,10);
});
test('speed: per-player video ended event locks that player; never creates post-video answer phase',()=>{
  const {r,players,tick,state,send}=sim(1,'speed-video');tick();tick();assert.equal(r.phase,'video');const end=r.deadline;mediaEnded(r,players[0].id,questionID(r),end-20);assert.equal(state(0).mediaDone,true);assert.equal(state(0).canAnswer,false);assert.throws(()=>send(0,r.question.answer,end-1),/quyền|hết giờ/);assert.equal(expire(r,end),true);assert.equal(r.phase,'result');
});
test('three practice options: selected media only, solo, video vs audio and finish clock after playback',()=>{
  for(const [mode,type] of [['finish-video','video'],['finish-audio','audio']]){
    const {r,players,tick,state,send,act}=sim(1,mode);assert.throws(()=>roomSettings(2,mode),/1 người/);for(const p of [20,30])assert.equal(r.deck.finish[p].length,3);assert.ok([...r.deck.finish[20],...r.deck.finish[30]].every(q=>q.mediaType===type));
    act(choosePackage,0,[20,30,20]);tick();for(let i=0;i<3;i++){act(chooseStar,0,false);tick();tick();tick();assert.equal(r.phase,'video');assert.equal(state(0).mediaWaiting,true);assert.equal(state(0).mediaConcurrent,false);send(0);assert.equal(r.answers[players[0].id].elapsed,0);mediaEnded(r,players[0].id,questionID(r),r.started+r.question.videoMs);assert.equal(r.phase,'answer');assert.equal(r.duration,i===1?20000:15000);assert.equal(state(0).canAnswer,true);tick();assert.equal(r.phase,'result');tick();}assert.equal(r.phase,'round-summary');
  }
});
test('media test workbook valid template; real MP4/MP3 assets match signature; four-player test packages available',async()=>{
  const rows=mediaTestWorkbookRows(),assets=new Map();for(const row of rows.slice(1))for(const name of [row[4],row[6]].filter(Boolean)){const bytes=await readFile(new URL('../server/media/'+name,import.meta.url));const type=mediaMime(name);assert.ok(matchesMediaSignature(type,bytes),name);assets.set(name,{type});}
  const bank=await parseRows(rows,assets);assert.ok(bank.fixed);assert.equal(bank.finish.filter(q=>q[5]==='video').length,6);assert.equal(bank.finish.filter(q=>q[5]==='audio').length,6);assert.equal(bank.puzzles[0].board,'test-puzzle-board.webp');assert.equal(bank.speed[3][4],30000);assert.equal(bank.speed[3][5],'video');const d=makeMediaTestDeck(k=>k-1,roomSettings(4,'all'));assert.equal(d.finish[20].length,12);assert.equal(d.finish[30].length,12);
});
