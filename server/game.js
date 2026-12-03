import { randomBytes, randomInt } from 'node:crypto';
import { makeDeck, normalizeAnswer, roundTitles, tieQuestion } from './questions.js';

const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const roomCodes = /^[A-HJ-KM-NP-Z2-9]{4}$/;
export const maxPlayers = 4;
const reviewMs = 4300;
const typingMs = 10000;
const choiceMs = 15000;
const speedPoints = [40,30,20,10];
const summaryMs=5500;
const warmReviewMs=15000;
const warmResultMs=1000;
const puzzleRevealMs=700;
const starChoiceMs=10000;
const packageRevealMs=3000;
const warmAnswerMs=10000;
export const answerGraceMs=500;
const mediaGraceMs=20000;
const earlyPhases=new Set(['reading','video-countdown','video']);
const speedMedia=room=>room.phase==='video'&&room.question?.kind==='speed'&&room.question.mediaType==='video';
const isEarly=room=>earlyPhases.has(room.phase)&&!speedMedia(room);
const timedAnswerPhases=new Set(['answer','shared-answer','steal-answer','tie-answer','keyword-answer','keyword-open','shared-open','steal-open','tie-open']);
export const allRounds=[0,1,2,3];
export const practiceRounds={'speed-video':2,'finish-video':3,'finish-audio':3};
export function roomSettings(playerCount=4,roundMode='all'){
  if(!Number.isInteger(playerCount)||playerCount<1||playerCount>4)throw Error('Số người chơi phải từ 1 đến 4.');
  if(!['all','warmup','puzzle','speed','finish',...Object.keys(practiceRounds)].includes(roundMode))throw Error('Vòng thi không hợp lệ.');
  if(Object.hasOwn(practiceRounds,roundMode)&&playerCount!==1)throw Error('Luyện tập media chỉ dành cho 1 người.');
  return {playerCount,roundMode,rounds:roundMode==='all'?[...allRounds]:[practiceRounds[roundMode]??['warmup','puzzle','speed','finish'].indexOf(roundMode)]};
}
export function configureRoom(room,id,playerCount,roundMode){
  if(room.owner!==id||!['waiting','finished'].includes(room.phase)||room.bankLoading)throw Error('Chỉ chủ phòng được đổi cài đặt ngoài trận.');
  const settings=roomSettings(playerCount,roundMode);
  if(settings.playerCount<room.players.length)throw Error('Số ghế không được ít hơn số người đang trong phòng.');
  room.settings=settings;
}
export function expiryAt(room){
  if(!room.deadline)return 0;
  if(speedMedia(room))return room.deadline;
  if(room.phase==='video'&&mediaComplete(room))return Math.min(room.deadline,room.started+room.question.videoMs);
  return room.deadline+(timedAnswerPhases.has(room.phase)?answerGraceMs:0);
}

export function code() {
  return Array.from({length:4}, () => alphabet[randomInt(alphabet.length)]).join('');
}

export function player(name, socketID) {
  return {
    id:randomBytes(6).toString('hex'),
    secret:randomBytes(24).toString('hex'),
    name, score:0, socketID
  };
}

export function newRoom(roomCode, owner, now, settings=roomSettings()) {
  return {
    code:roomCode, owner:owner.id, players:[owner], phase:'waiting',settings,
    updated:now, rev:0, timer:null, match:0, chat:[], chatSeq:0
  };
}

export const questionID = room => room.match+':'+(room.step||0);

function setPhase(room, phase, duration, now) {
  if(earlyPhases.has(room.phase)&&room.question&&room.submissionKeys)room.submissionKeys.add(questionID(room));
  room.phase=phase;
  room.duration=duration;
  room.started=now;
  room.deadline=duration?now+duration:0;
  room.step++;
}

export function readingTime(text){
  const words=text.trim().split(/\s+/u).filter(Boolean).length;
  return Math.min(10000,Math.max(1500,Math.ceil(words*1000/5)));
}

function open(room, q, now, phase='answer', target=null) {
  room.round=q.round;
  room.question=q;
  room.serial++;
  room.mediaTimedOut=false;room.mediaExpected=null;room.mediaCompleted=null;
  room.submissionKeys=new Set();room.earlyShared=false;room.keywordEntry=null;
  room.target=target;
  room.holder=null;
  room.answers={};
  room.deltas={};
  room.playPhase=phase;
  if((q.round===0&&q.roundIndex===1)||q.round===3)setPhase(room,'question-countdown',3000,now);
  else beginReading(room,now);
}

