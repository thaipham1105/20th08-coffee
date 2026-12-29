/**
 * NƠI DUY NHẤT QUYẾT ĐỊNH QUÉT MÃ TRÊN BÀN SẼ MỞ TRANG NÀO.
 * Mã in trên mica luôn là https://20th08.vn/b/01, /b/02... và không bao giờ đổi.
 * Đổi hệ thống thì chỉ sửa tệp này rồi đẩy lên, không phải in lại.
 *
 * {so} = số bàn hai chữ số (07), {n} = số bàn không có số 0 đứng trước (7).
 */
(function (root) {
  const DICH = {
    // Áp dụng cho mọi bàn, đang mở mini app gọi món. Quay về web cũ: '/?t=Bàn {so}'. Ví dụ đổi hệ thống: 'https://he-thong-moi.vn/order?table={n}'
    chung: '/ban/?b={so}',

    // Bàn nào có link riêng (hệ thống cấp mỗi bàn một mã) thì ghi ở đây, ví dụ: '07': 'https://he-thong-moi.vn/q/AbC123'
    rieng: {}
  };

  function dichCuaBan(so, cauHinh) {
    const c = cauHinh || DICH;
    const mau = (c.rieng && c.rieng[so]) || c.chung;
    const url = mau.replaceAll('{so}', so).replaceAll('{n}', String(Number(so)));
    // Chỉ cho đi tới trang của quán hoặc trang https
    return /^(\/(?!\/)|https:\/\/)/.test(url) ? encodeURI(decodeURI(url)) : '/?t=' + encodeURIComponent('Bàn ' + so);
  }

  if (typeof module === 'object' && module.exports) module.exports = { DICH, dichCuaBan };
  else root.location.replace(dichCuaBan(root.SO_BAN));
})(typeof globalThis !== 'undefined' ? globalThis : this);
