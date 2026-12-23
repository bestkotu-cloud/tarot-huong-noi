# Tarot hướng nội — hướng dẫn đưa web lên mạng miễn phí

Web xếp hàng xem tarot cho kênh TikTok https://www.tiktok.com/@dxt_98257
Hữu duyên 1 câu · xem chi tiết mất phí trên live · đặt lịch xem riêng
01:00–04:00 sáng / 19:00–21:00. Giao diện nền đen, chữ trắng, viền neon
đổi màu chậm, sao trắng liên kết thành chòm sao.

Web gồm 2 phần đều miễn phí:

- **GitHub Pages** chứa trang web (khách mở link này).
- **Supabase** giữ hàng chờ dùng chung, ảnh bill và tài khoản quản trị.

Không cần mua VPS/hosting, không cần biết code. Làm đúng thứ tự 4 bước dưới.

## Xem thử ngay (chưa cần làm gì)

Mở `index.html` bằng trình duyệt. Khi `config.js` còn trống, web chạy
**chế độ DEMO**: dữ liệu chỉ lưu trên trình duyệt đó, vào địa chỉ thêm
`#admin` ở cuối, nhập email/mật khẩu bất kỳ để xem giao diện quản trị.
Demo chỉ để xem giao diện — khách ở máy khác không thấy hàng chờ của nhau.
Muốn dùng thật trên live thì làm 4 bước sau.

## BẢN FINAL (23/12/2026) — dùng bản này

- **Sửa lỗi chọn vấn đề bước 1:** bản cũ khóa (disable) mọi trường
  của form trước khi đọc dữ liệu gửi đi, mà dữ liệu form không lấy
  trường đang khóa, nên khách chọn vấn đề rồi vẫn bị báo "chưa chọn
  vấn đề ở bước 1". Nay trang chụp toàn bộ dữ liệu (kể cả ảnh bill,
  ô follow/thả tim) trước khi khóa form, đồng thời nhớ vấn đề đã
  chọn qua mọi lần dựng lại form/tự cập nhật và đồng bộ cả 3 form
  hữu duyên/mất phí/đặt lịch riêng + form sửa thông tin.
- **Đã xóa hẳn chức năng giọng đọc** theo yêu cầu: không còn nút
  đọc, ô chọn giọng, nghe thử hay mã đọc thành tiếng trong trang.
- **Độ ổn định:** một truy vấn lỗi/mất mạng không kéo sập cả lượt
  cập nhật (giữ dữ liệu cũ); polling tự giãn nhịp 5→30 giây khi
  mạng lỗi và cập nhật ngay khi có mạng lại/quay lại tab; gửi form
  khi mất mạng báo rõ ngay; dựng lại form giữ nội dung đang nhập,
  vị trí con trỏ và vấn đề đã chọn; service worker ưu tiên bản mới
  nhưng mạng chậm quá 4 giây thì dùng bản gần nhất, không treo
  trang, và tự kiểm tra bản mới khi quay lại tab.
- Giữ nguyên: hữu duyên chỉ 1 lần + năn nỉ reader, huy hiệu đã xem
  tách loại, cảnh báo đỏ lượt hữu duyên trùng.
- **Cập nhật:** up đè 6 file `index.html`, `styles.css`, `app.js`,
  `sw.js`, `README.md`, `supabase-setup.sql`, rồi **chạy lại toàn bộ
  `supabase-setup.sql`** một lần trước giờ live (an toàn, không mất
  dữ liệu/bảng giá). Không cần up `config.js`, logo, QR,
  `manifest.json`. Up xong tải lại trang bằng Ctrl+Shift+R một lần.

## Huy hiệu "Đã xem X lần trước" và lượt hữu duyên trùng còn sót (23/12/2026)

Huy hiệu **Đã xem X lần trước** đếm MỌI lượt đã xem xong khớp danh
tính (hữu duyên + mất phí trên live + lịch riêng), nay ghi rõ tách
loại, ví dụ "Đã xem 3 lần trước (mất phí 2 · lịch riêng 1)".
Khóa hữu duyên 1 lần chỉ chặn khi lượt trước là **hữu duyên** đã
xem xong — khách từng xem mất phí/lịch riêng vẫn hữu duyên được
1 lần. Lượt hữu duyên đang chờ mà khách đã hữu duyên trước đó
(vào trước khi up bản mới/chạy SQL, hoặc được cho phép lại) sẽ có
cảnh báo đỏ trên thẻ quản trị; bấm **Bỏ qua / vắng mặt** nếu không
phải bạn cho phép. Lưu ý: khóa chỉ có hiệu lực sau khi up đè file
mới VÀ chạy lại toàn bộ `supabase-setup.sql`; lượt đã vào hàng chờ
trước thời điểm đó không tự bị loại.