function beginReading(room,now){
  const q=room.question;
  setPhase(room,'reading',Math.max(1,readingTime(q.text)),now);
}

function beginVideo(room,now){
  const q=room.question;
  {
    room.mediaCompleted=new Set();
    room.mediaExpected=new Set(room.players.filter(p=>p.socketID).map(p=>p.id));
    room.mediaTimedOut=false;
    setPhase(room,'video',q.kind==='speed'&&q.mediaType==='video'?q.videoMs:q.videoMs+mediaGraceMs,now);
  }
}

function mediaComplete(room){
  return !!room.mediaExpected&&[...room.mediaExpected].every(id=>room.mediaCompleted.has(id)||!room.players.find(p=>p.id===id)?.socketID);
}
export function mediaEnded(room,id,key,now){
  if(room.phase!=='video'||key!==questionID(room)||!room.mediaExpected?.has(id))throw Error('Media đã thay đổi.');
  room.mediaCompleted.add(id);
  if(speedMedia(room))return; // No extra answering phase and no latency grace.
  if(mediaComplete(room)&&now>=room.started+room.question.videoMs)beginAnswering(room,now);
}
function beginAnswering(room,now){
  const q=room.question;
  if(q.kind==='shared'&&room.holder){setPhase(room,'shared-answer',warmAnswerMs,now);return;}
  if(q.kind==='tie'&&room.holder){setPhase(room,'tie-answer',typingMs,now);return;}
  const duration=q.duration;
  setPhase(room,room.playPhase,duration,now);
}

function gateRound(room,round,now){
  room.round=round;
  room.question=null;
  room.target=null;
  room.holder=null;
  room.answers={};
  room.deltas={};
  room.ready=new Set();
  setPhase(room,'round-ready',0,now);
}

function allReady(room){
  return room.players.every(p=>p.socketID&&room.ready.has(p.id));
}

function launchRound(room,now){
  room.roundStart=Object.fromEntries(room.players.map(p=>[p.id,p.score]));
  switch(room.round){
    case 0:nextPersonal(room,0,now);break;
    case 1:chooseRowPhase(room,now);break;
    case 2:open(room,room.deck.speed[0],now);break;
    case 3:finishTurn(room,now);break;
    case 4:openTie(room,now);
  }
}

export function setReady(room,id,key,now){
  if(room.phase!=='round-ready'||key!==questionID(room))throw new Error('Vòng này đã bắt đầu.');
  room.ready.add(id);
  if(allReady(room)&&![1,2].includes(room.round))launchRound(room,now);
}

function summarize(room,nextRound,now){
  room.nextRound=nextRound==='finish'||!room.settings.rounds.includes(nextRound)?'finish':nextRound;
  room.question=null;
  room.target=null;
  room.holder=null;
  setPhase(room,'round-summary',summaryMs,now);
}

function afterSummary(room,now){
  if(room.nextRound==='finish'){
    const top=Math.max(...room.players.map(p=>p.score));
    const tied=room.players.filter(p=>p.score===top).map(p=>p.id);
    if(tied.length===1){endMatch(room,tied[0],now);return}
    room.tie.players=tied;
    gateRound(room,4,now);
  }else gateRound(room,room.nextRound,now);
}

export function hostNext(room,id,key,now){
  if(id!==room.owner||key!==questionID(room)||![1,2].includes(room.round)){
    throw new Error('Chỉ chủ phòng có thể chuyển câu ở vòng này.');
  }
  if(room.phase==='round-ready'&&allReady(room))launchRound(room,now);
  else if(room.phase==='result')advance(room,now);
  else throw new Error('Chưa thể chuyển câu.');
}

