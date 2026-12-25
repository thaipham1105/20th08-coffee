/**
 * ĐẶT MÓN GỬI VỀ QUẦY — 20th08 COFFEE
 * Khách bấm "Gửi đơn về quầy" → quầy báo chuông → khách trả tiền bằng QR có sẵn số tiền → theo dõi món.
 * Quầy chưa mở trang nhận đơn hoặc mất mạng thì phần này tự ẩn, khay món trở về cách cũ (đưa màn hình cho nhân viên).
 */
(function (root, factory) {
  const m = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = m;
  if (root) root.DatMon = m;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const KHO_DON = '20th08_don_da_gui_v1';
  const KHO_KHOA = '20th08_khoa_gui_v1';
  const GIU_DON_MS = 12 * 60 * 60 * 1000;
  const CHO_LAU_MS = 3 * 60 * 1000;

  // ------------------------------------------------ MÃ QR THANH TOÁN (EMVCo / VietQR)
  function crc16(s) {
    let c = 0xffff;
    for (let i = 0; i < s.length; i++) {
      c ^= s.charCodeAt(i) << 8;
      for (let k = 0; k < 8; k++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff;
    }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }

  function tachEmv(s) {
    const ds = [];
    let i = 0;
    while (i < s.length) {
      const the = s.slice(i, i + 2);
      const dai = Number(s.slice(i + 2, i + 4));
      const gt = s.slice(i + 4, i + 4 + dai);
      if (!/^\d\d$/.test(the) || !Number.isInteger(dai) || gt.length !== dai) throw new Error('Mã QR gốc sai cấu trúc');
      ds.push([the, gt]);
      i += 4 + dai;
    }
    return ds;
  }

  function kiemEmv(s) {
    return /6304[0-9A-F]{4}$/.test(s) && crc16(s.slice(0, -4)) === s.slice(-4);
  }

  /** Lấy mã QR cố định của quán, gắn thêm số tiền và nội dung chuyển khoản. Tài khoản nhận giữ nguyên. */
  function taoMaThanhToan(maGoc, soTien, noiDung) {
    if (!kiemEmv(maGoc)) throw new Error('Mã QR gốc sai mã kiểm');
    if (!Number.isInteger(soTien) || soTien <= 0) throw new Error('Số tiền chưa đúng');
    const o = (the, gt) => the + String(gt.length).padStart(2, '0') + gt;
    const giu = tachEmv(maGoc).filter(([t]) => !['01', '54', '62', '63'].includes(t));
    giu.push(['01', '12'], ['54', String(soTien)]);
    if (noiDung) giu.push(['62', o('08', noiDung)]);
    giu.sort((a, b) => Number(a[0]) - Number(b[0]));
    const than = giu.map(([t, g]) => o(t, g)).join('') + '6304';
    return than + crc16(than);
  }

  function noiDungChuyen(so, ban) {
    const b = String(ban || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .replace(/[^a-zA-Z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    return ('20TH08 DON' + so + ' ' + b).slice(0, 25).trim();
  }

  function chuyenKhay(cart) {
    return cart.map((e) => ({
      id: e.itemId,
      sl: e.qty,
      nhiet: e.tempId || '',
      ngot: e.sugarId || '',
      da: e.iceId || '',
      topping: e.toppingIds || [],
      ghiChu: e.note || ''
    }));
  }

  const conTheoDoi = (d) => d.trangThai !== 'huy' && !(d.trangThai === 'xong' && d.daThu);

  // ------------------------------------------------ GIAO DIỆN
  function init(app) {
    const cfg = app.data.datMon || {};
    let api = String(cfg.api || '').replace(/\/$/, '');
    if (/^(localhost|127\.0\.0\.1)$/.test(root.location.hostname)) {
      api = new URLSearchParams(root.location.search).get('api') || api;
    }
    if (!api) return;
    document.body.classList.add('co-dieu-kien');

    const $ = (id) => document.getElementById(id);
    const esc = app.escapeHtml;
    const tien = app.formatVND;
    const hop = $('datMonBox');
    if (!hop) return;

    let nhanDon = false;
    let cachTra = 'chuyen-khoan';
    let dangGui = false;
    let dangXem = '';
    let xacNhanHuy = false;
    let lanVeCuoi = '';
    let don = docKho(KHO_DON, []).filter((d) => d && d.ma && Date.now() - d.guiLuc < GIU_DON_MS);

    function docKho(k, macDinh) {
      try {
        return JSON.parse(root.localStorage.getItem(k)) || macDinh;
      } catch (_) {
        return macDinh;
      }
    }
    function ghiKho(k, v) {
      try {
        root.localStorage.setItem(k, JSON.stringify(v));
      } catch (_) {}
    }

    async function goi(duong, than) {
      const ngat = new AbortController();
      const hen = setTimeout(() => ngat.abort(), 12000);
      try {
        const r = await fetch(api + duong, {
          method: than ? 'POST' : 'GET',
          headers: than ? { 'Content-Type': 'application/json' } : undefined,
          body: than ? JSON.stringify(than) : undefined,
          signal: ngat.signal
        });
        const kq = await r.json();
        if (!r.ok) throw Object.assign(new Error(kq.loi || 'Có trục trặc'), { ma: r.status, them: kq });
        return kq;
      } finally {
        clearTimeout(hen);
      }
    }

    // --- Tình trạng quầy
    async function hoiTinhTrang() {
      let moi = false;
      try {
        const t = await goi('/api/tinh-trang');
        moi = t.nhanDon;
        app.setSoldOut(t.nhanDon ? t.hetMon : []);
      } catch (_) {
        app.setSoldOut([]);
      }
      nhanDon = moi;
      document.body.classList.toggle('co-dat-mon', nhanDon);
      veHopGui();
    }

    function veHopGui() {
      const t = app.totals();
      hop.hidden = !nhanDon || t.count === 0;
      if (hop.hidden) return;
      hop.innerHTML =
        '<div class="cach-tra" role="radiogroup" aria-label="Cách thanh toán">' +
        [
          ['chuyen-khoan', 'Chuyển khoản', 'QR có sẵn số tiền'],
          ['tai-quay', 'Trả tại quầy', 'Tiền mặt hoặc quét ở quầy']
        ]
          .map(
            ([id, ten, phu]) =>
              '<button type="button" role="radio" class="cach-tra__o" data-cach="' +
              id +
              '" aria-checked="' +
              (cachTra === id) +
              '"><strong>' +
              ten +
              '</strong><small>' +
              phu +
              '</small></button>'
          )
          .join('') +
        '</div>' +
        '<button type="button" class="btn btn--primary" id="guiDonBtn"' +
        (dangGui ? ' disabled' : '') +
        '>' +
        (dangGui ? 'Đang gửi đơn...' : 'Gửi đơn về quầy · ' + tien(t.total)) +
        '</button>' +
        '<p class="dat-mon-dong-y">Bấm gửi là anh chị đồng ý với <a href="./dieu-kien-dat-mon.html" target="_blank" rel="noopener">Điều kiện đặt món</a> của tiệm.</p>';
    }

    hop.addEventListener('click', function (e) {
      const o = e.target.closest('[data-cach]');
      if (o) {
        cachTra = o.getAttribute('data-cach');
        veHopGui();
      } else if (e.target.closest('#guiDonBtn')) {
        guiDon();
      }
    });

    // --- Gửi đơn
    async function guiDon() {
      if (dangGui) return;
      const banEl = $('orderTableInput');
      const ban = banEl.value.trim();
      if (!ban) {
        app.showToast('Anh chị ghi giúp số bàn, hoặc ghi "Mang về" nhé');
        banEl.focus();
        return;
      }
      const than = {
        ban,
        ghiChu: $('orderGeneralNote').value.trim(),
        cachTra,
        mon: chuyenKhay(app.cart()),
        tong: app.totals().total
      };
      // Cùng một khay gửi lại vì mạng chập chờn thì dùng lại khóa cũ, quầy chỉ nhận một đơn.
      const noiDung = JSON.stringify(than);
      let khoa = docKho(KHO_KHOA, {});
      if (khoa.noiDung !== noiDung) {
        const b = root.crypto.getRandomValues(new Uint8Array(16));
        khoa = { noiDung, khoa: Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('') };
        ghiKho(KHO_KHOA, khoa);
      }
      dangGui = true;
      veHopGui();
      try {
        const d = await goi('/api/don', { ...than, khoa: khoa.khoa });
        ghiKho(KHO_KHOA, {});
        don = don.filter((x) => x.ma !== d.ma);
        don.unshift({ ...d, guiLuc: Date.now() });
        don = don.slice(0, 10);
        ghiKho(KHO_DON, don);
        $('orderGeneralNote').value = '';
        app.clearCart();
        $('orderDrawerModal').hidden = true;
        moDon(d.ma);
      } catch (e) {
        if (e.ma) {
          app.showToast(e.message);
          if (e.ma === 503 || e.them.hetMon) hoiTinhTrang();
        } else {
          app.showToast('Mạng yếu, chưa chắc đơn đã tới quầy. Bấm gửi lại giúp tiệm nhé');
        }
      } finally {
        dangGui = false;
        veHopGui();
      }
    }

    // --- Màn hình theo dõi đơn
    const man = document.createElement('div');
    man.className = 'modal-backdrop no-print';
    man.id = 'donModal';
    man.hidden = true;
    man.setAttribute('role', 'dialog');
    man.setAttribute('aria-modal', 'true');
    man.setAttribute('aria-labelledby', 'donTieuDe');
    man.innerHTML = '<div class="modal-sheet modal-sheet--drawer" id="donTam"></div>';
    document.body.appendChild(man);

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'don-chip no-print';
    chip.hidden = true;
    document.body.appendChild(chip);
    chip.addEventListener('click', () => moDon((don.find(conTheoDoi) || don[0]).ma));

    const TEN_TRANG_THAI = { moi: 'Chờ quầy nhận', 'dang-lam': 'Đang pha chế', xong: 'Món đã xong', huy: 'Đã hủy' };

    function moDon(ma) {
      dangXem = ma;
      xacNhanHuy = false;
      lanVeCuoi = '';
      man.hidden = false;
      $('toastMsg').hidden = true;
      veDon();
      capNhat();
    }
    function dongDon() {
      man.hidden = true;
      veChip();
    }

    function veChip() {
      const d = don.find(conTheoDoi);
      chip.hidden = !d || !man.hidden;
      if (d) {
        chip.innerHTML =
          '<span class="don-chip__cham is-' + d.trangThai + '"></span>Đơn số ' + d.so + ' · ' + TEN_TRANG_THAI[d.trangThai];
      }
    }

    function loiNhan(d) {
      if (d.trangThai === 'huy') return 'Đơn này đã hủy' + (d.lyDoHuy ? ': ' + d.lyDoHuy : '') + '.';
      if (d.trangThai === 'xong') return 'Món đã xong. Chúc anh chị ngon miệng!';
      if (d.trangThai === 'dang-lam') return 'Quầy đã nhận đơn và đang pha chế.';
      if (Date.now() - d.guiLuc > CHO_LAU_MS) return 'Quầy chưa bấm nhận đơn. Anh chị gọi nhân viên giúp tiệm nhé.';
      return 'Đơn đã tới quầy, đang chờ nhân viên nhận.';
    }

    function maQr(d) {
      const noiDung = noiDungChuyen(d.so, d.ban);
      return { noiDung, ma: taoMaThanhToan(app.data.brand.payment.emv, d.tong, noiDung) };
    }

    function veThanhToan(d) {
      if (d.trangThai === 'huy') return '';
      if (d.daThu) return '<div class="don-tra is-xong"><strong>Quầy đã nhận ' + tien(d.tong) + '</strong></div>';
      if (d.cachTra === 'tai-quay') {
        return (
          '<div class="don-tra"><strong>Trả ' +
          tien(d.tong) +
          ' tại quầy</strong><p>Anh chị báo đơn số ' +
          d.so +
          ' khi thanh toán.</p>' +
          '<button type="button" class="btn btn--outline btn--compact" data-don="doi-ck">Chuyển khoản bằng QR</button></div>'
        );
      }
      if (d.baoDaChuyen) {
        return (
          '<div class="don-tra"><strong>Đã báo quầy kiểm tiền ' +
          tien(d.tong) +
          '</strong><p>Quầy thấy tiền vào sẽ xác nhận ngay tại đây.</p>' +
          '<button type="button" class="btn-clear-order" data-don="doi-ck">Xem lại mã QR</button></div>'
        );
      }
      const q = maQr(d);
      return (
        '<div class="don-tra don-tra--qr">' +
        '<div class="don-tra__ma" role="img" aria-label="Mã QR chuyển khoản ' +
        tien(d.tong) +
        '">' +
        root.QRGen.toSVG(q.ma, { margin: 3, darkColor: '#000000', lightColor: '#FFFFFF', rounded: false }) +
        '</div>' +
        '<div class="don-tra__tien">' +
        tien(d.tong) +
        '</div>' +
        '<p>Nội dung: <strong>' +
        esc(q.noiDung) +
        '</strong></p>' +
        '<div class="don-tra__nut">' +
        '<button type="button" class="pay-copy-chip" data-don="luu-qr">Lưu ảnh QR</button>' +
        '<button type="button" class="pay-copy-chip" data-don="chep-tien">Chép số tiền</button>' +
        '<button type="button" class="pay-copy-chip" data-don="chep-nd">Chép nội dung</button>' +
        '</div>' +
        '<button type="button" class="btn btn--amber" data-don="da-chuyen">Tôi đã chuyển khoản</button>' +
        '<p class="don-tra__meo">Dùng chính điện thoại này: lưu ảnh QR rồi chọn ảnh trong app ngân hàng hoặc MoMo. Nếu app không tự hiện số tiền, anh chị nhập ' +
        tien(d.tong) +
        ' giúp tiệm.</p>' +
        '<button type="button" class="btn-clear-order" data-don="doi-quay">Đổi sang trả tại quầy</button>' +
        '</div>'
      );
    }

    function veDon() {
      const d = don.find((x) => x.ma === dangXem);
      if (!d || man.hidden) return;
      const buoc = { moi: 1, 'dang-lam': 2, xong: 3, huy: 0 }[d.trangThai];
      const khac = don.filter((x) => x.ma === dangXem || conTheoDoi(x));
      const huyDuoc = d.trangThai === 'moi' && !d.daThu && !d.baoDaChuyen;
      const html =
        '<div class="modal-sheet__header"><div><span class="section-eyebrow">' +
        esc(d.ban) +
        '</span><h3 id="donTieuDe">Đơn số ' +
        d.so +
        '</h3></div><button type="button" class="btn-icon-close" data-don="dong" aria-label="Đóng">&times;</button></div>' +
        '<div class="modal-sheet__body">' +
        (khac.length > 1
          ? '<div class="choice-pills">' +
            khac
              .map(
                (x) =>
                  '<button type="button" class="choice-pill' +
                  (x.ma === dangXem ? ' is-selected' : '') +
                  '" data-xem="' +
                  esc(x.ma) +
                  '">Đơn ' +
                  x.so +
                  '</button>'
              )
              .join('') +
            '</div>'
          : '') +
        (buoc
          ? '<ol class="don-buoc">' +
            ['Đã gửi', 'Pha chế', 'Xong']
              .map((t, i) => '<li class="' + (i < buoc ? 'is-qua' : '') + (i === buoc - 1 ? ' is-nay' : '') + '">' + t + '</li>')
              .join('') +
            '</ol>'
          : '') +
        '<p class="don-loi-nhan" role="status">' +
        esc(loiNhan(d)) +
        '</p>' +
        veThanhToan(d) +
        '<div class="don-mon">' +
        d.mon
          .map(
            (m) =>
              '<div><span><strong>' +
              m.sl +
              ' × ' +
              esc(m.ten) +
              '</strong>' +
              (m.chon.length || m.ghiChu
                ? '<small>' + esc(m.chon.concat(m.ghiChu ? ['"' + m.ghiChu + '"'] : []).join(' · ')) + '</small>'
                : '') +
              '</span><span>' +
              tien(m.gia * m.sl) +
              '</span></div>'
          )
          .join('') +
        (d.ghiChu ? '<p>Ghi chú: ' + esc(d.ghiChu) + '</p>' : '') +
        '<div class="don-mon__tong"><span>Tổng ' +
        d.soMon +
        ' món</span><strong>' +
        tien(d.tong) +
        '</strong></div></div>' +
        '</div>' +
        '<div class="modal-sheet__footer modal-sheet__footer--stack">' +
        '<button type="button" class="btn btn--outline" data-don="dong">Gọi thêm món</button>' +
        (huyDuoc
          ? '<button type="button" class="btn-clear-order" data-don="huy">' +
            (xacNhanHuy ? 'Bấm lần nữa để hủy đơn' : 'Hủy đơn này') +
            '</button>'
          : '') +
        '</div>';
      // Chỉ vẽ lại khi có thay đổi, để mã QR không nháy lúc khách đang quét.
      if (html === lanVeCuoi) return;
      lanVeCuoi = html;
      const than = man.querySelector('.modal-sheet__body');
      const cuon = than ? than.scrollTop : 0;
      $('donTam').innerHTML = html;
      man.querySelector('.modal-sheet__body').scrollTop = cuon;
    }

    function nhanDonMoi(kq) {
      don = don.map((x) => (x.ma === kq.ma ? { ...kq, guiLuc: x.guiLuc } : x));
      ghiKho(KHO_DON, don);
      veDon();
      veChip();
    }

    async function lamVoiDon(duong, than) {
      try {
        nhanDonMoi(await goi('/api/don/' + dangXem + duong, than));
      } catch (e) {
        app.showToast(e.ma ? e.message : 'Mạng yếu, anh chị bấm lại giúp tiệm nhé');
        if (e.ma) capNhat();
      }
    }

    man.addEventListener('click', function (e) {
      if (e.target === man) return dongDon();
      const x = e.target.closest('[data-xem]');
      if (x) return moDon(x.getAttribute('data-xem'));
      const n = e.target.closest('[data-don]');
      const d = don.find((y) => y.ma === dangXem);
      if (!n || !d) return;
      const viec = n.getAttribute('data-don');
      if (viec !== 'huy') xacNhanHuy = false;
      if (viec === 'dong') dongDon();
      else if (viec === 'doi-ck') lamVoiDon('/thanh-toan', { cachTra: 'chuyen-khoan' });
      else if (viec === 'doi-quay') lamVoiDon('/thanh-toan', { cachTra: 'tai-quay' });
      else if (viec === 'da-chuyen') lamVoiDon('/thanh-toan', { cachTra: 'chuyen-khoan', daChuyen: true });
      else if (viec === 'chep-tien') app.copyText(String(d.tong), 'Đã chép số tiền ' + d.tong);
      else if (viec === 'chep-nd') app.copyText(maQr(d).noiDung, 'Đã chép nội dung chuyển khoản');
      else if (viec === 'luu-qr') luuAnhQr(d);
      else if (viec === 'huy') {
        if (xacNhanHuy) {
          xacNhanHuy = false;
          lamVoiDon('/huy', {});
        } else {
          xacNhanHuy = true;
          veDon();
        }
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !man.hidden) dongDon();
    });

    function luuAnhQr(d) {
      const q = maQr(d);
      const mt = root.QRGen.createMatrix(q.ma);
      const o = Math.floor(960 / (mt.size + 8));
      const canh = o * (mt.size + 8);
      const c = document.createElement('canvas');
      c.width = canh;
      c.height = canh + 190;
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#000';
      for (let r = 0; r < mt.size; r++) {
        for (let k = 0; k < mt.size; k++) if (mt.modules[r][k]) g.fillRect((k + 4) * o, (r + 4) * o, o, o);
      }
      g.textAlign = 'center';
      g.font = '700 60px "Be Vietnam Pro", sans-serif';
      g.fillText(tien(d.tong), canh / 2, canh + 50);
      g.font = '500 34px "Be Vietnam Pro", sans-serif';
      g.fillText('20TH08 COFFEE · ' + q.noiDung.replace('20TH08 ', ''), canh / 2, canh + 115);
      c.toBlob(async function (blob) {
        const tep = new File([blob], 'QR-20th08-don-' + d.so + '.png', { type: 'image/png' });
        // iPhone chỉ lưu được vào Ảnh qua bảng Chia sẻ.
        if (/iPhone|iPad|Android/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [tep] })) {
          try {
            await navigator.share({ files: [tep] });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = tep.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        app.showToast('Đã lưu ảnh QR về máy');
      }, 'image/png');
    }

    // --- Hỏi lại trạng thái đơn
    let dangHoi = false;
    async function capNhat() {
      if (dangHoi || document.hidden) return;
      dangHoi = true;
      try {
        for (const d of don.filter((x) => conTheoDoi(x) || (x.ma === dangXem && !man.hidden))) {
          try {
            nhanDonMoi(await goi('/api/don/' + d.ma));
          } catch (e) {
            if (e.ma === 404) {
              don = don.filter((x) => x.ma !== d.ma);
              ghiKho(KHO_DON, don);
              if (d.ma === dangXem) man.hidden = true;
            }
          }
        }
      } finally {
        dangHoi = false;
        veDon();
        veChip();
      }
    }
    setInterval(() => {
      if (don.some(conTheoDoi)) capNhat();
    }, 6000);
    setInterval(() => {
      if (!document.hidden) hoiTinhTrang();
    }, 45000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        capNhat();
        hoiTinhTrang();
      }
    });

    app.onCartChange(veHopGui);
    hoiTinhTrang();
    veChip();
    capNhat();
  }

  return { init, crc16, kiemEmv, tachEmv, taoMaThanhToan, noiDungChuyen, chuyenKhay };
});
