import {mediaKind} from './media-types.js';
const warmup = [
  ['Hành tinh nào được gọi là hành tinh đỏ?', ['Sao Hỏa','Hỏa tinh']],
  ['Ký hiệu hóa học của vàng là gì?', ['Au']],
  ['Đại dương có diện tích lớn nhất là đại dương nào?', ['Thái Bình Dương']],
  ['Nhà thơ nào là tác giả của Truyện Kiều?', ['Nguyễn Du']],
  ['Hình lập phương có bao nhiêu cạnh?', ['12','mười hai']],
  ['Cơ quan nào bơm máu đi khắp cơ thể người?', ['Tim','Trái tim','Quả tim']],
  ['Số nguyên tố nhỏ nhất là số nào?', ['2','hai']],
  ['Một năm nhuận dương lịch có bao nhiêu ngày?', ['366','366 ngày']],
  ['Ký hiệu hóa học của oxi là gì?', ['O']],
  ['Quốc gia nào có thủ đô là Tokyo?', ['Nhật Bản','Nhật','Japan']],
  ['Số La Mã X biểu thị số nào?', ['10','mười']],
  ['Hệ Mặt Trời có bao nhiêu hành tinh?', ['8','tám','8 hành tinh']],
  ['Một tá có bao nhiêu đơn vị?', ['12','mười hai']],
  ['Hành tinh nào có kích thước lớn nhất trong Hệ Mặt Trời?', ['Sao Mộc','Mộc tinh','Jupiter']],
  ['Tác giả của tác phẩm Lão Hạc là ai?', ['Nam Cao']],
  ['Tỉnh hoặc thành phố nào của Việt Nam có cầu Rồng?', ['Đà Nẵng','Thành phố Đà Nẵng']],
  ['Loài côn trùng nào thường được nuôi để lấy mật?', ['Ong','Ong mật','Con ong']],
  ['Châu lục nào có diện tích lớn nhất?', ['Châu Á','Á Châu','Asia']],
  ['Thành phần chính của không khí khô là khí gì?', ['Nitơ','Nitrogen','N2','N₂']],
  ['Hình tròn có bao nhiêu tâm?', ['1','một','một tâm']],
  ['Hộp sọ bao bọc và bảo vệ cơ quan nào?', ['Não','Bộ não','Não bộ']],
  ['Một tuần có bao nhiêu ngày?', ['7','bảy','7 ngày']],
  ['Tên quốc gia có thủ đô là Canberra?', ['Úc','Australia','Ôxtrâylia']],
  ['Tiền tố nào dùng để chỉ bậc một nghìn trong hệ SI?', ['Kilo','Kilô','K']],
  ['Nguyên tố nào mang ký hiệu Cu?', ['Đồng']],
  ['Một tam giác có bao nhiêu đỉnh?', ['3','ba','3 đỉnh']],
  ['Sông Hương gắn với thành phố nào?', ['Huế','Thành phố Huế']],
  ['Hình chữ nhật có bao nhiêu góc vuông?', ['4','bốn','4 góc']],
  ['Nước thường chuyển sang thể rắn ở nhiệt độ bao nhiêu °C tại áp suất chuẩn?', ['0','0 độ','0 độ C']],
  ['Cực nào của kim nam châm La bàn thường chỉ về phía Bắc địa lý?', ['Bắc','Cực Bắc','N']],
  ['Một thế kỷ bao nhiêu năm?', ['100','một trăm','100 năm']],
  ['Tên nhạc sĩ sáng tác Tiến quân ca?', ['Văn Cao']],
  ['Hành tinh nào là nơi con người đang sinh sống?', ['Trái Đất','Địa cầu','Earth']],
  ['Số La Mã L biểu thị số nào?', ['50','năm mươi']],
  ['Bộ phận nào của cây thường thực hiện phần lớn quá trình quang hợp?', ['Lá','Lá cây']],
  ['Trọng âm trong lời nói được cảm nhận bằng giác quan nào?', ['Thính giác','Tai','Nghe']],
  ['Ký hiệu hóa học của sắt là gì?', ['Fe']],
  ['Hình ngũ giác có bao nhiêu cạnh?', ['5','năm','5 cạnh']],
  ['Tên quốc gia có thủ đô là Seoul?', ['Hàn Quốc','Nam Hàn']],
  ['Một kilôgam bằng bao nhiêu gam?', ['1000','1000 gam','một nghìn']],
  ['Tác giả của Đồng chí là ai?', ['Chính Hữu']],
  ['Một góc vuông có bao nhiêu độ?', ['90','90 độ','chín mươi']],
  ['Thành phần nào của máu vận chuyển phần lớn ôxi?', ['Hồng cầu','Tế bào hồng cầu']],
  ['Thủ đô của Lào tên là gì?', ['Viêng Chăn','Vientiane','Viên Chăn']]

];

