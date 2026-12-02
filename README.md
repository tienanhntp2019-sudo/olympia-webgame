# Olympia Online 1.8.0 — bản mã nguồn cập nhật

## Chạy và triển khai

- Node.js 22 trở lên. Chạy `npm ci`, `npm start`, rồi mở `http://localhost:3000`.
- Đề mặc định và media tự soạn được đóng gói sẵn. ZIP mã nguồn không chứa 96 media Olympia 26 dung lượng lớn; nếu muốn dùng đề cục bộ, chép thư mục `server/bank-data/Media` từ bốn ZIP v1.6 và giữ các workbook trong `server/bank-data/BoDe`. Nếu dùng Drive, giữ cấu hình môi trường hiện có và đồng bộ lại `/bank`; không cần tải lại media Drive.
- Khi cập nhật GitHub/Render, chỉ thay mã nguồn và các tệp cấu hình mẫu, giữ `.env`, thông tin Service Account và thư mục dữ liệu bền vững. Không công khai ngân hàng đề riêng hoặc khóa.

## Thay đổi v1.8

- Khởi động: một lần gửi mỗi câu, đúng hoặc sai đều chấm ngay. Giữ màn kết quả 1 giây và tổng kết lượt cũ.
- VCNV: hỗ trợ ảnh tổng thể ở cột `media` của `vcnv_tu_khoa`. Mỗi câu đúng mở đúng vùng clip-path; ô chưa mở/khóa vẫn che. Vẫn hỗ trợ 5 ảnh `manh_ghep` riêng.
- Tăng tốc có MP4: đồng hồ trả lời chạy cùng video, theo `giay_video` (điền thời lượng thực). Gửi trước video ghi 0 giây, gửi trong video tính thời gian từ lúc bắt đầu. Tại deadline hoặc sự kiện kết thúc video của người chơi, khóa gửi; không có grace 500 ms hay pha trả lời sau clip. Các client chạy theo timeline máy chủ, video tải chậm sẽ căn theo timeline này thay vì kéo dài giờ.
- Về đích: giữ luồng media trước, đồng hồ 15/20 giây sau media. Khung đáp án khi công bố có cùng phong cách Về đích ở các vòng; không tiết lộ sớm đáp án của đối thủ ở vòng trả lời đồng thời.
- Chữ câu hỏi tự thích ứng với chiều rộng khung, chiều cao màn hình, độ dài câu và media.
- Trong Cài đặt trận > Vòng thi: chọn Luyện tập · Tăng tốc MP4, Luyện tập · Về đích MP4 hoặc Luyện tập · Về đích MP3. Các chế độ này tự chọn 1 người, dùng media test tích hợp, không cần Drive. Tăng tốc luyện 1 câu video; Về đích luyện gói 3 câu đúng loại media.
- Trong Nguồn câu hỏi: chọn **Đề test v1.8 (MP4 + MP3)** và chọn toàn trận hoặc vòng Về đích. Chơi 1 người, gói 20–20–20 để xem cả MP4 và MP3. Excel tương ứng `examples/BoDe/De_Test_v18.xlsx`; media ở `server/media/`. Đề có 36 KĐ, 6 VCNV, 4 TT, 12 VĐ (6 MP4, 6 MP3); nếu nhiều người, câu dự phòng bổ sung từ đề mẫu như trước.
- Chạy kiểm thử logic: `node --test test/game.test.js test/media.test.js test/catalog.test.js test/drive.test.js test/v17.test.js test/v18.test.js`. `npm test` chạy thêm các test đọc XLSX và socket khi đã cài dependencies.

## Tính năng giữ từ v1.7

