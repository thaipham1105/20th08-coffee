/** TRANG QUẦY NHẬN ĐƠN — 20th08 COFFEE. Hỏi máy chủ mỗi 3 giây, có đơn mới thì reo chuông tới khi bấm nhận. */
(function () {
  'use strict';
  const KHO_THE = '20th08_quay_the_v1';
  const $ = (id) => document.getElementById(id);
  const cfg = window.CAFE_DATA.datMon || {};
  let api = String(cfg.api || '').replace(/\/$/, '');
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    api = new URLSearchParams(location.search).get('api') || api;
  }

  let the = '';
  try {
    the = localStorage.getItem(KHO_THE) || '';
  } catch (_) {}
  let bang = null;
  let phienBan = 0;
  let lechGio = 0;
  let lanCuoiDuoc = 0;
  let cotXem = 'moi';
  let donHuy = null;
  let hen = null;
  let dangBam = false;

  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tien = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
  const gio = (ms) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

  let henLoi = null;
  function baoLoi(s) {
    $('loi').textContent = s;
    $('loi').hidden = false;
    clearTimeout(henLoi);
    henLoi = setTimeout(() => ($('loi').hidden = true), 5000);
  }

  async function goi(duong, than) {
    const ngat = new AbortController();
    const h = setTimeout(() => ngat.abort(), 10000);
    try {
      const dau = {};
      if (the) dau.Authorization = 'Bearer ' + the;
      if (than) dau['Content-Type'] = 'application/json';
      const r = await fetch(api + '/api/quay/' + duong, {
        method: than ? 'POST' : 'GET',
        headers: dau,
        body: than ? JSON.stringify(than) : undefined,
        signal: ngat.signal
      });
      const kq = await r.json();
      if (!r.ok) {
        if (kq.dangNhap) raCua();
        throw Object.assign(new Error(kq.loi || 'Có trục trặc'), { ma: r.status });
      }
      return kq;
    } finally {
      clearTimeout(h);
    }
  }

  // ------------------------------------------------ CHUÔNG
  let loa = null;
  function chuongSan() {
    return loa && loa.state === 'running';
  }
  async function batChuong() {
    try {
      loa = loa || new (window.AudioContext || window.webkitAudioContext)();
      await loa.resume();
    } catch (_) {}
    $('batChuong').hidden = Boolean(chuongSan());
  }
  function reo() {
    if (!chuongSan()) {
      $('batChuong').hidden = false;
      return;
    }
    const t0 = loa.currentTime;
    [880, 1174.7, 880, 1174.7].forEach((f, i) => {
      const o = loa.createOscillator();
      const g = loa.createGain();
      const t = t0 + i * 0.22;
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.7, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
      o.connect(g).connect(loa.destination);
      o.start(t);
      o.stop(t + 0.22);
    });
  }
  setInterval(() => {
    if (bang && bang.don.some((d) => d.trangThai === 'moi')) reo();
  }, 5000);

  // Giữ màn hình sáng suốt ca
  let khoaSang = null;
  async function giuSang() {
    try {
      if ('wakeLock' in navigator && !document.hidden && (!khoaSang || khoaSang.released)) {
        khoaSang = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !the) return;
    giuSang();
    batChuong();
    hoi();
  });

  // ------------------------------------------------ ĐĂNG NHẬP
  function raCua() {
    the = '';
    bang = null;
    phienBan = 0;
    clearTimeout(hen);
    try {
      localStorage.removeItem(KHO_THE);
    } catch (_) {}
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    $('bang').hidden = true;
    $('cua').hidden = false;
    document.title = 'Quầy nhận đơn · 20th08 Coffee';
    if (!api) $('cuaLoi').textContent = 'Phần đặt món chưa được bật (thiếu địa chỉ máy chủ trong menu-data.js).';
  }
  function vaoQuay() {
    $('cua').hidden = true;
    $('bang').hidden = false;
    veNoi();
    giuSang();
    batChuong();
    hoi();
  }
  $('cua').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('cuaLoi').textContent = '';
    batChuong();
    try {
      the = (await goi('dang-nhap', { pin: $('pin').value })).the;
      try {
        localStorage.setItem(KHO_THE, the);
      } catch (_) {}
      $('pin').value = '';
      vaoQuay();
    } catch (err) {
      $('cuaLoi').textContent = err.ma ? err.message : 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    }
  });

  // ------------------------------------------------ HỎI ĐƠN
  function nhanBang(kq) {
    lanCuoiDuoc = Date.now();
    lechGio = kq.bayGio - Date.now();
    if (!kq.khongDoi) {
      const cu = new Set((bang ? bang.don : []).map((d) => d.id));
      const coMoi = kq.don.some((d) => d.trangThai === 'moi' && !cu.has(d.id));
      const lanDau = !bang;
      bang = kq;
      phienBan = kq.phienBan;
      if (coMoi) {
        reo();
        if (!lanDau && navigator.vibrate) navigator.vibrate([200, 100, 200]);
        cotXem = 'moi';
      }
      ve();
    }
    veNoi();
  }
  async function hoi() {
    clearTimeout(hen);
    if (!the) return;
    try {
      const kq = await goi('don?tu=' + phienBan);
      // Đang bấm nút thì bỏ lượt này, tránh bảng cũ đè lên kết quả vừa bấm.
      if (!dangBam) nhanBang(kq);
    } catch (_) {
      veNoi();
    }
    clearTimeout(hen);
    if (the) hen = setTimeout(hoi, 3000);
  }
  function veNoi() {
    const mat = lanCuoiDuoc && Date.now() - lanCuoiDuoc > 15000;
    $('noi').classList.toggle('is-mat', Boolean(mat));
    $('noi').textContent = mat ? 'MẤT KẾT NỐI, chưa nhận được đơn mới' : lanCuoiDuoc ? 'Đang nhận đơn' : 'Đang nối...';
  }
  setInterval(() => {
    if (!the) return;
    veNoi();
    veGio();
  }, 5000);

  // ------------------------------------------------ VẼ BẢNG
  function veDon(d) {
    const ck = d.cachTra === 'chuyen-khoan';
    const nut = [];
    const n = (viec, ten, kieu) => nut.push(`<button type="button" class="nut ${kieu || ''}" data-viec="${viec}">${ten}</button>`);
    if (d.trangThai === 'moi') {
      if (ck && !d.daThu) {
        n('thu-va-nhan', 'Đã thấy tiền vào, nhận làm', 'nut--tien');
        n('nhan', 'Làm trước, thu sau');
      } else {
        n('nhan', 'Nhận làm', 'nut--chinh');
      }
    } else if (d.trangThai === 'dang-lam') {
      n('xong', 'Làm xong', 'nut--chinh');
    }
    if (!d.daThu && d.trangThai !== 'huy' && d.trangThai !== 'moi') {
      n('thu-ck', 'Đã nhận chuyển khoản', ck && d.trangThai === 'xong' ? 'nut--tien' : '');
      n('thu-tm', 'Đã thu tại quầy', !ck && d.trangThai === 'xong' ? 'nut--tien' : '');
    }
    if (d.trangThai === 'xong') n('lam-lai', 'Trả về Đang làm');
    if (d.daThu && d.trangThai !== 'huy') n('chua-thu', 'Bấm nhầm, chưa thu');
    if (d.trangThai === 'moi' || d.trangThai === 'dang-lam') n('huy', 'Hủy đơn');

    let traLoi = ck ? 'Chuyển khoản, chưa thấy báo' : 'Trả tại quầy, chưa thu';
    let lopTien = '';
    if (d.daThu) {
      traLoi = ck ? 'Đã nhận chuyển khoản' : 'Đã thu tại quầy';
      lopTien = 'is-thu';
    } else if (d.baoDaChuyen) {
      traLoi = 'Khách báo đã chuyển, kiểm tiền giúp';
      lopTien = 'is-bao';
    }
    if (d.trangThai === 'huy') traLoi = 'Đã hủy: ' + d.lyDoHuy + (d.daThu ? ' · ĐÃ THU TIỀN, cần hoàn' : '');

    return `<article class="don is-${d.trangThai}" data-id="${d.id}">
      <div class="don__dau"><span class="don__ban">${esc(d.ban)}</span><span class="don__so">Đơn ${d.so}</span>
        <span class="don__luc" data-tao="${d.taoLuc}" data-tt="${d.trangThai}"></span></div>
      <ul>${d.mon
        .map(
          (m) => `<li><span>${m.sl}×</span><span>${esc(m.ten)}</span>${m.chon.length ? `<small>${esc(m.chon.join(' · '))}</small>` : ''}${
            m.ghiChu ? `<small class="is-ghi-chu">Ghi chú: ${esc(m.ghiChu)}</small>` : ''
          }</li>`
        )
        .join('')}</ul>
      ${d.ghiChu ? `<p class="don__ghi-chu">Cả bàn: ${esc(d.ghiChu)}</p>` : ''}
      <div class="don__tien ${lopTien}"><span>${esc(traLoi)}</span><strong>${tien(d.tong)}</strong></div>
      ${nut.length ? `<div class="don__nut">${nut.join('')}</div>` : ''}
    </article>`;
  }

  function veGio() {
    document.querySelectorAll('[data-tao]').forEach((el) => {
      const tao = Number(el.dataset.tao);
      const phut = Math.max(0, Math.floor((Date.now() + lechGio - tao) / 60000));
      const cho = el.dataset.tt === 'moi' || el.dataset.tt === 'dang-lam';
      el.textContent = gio(tao) + (cho ? (phut < 1 ? ' · vừa xong' : ' · ' + phut + ' phút') : '');
      el.classList.toggle('is-lau', (el.dataset.tt === 'moi' && phut >= 3) || (el.dataset.tt === 'dang-lam' && phut >= 15));
    });
  }

  function ve() {
    const nhom = { moi: [], 'dang-lam': [], xong: [] };
    for (const d of bang.don) nhom[d.trangThai === 'huy' ? 'xong' : d.trangThai].push(d);
    // Đơn xong mà chưa thu tiền nổi lên đầu để không quên.
    nhom.xong.sort((a, b) => Number(a.daThu || a.trangThai === 'huy') - Number(b.daThu || b.trangThai === 'huy') || b.id - a.id);
    const trong = { moi: 'Chưa có đơn mới', 'dang-lam': 'Không có món đang làm', xong: 'Chưa có đơn nào xong' };
    for (const k of Object.keys(nhom)) {
      $('cot-' + k).innerHTML = nhom[k].map(veDon).join('') || `<p class="trong">${trong[k]}</p>`;
      document.querySelector(`[data-cot="${k}"]`).classList.toggle('is-xem', k === cotXem);
    }
    document.querySelector('[data-cot="moi"] h2').textContent = 'Đơn mới (' + nhom.moi.length + ')';
    document.querySelector('[data-cot="dang-lam"] h2').textContent = 'Đang làm (' + nhom['dang-lam'].length + ')';
    $('the').innerHTML = [
      ['moi', 'Mới'],
      ['dang-lam', 'Đang làm'],
      ['xong', 'Đã xong']
    ]
      .map(([k, t]) => `<button type="button" class="nut" data-the="${k}" aria-pressed="${k === cotXem}">${t} (${nhom[k].length})</button>`)
      .join('');
    const h = bang.homNay;
    $('tongNgay').textContent = `Hôm nay ${h.soDon} đơn · đã thu ${tien(h.daThu)} / ${tien(h.tong)}`;
    $('tongNgay').title = `Chuyển khoản ${tien(h.chuyenKhoan)}, tại quầy ${tien(h.taiQuay)}`;
    $('baoNgung').hidden = !bang.tamNgung;
    document.title = (nhom.moi.length ? '(' + nhom.moi.length + ') ĐƠN MỚI · ' : '') + 'Quầy 20th08';
    $('tamNgung').checked = bang.tamNgung;
    const het = new Set(bang.hetMon);
    $('dsMon').innerHTML = bang.thucDon
      .map((m) => `<button type="button" class="mon-nut" data-mon="${esc(m.id)}" aria-pressed="${het.has(m.id)}">${esc(m.ten)}</button>`)
      .join('');
    veGio();
  }

  // ------------------------------------------------ BẤM NÚT
  async function lam(duong, than) {
    if (dangBam) return false;
    dangBam = true;
    try {
      nhanBang(await goi(duong, than));
      return true;
    } catch (e) {
      baoLoi(e.ma ? e.message : 'Mất mạng, thao tác chưa được ghi. Bấm lại nhé.');
      phienBan = 0;
      return false;
    } finally {
      dangBam = false;
      hoi();
    }
  }

  document.querySelector('.cot').addEventListener('click', (e) => {
    const b = e.target.closest('[data-viec]');
    if (!b) return;
    const id = Number(b.closest('[data-id]').dataset.id);
    const viec = b.dataset.viec;
    if (viec === 'huy') {
      donHuy = id;
      const d = bang.don.find((x) => x.id === id);
      $('huyTen').textContent = 'Hủy đơn ' + d.so + ', ' + d.ban + '?';
      $('hopHuy').showModal();
      return;
    }
    if (viec === 'thu-ck') lam('don/' + id, { viec: 'da-thu', cachTra: 'chuyen-khoan' });
    else if (viec === 'thu-tm') lam('don/' + id, { viec: 'da-thu', cachTra: 'tai-quay' });
    else lam('don/' + id, { viec });
  });
  $('lyDo').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ly-do]');
    if (!b || !donHuy) return;
    $('hopHuy').close();
    lam('don/' + donHuy, { viec: 'huy', lyDo: b.dataset.lyDo });
    donHuy = null;
  });
  $('the').addEventListener('click', (e) => {
    const b = e.target.closest('[data-the]');
    if (!b) return;
    cotXem = b.dataset.the;
    ve();
  });
  document.querySelectorAll('[data-dong]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $('moCaiDat').addEventListener('click', () => $('caiDat').showModal());
  $('batChuong').addEventListener('click', async () => {
    await batChuong();
    reo();
  });
  $('thuChuong').addEventListener('click', async () => {
    await batChuong();
    reo();
  });
  $('tamNgung').addEventListener('change', () => lam('cai-dat', { tamNgung: $('tamNgung').checked }));
  $('moLai').addEventListener('click', () => lam('cai-dat', { tamNgung: false }));
  $('dsMon').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mon]');
    if (!b) return;
    const het = new Set(bang.hetMon);
    if (!het.delete(b.dataset.mon)) het.add(b.dataset.mon);
    lam('cai-dat', { hetMon: [...het] });
  });
  $('doiPin').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await goi('doi-pin', { pinCu: $('pinCu').value, pinMoi: $('pinMoi').value });
      $('doiPin').reset();
      raCua();
      $('cuaLoi').textContent = 'Đã đổi PIN. Mọi máy quầy nhập lại PIN mới.';
    } catch (err) {
      baoLoi(err.ma ? err.message : 'Mất mạng, chưa đổi được PIN.');
    }
  });
  $('nghi').addEventListener('click', async () => {
    try {
      await goi('dang-xuat', {});
    } catch (_) {}
    raCua();
  });

  if (the && api) vaoQuay();
  else raCua();
})();
