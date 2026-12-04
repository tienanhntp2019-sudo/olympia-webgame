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
