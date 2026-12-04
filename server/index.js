import { createServer } from 'node:http';
import { timingSafeEqual, randomInt } from 'node:crypto';
import { loadWorkbook } from './bank.js';
import { driveClient } from './drive.js';
import { createCatalog } from './catalog.js';
import { localBank } from './local-bank.js';
import { mediaMime } from './media-types.js';
import { useQuestionBank, makeDeck, makeMediaTestDeck } from './questions.js';
import { readFile, readdir } from 'node:fs/promises';
import { Server } from 'socket.io';
import { answer, buzz, choosePackage, chooseRow, chooseStar, code, expire, expiryAt, hostNext, mediaEnded, mediaFor, newRoom, player, roomCodes, roomSettings, practiceRounds, configureRoom, setReady, start, view } from './game.js';

const files = new Map();
const mime = {
  'index.html':'text/html; charset=utf-8',
  'style.css':'text/css; charset=utf-8',
  'app.js':'text/javascript; charset=utf-8',
  'bank.html':'text/html; charset=utf-8',
  'bank-edit.js':'text/javascript; charset=utf-8',
  'bank-contribute.js':'text/javascript; charset=utf-8',
  'hero.webp':'image/webp'
};
for(const [file,type] of Object.entries(mime)){
  const body=await readFile(new URL('../public/'+file,import.meta.url));
  files.set('/'+file,{body,type});
}
const assets=new Map();
const mediaDirectory=new URL('./media/',import.meta.url);
for(const name of await readdir(mediaDirectory)){
  const type=/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(name)&&mediaMime(name);
  if(!type)continue;
  const body=await readFile(new URL(name,mediaDirectory));
  assets.set(name,{body,type});
}
const template=await readFile(new URL('bank-template.xlsx',mediaDirectory));
const drive=driveClient();
const local=localBank(drive);
const catalog=createCatalog(local,assets);
const refresh=()=>catalog.refresh().catch(e=>console.warn('Đồng bộ ngân hàng: '+e.message));
if(drive.configured)setTimeout(refresh,1000).unref();
else await refresh();
setInterval(refresh,300000).unref();
let activeAssets=assets,activeSource={type:'sample',name:'Đề mẫu tích hợp'};
let importing=false, preparing=0;
const countBank=bank=>bank.warmup.length+bank.speed.length+bank.finish.length+6*bank.puzzles.length+(bank.tie?.length??0);
function activate(bundle){useQuestionBank(bundle.bank);activeAssets=bundle.assets;activeSource=bundle.source;}

function mp4DurationMs(buf){
  if(!Buffer.isBuffer(buf)||buf.length<32)return 0;
  const findBox=(start,end,target)=>{
    let pos=start;
    while(pos+8<=end){
      let size=buf.readUInt32BE(pos);
      const type=buf.toString('ascii',pos+4,pos+8);
      let header=8;
      if(size===1){
        if(pos+16>end)break;
        size=Number(buf.readBigUInt64BE(pos+8));
        header=16;
      }else if(size===0){
        size=end-pos;
      }
      if(!Number.isFinite(size)||size<header||pos+size>end)break;
      if(type===target)return {payload:pos+header,end:pos+size};
      pos+=size;
    }
    return null;
  };
  const moov=findBox(0,buf.length,'moov');
  if(!moov)return 0;
  const mvhd=findBox(moov.payload,moov.end,'mvhd');
  if(!mvhd||mvhd.payload+20>mvhd.end)return 0;
  const version=buf[mvhd.payload];
  let timescale=0,duration=0;
  if(version===0&&mvhd.payload+20<=mvhd.end){
    timescale=buf.readUInt32BE(mvhd.payload+12);
    duration=buf.readUInt32BE(mvhd.payload+16);
  }else if(version===1&&mvhd.payload+32<=mvhd.end){
    timescale=buf.readUInt32BE(mvhd.payload+20);
    duration=Number(buf.readBigUInt64BE(mvhd.payload+24));
  }
  if(!timescale||!Number.isFinite(duration)||duration<=0)return 0;
  return Math.round((duration/timescale)*1000);
}

