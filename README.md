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
- **Trình tạo & In Thẻ QR Đặt Bàn (2 mẫu in sẵn trong `in-the-qr/`):**
  - **Thẻ Đôi 2-trong-1 (Khuyên dùng):** Gồm cả `1. Quét xem Menu & Chọn món` (theo từng số bàn) + `2. Quét Thanh toán MoMo & 50+ Ngân hàng` + mật khẩu Wi-Fi `2008 / 20082008`.
  - **Thẻ Đơn Đứng:** Gọn nhẹ 1 mã Menu QR + mật khẩu Wi-Fi.

## 2. Cách chỉnh sửa Menu / Giá / Thông tin quán
Mở tệp [`scripts/menu-data.js`](./scripts/menu-data.js), chỉnh giá hoặc thêm món mới rồi commit & `git push origin main` — GitHub Pages sẽ tự động cập nhật website sau khoảng 20–30 giây.

**Đổi số điện thoại, Zalo, chỉ đường:** sửa `phone`, `zalo`, `links` trong `menu-data.js`, mọi nút trên web tự đổi theo. Sau đó sửa cùng số trong `index.html` (phần mô tả và khối `application/ld+json` dành cho Google) rồi chạy `npm test`, test sẽ báo nếu còn chỗ lệch.

**Chỉ đường** dùng mã địa điểm của ghim `20TH08 coffee` trên Google Maps. Không đổi về tìm theo số nhà, vì Google sẽ dẫn tới một điểm khác cách quán khoảng 750 m.

## 3. Đặt món gửi về quầy
Khách quét QR bàn → chọn món → **Gửi đơn về quầy** → chuyển khoản bằng QR có sẵn số tiền (hoặc trả tại quầy) → theo dõi món. Quầy mở **20th08.vn/quay/**, nhập PIN, để màn hình sáng.

| Phần | Ở đâu |
|---|---|
| Phía khách | `scripts/dat-mon.js`, trang `dieu-kien-dat-mon.html` |
| Trang quầy | `quay/` |
| Máy chủ nhận đơn | `may-chu-don/server.mjs`, chạy tại server `C:\TPV-20TH08`, cổng nội bộ 3260, task `TPV-20th08-Don` |

- **Bật:** điền `datMon` trong `scripts/menu-data.js` (`api`, `chuQuan`, `maSoThue`). Để trống `api` là tắt.
- **Tự lùi:** quầy không mở trang quá 90 giây, quầy bấm tạm ngưng, hoặc máy chủ mất mạng thì web tự về cách cũ (đưa màn hình cho nhân viên).
- **Tiền:** “Tôi đã chuyển khoản” chỉ là lời báo của khách. Chỉ nút của quầy mới ghi là đã thu.
- **Đổi giá, thêm món:** vẫn sửa `scripts/menu-data.js`; máy chủ tự lấy bản mới trong khoảng 3 phút.
- **Cập nhật máy chủ:** `bash may-chu-don/deploy/cap-nhat.sh`. Mở ra Internet: `may-chu-don/deploy/mo-internet.ps1` (phải được anh Thái duyệt), địa chỉ nhận đơn là `https://don.20th08.vn`. GitHub Pages chỉ chứa web tĩnh, không nhận đơn được, nên cần tên phụ này trỏ về máy chủ. Trước đó phải chuyển DNS `20th08.vn` sang Cloudflare, giữ nguyên 4 bản ghi A và CNAME `www` đang trỏ GitHub, để chế độ DNS only.
- **Dữ liệu đơn:** `C:\TPV-20TH08\data\don.sqlite`, sao lưu mỗi ngày, giữ 30 bản. Không xóa sổ đơn (Luật Thương mại điện tử 122/2025/QH15, Điều 16).
- **Quên PIN:** trên server chạy `node C:\TPV-20TH08\app\server.mjs dat-pin C:\TPV-20TH08\data`.
- **Trước khi vận hành** phải thông báo với cơ quan nhà nước (Luật trên, Điều 14 khoản 1).
