import test from 'node:test';
import assert from 'node:assert/strict';
import { answer,buzz,choosePackage,chooseRow,chooseStar,expire,expiryAt,answerGraceMs,hostNext,mediaFor,newRoom,player,questionID,readingTime,setReady,start,view } from '../server/game.js';
import { makeDeck,normalizeAnswer } from '../server/questions.js';

const beginning=10000;
function simulation(){
  const players=['An','Bình','Chi','Dũng'].map((name,i)=>player(name,'socket-'+i));
  const r=newRoom('K7QP',players[0],beginning);
  r.players=players;
  let now=beginning;
  start(r,now);
  const call=(fn,who,...args)=>fn(r,players[who].id,questionID(r),...args,++now);
  const untilDeadline=()=>{
    assert.ok(r.deadline,'expected a deadline for '+r.phase);
    now=expiryAt(r);
    assert.equal(expire(r,now),true);
  };
  const ready=()=>{
    assert.equal(r.phase,'round-ready');
    for(let i=0;i<4;i++)call(setReady,i);
    if([1,2].includes(r.round)){
      assert.equal(r.phase,'round-ready');
      assert.throws(()=>call(hostNext,1),/chủ phòng/);
      call(hostNext,0);
    }
  };
  const send=(who,text=r.question.answer)=>call(answer,who,text);
  const snap=who=>view(r,players[who].id,now);
  const warm=()=>{
    ready();
    for(let i=0;i<24;i++){
      if(i%6===0){assert.equal(r.phase,'question-countdown');untilDeadline();}
      assert.equal(r.phase,'reading');
      assert.equal(r.target,players[Math.floor(i/6)].id);
      assert.equal(snap(Math.floor(i/6)).canAnswer,true);
      untilDeadline();
      assert.throws(()=>send((Math.floor(i/6)+1)%4),/quyền/);
      const oldKey=questionID(r);
      send(Math.floor(i/6),i===0?r.question.answer:'bỏ qua');
      assert.equal(r.phase,'result');
      assert.equal(r.duration,1000);
      assert.equal(snap(1).players[0].score,10);
      assert.equal(snap(1).players[Math.floor(i/6)].result.correct,i===0);
      assert.throws(()=>answer(r,players[Math.floor(i/6)].id,oldKey,'late',now),/quyền/);
      untilDeadline();
      if(i%6===5){
        assert.equal(r.phase,'warm-review');
        assert.equal(r.duration,15000);
        assert.equal(snap(0).warmReview.answers.length,i<24&&r.question.kind==='personal'?6:12);
        untilDeadline();
      }
    }
    for(let i=0;i<12;i++){
      if(i===0){assert.equal(r.phase,'question-countdown');untilDeadline();}
      assert.equal(r.phase,'reading');
      untilDeadline();
      assert.equal(r.phase,'shared-open');
      if(i===0){
        call(buzz,3,'question');
        assert.equal(r.duration,10000);
        assert.equal(snap(0).bell.id,players[3].id);
        assert.equal(snap(0).players[3].ringing,true);
        assert.throws(()=>call(buzz,2,'question'),/chuông/);
        send(3,'không rõ');
        assert.equal(r.players[3].score,0);
      }else untilDeadline();
      assert.equal(r.phase,'result');assert.equal(r.duration,1000);untilDeadline();
      if(i===11){
        assert.equal(r.phase,'warm-review');
        assert.equal(r.duration,15000);
        assert.equal(snap(0).warmReview.answers.length,i<24&&r.question.kind==='personal'?6:12);
        untilDeadline();
      }
    }
    assert.equal(r.phase,'round-summary');
    assert.equal(snap(0).players[0].roundDelta,10);
    untilDeadline();
    assert.equal(r.round,1);
  };
  return {r,players,call,ready,warm,send,snap,untilDeadline,get now(){return now}};
}

test('seed bank, text reading, and numeric answer distinctions',async()=>{
  const deck=makeDeck(()=>0);
  assert.equal(deck.personal.length,24);
  assert.equal(deck.shared.length,12);
  assert.equal(deck.puzzle.rows.length,4);
  assert.deepEqual(deck.speed.map(q=>q.duration),[20000,20000,30000,30000]);
  assert.deepEqual(deck.speed.map(q=>q.videoMs),[0,0,0,30000]);
  assert.deepEqual([deck.finish[20].length,deck.finish[30].length],[12,12]);
  assert.equal(readingTime('Câu ngắn'),1500);
  assert.equal(readingTime('từ '.repeat(13)),2600);
  assert.equal(readingTime('từ '.repeat(20)),4000);
  assert.equal(readingTime(''),1500);
  assert.ok(deck.personal.every(q=>q.duration===10000));
  assert.ok(deck.shared.every(q=>q.duration===10000));
  assert.equal(readingTime('từ '.repeat(100)),10000);
  for(const [input,want] of [[' Đà   Nẵng  ','da nang'],['−6','-6'],['1,2','1.2'],['.6','0.6'],['1 / 4','1/4'],['N₂','n2'],['Ω','ohm'],['6.','6']]){
    assert.equal(normalizeAnswer(input),want);
  }

});