async function resolveSpeedVideoDurations(deck,mediaAssets){
  for(const q of deck?.speed??[]){
    if(q.mediaType!=='video'||!q.media)continue;
    let buf=mediaAssets?.get(q.media)?.body;
    if(!buf&&q.media.startsWith('https://')){
      try{
        const res=await fetch(q.media,{signal:AbortSignal.timeout(15000)});
        if(res.ok)buf=Buffer.from(await res.arrayBuffer());
      }catch{}
    }
    const ms=mp4DurationMs(buf);
    if(ms>=1000&&ms<=600000)q.videoMs=ms;
  }
}

const configWorkbook=await readFile(new URL('./custom-bank.xlsx',import.meta.url)).catch(err=>{
  if(err.code==='ENOENT')return null;
  throw err;
});
if(configWorkbook){
  try{activate({bank:await loadWorkbook(configWorkbook,assets),assets,source:{type:'excel',name:'custom-bank.xlsx'}})}
  catch(error){console.warn('Đang dùng đề mẫu. Tệp server/custom-bank.xlsx chưa hợp lệ: '+error.message)}
}
if(drive.configured&&process.env.OLYMPIA_DRIVE_DEFAULT_FILE_ID){
  try{activate(await drive.importBank(process.env.OLYMPIA_DRIVE_DEFAULT_FILE_ID,assets));console.log('Đã đồng bộ đề Drive mặc định.')}
  catch(error){console.warn('Không đồng bộ được đề Drive mặc định; giữ đề dự phòng: '+error.message)}
}
const editorKey=Buffer.from(process.env.OLYMPIA_EDITOR_KEY||'');
const contributionKey=Buffer.from(process.env.OLYMPIA_CONTRIBUTION_KEY ?? 'nhapdelegit');
const adminPassword=Buffer.from(process.env.OLYMPIA_ADMIN_PASSWORD||'');

async function contribute(req,res){
  if(req.method!=='POST'){res.writeHead(405).end();return;}
  const supplied=Buffer.from((req.headers.authorization||'').replace(/^Bearer /,''));
  if(!contributionKey.length||supplied.length!==contributionKey.length||!timingSafeEqual(contributionKey,supplied)){
    req.resume();respondJSON(res,403,{error:'Mật khẩu nhập đề chưa đúng.'});return;
  }
  const contentType=req.headers['content-type']||'';
  if(!contentType.startsWith('multipart/form-data;')){
    req.resume();respondJSON(res,400,{error:'Yêu cầu nhập đề chưa đúng định dạng.'});return;
  }
  const limit=64*1024*1024;
  let size=0;const parts=[];
  for await(const part of req){
    size+=part.length;
    if(size>limit){respondJSON(res,413,{error:'Tổng file đính kèm tối đa 64 MB.'});return;}
    parts.push(part);
  }
  try{
    const form=await new Response(Buffer.concat(parts),{headers:{'Content-Type':contentType}}).formData();
    const entry=await local.save(form);
    await catalog.refresh(true);
    respondJSON(res,201,{ok:true,...entry});
  }catch(error){respondJSON(res,400,{error:error.message});}
}
const rooms = new Map();
const namedLimit = 200;
const ttl = 2*60*60*1000;
const bodyHeaders = {
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' https: blob:; connect-src 'self' ws: wss:; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer'
};
function serveMedia(req,res,asset){
  if(!asset){res.writeHead(404).end();return}
  const size=asset.body.length;
  const headers={...bodyHeaders,'Content-Type':asset.type,'Cache-Control':'private, max-age=3600','Accept-Ranges':'bytes'};
  let start=0,end=size-1;
  if(req.headers.range){
    const parts=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(parts&&(parts[1]||parts[2])){
      if(!parts[1])start=Math.max(0,size-Number(parts[2]));
      else{
        start=Number(parts[1]);
        if(parts[2])end=Math.min(end,Number(parts[2]));
      }
    }
    if(!parts||(!parts[1]&&!parts[2])||start>end||start>=size){
      res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return;
    }
    headers['Content-Range']=`bytes ${start}-${end}/${size}`;
  }
  headers['Content-Length']=end-start+1;
  res.writeHead(req.headers.range?206:200,headers);
  res.end(req.method==='HEAD'?undefined:asset.body.subarray(start,end+1));
}

function respondJSON(res,status,value){
  res.writeHead(status,{...bodyHeaders,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}).end(JSON.stringify(value));
}

