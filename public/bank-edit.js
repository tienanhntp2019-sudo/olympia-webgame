'use strict';
const key=document.querySelector('#editor-key');
const status=document.querySelector('#bank-status');
const form=document.querySelector('#bank-form');
const template=document.querySelector('#load-template');
function setStatus(text,error=false){
  status.textContent=text;
  status.classList.toggle('error',error);
}
async function send(path,options={}){
  if(!key.reportValidity())return null;
  const result=await fetch(path,{...options,headers:{Authorization:'Bearer '+key.value}});
  if(!result.ok){
    const data=await result.json().catch(()=>({}));
    throw new Error(data.error||'Yêu cầu chưa thành công.');
  }
  return result;
}
template.onclick=async()=>{
  try{
    const result=await send('/api/bank-template');
    if(!result)return;
    const url=URL.createObjectURL(await result.blob());
    const a=document.createElement('a');
    a.href=url;a.download='Olympia-Mau-De.xlsx';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),15000);
  }catch(err){setStatus(err.message,true)}
};
form.onsubmit=async event=>{
  event.preventDefault();
  const file=document.querySelector('#excel').files[0];
  if(!file)return;
  setStatus('Đang kiểm tra bộ đề…');
  try{
    const result=await send('/api/bank',{method:'POST',body:file});
    if(!result)return;
    const data=await result.json();
    showActive(data.active);
    setStatus('Đã nhập '+data.count+' câu. Các trận mới sẽ dùng ngân hàng đề này.');
  }catch(err){setStatus(err.message,true)}
};

const driveList=document.querySelector('#drive-list'),driveFile=document.querySelector('#drive-file'),driveSync=document.querySelector('#drive-sync'),activeBank=document.querySelector('#active-bank');
function showActive(data){if(data)activeBank.textContent='Đang dùng: '+data.name+(data.syncedAt?' · '+new Date(data.syncedAt).toLocaleString('vi-VN'):'');}
driveFile.onchange=()=>{driveSync.disabled=!driveFile.value;};
driveList.onclick=async()=>{
  driveList.disabled=driveSync.disabled=driveFile.disabled=true;
  setStatus('Đang lấy danh sách Drive…');
  try{
    const result=await send('/api/drive-banks');if(!result){setStatus('Nhập mã quản trị trước.',true);return;}
    const data=await result.json();showActive(data.active);showCatalog(data.catalog);
    driveFile.replaceChildren(new Option('Chọn bộ đề',''));
    if(!data.configured){setStatus('Chưa cấu hình Service Account hoặc ID thư mục Drive trên server.',true);return;}
    for(const file of data.files)driveFile.add(new Option(file.name+(file.modifiedTime?' · '+new Date(file.modifiedTime).toLocaleString('vi-VN'):''),file.id));
    driveFile.disabled=!data.files.length;
    setStatus('Tìm thấy '+data.files.length+' bộ đề trong Drive.');
  }catch(err){setStatus(err.message,true)}finally{driveList.disabled=false;driveSync.disabled=driveFile.disabled||!driveFile.value;}
};
driveSync.onclick=async()=>{
  if(!driveFile.value)return;
  driveList.disabled=driveSync.disabled=driveFile.disabled=true;
  setStatus('Đang tải bộ đề và kiểm tra media…');
  try{
    const result=await send('/api/drive-sync',{method:'POST',body:JSON.stringify({id:driveFile.value})});if(!result){setStatus('Nhập mã quản trị trước.',true);return;}
    const data=await result.json();showActive(data.active);setStatus('Đã đồng bộ '+data.count+' câu. Trận mới sẽ dùng đề này; trận đang chơi không thay đổi.');
  }catch(err){setStatus(err.message,true)}finally{driveList.disabled=driveFile.disabled=false;driveSync.disabled=!driveFile.value;}
};

function showCatalog(data){if(!data)return;const c=data.counts;document.querySelector('#catalog-status').textContent=`Khởi động: ${c.warmup} · VCNV: ${c.puzzles} bộ\nTăng tốc: ${c.speed} chữ/ảnh · ${c.audio??0} audio · ${c.video} video\nVề đích: ${c.finish20} × 20đ / ${c.finish30} × 30đ\nCâu phụ: ${c.tie} · Bộ hoàn chỉnh: ${data.packs.length}\n${data.ready?'Đủ câu để random':'Chưa đủ câu để random'}\n${data.errors.map(e=>e.name+': '+e.error).join('\n')}`;}
const syncAll=document.querySelector('#catalog-sync');syncAll.onclick=async()=>{syncAll.disabled=true;setStatus('Đang đồng bộ toàn bộ ngân hàng…');try{const r=await send('/api/catalog-sync',{method:'POST'});if(!r)return;const data=await r.json();showCatalog(data);setStatus('Đã kiểm tra ngân hàng Drive.');}catch(e){setStatus(e.message,true)}finally{syncAll.disabled=false}};