const speed = [
  ['Điền số tiếp theo: 2, 6, 12, 20, ___', ['30','ba mươi']],
  ['Cho A = 3, B = 1, C = 2. Xếp các chữ theo giá trị tăng dần, viết liền.', ['BCA']],
  ['Lưới 3 × 3 có bao nhiêu hình vuông thuộc mọi kích thước?', ['14','mười bốn']],
  ['Viết tiếp hai chữ của dãy A, C, E, G, I, viết liền.', ['KM']],
  ['Một đồng hồ chỉ 3 giờ đúng. Góc nhỏ giữa hai kim là bao nhiêu độ?', ['90','90 độ','chín mươi độ']],
  ['Có bao nhiêu số nguyên dương nhỏ hơn 100 chia hết cho cả 3 và 5?', ['6','sáu']],
  ['Đèn vàng ở giữa sáng lên bao nhiêu lần? Hãy đếm trong suốt video.', ['6','sáu','6 lần','sáu lần'],0,'speed-lights-30.mp4',30000],
  ['Đèn xanh ngoài cùng bên phải sáng lên bao nhiêu lần?', ['7','bảy','7 lần','bảy lần'],0,'speed-blue-30.mp4',30000]
];

const finish = [
  ['Đơn vị đo lực trong hệ SI là gì?', ['Newton','Niutơn','N'],20],
  ['Thành phố của Pháp có tháp Eiffel tên là gì?', ['Paris','Pa-ri','Pa Ri'],20],
  ['Nguyên tố nào có số hiệu nguyên tử bằng 1?', ['Hiđrô','Hiđro','Hydro','Hydrogen','H'],20],
  ['Đường kính của một hình tròn dài gấp mấy lần bán kính?', ['2','hai','2 lần','hai lần'],20],
  ['Người đầu tiên đặt chân lên Mặt Trăng tên là gì?', ['Neil Armstrong','Armstrong'],20],
  ['Đơn vị đo công suất trong hệ SI là gì?', ['Oát','Watt','W'],20],
  ['Một kilômét vuông bằng bao nhiêu hecta?', ['100','100 ha','một trăm'],30],
  ['Tính tổng của 20 số lẻ dương đầu tiên.', ['400','bốn trăm'],30],
  ['Một đa giác lồi có 9 đường chéo. Nó có bao nhiêu cạnh?', ['6','sáu'],30],
  ['Tìm bội chung nhỏ nhất của 6, 8 và 15.', ['120','một trăm hai mươi'],30],
  ['Khi ánh sáng đi từ không khí vào nước, tần số hay bước sóng của ánh sáng giữ nguyên?', ['Tần số'],30],
  ['Hành tinh nào có chu kỳ quay quanh Mặt Trời ngắn nhất?', ['Sao Thủy','Thủy tinh','Mercury'],30],
  ['Khối lượng 1 lít nước tinh khiết ở khoảng 4 °C xấp xỉ bao nhiêu kilôgam?', ['1','1 kg','một kilôgam'],20],
  ['Hành tinh nào có hệ vành đai nổi bật nhất khi quan sát bằng kính thiên văn?', ['Sao Thổ','Thổ tinh','Saturn'],20],
  ['Công thức CaCO₃ chỉ hợp chất nào?', ['Canxi cacbonat','Calcium carbonate'],30],
  ['Bình phương của số nào bằng 169 và số đó là số dương?', ['13','mười ba'],30],
  ['Thủ đô của Thái Lan là gì?', ['Bangkok','Băng Cốc','Bang Kok'],20],
  ['Đồ vật đo nhiệt độ thường gọi là gì?', ['Nhiệt kế','Nhiệt kế đo nhiệt độ'],20],
  ['Một đoạn thẳng có bao nhiêu đầu mút?', ['2','hai','2 đầu mút'],20],
  ['Tác giả truyện ngắn Chiếc lược ngà là ai?', ['Nguyễn Quang Sáng'],20],
  ['Tên nước có thủ đô là Bắc Kinh?', ['Trung Quốc','China'],20],
  ['Trong hệ SI, đơn vị điện trở là gì?', ['Ôm','Ohm','Ω'],30],
  ['Góc trong của một lục giác đều có số đo bao nhiêu độ?', ['120','120 độ'],30],
  ['Âm thanh trong không khí là sóng dọc hay sóng ngang?', ['Sóng dọc','Dọc'],30],
  ['Công thức phân tử của khí carbon dioxide là gì?', ['CO2','CO₂'],30],
  ['Hệ phương trình x + y = 12 và x − y = 4 cho giá trị x bằng bao nhiêu?', ['8','tám'],30]

];