export function start(room, now, deck=null) {
  if(!['waiting','finished'].includes(room.phase))throw new Error('Trận đấu đang diễn ra.');
  const {playerCount,rounds}=room.settings;
  if(room.players.length!==playerCount||room.players.filter(p=>p.socketID).length!==playerCount)throw new Error(`Cần đủ ${playerCount} người đang kết nối để bắt đầu.`);
  const chosen=deck??makeDeck(randomInt,undefined,room.settings);
  // A supplied four-player deck can also be used for a smaller room.
  room.deck={...chosen,personal:chosen.personal.slice(0,6*playerCount)};
  if(rounds.includes(0)&&(room.deck.personal.length<6*playerCount||room.deck.shared.length<12))throw Error('Thiếu câu Khởi động.');
  if(rounds.includes(1)&&!room.deck.puzzle)throw Error('Thiếu cụm VCNV.');
  if(rounds.includes(2)&&room.deck.speed.length<(room.settings.roundMode==='speed-video'?1:4))throw Error('Thiếu câu Tăng tốc.');
  if(rounds.includes(3)&&[20,30].some(p=>room.deck.finish[p].length<3*playerCount))throw Error('Thiếu câu Về đích cho tất cả gói điểm.');
  for(const p of room.players)p.score=0;
  room.lastBell=null;
  room.step=room.serial=0;
  room.match++;
  room.winner=null;
  room.puzzle={chosen:[],pieces:[],out:new Set(),queue:[],resume:null,complete:false};
  room.finish={played:new Set(),used:{20:0,30:0},pack:null,star:false,starUsed:false,item:0,starCharged:false};
  room.warm={responses:[]};
  room.tie={players:[],blocked:new Set(),number:0};
  room.exposed=new Map();
  gateRound(room,rounds[0],now);
}

function nextPersonal(room,i,now) {
  const q=room.deck.personal[i];
  const slot=i%6+1;
  open(room,{...q,roundIndex:slot,roundTotal:6,order:i},now,'answer',room.players[Math.floor(i/6)].id);
}

function result(room,now) {
  if(room.round===0){completeWarmQuestion(room,now);return}
  room.holder=null;
  setPhase(room,'result',[1,2].includes(room.round)?0:reviewMs,now);
}

function completeWarmQuestion(room,now) {
  const q=room.question;
  const who=q.kind==='personal'?room.target:room.holder;
  const entry=room.answers[who];
  room.warm.responses.push({
    index:q.roundIndex,text:q.text,answer:q.answer,who,
    submitted:entry?.text??null,correct:entry?.correct??false,delta:room.deltas[who]||0
  });
  room.holder=null;
  setPhase(room,'result',warmResultMs,now);
}

function finishWarmReview(room,now){
  room.warm.responses=[];
  advance(room,now);
}

function mark(room,id,points) {
  const p=room.players.find(p=>p.id===id);
  const before=p.score;
  p.score=Math.max(0,before+points);
  room.deltas[id]=(room.deltas[id]||0)+p.score-before;
}

function record(room,id,text,now) {
  const q=room.question;
  const submission={text,elapsed:isEarly(room)?0:Math.max(0,Math.floor(Math.min(room.duration,now-room.started)/10))};
  if(!['speed','puzzle-row','puzzle-center','finish'].includes(q.kind))submission.correct=matches(q,text);
  return (room.answers[id]=submission);
}

function matches(q,text){
  const value=normalizeAnswer(text);
  return !!value&&q.accepted.includes(value);
}

function correctEntries(room) {
  return Object.entries(room.answers).filter(([id,a])=>a.correct&&(room.round!==1||!room.puzzle.out.has(id)));
}

function gradeGroup(room,now) {
  const q=room.question;
  for(const submission of Object.values(room.answers))submission.correct=matches(q,submission.text);
  const entries=correctEntries(room);
  if(q.kind==='speed'){
    entries.sort((a,b)=>a[1].elapsed-b[1].elapsed);
    let rank=0,last=-1;
    entries.forEach(([id,a],i)=>{
      if(a.elapsed!==last){rank=i;last=a.elapsed}
      mark(room,id,speedPoints[rank]);
    });
  }else{
    for(const [id] of entries)mark(room,id,10);
    const tile=q.kind==='puzzle-center'?4:q.roundIndex-1;
    room.puzzle.pieces[tile]=entries.length?{status:'open',text:q.answer}:{status:'locked'};
  }
  result(room,now);
}

function chooseRowPhase(room,now) {
  room.round=1;
  room.question=null;
  room.target=null;
  room.answers={};
  room.deltas={};
  setPhase(room,'row-choice',0,now);
}

function availableRows(room) {
  return [0,1,2,3].filter(index=>!room.puzzle.chosen.includes(index));
}

function openRow(room,index,now) {
  room.puzzle.chosen.push(index);
  open(room,room.deck.puzzle.rows[index],now);
}