## Bản rà soát dùng nhiều (23/12/2026, mới nhất)

Rà soát sâu vai khách + quản trị khi live đông, đã sửa: polling không
thấy khách sửa thông tin (chữ ký vẽ lại thiếu trường), đăng xuất/hết phiên còn sót dữ liệu khách
(năn nỉ, thống kê, preview câu chuyện) trong trang, bấm đúp
chấp nhận/từ chối năn nỉ và cho hữu duyên lại cấp thừa lượt, đóng/mở
hàng bấm đúp lật ngược, năn nỉ cướp cuộn trang và hỏi trạng thái vô
hạn, đổi định dạng ngày sinh (12/03/1998 ↔ 1998-03-12) hoặc thêm @
vào TikTok để lách khóa hữu duyên, view công khai có thể bị ghi xuyên
xuống bảng gốc, hàm dò dấu vết gọi trực tiếp được, sửa thông tin lượt
đang chờ thành danh tính đã hữu duyên để lách khóa, lượt cho phép bị
tiêu thụ oan khi khách chưa từng hữu duyên hoặc đang có lượt chờ. Tải dữ liệu nặng
(lịch sử/thống kê/lượt truy cập) giảm còn 30 giây/lần khi đang ở tab
Live. **Cập nhật: up đè `index.html`, `styles.css`, `app.js`, `sw.js`,
`README.md`, `supabase-setup.sql` rồi chạy lại toàn bộ
`supabase-setup.sql` một lần** (an toàn, không mất dữ liệu/bảng giá),
làm trước giờ live.

## Hữu duyên chỉ 1 lần + năn nỉ reader (mới nhất, 23/12/2026)

- **Mỗi người chỉ hữu duyên 1 lần.** Khách đã được xem hữu duyên xong
  (lượt `done`) mà xếp hàng hữu duyên lần 2 sẽ bị chặn ngay ở
  database (trigger phía Supabase, gọi API thẳng cũng không lách
  được) và thấy đúng thông báo: “bạn đã được hữu duyên rồi hãy năn
  nỉ reader hoặc chuyển sang xem mất phí nhé”, kèm ô viết lời năn nỉ,
  nút **Gửi yêu cầu năn nỉ reader** và nút chuyển sang xem mất phí.
  Lượt mất phí và đặt lịch riêng không bị ảnh hưởng.
- **Dấu vết chống lách:** hệ thống khớp lượt hữu duyên đã xong theo
  bất kỳ dấu vết nào — mã trình duyệt, hash dấu vết thiết bị
  (canvas/WebGL/màn hình/múi giờ/ngôn ngữ, chỉ lưu bản hash, không
  lưu thông tin gốc), tên TikTok chuẩn hóa (bỏ @), hoặc họ tên chuẩn
  hóa + ngày sinh. Đổi trình duyệt/máy mà giữ TikTok hoặc tên +
  ngày sinh vẫn bị chặn. Giới hạn thật: ai đổi cả thiết bị, TikTok,
  họ tên và ngày sinh thì không hệ thống nào nhận ra được; dấu vết
  thiết bị cũng có thể bị giả lập. Người nhà dùng chung máy/TikTok
  có thể bị chặn nhầm — dùng nút cho phép lại bên dưới.
- **Năn nỉ reader:** mỗi danh tính chỉ có 1 yêu cầu đang chờ (chống
  spam phía server). Quản trị thấy yêu cầu ở tab Live kèm chuông và
  huy hiệu số lượng. **Chấp nhận** = khách được hữu duyên lại đúng
  1 lần nữa; **Từ chối** = vẫn bị chặn. Trang khách tự cập nhật
  trạng thái chờ/được chấp nhận/bị từ chối.
- **Cho hữu duyên lại:** nút trên từng thẻ hàng chờ và từng lượt
  trong mục Đã xem, cấp đúng 1 lượt cho phép dùng 1 lần cho khách đó
  (trường hợp chặn nhầm, dùng chung máy). Thẻ khách hiện huy hiệu
  “Đã hữu duyên X lần”.
- **Cập nhật:** up đè `index.html`, `styles.css`, `app.js`, `sw.js`,
  `README.md`, `supabase-setup.sql` lên GitHub rồi **bắt buộc chạy
  lại toàn bộ `supabase-setup.sql`** trong Supabase SQL Editor một
  lần (chạy lại an toàn, không mất dữ liệu, không đổi bảng giá).
  Không cần up `config.js`, logo, QR, `manifest.json`.

## Bản form theo vấn đề (21/12/2026)