const puzzles = [
  {
    keyword: ['Cầu vồng','Rainbow'],
    picture:'rainbow',
    center:['Vật trong suốt có tiết diện tam giác dùng để tách chùm sáng trắng trong video được gọi là gì?', ['Lăng kính','Lăng kính tam giác'],10,'prism.mp4'],
    rows: [
      ['Trong quang phổ khả kiến, màu nào nằm ở đầu có bước sóng dài nhất?', ['Đỏ','Màu đỏ']],
      ['Dạng nước lỏng nhỏ li ti trong không khí có thể khúc xạ ánh sáng là gì?', ['Giọt nước','Hạt nước']],
      ['Hiện tượng tách ánh sáng trắng thành nhiều màu gọi là gì?', ['Tán sắc','Tán sắc ánh sáng']],
      ['Theo cách chia quen thuộc của Newton, quang phổ khả kiến được chia thành bao nhiêu dải màu?', ['7','bảy','bảy màu','7 màu']]
    ]
  },
  {
    keyword: ['Mặt Trăng','Trăng','Moon'],
    picture:'moon',
    center:['Hiện tượng một thiên thể đi vào vùng bóng của Trái Đất và bị tối đi có tên gọi gì?', ['Nguyệt thực'],10],
    rows: [
      ['Tên lực hút giữ các thiên thể trên quỹ đạo là gì?', ['Hấp dẫn','Lực hấp dẫn','Lực hút hấp dẫn']],
      ['Hiện tượng mực nước biển dâng lên rồi hạ xuống theo chu kỳ gọi là gì?', ['Thủy triều','Thuỷ triều']],
      ['Từ chỉ một thiên thể quay quanh một hành tinh là gì?', ['Vệ tinh','Vệ tinh tự nhiên']],
      ['Tên lễ hội truyền thống của Việt Nam diễn ra vào rằm tháng Tám âm lịch?', ['Trung thu','Tết Trung thu','Tết thiếu nhi']]
    ]
  }
];

export const roundTitles = ['Khởi động','Vượt chướng ngại vật','Tăng tốc','Về đích'];

const LOOSE_ROUNDS = [0, 3];
const SEP = '\u001f';

