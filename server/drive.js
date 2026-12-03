import { createSign, randomBytes } from 'node:crypto';
import { driveMediaId, extensionForMime, mediaMime } from './media-types.js';
const API='https://www.googleapis.com/drive/v3';
const TOKEN='https://oauth2.googleapis.com/token';
const SHEET='application/vnd.google-apps.spreadsheet';
const XLSX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MB=1024*1024;
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{8,200}$/.test(id);
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
export function driveClient({env=process.env,request=fetch,clock=Date.now,parseWorkbook=async(...args)=>(await import('./bank.js')).loadWorkbook(...args)}={}){
  const folder=env.OLYMPIA_DRIVE_FOLDER_ID;
  const configured=Boolean(validId(folder)&&env.OLYMPIA_GOOGLE_CREDENTIALS);
  let cached=null;
  async function token(){
    if(!configured)throw new Error('Chưa cấu hình Drive: cần OLYMPIA_DRIVE_FOLDER_ID và OLYMPIA_GOOGLE_CREDENTIALS.');
    if(cached&&cached.until>clock()+60000)return cached.value;
    let creds;
    try{creds=JSON.parse(env.OLYMPIA_GOOGLE_CREDENTIALS);if(creds.type!=='service_account'||!creds.client_email||!creds.private_key)throw new Error();}
    catch{throw new Error('JSON Service Account không hợp lệ.');}
    const now=Math.floor(clock()/1000);
    let jwt=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:creds.client_email,scope:'https://www.googleapis.com/auth/drive.readonly',aud:TOKEN,iat:now,exp:now+3600});
    try{jwt+='.'+createSign('RSA-SHA256').update(jwt).sign(creds.private_key,'base64url');}
    catch{throw new Error('Private key Service Account không hợp lệ.');}
    const res=await request(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw new Error('Google từ chối xác thực ('+res.status+'). Kiểm tra Service Account và khóa.');
    const data=await res.json();
    if(!data.access_token)throw new Error('Google không trả access token.');
    cached={value:data.access_token,until:clock()+Number(data.expires_in||3600)*1000};return cached.value;
  }
  async function get(path,params={}){
    const url=new URL(API+path);for(const [k,v] of Object.entries(params))if(v!=null)url.searchParams.set(k,v);
    const res=await request(url,{headers:{Authorization:'Bearer '+await token()},signal:AbortSignal.timeout(30000),redirect:'error'});
    if(!res.ok)throw new Error('Google Drive trả lỗi '+res.status+'. Kiểm tra API, quyền Viewer và ID thư mục/tệp.');
    return res;
  }
  async function bytes(res,limit){
    if(Number(res.headers.get('content-length'))>limit){await res.body?.cancel();throw new Error('Tệp Drive vượt giới hạn dung lượng.');}
    const chunks=[];let size=0;
    for await(const part of res.body){size+=part.length;if(size>limit)throw new Error('Tệp Drive vượt giới hạn dung lượng.');chunks.push(Buffer.from(part));}
    return Buffer.concat(chunks,size);
  }
  async function list(parent=folder,includeFolders=false){
    const result=[];let page;
    do{
      const response=await get('/files',{q:`'${parent}' in parents and trashed = false and (mimeType = '${SHEET}' or mimeType = '${XLSX}'${includeFolders?" or mimeType = 'application/vnd.google-apps.folder'":''})`,fields:'nextPageToken,files(id,name,mimeType,modifiedTime)',pageSize:100,pageToken:page,orderBy:'name',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});
      const data=await response.json();result.push(...(data.files||[]));page=data.nextPageToken;
      if(result.length>5000)throw new Error('Thư mục có quá nhiều bộ đề (tối đa 5000).');
    }while(page);
    return result;
  }
  async function catalog(){
    const root=await list(folder,true), categories=new Set(['BoDe','KhoiDong','VCNV','TangToc','VeDich','CauHoiPhu']);
    const result=root.filter(f=>f.mimeType!== 'application/vnd.google-apps.folder').map(f=>({...f,category:'BoDe'}));
    for(const dir of root.filter(f=>f.mimeType==='application/vnd.google-apps.folder'&&categories.has(f.name))){
      for(const f of await list(dir.id))result.push({...f,category:dir.name});
    }
    if(result.length>2000)throw new Error('Tối đa 2000 tệp ngân hàng.');
    return result;
  }
  async function importBank(id,baseAssets,entry=null,defer=false){
    if(!validId(id))throw new Error('ID bộ đề Drive không hợp lệ.');
    const file=entry??(await list()).find(f=>f.id===id);
    if(!file)throw new Error('Bộ đề không nằm trực tiếp trong thư mục đã cấu hình.');
    const path='/files/'+id;
    const res=file.mimeType===SHEET?await get(path+'/export',{mimeType:XLSX}):await get(path,{alt:'media',supportsAllDrives:'true'});
    const workbook=await bytes(res,MB);
    const assets=new Map(baseAssets), mediaCache=new Map();let total=0;
    async function resolveMedia(value){
      const mediaId=driveMediaId(value);
      if(mediaId===null)return value;
      if(!validId(mediaId))throw new Error('Media Drive cần dạng drive:FILE_ID.');
      if(mediaCache.has(mediaId))return mediaCache.get(mediaId);
      const meta=await (await get('/files/'+mediaId,{fields:'id,name,mimeType,size,trashed',supportsAllDrives:'true'})).json();
      const mime=meta.mimeType==='application/octet-stream'?mediaMime(meta.name):meta.mimeType;
      const extension=extensionForMime(mime);
      const type=extension&&mediaMime('media.'+extension);
      if(!extension||meta.trashed)throw new Error('Định dạng media Drive chưa được hỗ trợ.');
      if(Number(meta.size)>20*MB)throw new Error('Mỗi media Drive tối đa 20 MB.');
      if(total>=64*MB)throw new Error('Tổng media một bộ đề tối đa 64 MB.');
      if(defer){const name='drive-'+mediaId+'.'+extension;assets.set(name,{driveId:mediaId,type,size:Number(meta.size)||0});mediaCache.set(mediaId,name);return name;}
      const body=await bytes(await get('/files/'+mediaId,{alt:'media',supportsAllDrives:'true'}),Math.min(20*MB,64*MB-total));
      if(!body.length)throw new Error('Media Drive rỗng.');
      total+=body.length;
      const name='drive-'+randomBytes(12).toString('hex')+'.'+extension;
      assets.set(name,{body,type});mediaCache.set(mediaId,name);return name;
    }
    const bank=await parseWorkbook(workbook,assets,resolveMedia,file.category??'BoDe');
    return {bank,assets,source:{type:'drive',id:file.id,name:file.name,modifiedTime:file.modifiedTime,syncedAt:new Date(clock()).toISOString()}};
  }
  async function hydrate(ref,limit){
    const body=await bytes(await get('/files/'+ref.driveId,{alt:'media',supportsAllDrives:'true'}),Math.min(20*MB,limit));
    if(!body.length)throw new Error('Media Drive rỗng.');return {body,type:ref.type};
  }
  return {configured,list,importBank,catalog,hydrate};
}