test('a complete match preserves round readiness, automatic scoring and host-only navigation',()=>{
  const sim=simulation(),{r,players,call,ready,warm,send,snap,untilDeadline}=sim;
  warm();
  ready();
  assert.equal(r.phase,'row-choice');
  assert.throws(()=>call(chooseRow,1,0),/chọn/);
  call(chooseRow,0,2);
  assert.equal(r.phase,'reading');
  untilDeadline();
  send(0);send(1);send(2);
  assert.equal(snap(3).players[0].result,null);

  const ringingKey=questionID(r);
  call(buzz,0,'keyword');
  buzz(r,players[1].id,ringingKey,'keyword',sim.now);
  assert.equal(r.holder,players[0].id);
  assert.throws(()=>send(1,'từ khóa'),/quyền/);
  send(0,'không rõ');untilDeadline();
  assert.equal(r.holder,players[1].id);
  assert.equal(snap(0).puzzle.eliminated,true);
  send(1,'không biết');untilDeadline();
  assert.equal(r.phase,'answer');
  assert.throws(()=>send(0),/quyền/);
  untilDeadline();
  assert.equal(r.phase,'puzzle-reveal');
  assert.equal(snap(3).players[2].revealedAnswer,r.question.answer);
  assert.equal(snap(3).players[2].result,null);
  assert.equal(snap(3).puzzle.pieces[2].status,'hidden');
  untilDeadline();
  assert.equal(snap(3).puzzle.pieces[2].status,'open');
  assert.equal(snap(3).players[2].delta,10);
  assert.equal(snap(0).players[0].score,10);
  assert.equal(r.deadline,0);
  assert.throws(()=>call(hostNext,2),/chủ phòng/);

  call(hostNext,0);
  call(chooseRow,0,0);
  untilDeadline();
  untilDeadline();
  untilDeadline();
  assert.equal(snap(2).question.answer,null);
  assert.equal(snap(2).puzzle.pieces[0].status,'locked');
  call(buzz,2,'keyword');
  send(2,r.deck.puzzle.keyword.answer);untilDeadline();
  assert.equal(r.puzzle.complete,true);
  assert.equal(r.players[2].score,60);
  call(hostNext,0);
  assert.equal(r.phase,'round-summary');
  untilDeadline();ready();

  for(let i=0;i<4;i++){
    const video=i===3;
    assert.equal(r.phase,'reading');
    assert.equal(r.duration,readingTime(r.question.text));
    assert.throws(()=>call(hostNext,0),/Chưa thể/);
    if(video){
      const asset=snap(0).question.media;
      assert.equal(asset.type,'video');
      assert.equal(mediaFor(r,asset.src.split('/').at(-1)),r.question.media);
      assert.equal(mediaFor(r,'no-token'),undefined);
    }
    assert.equal(snap(0).canAnswer,true);
    untilDeadline();
    if(video){assert.equal(r.phase,'video-countdown');untilDeadline();assert.equal(r.phase,'video');assert.equal(r.duration,30000);assert.equal(snap(0).mediaConcurrent,true);}
    assert.equal(r.phase,video?'video':'answer');
    assert.equal(snap(0).videoStartedAt,video?r.started:null);
    const t=r.started;
    send(0,'sai');send(3,'sai');
    answer(r,players[0].id,questionID(r),r.question.answer,t+150);
    answer(r,players[1].id,questionID(r),r.question.answer,t+154);
    answer(r,players[2].id,questionID(r),r.question.answer,t+240);
    untilDeadline();
    assert.deepEqual(r.players.map(p=>snap(0).players.find(s=>s.id===p.id).delta),[40,40,20,0]);
    assert.equal(r.deadline,0);
    call(hostNext,0);
  }
  assert.equal(r.phase,'round-summary');
  untilDeadline();ready();
  const seen=new Set();
  for(let turn=0;turn<4;turn++){
    assert.equal(r.phase,'package');
    const who=r.players.findIndex(p=>p.id===r.target);
    assert.ok(!seen.has(who));seen.add(who);
    call(choosePackage,who,[30,30,30]);
    assert.equal(r.phase,'package-reveal');
    assert.deepEqual(snap((who+1)%4).finish.pack,[30,30,30]);
    assert.equal(r.duration,3000);
    untilDeadline();
    for(let i=0;i<3;i++){
      if(i===0){assert.equal(r.phase,'star-choice');call(chooseStar,who,true);}
      assert.equal(snap(who).finish.star,i===0);
      assert.equal(r.phase,'question-countdown');
      untilDeadline();
      untilDeadline();assert.equal(r.duration,20000);
      if(turn===0&&i===0){
        const before=r.players[who].score;
        send(who,'không đúng');
        assert.equal(r.phase,'answer');
        assert.equal(snap((who+1)%4).players[who].result,null);
        assert.equal(snap((who+1)%4).players[who].liveAnswer,'không đúng');
        assert.equal(snap((who+1)%4).question.answer,null);
        assert.equal(r.players[who].score,before);
        untilDeadline();
        assert.equal(r.phase,'steal-open');
        assert.equal(snap(who).players[who].result.correct,false);
        assert.equal(snap(who).question.answer,null);
        const other=(who+1)%4;
        call(buzz,other,'question');
        const prior=r.players[other].score;
        send(other);
        assert.equal(r.phase,'steal-answer');
        assert.equal(snap(who).players[other].result,null);
        assert.equal(snap(who).players[other].liveAnswer,r.question.answer);
        assert.equal(snap(who).players[other].ringing,true);
        assert.equal(r.players[other].score,prior);
        untilDeadline();
        assert.equal(r.players[who].score,Math.max(0,before-30));
        assert.equal(snap(other).players[other].delta,30);
      }else {
        const before=r.players[who].score;
        send(who,'sai');send(who);
        assert.equal(r.phase,'answer');assert.equal(r.players[who].score,before);
        assert.equal(snap(who).players[who].result,null);
        untilDeadline();
        assert.equal(r.players[who].score,before+30*(i===0?2:1));
      }
      untilDeadline();
    }
  }
  assert.equal(r.phase,'round-summary');
  untilDeadline();
  assert.equal(r.phase,'finished');
  assert.ok(r.winner);
  assert.equal(snap(0).players.length,4);
});