function normalizeText(value) {
  const trimmed=value.trim();
  if(/^[+*×xX÷/:=−–-][+*×xX÷/:=−–,;\s-]*$/u.test(trimmed) && /[+*×÷/:=−–-]/u.test(trimmed)){
    return trimmed.toLowerCase().replace(/[×x]/gu,'*').replace(/[÷:]/gu,'/').replace(/[−–]/gu,'-').replace(/[\s,;]/gu,'');
  }
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('đ', 'd')
    .replaceAll('ω', 'ohm')
    .replace(/[₀-₉]/gu, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)))
    .replace(/[²³¹]/gu, digit => ({'²':'2','³':'3','¹':'1'})[digit])
    .replace(/[−﹣－]/gu, '-')
    .replace(/(\d)\s*([.,/])\s*(?=\d)/gu, (_, digit, mark) => digit + (mark === ',' ? '.' : mark))
    .replace(/(^|[\s-])[.,](?=\d)/gu, (_, prefix) => prefix + '0.')
    .replace(/-\s+(?=\d)/gu, '-')
    .replace(/[^a-z0-9\s./-]/gu, '')
    .replace(/(?<!\d)[./]|[./](?!\d)|-(?!\d)/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}

const isOperatorOnly = text => /^[+*×xX÷/:=−–-][+*×xX÷/:=−–,;\s-]*$/u.test(text) && /[+*×÷/:=−–-]/u.test(text);
const LIST_SPLIT = /\s*[;&]\s*|\s+(?:và|and)\s+|,(?!\d)|(?<!\d),/giu;
function partsOf(raw) {
  const text = String(raw ?? '');
  return isOperatorOnly(text.trim()) ? [text] : text.split(LIST_SPLIT);
}

function stripParentheses(text) {
  let out = String(text ?? '');
  let prev;
  do {
    prev = out;
    out = out.replace(/\s*\([^()]*\)/gu, '');
  } while (out !== prev);
  return out.replace(/\s+/gu, ' ').trim();
}

function isSlashSeparator(text, i) {
  const before = text.slice(0, i);
  const after = text.slice(i + 1);
  if (!before.trim() || !after.trim()) return false;
  const prevChar = text[i - 1] ?? '';
  const nextChar = text[i + 1] ?? '';
  if (/\s/u.test(prevChar) || /\s/u.test(nextChar)) return true;
  if (/\d/u.test(prevChar) && /\d/u.test(nextChar)) return false;
  if (/\d\s*[a-zA-Zµ°%²³]+$/u.test(before) && /^[a-zA-Z0-9²³]+(?:\b|$)/u.test(after)) return false;
  return true;
}

export function splitAnswerOptions(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return [];
  const out = [];
  let depth = 0, start = 0;
  const pushSegment = seg => {
    const trimmed = seg.trim();
    if (!trimmed) return;
    if (isOperatorOnly(trimmed)) { out.push(trimmed); return; }
    let d = 0, s = 0;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '(') d++;
      else if (ch === ')' && d > 0) d--;
      else if (ch === '/' && d === 0 && isSlashSeparator(trimmed, i)) {
        const part = trimmed.slice(s, i).trim();
        if (part) out.push(part);
        s = i + 1;
      }
    }
    const last = trimmed.slice(s).trim();
    if (last) out.push(last);
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;
    else if (ch === '|' && depth === 0) {
      pushSegment(text.slice(start, i));
      start = i + 1;
    }
  }
  pushSegment(text.slice(start));
  return out;
}

function expandParentheses(alts) {
  const result = [];
  const seen = new Set();
  for (const raw of alts) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) continue;
    const stripped = stripParentheses(trimmed);
    if (stripped && !seen.has(stripped)) { seen.add(stripped); result.push(stripped); }
    if (!seen.has(trimmed)) { seen.add(trimmed); result.push(trimmed); }
  }
  return result;
}

export function normalizeAnswer(value) {
  return partsOf(value).map(normalizeText).filter(Boolean).join(SEP);
}

