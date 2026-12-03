'use strict';

const app = document.querySelector('#app');
const status = document.querySelector('.connection');
const toastEl = document.querySelector('#toast');
const rounds = ['Khởi động','Vượt chướng ngại vật','Tăng tốc','Về đích'];
const chatBox=document.querySelector('#room-chat');
const timeFormatLabel=seconds=>seconds+' s';
const readingFormat=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:1});
let messages=[],unreadChat=0,chatRoom=null,lastChatID=0,audio,soundOn=sessionStorage.getItem('olympia-sound')!=='off';
let lastPhaseKey='',lastBellSeq=0,lastTick=null,questionMedia=null,questionMediaKey=null;
const soundNotes={
  chat:[1047,1397], bell:[880,1175,880], tick:[580], last:[880], start:[440,660],
  right:[523,659,784], wrong:[323,205], time:[393,294], summary:[392,523,659,784]
};
function enableAudio(){
  if(!soundOn)return;
  try{
    audio ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function tone(name){
  if(!soundOn||audio?.state!=='running')return;
  const at=audio.currentTime;
  soundNotes[name]?.forEach((pitch,i)=>{
    const osc=audio.createOscillator(),level=audio.createGain(),start=at+i*.07;
    osc.type='sine';osc.frequency.value=pitch;
    level.gain.setValueAtTime(.001,start);
    level.gain.exponentialRampToValueAtTime(.10,start+.01);
    level.gain.exponentialRampToValueAtTime(.001,start+.13);
    osc.connect(level);level.connect(audio.destination);
    osc.start(start);osc.stop(start+.14);
  });
}
const timeFormat = new Intl.NumberFormat('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2});
const safe = value => String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const roomFromURL = new URLSearchParams(location.search).get('room')||'';
let passwordDraft='';
// Tự đưa con trỏ vào ô đáp án (chỉ trên máy có chuột; điện thoại sẽ không bật bàn phím liên tục). Đặt false để tắt.
const AUTO_FOCUS=matchMedia('(hover:hover) and (pointer:fine)').matches;
let nameDraft='',codeDraft=roomFromURL.trim().toUpperCase().slice(0,4),answerDraft='';
let playerCountDraft=4,roundModeDraft='all';
const roundModes=[['all','Toàn bộ trận'],['warmup','Khởi động'],['puzzle','Vượt chướng ngại vật'],['speed','Tăng tốc'],['finish','Về đích'],['speed-video','Luyện tập · Tăng tốc MP4'],['finish-video','Luyện tập · Về đích MP4'],['finish-audio','Luyện tập · Về đích MP3']];
const isPractice=mode=>['speed-video','finish-video','finish-audio'].includes(mode);
const roundModeName=mode=>roundModes.find(x=>x[0]===mode)?.[1]??'Toàn bộ trận';
let bankMode='active',bankId='',bankChoiceMade=false,bankSources={configured:false,ready:false,packs:[]};
function bankReady(){
  const c=bankSources.counts;
  if(isPractice(roundModeDraft))return true;
  if(!c)return bankSources.ready;
  const selected=roundModeDraft==='all'?[0,1,2,3]:[roundModes.findIndex(x=>x[0]===roundModeDraft)-1];
  return (!selected.includes(0)||c.warmup>=6*playerCountDraft+12)&&(!selected.includes(1)||c.puzzles>=1)&&(!selected.includes(2)||c.speed+c.video+c.audio>=4)&&(!selected.includes(3)||c.finish20>=3*playerCountDraft&&c.finish30>=3*playerCountDraft);
}
async function loadSources(){if(room||connecting)return;try{const r=await fetch('/api/question-sources');if(!r.ok)return;const next=await r.json();if(room||connecting||JSON.stringify(next)===JSON.stringify(bankSources))return;bankSources=next;if(!bankChoiceMade&&bankReady())bankMode='bank';if(bankMode==='bank'&&!bankReady()||['manual','pack'].includes(bankMode)&&!bankSources.packs.length)bankMode='active';if(bankId&&!bankSources.packs.some(p=>p.id===bankId))bankId='';render();}catch{}}
let homeTab=codeDraft?'join':'create';
let room=null, session=null, submitting=false, connecting=false;
let clockOffset=0, latency=null, toastTimer, latestQuestion=null, visibleQuestion=null;

try {session=JSON.parse(sessionStorage.getItem('olympia-online')||'null');}catch{}
if(codeDraft && session?.code!==codeDraft)session=null;

const socket=io({transports:['websocket'],reconnectionDelay:350,reconnectionDelayMax:3500,randomizationFactor:.25});
socket.on('connect',()=>{
  reportConnection(true);
  sampleLatency();
  if(session)join(session);
});
socket.on('disconnect',()=>{
  reportConnection(false);
  submitting=false;
  render();
});
socket.on('connect_error',()=>reportConnection(false));
socket.on('state',update);
socket.on('room-ended',message=>{reset();notify(message,true)});
socket.on('chat-message',message=>{
  if(message.id<=lastChatID)return;
  lastChatID=message.id;
  if(message.sender!==room?.me){
    if(!chatBox.querySelector('details')?.open||document.hidden)unreadChat++;
    tone('chat');
  }
  messages.push(message);
  if(messages.length>40)messages.shift();
  renderChat();
});

function reportConnection(online) {
  status.classList.toggle('online',online);
  status.lastElementChild.textContent=online?(latency===null?'Đã kết nối':latency+' ms'):'Đang kết nối';
}
function sampleLatency() {
  if(!socket.connected)return;
  const start=Date.now();
  socket.timeout(3000).emit('latency',{},(error,reply)=>{
    if(error||!reply?.ok||!socket.connected)return;
    latency=Date.now()-start;
    clockOffset=reply.now-start-latency/2;
    reportConnection(true);
  });
}
setInterval(sampleLatency,5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sampleLatency()});

function notify(message,error=false){
  clearTimeout(toastTimer);
  toastEl.textContent=message;
  toastEl.className=error?'on error':'on';
  toastTimer=setTimeout(()=>toastEl.className='',2900);
}

function emit(event,data,callback){
  if(!socket.connected){notify('Đang kết nối lại. Thử lại sau giây lát.',true);return false}
  socket.timeout(event==='start'?180000:4500).emit(event,data,(error,reply)=>{
    if(error){notify('Kết nối đang chậm. Kiểm tra mạng rồi thử lại.',true);callback?.(null);return}
    if(!reply?.ok)notify(reply?.message||'Thao tác chưa thành công.',true);
    callback?.(reply);
  });
  return true;
}

function update(next){
  if(!next||session&&next.code!==session.code)return;
  if(room?.code===next.code && room.rev>next.rev)return;
  if(latency===null)clockOffset=next.serverNow-Date.now();
  const qID=next.question?.id;
  if(qID!==latestQuestion){
    latestQuestion=qID;
    answerDraft=next.submittedText||'';
    submitting=false;
  }
  if(room?.code===next.code&&next.bell&&next.bell.seq>lastBellSeq)tone('bell');
  lastBellSeq=next.bell?.seq??lastBellSeq;
  const phaseKey=next.code+':'+next.answerKey;
  if(phaseKey!==lastPhaseKey){
    if(room){
      if(next.phase==='result'){
        const own=next.players.find(p=>p.id===next.me);
        if(own?.result)tone(own.result.correct?'right':'wrong');
        else if(own?.delta<0)tone('wrong');
        else tone('time');
      }else if(next.phase==='steal-open')tone('wrong');
      else if(['round-summary','warm-review'].includes(next.phase))tone('summary');
      else if(next.phase==='answer'||next.mediaConcurrent)tone('start');
    }
    if(next.canAnswer&&!room?.canAnswer&&!answerDraft)answerDraft=next.submittedText||'';
    lastPhaseKey=phaseKey;
    lastTick=null;
    submitting=false;
  }
  if(!next.canAnswer)submitting=false;
  room=next;
  render();
}

function enter(reply){
  const historyChat=Array.isArray(reply.chat)?reply.chat:[];
  if(chatRoom===reply.code){
    const missed=historyChat.filter(m=>m.id>lastChatID&&m.sender!==reply.state.me);
    if(missed.length){
      if(!chatBox.querySelector('details')?.open||document.hidden)unreadChat+=missed.length;
      tone('chat');
    }
  }else unreadChat=0;
  chatRoom=reply.code;
  messages=historyChat;
  lastChatID=messages.at(-1)?.id||0;
  session={code:reply.code,secret:reply.secret};
  sessionStorage.setItem('olympia-online',JSON.stringify(session));
  history.replaceState(null,'','/?room='+encodeURIComponent(reply.code));
  connecting=false;
  update(reply.state);
  renderChat();
}

function join(details){
  if(connecting)return;
  connecting=true;
  const sent=emit('join',details,reply=>{
    connecting=false;
    if(reply?.ok)enter(reply);
    else {
      if(details.secret&&reply)reset();
      else render();
    }
  });
  if(!sent)connecting=false;
  render();
}

function reset(){
  room=session=null;
  answerDraft='';
  connecting=submitting=false;
  latestQuestion=null;
  lastPhaseKey='';
  lastBellSeq=0;
  lastTick=null;
  messages=[];unreadChat=0;chatRoom=null;lastChatID=0;
  releaseQuestionMedia();
  sessionStorage.removeItem('olympia-online');
  history.replaceState(null,'','/');
  render();
}

function settingsFields(count,mode){
  return `<div class="settings-fields"><label>Số người chơi<select name="playerCount" ${isPractice(mode)?'disabled':''}>${[1,2,3,4].map(n=>`<option value="${n}" ${n===count?'selected':''}>${n===1?'1 người · Luyện tập':n+' người'}</option>`).join('')}</select></label><label>Vòng thi<select name="roundMode">${roundModes.map(([value,label])=>`<option value="${value}" ${value===mode?'selected':''}>${label}</option>`).join('')}</select></label></div>`;
}
function lobbySettings(){
  if(!room.owner||room.bankLoading)return '';
  return `<form id="settings-form" class="card lobby-settings"><p class="eyebrow">CÀI ĐẶT PHÒNG</p>${settingsFields(room.settings.playerCount,room.settings.roundMode)}<button type="submit" class="secondary" ${socket.connected?'':'disabled'}>Lưu cài đặt</button></form>`;
}
function home(){
  const joinTab=homeTab==='join';
  return `<section class="entry">
    <div class="intro">
      <h1>Olympia<br><em>Online.</em></h1>
      <p>Thi kiến thức cùng bạn bè hoặc luyện tập một mình. Chọn 1–4 người, thi từng vòng hoặc toàn bộ trận.</p>
    </div>
    <section class="card entry-card">
      <div class="tabs" role="group" aria-label="Chọn cách tham gia">
        <button type="button" class="${joinTab?'':'active'}" data-tab="create" aria-pressed="${!joinTab}">Tạo phòng</button>
        <button type="button" class="${joinTab?'active':''}" data-tab="join" aria-pressed="${joinTab}">Vào phòng</button>
      </div>
      <form id="entry-form">
        <label>Tên của bạn<input name="name" placeholder="Nhập tên hiển thị" value="${safe(nameDraft)}" maxlength="24" required autocomplete="nickname"></label>
        ${joinTab?'':`<label>Mật khẩu admin<input name="password" type="password" value="${safe(passwordDraft)}" autocomplete="off" required></label>`}
        ${joinTab?`<label>Mã phòng<input name="code" placeholder="VD: K7QP" value="${safe(codeDraft)}" maxlength="4" minlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" required></label>`:''}
        ${joinTab?'':`<label>Nguồn câu hỏi<select name="bankMode" ${isPractice(roundModeDraft)?'disabled':''}><option value="active" ${bankMode==='active'?'selected':''}>Đề đang kích hoạt / dự phòng</option><option value="test" ${bankMode==='test'?'selected':''}>Đề test v1.8 (MP4 + MP3)</option><option value="bank" ${bankMode==='bank'?'selected':''} ${bankReady()?'':'disabled'}>Random từ ngân hàng từng vòng</option><option value="pack" ${bankMode==='pack'?'selected':''} ${bankSources.packs.length?'':'disabled'}>Random nguyên bộ đề</option><option value="manual" ${bankMode==='manual'?'selected':''} ${bankSources.packs.length?'':'disabled'}>Chọn bộ đề cố định</option></select></label>${bankMode==='manual'?`<label>Bộ đề<select name="bankId" required><option value="">Chọn đề</option>${bankSources.packs.map(p=>`<option value="${safe(p.id)}" ${p.id===bankId?'selected':''}>${safe(p.name)}</option>`).join('')}</select></label>`:''}`} 
        ${joinTab?'':`<fieldset class="room-settings"><legend>Cài đặt trận</legend>${settingsFields(playerCountDraft,roundModeDraft)}</fieldset>`}
        <button class="primary" type="submit" ${connecting?'disabled':''}>${connecting?'Đang vào phòng…':joinTab?'Vào phòng':'Tạo phòng mới'}</button>
      </form>
      <a class="bank-link" href="/bank">Ngân hàng đề</a>
    </section>
  </section>`;
}

function sharePath(){return location.origin+'/?room='+encodeURIComponent(room.code)}

function lobby(){
  const connected=room.players.filter(p=>p.connected).length;
  return `<section class="lobby">
    <div class="lobby-title"><div><p class="eyebrow">PHÒNG CHỜ</p><h1>${room.settings.playerCount===1?'Luyện tập một mình':'Đợi đủ '+room.settings.playerCount+' người'}</h1></div><button class="quiet" data-action="leave">Rời phòng</button></div>
    <div class="card invite"><div><span>Mã phòng</span><strong>${safe(room.code)}</strong></div><button class="secondary" data-action="copy">Sao chép link</button></div>
    <div class="lobby-players">${Array.from({length:room.settings.playerCount},(_,i)=>{
      const p=room.players[i];
      return `<div class="lobby-player ${p?.id===room.me?'self':''}">
        <span class="avatar">${p?safe(Array.from(p.name)[0].toUpperCase()):'·'}</span>
        <div><b>${p?safe(p.name):'Đang chờ người chơi'}</b><small>${p?(p.connected?'Đã vào phòng':'Đang kết nối lại'):'Ghế trống'}</small></div>
        ${p?.id===room.me?'<span class="self-label">Bạn</span>':''}
      </div>`;
    }).join('')}</div>
    <p class="lobby-count">${connected}/${room.settings.playerCount} người đã kết nối · ${safe(roundModeName(room.settings.roundMode))} · ${safe(isPractice(room.settings.roundMode)?'Đề test v1.8':({active:'Đề mặc định',bank:'Random từng vòng',pack:'Random bộ đề',manual:'Bộ đề cố định',test:'Đề test v1.8'})[room.bankMode]??'Đề mặc định')}</p>
    ${lobbySettings()}
    ${room.owner?`<button class="primary start" data-action="start" ${connected<room.settings.playerCount||!socket.connected||room.bankLoading?'disabled':''}>${room.bankLoading?'Đang bốc đề và tải media…':'Bắt đầu trận'}</button>`:'<p class="muted waiting">Chủ phòng sẽ bắt đầu khi đủ người.</p>'}
  </section>`;
}

function nameOf(id){return room.players.find(p=>p.id===id)?.name || ''}
const phaseLabels={
  reading:'Đọc đề', 'video-countdown':'Chuẩn bị xem', video:'Đang phát',
  'shared-open':'Chờ chuông', 'shared-answer':'Trả lời',
  'keyword-open':'Giải từ khóa', 'keyword-answer':'Trả lời từ khóa',
  'steal-open':'Giành quyền', 'steal-answer':'Trả lời',
  'tie-open':'Chờ chuông', 'tie-answer':'Trả lời',
  answer:'Trả lời', package:'Chọn gói', result:'Kết quả','puzzle-reveal':'Công bố câu trả lời'
};
function scoreboard(mode='live'){
  const ranked=mode!=='live';
  const list=ranked?[...room.players].sort((a,b)=>b.score-a.score||Number(b.id===room.winner)-Number(a.id===room.winner)):room.players;
  const high=Math.max(...list.map(p=>p.score));
  return `<div class="scores ${ranked?'final-scores':''}">${list.map((p,i)=>{
    const position=1+list.filter(a=>a.score>p.score || (a.id===room.winner&&a.id!==p.id&&a.score===p.score)).length;
    const delta=p.delta>0?'+'+p.delta:p.delta<0?'−'+Math.abs(p.delta):'';
    const state=!p.connected?'Mất kết nối':p.eliminated?'Đã khóa':p.id===room.holder?'Đang trả lời':p.liveAnswer!=null?'Đáp án đã gửi':p.submitted?'Đã gửi':p.eligible?'Đang chơi':'Chờ lượt';
    const judged=!!p.result||p.timedOut;
    const verdict=p.result?(p.eliminated?'Đã khóa · Không tính điểm':p.result.correct?'Đúng':p.result.text?'Sai':'Hết giờ'):p.timedOut?'Hết giờ':room.phase==='result'&&room.round===1?(p.eliminated?'Đã khóa':'Không trả lời'):'';
    const revealing=room.phase==='puzzle-reveal';
    const resultLine=[verdict,delta].filter(Boolean).join(' · ')||(mode==='live'?'—':'');
    return `<article class="score ${p.id===room.me?'self':''} ${ranked&&(room.winner?p.id===room.winner:p.score===high)?'leader':''} ${!ranked&&p.id===room.target?'active-player':''} ${!ranked&&p.ringing?'ringing':''}" style="--rank:${i}">
      ${ranked?`<span class="placement">Hạng ${position}</span>`:''}
      <span class="player-name" title="${safe(p.name)}">${safe(p.name)}${p.id===room.me?'<small class="your-mark"> · Bạn</small>':''}</span>
      <strong>${p.score}</strong>
      ${!ranked&&p.ringing?'<span class="bell-label">🔔 Đã rung chuông</span>':''}
      ${mode==='summary'?`<span class="player-status ${p.roundDelta>0?'correct':''}">${p.roundDelta>0?'+':''}${p.roundDelta} vòng này</span>`:''}
      ${mode==='live'?`<span class="player-status ${p.result?.correct&&!p.eliminated?'correct':judged?'incorrect':''}">${revealing?(p.revealedAnswer?'Đang chấm':'Không trả lời'):room.phase==='result'||judged?resultLine:state}</span>`:''}
      ${p.liveAnswer!==null&&p.liveAnswer!==undefined?`<small class="live-answer">${safe(p.liveAnswer)}</small>`:''}
      ${revealing?`<small class="live-answer result-answer">${safe(p.revealedAnswer||'Không trả lời')}</small>`:''}
      ${!p.result&&!revealing&&p.timedOut?'<small class="live-answer result-answer">Không trả lời</small>':''}
      ${p.result?`<small class="live-answer result-answer" title="${safe(p.result.text)}">${safe(p.result.text||'Không trả lời')}</small>
      ${room.question?.kind==='speed'&&room.phase==='result'?`<small class="live-answer result-answer">${timeFormat.format(p.result.elapsed/100)} s</small>`:''}`:''}
    </article>`;
  }).join('')}</div>`;
}

function roundBar(){
  return `<div class="game-top"><div class="room-tools"><button class="room-code" data-action="copy" aria-label="Sao chép link phòng"><span>PHÒNG</span> ${safe(room.code)}</button>
    <button class="quiet" data-action="leave">Rời phòng</button></div>
    <div class="round-strip" style="grid-template-columns:repeat(${room.settings.rounds.length},minmax(0,1fr))" aria-label="Tiến độ các vòng">${room.settings.rounds.map(i=>`<span class="${i===room.round?'active':i<room.round?'past':''}">${rounds[i]}</span>`).join('')}</div></div>`;
}

function readyStage(){
  const count=room.players.filter(p=>p.ready&&p.connected).length;
  return `<section class="game">${roundBar()}<section class="card intermission">
    <p class="eyebrow">${room.round<4?`VÒNG ${room.settings.rounds.indexOf(room.round)+1} / ${room.settings.rounds.length}`:'PHÂN HẠNG NHẤT'}</p>
    <h1>${safe(room.roundName)}</h1>
    <div class="ready-list">${room.players.map(p=>`<div><b>${safe(p.name)}</b><span class="${p.ready&&p.connected?'correct':''}">${!p.connected?'Mất kết nối':p.ready?'Sẵn sàng':'Đang chờ'}</span></div>`).join('')}</div>
    ${!room.ready?`<button class="primary" data-action="ready" ${socket.connected?'':'disabled'}>Sẵn sàng</button>`:
    room.hostNext?`<button class="primary" data-action="next">Mở vòng</button>`:
    `<p class="muted">${count===room.settings.playerCount?'Chờ chủ phòng mở vòng.':count+'/'+room.settings.playerCount+' người đã sẵn sàng'}</p>`}
    </section></section>`;
}

function summaryStage(){
  return `<section class="game">${roundBar()}<section class="card intermission cutscene">
    <p class="eyebrow">${safe(room.roundName.toUpperCase())}</p><h1>Tổng kết vòng</h1>
    <p class="muted">Điểm tích lũy sau vòng này</p>${scoreboard('summary')}</section></section>`;
}

function countdownStage(){
  const cue=room.cue;
  const turn=cue.kind==='shared'?'Khởi động chung':nameOf(room.target);
  return `<section class="game">${roundBar()}<section class="card pre-roll">
    <p class="eyebrow">${safe(room.roundName)} · ${room.round===0?'Bắt đầu lượt':'Câu '+cue.index+'/'+cue.total}</p>
    <h1>${safe(turn)}</h1>
    ${packStrip()}<div class="cue-count"><strong id="cue-number" aria-hidden="true">3</strong></div>
  </section>${scoreboard()}</section>`;
}

function warmReviewStage(){
  const review=room.warmReview;
  const player=review.kind==='personal'?nameOf(review.answers[0]?.who):'Khởi động chung';
  return `<section class="game">${roundBar()}<section class="card intermission">
    <div class="review-title"><div><p class="eyebrow">ĐÁP ÁN KHỞI ĐỘNG</p><h1>${safe(player)}</h1></div>
      <span id="clock" role="timer" aria-label="Thời gian xem đáp án">15 s</span></div>
    <ol class="warm-answers">${review.answers.map(q=>{
      const who=nameOf(q.who), submitted=q.submitted?safe(q.submitted):'Không trả lời';
      const score=q.delta>0?'+'+q.delta:q.delta<0?'−'+Math.abs(q.delta):'0';
      return `<li><div class="warm-index">${q.index}</div><div>
        <p>${safe(q.text)}</p><strong class="warm-key">${safe(q.answer)}</strong>
        <small>${who?safe(who)+' · ':''}${submitted} · <span class="${q.correct?'correct':'incorrect'}">${q.correct?'Đúng':q.submitted?'Sai':'Không trả lời'}</span></small></div>
        <span class="warm-mark ${q.correct?'correct':''}" title="Điểm câu này">${score}</span></li>`;
    }).join('')}</ol>
  </section>${scoreboard()}</section>`;
}

function packStrip(){
  const f=room.finish;
  if(!f?.pack)return '';
  return `<div class="finish-pack"><span>Gói của ${safe(nameOf(room.target))}</span>${f.pack.map((points,i)=>`<b class="pack-tile ${room.phase==='package-reveal'?'':i===f.item?'current':i<f.item?'done':''}">${points} đ</b>`).join('')}</div>`;
}
function packageRevealStage(){
  return `<section class="game">${roundBar()}<section class="card intermission package-reveal"><p class="eyebrow">VỀ ĐÍCH · GÓI ĐÃ CHỌN</p><h1>${safe(nameOf(room.target))}</h1>${packStrip()}<p class="muted">Tổng ${room.finish.pack.reduce((a,b)=>a+b,0)} điểm · <span id="clock" role="timer">3 s</span></p></section>${scoreboard()}</section>`;
}
function starStage(){
  const f=room.finish, mine=room.target===room.me;
  const question=f.item+1, points=f.pack[f.item];
  return `<section class="game">${roundBar()}<section class="card intermission">
    <div class="review-title"><div><p class="eyebrow">VỀ ĐÍCH · CÂU ${question}/3 · ${points} ĐIỂM</p>
    <h1>Chọn Ngôi sao hy vọng?</h1></div><span id="clock" role="timer">—</span></div>
    ${packStrip()}<p class="muted">${f.starUsed?safe(nameOf(room.target))+' đã dùng Ngôi sao hy vọng trong lượt này.':
    mine?'Đúng được nhân đôi điểm câu hỏi, sai bị trừ số điểm của câu.':
    'Chờ '+safe(nameOf(room.target))+' quyết định trước khi mở câu hỏi.'}</p>
    ${mine?`<div class="star-actions">${f.starUsed?'':`<button class="primary" data-action="star" data-use-star="yes">Đặt ngôi sao</button>`}
      <button class="secondary" data-action="star" data-use-star="no">${f.starUsed?'Tiếp tục':'Bỏ qua'}</button></div>`:''}
  </section>${scoreboard()}</section>`;
}

function mediaFor(q){
  const m=q?.media;
  if(!m)return '';
  if(m.type==='image')return `<div class="media-frame"><img src="${safe(m.src)}" alt="Hình minh họa câu hỏi"></div>`;
  const video=m.type==='video', tag=video?'video':'audio', label=video?'Video':'Âm thanh';
  return `<div class="media-frame question-media ${tag}-frame">
    <${tag} src="${safe(m.src)}" ${video?'playsinline disablepictureinpicture':''} preload="auto" aria-label="${label} câu hỏi"></${tag}>
    ${room.phase==='video-countdown'?`<div class="video-count"><span>${label.toUpperCase()} BẮT ĐẦU SAU</span><strong id="video-number">3</strong></div>`:''}
    <button type="button" class="secondary media-play" data-action="play-media" hidden>Phát ${label.toLowerCase()}</button>
    <p class="muted media-notice" role="status" hidden></p>
    </div>`;
}

const piecePositions=['left-top','right-top','right-bottom','left-bottom','center'];
const clueLetters=text=>text?.normalize('NFC').toLocaleUpperCase('vi-VN').match(/[\p{L}\p{N}]/gu)??[];
function puzzleBoard(){
  const p=room.puzzle;
  if(!p)return '';
  return `<section class="puzzle-layout" aria-label="Bảng vượt chướng ngại vật">
    <div class="puzzle-picture" aria-label="Hình gợi ý được che bởi năm mảnh">
      ${p.board?`<img src="${safe(p.board.src)}" alt="Ảnh gợi ý Vượt chướng ngại vật">`:''}
      ${!p.board?p.pieces.map((t,i)=>t.media?`<img class="piece-image ${t.fullImage?'shape '+piecePositions[i]:''}" src="${safe(t.media.src)}" alt="">`:'').join(''):''}
      ${!p.board?p.pieces.map((t,i)=>t.media?'':`<div class="shape ${piecePositions[i]} ${t.status} ${p.activeTile===i?'active':''}"><b>${i===4?'':i+1}</b></div>`).join(''):''}
    </div>
    <div class="puzzle-info">
      <div class="puzzle-heading">Chướng ngại vật có ${p.keywordLength} ký tự</div>
      <div class="letter-rows" aria-label="Các hàng ngang">
        ${p.pieces.slice(0,4).map((row,i)=>{
          const letters=clueLetters(row.text);
          const label=`Hàng ${i+1}, ${row.length} ký tự`;
          const clickable=room.owner&&p.available.includes(i);
          return `<div class="letter-row ${row.status} ${p.activeTile===i?'active':''}" aria-label="${safe(row.text?label+', '+row.text:label)}">
            <div class="letter-cells" aria-hidden="true">${Array.from({length:row.length},(_,j)=>`<span>${safe(letters[j])}</span>`).join('')}</div>
            <small class="letter-count" aria-hidden="true">${row.length} ô</small>
            ${clickable?`<button class="row-number" data-action="row" data-index="${i}" aria-label="Mở ${label.toLowerCase()}">${i+1}</button>`:`<span class="row-number" aria-hidden="true">${i+1}</span>`}
          </div>`;
        }).join('')}
      </div>
      ${p.pieces[4].text?`<p class="center-clue">Ô trung tâm · ${safe(p.pieces[4].text)}</p>`:''}
      ${p.eliminated?'<p class="muted">Bạn đã mất quyền chơi VCNV.</p>':p.canRing?
      `<button type="button" class="secondary keyword-bell" data-action="buzz-keyword">Chuông giải từ khóa <small>+${p.bonus}</small></button>`:''}
      ${p.queue>1?`<small class="muted">${p.queue} người trong hàng đợi chuông</small>`:''}
    </div>
  </section>`;
}

function selectionStage(){
  const rows=room.phase==='row-choice';
  return `<section class="game">${roundBar()}<section class="card intermission">
    <p class="eyebrow">${safe(room.roundName.toUpperCase())}</p>
    <h1>${rows?'Chọn hàng ngang':'Chọn gói 20/30 điểm'}</h1>
    ${rows?
      `<p class="muted">Chủ phòng mở một hàng ngang cho cả phòng.</p>
      ${puzzleBoard()}`:
      `<p class="muted">${safe(nameOf(room.target))} chọn ba mức điểm. Có thể chọn Ngôi sao hy vọng trước một câu, tối đa một lần.</p>
      ${room.target===room.me?`<form id="package-form"><div class="package-fields">${[0,1,2].map(i=>`<label>Câu ${i+1}<select name="points${i}"><option value="20">20 điểm</option><option value="30">30 điểm</option></select></label>`).join('')}</div>
      <button class="primary" type="submit">Xác nhận gói</button></form>`:''}
      <span id="clock" role="timer">—</span>`}
    </section>${scoreboard()}</section>`;
}

function questionRule(q){
  const who=safe(nameOf(room.holder||room.target));
  if(room.phase==='puzzle-reveal')return 'Công bố các câu trả lời. Máy đang kiểm tra đáp án.';
  if(q.unscored)return 'Câu tham khảo, không tính điểm.';
  if(q.kind==='speed'&&q.media?.type==='video'&&room.phase==='video')return 'Đồng hồ trả lời chạy cùng video. Video kết thúc là khóa đáp án.';
  if(room.phase==='reading'&&room.round===0)return 'Chỉ gửi một lần. Máy chấm ngay và chuyển câu.';
  if(room.phase==='reading')return 'Có thể gõ và gửi ngay. Gửi trước giờ trả lời được tính 0 giây.';
  if(q.kind==='speed'&&['audio','video'].includes(q.media?.type)){
    return q.media.type==='video'?'Có thể gửi trước; đồng hồ trả lời chạy đúng trong thời gian video.':'Có thể gửi ngay; đồng hồ trả lời bắt đầu sau khi phát media.';
  }
  if(room.phase==='video'&&room.mediaDone)return 'Đã xem xong. Chờ những người chơi khác.';
  if(['video-countdown','video'].includes(room.phase))return 'Có thể gửi đáp án ngay; thời gian trả lời bắt đầu sau media.';
  if(room.mediaTimedOut&&room.phase==='answer')return 'Đã hết thời gian chờ media. Bạn vẫn có đủ thời gian trả lời.';
  if(room.phase==='shared-open')return 'Bấm chuông giành quyền hoặc gửi ngay. Một lần gửi · Đúng +10, sai −5.';
  if(room.phase==='steal-open')return 'Những người còn lại có 5 giây để giành quyền cướp điểm.';
  if(room.phase==='tie-open')return 'Các thí sinh đồng điểm dẫn đầu được quyền bấm chuông.';
  if(room.phase==='keyword-open')return 'Gửi từ khóa; máy chấm khi hết giờ.';
  if(room.holder)return who+' đang có quyền trả lời.'+(room.round===3?' Kết quả chỉ hiện khi hết giờ.':'');
  if(q.kind==='personal')return who+' · Chỉ gửi một lần · Đúng +10 điểm.';
  if(q.kind==='speed')return 'Máy chấm đáp án cuối khi hết giờ và xếp các đáp án đúng theo thời gian gửi.';
  if(q.kind==='puzzle-row'||q.kind==='puzzle-center')return 'Mọi đáp án đúng đều được +10. Có người đúng thì mảnh ghép mở.';
  if(q.kind==='finish')return who+' · '+q.points+' điểm'+(room.finish.star?' · Ngôi sao hy vọng':'')+' · Chấm khi hết giờ.';
  return '';
}

function questionStage(){
  const q=room.question,result=room.phase==='result';
  const showClock=room.deadline&&(room.mediaConcurrent||!['video','video-countdown'].includes(room.phase));
  const eligible=room.canAnswer && socket.connected;
  const enabled=eligible&&!submitting;
  const title=q.kind==='puzzle-row'?'Hàng ngang '+q.index:q.kind==='puzzle-center'?'Ô trung tâm':q.kind==='keyword'?'Từ khóa':q.kind==='shared'?'Chung · Câu '+q.index+'/'+q.total:q.kind==='personal'?'Cá nhân · Câu '+q.index+'/'+q.total:'Câu '+q.index+(q.kind==='tie'?'':'/'+q.total);
  let action='';
  if(result){
    action=room.hostNext?`<button class="primary next-question" data-action="next">${q.kind==='keyword'||q.kind==='speed'&&q.index===q.total?'Tổng kết vòng':'Chuyển câu'}</button>`:
      [1,2].includes(room.round)?'<p class="result-next">Chờ chủ phòng chuyển câu.</p>':'';
  }else if(room.canBuzz&&!eligible){
    action='<button class="primary next-question" data-action="buzz">Bấm chuông</button>';
  }else if(eligible){
    action=`<form id="answer-form" class="answer-form">
      <label class="visually-hidden" for="answer-text">Đáp án của bạn</label>
      <input id="answer-text" name="answer" type="text" placeholder="Gõ đáp án của bạn" value="${safe(answerDraft)}" maxlength="180" autocomplete="off" autocapitalize="none" enterkeyhint="send" ${enabled?'':'disabled'} required>
      <button type="submit" class="primary" ${enabled?'':'disabled'}>${submitting?'Đang gửi':room.submitted&&room.canRevise?'Gửi lại':'Gửi'}</button>
    </form>${room.canBuzz?'<button class="primary next-question" data-action="buzz">Bấm chuông</button>':''}${room.submitted&&room.canRevise?'<p class="muted submitted-note">Đã ghi nhận. Bạn có thể gửi lại trước khi hết giờ.</p>':''}`;
  }
  return `<section class="game">${roundBar()}
    ${packStrip()}<div class="card question-card ${room.finish?.star&&!result?'has-star':''}">
      ${room.finish?.star&&!result?'<span class="hope-star" role="img" aria-label="Ngôi sao hy vọng">★</span>':''}
      <div class="question-top"><span>${safe(room.roundName)} · ${title}</span>
        ${showClock?`<div class="phase-clock"><small>${phaseLabels[room.phase]||''}</small><b id="clock" role="timer">—</b></div>`:
      room.phase==='video'?'<small>Đang phát media</small>':''}</div>
      ${showClock?'<div class="progress"><i id="time-bar"></i></div>':''}
      <div class="question-body">
      ${puzzleBoard()}
      <p class="rule">${questionRule(q)}</p><h1 class="question-text ${q.media?'with-media':''}" data-length="${q.text.length>260?'long':q.text.length>110?'medium':'short'}">${safe(q.text)}</h1>
      ${mediaFor(q)}
      ${result&&!q.unscored?(q.answer?`<div class="official-answer"><span>Đáp án</span><strong>${safe(q.answer)}</strong></div>`:'<p class="rule">Không có đáp án đúng. Mảnh ghép đã khóa.</p>'):''}</div>
    </div>
    ${action}${scoreboard()}
  </section>`;
}
function finish(){
  const winner=nameOf(room.winner);
  const allOnline=room.players.every(p=>p.connected)&&room.players.length===room.settings.playerCount;
  return `<section class="game">${roundBar()}<section class="card intermission cutscene"><p class="eyebrow">KẾT THÚC TRẬN</p>
    <h1>Tổng điểm</h1><p class="muted">${safe(winner)} về nhất${room.bankName?' · Bộ đề: '+safe(room.bankName):''}</p>
    ${scoreboard('finished')}
    ${lobbySettings()}
    <div class="finish-actions">${room.owner?`<button class="primary" data-action="start" ${allOnline&&socket.connected&&!room.bankLoading?'':'disabled'}>${room.bankLoading?'Đang bốc đề…':'Chơi lại'}</button>`:''}<button class="secondary" data-action="leave">Rời phòng</button></div>
  </section></section>`;
}

function renderChat(){
  chatBox.hidden=!room;
  if(!room){chatBox.innerHTML='';return}
  if(!chatBox.firstChild){
    chatBox.innerHTML=`<details><summary>Chat phòng <span class="chat-unread" aria-live="polite" hidden></span></summary><div class="chat-panel">
      <div id="chat-log" role="log" aria-label="Chat phòng"></div><form id="chat-form">
        <label class="visually-hidden" for="chat-input">Tin nhắn</label><input id="chat-input" name="text" maxlength="200" placeholder="Nhắn cho cả phòng" autocomplete="off" required><button class="secondary" type="submit">Gửi</button>
      </form></div></details>`;
  }
  const details=chatBox.querySelector('details');
  details.ontoggle=()=>{if(details.open&&!document.hidden){unreadChat=0;updateChatBadge();}};
  updateChatBadge();
  const log=chatBox.querySelector('#chat-log');
  log.innerHTML=messages.map(m=>`<p><b>${safe(m.name)}</b> <span>${safe(m.text)}</span></p>`).join('');
  log.scrollTop=log.scrollHeight;
}
function updateChatBadge(){
  const summary=chatBox.querySelector('summary'),badge=chatBox.querySelector('.chat-unread');
  if(!badge)return;
  summary.classList.toggle('has-unread',unreadChat>0);
  badge.hidden=unreadChat===0;
  badge.textContent=unreadChat>99?'99+':String(unreadChat);
  badge.setAttribute('aria-label',unreadChat+' tin nhắn mới');
}
chatBox.addEventListener('click',enableAudio);
document.addEventListener('pointerdown',enableAudio);
document.addEventListener('keydown',enableAudio);
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&chatBox.querySelector('details')?.open){unreadChat=0;updateChatBadge();}
});
chatBox.addEventListener('submit',event=>{
  event.preventDefault();
  const input=chatBox.querySelector('#chat-input'),text=input.value.trim();
  if(text)emit('chat',{text},reply=>{if(reply?.ok&&input.value.trim()===text)input.value=''});
});

function releaseQuestionMedia(){
  if(questionMedia){questionMedia.pause();questionMedia.onloadedmetadata=null;questionMedia.onended=null;questionMedia.onerror=null;}
  questionMedia=null;
  questionMediaKey=null;
}

function showMediaStatus(element, message, offerPlay){
  const frame=element.closest('.question-media');
  if(!frame)return;
  const button=frame.querySelector('.media-play'), notice=frame.querySelector('.media-notice');
  button.hidden=!offerPlay;
  notice.textContent=message;
  notice.hidden=!message;
}

function syncQuestionMedia(element, manual=false){
  if(!element||!room)return;
  const started=room.videoStartedAt, key=questionMediaKey, waitForEnd=room.mediaWaiting, phaseKey=room.answerKey;
  if(started==null){
    element.pause();
    element.onloadedmetadata=null;
    showMediaStatus(element,'',false);
    return;
  }
  const current=()=>questionMedia===element&&questionMediaKey===key&&room?.videoStartedAt===started;
  const concurrent=room.mediaConcurrent;
  const reportEnded=()=>{
    if(!current())return;
    showMediaStatus(element,waitForEnd?'Đã phát xong · Chờ bắt đầu tính giờ.':'Đã phát xong.',false);
    if(concurrent){element.dataset.answerLocked='true';lockVideoAnswer();}
    if((!waitForEnd&&!concurrent)||room.mediaDone||element.dataset.ending===phaseKey||!socket.connected)return;
    element.dataset.ending=phaseKey;
    socket.timeout(4500).emit('media-ended',{id:phaseKey},(error,reply)=>{
      delete element.dataset.ending;
      if((error||!reply?.ok)&&current()&&!room.mediaDone)showMediaStatus(element,'Chưa xác nhận được media. Bấm để thử lại.',true);
    });
  };
  const play=async()=>{
    if(!current()||(concurrent&&element.dataset.answerLocked==='true'))return;
    const elapsed=Math.max(0,(Date.now()+clockOffset-started)/1000);
    if(waitForEnd&&(element.ended||room.mediaDone)){reportEnded();return;}
    if(!waitForEnd&&Number.isFinite(element.duration)&&elapsed>=element.duration){
      element.pause();
      showMediaStatus(element,'Đã phát xong.',false);
      if(concurrent)reportEnded();
      return;
    }
    // In sequential media phases play the whole clip, even after buffering.
    if(!waitForEnd&&Math.abs(element.currentTime-elapsed)>.45)element.currentTime=elapsed;
    if(manual)delete element.dataset.requiresTap;
    element.muted=!soundOn||element.dataset.requiresTap==='true';
    if(!manual&&element.dataset.requiresTap==='true'){
      showMediaStatus(element,'Trình duyệt cần một lần bấm để phát có tiếng.',true);
      return;
    }
    try{
      await element.play();
      if(current())showMediaStatus(element,'',false);
    }catch(error){
      if(!current()||error.name==='AbortError')return;
      if(error.name!=='NotAllowedError'){
        showMediaStatus(element,'Không phát được media. Kiểm tra kết nối hoặc định dạng.',false);
        return;
      }
      element.dataset.requiresTap='true';
      if(!waitForEnd&&element.tagName==='VIDEO'&&soundOn){
        element.muted=true;
        await element.play().catch(()=>{});
      }
      if(current())showMediaStatus(element,'Bấm để tiếp tục phát có tiếng.',true);
    }
  };
  element.onerror=()=>{if(current())showMediaStatus(element,'Không tải được media câu hỏi.',false);};
  element.onended=reportEnded;
  element.onplaying=()=>{if(concurrent&&current()&&Number.isFinite(element.duration)){const elapsed=Math.max(0,(Date.now()+clockOffset-started)/1000);if(elapsed>=element.duration){element.pause();reportEnded();}else if(Math.abs(element.currentTime-elapsed)>.6)element.currentTime=elapsed;}};
  if(element.readyState)void play();
  else{
    element.onloadedmetadata=()=>void play();
    if(manual){
      element.muted=!soundOn;
      element.play().catch(error=>{
        if(current()&&error.name==='NotAllowedError')showMediaStatus(element,'Bấm để phát media.',true);
      });
    }
  }
}

function render(){
  const questionKey=room?.canAnswer?room.code+':'+room.answerKey:null;
  const currentForm=document.querySelector('#answer-form');
  const oldInput=currentForm?.querySelector('input');
  const restoreFocus=oldInput&&document.activeElement===oldInput;
  const selection=restoreFocus?[oldInput.selectionStart,oldInput.selectionEnd]:null;
  const media=room?.question?.media;
  const mediaKey=media&&media.type!=='image'?room.question.id+':'+media.src:null;
  if(questionKey&&questionKey===visibleQuestion&&currentForm){
    currentForm.querySelector('input').disabled=submitting||!socket.connected;
    const button=currentForm.querySelector('button');
    button.disabled=submitting||!socket.connected;
    button.textContent=submitting?'Đang gửi':room.submitted&&room.canRevise?'Gửi lại':'Gửi';
    document.querySelector('.scores').outerHTML=scoreboard();
    if(room.submitted&&room.canRevise&&!document.querySelector('.submitted-note')){
      currentForm.insertAdjacentHTML('afterend','<p class="muted submitted-note">Đã ghi nhận. Bạn có thể gửi lại trước khi hết giờ.</p>');
    }
  }else{
    if(!room)app.innerHTML=home();
    else if(room.phase==='waiting')app.innerHTML=lobby();
    else if(room.phase==='round-ready')app.innerHTML=readyStage();
    else if(room.phase==='round-summary')app.innerHTML=summaryStage();
    else if(room.phase==='question-countdown')app.innerHTML=countdownStage();
    else if(room.phase==='warm-review')app.innerHTML=warmReviewStage();
    else if(room.phase==='package-reveal')app.innerHTML=packageRevealStage();
    else if(room.phase==='star-choice')app.innerHTML=starStage();
    else if(room.phase==='finished')app.innerHTML=finish();
    else if(['row-choice','package'].includes(room.phase))app.innerHTML=selectionStage();
    else app.innerHTML=questionStage();
    const node=app.querySelector('.question-media video,.question-media audio');
    if(node){
      if(questionMedia&&questionMediaKey===mediaKey)node.replaceWith(questionMedia);
      else{
        releaseQuestionMedia();
        questionMedia=node;
        questionMediaKey=mediaKey;
      }
      syncQuestionMedia(questionMedia);
    }else releaseQuestionMedia();
  }
  if(restoreFocus&&selection&&room?.canAnswer){const input=app.querySelector('#answer-text');if(input&&!input.disabled){input.focus({preventScroll:true});input.setSelectionRange(...selection);}}
  if(AUTO_FOCUS&&room?.canAnswer&&!restoreFocus&&!document.activeElement?.matches?.('input,textarea,select')){
    const input=app.querySelector('#answer-text');
    if(input&&!input.disabled)input.focus({preventScroll:true});
  }
  visibleQuestion=questionKey;
  if(!!room===chatBox.hidden)renderChat();
  updateClock();
}

function lockVideoAnswer(){
  if(!room?.mediaConcurrent)return;
  const locked=room.mediaDone||questionMedia?.dataset.answerLocked==='true'||Date.now()+clockOffset>=room.deadline;
  if(Date.now()+clockOffset>=room.deadline)questionMedia?.pause();
  if(locked)document.querySelectorAll('#answer-form input,#answer-form button').forEach(el=>el.disabled=true);
}
function updateClock(){
  lockVideoAnswer();
  const clock=document.querySelector('#clock');
  if(!room||!room.deadline)return;
  const left=Math.max(0,room.deadline-Date.now()-clockOffset), seconds=Math.ceil(left/1000);
  if(clock)clock.textContent=room.mediaConcurrent?timeFormat.format(Math.ceil(left/10)/100)+' s':room.phase==='reading'
    ? readingFormat.format(Math.ceil(left/100)/10)+' s'
    : timeFormatLabel(seconds);
  const fill=document.querySelector('#time-bar');
  if(fill)fill.style.transform='scaleX('+Math.min(1,left/room.duration)+')';
  const urgent=seconds>0&&seconds<=3&&(room.canAnswer||room.canBuzz);
  clock?.classList.toggle('urgent',urgent);
  if(fill)fill.classList.toggle('urgent',urgent);
  const count=document.querySelector('#video-number,#cue-number');
  if(count && count.textContent!==String(Math.max(1,seconds))){
    count.textContent=String(Math.max(1,seconds));
    count.parentElement.dataset.beat=String(seconds);
  }
  const beforeQuestion=['video-countdown','question-countdown'].includes(room.phase);
  if(seconds!==lastTick&&(urgent||beforeQuestion&&seconds>0)){
    tone(seconds===1?'last':'tick');
    lastTick=seconds;
  }
}
setInterval(updateClock,90);

app.addEventListener('input',event=>{
  const n=event.target.name;
  if(n==='name')nameDraft=event.target.value;
  if(n==='password')passwordDraft=event.target.value;
  if(n==='bankMode'){bankChoiceMade=true;bankMode=event.target.value;render();}
  if(n==='bankId')bankId=event.target.value;
  if(event.target.closest('#settings-form')&&n==='roundMode'){const count=event.target.form.elements.playerCount;count.disabled=isPractice(event.target.value);if(count.disabled)count.value='1';}
  if(event.target.closest('#entry-form')&&['playerCount','roundMode'].includes(n)){
    if(n==='playerCount')playerCountDraft=Number(event.target.value);else roundModeDraft=event.target.value;
    if(isPractice(roundModeDraft)){playerCountDraft=1;bankMode='test';bankChoiceMade=true;}
    if(bankMode==='bank'&&!bankReady())bankMode='active';
    render();
  }
  if(n==='code'){codeDraft=event.target.value.toUpperCase();event.target.value=codeDraft}
  if(n==='answer')answerDraft=event.target.value;
});

app.addEventListener('click',event=>{
  enableAudio();
  const target=event.target.closest('[data-tab],[data-action]');
  if(!target||target.disabled)return;
  if(target.dataset.tab){homeTab=target.dataset.tab;render();return}
  if(target.dataset.action==='copy'){
    if(navigator.clipboard)navigator.clipboard.writeText(sharePath()).then(()=>notify('Đã sao chép link mời.'),()=>notify('Chia sẻ địa chỉ đang mở hoặc mã phòng.'));
    else notify('Chia sẻ địa chỉ đang mở hoặc mã phòng.');
  }
  const id=room?.answerKey;
  if(target.dataset.action==='play-media')syncQuestionMedia(questionMedia,true);
  if(target.dataset.action==='start')emit('start',{},()=>{});
  if(target.dataset.action==='ready')emit('ready',{id});
  if(target.dataset.action==='next')emit('next',{id});
  if(target.dataset.action==='row')emit('choose-row',{id,index:Number(target.dataset.index)});
  if(target.dataset.action==='star')emit('choose-star',{id,useStar:target.dataset.useStar==='yes'});
  if(target.dataset.action==='buzz')emit('buzz',{id,kind:'question'});
  if(target.dataset.action==='buzz-keyword')emit('buzz',{id,kind:'keyword'});
  if(target.dataset.action==='leave'){
    if(socket.connected)emit('leave',{},reply=>{if(reply?.ok)reset()});else reset();
  }
});

app.addEventListener('focusout',event=>{
  if(!AUTO_FOCUS||event.target.id!=='answer-text')return;
  setTimeout(()=>{
    if(!room?.canAnswer)return;
    const active=document.activeElement;
    if(active&&active!==document.body&&active.matches('input,textarea,select,button,summary,a'))return;
    const input=app.querySelector('#answer-text');
    if(input&&!input.disabled)input.focus({preventScroll:true});
  },0);
});

app.addEventListener('submit',event=>{
  event.preventDefault();
  enableAudio();
  if(event.target.id==='settings-form'){
    const fields=new FormData(event.target);
    emit('settings',{playerCount:isPractice(fields.get('roundMode'))?1:Number(fields.get('playerCount')),roundMode:fields.get('roundMode')});
    return;
  }
  if(event.target.id==='package-form'){
    const fields=new FormData(event.target);
    emit('choose-package',{id:room.answerKey,pack:[0,1,2].map(i=>Number(fields.get('points'+i)))});
    return;
  }
  if(event.target.id==='entry-form'){
    const name=nameDraft.trim();
    if(homeTab==='join'){join({name,code:codeDraft});return}
    connecting=true;
    const sent=emit('create',{name,bankMode,bankId,playerCount:playerCountDraft,roundMode:roundModeDraft,password:passwordDraft},reply=>{
      connecting=false;
      if(reply?.ok)enter(reply);else render();
    });
    if(!sent)connecting=false;
    render();
    return;
  }
  if(event.target.id==='answer-form'&&room?.canAnswer&&!submitting&&answerDraft.trim()){
    if(room.mediaConcurrent&&(room.mediaDone||questionMedia?.dataset.answerLocked==='true'||Date.now()+clockOffset>=room.deadline))return;
    const id=room.submissionKey||room.answerKey;
    submitting=true;
    const sent=emit('answer',{id,text:answerDraft.trim()},reply=>{
      if((room?.submissionKey||room?.answerKey)!==id)return;
      submitting=false;
      if(reply?.ok)notify('Đã gửi đáp án.');
      render();
    });
    if(!sent)submitting=false;
    render();
  }
});

const soundButton=document.createElement('button');
soundButton.type='button';
soundButton.className='sound-toggle';
status.before(soundButton);
function updateSoundButton(){
  soundButton.textContent=soundOn?'Âm thanh bật':'Âm thanh tắt';
  soundButton.setAttribute('aria-pressed',String(soundOn));
}
soundButton.onclick=()=>{
  soundOn=!soundOn;
  sessionStorage.setItem('olympia-sound',soundOn?'on':'off');
  updateSoundButton();
  if(soundOn)enableAudio();
  if(questionMedia)syncQuestionMedia(questionMedia,true);
};
updateSoundButton();

render();

loadSources();
setInterval(loadSources,15000);