async function manageBank(req,res,path){
  if(editorKey.length<16){
    respondJSON(res,503,{error:'Đặt OLYMPIA_EDITOR_KEY dài ít nhất 16 ký tự trong biến môi trường máy chủ.'});
    return;
  }
  const supplied=Buffer.from((req.headers.authorization||'').replace(/^Bearer /,''));
  if(supplied.length!==editorKey.length||!timingSafeEqual(editorKey,supplied)){
    respondJSON(res,403,{error:'Mã quản trị chưa đúng.'});return;
  }
  if(path==='/api/bank-template'&&req.method==='GET'){
    res.writeHead(200,{
      ...bodyHeaders,'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition':'attachment; filename="Olympia-Mau-De.xlsx"','Cache-Control':'no-store'
    }).end(template);
    return;
  }
  if(path==='/api/catalog-sync'&&req.method==='POST'){
    try{await catalog.refresh();respondJSON(res,200,catalog.status());}catch(e){respondJSON(res,502,{error:e.message});}return;
  }
  if(path==='/api/drive-banks'&&req.method==='GET'){
    try{respondJSON(res,200,{configured:drive.configured,active:activeSource,files:drive.configured?(await drive.catalog()).filter(f=>f.category==='BoDe'):[],catalog:catalog.status()});}
    catch(error){respondJSON(res,502,{error:error.message});}return;
  }
  if(path==='/api/drive-sync'&&req.method==='POST'){
    if(importing){respondJSON(res,409,{error:'Đang có lượt đồng bộ khác.'});return;}
    importing=true;
    try{
      let size=0;const parts=[];
      for await(const part of req){size+=part.length;if(size>2048){respondJSON(res,413,{error:'Yêu cầu quá lớn.'});return;}parts.push(part);}
      const {id}=JSON.parse(Buffer.concat(parts).toString());
      const entry=(await drive.catalog()).find(f=>f.id===id&&f.category==='BoDe');if(!entry)throw Error('Không tìm thấy bộ đề hoàn chỉnh.');
      const bundle=await drive.importBank(id,assets,entry);activate(bundle);
      respondJSON(res,200,{ok:true,count:countBank(bundle.bank),active:activeSource});
    }catch(error){respondJSON(res,400,{error:error.message});}finally{importing=false;}return;
  }
  if(path!=='/api/bank'||req.method!=='POST'){res.writeHead(405).end();return}
  if(importing){respondJSON(res,409,{error:'Đang có lượt đồng bộ khác.'});return;}
  const max=1024*1024;
  if(Number(req.headers['content-length'])>max){
    respondJSON(res,413,{error:'Tệp Excel tối đa 1 MB.'});return;
  }
  const parts=[];
  let size=0;
  for await(const part of req){
    size+=part.length;
    if(size>max){respondJSON(res,413,{error:'Tệp Excel tối đa 1 MB.'});return}
    parts.push(part);
  }
  try{
    const bank=await loadWorkbook(Buffer.concat(parts),assets);
    activate({bank,assets,source:{type:'excel',name:'Excel nhập thủ công',syncedAt:new Date().toISOString()}});
    respondJSON(res,200,{ok:true,count:countBank(bank),active:activeSource});
  }catch(error){respondJSON(res,400,{error:error.message})}
}

const http = createServer((req,res)=>{
  const path=(req.url || '/').split('?',1)[0];
  if(path==='/api/contributions'){
    contribute(req,res).catch(()=>{if(!res.headersSent)respondJSON(res,500,{error:'Không lưu được đề.'});});
    return;
  }
  if(['/api/bank','/api/bank-template','/api/drive-banks','/api/drive-sync','/api/catalog-sync'].includes(path)){
    manageBank(req,res,path).catch(()=>{if(!res.headersSent)respondJSON(res,500,{error:'Không thể đọc tệp Excel.'})});
    return;
  }
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
  if(path==='/api/question-sources'){const c=catalog.status();respondJSON(res,200,{configured:drive.configured,ready:c.ready,counts:c.counts,packs:c.packs});return;}
  if(path==='/ping'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({ok:true}));
    return;
  }
  const match=/^\/match-media\/([A-Z2-9]{4})\/([a-f0-9]{36})$/.exec(path);
  if(match){
    const room=rooms.get(match[1]);
    serveMedia(req,res,room?.mediaAssets?.get(mediaFor(room,match[2])));
    return;
  }
  const asset=files.get(path==='/'?'/index.html':path==='/bank'?'/bank.html':path);
  if(!asset){res.writeHead(404).end();return}
  res.writeHead(200,{...bodyHeaders,'Content-Type':asset.type,'Cache-Control':asset.type.startsWith('image/')?'public, max-age=86400':'no-cache'});
  res.end(req.method==='HEAD'?undefined:asset.body);
});
const io=new Server(http,{
  transports:['websocket'],
  maxHttpBufferSize:8192,
  pingInterval:8000,
  pingTimeout:15000,
  perMessageDeflate:false,
  allowRequest(req,done){
    const origin=req.headers.origin;
    let allowed=!origin;
    try{
      if(origin){
        const parsed=new URL(origin);
        allowed=['https:','http:'].includes(parsed.protocol)&&parsed.host===req.headers.host;
      }
    }catch{allowed=false}
    done(null,allowed);
  }
});