function looseKeys(p, full) {
  const keys = new Set();
  const flat = p.replace(/ /g, '');
  if (flat) keys.add('t:' + flat);
  const number = x => Number.isFinite(x) ? 'n:' + String(+x.toFixed(6)) : null;
  const date = (d, m, y) => (d >= 1 && d <= 31 && m >= 1 && m <= 12) ? 'd:' + d + '/' + m + (y ? '/' + y : '') : null;
  let s = p, m;
  if (full && (m = /^(?:nam|the ky)\s+(.+)$/.exec(s))) { s = m[1]; keys.add('t:' + s.replace(/ /g, '')); }
  if (full && (m = /^(?:ngay\s+)?(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+nam\s+(\d{4}))?$/.exec(s))) {
    const k = date(+m[1], +m[2], m[3]); if (k) keys.add(k);
    return keys;
  }
  if (full && (m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/.exec(s))) {
    const k = date(+m[1], +m[2], m[3]); if (k) keys.add(k);
  }
  if (full && (m = /^(-?\d+)\/(\d+)$/.exec(s)) && +m[2] !== 0) { const k = number(+m[1] / +m[2]); if (k) keys.add(k); return keys; }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    keys.add(number(Number(s.replace(/\./g, ''))));
    if (/^\d{1,3}\.\d{3}$/.test(s) && !/\.000$/.test(s)) keys.add(number(Number(s)));
    return keys;
  }
  if ((m = /^(-?\d+(?:\.\d+)?)(?:\s*([a-z]+\d{0,2}(?:\s[a-z]+\d{0,2}){0,3}))?$/.exec(s))) { const k = number(Number(m[1])); if (k) keys.add(k); }
  return keys;
}

function compileVariant(parts, full) {
  const compiled = parts.map(alts => alts.map(raw => {
    const n = normalizeText(raw);
    return { flat: n.replace(/ /g, ''), keys: looseKeys(n, full) };
  }).filter(a => a.flat));
  if (!compiled.length || compiled.some(p => !p.length)) return null;
  let flats = [''];
  for (const alts of compiled) {
    const next = [];
    for (const f of flats) for (const a of alts) if (next.length < 256) next.push(f + a.flat);
    flats = next;
  }
  return { parts: compiled, flats: new Set(flats) };
}

function matchParts(compiled, typed, full) {
  if (compiled.length !== typed.length) return false;
  const typedKeys = typed.map(t => looseKeys(t, full));
  const used = new Array(typed.length).fill(false);
  const go = i => {
    if (i === compiled.length) return true;
    for (let j = 0; j < typed.length; j++) {
      if (used[j] || !compiled[i].some(a => [...a.keys].some(k => typedKeys[j].has(k)))) continue;
      used[j] = true;
      if (go(i + 1)) return true;
      used[j] = false;
    }
    return false;
  };
  return go(0);
}

function makeAccepted(options, round) {
  const list = (Array.isArray(options) ? options : [options]).map(x => String(x));
  const loose = LOOSE_ROUNDS.includes(round);
  const variants = [];
  const structured = list.some(x => x.includes('\\'));
  let accepted;
  if (structured) {
    const parts = list.join('|').split('\\').map(part => expandParentheses(splitAnswerOptions(part)));
    accepted = list.map(normalizeAnswer);
    const v = compileVariant(parts, loose);
    if (v) variants.push(v);
  } else {
    const expanded = expandParentheses(list.flatMap(splitAnswerOptions));
    accepted = expanded.map(normalizeAnswer).filter(Boolean);
    for (const option of expanded) {
      const v = compileVariant(partsOf(option).map(part => [part]), loose);
      if (v) variants.push(v);
    }
  }
  Object.defineProperty(accepted, 'includes', {
    value(value) {
      if (!value) return false;
      const typed = value.split(SEP);
      const typedFlat = typed.join('').replace(/ /g, '');
      const chars = [...typedFlat.replace(/[^a-z0-9]/g, '')];
      for (const v of variants) {
        if (v.flats.has(typedFlat)) return true;
        if (v.parts.length > 1 && v.parts.every(p => p.some(a => a.flat.length === 1))
            && (matchParts(v.parts, typed, loose) || matchParts(v.parts, chars, loose))) return true;
        if (v.parts.length === 1 && typed.length === 1 && matchParts(v.parts, typed, loose)) return true;
        if (loose && matchParts(v.parts, typed, true)) return true;
      }
      return false;
    }
  });
  return accepted;
}