- **Chọn vấn đề trước:** cả 3 form khách (hữu duyên, chi tiết trên
  live, đặt lịch riêng) đều bắt đầu bằng ô **Bước 1 · Vấn đề cần
  xem**. Chọn xong form mới hiện đúng trường của vấn đề đó, chọn ở
  một tab thì hai form còn lại theo cùng vấn đề:
  - *Tình yêu:* người ấy + ngày sinh người ấy (không bắt buộc, kể cả
    khi độc thân), tình trạng mối quan hệ (độc thân/mập mờ/có người
    yêu/đã kết hôn/đã chia tay/khác tự ghi), ghi chú gợi ý thời gian yêu.
  - *Công việc:* không còn người ấy/độc thân; tình trạng công việc
    (đang có việc/thất nghiệp/đang tìm việc/tự kinh doanh/đang đi
    học/đang du học/khác tự ghi), mô tả công việc, ghi chú gợi ý thời
    gian làm việc/kinh nghiệm.
  - *Học tập:* tình trạng học tập (cấp 3/đại học/du học/ôn thi/đã tốt
    nghiệp/khác), ngành/trường, ghi chú thời gian học/dự định.
  - *Khác:* tình trạng + mô tả tự ghi.
  Sửa thông tin lượt của khách cũng đổi trường theo vấn đề. Thẻ quản
  trị, lịch riêng, đã xem và CSV ghi nhãn đúng theo vấn đề; bổ trợ
  quản trị của công việc/học tập không hiện người ấy/độ hợp.
- **Dữ liệu:** thêm cột `detail` (mô tả theo vấn đề) cho
  `queue_entries` + `bookings`; `relationship` giữ tình trạng theo
  vấn đề, `partner_*` chỉ dùng cho tình yêu. **Bắt buộc chạy lại
  toàn bộ `supabase-setup.sql`** một lần (an toàn, không mất dữ liệu,
  không đụng bảng giá/gói đang bán). Lượt cũ vẫn hiện bình thường.
- **Cập nhật:** up đè `index.html`, `styles.css`, `app.js`,
  `supabase-setup.sql`, `sw.js`, `README.md` lên GitHub rồi chạy lại
  SQL. Không cần up `config.js`, logo, QR, `manifest.json`.

## Bản rà soát đông khách (mới nhất, 17/12/2026)

- Sửa hiệu năng khi live đông: hàng chờ/lịch sử lớn không còn làm
  trang quản trị đơ (đếm lịch sử khách quay lại, định dạng ngày giờ,
  mục Đã xem hiện 120 lượt gần nhất, hàng chờ công khai hiện 100
  người đầu). Bấm nhanh liên tục các nút quản trị không còn chạy
  trùng; ghi chú đang gõ dở, mục bổ trợ đang mở được giữ khi trang
  tự cập nhật.
- Bảo mật riêng tư: câu chuyện hiển thị chỉ lưu đúng phần đã tích
  chọn (phần không chọn không còn nằm trong dữ liệu khách đọc được).
- Khóa phía server (bắt buộc chạy lại `supabase-setup.sql`): hàng
  đã đóng, gói đã ngừng bán, khung giờ bận/đã qua giờ Việt Nam,
  khách đang có lượt/lịch active đều bị chặn ở database, kể cả
  tab cũ hoặc gọi API thẳng. Mỗi trình duyệt chỉ có 1 lượt active
  và 1 lịch active.
- Khách: không gửi trùng 2 form, không mất lượt/lịch khi gửi chéo,
  ngày sinh sai định dạng được báo ngay, ảnh bill HEIC/quá lớn được
  hướng dẫn chụp màn hình, lỗi mạng hiện rõ thay vì báo sai trạng thái.

## Bản bổ trợ quản trị theo vấn đề + công cụ tra cứu (mới nhất, 17/12/2026)

- **Phía khách giữ nguyên**, chỉ thêm ô chọn **Vấn đề cần xem**:
  Tình yêu / Công việc / Học tập / Khác trong cả 3 form hữu duyên,
  chi tiết trên live và đặt lịch riêng. Ngày sinh vẫn ghi chữ tự do,
  không bắt buộc, chỉ năm hoặc "không nhớ" đều được.
- **Thông tin bổ trợ chỉ hiện phía quản trị** trong từng thẻ khách
  (hàng chờ, lịch riêng, đã xem), khách không thấy: cung hoàng đạo,
  tuổi con giáp tính theo Tết, ngũ hành nạp âm, số chủ đạo.
  Đề xuất theo đúng vấn đề khách chọn:
  - *Tình yêu:* keywords tình cảm của cung, điểm mạnh/yếu của cung và
    số chủ đạo, độ hợp hai người % kèm breakdown tam hợp/lục hợp/
    tứ hành xung/lục xung + nguyên tố cung + ngũ hành; độc thân thì
    gợi ý hợp cung, hợp tuổi, hợp số.
  - *Công việc:* keywords công việc, điểm mạnh/yếu, hợp ngành/lĩnh
    vực, hợp cung/tuổi/số cộng sự.
  - *Học tập:* số chủ đạo mạnh/yếu, hợp ngành học, gợi ý đi nước
    ngoài/du học, keywords học tập của cung.
  - *Khác:* tổng quan cung + số chủ đạo, tuổi hợp/khắc.
  Phần trăm độ hợp chỉ là tham khảo mở đầu câu chuyện, không phán chắc.