test('expired input cannot score and drafts may be replaced only during the intended phase',()=>{
  const sim=simulation();
  sim.ready();
  assert.equal(sim.r.phase,'question-countdown');
  sim.untilDeadline();
  assert.equal(sim.r.phase,'reading');
  sim.untilDeadline();
  assert.throws(()=>answer(sim.r,sim.players[0].id,questionID(sim.r),sim.r.question.answer,sim.r.deadline+answerGraceMs),/hết giờ/);
  sim.untilDeadline();
  assert.equal(sim.r.players[0].score,0);
});

test('even four thirty-point packages have enough unique questions',()=>{
  const deck=makeDeck(()=>0);
  assert.equal(new Set(deck.finish[30].map(q=>q.text)).size,12);
});


test('the fifth tile has its own clue and the final keyword timer respects host navigation',()=>{
  const {r,call,warm,ready,send,untilDeadline,snap}=simulation();
  warm();ready();
  for(let i=0;i<4;i++){
    call(chooseRow,0,i);
    untilDeadline();
    send(1);
    untilDeadline();
    untilDeadline();
    call(hostNext,0);
  }
  assert.equal(r.question.kind,'puzzle-center');
  while(['reading','video-countdown','video'].includes(r.phase))untilDeadline();
  assert.equal(r.phase,'answer');
  send(0);
  untilDeadline();
  untilDeadline();
  assert.equal(snap(2).puzzle.pieces[4].status,'open');
  call(hostNext,0);
  untilDeadline();
  assert.equal(r.phase,'keyword-open');
  assert.equal(snap(2).puzzle.bonus,20);
  untilDeadline();
  assert.equal(r.phase,'result');
  assert.equal(r.deadline,0);
  call(hostNext,0);
  assert.equal(r.phase,'round-summary');
});

test('puzzle reveals all submitted answers before verdict; all wrong keeps tile locked',()=>{
  const {r,players,call,warm,ready,send,untilDeadline,snap}=simulation();
  warm();ready();call(chooseRow,0,0);untilDeadline();
  const scores=r.players.map(p=>p.score);
  send(0,'__wrong__');send(1,'__also_wrong__');
  assert.equal(snap(2).players[0].revealedAnswer,null);
  assert.equal(r.answers[players[0].id].correct,undefined);
  untilDeadline();
  assert.equal(r.phase,'puzzle-reveal');
  assert.deepEqual(snap(2).players.map(p=>p.revealedAnswer),['__wrong__','__also_wrong__','','']);
  assert.deepEqual(r.players.map(p=>p.score),scores);
  assert.equal(snap(2).puzzle.pieces[0].status,'hidden');
  untilDeadline();
  assert.equal(r.phase,'result');
  assert.equal(snap(2).players[0].result.correct,false);
  assert.equal(snap(2).players[3].timedOut,true);
  assert.equal(snap(2).puzzle.pieces[0].status,'locked');
  assert.equal(snap(2).puzzle.pieces[0].media,null);
  assert.deepEqual(r.players.map(p=>p.score),scores);
});