- Phòng 1–4 người; chọn toàn trận hoặc từng vòng Khởi động, VCNV, Tăng tốc, Về đích. Chủ phòng có thể chỉnh khi chưa bắt đầu.
- Đọc đề 5 từ/giây, tối thiểu 1,5 giây và tối đa 10 giây. Khởi động 10 giây; server chấp nhận bài nộp sát giờ trong 500 ms bổ sung.
- Gõ/gửi ngay khi câu hỏi xuất hiện; lần gửi trước pha trả lời ghi 0 giây. Chuông Khởi động chung và giải từ khóa VCNV mở khi đọc câu; chuông cướp điểm Về đích mở sau lượt chính sai/hết giờ theo luật. Nếu bấm sớm, server dùng thứ tự nhận tín hiệu để cấp quyền.
- Khởi động chấm ngay sau lần gửi duy nhất, ba vòng chính còn lại chấm ở cuối thời gian tương ứng. Về đích vẫn hiển thị nội dung đã gửi theo thời gian thực.
- Audio/video ngoài MP4 Tăng tốc phát riêng trước đồng hồ trả lời. Server chờ sự kiện kết thúc media của người chơi và có ngưỡng dự phòng 20 giây ngoài thời lượng khai báo, sau đó mở đủ giờ trả lời kể cả khi media lỗi. Tăng tốc 20/20/30 giây cho ba câu đầu, câu MP4 theo thời lượng video; Về đích 20 điểm 15 giây, 30 điểm 20 giây.
- Đề cố định cũng chọn 3 mức điểm 20/30, công bố gói và dùng ngôi sao tối đa một lần. Câu đúng mức điểm lấy từ đề trước, sau đó từ ngân hàng và câu mẫu dự phòng nếu thiếu; không lặp câu. Không bắt buộc dòng `bo_de_co_dinh`: nhận diện bộ 36/4/12 theo template. Các câu Về đích không có đáp án bị bỏ khỏi pool tính điểm.
- Kiểm thử logic: `node --test test/game.test.js test/media.test.js test/catalog.test.js test/drive.test.js test/v17.test.js test/v18.test.js`. Để chạy test socket và đọc XLSX trực tiếp, phải cài dependencies (`npm ci`) trước. Môi trường đóng gói không có đủ npm cache, chưa kiểm thử trình duyệt/socket thực tế.

## Tài liệu cấu hình (tiếp theo)

## Đóng góp câu hỏi

- Vào **Ngân hàng đề** tại `/bank`. Chọn Khởi động, Vượt chướng ngại vật, Tăng tốc hoặc Về đích để mở biểu mẫu tương ứng. VCNV lưu nguyên cụm bốn hàng ngang, một câu trung tâm và từ khóa. Về đích có thêm lựa chọn 20/30 điểm.
- Chọn câu chữ, ảnh, audio hoặc video. Dạng chữ cần lời câu hỏi. Dạng media cần file tải lên hoặc URL HTTPS trực tiếp. Audio và video cần thời lượng để đồng bộ cả phòng. Biểu mẫu tự đọc thời lượng của file nếu trình duyệt nhận dạng được.
- Nhập mật khẩu lưu đề `nhapdelegit` rồi bấm **Lưu vào ngân hàng đề**. Máy chủ xác thực mật khẩu và ghi câu hỏi cùng file trước khi cập nhật ngân hàng từng vòng. Có thể thay mật khẩu trên máy chủ bằng `OLYMPIA_CONTRIBUTION_KEY`. Quản trị Excel và Drive tiếp tục dùng `OLYMPIA_EDITOR_KEY`.
- Câu đóng góp được lưu trong `DongGop` dưới `OLYMPIA_BANK_DATA_DIR`, mặc định là `server/bank-data`. Trên hosting dùng ổ tạm, cần trỏ biến này tới ổ bền vững nếu muốn giữ dữ liệu qua lần triển khai lại.

## Luật chơi

