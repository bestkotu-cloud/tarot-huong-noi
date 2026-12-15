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

## Cập nhật mới nhất (đã có web rồi thì làm phần này)

- **Đã xem + xem lại theo ngày:** bấm **Đã xem xong** là lượt đó thu nhỏ
  xuống mục **Đã xem** bên dưới hàng chờ trong quản trị (mặc định gấp lại,
  bấm mở ra). Trong đó câu chuyện gom theo từng ngày (giờ Việt Nam), chọn
  ngày để xem lại từng hôm; lịch riêng xem xong cũng xuống đây. Chỉ quản
  trị thấy, khách không xem được câu chuyện của người khác.
- **Sửa lỗi không ẩn được câu chuyện:** bản cũ gửi giá trị rỗng xuống
  database khi ẩn nên bị từ chối, khách vẫn thấy. Bản mới ẩn đúng cách và
  luôn có thanh "Đang hiển thị câu chuyện" kèm nút **Ẩn hiển thị câu
  chuyện** ở đầu trang quản trị mỗi khi đang hiển thị — kể cả sau khi tải
  lại trang hay lượt đó đã xem xong.
- **Hữu duyên cần follow + thả tim:** tab Hữu duyên có thông báo điều kiện
  và ô tích "Mình đã follow kênh và thả tim trên live", chưa tích thì
  không xếp hàng được. Phần mất phí không cần ô này.
- **Donate mì tôm:** cuối trang khách có mục donate kèm mã QR, số MB Bank
  64505997799 và nút copy số tài khoản.

**Cách cập nhật web đang chạy:** up đè lên GitHub đúng 5 file đã thay đổi:
`index.html`, `styles.css`, `app.js`, `supabase-setup.sql`, `README.md`
(không cần up lại `config.js`, `logo.png`, `qr-thanh-toan.png`). Sau đó
vào Supabase **SQL Editor**, dán toàn bộ `supabase-setup.sql` mới và bấm
**Run** lại một lần — chạy lại an toàn, không mất dữ liệu, không nhân đôi
bảng giá. Bước chạy lại SQL này là bắt buộc để mục Đã xem và nút ẩn câu
chuyện hoạt động đúng trên web thật.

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
   (hoặc **Add file → Upload files**). Kéo thả **toàn bộ 8 file** trong thư
   mục này vào:

   ```
   index.html   styles.css   app.js   config.js
   logo.png     qr-thanh-toan.png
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