function publish(room) {
  room.rev++;
  const now=Date.now();
  for(const p of room.players) {
    const socket=io.sockets.sockets.get(p.socketID);
    if(socket)socket.emit('state',view(room,p.id,now));
  }
}

function refreshTimer(room) {
  clearTimeout(room.timer);
  room.timer=null;
  if(!expiryAt(room))return;
  room.timer=setTimeout(()=>{
    if(expire(room,Date.now())){
      room.updated=Date.now();
      publish(room);
    }
    refreshTimer(room);
  },Math.max(1,expiryAt(room)-Date.now()));
  room.timer.unref();
}

function destroy(room) {
  clearTimeout(room.timer);
  rooms.delete(room.code);
  for(const p of room.players){
    const socket=io.sockets.sockets.get(p.socketID);
    if(socket){
      socket.data.room=null;
      socket.emit('room-ended','Phòng đã đóng vì hết thời gian hoạt động.');
    }
  }
}

function nickname(input) {
  if(typeof input!=='string')throw new Error('Nhập tên hiển thị.');
  const result=input.trim().replace(/\s+/gu,' ');
  if(result.length<1 || Array.from(result).length>24)throw new Error('Tên hiển thị cần từ 1 đến 24 ký tự.');
  return result;
}

function inRoom(socket) {
  const room=rooms.get(socket.data.room);
  const p=room?.players.find(p=>p.socketID===socket.id);
  if(!p)throw new Error('Bạn chưa ở trong phòng.');
  return [room,p];
}

function reply(socket,event,fn,limit=12) {
  socket.on(event,async(data,ack)=>{
    if(typeof ack!=='function')return;
    const now=Date.now();
    const bucket=socket.data.limits[event]??{start:now,count:0};
    if(now-bucket.start>15000){bucket.start=now;bucket.count=0}
    socket.data.limits[event]=bucket;
    if(++bucket.count>limit) {ack({ok:false,message:'Bạn thao tác quá nhanh. Vui lòng thử lại.'});return}
    try {
      ack({ok:true,...await fn(data && typeof data==='object'?data:{},now)});
    } catch(error) {
      ack({ok:false,message:error.message});
    }
  });
}