- **Khởi động**. Mỗi người có 6 câu cá nhân, đúng +10. Sau đó có 12 câu chung. Chuông giành quyền trả lời, đúng +10, sai hoặc hết giờ −5. Chỉ đếm 3–2–1 ở đầu mỗi lượt cá nhân và đầu lượt chung. Chấm và cập nhật điểm ngay sau khi gửi đáp án hoặc hết giờ; hiện kết quả 1 giây rồi chuyển sang câu tiếp theo (vẫn giữ thời gian đọc đề). Cuối mỗi lượt, hiển thị tổng hợp câu hỏi, đáp án chuẩn, câu trả lời, đúng/sai và điểm trong 15 giây.
- **Vượt chướng ngại vật**. Chủ phòng mở 4 hàng ngang rồi ô trung tâm. Mỗi đáp án đúng được +10. Khung ảnh và khung chữ dùng tông đỏ. Khi hết giờ, công bố câu trả lời của cả bốn người trong 0,7 giây rồi chấm, cập nhật điểm và mở mảnh nếu có ít nhất một người đủ quyền trả lời đúng; nếu không thì giữ khóa. Chuông giải từ khóa dùng được trong khi chơi hàng ngang hoặc sau đó, với các mức +60/+50/+40/+30/+20. Sau khi giành chuông, giải sai hoặc hết giờ sẽ khóa người đó trong phần VCNV. Điểm hàng ngang đã chấm được giữ.
- **Tăng tốc**. Chủ phòng mở các câu, với thời gian trả lời 20/20/30 giây cho ba câu đầu, câu 4 MP4 theo thời lượng video. Ba câu đầu tính thời gian đọc theo độ dài. Câu có audio hoặc video đếm 3–2–1 rồi phát; ô trả lời mở từ lúc hiện câu hỏi. Với MP4 Tăng tốc, đồng hồ trả lời bắt đầu cùng video và khóa khi video kết thúc; audio Tăng tốc vẫn theo luồng cũ. Khi hết giờ, máy mới chấm lần gửi cuối của từng người, xếp đáp án đúng theo thời điểm nhận ở độ chính xác 0,01 giây và trao 40/30/20/10 điểm. Trùng thời gian có cùng mức điểm và bỏ qua hạng kế tiếp tương ứng.
- **Về đích**. Người có điểm cao nhất trong nhóm chưa thi được chọn lượt tiếp theo. Mỗi người chọn gói 3 câu mức 20 hoặc 30 điểm. Sau khi xác nhận gói, toàn phòng xem gói đã chọn trong 3 giây. Gói vẫn hiển thị trong lượt. Trước mỗi câu chưa sử dụng ngôi sao, có màn chọn Ngôi sao hy vọng; khi đã dùng thì tự bỏ qua các màn chọn sau. Ngôi sao vàng nằm ở góc phải khung câu hỏi và biến mất khi công bố kết quả. Sau đó máy đếm 3–2–1 và mở đề. Người có quyền trả lời (cả lượt chính và lượt cướp điểm) có thể sửa đáp án đến hết thời gian; nội dung đã gửi hiển thị ngay cho toàn phòng (kể cả lượt cướp), nhưng chỉ khi hết giờ máy chấm đáp án cuối và cập nhật điểm. Nếu lượt chính sai hoặc hết giờ không trả lời, máy mở chuông cướp điểm trong 5 giây, không tiết lộ đáp án chuẩn trước lượt cướp. Trừ điểm kép được chặn và điểm sàn là 0.
- **Câu hỏi phụ**. Chỉ người bằng điểm dẫn đầu có quyền bấm chuông. Người đầu tiên trả lời đúng đứng nhất, giữ nguyên tổng điểm.
- Mọi câu hỏi tính thời gian đọc theo 5 từ (phân cách bằng khoảng trắng)/giây, giới hạn 1,5–10 giây. Khởi động cá nhân có 10 giây trả lời; Khởi động chung có 10 giây giành chuông và 10 giây nhập đáp án sau khi giành chuông. Các vòng khác giữ nguyên thời gian trả lời. Các câu Về đích chính tính 15/20 giây theo gói. Media phát có tiếng khi âm thanh được bật. Nếu trình duyệt chặn tự phát, bấm nút phát cạnh media để tiếp tục theo đồng hồ. Thời điểm gửi do máy chủ ghi nhận, nên kết nối mạng vẫn ảnh hưởng các lần giành chuông và Tăng tốc.