export function chooseRow(room,id,key,index,now) {
  if(room.phase!=='row-choice'||key!==questionID(room)||id!==room.owner||!availableRows(room).includes(index)){
    throw new Error('Hàng ngang này chưa thể chọn.');
  }
  openRow(room,index,now);
}

function keywordBonus(room) {
  const center=room.question?.kind==='puzzle-center'||room.question?.kind==='keyword';
  return center?20:Math.max(30,70-10*Math.max(1,room.puzzle.chosen.length));
}

function canKeyword(room,id) {
  if(room.round!==1||room.question?.kind==='keyword'||room.puzzle.complete||room.puzzle.out.has(id)||room.puzzle.queue.includes(id))return false;
  return ['row-choice','reading','video-countdown','video','answer','result','keyword-open','keyword-answer'].includes(room.phase);
}

function endPuzzle(room,now,winner=null,text='',bonus=0,elapsed=null) {
  const q={...room.deck.puzzle.keyword,points:bonus};
  open(room,q,now);
  room.puzzle.complete=true;
  room.puzzle.queue=[];
  room.puzzle.resume=null;
  if(winner){
    const entry=record(room,winner,text,now);
    if(elapsed!==null)entry.elapsed=elapsed;
    mark(room,winner,bonus);
  }
  result(room,now);
}

function buzzKeyword(room,id,now) {
  if(!canKeyword(room,id))throw new Error('Chuông giải từ khóa đang khóa.');
  room.puzzle.queue.push(id);
  noteBell(room,id,now);
  if(room.phase==='keyword-answer')return;
  room.puzzle.resume={
    phase:room.phase,key:questionID(room), started:room.started, duration:room.duration,
    remaining:room.deadline?Math.max(1,room.deadline-now):0, pausedAt:now, bonus:keywordBonus(room)
  };
  room.holder=id;
  room.keywordEntry=null;
  setPhase(room,'keyword-answer',typingMs,now);
}

function missKeyword(room,now) {
  room.puzzle.out.add(room.puzzle.queue.shift());
  if(room.puzzle.out.size===room.players.length){endPuzzle(room,now);return}
  if(room.puzzle.queue.length){
    room.holder=room.puzzle.queue[0];
    room.keywordEntry=null;
    setPhase(room,'keyword-answer',typingMs,now);
    return;
  }
  const resume=room.puzzle.resume;
  room.puzzle.resume=null;
  room.holder=null;
  setPhase(room,resume.phase,resume.duration,now);
  room.deadline=resume.remaining?now+resume.remaining:0;
  room.started=resume.started+now-resume.pausedAt;
}

function finishTurn(room,now) {
  const next=room.players.filter(p=>!room.finish.played.has(p.id)).sort((a,b)=>b.score-a.score)[0];
  if(!next){summarize(room,'finish',now);return}
  room.round=3;
  room.target=next.id;
  room.question=null;
  room.answers={};
  room.deltas={};
  room.finish.pack=null;
  room.finish.star=false;
  room.finish.starUsed=false;
  room.finish.item=0;
  setPhase(room,'package',choiceMs,now);
}

function promptStar(room,now) {
  if(room.finish.starUsed){openFinishQuestion(room,false,now);return;}
  room.question=null;
  room.holder=null;
  room.answers={};
  room.deltas={};
  room.finish.star=false;
  setPhase(room,'star-choice',starChoiceMs,now);
}

function openFinishQuestion(room,useStar,now) {
  const f=room.finish;
  f.star=useStar;
  f.starUsed ||= useStar;
  f.starCharged=false;
  const points=f.pack[f.item];
  const q=room.deck.finish[points][f.used[points]++];
  open(room,{...q,roundIndex:f.item+1,roundTotal:3},now,'answer',room.target);
}

function setPackage(room,pack,now) {
  room.finish.pack=pack.slice();
  setPhase(room,'package-reveal',packageRevealMs,now);
}

export function choosePackage(room,id,key,pack,now) {
  if(room.phase!=='package'||id!==room.target||key!==questionID(room)){
    throw new Error('Chưa đến lượt chọn gói.');
  }
  if(!Array.isArray(pack)||pack.length!==3||!pack.every(points=>points===20||points===30)){
    throw new Error('Chọn đúng 3 câu 20 hoặc 30 điểm.');
  }
  setPackage(room,pack,now);
}