- **Tab Công cụ tra cứu** trong quản trị, gọn và ít phải gõ:
  tra tarot gom theo bộ **Ẩn chính / Bộ Gậy / Bộ Cốc / Bộ Kiếm /
  Bộ Tiền**, bấm bộ để mở/thu, bấm lá để xem nghĩa tình yêu /
  công việc / tiền bạc + nghĩa ngược (đủ 78 lá); cung hoàng đạo gom
  theo nguyên tố Lửa/Đất/Khí/Nước; năm sinh bấm nhanh con giáp hoặc
  nhập năm để xem tam hợp, lục hợp, tứ hành xung, lục xung.
  Ô tìm kiếm vẫn có để tra nhanh khi cần, dữ liệu nằm sẵn trong
  trang nên tra được cả khi mạng chập chờn.
- Vấn đề cần xem không hiện ở hàng chờ công khai, chỉ quản trị và
  chính khách (khi sửa thông tin) thấy.
- Đã kiểm tra hồi quy toàn bộ tính năng cũ + mới: 146 kiểm tra tự
  động trên trang thật ở chế độ demo đều đạt, SQL parse bằng parser
  Postgres thật đạt.

**Cách cập nhật:** up đè lên GitHub 6 file: `index.html`,
`styles.css`, `app.js`, `supabase-setup.sql`, `README.md`, `sw.js`
(không cần up lại `config.js`, `logo.png`, `qr-thanh-toan.png`,
`manifest.json`). Sau đó vào Supabase **SQL Editor** chạy lại toàn
bộ `supabase-setup.sql` một lần — **bắt buộc** để thêm cột vấn đề
cần xem, chạy lại an toàn, không mất dữ liệu. Up file xong bấm
Ctrl+Shift+R ở trang quản trị nếu chưa thấy tab Công cụ tra cứu.

## Bản sửa giao diện điện thoại + quản trị theo tab (trước đó)

- **Ô tích follow + thả tim rõ trên điện thoại:** ô vuông lớn 32px, cả dòng
  bấm được, chưa tích hiện "Chưa tích", tích rồi nền trắng dấu ✓ đen và
  hiện "✓ Đã tích". Các ô tích khác (chọn phần hiển thị câu chuyện, Đang
  bán, Hiện lịch đã hủy) cũng dùng ô lớn tương tự.
- **Đặt xong nhảy sang tab Hàng chờ:** khách xếp hàng hữu duyên, gửi bill
  xem chi tiết hoặc đặt lịch riêng xong, trang tự chuyển sang tab
  **Hàng chờ**, hiện thẻ "Lượt của bạn" kèm vị trí và danh sách hàng chờ
  ngay, không phải tự tìm.
- **Quản trị đỡ rối lúc live:** mở quản trị mặc định chỉ hiện tab
  **🔴 Live · Hàng chờ** (hàng chờ chữ to, số thứ tự lớn, bill chờ xác
  nhận nổi bật, nút Gọi/Đã xem xong/Xác nhận bill to, thanh ẩn câu
  chuyện và chuông luôn ở trên). Các mục còn lại nằm trong tab riêng:
  **Lịch riêng** (kèm số lịch chờ), **Đã xem**, **Thống kê**,
  **Bảng giá**, **Thiết lập** (cài đặt, chặn ngày bận, xuất CSV, dọn
  bill) — bấm tab nào mới hiện mục đó. Tab đang mở được nhớ trong phiên
  và không bị nhảy khi trang tự cập nhật.
- Đã rà soát hồi quy toàn bộ tính năng khách + quản trị (124 kiểm tra tự
  động) và sửa thêm: thông báo lỗi ảnh bill hiện đúng nguyên nhân, hoàn
  tác hủy lịch, đổi thứ tự gói hiện đúng ngay.

**Cách cập nhật:** up đè lên GitHub 4 file: `index.html`, `styles.css`,
`app.js`, `README.md`. Không cần up lại `config.js`, `logo.png`,
`qr-thanh-toan.png`, `manifest.json`, `sw.js`, và **không cần chạy lại
SQL** cho bản này.

## Bản sửa xóa gói + lịch sử khách + thống kê truy cập (trước đó)

