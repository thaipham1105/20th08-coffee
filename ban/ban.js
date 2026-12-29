/**
 * MINI APP GỌI MÓN TẠI BÀN: 20th08.vn/ban/?b=07 (mã trên bàn 20th08.vn/b/07 dẫn vào đây).
 * Có hai cách chạy, tự chọn:
 *  - Quầy đang nhận đơn (datMon.api trong menu-data.js): khách gửi đơn về quầy và theo dõi món.
 *  - Chưa bật hoặc quầy vắng: khách mở phiếu chữ to đưa nhân viên, trả bằng QR có sẵn số tiền.
 * Giá luôn đọc từ menu-data.js lúc hiển thị, không lưu giá trong khay.
 */
(function (root, factory) {
  const m = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else m.chay();
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const GIO = 60 * 60 * 1000;
  const KHO = { khay: '20th08_ban_khay_v1', goi: '20th08_ban_da_goi_v1', don: '20th08_ban_don_v1', khoa: '20th08_ban_khoa_v1', ban: '20th08_ban_so_v1' };
  const MANG_VE = 'mang-ve';

  // ---------------------------------------------------------------- PHẦN TÍNH TOÁN (có bài kiểm)
  const boDau = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase();

  const tien = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';

  /** '?b=7', '?b=07', '?t=Bàn 07' → '07'. Không đúng thì trả '' để hỏi khách. */
  function docBan(chuoiTim) {
    const q = new URLSearchParams(chuoiTim);
    const v = String(q.get('b') || q.get('t') || '').trim();
    if (v === MANG_VE) return MANG_VE;
    const m = /^(?:ban\s*)?0*(\d{1,2})$/.exec(boDau(v));
    return m && Number(m[1]) > 0 ? m[1].padStart(2, '0') : '';
  }

  const tenBan = (ban) => (ban === MANG_VE ? 'Mang về' : ban ? 'Bàn ' + ban : '');

  function chuanDong(menu, d) {
    const it = menu.items.find((x) => x.id === (d && d.id));
    const sl = Number(d && d.sl);
    if (!it || !Number.isInteger(sl) || sl < 1) return null;
    const T = menu.customizeOptions;
    const co = (ds, id) => (ds.some((x) => x.id === id) ? id : ds[0].id);
    const uong = !it.isFood && !it.noSugarIce;
    const nhiet = it.hasTempOption ? co(T.temperatures, d.nhiet) : '';
    return {
      id: it.id,
      sl: Math.min(sl, 50),
      nhiet,
      ngot: uong ? co(T.sugarLevels, d.ngot) : '',
      da: uong && nhiet !== 'nong' ? co(T.iceLevels, d.da) : '',
      topping: uong ? T.toppings.filter((t) => (d.topping || []).includes(t.id)).map((t) => t.id) : [],
      ghiChu: String(d.ghiChu || '').replace(/\s+/g, ' ').trim().slice(0, 80)
    };
  }

  const khoaDong = (d) => [d.id, d.nhiet, d.ngot, d.da, d.topping.join('+'), boDau(d.ghiChu)].join('|');

  function themVaoKhay(khay, dong) {
    const k = khoaDong(dong);
    const cu = khay.find((x) => khoaDong(x) === k);
    if (cu) return khay.map((x) => (x === cu ? { ...x, sl: Math.min(50, x.sl + dong.sl) } : x));
    return khay.concat(dong);
  }

  /** Sửa món thì giữ nguyên chỗ trong khay; trùng với món khác thì gộp lại. */
  function suaTrongKhay(khay, khoaCu, dong) {
    return khay.map((x) => (khoaDong(x) === khoaCu ? dong : x)).reduce(themVaoKhay, []);
  }

  // 'Cà phê sữa đá / nóng' → 'Cà phê sữa', đá hay nóng hiện riêng
  const tenGon = (it) => (it.hasTempOption ? it.name.replace(/\s*đá\s*\/\s*nóng/i, '').trim() : it.name);

  /** Tên, giá và lựa chọn để hiện. Lựa chọn mặc định của quán thì không nhắc lại cho đỡ rối. */
  function xemDong(menu, d) {
    const it = menu.items.find((x) => x.id === d.id);
    const T = menu.customizeOptions;
    const nhan = (ds, id) => (ds.find((x) => x.id === id) || {}).label;
    const tp = T.toppings.filter((t) => d.topping.includes(t.id));
    const chon = [];
    if (d.nhiet) chon.push(nhan(T.temperatures, d.nhiet));
    if (d.ngot && d.ngot !== T.sugarLevels[0].id) chon.push(nhan(T.sugarLevels, d.ngot));
    if (d.da && d.da !== T.iceLevels[0].id) chon.push(nhan(T.iceLevels, d.da));
    tp.forEach((t) => chon.push('+ ' + t.name));
    if (d.ghiChu) chon.push('“' + d.ghiChu + '”');
    return {
      ten: tenGon(it),
      gia: it.price + tp.reduce((s, t) => s + (Number(t.price) || 0), 0),
      chon: chon.join(' · ')
    };
  }

  function tinhTong(menu, khay) {
    return khay.reduce((s, d) => ({ sl: s.sl + d.sl, tien: s.tien + d.sl * xemDong(menu, d).gia }), { sl: 0, tien: 0 });
  }

  function timMon(menu, cau) {
    const tu = boDau(cau).split(/\s+/).filter(Boolean);
    return menu.items.filter((it) => {
      const ten = boDau(it.name + ' ' + (it.desc || ''));
      return tu.every((t) => ten.includes(t));
    });
  }

  function noiDungChuyen(so, tenBanHien) {
    const b = boDau(tenBanHien).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
    return ('20TH08 ' + (so ? 'DON' + so + ' ' : '') + b).slice(0, 25).trim();
  }

  // ---------------------------------------------------------------- GIAO DIỆN
  function chay() {
    const menu = root.CAFE_DATA;
    const T = menu.customizeOptions;
    const $ = (id) => document.getElementById(id);
    const esc = (s) =>
      String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const anh = (id) => './assets/images/menu/' + encodeURIComponent(id) + '.webp';
    const IC = {
      cong: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
      tru: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
      dong: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
    };

    function doc(k, han) {
      try {
        const v = JSON.parse(root.localStorage.getItem(k));
        return v && Date.now() - v.luc < han ? v.gt : null;
      } catch (_) {
        return null;
      }
    }
    function ghi(k, gt) {
      try {
        root.localStorage.setItem(k, JSON.stringify({ luc: Date.now(), gt }));
      } catch (_) {} // chế độ riêng tư: vẫn gọi món được, chỉ không nhớ khi tải lại
    }
    const docDong = (ds) => (Array.isArray(ds) ? ds.map((d) => chuanDong(menu, d)).filter(Boolean) : []);

    let ban = docBan(root.location.search) || docBan('?b=' + (doc(KHO.ban, 6 * GIO) || ''));
    let khay = docDong(doc(KHO.khay, 3 * GIO));
    let daGoi = docDong(doc(KHO.goi, 6 * GIO));
    let hetMon = [];
    let man = ''; // bảng đang mở
    let nhap = null; // món đang chọn: { dong, sua: khóa dòng cũ hoặc '' }
    let xacNhan = '';
    let ghiChuDon = '';
    let sauKhiChonBan = '';

    const luuKhay = () => ghi(KHO.khay, khay);
    const luuGoi = () => ghi(KHO.goi, daGoi);

    let henBao = null;
    function bao(s) {
      $('bao').textContent = s;
      $('bao').hidden = false;
      clearTimeout(henBao);
      henBao = setTimeout(() => ($('bao').hidden = true), 3200);
    }

    // --- Danh sách món
    const nhom = [{ id: 'tu', name: 'Món tủ', items: menu.items.filter((i) => i.featured) }].concat(
      menu.categories.map((c) => ({ id: c.id, name: c.name, items: menu.items.filter((i) => i.categoryId === c.id) }))
    );

    function veDongMon(it) {
      const het = hetMon.includes(it.id);
      const n = khay.reduce((s, d) => s + (d.id === it.id ? d.sl : 0), 0);
      const phu = [it.badge, it.hasTempOption ? 'đá hoặc nóng' : ''].filter(Boolean).join(', ').replace(/^đ/, 'Đ');
      return (
        '<div class="dong-mon' + (het ? ' is-het' : '') + '">' +
        '<button type="button" class="dong-mon__mo" data-mo="' + it.id + '"' + (het ? ' disabled' : '') + '>' +
        '<img src="' + anh(it.id) + '" alt="" width="78" height="78" loading="lazy" decoding="async" />' +
        '<span class="dong-mon__chu"><b>' + esc(tenGon(it)) + '</b>' +
        (phu ? '<small>' + esc(phu) + '</small>' : '') +
        '<span class="dong-mon__gia">' + tien(it.price) + '</span></span></button>' +
        (het
          ? '<span class="dong-mon__het">Hết</span>'
          : '<button type="button" class="dong-mon__them" data-them="' + it.id + '" aria-label="Thêm ' + esc(it.name) + (n ? ', đang có ' + n : '') + '">' +
            IC.cong + (n ? '<i>' + n + '</i>' : '') + '</button>') +
        '</div>'
      );
    }

    function veMon() {
      const cau = $('khungTim').hidden ? '' : $('oTim').value.trim();
      $('nhom').hidden = Boolean(cau);
      const cuon = $('mon').scrollTop;
      if (cau) {
        const kq = timMon(menu, cau);
        $('mon').innerHTML =
          '<h2>' + (kq.length ? kq.length + ' món' : 'Không có món này') + '</h2>' +
          (kq.map(veDongMon).join('') || '<p class="trong">Anh chị thử từ khác, ví dụ “tra”, “muoi”, “ep”.</p>');
      } else {
        $('mon').innerHTML =
          nhom.map((g) => '<section data-nhom="' + g.id + '"><h2>' + esc(g.name) + '</h2>' + g.items.map(veDongMon).join('') + '</section>').join('') +
          '<p class="chan">Hình món để minh họa. Cần giúp, anh chị gọi nhân viên hoặc <a href="tel:' + menu.brand.phone + '">gọi quán</a>. <a href="./">Xem trang giới thiệu quán</a></p>';
      }
      $('mon').scrollTop = cuon;
    }

    function veNhom() {
      $('nhom').innerHTML = nhom.map((g) => '<button type="button" data-toi="' + g.id + '">' + esc(g.name) + '</button>').join('');
      danhDau();
    }
    let khoaDanhDau = 0;
    function danhDau(id) {
      if (!id) {
        if (Date.now() < khoaDanhDau) return;
        const mon = $('mon');
        const ds = [...mon.querySelectorAll('[data-nhom]')];
        const cuoi = mon.scrollTop + mon.clientHeight >= mon.scrollHeight - 4;
        const nay = cuoi && mon.scrollTop > 0 ? ds[ds.length - 1] : ds.filter((s) => s.offsetTop - mon.offsetTop <= mon.scrollTop + 40).pop() || ds[0];
        if (!nay) return;
        id = nay.dataset.nhom;
      }
      for (const b of $('nhom').children) {
        const la = b.dataset.toi === id;
        if (la && b.getAttribute('aria-current') !== 'true') b.scrollIntoView({ block: 'nearest' });
        b.setAttribute('aria-current', String(la));
      }
    }

    function veDay(nay) {
      const t = tinhTong(menu, khay);
      const d = donDangTheo();
      const g = tinhTong(menu, daGoi);
      $('day').innerHTML =
        (d
          ? '<button type="button" class="day__don" data-man="don"><span>Đơn số ' + d.so + ': ' + TEN_TT[d.trangThai] + '</span><span>Xem</span></button>'
          : g.sl
            ? '<button type="button" class="day__don" data-man="da-goi"><span>Đã gọi ' + g.sl + ' món, ' + tien(g.tien) + '</span><span>Xem, trả tiền</span></button>'
            : '') +
        (t.sl ? '<button type="button" class="day__khay' + (nay ? ' nay' : '') + '" data-man="khay"><b>' + t.sl + '</b>Xem khay<strong>' + tien(t.tien) + '</strong></button>' : '');
    }

    function veBan() {
      $('tenBan').textContent = tenBan(ban) || 'Chọn bàn';
      $('tenBan').nextElementSibling.hidden = !ban;
      document.title = (tenBan(ban) ? tenBan(ban) + ' · ' : '') + 'Gọi món · 20th08 Coffee';
    }

    function doiKhay(moi, nay) {
      khay = moi;
      luuKhay();
      veMon();
      veDay(nay);
    }

    // --- Bảng kéo lên. Nút Back của điện thoại đóng bảng, không thoát mini app.
    let truoc = null;
    let dangDong = false; // bấm Đóng hai lần liền không được lùi ra khỏi trang
    function mo(ten) {
      const dangMo = Boolean(man);
      if (!dangMo) truoc = document.activeElement;
      man = ten;
      xacNhan = '';
      if (dangMo) history.replaceState({ man: ten }, '');
      else history.pushState({ man: ten }, '');
      veBang(true);
    }
    function dong() {
      if (!man || dangDong) return;
      dangDong = true;
      history.back();
    }
    root.addEventListener('popstate', () => {
      dangDong = false;
      man = '';
      nhap = null;
      lanVe = '';
      $('phu').hidden = true;
      $('app').inert = false;
      veDay();
      if (truoc && truoc.isConnected) truoc.focus({ preventScroll: true });
    });

    const khung = (ten, than, chan) =>
      '<div class="bang__dau"><h2 id="bangTen">' + esc(ten) + '</h2><button type="button" class="bang__dong" data-lam="dong" aria-label="Đóng">' + IC.dong + '</button></div>' +
      '<div class="bang__than">' + than + '</div>' + (chan ? '<div class="bang__chan">' + chan + '</div>' : '');

    const nut = (lam, chu, kieu, them) => '<button type="button" class="nut ' + (kieu || '') + '" data-lam="' + lam + '"' + (them || '') + '>' + chu + '</button>';
    const nutChu = (lam, chu) => '<button type="button" class="nut-chu nut-chu--giua" data-lam="' + lam + '">' + chu + '</button>';
    const demSl = (lam, sl, k) =>
      '<div class="dem"><button type="button" data-lam="' + lam + '-bot" data-k="' + esc(k) + '" aria-label="Bớt một">' + IC.tru + '</button><span>' + sl +
      '</span><button type="button" data-lam="' + lam + '-them" data-k="' + esc(k) + '" aria-label="Thêm một">' + IC.cong + '</button></div>';
    const danhSach = (ds) =>
      '<ul class="phieu__mon">' +
      ds.map((d) => {
        const x = xemDong(menu, d);
        return '<li><b>' + d.sl + '</b><span>' + esc(x.ten) + (x.chon ? '<small>' + esc(x.chon) + '</small>' : '') + '</span></li>';
      }).join('') + '</ul>';
    const hangTong = (chu, so) => '<div class="tong"><span>' + chu + '</span><strong>' + tien(so) + '</strong></div>';

    /** Khung thanh toán: thanh-toan.js điền mã QR và nút app ngân hàng vào các id này. */
    const khungTra = (soTien, noiDung) =>
      '<div class="tra"><p class="tra__tien">' + tien(soTien) + '</p><p class="ghi">Nội dung: <b>' + esc(noiDung) + '</b></p>' +
      '<div class="app-nh" id="payAppBox" hidden><b>Mở app ngân hàng trên máy này</b><div class="app-nh__luoi" id="payAppNhanh"></div>' +
      '<details><summary>Ngân hàng khác</summary><div class="app-nh__luoi" id="payAppKhac"></div></details><p class="ghi" id="payAppGhiChu"></p></div>' +
      '<div class="tra__ma" id="payQrBox" role="img"></div><p class="ghi" id="payQrNote"></p>' +
      '<div class="tra__hang"><button type="button" class="nut-nho" id="downloadPayQrBtn">Lưu mã QR</button>' +
      '<button type="button" class="nut-nho" data-lam="chep" data-k="' + soTien + '">Chép số tiền</button>' +
      '<button type="button" class="nut-nho" data-lam="chep" data-k="' + esc(noiDung) + '">Chép nội dung</button></div>' +
      '<button type="button" class="nut-chu" id="payQrGocBtn">Dùng mã gốc</button></div>';
    const dienTra = (soTien, noiDung) =>
      root.ThanhToan.hien({ tong: soTien, noiDung, quayVe: root.location.href }, { formatVND: tien, showToast: bao });

    const oChon = (ten, lam, ds, dang) =>
      '<fieldset class="chon"><legend>' + ten + '</legend><div class="chon__o" role="radiogroup" aria-label="' + ten + '">' +
      ds.map((o) => '<button type="button" role="radio" data-lam="' + lam + '" data-k="' + o.id + '" aria-checked="' + (o.id === dang) + '">' + esc(o.label) + '</button>').join('') +
      '</div></fieldset>';

    const BANG = {
      mon() {
        const it = menu.items.find((x) => x.id === nhap.dong.id);
        const d = nhap.dong;
        return khung(
          tenGon(it),
          '<div class="mon-lon"><img src="' + anh(it.id) + '" alt="" width="112" height="112" /><div><p>' + esc(it.desc) + '</p><strong>' + tien(it.price) + '</strong></div></div>' +
            (d.nhiet ? oChon('Đá hay nóng', 'nhiet', T.temperatures, d.nhiet) : '') +
            (d.ngot ? oChon('Độ ngọt', 'ngot', T.sugarLevels, d.ngot) : '') +
            (d.da ? oChon('Đá', 'da', T.iceLevels, d.da) : '') +
            (d.ngot && T.toppings.length
              ? '<fieldset class="chon"><legend>Thêm topping</legend><div class="chon__o">' +
                T.toppings.map((t) => '<button type="button" data-lam="topping" data-k="' + t.id + '" aria-pressed="' + d.topping.includes(t.id) + '">' + esc(t.name) + ' +' + tien(t.price) + '</button>').join('') +
                '</div></fieldset>'
              : '') +
            '<label class="nhan-o" for="oGhiChu">Dặn thêm cho món này</label><input class="o-chu" id="oGhiChu" maxlength="80" autocomplete="off" placeholder="Ví dụ: ' + (it.isFood ? 'ít cay' : 'đường để riêng') + '" value="' + esc(d.ghiChu) + '" />',
          '<div class="hang-nut">' + demSl('sl', d.sl, '') + nut('luu-mon', (nhap.sua ? 'Lưu' : 'Thêm') + ' · ' + tien(d.sl * xemDong(menu, d).gia)) + '</div>'
        );
      },

      khay() {
        const t = tinhTong(menu, khay);
        const than =
          khay.map((d) => {
            const x = xemDong(menu, d);
            const k = khoaDong(d);
            return '<div class="dong-khay"><button type="button" class="dong-khay__chu" data-lam="sua" data-k="' + esc(k) + '" aria-label="Sửa ' + esc(x.ten) + '"><b>' + esc(x.ten) + '</b>' +
              (x.chon ? '<small>' + esc(x.chon) + '</small>' : '') + '<em>' + tien(x.gia * d.sl) + '</em></button>' + demSl('khay', d.sl, k) + '</div>';
          }).join('') +
          (nhanDon
            ? '<label class="nhan-o" for="oGhiChuDon">Dặn quầy</label><input class="o-chu" id="oGhiChuDon" maxlength="100" autocomplete="off" placeholder="Ví dụ: mang ra cùng lúc" value="' + esc(ghiChuDon) + '" />' +
              oChon('Trả tiền', 'cach-tra', [{ id: 'chuyen-khoan', label: 'Chuyển khoản' }, { id: 'tai-quay', label: 'Trả tại quầy' }], cachTra)
            : '<p class="ghi" style="margin-top:14px">Chạm vào món để đổi độ ngọt, đá hoặc dặn thêm.</p>');
        return khung(
          'Khay của ' + (tenBan(ban) || 'anh chị').replace(/^Bàn/, 'bàn').replace(/^Mang/, 'đơn mang'),
          than,
          hangTong('Tạm tính ' + t.sl + ' món', t.tien) +
            (nhanDon
              ? nut('gui', dangGui ? 'Đang gửi…' : 'Gửi đơn về quầy', '', dangGui ? ' disabled' : '') +
                '<p class="ghi">Bấm gửi là anh chị đồng ý <a href="./dieu-kien-dat-mon.html" target="_blank" rel="noopener">điều kiện đặt món</a>.</p>'
              : nut('phieu', 'Đưa nhân viên xem'))
        );
      },

      phieu() {
        return khung(
          'Đưa nhân viên xem',
          '<p class="phieu__ban">' + esc(tenBan(ban)) + '</p>' + danhSach(khay) + hangTong('Tạm tính', tinhTong(menu, khay).tien),
          nut('goi-xong', 'Nhân viên đã ghi món') + nutChu('ve-khay', 'Sửa lại khay')
        );
      },

      'da-goi'() {
        const t = tinhTong(menu, daGoi);
        return khung(
          'Món đã gọi, ' + tenBan(ban).toLowerCase(),
          danhSach(daGoi) + hangTong('Tạm tính ' + t.sl + ' món', t.tien) + '<p class="ghi" style="margin-top:8px">Số này tính trên máy của anh chị. Nếu lệch, tiệm tính theo bill ở quầy.</p>',
          nut('tra', 'Chuyển khoản ' + tien(t.tien), 'nut--tien') + nut('dong', 'Gọi thêm món', 'nut--phu') + nutChu('xoa-goi', xacNhan === 'xoa-goi' ? 'Bấm lần nữa để xóa' : 'Đã trả tiền xong, xóa danh sách')
        );
      },

      tra() {
        return khung('Chuyển khoản', khungTra(tinhTong(menu, daGoi).tien, noiDungChuyen('', tenBan(ban))), nut('ve-da-goi', 'Quay lại món đã gọi', 'nut--phu'));
      },

      don: () => bangDon(),

      ban() {
        const so = Array.from({ length: 50 }, (_, i) => String(i + 1).padStart(2, '0'));
        return khung(
          'Anh chị đang ngồi bàn nào?',
          '<p class="ghi">Số bàn in trên tấm mã QR.</p><div class="luoi-ban">' +
            so.map((s) => '<button type="button" data-lam="chon-ban" data-k="' + s + '" aria-pressed="' + (s === ban) + '" aria-label="Bàn ' + s + '">' + s + '</button>').join('') + '</div>',
          nut('chon-ban', 'Tôi mua mang về', 'nut--phu', ' data-k="' + MANG_VE + '"')
        );
      },

      wifi() {
        const w = menu.brand.wifi;
        return khung('Wi-Fi của tiệm', '<dl class="wifi"><dt>Tên mạng</dt><dd>' + esc(w.ssid) + '</dd><dt>Mật khẩu</dt><dd>' + esc(w.pass) + '</dd></dl>', nut('chep', 'Chép mật khẩu', '', ' data-k="' + esc(w.pass) + '"'));
      }
    };

    let lanVe = '';
    function veBang(moi) {
      if (!man) return;
      const html = BANG[man]();
      // Chỉ vẽ lại khi có thay đổi, để mã QR không nháy lúc khách đang quét
      if (!moi && html === lanVe) return;
      lanVe = html;
      const than = $('bang').querySelector('.bang__than');
      const cuon = !moi && than ? than.scrollTop : 0;
      const nay = !moi && document.activeElement && document.activeElement.dataset ? { ...document.activeElement.dataset } : null;
      $('phu').classList.toggle('is-day', ['phieu', 'tra', 'don', 'da-goi'].includes(man));
      if (moi) {
        $('bang').style.animation = 'none';
        void $('bang').offsetWidth;
        $('bang').style.animation = '';
      }
      $('bang').innerHTML = html;
      $('phu').hidden = false;
      $('app').inert = true;
      $('bang').querySelector('.bang__than').scrollTop = cuon;
      if (moi) $('bang').focus({ preventScroll: true });
      else if (nay && nay.lam) {
        const lai = [...$('bang').querySelectorAll('[data-lam="' + nay.lam + '"]')].find((x) => (x.dataset.k || '') === (nay.k || ''));
        (lai || $('bang')).focus({ preventScroll: true });
      }
      if (man === 'tra') dienTra(tinhTong(menu, daGoi).tien, noiDungChuyen('', tenBan(ban)));
      if (man === 'don' && $('payQrBox')) {
        const d = donDangXem();
        dienTra(d.tong, d.noiDung);
      }
    }

    // --- Đơn gửi về quầy
    const TEN_TT = { moi: 'chờ quầy nhận', 'dang-lam': 'đang pha chế', xong: 'món đã xong', huy: 'đã hủy' };
    const cfg = menu.datMon || {};
    let api = String(cfg.api || '').replace(/\/$/, '');
    if (/^(localhost|127\.0\.0\.1)$/.test(root.location.hostname)) api = new URLSearchParams(root.location.search).get('api') || api;
    let nhanDon = false;
    let cachTra = 'chuyen-khoan';
    let dangGui = false;
    let maXem = '';
    let don = api ? (doc(KHO.don, 12 * GIO) || []).filter((d) => d && d.ma) : [];
    const conTheo = (d) => d.trangThai !== 'huy' && !(d.trangThai === 'xong' && d.daThu);
    const donDangTheo = () => don.find(conTheo);
    const donDangXem = () => don.find((d) => d.ma === maXem) || donDangTheo() || don[0];

    async function goi(duong, than) {
      const ngat = new AbortController();
      const hen = setTimeout(() => ngat.abort(), 12000);
      try {
        const r = await fetch(api + '/api/' + duong, {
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

    async function hoiQuay() {
      if (!api) return;
      const cu = nhanDon + hetMon.join();
      try {
        const t = await goi('tinh-trang');
        nhanDon = t.nhanDon;
        hetMon = t.nhanDon ? t.hetMon : [];
      } catch (_) {
        nhanDon = false;
        hetMon = [];
      }
      if (cu === nhanDon + hetMon.join()) return;
      veMon();
      if (man === 'khay') veBang();
    }

    async function guiDon() {
      if (dangGui) return;
      if (!ban) return hoiBan('khay');
      const than = {
        ban: tenBan(ban),
        ghiChu: ghiChuDon.trim(),
        cachTra,
        mon: khay.map((d) => ({ id: d.id, sl: d.sl, nhiet: d.nhiet, ngot: d.ngot, da: d.da, topping: d.topping, ghiChu: d.ghiChu })),
        tong: tinhTong(menu, khay).tien
      };
      // Mạng chập chờn, khách bấm lại cùng một khay: dùng lại khóa cũ, quầy chỉ nhận một đơn
      const noiDung = JSON.stringify(than);
      let khoa = doc(KHO.khoa, GIO) || {};
      if (khoa.noiDung !== noiDung) {
        khoa = { noiDung, khoa: Array.from(root.crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, '0')).join('') };
        ghi(KHO.khoa, khoa);
      }
      dangGui = true;
      veBang();
      try {
        const d = await goi('don', { ...than, khoa: khoa.khoa });
        ghi(KHO.khoa, {});
        don = [{ ...d, guiLuc: Date.now() }].concat(don.filter((x) => x.ma !== d.ma)).slice(0, 10);
        ghi(KHO.don, don);
        ghiChuDon = '';
        dangGui = false;
        doiKhay([]);
        maXem = d.ma;
        mo('don');
      } catch (e) {
        dangGui = false;
        bao(e.ma ? e.message : 'Mạng yếu, chưa chắc đơn đã tới quầy. Anh chị bấm gửi lại nhé.');
        if (e.ma) await hoiQuay();
        veBang();
      }
    }

    function bangDon() {
      const d = donDangXem();
      d.noiDung = noiDungChuyen(d.so, d.ban);
      const buoc = { moi: 1, 'dang-lam': 2, xong: 3 }[d.trangThai];
      const cho = d.trangThai === 'moi' && Date.now() - d.guiLuc > 3 * 60 * 1000;
      const nhan =
        d.trangThai === 'huy' ? 'Đơn này đã hủy' + (d.lyDoHuy ? ': ' + d.lyDoHuy : '') + '.'
        : d.trangThai === 'xong' ? 'Món đã xong. Chúc anh chị ngon miệng!'
        : d.trangThai === 'dang-lam' ? 'Quầy đã nhận đơn và đang pha chế.'
        : cho ? 'Quầy chưa bấm nhận đơn. Anh chị gọi nhân viên giúp tiệm nhé.'
        : 'Đơn đã tới quầy, đang chờ nhân viên nhận.';
      let tra = '';
      if (d.daThu) tra = '<div class="hop"><strong>Quầy đã nhận ' + tien(d.tong) + '</strong></div>';
      else if (d.trangThai !== 'huy' && d.cachTra === 'tai-quay')
        tra = '<div class="hop"><strong>Trả ' + tien(d.tong) + ' tại quầy</strong>Anh chị báo đơn số ' + d.so + '.</div>' + nut('doi-ck', 'Chuyển khoản bằng QR', 'nut--phu');
      else if (d.trangThai !== 'huy' && d.baoDaChuyen)
        tra = '<div class="hop"><strong>Đã báo quầy kiểm tiền ' + tien(d.tong) + '</strong>Quầy thấy tiền vào sẽ xác nhận ở đây.</div>' + nutChu('doi-ck', 'Xem lại mã QR');
      else if (d.trangThai !== 'huy') tra = khungTra(d.tong, d.noiDung);
      const khac = don.filter((x) => x === d || conTheo(x));
      const dangTraQr = tra.includes('payQrBox');
      const viecPhu =
        (dangTraQr ? nutChu('doi-quay', 'Đổi sang trả tại quầy') : '') +
        (d.trangThai === 'moi' && !d.daThu && !d.baoDaChuyen ? nutChu('huy', xacNhan === 'huy' ? 'Bấm lần nữa để hủy đơn' : 'Hủy đơn này') : '');
      return khung(
        'Đơn số ' + d.so + ', ' + d.ban.toLowerCase(),
        (khac.length > 1
          ? '<div class="chon__o" style="margin-bottom:14px">' + khac.map((x) => '<button type="button" data-lam="xem-don" data-k="' + esc(x.ma) + '" aria-pressed="' + (x === d) + '">Đơn ' + x.so + '</button>').join('') + '</div>'
          : '') +
          (buoc ? '<ol class="buoc">' + ['Đã gửi', 'Pha chế', 'Xong'].map((t, i) => '<li class="' + (i < buoc ? 'is-qua' : '') + '">' + t + '</li>').join('') + '</ol>' : '') +
          '<p class="loi-nhan" role="status">' + esc(nhan) + '</p>' + tra +
          '<ul class="phieu__mon">' +
          d.mon.map((m) => {
            const c = m.chon.concat(m.ghiChu ? ['“' + m.ghiChu + '”'] : []).join(' · ');
            return '<li><b>' + m.sl + '</b><span>' + esc(m.ten) + (c ? '<small>' + esc(c) + '</small>' : '') + '</span></li>';
          }).join('') + '</ul>' + hangTong('Tổng ' + d.soMon + ' món', d.tong) + (viecPhu ? '<div class="viec-phu">' + viecPhu + '</div>' : ''),
        (dangTraQr ? nut('da-chuyen', 'Tôi đã chuyển khoản', 'nut--tien') : '') +
          nut('dong', 'Gọi thêm món', 'nut--phu')
      );
    }

    function nhanDonMoi(kq) {
      don = don.map((x) => (x.ma === kq.ma ? { ...kq, guiLuc: x.guiLuc } : x));
      ghi(KHO.don, don);
      veDay();
      if (man === 'don') veBang();
    }
    async function lamVoiDon(duong, than) {
      const ma = donDangXem().ma;
      try {
        nhanDonMoi(await goi('don/' + ma + duong, than));
      } catch (e) {
        bao(e.ma ? e.message : 'Mạng yếu, anh chị bấm lại giúp tiệm nhé.');
        if (e.ma) capNhatDon();
      }
    }
    let dangHoi = false;
    async function capNhatDon() {
      if (!api || dangHoi || document.hidden) return;
      dangHoi = true;
      for (const d of don.filter(conTheo)) {
        try {
          nhanDonMoi(await goi('don/' + d.ma));
        } catch (e) {
          if (e.ma !== 404) continue;
          don = don.filter((x) => x.ma !== d.ma);
          ghi(KHO.don, don);
          if (man === 'don') dong();
          veDay();
        }
      }
      dangHoi = false;
      if (man === 'don') veBang(); // để câu "quầy chưa nhận" hiện đúng lúc dù mạng rớt
    }

    // --- Thao tác
    function hoiBan(roi) {
      sauKhiChonBan = roi;
      mo('ban');
    }
    function moMon(id, dongCu) {
      nhap = { dong: dongCu ? { ...dongCu } : chuanDong(menu, { id, sl: 1 }), sua: dongCu ? khoaDong(dongCu) : '' };
      mo('mon');
    }
    async function chep(s) {
      try {
        await navigator.clipboard.writeText(s);
        bao('Đã chép: ' + s);
      } catch (_) {
        bao('Máy không cho chép tự động. Anh chị nhập tay: ' + s);
      }
    }

    const LAM = {
      dong,
      chep,
      nhiet(k) {
        nhap.dong = chuanDong(menu, { ...nhap.dong, nhiet: k });
      },
      ngot(k) {
        nhap.dong.ngot = k;
      },
      da(k) {
        nhap.dong.da = k;
      },
      topping(k) {
        const c = nhap.dong.topping;
        nhap.dong.topping = c.includes(k) ? c.filter((x) => x !== k) : c.concat(k).sort();
      },
      'sl-bot'() {
        nhap.dong.sl = Math.max(1, nhap.dong.sl - 1);
      },
      'sl-them'() {
        nhap.dong.sl = Math.min(50, nhap.dong.sl + 1);
      },
      'luu-mon'() {
        const d = chuanDong(menu, nhap.dong);
        const sua = nhap.sua;
        doiKhay(sua ? suaTrongKhay(khay, sua, d) : themVaoKhay(khay, d), true);
        if (sua) mo('khay');
        else dong();
      },
      sua(k) {
        moMon('', khay.find((d) => khoaDong(d) === k));
      },
      'khay-bot'(k) {
        doiKhay(khay.map((d) => (khoaDong(d) === k ? { ...d, sl: d.sl - 1 } : d)).filter((d) => d.sl > 0));
        if (!khay.length) dong();
      },
      'khay-them'(k) {
        doiKhay(khay.map((d) => (khoaDong(d) === k ? { ...d, sl: Math.min(50, d.sl + 1) } : d)));
      },
      've-khay': () => mo('khay'),
      phieu: () => (ban ? mo('phieu') : hoiBan('phieu')),
      'goi-xong'() {
        daGoi = khay.reduce(themVaoKhay, daGoi);
        luuGoi();
        doiKhay([]);
        mo('da-goi');
      },
      tra: () => mo('tra'),
      've-da-goi': () => mo('da-goi'),
      'xoa-goi'() {
        if (xacNhan !== 'xoa-goi') return void (xacNhan = 'xoa-goi');
        daGoi = [];
        luuGoi();
        dong();
      },
      'chon-ban'(k) {
        ban = k;
        ghi(KHO.ban, ban);
        const u = new URL(root.location.href);
        u.searchParams.delete('t');
        u.searchParams.set('b', ban);
        history.replaceState(history.state, '', u);
        veBan();
        const roi = sauKhiChonBan;
        sauKhiChonBan = '';
        if (roi) mo(roi);
        else dong();
      },
      'cach-tra'(k) {
        cachTra = k;
      },
      gui: guiDon,
      'xem-don'(k) {
        maXem = k;
      },
      'doi-ck': () => lamVoiDon('/thanh-toan', { cachTra: 'chuyen-khoan' }),
      'doi-quay': () => lamVoiDon('/thanh-toan', { cachTra: 'tai-quay' }),
      'da-chuyen': () => lamVoiDon('/thanh-toan', { cachTra: 'chuyen-khoan', daChuyen: true }),
      huy() {
        if (xacNhan !== 'huy') return void (xacNhan = 'huy');
        xacNhan = '';
        lamVoiDon('/huy', {});
      }
    };

    $('phu').addEventListener('click', (e) => {
      if (e.target === $('phu')) return dong();
      const n = e.target.closest('[data-lam]');
      if (!n) return;
      const lam = n.dataset.lam;
      if (lam !== xacNhan) xacNhan = '';
      const truocDo = man;
      LAM[lam](n.dataset.k);
      if (man && man === truocDo) veBang();
    });
    // Ghi chú: cập nhật dữ liệu nhưng không vẽ lại, tránh mất con trỏ khi đang gõ
    $('phu').addEventListener('input', (e) => {
      if (e.target.id === 'oGhiChu') nhap.dong.ghiChu = e.target.value;
      if (e.target.id === 'oGhiChuDon') ghiChuDon = e.target.value;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && man) dong();
      if (e.key !== 'Tab' || !man) return;
      const ds = [...$('bang').querySelectorAll('button, a[href], input, summary')].filter((x) => x.offsetParent && !x.disabled);
      const dich = e.shiftKey ? ds[ds.length - 1] : ds[0];
      const mep = e.shiftKey ? ds[0] : ds[ds.length - 1];
      if (dich && (document.activeElement === mep || document.activeElement === $('bang'))) {
        e.preventDefault();
        dich.focus();
      }
    });

    $('mon').addEventListener('click', (e) => {
      const them = e.target.closest('[data-them]');
      const xem = e.target.closest('[data-mo]');
      if (xem) return moMon(xem.dataset.mo);
      if (!them) return;
      const it = menu.items.find((x) => x.id === them.dataset.them);
      if (it.hasTempOption) return moMon(it.id); // đá hay nóng phải để khách chọn
      doiKhay(themVaoKhay(khay, chuanDong(menu, { id: it.id, sl: 1 })), true);
      const lai = $('mon').querySelector('[data-them="' + it.id + '"]');
      if (lai) lai.focus({ preventScroll: true });
    });
    $('nhom').addEventListener('click', (e) => {
      const b = e.target.closest('[data-toi]');
      if (!b) return;
      const s = $('mon').querySelector('[data-nhom="' + b.dataset.toi + '"]');
      khoaDanhDau = Date.now() + 400;
      $('mon').scrollTop = s.offsetTop - $('mon').offsetTop;
      danhDau(b.dataset.toi);
    });
    $('mon').addEventListener('scroll', () => danhDau(), { passive: true });
    $('day').addEventListener('click', (e) => {
      const b = e.target.closest('[data-man]');
      if (!b) return;
      if (b.dataset.man === 'don') maXem = donDangTheo().ma;
      mo(b.dataset.man);
    });
    $('nutBan').addEventListener('click', () => hoiBan(''));
    $('nutWifi').addEventListener('click', () => mo('wifi'));
    function batTim(bat) {
      $('khungTim').hidden = !bat;
      $('nutTim').setAttribute('aria-expanded', String(bat));
      $('oTim').value = '';
      $('mon').scrollTop = 0;
      veMon();
      danhDau();
      (bat ? $('oTim') : $('nutTim')).focus();
    }
    $('nutTim').addEventListener('click', () => batTim(true));
    $('dongTim').addEventListener('click', () => batTim(false));
    $('oTim').addEventListener('input', () => {
      $('mon').scrollTop = 0;
      veMon();
    });
    $('khungTim').addEventListener('submit', (e) => {
      e.preventDefault();
      $('oTim').blur();
    });

    // --- Mở trang
    if (ban) ghi(KHO.ban, ban);
    if (history.state && history.state.man) history.replaceState(null, '');
    veBan();
    veMon();
    veNhom();
    veDay();
    if (api) {
      hoiQuay();
      capNhatDon();
      setInterval(capNhatDon, 6000);
      setInterval(() => document.hidden || hoiQuay(), 45000);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        capNhatDon();
        hoiQuay();
      });
    }
  }

  return { chay, docBan, tenBan, chuanDong, khoaDong, themVaoKhay, suaTrongKhay, xemDong, tinhTong, timMon, noiDungChuyen, tien };
});