export function chooseStar(room,id,key,useStar,now) {
  if(room.phase!=='star-choice'||id!==room.target||key!==questionID(room)){
    throw new Error('Chưa đến lượt chọn Ngôi sao hy vọng.');
  }
  if(typeof useStar!=='boolean'||(useStar&&room.finish.starUsed)){
    throw new Error('Bạn chỉ được dùng một Ngôi sao hy vọng trong lượt Về đích.');
  }
  openFinishQuestion(room,useStar,now);
}

function hasStar(room) {
  return room.question?.kind==='finish'&&room.finish.star;
}

function gradeFinish(room,now,steal=false) {
  const id=steal?room.holder:room.target;
  const q=room.question;
  const entry=room.answers[id]??(room.answers[id]={text:'',elapsed:Math.floor(room.duration/10)});
  entry.correct=matches(q,entry.text);
  if(steal){
    mark(room,id,entry?.correct?q.points:-q.points/2);
    if(entry?.correct&&!room.finish.starCharged)mark(room,room.target,-q.points);
    result(room,now);
  }else if(entry?.correct){
    mark(room,id,q.points*(hasStar(room)?2:1));
    result(room,now);
  }else stealPhase(room,now);
}

function stealPhase(room,now) {
  if(hasStar(room)){
    mark(room,room.target,-room.question.points);
    room.finish.starCharged=true;
  }
  if(room.players.length===1){result(room,now);return;}
  setPhase(room,'steal-open',5000,now);
}

function openTie(room,now) {
  const index=room.tie.number++;
  room.tie.blocked.clear();
  open(room,{...(room.deck.tie?.[index]??tieQuestion(index,randomInt)),roundIndex:index+1},now,'tie-open');
}

function endMatch(room,winner,now) {
  room.winner=winner;
  room.question=null;
  room.target=null;
  room.answers={};
  room.deltas={};
  setPhase(room,'finished',0,now);
}

function advance(room,now) {
  const q=room.question, i=q.roundIndex;
  switch(q.kind){
    case 'personal':
      if(q.order+1<room.deck.personal.length)nextPersonal(room,q.order+1,now);
      else open(room,room.deck.shared[0],now,'shared-open');
      break;
    case 'shared':
      if(i<room.deck.shared.length)open(room,room.deck.shared[i],now,'shared-open');
      else summarize(room,1,now);
      break;
    case 'puzzle-row':
      if(room.puzzle.chosen.length<4)chooseRowPhase(room,now);
      else open(room,room.deck.puzzle.center,now);
      break;
    case 'puzzle-center':open(room,room.deck.puzzle.keyword,now,'keyword-open');break;
    case 'keyword':summarize(room,2,now);break;
    case 'speed':
      if(i<room.deck.speed.length)open(room,room.deck.speed[i],now);
      else summarize(room,3,now);
      break;
    case 'finish':
      if(++room.finish.item<3){
        if(room.finish.starUsed)openFinishQuestion(room,false,now);
        else promptStar(room,now);
      }
      else{
        room.finish.played.add(room.target);
        finishTurn(room,now);
      }
      break;
    case 'tie':
      if(room.winner)endMatch(room,room.winner,now);
      else openTie(room,now);
  }
}

function canBuzz(room,id) {
  if(earlyPhases.has(room.phase)&&room.question){
    if(room.question.kind==='shared')return !room.holder;
    if(room.question.kind==='tie')return !room.holder&&room.tie.players.includes(id)&&!room.tie.blocked.has(id);
  }
  switch(room.phase){
    case 'shared-open':return !room.holder;
    case 'steal-open':return id!==room.target;
    case 'tie-open':return room.tie.players.includes(id)&&!room.tie.blocked.has(id);
    default:return false;
  }
}

function noteBell(room,id,now){
  room.lastBell={id,seq:(room.bellSeq=(room.bellSeq||0)+1),at:now,elapsed:earlyPhases.has(room.phase)||!room.deadline?0:Math.max(0,Math.floor(Math.min(room.duration,now-room.started)/10))};
}