- **Sửa lỗi ấn Xóa gói hiện thông báo nhưng gói vẫn còn:** nguyên nhân là
  nút Xóa vừa bấm còn đang được chọn (focus) trong khung bảng giá nên cơ
  chế "không vẽ lại khi đang sửa" chặn luôn việc cập nhật danh sách sau
  khi xóa — gói đã xóa ở database nhưng màn hình không đổi. Bản này vẽ
  lại ngay sau khi xóa/lưu/đổi thứ tự, đồng thời kiểm tra database xác
  nhận đã xóa thật mới báo thành công; xóa không được sẽ báo rõ để chạy
  lại SQL. SQL cũng bổ sung policy xóa/sửa gói tường minh cho admin.
- **Khách quay lại:** thẻ khách trong hàng chờ/lịch riêng hiện nhãn
  "Đã xem X lần trước" kèm ngày gần nhất, khớp theo trình duyệt, tên
  TikTok hoặc số Zalo. Khách tự thấy "Bạn đã được xem X lần trước đây"
  trên thẻ Lượt của bạn. Chỉ tính lượt đã xem xong.
- **Xóa lịch sử:** trong mục **Đã xem**, mỗi lượt có nút **Xóa khỏi lịch
  sử**; có nút xóa lịch sử theo ngày đã chọn và xóa toàn bộ lịch sử
  (dọn lượt test). Xóa là xóa hẳn kể cả ảnh bill, lượt đã xóa không còn
  trong thống kê doanh thu. Không hoàn tác được nên web hỏi xác nhận.
- **Thống kê truy cập:** mục Thống kê thêm lượt truy cập hôm nay/7 ngày,
  khách truy cập duy nhất, tỉ lệ chuyển đổi (xếp hàng/truy cập), tỉ lệ
  lượt mất phí và biểu đồ lượt truy cập 7/30 ngày. Chỉ đếm trang khách,
  mỗi trình duyệt 1 lượt trong 30 phút, không lưu địa chỉ IP.

**Cách cập nhật:** up đè lên GitHub 5 file: `index.html`, `styles.css`,
`app.js`, `supabase-setup.sql`, `README.md` (không cần up lại `config.js`,
`logo.png`, `qr-thanh-toan.png`, `manifest.json`, `sw.js`). Sau đó vào
Supabase **SQL Editor** chạy lại toàn bộ `supabase-setup.sql` một lần —
bắt buộc để có bảng lượt truy cập và quyền xóa lịch sử, chạy lại an toàn,
không mất dữ liệu.

## Bản FINAL — cập nhật mới nhất (đã có web rồi thì làm phần này)

Bản final gồm toàn bộ rà soát + tính năng đã thống nhất:

- **Bảng giá:** nút **Xóa gói** (hỏi xác nhận; gói đã có khách mua sẽ ẩn
  khỏi bảng giá/quản trị nhưng mục Đã xem vẫn giữ tên + giá lúc mua),
  nút ↑↓ đổi thứ tự gói, gói mới tạo ở trạng thái **tắt** (sửa xong mới
  tích Đang bán khách mới thấy), giá được lưu tại thời điểm khách mua.
- **Chuông báo khách mới:** trong quản trị bấm **Bật chuông báo khách mới**
  một lần đầu buổi live (trình duyệt bắt buộc bấm mới phát tiếng được).
  Tiếng khác nhau cho hữu duyên / bill chờ xác nhận / lịch riêng mới, có
  nút tắt tiếng, số đếm chờ xử lý và tiêu đề tab nhấp nháy khi có việc,
  nút bật thông báo trình duyệt.
- **Quản trị an toàn hơn:** bỏ qua khách / hủy lịch / bỏ chặn / đóng hàng /
  xóa gói đều hỏi xác nhận, có nút **Hoàn tác** vài giây; nhãn trạng thái
  tiếng Việt; bill chờ xác nhận được làm nổi bật; tìm khách theo tên/TikTok,
  lọc trạng thái, ẩn/hiện lịch đã hủy, xem lại lượt đã bỏ qua/đã hủy trong
  mục Đã xem; thanh điều hướng dính đầu trang quản trị.
- **Thống kê:** hôm nay bao nhiêu lượt hữu duyên/mất phí/lịch riêng, tiền
  ước tính, biểu đồ doanh thu 7/30 ngày, nút **Xuất CSV** (mở bằng Excel),
  nút **Xóa bill cũ** hơn 30/90 ngày (giữ hồ sơ, chỉ xóa ảnh).
- **Khách tự chủ hơn:** nút **Hủy lượt của tôi**, **Sửa thông tin** trước
  khi tới lượt, ước lượng phút chờ (chỉnh số phút/lượt trong Cài đặt),
  bật chuông + rung khi còn 2 người (rung chỉ Android), mục Quy định &
  hỏi đáp, nút chia sẻ/copy link web để ghim live.
