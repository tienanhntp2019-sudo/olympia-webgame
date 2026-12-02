import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createVerify} from 'node:crypto';
import {driveClient} from '../server/drive.js';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const folder='folder_123456',sheet='sheet_123456',excel='excel_123456',image='image_123456';
const xlsx='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const env={OLYMPIA_DRIVE_FOLDER_ID:folder,OLYMPIA_GOOGLE_CREDENTIALS:JSON.stringify({type:'service_account',client_email:'test@example.invalid',private_key:privateKey.export({type:'pkcs8',format:'pem'})})};
const json=data=>Response.json(data);
function mock(){
  const calls=[];let auth=0;
  const request=async(url,options)=>{
    const u=new URL(url);calls.push(u.pathname+u.search);
    if(u.hostname==='oauth2.googleapis.com'){
      auth++;const [header,claim,signature]=options.body.get('assertion').split('.');
      assert.ok(createVerify('RSA-SHA256').update(header+'.'+claim).verify(publicKey,Buffer.from(signature,'base64url')));
      assert.equal(JSON.parse(Buffer.from(claim,'base64url')).scope,'https://www.googleapis.com/auth/drive.readonly');
      return json({access_token:'mock-token',expires_in:3600});
    }
    assert.equal(options.headers.Authorization,'Bearer mock-token');
    if(u.pathname.endsWith('/files')){
      assert.ok(u.searchParams.get('q').includes(folder));
      return u.searchParams.has('pageToken')?json({files:[{id:excel,name:'Excel',mimeType:xlsx}]}):json({nextPageToken:'more',files:[{id:sheet,name:'Sheet',mimeType:'application/vnd.google-apps.spreadsheet'}]});
    }
    if(u.pathname.endsWith('/export')){assert.equal(u.searchParams.get('mimeType'),xlsx);return new Response('fake workbook');}
    if(u.pathname.endsWith(excel)){assert.equal(u.searchParams.get('alt'),'media');return new Response('fake workbook');}
    if(u.pathname.endsWith(image))return u.searchParams.get('alt')==='media'?new Response('image bytes'):json({id:image,mimeType:'image/png',size:'11'});
    throw Error('Unexpected request '+u.href);
  };
  const client=driveClient({env,request,parseWorkbook:async(bytes,assets,resolve)=>{
    assert.equal(bytes.toString(),'fake workbook');
    const name=await resolve('drive:'+image);assert.equal(await resolve('drive:'+image),name);
    assert.equal(assets.get(name).type,'image/png');assert.equal(assets.get(name).body.toString(),'image bytes');
    return {media:name};
  }});
  return {client,calls,get auth(){return auth}};
}
test('Drive: read-only JWT, paginated list, Sheets export, XLSX and private media snapshot',async()=>{
  const m=mock();assert.equal(m.client.configured,true);assert.deepEqual((await m.client.list()).map(f=>f.id),[sheet,excel]);
  const original=new Map([['sample.webp',{body:Buffer.from('original'),type:'image/webp'}]]);
  const a=await m.client.importBank(sheet,original),b=await m.client.importBank(excel,original);
  assert.equal(a.source.name,'Sheet');assert.equal(b.source.name,'Excel');assert.equal(original.size,1);assert.notEqual(a.bank.media,b.bank.media);
  assert.ok(a.assets.has(a.bank.media));assert.ok(!b.assets.has(a.bank.media));assert.equal(m.auth,1);
  assert.equal(m.calls.filter(c=>c.includes(image)&&c.includes('alt=media')).length,2);
  await assert.rejects(m.client.importBank('outside_123456',original),/không nằm/);
});
test('Drive: missing configuration and invalid ID are rejected',async()=>{
  const c=driveClient({env:{}});assert.equal(c.configured,false);await assert.rejects(c.list(),/Chưa cấu hình/);await assert.rejects(c.importBank('bad?',new Map()),/ID/);
});