export function buzz(room,id,key,kind,now) {
  const queued=kind==='keyword'&&room.phase==='keyword-answer'&&key===room.puzzle.resume.key;
  if(key!==questionID(room)&&!queued)throw new Error('Câu hỏi đã thay đổi.');
  if(room.deadline&&now>=expiryAt(room))throw new Error('Đã hết giờ bấm chuông.');
  if(kind==='keyword'){buzzKeyword(room,id,now);return}
  if(!canBuzz(room,id))throw new Error('Bạn chưa thể bấm chuông.');
  room.holder=id;
  room.bellRemaining=earlyPhases.has(room.phase)?room.question.duration:Math.max(0,room.deadline-now);
  noteBell(room,id,now);
  if(earlyPhases.has(room.phase))return;
  setPhase(room,room.phase.replace('-open','-answer'),room.round===0?warmAnswerMs:typingMs,now);
}

function canAnswer(room,id) {
  if(room.round===0&&room.answers?.[id])return false;
  if(speedMedia(room)&&room.mediaCompleted?.has(id))return false;
  if(earlyPhases.has(room.phase)&&room.question){
    if(room.question.kind==='tie')return room.holder===id;
    if(room.question.kind==='shared')return !room.holder||room.holder===id;
    if(room.target)return room.target===id;
    return room.round!==1||!room.puzzle.out.has(id);
  }
  if(room.phase==='keyword-open')return !room.puzzle.out.has(id);
  if(room.phase==='shared-open')return true;
  if(room.phase==='answer'){
    if(room.target)return room.target===id;
    return room.round!==1||!room.puzzle.out.has(id);
  }
  return ['shared-answer','steal-answer','tie-answer','keyword-answer'].includes(room.phase)&&room.holder===id;
}

function failedTie(room,now) {
  room.tie.blocked.add(room.holder);
  room.holder=null;
  if(room.tie.blocked.size===room.tie.players.length||room.bellRemaining<=0)result(room,now);
  else setPhase(room,'tie-open',room.bellRemaining,now);
}

export function answer(room,id,key,input,now) {
  if(typeof input!=='string'||!input.trim()||input.length>180)throw new Error('Nhập đáp án tối đa 180 ký tự.');
  const stableKey=room.question?room.match+':q:'+room.serial:null;
  const early=isEarly(room);
  const validKey=key===questionID(room)||((early||speedMedia(room)||['answer','shared-open','shared-answer','keyword-open'].includes(room.phase))&&(key===stableKey||room.submissionKeys?.has(key)));
  if(!validKey||now>=expiryAt(room)||!canAnswer(room,id))throw new Error('Bạn chưa có quyền trả lời hoặc đã hết giờ.');
  const text=input.trim();
  if(room.phase==='keyword-answer'){
    room.keywordEntry={text,elapsed:Math.max(0,Math.floor(Math.min(room.duration,now-room.started)/10))};
    return;
  }
  const q=room.question;
  if(q.kind==='personal'||q.kind==='shared'){
    if(q.kind==='shared'&&!room.holder){room.holder=id;noteBell(room,id,now);}
    const entry=record(room,id,text,now);
    if(q.accepted.length)mark(room,id,entry.correct?10:q.kind==='shared'?-5:0);
    result(room,now);
    return;
  }
  if(early){
    const entry=record(room,id,text,now);
    if(q.kind==='tie'&&entry.correct){room.winner=id;result(room,now);}
    return;
  }
  if(room.phase==='keyword-open'){record(room,id,text,now);return;}
  const {correct}=record(room,id,text,now);
  switch(room.phase){
    case 'steal-answer':
      // Chờ hết đồng hồ trước khi chấm đáp án cuối.
      break;
    case 'tie-answer':
      if(correct){room.winner=id;result(room,now)}
      else failedTie(room,now);
      break;
    default:break; // Về đích và các câu nhóm chỉ chấm khi hết giờ.
  }
}