- **Đổi thứ tự hàng chờ** bằng nút ↑ Lên / ↓ Xuống trong quản trị (khách
  mất phí đã xác nhận vẫn đứng trước hữu duyên), **ghi chú riêng** cho
  từng khách (khách không thấy), nút **Copy tin nhắc Zalo** cho lịch riêng.
- **Chống spam:** ô bẫy bot ẩn, chờ 10 giây giữa hai lần gửi, giới hạn
  lượt đang chờ theo trình duyệt ở cả giao diện lẫn database.
- **Cài như app (PWA):** mở link web trên điện thoại, chọn "Thêm vào màn
  hình chính" để mở như app. Cần file `manifest.json` + `sw.js` trên GitHub.

**Cách cập nhật web đang chạy:** up đè/thêm lên GitHub đúng các file:
`index.html`, `styles.css`, `app.js`, `supabase-setup.sql`, `README.md`,
`manifest.json` (mới), `sw.js` (mới). `config.js` chỉ cần up lại nếu bạn
muốn dùng Turnstile ở dưới (giá trị Supabase/TikTok giữ nguyên);
`logo.png`, `qr-thanh-toan.png` không cần up lại. Sau đó vào Supabase
**SQL Editor**, dán toàn bộ `supabase-setup.sql` mới và bấm **Run** lại
một lần — bắt buộc cho bản final, chạy lại an toàn, không mất dữ liệu,
không nhân đôi bảng giá.

**Chống spam mạnh hơn (tùy chọn, không bắt buộc):** Cloudflare Turnstile
miễn phí. Tạo widget tại Cloudflare Turnstile, lấy **Site Key** điền vào
`TURNSTILE_SITE_KEY` trong `config.js` rồi up lại `config.js`. Để trống
là tắt, web chạy bình thường. Lưu ý thật lòng: bản này mới kiểm tra
Turnstile ở giao diện khách; kiểm tra chặt ở máy chủ cần thêm Supabase
Edge Function + Secret Key, chưa gồm trong gói này.

---

## Bước 1 — Tạo Supabase (kho dữ liệu + đăng nhập quản trị)

1. Vào https://supabase.com → **Start your project** → đăng ký/đăng nhập
   (đăng nhập bằng GitHub cho tiện, dùng luôn tài khoản GitHub ở bước 3).
2. **New project**: đặt tên tùy ý, region chọn **Singapore**, đặt mật khẩu
   database rồi lưu lại chỗ an toàn, gói **Free** → **Create new project**.
   Chờ khoảng 1–2 phút cho project khởi tạo xong.
3. Mở **SQL Editor → New query**, mở file `supabase-setup.sql`, copy **toàn
   bộ** nội dung dán vào, bấm **Run**. Thấy báo thành công là xong phần tạo
   bảng, bảo mật, bucket ảnh bill, bảng giá ban đầu.
   (Chạy lại file này lần nữa vẫn an toàn, không nhân đôi dữ liệu.)
4. Mở **Authentication → Users → Add user → Create new user**: nhập email +
   mật khẩu quản trị của bạn → **Create user**.
   Đây là tài khoản đăng nhập trang quản trị. Mật khẩu này **không nằm trong
   code web** — khách bấm F12 cũng không thấy.
5. **Đăng ký email admin (bắt buộc):** quay lại **SQL Editor → New query**,
   dán dòng dưới, thay bằng đúng email vừa tạo ở mục 4, bấm **Run**:

   ```
   insert into public.admin_emails (email) values ('email-cua-ban@example.com') on conflict do nothing;
   ```

   Chỉ email này mới xem được thông tin khách, ảnh bill và sửa được bảng
   giá. Người lạ tự đăng ký tài khoản cũng không vào được quản trị.
6. **Tắt đăng ký công khai:** mở **Authentication → Sign In / Providers**,
   mục **User Signups** tắt **Allow new users to sign up** → **Save**.
   Tài khoản admin ở mục 4 vẫn đăng nhập bình thường.
7. Mở **Project Settings → API**, copy 2 thứ: **Project URL** và
   **anon public key** (dòng `anon` / `public`). Để sẵn, bước 2 dùng.
   Anon key là khóa công khai, để trong code là bình thường; thông tin riêng
   của khách được khóa bằng Row Level Security trong Supabase.

## Bước 2 — Điền config.js

Mở file `config.js` bằng Notepad, điền 2 dòng đầu:

