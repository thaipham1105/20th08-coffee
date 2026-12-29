/**
 * THANH TOÁN CHUYỂN KHOẢN: mã QR có sẵn số tiền và nút mở thẳng app ngân hàng trên điện thoại.
 * Mã được dựng từ mã QR gốc của quán (brand.payment.emv trong menu-data.js), tài khoản nhận giữ nguyên.
 * Nút mở app dùng dịch vụ miễn phí dl.vietqr.io. Dịch vụ này cấm mở link bằng máy tự động, đừng đưa vào test.
 */
(function (root, factory) {
  const m = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = m;
  if (root) root.ThanhToan = m;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  // Nguồn: api.vietqr.io/v2/ios-app-deeplinks và android-app-deeplinks (29/12/2026), chỉ lấy app có ở cả hai
  const APP_TU_DIEN = [
    ['mb', 'MB Bank'],
    ['icb', 'VietinBank'],
    ['bidv', 'BIDV'],
    ['acb', 'ACB'],
    ['ocb', 'OCB']
  ];
  const APP_CHI_MO = [
    ['vcb', 'Vietcombank'],
    ['tcb', 'Techcombank'],
    ['vpb', 'VPBank'],
    ['vba', 'Agribank'],
    ['tpb', 'TPBank'],
    ['cake', 'CAKE'],
    ['timo', 'Timo'],
    ['vib-2', 'VIB'],
    ['lpb', 'LPBank'],
    ['hdb', 'HDBank'],
    ['shb', 'SHB'],
    ['seab', 'SeABank'],
    ['scb', 'SCB'],
    ['eib', 'Eximbank'],
    ['abb', 'ABBank'],
    ['shbvn', 'Shinhan']
  ];

  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let k = 0; k < 8; k++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }

  function tachThe(s) {
    const ds = [];
    let i = 0;
    while (i < s.length) {
      const dai = Number(s.slice(i + 2, i + 4));
      const gt = s.slice(i + 4, i + 4 + dai);
      if (!/^\d{4}$/.test(s.slice(i, i + 4)) || gt.length !== dai) throw new Error('Mã QR gốc sai cấu trúc');
      ds.push([s.slice(i, i + 2), gt]);
      i += 4 + dai;
    }
    return ds;
  }

  function ghepThe(ds) {
    return ds.map(([t, g]) => t + String(g.length).padStart(2, '0') + g).join('');
  }

  function maCoSoTien(maGoc, soTien, noiDung) {
    if (crc16(maGoc.slice(0, -4)) !== maGoc.slice(-4)) throw new Error('Mã QR gốc sai mã kiểm');
    if (!Number.isInteger(soTien) || soTien <= 0) throw new Error('Số tiền chưa đúng');
    const ds = tachThe(maGoc).filter(([t]) => !['01', '54', '62', '63'].includes(t));
    ds.push(['01', '12'], ['54', String(soTien)], ['62', ghepThe([['08', noiDung]])]);
    ds.sort((a, b) => Number(a[0]) - Number(b[0]));
    const than = ghepThe(ds) + '6304';
    return than + crc16(than);
  }

  /** Số tài khoản nhận nằm trong mã QR gốc: thẻ 38 → 01 → 01 */
  function taiKhoanNhan(maGoc) {
    const lay = (s, t) => tachThe(s).find((x) => x[0] === t)[1];
    return lay(lay(lay(maGoc, '38'), '01'), '01');
  }

  function linkApp(app, tuDien, thanhToan, don) {
    const goc = 'https://dl.vietqr.io/pay?app=' + app;
    if (!tuDien || !don.tong) return goc;
    return (
      goc +
      '&ba=' + taiKhoanNhan(thanhToan.emv) + '@' + thanhToan.maNganHang +
      '&am=' + don.tong +
      '&tn=' + encodeURIComponent(don.noiDung).replace(/%20/g, '+') +
      '&url=' + encodeURIComponent(don.quayVe)
    );
  }

  function laDienThoai() {
    return (
      /iPhone|iPad|Android/i.test(root.navigator.userAgent) ||
      (/Macintosh/.test(root.navigator.userAgent) && root.navigator.maxTouchPoints > 1)
    );
  }

  /** Vẽ khung thanh toán. don = { tong, noiDung }; tong = 0 khi khay trống, lúc đó dùng mã gốc. */
  function hien(don, app) {
    const tt = root.CAFE_DATA.brand.payment;
    const el = (id) => document.getElementById(id);
    const oQr = el('payQrBox');
    const nutLuu = el('downloadPayQrBtn');
    const nutGoc = el('payQrGocBtn');
    const oApp = el('payAppBox');
    don = Object.assign({ quayVe: root.CAFE_DATA.brand.siteUrl }, don);

    let ma = '';
    if (don.tong > 0) {
      try {
        ma = maCoSoTien(tt.emv, don.tong, don.noiDung);
      } catch (loi) {
        console.error(loi); // vẫn thanh toán được bằng mã gốc
      }
    }

    function veQr(dungGoc) {
      const coTien = Boolean(ma) && !dungGoc;
      if (coTien) {
        oQr.innerHTML = root.QRGen.toSVG(ma, { margin: 3, darkColor: '#000000', lightColor: '#FFFFFF', rounded: false });
      } else {
        oQr.innerHTML = '<img alt="" />';
        oQr.firstChild.src = tt.matrixImage;
      }
      oQr.setAttribute('aria-label', coTien ? 'Mã QR chuyển khoản ' + app.formatVND(don.tong) : 'Mã QR chuyển khoản của quán');
      el('payQrNote').textContent = coTien
        ? 'Mã đã có sẵn ' + app.formatVND(don.tong) + ', quét bằng app ngân hàng hoặc MoMo.'
        : 'Mã gốc của quán, anh chị tự nhập số tiền sau khi quét.';
      nutLuu.textContent = coTien ? 'Lưu mã QR ' + app.formatVND(don.tong) : 'Lưu mã QR của quán';
      nutLuu.onclick = () => luuAnh(coTien ? ma : '', don, app);
      nutGoc.hidden = !ma;
      nutGoc.textContent = coTien ? 'App không nhận mã này? Dùng mã gốc' : 'Quay lại mã có sẵn số tiền';
      nutGoc.onclick = () => veQr(coTien);
    }
    veQr(false);

    // Khay trống thì chưa có số tiền để điền, chỉ hiện mã QR gốc
    oApp.hidden = !laDienThoai() || !don.tong;
    if (oApp.hidden) return;
    const nut = (ds, tuDien) =>
      ds
        .map(function ([maApp, ten]) {
          const url = linkApp(maApp, tuDien, tt, don).replace(/&/g, '&amp;');
          return '<a href="' + url + '" target="_blank" rel="noopener">' + ten + '</a>';
        })
        .join('');
    el('payAppNhanh').innerHTML = nut(APP_TU_DIEN, true);
    el('payAppKhac').innerHTML = nut(APP_CHI_MO, false);
    el('payAppGhiChu').textContent =
      'App mở với số tiền điền sẵn. Anh chị kiểm lại số tiền và người nhận rồi xác nhận. App không tự điền thì dùng mã QR bên dưới.';
  }

  async function luuAnh(ma, don, app) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    if (ma) {
      const mt = root.QRGen.createMatrix(ma);
      const o = Math.floor(960 / (mt.size + 8));
      const canh = o * (mt.size + 8);
      c.width = canh;
      c.height = canh + 190;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000';
      for (let r = 0; r < mt.size; r++) {
        for (let k = 0; k < mt.size; k++) if (mt.modules[r][k]) g.fillRect((k + 4) * o, (r + 4) * o, o, o);
      }
      g.textAlign = 'center';
      g.font = '700 60px "Be Vietnam Pro", sans-serif';
      g.fillText(app.formatVND(don.tong), canh / 2, canh + 50);
      g.font = '500 34px "Be Vietnam Pro", sans-serif';
      g.fillText('20TH08 COFFEE · ' + don.noiDung.replace(' 20TH08', ''), canh / 2, canh + 115);
    } else {
      const img = new Image();
      img.src = root.CAFE_DATA.brand.payment.cardImage;
      await img.decode();
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      g.drawImage(img, 0, 0);
    }
    const blob = await new Promise((xong) => c.toBlob(xong, 'image/png'));
    const tep = new File([blob], ma ? 'QR-20th08-' + don.tong + '.png' : 'QR-20th08.png', { type: 'image/png' });
    // iPhone chỉ lưu được vào Ảnh qua bảng Chia sẻ
    if (laDienThoai() && navigator.canShare && navigator.canShare({ files: [tep] })) {
      try {
        await navigator.share({ files: [tep] });
        return;
      } catch (loi) {
        if (loi && loi.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = tep.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    app.showToast('Đã lưu ảnh mã QR về máy');
  }

  return { hien, crc16, tachThe, maCoSoTien, taiKhoanNhan, linkApp, APP_TU_DIEN, APP_CHI_MO };
});