export function expire(room,now) {
  if(!room.deadline||now<expiryAt(room))return false;
  switch(room.phase){
    case 'result':
      if(room.round===0&&room.question.roundIndex===room.question.roundTotal)setPhase(room,'warm-review',warmReviewMs,now);
      else advance(room,now);
      break;
    case 'round-summary':afterSummary(room,now);break;
    case 'warm-review':finishWarmReview(room,now);break;
    case 'puzzle-reveal':gradeGroup(room,now);break;
    case 'question-countdown':beginReading(room,now);break;
    case 'reading':
      if(room.question.videoMs){
        if(room.round===0)beginVideo(room,now);
        else setPhase(room,'video-countdown',3000,now);
      }else beginAnswering(room,now);
      break;
    case 'video':
      if(speedMedia(room))gradeGroup(room,now);
      else {room.mediaTimedOut=!mediaComplete(room);beginAnswering(room,now);}
      break;
    case 'video-countdown':beginVideo(room,now);break;
    case 'package':setPackage(room,[20,20,20],now);break;
    case 'package-reveal':promptStar(room,now);break;
    case 'star-choice':openFinishQuestion(room,false,now);break;
    case 'keyword-open':{
      const winner=Object.entries(room.answers).filter(([id,a])=>!room.puzzle.out.has(id)&&matches(room.question,a.text)).sort((a,b)=>a[1].elapsed-b[1].elapsed)[0];
      if(winner)endPuzzle(room,now,winner[0],winner[1].text,20,winner[1].elapsed);
      else endPuzzle(room,now);
      break;
    }
    case 'keyword-answer':{
      const entry=room.keywordEntry;
      if(entry&&matches(room.deck.puzzle.keyword,entry.text))endPuzzle(room,now,room.holder,entry.text,room.puzzle.resume.bonus,entry.elapsed);
      else missKeyword(room,now);
      break;
    }
    case 'shared-answer':{
      const entry=room.answers[room.holder]??(room.answers[room.holder]={text:'',correct:false,elapsed:Math.floor(room.duration/10)});
      if(room.question.accepted.length)mark(room,room.holder,entry.correct?10:-5);
      result(room,now);break;
    }
    case 'steal-answer':gradeFinish(room,now,true);break;
    case 'tie-answer':failedTie(room,now);break;
    case 'answer':
      if(room.question.kind==='finish')gradeFinish(room,now);
      else if(room.question.kind==='personal')result(room,now);
      else if(room.round===1)setPhase(room,'puzzle-reveal',puzzleRevealMs,now);
      else gradeGroup(room,now);
      break;
    default:result(room,now);
  }
  return true;
}

function expose(room,name,type) {
  if(!name)return null;
  if(name.startsWith('https://'))return {src:name,type};
  if(!room.exposed.has(name))room.exposed.set(name,randomBytes(18).toString('hex'));
  return {src:'/match-media/'+room.code+'/'+room.exposed.get(name),type};
}

export function mediaFor(room,key) {
  return Array.from(room?.exposed?.entries()??[]).find(([,token])=>token===key)?.[0];
}

function letterCount(text) {
  return (text??'').normalize('NFC').match(/[\p{L}\p{N}]/gu)?.length??0;
}

function puzzleView(room,self) {
  const p=room.puzzle;
  const puzzle=room.deck.puzzle;
  const canRing=canKeyword(room,self);
  return {
    canRing, eliminated:p.out.has(self),
    queue:p.queue.length, holder:room.phase==='keyword-answer'?room.holder:null,
    bonus:p.resume?.bonus??keywordBonus(room),
    keywordLength:letterCount(puzzle.keyword.answer),
    board:p.complete?expose(room,puzzle.board,'image'):null,
    activeTile:room.question?.kind==='puzzle-row'?room.question.roundIndex-1:
      room.question?.kind==='puzzle-center'?4:null,
    chooser:room.phase==='row-choice'?room.owner:null,
    available:room.phase==='row-choice'?availableRows(room):[],
       pieces:Array.from({length:5},(_,i)=>{
      const piece=p.pieces[i]??{status:'hidden'};
      const visible=piece.status==='open'||p.complete;
      const image=puzzle.tiles?.[i]??(puzzle.picture?puzzle.picture+'-'+(i+1)+'.webp':null)??puzzle.board;
      const fullImage=!!puzzle.board&&image===puzzle.board;
      const clue=i===4?puzzle.center:puzzle.rows[i];
      const done=p.complete;
      return {...piece,
        text:piece.text??(done?clue.answer:undefined),
        status:done?'open':piece.status,
        length:letterCount(clue.answer),fullImage,media:visible?expose(room,image,'image'):null};
    })
  };
}