```js
SUPABASE_URL: "https://xxxxxxxx.supabase.co",   // Project URL ở bước 1.7
SUPABASE_ANON_KEY: "eyJhbGciOi...",             // anon public key ở bước 1.7
TIKTOK_URL: "https://www.tiktok.com/@dxt_98257", // đã điền sẵn
ADMIN_EMAIL: "email-cua-ban@example.com"         // chỉ để ghi nhớ
```

Giữ nguyên dấu ngoặc kép và dấu phẩy. **Tuyệt đối không điền mật khẩu**
vào `config.js` hay bất kỳ file nào sẽ up lên GitHub.

## Bước 3 — Up lên GitHub Pages

1. Đăng nhập https://github.com → bấm **New** (tạo repository mới):
   - **Repository name:** `tarot-huong-noi` (hoặc tên bạn muốn, không dấu,
     không khoảng trắng — tên này sẽ nằm trong link web).
   - Chọn **Public**.
   - Bấm **Create repository**.
2. Trong repo vừa tạo, bấm **uploading an existing file**
   (hoặc **Add file → Upload files**). Kéo thả **toàn bộ các file** trong thư
   mục này vào:

   ```
   index.html   styles.css   app.js   config.js
   logo.png     qr-thanh-toan.png   manifest.json   sw.js
   supabase-setup.sql   README.md
   ```

   Kéo thả **từng file**, đừng kéo cả thư mục (nếu không link web sẽ dài
   thêm một đoạn và trang mở ra trắng). Xong bấm **Commit changes**.
3. Vào **Settings → Pages** (cột bên trái):
   - **Build and deployment → Source:** chọn **Deploy from a branch**.
   - **Branch:** chọn **main**, thư mục **/ (root)** → bấm **Save**.
4. Chờ 1–2 phút, tải lại trang Settings → Pages, GitHub hiện link dạng:

   ```
   https://ten-github-cua-ban.github.io/tarot-huong-noi/
   ```

   Đó là link gửi cho khách (gắn vào bio TikTok, ghim bình luận khi live).
   Trang quản trị của bạn là link đó thêm `#admin` ở cuối:

   ```
   https://ten-github-cua-ban.github.io/tarot-huong-noi/#admin
   ```

   Link quản trị không hiện trên giao diện khách, bạn tự lưu lại để dùng.
5. Sau này muốn sửa file: vào repo → **Add file → Upload files** → kéo file
   mới đè lên → **Commit changes**. GitHub Pages tự cập nhật sau ít phút
   (khách tải lại trang là thấy bản mới).

## Bước 4 — Kiểm tra trước khi chia sẻ trên live

Mở link web bằng điện thoại (tắt wifi dùng 4G càng tốt để chắc chắn khách
ngoài vào được), kiểm tra lần lượt:

- [ ] Trang mở ra tab **Hữu duyên**, không hiện bảng giá, không hiện mã QR,
      không còn dòng chữ DEMO.
- [ ] Bấm tab **Chi tiết trên live**: thấy bảng giá; kéo xuống form thấy mã
      QR + số MB Bank 64505997799 nằm ngay trên ô gửi ảnh bill.
- [ ] Tự xếp hàng hữu duyên bằng tên của bạn → thấy thẻ "Lượt của bạn" và
      số người còn trước mình.
- [ ] Mở link `#admin` ở trình duyệt khác, đăng nhập email/mật khẩu ở bước
      1.4 → thấy lượt vừa xếp, bấm **Đã xem xong** được.
- [ ] Thử đặt lịch riêng một khung ngày mai kèm ảnh bill bất kỳ → trong
      quản trị thấy lịch, số Zalo và ảnh bill; bấm **Xác nhận lịch**.
- [ ] Nhờ một người bạn mở link trên máy của họ, xếp hàng thử → máy bạn
      thấy hàng chờ cập nhật (chậm nhất khoảng 5 giây).
- [ ] Xóa các lượt/lịch thử trong quản trị (Bỏ qua / Hủy lịch) trước khi live.

Xong hết là gắn link vào bio và ghim bình luận được rồi.

## Dùng trên live

- **Khách hữu duyên:** phải follow kênh và thả tim trên live, tích ô xác
  nhận, nhập thông tin, 1 câu hỏi, vào hàng chờ, thấy còn mấy người nữa
  tới mình; sắp tới lượt trang hiện nút mời vào live.
- **Khách mất phí trên live:** chọn gói, quét QR chuyển khoản MB Bank
  64505997799, gửi ảnh bill. Bạn vào quản trị bấm **Xác nhận bill** là khách
  tự nhảy lên trước toàn bộ hàng hữu duyên (ai xác nhận trước, xem trước).
- **Khách đặt lịch riêng:** chọn ngày, khung 01:00–04:00 / 19:00–21:00,
  thời lượng 30/45/60 phút, giờ bắt đầu còn trống (khung mờ là đã có người
  đặt, bạn bận, hoặc đã qua giờ), để lại số Zalo, gửi bill. Giá = giá gói
  + 20k. Bạn xác nhận/hủy lịch trong quản trị.