Trận có chat và tổng kết sau mỗi vòng. Tin nhắn của người khác phát âm báo, khung chat đổi màu và hiện số tin chưa đọc nếu đang đóng hoặc tab bị ẩn; mở chat để đánh dấu đã đọc. Âm báo phụ thuộc nút âm thanh và quyền phát âm thanh của trình duyệt. Bảng điểm luôn lấy điểm trực tiếp từ máy chủ, không chờ tổng kết. Máy chủ giữ đáp án chuẩn của câu thi cho đến lúc công bố; riêng Về đích công khai nội dung người chơi đã gửi theo yêu cầu. Âm thanh được tạo trong trình duyệt và có nút tắt. Mỗi lần giành chuông hợp lệ (kể cả xếp hàng VCNV), server phát sự kiện có số thứ tự và khung người chơi đổi màu vàng; tiếng chuông không phát lặp khi state cập nhật. Khung nhập câu trả lời được làm nổi bật.

## Excel và bộ đề mẫu

Bộ đề và clip tự soạn được tích hợp sẵn. Có thể tham khảo phiên bản đầy đủ của chương trình để đối chiếu trình tự các vòng. [VTV xem lại Chung kết Olympia 2026](https://vtv.vn/xem-lai-tron-ven-chung-ket-duong-len-dinh-olympia-2026-100261031224918983.htm)

Trang **Ngân hàng đề** dùng biến môi trường `OLYMPIA_EDITOR_KEY` với mã từ 16 ký tự. Trên Render, thêm biến ở **Environment**, sau đó truy cập `/bank`. Tải mẫu, sửa trong sheet `CauHoi` rồi nhập lại. Có thể nhập nhiều cách viết đúng, phân cách bằng `|`.

| Nhóm trong Excel | Yêu cầu |
| --- | --- |
| `khoi_dong` | Từ 36 câu để chia 24 cá nhân và 12 câu chung |
| `vcnv_hang` | Đúng 4 câu, có thể đính kèm từng ảnh mảnh ghép |
| `vcnv_trung_tam` | Đúng 1 câu, có thể kèm ảnh, audio hoặc video |
| `vcnv_tu_khoa` | Đúng 1 từ khóa với các cách viết hợp lệ |
| `tang_toc` | Ít nhất bốn câu. Có thể dùng chữ, ảnh, audio hoặc video. |
| `ve_dich` | Tối thiểu 12 câu 20 điểm và 12 câu 30 điểm để mọi gói đều hợp lệ |

`media` nhận tên tệp đi kèm trong `server/media/` hoặc URL HTTPS trực tiếp của ảnh, audio hoặc video. Nhập thời lượng thật của audio hoặc video vào `giay_video`, từ 1 đến 120 giây. Các ô `manh_ghep` là ảnh cho từng mảnh. Để bố cục ảnh ghép khớp, dùng năm ảnh cùng kích thước có vùng trong suốt theo các tệp WebP mẫu. Gói mẫu có clip 5,5 giây ở ô trung tâm VCNV và hai lựa chọn clip 30 giây cho câu 4 Tăng tốc. Để chơi một đề có sẵn theo đúng thứ tự, không cần đặt dòng `bo_de_co_dinh`; bộ 36/4/12 tự được nhận diện. Đề cố định cần 36 câu Khởi động, cụm VCNV, bốn câu Tăng tốc và 12 câu Về đích. Dùng ô đáp án trống cho câu tham khảo.

Bộ đề nhập trên website có hiệu lực cho các trận mới trong phiên máy chủ đang chạy. Để tự dùng lại sau khi Render khởi động, có thể đặt tệp tại `server/custom-bank.xlsx` khi triển khai. Chỉ lưu đề và đáp án cần giữ kín trong kho mã nguồn riêng tư. Tệp mẫu và mã nguồn đi kèm bộ đề đã công khai cho người thử.

## Google Drive / Google Sheets (v1.5)

Không phải công khai đề hoặc chia sẻ link cho thí sinh. Server sử dụng Google Drive API v3, OAuth 2.0 Service Account với scope `drive.readonly`. Mọi thao tác quản trị cần mã `OLYMPIA_EDITOR_KEY`. Ban đề sửa nội dung trên Drive; admin chủ động đồng bộ lại ở `/bank`. Mỗi lần đồng bộ thành công thay bộ đề mặc định cho các trận bắt đầu sau đó, không thay đổi câu hỏi hoặc media của trận đang chạy. Bản 1.5 thêm chọn nguồn đề độc lập cho mỗi phòng, không ghi kết quả ngược lên Sheets.

### 1. Tạo Service Account

1. Mở https://console.cloud.google.com/ và tạo/chọn project.
2. Trong **APIs & Services → Library**, bật **Google Drive API**. Không cần bật Sheets API riêng vì server xuất Google Sheets thành XLSX bằng Drive API.
3. Vào **IAM & Admin → Service Accounts → Create service account**. Không cần gán quyền Owner/Editor của project cho tài khoản này.
4. Mở Service Account vừa tạo, chọn **Keys → Add key → Create new key → JSON** (nếu chính sách tổ chức cho phép). Giữ kín JSON, không commit lên GitHub. Sao chép `client_email` để chia sẻ thư mục Drive. Nếu chính sách khóa Service Account cấm tạo key, cần quản trị viên cho phép hoặc thay cơ chế xác thực.

### 2. Tạo ngân hàng đề

- Tạo thư mục Drive riêng tư `Olympia - Ngan hang de` và chia sẻ quyền **Viewer** cho email Service Account. Không bật Anyone with the link.
- Trong `/bank` tải mẫu Excel, đưa lên thư mục và dùng Google Sheets mở/chuyển đổi, hoặc để nguyên `.xlsx`. Giữ tab `CauHoi`, đúng bảy tiêu đề và các nhóm như mẫu. Tệp ở thư mục gốc và BoDe là đề hoàn chỉnh; các thư mục riêng từng vòng được mô tả ở phần v1.5 bên dưới.
- Với ảnh/video riêng tư, tải vào Drive, chia sẻ quyền Viewer cho Service Account (có thể kế thừa từ thư mục). Dùng `drive:FILE_ID` trong cột `media` hoặc `manh_ghep`. Ví dụ URL `https://drive.google.com/file/d/ABC.../view` có ID nằm giữa `/d/` và `/view`. Có thể dùng link chia sẻ của tệp Google Drive. Hỗ trợ ảnh PNG/JPEG/WebP/GIF/AVIF, MP3/WAV/OGG/M4A/AAC và MP4/WebM/OGV theo codec trình duyệt; tối đa 20 MB mỗi media và 64 MB tổng media Drive mỗi bộ đề. XLSX tối đa 1 MB. Với các mảnh ghép dùng ảnh cùng kích thước và vùng trong suốt đúng mẫu.
- URL HTTPS trực tiếp cũ vẫn được hỗ trợ, nhưng không tải vào snapshot; để trận không phụ thuộc tài nguyên bên ngoài nên dùng `drive:...` hoặc media tích hợp.

### 3. Cấu hình server

Trong Render → Environment, thêm các biến sau (hoặc đặt trong shell trước khi chạy local; không đưa khóa thật vào repo):

| Biến | Giá trị |
|---|---|
| `OLYMPIA_EDITOR_KEY` | Mã quản trị ngẫu nhiên, tối thiểu 16 ký tự |
| `OLYMPIA_DRIVE_FOLDER_ID` | ID thư mục (phần sau `/folders/` trong URL) |
| `OLYMPIA_GOOGLE_CREDENTIALS` | Toàn bộ nội dung JSON Service Account, giữ nguyên ký tự thoát của private_key |
| `OLYMPIA_DRIVE_DEFAULT_FILE_ID` | Tùy chọn: ID bộ đề trong thư mục để tự đồng bộ lúc server khởi động |

Với Node.js 22 có thể dùng `node --env-file=.env server/index.js` sau khi tạo `.env` riêng (xem `.env.example` và giữ `.env` ngoài git). Các biến trên đều là cấu hình máy chủ, không gửi xuống client.

### 4. Đồng bộ và thi

1. Mở `https://<dia-chi-web>/bank`, nhập mã quản trị.
2. Chọn **Lấy danh sách từ Drive**, chọn bộ đề và bấm **Đồng bộ và kích hoạt bộ đề**.
3. Chờ thông báo nhập thành công. Nếu có lỗi, bộ đề đang hoạt động vẫn được giữ nguyên. Sau mỗi lần sửa Sheets, đồng bộ lại để cập nhật các trận sau.
4. Chủ phòng bắt đầu trận. Máy bốc đề từ snapshot đang kích hoạt; ảnh/video riêng tư đã tải về RAM được phục vụ qua token media của trận. Không có yêu cầu Drive nào trong quá trình thi.

Bộ đề đang kích hoạt và media lưu trong RAM. Khi server restart, cấu hình `OLYMPIA_DRIVE_DEFAULT_FILE_ID` sẽ tải bộ đề mặc định; lựa chọn thủ công không tự lưu qua restart. Nếu đồng bộ lúc khởi động lỗi, server dùng đề Excel local hợp lệ hoặc đề mẫu. Kiểm tra trang quản trị trước khi mở trận thật. Tránh đồng bộ liên tục nhiều bộ media lớn khi còn nhiều phòng đang chơi vì các snapshot cũ phải được giữ đến khi phòng kết thúc/đóng. Chỉ dùng Service Account chuyên biệt cho ngân hàng đề.

Tài liệu API: https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list ; https://developers.google.com/workspace/drive/api/reference/rest/v3/files/export ; https://developers.google.com/workspace/drive/api/guides/manage-downloads

## Chạy và triển khai

Cần Node.js 22 trở lên.

```sh
npm ci
npm test
npm start
```

Có thể chạy kiểm thử luật chơi và Drive giả lập bằng `node --test test/game.test.js test/drive.test.js test/catalog.test.js` (không cần thư viện ngoài). Các bài test Excel và WebSocket cần `npm ci`.

Mở `http://localhost:3000`. Có thể đổi cổng bằng biến `PORT`. Trang và Socket.IO cùng do một máy chủ phục vụ.

Đưa các tệp trong thư mục gói lên gốc repo GitHub. Trên Render chọn **New → Blueprint**, chọn nhánh `main` và đường dẫn `render.yaml`. Gói cấu hình dịch vụ Node.js ở Singapore, Free, với đường kiểm tra `/ping`. Nếu dịch vụ đã tồn tại, chọn **Manual Deploy → Deploy latest commit** sau khi đẩy mã.

Render Free có thể ngủ sau thời gian rảnh. Phòng đang chơi lưu trong RAM, nên tạo phòng mới sau khi dịch vụ khởi động lại. [Render Free](https://render.com/docs/free) · [WebSocket trên Render](https://render.com/docs/websocket)

## Ngân hàng động v1.5 (không phân độ khó)

Giữ nguyên tất cả biến môi trường của v1.4. Trong thư mục Drive hiện có, thêm các thư mục con **đúng tên**: `BoDe`, `KhoiDong`, `VCNV`, `TangToc`, `VeDich`, `CauHoiPhu`, `Media`. Đề hoàn chỉnh ở thư mục gốc vẫn được nhận diện như trước. Chỉ đọc các thư mục con cấp một có tên quy định; Media không được đọc như Excel.

| Thư mục | Nhóm hợp lệ trong cột nhom | Quy tắc |
|---|---|---|
| BoDe (hoặc gốc) | Toàn bộ nhóm | Đủ 4 vòng như mẫu v1.4, có thể có cau_hoi_phu |
| KhoiDong | khoi_dong | Mỗi file 1–200 câu; tổng ngân hàng cần 36 câu khác nhau |
| VCNV | vcnv_hang, vcnv_trung_tam, vcnv_tu_khoa | Mỗi file đúng 4 hàng, 1 trung tâm, 1 từ khóa, giữ nguyên cả cụm |
| TangToc | tang_toc | Mỗi file 1–60 câu; toàn ngân hàng cần ít nhất 4 câu, trộn được chữ, ảnh, audio và video |
| VeDich | ve_dich | Mỗi file 1–200 câu, điểm 20 hoặc 30; tổng cần 12 câu mỗi mức |
| CauHoiPhu | cau_hoi_phu | Câu chữ, tùy chọn; nếu hết câu dùng toán dự phòng |

Tất cả file dùng tab `CauHoi` và 7 cột cũ. Đề hoàn chỉnh cũng đóng góp vào ngân hàng từng vòng; câu có cùng nội dung chuẩn hóa sẽ được gộp. Không có cột độ khó. Thêm file mới hoặc sửa nội dung trên Drive rồi vào `/bank`, nhập mã quản trị và bấm **Đồng bộ toàn bộ ngân hàng từng vòng**. Máy chủ cũng quét khi khởi động và mỗi 5 phút khi còn chạy; không có tác vụ giữ Render Free thức. Chỉ tải lại workbook có `modifiedTime` thay đổi; lỗi cả lượt quét giữ snapshot trước, file riêng bị lỗi được loại và báo trên trang quản trị.

Khi tạo phòng chọn một trong bốn chế độ: **Random từ ngân hàng từng vòng**, **Random nguyên bộ đề**, **Chọn bộ đề cố định**, hoặc **Đề đang kích hoạt / dự phòng** (luồng v1.4). Đề bốc ở lúc bắt đầu trận, không công khai tên đề đã bốc trước khi kết thúc. Bốc 24 KĐ cá nhân + 12 KĐ chung, nguyên cụm VCNV, 4 câu Tăng tốc, 12 VĐ mỗi mức để dành đủ cho mọi gói. Không trùng nội dung câu trong deck; nếu không đủ dữ liệu hợp lệ thì báo lỗi trước trận. Random nguyên bộ tránh lặp file liền kề khi chơi lại cùng phòng nếu có lựa chọn khác; không có lịch sử lâu dài qua restart. Các bộ đề có tên file công khai ở menu chọn tay, nên không đặt tên chứa đáp án.

Drive media: dùng `drive:FILE_ID` như v1.4. Quét chỉ đọc workbook/metadata; khi bắt đầu trận mới tải media riêng tư đã bốc, tối đa 20 MB/tệp, 32 MB media mỗi trận random theo vòng và 64 MB cho bộ cố định và 128 MB tổng media Drive cho các trận random đã chuẩn bị; tối đa 2 phòng chuẩn bị cùng lúc. Trận giữ snapshot riêng và không gọi Drive trong khi thi. Nếu Drive ngắt sau khi quét, vẫn bốc từ snapshot RAM nếu media không cần tải thêm; nếu tải media thất bại, chọn lại hoặc dùng nguồn dự phòng. URL HTTPS ngoài Drive vẫn phụ thuộc máy chủ bên ngoài. Cache RAM mất khi Render restart.

Các file trong `examples/` là mẫu nhập được, không bắt buộc chép vào server; upload file vào thư mục Drive tương ứng. Một số nội dung lặp có chủ ý để minh họa dedup; mẫu dùng media có sẵn trong `server/media`.

**Cập nhật server đang chạy**: chép toàn bộ mã nguồn lên repo hiện tại, giữ biến môi trường bí mật, chạy npm ci/npm test tại máy local trước khi Manual Deploy trên Render. Không cần tạo lại Service Account. Sau deploy kiểm tra `/bank` và cả 4 lựa chọn ở giao diện tạo phòng.
