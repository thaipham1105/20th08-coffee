# 20th08 Coffee — Website Quán & Thực Đơn QR Online

- **Website chính thức (HTTPS miễn phí):** https://20th08.vn/
- **Link mẫu khách quét QR tại Bàn 01:** https://20th08.vn/?t=B%C3%A0n+01
- **Địa chỉ tiệm:** `20 Vườn Lài nối dài, Phường An Phú Đông, Quận 12, TP.HCM`

## 1. Tính năng nổi bật
- **Đồng bộ nhận diện thương hiệu:** Tông kem giấy mộc (`#F6F1E7`), nâu cà phê đậm (`#3A2315`), xanh lá cây cổ thụ (`#2F4B32`) và ánh vàng đèn lồng Acoustic (`#C67B3E`), dùng trực tiếp Logo tròn `20th08` và bộ ảnh không gian thật tại quán.
- **Thực đơn QR tương tác (33 món chuẩn giá gốc 15k – 40k):**
  - Tìm kiếm tức thì hỗ trợ **gõ tiếng Việt không dấu** (`ca phe muoi`, `oi hong`, `dua luoi`, `banh trang`...).
  - Bộ lọc nhóm món, `Món tủ nên thử` và `Từ 15k – 30k` kèm bộ icon SVG nét mảnh đồng bộ với tách cà phê trên Logo.
  - Tùy chỉnh từng món: chọn **Uống Đá / Uống Nóng**, mức độ ngọt, lượng đá và ghi chú pha chế.
- **Khay món tạm tính, Phiếu chữ to & Mã QR Thanh toán (MoMo & 50+ Ngân hàng):**
  - Khách chọn món cho cả nhóm, xem tổng tiền minh bạch rồi mở **Màn hình chữ to rõ** đưa nhân viên hoặc bấm **Mã QR Chuyển khoản** (`20TH08 COFFEE · MoMo QR Thế hệ 2.0 & VietQR 50+ Ngân hàng`) ngay trên điện thoại.
- **Chuyển khoản:** `scripts/thanh-toan.js` gắn số tiền vào mã QR gốc (`payment.emv`) và mở app ngân hàng qua dl.vietqr.io. Đổi tài khoản nhận tiền thì thay `emv`, `maNganHang` và 2 ảnh QR rồi chạy `npm test`.
- **Màn ly bay đầu trang chủ:** đổi món hoặc tắt ở mục `lyBay` trong `menu-data.js` (`bat: false` là tắt). Thêm món mới cần một ảnh ly nền trong suốt cao 900 px trong `assets/images/ly-bay/`. Khách quét QR tại bàn không thấy màn này.
- **Tem QR bàn 01–50 (in mica, decal, khắc laser):** mã in là link cố định `https://20th08.vn/b/NN`. Quét ra trang nào do `b/dich-den.js` quyết định, đổi hệ thống thì sửa tệp đó, không in lại. **Không xóa thư mục `b/`** và khi chuyển máy chủ phải giữ đường dẫn `/b/01` đến `/b/99`.
  - Tạo lại bộ in: `node in-the-qr/tao-tem.mjs 50 <thư mục>` rồi chạy `in-the-qr/tach-tep.py <thư mục>` (lệnh `uv` ghi ở đầu tệp). Bộ đã tạo nằm ở `F:\20th08 coffee-RUNTIME\tem-50-ban`.
  - Bộ trong `in-the-qr/cu-dia-chi-github/` trỏ địa chỉ GitHub cũ, không in thêm.
- **Trình tạo & In Thẻ QR Đặt Bàn ngay trên web (2 mẫu):**
  - **Thẻ Đôi 2-trong-1 (Khuyên dùng):** Gồm cả `1. Quét xem Menu & Chọn món` (theo từng số bàn) + `2. Quét Thanh toán MoMo & 50+ Ngân hàng` + mật khẩu Wi-Fi `2008 / 20082008`.
  - **Thẻ Đơn Đứng:** Gọn nhẹ 1 mã Menu QR + mật khẩu Wi-Fi.

## Mini app gọi món tại bàn (`ban/`)
Trang riêng cho khách đang ngồi ở bàn, tách khỏi web giới thiệu: quét `/b/07` là vào thẳng `/ban/?b=07`.
- Dùng chung món, giá, Wi-Fi, giờ mở cửa trong `scripts/menu-data.js` và khung chuyển khoản `scripts/thanh-toan.js`. Sửa giá một chỗ, cả hai trang đổi theo.
- Chưa bật đặt món: khách chọn món, đưa phiếu chữ to cho nhân viên, món đã gọi được cộng dồn để trả một lần. Gửi đơn thẳng về quầy (`datMon` trong `menu-data.js`) đang tắt.
- Khay lưu trên máy khách 3 giờ, món đã gọi 6 giờ. Số tiền này chỉ để tham khảo, thu theo bill ở quầy.
- Quay về web cũ: đổi `chung` trong `b/dich-den.js` thành `'/?t=Bàn {so}'`.

## 2. Cách chỉnh sửa Menu / Giá / Thông tin quán
Mở tệp [`scripts/menu-data.js`](./scripts/menu-data.js), chỉnh giá hoặc thêm món mới rồi commit & `git push origin main` — GitHub Pages sẽ tự động cập nhật website sau khoảng 20–30 giây.

**Đổi số điện thoại, Zalo, chỉ đường:** sửa `phone`, `zalo`, `links` trong `menu-data.js`, mọi nút trên web tự đổi theo. Sau đó sửa cùng số trong `index.html` (phần mô tả và khối `application/ld+json` dành cho Google) rồi chạy `npm test`, test sẽ báo nếu còn chỗ lệch.

**Chỉ đường** dùng mã địa điểm của ghim `20TH08 coffee` trên Google Maps. Không đổi về tìm theo số nhà, vì Google sẽ dẫn tới một điểm khác cách quán khoảng 750 m.