function displayAnswer(options) {
  const list = (Array.isArray(options) ? options : [options]).map(x => String(x));
  if (!list.some(x => x.includes('\\'))) return list[0];
  return list.join('|').split('\\').map(part => part.split('|')[0].trim()).join(', ');
}

function sample(list, amount, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, amount);
}

function build(list, round, kind, duration) {
  return list.map(([text, accepted, points, media, milliseconds, kindOfMedia], i) => ({
    text, accepted:makeAccepted(accepted,round), answer:displayAnswer(accepted), media,
    mediaType:kindOfMedia??mediaKind(media),
    videoMs:milliseconds??(mediaKind(media)==='video'?5500:0),
    round, kind, duration:typeof duration==='function'?duration(i,points):duration,
    roundIndex:i+1, roundTotal:list.length, points:points||10
  }));
}

const sampleBank={warmup,speed,finish,puzzles};
let importedBank=null;
export function useQuestionBank(bank){importedBank=bank}

export function workbookRows(){
  const headers=['nhom','cau_hoi','dap_an','diem','media','giay_video','manh_ghep'];
  const row=(group,[text,answers,points,media,milliseconds],tile='')=>[
    group,text,answers.join(' | '),points||'',media||'',media?.endsWith('.mp4')?(milliseconds??5500)/1000:'',tile
  ];
  const puzzle=puzzles[0];
  return [
    headers,...warmup.map(q=>row('khoi_dong',q)),
    ...puzzle.rows.map((q,i)=>row('vcnv_hang',q,'rainbow-'+(i+1)+'.webp')),
    row('vcnv_trung_tam',puzzle.center,'rainbow-5.webp'),
    row('vcnv_tu_khoa',['Từ khóa của chướng ngại vật là gì?',puzzle.keyword]),
    ...speed.map(q=>row('tang_toc',q)),...finish.map(q=>row('ve_dich',q))
  ];
}

function pickSpeed(list,random){
  const staticQuestions=list.filter(q=>!q[4]);
  const timedQuestions=list.filter(q=>q[4]);
  if(staticQuestions.length>=3&&timedQuestions.length){
    return [...sample(staticQuestions,3,random),...sample(timedQuestions,1,random)];
  }
  return sample(list,4,random).sort((a,b)=>Boolean(a[4])-Boolean(b[4]));
}

