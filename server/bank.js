import { normalizeAnswer, splitAnswerOptions } from './questions.js';
import { mediaKind, mediaMime } from './media-types.js';

export const headings=['nhom','cau_hoi','dap_an','diem','media','giay_video','manh_ghep'];
const limits={
  khoi_dong:[36,200],vcnv_hang:[4,4],vcnv_trung_tam:[1,1],
  vcnv_tu_khoa:[1,1],tang_toc:[4,60],ve_dich:[24,200]
};
const toText=value=>String(value??'').trim();

function mediaSource(value,allowed){
  const name=toText(value);
  if(!name)return '';
  if(allowed.has(name))return name;
  try{
    const url=new URL(name);
    if(url.protocol!=='https:'||url.username||url.password||!mediaMime(url.href))throw new Error();
    return url.href;
  }catch{throw new Error('Media cần là tên tệp mẫu hoặc URL HTTPS trực tiếp của ảnh, audio hoặc video.')}
}

export async function loadWorkbook(bytes,assets,resolveMedia=async value=>value,category="BoDe"){
  let rows;
  try{const {default:readXlsxFile}=await import('read-excel-file/node');rows=await readXlsxFile(bytes,{sheet:'CauHoi'})}
  catch{throw new Error('Hãy dùng tệp .xlsx hợp lệ có sheet CauHoi.')}
  return parseRows(rows,assets,resolveMedia,category);
}
export async function parseRows(rows,assets,resolveMedia=async value=>value,category='BoDe'){
  const header=rows[0]??[];
  if(rows.length>470 || headings.some((name,i)=>toText(header[i])!==name)){
    throw new Error('Dùng đúng bảy cột từ mẫu Excel và tối đa 469 dòng câu hỏi.');
  }
  const legacyMarker=category==='BoDe'&&toText(rows[1]?.[0])==='bo_de_co_dinh';
  const rowCounts={};
  for(const row of rows.slice(1))if(toText(row[0]))rowCounts[toText(row[0])]=(rowCounts[toText(row[0])]??0)+1;
  const fixed=category==='BoDe'&&(legacyMarker||(rowCounts.khoi_dong===36&&rowCounts.tang_toc===4&&rowCounts.ve_dich===12));
  const groups=Object.fromEntries([...Object.keys(limits),"cau_hoi_phu"].map(k=>[k,[]]));
  const categories={KhoiDong:["khoi_dong"],VCNV:["vcnv_hang","vcnv_trung_tam","vcnv_tu_khoa"],TangToc:["tang_toc"],VeDich:["ve_dich"],CauHoiPhu:["cau_hoi_phu"]};
  for(let i=legacyMarker?2:1;i<rows.length;i++){
    const cells=rows[i];
    if(cells.every(value=>!toText(value)))continue;
    try{
      const [group,question,answer,points,media,duration,tile]=cells;
      const kind=toText(group),text=toText(question),options=splitAnswerOptions(toText(answer));
      if(!Object.hasOwn(groups,kind)||(categories[category]&&!categories[category].includes(kind))||!text||text.length>2500||(!options.length&&(!fixed||kind==='vcnv_tu_khoa'))||options.length>16||options.some(x=>x.length>180||!normalizeAnswer(x))){
        throw new Error('Sai nhóm, nội dung hoặc đáp án.');
      }
      const weight=Number(points||0);
      if(kind==='ve_dich' && ![20,30].includes(weight))throw new Error('Về đích dùng điểm 20 hoặc 30.');
      const source=mediaSource(await resolveMedia(toText(media)),assets),piece=mediaSource(await resolveMedia(toText(tile)),assets);
      const sourceKind=mediaKind(source,assets), pieceKind=mediaKind(piece,assets);
      if((source&&!sourceKind)||(piece&&pieceKind!=='image'))throw new Error('Media không được hỗ trợ hoặc mảnh ghép không phải ảnh.');
      if(kind==='cau_hoi_phu'&&(source||piece))throw new Error('Câu phụ chỉ hỗ trợ chữ.');
      if(kind==='vcnv_tu_khoa'&&source&&sourceKind!=='image')throw new Error('Ảnh tổng thể VCNV phải là ảnh.');
      const timed=sourceKind==='audio'||sourceKind==='video', seconds=Number(duration||0);
      const autoSpeedVideo=kind==='tang_toc'&&sourceKind==='video';
      if(timed&&!autoSpeedVideo&&(!Number.isFinite(seconds)||seconds<1||seconds>120)){
        throw new Error('Điền thời lượng thực của audio hoặc video, từ 1 đến 120 giây.');
      }
      const videoMs=timed?(Number.isFinite(seconds)&&seconds>=1&&seconds<=120?Math.round(seconds*1000):30000):0;
      groups[kind].push({
        q:[text,options,kind==='ve_dich'?weight:10,source||undefined,videoMs,sourceKind||undefined],
        tile:piece||null
      });
    }catch(err){throw new Error(`Dòng ${i+1}. ${err.message}`)}
  }
  const complete=category==='BoDe';
  for(const [kind,[min,max]] of Object.entries(limits)){
    const needed=complete||category==='VCNV'&&kind.startsWith('vcnv_');
    const fixedCount={khoi_dong:36,tang_toc:4,ve_dich:12}[kind];
    if(fixed&&fixedCount){
      if(groups[kind].length!==fixedCount)throw new Error(`Nhóm ${kind} cần đúng ${fixedCount} câu cho bộ cố định.`);
    }else if((needed&&groups[kind].length<min)||groups[kind].length>max){
      throw new Error(`Nhóm ${kind} cần ${needed?min:'0'}–${max} câu.`);
    }
  }
  if(!Object.values(groups).some(g=>g.length))throw new Error('Tệp không có câu hỏi.');
  const qs=kind=>groups[kind].map(row=>row.q);
  const speed=qs('tang_toc'),finish=qs('ve_dich');
  if(complete&&!fixed&&[20,30].some(points=>finish.filter(q=>q[2]===points).length<12))throw new Error('Về đích cần ít nhất 12 câu mỗi mức điểm.');
  const rows1=groups.vcnv_hang,center=groups.vcnv_trung_tam[0],key=qs('vcnv_tu_khoa')[0];
  return {fixed,warmup:qs('khoi_dong'),speed,finish,tie:qs('cau_hoi_phu'),puzzles:center&&key?[{rows:rows1.map(x=>x.q),center:center.q,keyword:key[1],board:key[3],tiles:[...rows1.map(x=>x.tile),center.tile]}]:[]};
}