- **Quản trị (`#admin`):** gọi người tiếp theo, đã xem xong, bỏ qua vắng
  mặt, đóng/mở hàng hữu duyên và hàng mất phí, sửa/thêm/tắt gói trong bảng
  giá, chặn ngày/giờ bận (khách thấy khung đó bị làm mờ), sửa link TikTok
  và thông tin thanh toán.
- **"Hiển thị cho mọi người":** khi khách đồng ý cho mọi người cùng nghe câu
  chuyện, bấm nút này ở khách đó, tích chọn phần sẽ hiện (tên / tình trạng /
  câu chuyện / ghi chú — chỉ phần tích mới hiện), xem trước rồi xác nhận.
  Khách đang mở link sẽ thấy ngay. Khi đang hiển thị, đầu trang quản trị
  luôn có thanh trạng thái kèm nút **Ẩn hiển thị câu chuyện** để tắt.
- **Đã xem:** lượt xem xong tự xuống mục **Đã xem** dưới hàng chờ, gom
  theo ngày để xem lại câu chuyện từng hôm (chỉ quản trị thấy).
- **Donate mì tôm:** cuối trang khách, kèm QR + nút copy số tài khoản.

Thông tin khách nhập: họ tên, ngày sinh ghi chữ tự do không bắt buộc
("1998" hay "không nhớ" đều được), họ tên + ngày sinh người ấy nếu có,
tình trạng mối quan hệ, tên TikTok, câu hỏi, ghi chú. Hàng chờ công khai
chỉ hiện tên + loại lượt; số Zalo, ngày sinh, câu hỏi, ảnh bill chỉ mình
bạn thấy trong quản trị. Mỗi trình duyệt khách được đánh dấu riêng nên
tiến trình của người này không lẫn sang người khác; khách đổi máy/trình
duyệt hoặc xóa dữ liệu trình duyệt thì trang coi như khách mới.

Bảng giá ban đầu: 15k/1 câu yes/no, 30k/1 câu chi tiết, 50k/2 câu,
70k/1 vấn đề (dưới 7 câu), 100k/30 phút, 120k/40 phút; xem riêng +20k/gói.
Sửa trực tiếp trong quản trị. Không xem sức khỏe, con cái và phần âm —
đã ghi sẵn ở phần mất phí.

## Lỗi thường gặp

- **Mở link ra trang trắng:** thường do up cả thư mục thay vì từng file,
  hoặc Pages chưa bật. Kiểm tra repo: `index.html` phải nằm ngay ở ngoài
  cùng. Kiểm tra lại bước 3.3, chờ thêm vài phút rồi tải lại.
- **Vẫn hiện dòng DEMO:** `config.js` chưa điền Supabase URL/anon key, hoặc
  điền xong chưa up file `config.js` mới lên GitHub. Điền lại bước 2, up đè
  file, chờ vài phút, tải lại trang (thử cửa sổ ẩn danh để tránh cache cũ).
- **Đăng nhập quản trị không được:** sai email/mật khẩu (bước 1.4), hoặc
  email chưa đăng ký admin (bước 1.5) — trang sẽ báo rõ. Chạy lại dòng SQL
  ở bước 1.5 với đúng email là xong.
- **Khách xếp hàng mà máy khác không thấy:** web đang chạy DEMO (xem lỗi
  trên), hoặc khách đang mở link cũ. Cả hai máy phải mở cùng link
  `github.io` và không còn dòng DEMO.
- **Khách gửi bill báo lỗi:** ảnh quá lớn hoặc không phải ảnh — bảo khách
  chụp lại màn hình bill rồi gửi. Ảnh bill tự nén nhỏ trước khi lưu.
- **Supabase báo project bị tạm dừng:** gói Free lâu không dùng sẽ bị pause,
  vào https://supabase.com mở project bấm **Restore** là dùng lại bình thường,
  dữ liệu vẫn còn.
- **Sửa giá trong quản trị mà khách chưa thấy:** khách tải lại trang; trang
  tự cập nhật tối đa khoảng 5 giây.

## Files

| File | Việc của nó |
|---|---|
| `index.html`, `styles.css`, `app.js` | Giao diện khách + quản trị |
| `config.js` | Điền Supabase URL + anon key (bước 2) |
| `supabase-setup.sql` | Chạy 1 lần trong Supabase SQL Editor (bước 1.3) |
| `logo.png` | Logo ĐXT trắng trên nền đen |
| `qr-thanh-toan.png` | Mã QR chuyển khoản MB Bank 64505997799 |
| `README.md` | File hướng dẫn này |