export function view(room,self,now) {
  const phase=room.phase, answerKey=questionID(room), isResult=phase==='result';
  const round=room.round??0;
  const recap=phase==='warm-review';
  const puzzleReveal=phase==='puzzle-reveal';
  const hideQuestion=recap||phase==='question-countdown';
  const q=hideQuestion?null:(phase==='keyword-answer'?room.deck.puzzle.keyword:room.question);
  const mayAnswer=canAnswer(room,self);
  const groupAnswer=phase==='answer'&&!room.target;
  const finishAnswer=round===3&&['reading','video-countdown','video','answer','steal-answer'].includes(phase);
  const mayRevise=mayAnswer&&round!==0&&phase!=='tie-answer';
  const ownEntry=phase==='keyword-answer'?room.keywordEntry:room.answers?.[self];
  const stealWindow=round===3&&['steal-open','steal-answer'].includes(phase);
  const reveal=isResult&&(round!==1||q?.kind==='keyword'||correctEntries(room).length>0);
  const debate=round===1&&phase==='keyword-answer';
  const gate=phase==='round-ready';
  const watching=phase==='video';
  return {
    code:room.code,phase,me:self,owner:room.owner===self,settings:room.settings,
    mediaWaiting:phase==='video'&&!speedMedia(room),mediaConcurrent:speedMedia(room),mediaTimedOut:!!room.mediaTimedOut,
    mediaDone:phase==='video'&&!!room.mediaCompleted?.has(self),
    rev:room.rev,serverNow:now,deadline:room.deadline||0,duration:room.duration||0,
    round,roundName:roundTitles[round]??'Câu hỏi phụ',bankName:phase==='finished'?room.bankName??null:null,bankMode:room.bankMode??'active',bankLoading:!!room.bankLoading,
    answerKey,submissionKey:q&&phase!=='keyword-answer'&&phase!=='steal-answer'&&phase!=='tie-answer'?room.match+':q:'+room.serial:answerKey,target:room.target??null,holder:room.holder??null,bell:room.lastBell??null,winner:room.winner??null,
    hostNext:room.owner===self&&[1,2].includes(round)
      && (phase==='result'||(gate&&allReady(room))),
    videoStartedAt:watching?room.started:null,
    ready:gate&&room.ready.has(self),
    canAnswer:mayAnswer,canBuzz:canBuzz(room,self),
    submitted:phase==='keyword-answer'?mayAnswer&&!!ownEntry:!!ownEntry,
    submittedText:mayRevise?ownEntry?.text??'':null,
    submittedElapsed:mayAnswer&&ownEntry?ownEntry.elapsed:null,
    canRevise:mayRevise,
    warmReview:recap?{
      kind:room.question.kind,
      answers:room.warm.responses
    }:null,
    cue:phase==='question-countdown'?{
      kind:room.question.kind,index:room.question.roundIndex,total:room.question.roundTotal
    }:null,
    players:room.players.map(p=>({
      id:p.id,name:p.name,score:p.score,connected:!!p.socketID,
      submitted:!debate&&!!room.answers?.[p.id],
      eligible:canAnswer(room,p.id)||canBuzz(room,p.id)||(round===1&&canKeyword(room,p.id)),
      eliminated:round===1&&room.puzzle.out.has(p.id),
      ready:gate&&room.ready.has(p.id),
      roundDelta:phase==='round-summary'?p.score-room.roundStart[p.id]:0,
      delta:isResult||(stealWindow&&p.id===room.target)?(room.deltas[p.id]||0):0,
      result:isResult||(stealWindow&&p.id===room.target)?room.answers[p.id]??null:null,
      revealedAnswer:puzzleReveal?(room.answers[p.id]?.text??''):null,
      liveAnswer:finishAnswer&&room.answers[p.id]&&!((stealWindow&&p.id===room.target))?room.answers[p.id].text:null,
      ringing:room.holder===p.id||(debate&&room.puzzle.queue.includes(p.id)),
      timedOut:!!q?.accepted.length&&(isResult&&(q?.kind==='personal'&&p.id===room.target||['puzzle-row','puzzle-center','speed'].includes(q?.kind)&&!(round===1&&room.puzzle.out.has(p.id)))||stealWindow&&p.id===room.target)&&!room.answers[p.id]
    })),
    question:q?{
      id:room.match+':'+room.serial+(debate?':keyword':''),
      text:q.text,kind:q.kind,index:q.roundIndex,total:q.roundTotal,points:q.points,
      answer:reveal?q.answer:null,unscored:!q.accepted.length,media:debate?null:expose(room,q.media,q.mediaType||'image')
    }:null,
    puzzle:round===1?puzzleView(room,self):null,
    finish:round===3?{pack:room.finish.pack,item:room.finish.item,star:hasStar(room),starUsed:room.finish.starUsed}:null
  };
}