io.on('connection',socket=>{
  socket.data.limits={};

  reply(socket,'create',({name,bankMode='active',bankId,playerCount=4,roundMode='all',password},now)=>{
    const given=Buffer.from(typeof password==='string'?password:'');
    if(!adminPassword.length||given.length!==adminPassword.length||!timingSafeEqual(adminPassword,given))throw Error('Sai mật khẩu admin.');
    if(!['active','bank','pack','manual','test'].includes(bankMode))throw Error('Chế độ đề không hợp lệ.');
    if(!Object.hasOwn(practiceRounds,roundMode)&&['pack','manual'].includes(bankMode)&&!drive.configured&&!catalog.status().packs.length)throw Error('Ngân hàng đề chưa sẵn sàng.');
    if(!Object.hasOwn(practiceRounds,roundMode)&&bankMode==='manual'&&!catalog.status().packs.some(p=>p.id===bankId))throw Error('Bộ đề chưa sẵn sàng.');
    if(socket.data.room)throw new Error('Bạn đã ở trong một phòng.');
    if(rooms.size>=namedLimit)throw new Error('Đang có nhiều phòng. Vui lòng thử lại sau.');
    let roomCode;
    do {roomCode=code()}while(rooms.has(roomCode));
    const p=player(nickname(name),socket.id),room=newRoom(roomCode,p,now,roomSettings(playerCount,roundMode));
    room.bankMode=bankMode;room.bankId=bankMode==='manual'?bankId:null;
    rooms.set(roomCode,room);
    socket.data.room=roomCode;
    return {code:roomCode,secret:p.secret,state:view(room,p.id,now),chat:room.chat};
  },3);

  reply(socket,'join',({code:raw,name,secret},now)=>{
    const roomCode=typeof raw==='string'?raw.trim().toUpperCase():'';
    if(!roomCodes.test(roomCode))throw new Error('Kiểm tra mã phòng gồm 4 ký tự.');
    if(socket.data.room && socket.data.room!==roomCode)throw new Error('Hãy rời phòng trước.');
    const room=rooms.get(roomCode);
    if(!room)throw new Error('Phòng không còn hoạt động hoặc mã chưa đúng.');

    let p=typeof secret==='string'?room.players.find(p=>p.secret===secret):null;
    if(p) {
      const current=room.players.find(member=>member.socketID===socket.id);
      if(current&&current!==p)throw new Error('Hãy rời phiên hiện tại trước.');
      if(p.socketID && p.socketID!==socket.id) {
        const old=io.sockets.sockets.get(p.socketID);
        if(old){
          old.data.room=null;
          old.emit('room-ended','Phiên chơi đã được mở ở cửa sổ khác.');
        }
      }
      p.socketID=socket.id;
    } else {
      if(secret)throw new Error('Phiên chơi đã hết hạn.');
      if(socket.data.room)throw new Error('Bạn đã ở trong phòng này.');
      if(room.phase!=='waiting')throw new Error('Trận đấu đã bắt đầu.');
      if(room.players.length>=room.settings.playerCount)throw new Error(`Phòng đã đủ ${room.settings.playerCount} người.`);
      const displayName=nickname(name);
      if(room.players.some(p=>p.name.toLocaleLowerCase('vi')===displayName.toLocaleLowerCase('vi'))){
        throw new Error('Tên này đã có người dùng trong phòng.');
      }
      p=player(displayName,socket.id);
      room.players.push(p);
    }

    socket.data.room=roomCode;
    room.updated=now;
    publish(room);
    return {code:roomCode,secret:p.secret,state:view(room,p.id,now),chat:room.chat};
  },8);

  reply(socket,'leave',(_,now)=>{
    const [room,p]=inRoom(socket);
    socket.data.room=null;
    if(room.phase==='waiting' || room.phase==='finished') {
      room.players=room.players.filter(a=>a!==p);
      if(!room.players.length){destroy(room);return}
      if(room.owner===p.id)room.owner=room.players.find(p=>p.socketID)?.id??room.players[0].id;
    }else p.socketID=null;
    room.updated=now;
    publish(room);
  });

  reply(socket,'start',async(_,now)=>{
    const [room,p]=inRoom(socket);
    if(room.owner!==p.id)throw new Error('Chỉ chủ phòng có thể bắt đầu.');
    if(!['waiting','finished'].includes(room.phase)||room.bankLoading)throw Error('Trận đang bắt đầu hoặc đang diễn ra.');
    if(room.players.filter(p=>p.socketID).length!==room.settings.playerCount)throw Error(`Cần đủ ${room.settings.playerCount} người.`);
    if(room.bankMode==='test'||Object.hasOwn(practiceRounds,room.settings.roundMode)){
      const deck=makeMediaTestDeck(randomInt,room.settings);
      await resolveSpeedVideoDurations(deck,assets);
      start(room,Date.now(),deck);room.mediaAssets=assets;room.mediaBytes=0;room.bankName='Đề test media v1.8';
    }else if(room.bankMode==='active'){
      const deck=makeDeck(randomInt,undefined,room.settings);
      await resolveSpeedVideoDurations(deck,activeAssets);
      start(room,Date.now(),deck);room.mediaAssets=activeAssets;room.mediaBytes=0;room.bankName=activeSource.name;
    }else{
      if(preparing>=2)throw Error('Máy chủ đang chuẩn bị đề cho phòng khác; thử lại sau.');
      preparing++;room.bankLoading=true;publish(room);
      try{
        const prepared=await catalog.prepare(room.bankMode,room.bankId,room.lastPackId,room.settings);
        if(rooms.get(room.code)!==room||room.owner!==p.id)throw Error('Phòng đã thay đổi.');
        const allocated=[...rooms.values()].filter(r=>r!==room).reduce((n,r)=>n+(r.mediaBytes||0),0);
        if(allocated+prepared.bytes>128*1024*1024)throw Error('Máy chủ đang tải nhiều media; hãy thử lại sau.');
        await resolveSpeedVideoDurations(prepared.deck,prepared.assets);
        start(room,Date.now(),prepared.deck);room.mediaAssets=prepared.assets;room.mediaBytes=prepared.bytes;room.bankName=prepared.name;room.lastPackId=prepared.packId;
      }finally{preparing--;room.bankLoading=false;if(rooms.has(room.code))publish(room);}
    }
    room.updated=Date.now();refreshTimer(room);publish(room);
  });

  function play(action){
    return (data,now)=>{
      const [room,p]=inRoom(socket);
      if(expire(room,now)){
        refreshTimer(room);
        publish(room);
      }
      action(room,p.id,data,now);
      room.updated=now;
      refreshTimer(room);
      publish(room);
    };
  }
  reply(socket,'settings',({playerCount,roundMode},now)=>{
    const [room,p]=inRoom(socket);configureRoom(room,p.id,playerCount,roundMode);room.updated=now;publish(room);
  });
  reply(socket,'media-ended',play((room,id,data,now)=>mediaEnded(room,id,data.id,now)));
  reply(socket,'answer',play((room,id,data,now)=>answer(room,id,data.id,data.text,now)));
  reply(socket,'buzz',play((room,id,data,now)=>buzz(room,id,data.id,data.kind,now)));
  reply(socket,'choose-row',play((room,id,data,now)=>chooseRow(room,id,data.id,data.index,now)));
  reply(socket,'choose-package',play((room,id,data,now)=>choosePackage(room,id,data.id,data.pack,now)));
  reply(socket,'choose-star',play((room,id,data,now)=>chooseStar(room,id,data.id,data.useStar,now)));
  reply(socket,'ready',play((room,id,data,now)=>setReady(room,id,data.id,now)));
  reply(socket,'next',play((room,id,data,now)=>hostNext(room,id,data.id,now)));
  reply(socket,'chat',({text},now)=>{
    const [room,p]=inRoom(socket);
    if(typeof text!=='string'||!text.trim()||text.length>200)throw new Error('Tin nhắn tối đa 200 ký tự.');
    const message={id:++room.chatSeq,sender:p.id,name:p.name,text:text.trim(),at:now};
    room.chat.push(message);
    if(room.chat.length>40)room.chat.shift();
    for(const member of room.players){
      io.sockets.sockets.get(member.socketID)?.emit('chat-message',message);
    }
  },8);

  reply(socket,'latency',(_,now)=>({now}),10);

  socket.on('disconnect',()=>{
    const room=rooms.get(socket.data.room);
    const p=room?.players.find(p=>p.socketID===socket.id);
    if(!p)return;
    p.socketID=null;
    p.disconnectedAt=Date.now();
    refreshTimer(room);publish(room);
  });
});

setInterval(()=>{
  const now=Date.now();
  for(const room of rooms.values()){
    if(now-room.updated>ttl){destroy(room);continue}
    if(room.phase!=='waiting' && room.phase!=='finished')continue;
    const kept=room.players.filter(p=>p.socketID || now-(p.disconnectedAt||now)<120000);
    if(kept.length===room.players.length)continue;
    if(!kept.length){destroy(room);continue}
    room.players=kept;
    if(!kept.some(p=>p.id===room.owner))room.owner=kept.find(p=>p.socketID)?.id??kept[0].id;
    publish(room);
  }
},30000).unref();

const portArgument=process.argv.indexOf('--port');
const listeningPort=Number(process.env.PORT || (portArgument>=0?process.argv[portArgument+1]:3000));
http.listen(listeningPort,'0.0.0.0',()=>console.log('Olympia Online đang nghe cổng '+listeningPort));
process.on('SIGTERM',()=>{
  io.emit('room-ended','Máy chủ đang khởi động lại. Hãy tạo phòng mới sau khi kết nối.');
  io.close();
});