export function makeDeck(random,source,{playerCount=4,rounds=[0,1,2,3],fallbackBank}={}) {
  const bank=source??importedBank??sampleBank;
  const puzzle=rounds.includes(1)&&bank.puzzles.length?bank.puzzles[random(bank.puzzles.length)]:null;
  const personalCount=6*playerCount;
  const warm=rounds.includes(0)?(bank.fixed?bank.warmup:sample(bank.warmup,personalCount+12,random)):[];
  const speedSet=rounds.includes(2)?(bank.fixed?bank.speed:pickSpeed(bank.speed,random)):[];
  const reserved=new Set([...warm,...speedSet,...(puzzle?[...puzzle.rows,puzzle.center]:[])].map(q=>normalizeAnswer(q[0])));
  const finishPool=Object.fromEntries([20,30].map(points=>{
    if(!rounds.includes(3))return [points,[]];
    const primary=bank.fixed?bank.finish:sample(bank.finish,bank.finish.length,random);
    const supplements=bank.fixed?[...sample((fallbackBank?.finish??[]).filter(q=>!q[4]),(fallbackBank?.finish??[]).length,random),...sample(finish,finish.length,random)]:[];
    const rows=[];
    for(const q of [...primary,...supplements]){
      if(q[2]!==points||!q[1]?.some(a=>normalizeAnswer(a)))continue;
      const key=normalizeAnswer(q[0]);
      if(reserved.has(key))continue;
      reserved.add(key);rows.push(q);
      if(rows.length===3*playerCount)break;
    }
    return [points,build(rows,3,'finish',points===20?15000:20000)];
  }));
  return {
    tie:build(sample(bank.tie??[],(bank.tie??[]).length,random),4,'tie',15000),
    personal:build(warm.slice(0,personalCount),0,'personal',10000),
    shared:build(bank.fixed?warm.slice(24,36):warm.slice(personalCount),0,'shared',10000),
    puzzle:puzzle?{
      rows:build(puzzle.rows,1,'puzzle-row',15000),
      center:build([puzzle.center],1,'puzzle-center',15000)[0],
      keyword:build([['Từ khóa của chướng ngại vật là gì?',puzzle.keyword]],1,'keyword',15000)[0],
      picture:puzzle.picture, tiles:puzzle.tiles, board:puzzle.board
    }:null,
    speed:build(speedSet,2,'speed',i=>i<2?20000:30000),
    fixed:!!bank.fixed,
    finish:finishPool
  };
}

export function tieQuestion(index, random) {
  const a=14+index+random(21), b=11+random(12), c=6+random(9);
  return build([[`Tính ${a} × ${b} + ${c}.`,[String(a*b+c)]]],4,'tie',15000)[0];
}

const testFinish=Array.from({length:12},(_,i)=>{
  const points=i<6?20:30, slot=i%6, video=slot%2===0, n=(points===20?0:3)+Math.floor(slot/2)+2;
  return [video?`Trong video, có bao nhiêu hình tròn màu vàng? (Mẫu ${String.fromCharCode(65+i)})`:`Đếm số tiếng bíp trong đoạn âm thanh. (Mẫu ${String.fromCharCode(65+i)})`,[String(n),['hai','ba','bốn','năm','sáu','bảy'][n-2],`${n} ${video?'hình':'tiếng'}`],points,`test-${video?'video':'audio'}-${n}.${video?'mp4':'mp3'}`,video?6000:6034,video?'video':'audio'];
});
export const mediaTestBank={fixed:true,warmup:warmup.slice(0,36),puzzles:[{...puzzles[0],picture:undefined,tiles:[null,null,null,null,null],board:'test-puzzle-board.webp'}],speed:[...speed.slice(0,3),speed[6]],finish:testFinish};
export function makeMediaTestDeck(random,settings){
  const mode=settings.roundMode;
  const bank={...mediaTestBank};
  if(mode==='speed-video')bank.speed=[...speed.filter(q=>mediaKind(q[3])==='video').slice(0,1)];
  if(mode==='finish-video'||mode==='finish-audio')bank.finish=testFinish.filter(q=>q[5]===mode.slice(7));
  return makeDeck(random,bank,settings);
}
export function mediaTestWorkbookRows(){
  const rows=workbookRows();
  return [rows[0],...rows.slice(1).filter(r=>r[0]==='khoi_dong').slice(0,36),...rows.slice(1).filter(r=>r[0].startsWith('vcnv_')).map(r=>r[0]==='vcnv_tu_khoa'?[...r.slice(0,4),'test-puzzle-board.webp','','']:[...r.slice(0,6),'']),...mediaTestBank.speed.map(([q,a,p,m,ms])=>['tang_toc',q,a.join(' | '),'',m||'',ms?ms/1000:'','']),...testFinish.map(([q,a,p,m,ms])=>['ve_dich',q,a.join(' | '),p,m,ms/1000,''])];
}
