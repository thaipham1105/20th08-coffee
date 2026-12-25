/**
 * ỨNG DỤNG WEBSITE & THỰC ĐƠN QR ONLINE — 20th08 COFFEE
 */
(function (root, factory) {
  const logic = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = logic;
  }
  if (root) {
    root.CafeApp = logic;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  const STORAGE_KEY = '20th08_order_tray_v1';
  const TABLE_STORAGE_KEY = '20th08_table_name_v1';
  const GUIDE_DISMISSED_KEY = '20th08_guide_dismissed_v1';

  // Icon SVG nét mảnh đồng bộ với tách cà phê trên Logo 20th08
  const CATEGORY_SVGS = {
    all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    featured:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.9L12 3Z" stroke-linejoin="round"/></svg>',
    under30:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    coffee:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 10h12v4a6 6 0 0 1-12 0v-4Z"/><path d="M16 11h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3c0 1.5 1.5 2 1.5 3.5M12 3c0 1.5 1.5 2 1.5 3.5" stroke-linecap="round"/></svg>',
    latte:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 9h11v5a5.5 5.5 0 0 1-11 0V9Z"/><path d="M16 10.5h2a2 2 0 0 1 0 4h-2"/><path d="M8.5 12.5c1-1.2 2-.4 2 .7 0-1.1 1-1.9 2-.7.8.9-.3 2.2-2 3.2-1.7-1-2.8-2.3-2-3.2Z"/><path d="M4 20h13" stroke-linecap="round"/></svg>',
    tea:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M19 4c-7 0-13 4.5-13 12 0 1.5.4 2.8 1 4 7.5 0 12-6 12-16Z" stroke-linejoin="round"/><path d="M6 20c3-4.5 7-8.5 12-11" stroke-linecap="round"/></svg>',
    milktea:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m7 8 1.2 12h7.6L17 8H7Z" stroke-linejoin="round"/><path d="M6 8h12M13 3l-1.5 5" stroke-linecap="round"/><circle cx="10" cy="17" r="1" fill="currentColor"/><circle cx="13.5" cy="17.2" r="1" fill="currentColor"/><circle cx="11.8" cy="14.8" r="1" fill="currentColor"/></svg>',
    yaourt:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 11h16a8 8 0 0 1-16 0Z"/><path d="M7 11c.5-2.5 2.5-3.5 5-3.5s4.5 1 5 3.5"/><path d="m15 5 3-2" stroke-linecap="round"/></svg>',
    juice:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="13" r="7"/><path d="M12 6v14M5 13h14M7.2 8.2l9.6 9.6M16.8 8.2l-9.6 9.6"/><path d="M12 6c0-2 1.5-3 3.5-3" stroke-linecap="round"/></svg>',
    snack:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><ellipse cx="12" cy="14" rx="8.5" ry="5"/><path d="M7 13.5c1.5-1.5 3.5-1.5 5 0s3.5 1.5 5 0" stroke-linecap="round"/></svg>'
  };

  function normalizeVietnamese(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatVND(amount) {
    const n = Math.round(Number(amount) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getRitualForHour(rituals, hourFloat) {
    const list = Array.isArray(rituals) ? rituals : [];
    if (list.length === 0) return null;
    const h = Number.isFinite(hourFloat) ? hourFloat : 9;
    if (h < 5) {
      return list[list.length - 1];
    }
    for (const r of list) {
      if (h >= r.fromHour && h < r.toHour) return r;
    }
    return list[0];
  }

  function filterMenuItems(items, filterId, query, moodFilters) {
    const q = normalizeVietnamese(query);
    const moods =
      moodFilters || (root && root.CAFE_DATA && root.CAFE_DATA.moodFilters) || [];
    const activeMood =
      filterId && String(filterId).startsWith('mood-')
        ? moods.find((m) => m.id === filterId)
        : null;

    return items.filter(function (item) {
      let passCategory = true;
      if (activeMood) {
        passCategory = Array.isArray(activeMood.itemIds) && activeMood.itemIds.includes(item.id);
      } else if (filterId === 'featured') {
        passCategory = Boolean(item.featured);
      } else if (filterId === 'under30') {
        passCategory = item.price <= 30000;
      } else if (filterId && filterId !== 'all') {
        passCategory = item.categoryId === filterId;
      }
      if (!passCategory) return false;
      if (!q) return true;
      const haystack = normalizeVietnamese(item.name + ' ' + (item.desc || '') + ' ' + (item.badge || ''));
      return haystack.includes(q);
    });
  }

  function makeCartKey(itemId, options) {
    const opt = options || {};
    const toppings = Array.isArray(opt.toppings) ? opt.toppings.slice().sort().join(',') : '';
    return [
      itemId,
      opt.temp || '',
      opt.sugar || '',
      opt.ice || '',
      toppings,
      normalizeVietnamese(opt.note || '')
    ].join('|');
  }

  function calculateCartTotals(cart) {
    let count = 0;
    let total = 0;
    for (const entry of cart) {
      const qty = Math.max(0, Number(entry.qty) || 0);
      const unit = Number(entry.unitPrice) || 0;
      count += qty;
      total += qty * unit;
    }
    return { count, total };
  }

  function buildQrMenuUrl(baseUrl, tableName) {
    const defaultUrl =
      (root && root.CAFE_DATA && root.CAFE_DATA.brand && root.CAFE_DATA.brand.siteUrl) ||
      'https://20th08.vn/';
    let cleanBase = String(baseUrl || '').trim();
    if (!cleanBase) {
      cleanBase = defaultUrl;
    }
    const cleanTable = tableName && String(tableName).trim() ? String(tableName).trim() : '';
    try {
      const u = new URL(cleanBase);
      u.searchParams.delete('mode');
      u.searchParams.delete('m');
      u.searchParams.delete('table');
      u.searchParams.delete('t');
      u.hash = '';
      if (cleanTable) {
        u.searchParams.set('t', cleanTable);
      } else {
        u.searchParams.set('mode', 'menu');
      }
      return u.toString();
    } catch (_) {
      const sep = cleanBase.includes('?') ? '&' : '?';
      return cleanTable
        ? cleanBase + sep + 't=' + encodeURIComponent(cleanTable)
        : cleanBase + sep + 'mode=menu';
    }
  }

  function formatOptionSummary(entry) {
    const parts = [];
    if (entry.tempLabel) parts.push(entry.tempLabel);
    if (entry.sugarLabel && entry.sugarId !== 'vua') parts.push(entry.sugarLabel);
    if (entry.iceLabel && entry.iceId !== 'da-vua' && entry.tempId !== 'nong') parts.push(entry.iceLabel);
    if (Array.isArray(entry.toppingNames) && entry.toppingNames.length > 0) {
      parts.push('+ ' + entry.toppingNames.join(', '));
    }
    if (entry.note) parts.push('"' + entry.note + '"');
    return parts.join(' · ');
  }

  function formatPhone(phone) {
    return String(phone || '').replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3');
  }

  function buildOrderSummaryText(cart, tableName, generalNote) {
    const totals = calculateCartTotals(cart);
    const headerPos = tableName && tableName.trim() ? tableName.trim() : 'Khách tại quán';
    const lines = [
      '🌿 ĐƠN GỌI MÓN — 20th08 COFFEE',
      '📍 Vị trí: ' + headerPos,
      '------------------------'
    ];
    cart.forEach(function (entry, idx) {
      const optStr = formatOptionSummary(entry);
      lines.push(
        idx +
          1 +
          '. ' +
          entry.qty +
          'x ' +
          entry.name +
          ' (' +
          formatVND(entry.qty * entry.unitPrice) +
          ')' +
          (optStr ? '\n   ↳ ' + optStr : '')
      );
    });
    if (generalNote && generalNote.trim()) {
      lines.push('📝 Ghi chú: ' + generalNote.trim());
    }
    lines.push('------------------------');
    lines.push('Tổng cộng (' + totals.count + ' món): ' + formatVND(totals.total));
    return lines.join('\n');
  }

  // =========================================================================
  // KHỞI ĐỘNG GIAO DIỆN TRONG TRÌNH DUYỆT
  // =========================================================================
  function initBrowserApp() {
    if (typeof document === 'undefined' || !root.CAFE_DATA) return;
    const DATA = root.CAFE_DATA;
    const QR = root.QRGen;

    const state = {
      activeFilter: 'all',
      searchQuery: '',
      cart: loadCart(),
      tableName: loadTableName(),
      generalNote: '',
      customizingItem: null,
      customState: null,
      lastAddedItemId: '',
      lastPaymentRawAmount: 0,
      lastPaymentTransferNote: 'THANH TOAN 20TH08',
      soldOut: []
    };
    let cartListener = null;

    function loadCart() {
      try {
        const raw = root.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) return [];
        // Khay lưu từ lần ghé trước: bỏ món đã ngưng bán và tính lại theo giá hiện tại
        return parsed.filter(function (x) {
          const item = x && x.qty > 0 && DATA.items.find((i) => i.id === x.itemId);
          if (!item) return false;
          const toppings = DATA.customizeOptions.toppings.filter((t) => (x.toppingIds || []).includes(t.id));
          x.unitPrice = item.price + toppings.reduce((sum, t) => sum + (Number(t.price) || 0), 0);
          return true;
        });
      } catch (_) {
        return [];
      }
    }

    function saveCart() {
      try {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
      } catch (_) {}
    }

    function loadTableName() {
      try {
        return root.localStorage.getItem(TABLE_STORAGE_KEY) || '';
      } catch (_) {
        return '';
      }
    }

    function saveTableName(val) {
      state.tableName = val;
      try {
        root.localStorage.setItem(TABLE_STORAGE_KEY, val);
      } catch (_) {}
    }

    // Toast
    let toastTimer = null;
    function showToast(message) {
      const el = document.getElementById('toastMsg');
      if (!el) return;
      el.textContent = message;
      el.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        el.hidden = true;
      }, 2600);
    }

    function copyText(text, successMsg) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () {
            showToast(successMsg);
          },
          function () {
            fallbackCopy(text, successMsg);
          }
        );
      } else {
        fallbackCopy(text, successMsg);
      }
    }

    function fallbackCopy(text, successMsg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
      } catch (_) {
        showToast('Mật khẩu Wi-Fi: ' + DATA.brand.wifi.pass);
      }
      document.body.removeChild(ta);
    }

    // Gắn SĐT, Zalo, chỉ đường, đánh giá từ menu-data.js vào mọi nút có data-link
    function applyContactLinks() {
      const brand = DATA.brand;
      const urls = {
        phone: brand.phone ? 'tel:' + brand.phone : '',
        zalo: brand.zalo ? 'https://zalo.me/' + brand.zalo : '',
        maps: brand.links.googleMaps,
        directions: brand.links.directions,
        review: brand.links.review
      };
      document.querySelectorAll('[data-link]').forEach(function (el) {
        const url = urls[el.getAttribute('data-link')];
        if (url) el.setAttribute('href', url);
        else el.hidden = true;
      });
      document.querySelectorAll('[data-phone-text]').forEach(function (el) {
        el.textContent = formatPhone(brand.phone);
      });
    }

    // Trạng thái giờ mở cửa theo giờ thực tế
    function updateOpenStatus() {
      const pill = document.getElementById('openStatusPill');
      const txt = document.getElementById('openStatusText');
      if (!pill || !txt) return;
      const now = new Date();
      const hourFloat = now.getHours() + now.getMinutes() / 60;
      const isOpen = hourFloat >= DATA.brand.openHour && hourFloat <= DATA.brand.closeHour;
      if (isOpen) {
        pill.classList.remove('is-closed');
        txt.textContent = 'Đang mở cửa · ' + DATA.brand.hours;
      } else {
        pill.classList.add('is-closed');
        txt.textContent = 'Tiệm mở cửa ' + DATA.brand.hours;
      }
    }

    // Nhận diện tham số URL (?t=Bàn 01 hoặc ?mode=menu&table=Bàn 01)
    function applyUrlParams() {
      const params = new URLSearchParams(root.location.search || '');
      const rawMode = params.get('mode');
      const mode = rawMode || (params.get('m') === '1' ? 'menu' : '');
      const table = params.get('table') || params.get('t');
      const banner = document.getElementById('tableQrBanner');
      const bannerLabel = document.getElementById('bannerTableLabel');
      const tableInput = document.getElementById('orderTableInput');

      if (table && table.trim()) {
        saveTableName(table.trim());
      }
      if (tableInput) {
        tableInput.value = state.tableName;
      }

      const isTableScan = mode === 'menu' || Boolean(table && table.trim());
      if (isTableScan) {
        if (banner) banner.hidden = false;
        if (bannerLabel) {
          bannerLabel.textContent = state.tableName ? 'tại ' + state.tableName : 'tại bàn';
        }
      }
      if (isTableScan && rawMode !== 'full') {
        document.body.classList.add('qr-compact-mode');
      }
    }

    // Dải hướng dẫn 3 bước kiểu Duolingo
    function initQuickGuide() {
      const bar = document.getElementById('quickGuideBar');
      const btn = document.getElementById('dismissGuideBtn');
      if (!bar) return;
      try {
        if (root.localStorage.getItem(GUIDE_DISMISSED_KEY) === '1') {
          bar.hidden = true;
        }
      } catch (_) {}
      if (btn) {
        btn.addEventListener('click', function () {
          bar.hidden = true;
          try {
            root.localStorage.setItem(GUIDE_DISMISSED_KEY, '1');
          } catch (_) {}
        });
      }
    }

    // Gợi ý theo khung giờ thực tế tại vườn (cảm hứng Aesop)
    function renderTimeRitual() {
      const box = document.getElementById('timeRitualBox');
      if (!box || !Array.isArray(DATA.timeRituals)) return;
      const now = new Date();
      const hourFloat = now.getHours() + now.getMinutes() / 60;
      const ritual = getRitualForHour(DATA.timeRituals, hourFloat);
      if (!ritual) {
        box.hidden = true;
        return;
      }
      const picks = (ritual.itemIds || [])
        .map((id) => DATA.items.find((x) => x.id === id))
        .filter(Boolean);

      const picksHtml = picks
        .map(function (item) {
          const inQty = countItemInCart(item.id);
          return (
            '<div class="ritual-pick">' +
            '<button type="button" class="ritual-pick__media" data-action="customize" data-id="' +
            escapeHtml(item.id) +
            '" aria-label="Xem ' +
            escapeHtml(item.name) +
            '">' +
            '<img src="./assets/images/menu/' +
            encodeURIComponent(item.id) +
            '.webp" alt="' +
            escapeHtml(item.name) +
            '" width="64" height="64" loading="lazy" decoding="async" />' +
            '</button>' +
            '<div class="ritual-pick__body" data-action="customize" data-id="' +
            escapeHtml(item.id) +
            '">' +
            '<strong>' +
            escapeHtml(item.name.replace(/\s*đá\s*\/\s*nóng/i, '')) +
            '</strong>' +
            '<span>' +
            formatVND(item.price) +
            '</span>' +
            '</div>' +
            '<button type="button" class="ritual-pick__add' +
            (inQty > 0 ? ' is-in-cart' : '') +
            '" data-action="quick-add" data-id="' +
            escapeHtml(item.id) +
            '" aria-label="Thêm ' +
            escapeHtml(item.name) +
            '">' +
            (inQty > 0 ? '+' + inQty : '+') +
            '</button>' +
            '</div>'
          );
        })
        .join('');

      box.innerHTML =
        '<div class="ritual-spotlight__intro">' +
        '<span class="ritual-spotlight__badge">' +
        escapeHtml(ritual.badge) +
        '</span>' +
        '<h3>' +
        escapeHtml(ritual.title) +
        '</h3>' +
        '<p>' +
        escapeHtml(ritual.desc) +
        '</p>' +
        '</div>' +
        '<div class="ritual-spotlight__picks">' +
        picksHtml +
        '</div>';
    }

    // Bộ lọc theo Gu & Tâm trạng (cảm hứng Airbnb)
    function renderMoodRail() {
      const rail = document.getElementById('moodFilterRail');
      if (!rail || !Array.isArray(DATA.moodFilters)) return;
      const chipsHtml = DATA.moodFilters
        .map(function (m) {
          const active = state.activeFilter === m.id ? ' is-active' : '';
          return (
            '<button type="button" class="mood-chip' +
            active +
            '" data-mood="' +
            escapeHtml(m.id) +
            '" aria-pressed="' +
            (state.activeFilter === m.id ? 'true' : 'false') +
            '">' +
            '<span class="mood-chip__icon" aria-hidden="true">' +
            escapeHtml(m.icon) +
            '</span>' +
            '<span>' +
            escapeHtml(m.name) +
            '</span>' +
            '</button>'
          );
        })
        .join('');

      rail.innerHTML =
        '<span class="mood-rail__label">Chọn theo gu:</span>' + chipsHtml;
    }

    // Render Category Pills
    function renderCategoryRail() {
      const rail = document.getElementById('categoryRail');
      if (!rail) return;

      const pills = [
        { id: 'all', name: 'Tất cả', count: DATA.items.length, icon: CATEGORY_SVGS.all },
        {
          id: 'featured',
          name: 'Món tủ nên thử',
          count: DATA.items.filter((i) => i.featured).length,
          icon: CATEGORY_SVGS.featured
        },
        {
          id: 'under30',
          name: 'Từ 15k – 30k',
          count: DATA.items.filter((i) => i.price <= 30000).length,
          icon: CATEGORY_SVGS.under30
        }
      ];

      DATA.categories.forEach(function (cat) {
        const cnt = DATA.items.filter((i) => i.categoryId === cat.id).length;
        pills.push({
          id: cat.id,
          name: cat.name,
          count: cnt,
          icon: CATEGORY_SVGS[cat.icon] || CATEGORY_SVGS.coffee
        });
      });

      rail.innerHTML = pills
        .map(function (p) {
          const active = state.activeFilter === p.id ? ' is-active' : '';
          return (
            '<button type="button" role="tab" aria-selected="' +
            (state.activeFilter === p.id ? 'true' : 'false') +
            '" class="cat-pill' +
            active +
            '" data-filter="' +
            escapeHtml(p.id) +
            '">' +
            p.icon +
            '<span>' +
            escapeHtml(p.name) +
            '</span>' +
            '<span class="cat-pill__count">(' +
            p.count +
            ')</span>' +
            '</button>'
          );
        })
        .join('');
    }

    function countItemInCart(itemId) {
      let sum = 0;
      for (const entry of state.cart) {
        if (entry.itemId === itemId) sum += entry.qty;
      }
      return sum;
    }

    // Render Menu Cards
    function renderMenu() {
      const container = document.getElementById('menuContainer');
      if (!container) return;

      const filtered = filterMenuItems(DATA.items, state.activeFilter, state.searchQuery);
      if (filtered.length === 0) {
        container.innerHTML =
          '<div class="empty-state">' +
          '<h3>Không tìm thấy món phù hợp</h3>' +
          '<p>Anh chị thử xóa từ khóa hoặc chuyển sang nhóm "Tất cả" để xem trọn thực đơn 33 món của tiệm nhé.</p>' +
          '<button type="button" class="btn btn--outline btn--compact" id="resetFilterBtn">Xem tất cả thực đơn</button>' +
          '</div>';
        const resetBtn = document.getElementById('resetFilterBtn');
        if (resetBtn) {
          resetBtn.addEventListener('click', function () {
            state.activeFilter = 'all';
            state.searchQuery = '';
            const input = document.getElementById('menuSearchInput');
            const clearBtn = document.getElementById('clearSearchBtn');
            if (input) input.value = '';
            if (clearBtn) clearBtn.hidden = true;
            renderMoodRail();
            renderCategoryRail();
            renderMenu();
          });
        }
        return;
      }

      // Nhóm theo category để giữ bố cục dễ đọc
      const groupsHtml = DATA.categories
        .map(function (cat) {
          const catItems = filtered.filter((i) => i.categoryId === cat.id);
          if (catItems.length === 0) return '';
          const iconSvg = CATEGORY_SVGS[cat.icon] || CATEGORY_SVGS.coffee;

          const cardsHtml = catItems
            .map(function (item) {
              const inCartQty = countItemInCart(item.id);
              const justAdded = state.lastAddedItemId === item.id ? ' is-just-added' : '';
              const badgeHtml = item.badge
                ? '<span class="item-badge">★ ' + escapeHtml(item.badge) + '</span>'
                : '';
              const customizeLabel = item.hasTempOption
                ? 'Chọn Đá / Nóng · Ghi chú'
                : item.isFood || item.noSugarIce
                ? 'Ghi chú thêm'
                : 'Tùy chỉnh ngọt / đá';

              const actionControlHtml = state.soldOut.includes(item.id)
                ? '<span class="item-soldout">Tạm hết</span>'
                : inCartQty > 0
                  ? '<div class="card-inline-stepper" role="group" aria-label="Số lượng ' +
                    escapeHtml(item.name) +
                    '">' +
                    '<button type="button" class="card-inline-stepper__btn" data-action="quick-dec" data-id="' +
                    escapeHtml(item.id) +
                    '" aria-label="Giảm ' +
                    escapeHtml(item.name) +
                    '">&minus;</button>' +
                    '<span class="card-inline-stepper__val">' +
                    inCartQty +
                    '</span>' +
                    '<button type="button" class="card-inline-stepper__btn card-inline-stepper__btn--plus" data-action="quick-add" data-id="' +
                    escapeHtml(item.id) +
                    '" aria-label="Thêm ' +
                    escapeHtml(item.name) +
                    '">+</button>' +
                    '</div>'
                  : '<button type="button" class="btn-quick-add" data-action="quick-add" data-id="' +
                    escapeHtml(item.id) +
                    '" aria-label="Thêm nhanh ' +
                    escapeHtml(item.name) +
                    '">+</button>';

              return (
                '<article class="menu-card' +
                (item.featured ? ' is-featured' : '') +
                (inCartQty > 0 ? ' has-in-cart' : '') +
                justAdded +
                '" data-item-id="' +
                escapeHtml(item.id) +
                '">' +
                '<div class="menu-card__top">' +
                '<button type="button" class="menu-card__photo-btn" data-action="customize" data-id="' +
                escapeHtml(item.id) +
                '" aria-label="Tùy chỉnh ' +
                escapeHtml(item.name) +
                '">' +
                '<img class="menu-card__photo" src="./assets/images/menu/' +
                encodeURIComponent(item.id) +
                '.webp" alt="' +
                escapeHtml(item.name) +
                '" width="112" height="112" loading="lazy" decoding="async">' +
                '</button>' +
                '<div class="menu-card__info">' +
                '<div class="menu-card__head-row">' +
                '<h4 class="menu-card__name" data-action="customize" data-id="' +
                escapeHtml(item.id) +
                '">' +
                escapeHtml(item.name) +
                '</h4>' +
                '<span class="menu-card__price">' +
                formatVND(item.price) +
                '</span>' +
                '</div>' +
                (badgeHtml ? '<div class="menu-card__badge-row">' + badgeHtml + '</div>' : '') +
                '<p class="menu-card__desc">' +
                escapeHtml(item.desc || '') +
                '</p>' +
                '</div>' +
                '</div>' +
                '<div class="menu-card__bottom">' +
                '<button type="button" class="btn-customize" data-action="customize" data-id="' +
                escapeHtml(item.id) +
                '">' +
                customizeLabel +
                '</button>' +
                '<div class="menu-card__actions">' +
                actionControlHtml +
                '</div>' +
                '</div>' +
                '</article>'
              );
            })
            .join('');

          return (
            '<div class="menu-group" data-group="' +
            escapeHtml(cat.id) +
            '">' +
            '<div class="menu-group__header">' +
            '<div class="menu-group__icon">' +
            iconSvg +
            '</div>' +
            '<div class="menu-group__title-wrap">' +
            '<h3>' +
            escapeHtml(cat.name) +
            '</h3>' +
            '<p>' +
            escapeHtml(cat.description) +
            '</p>' +
            '</div>' +
            '</div>' +
            '<div class="menu-grid">' +
            cardsHtml +
            '</div>' +
            '</div>'
          );
        })
        .filter(Boolean)
        .join('');

      container.innerHTML = groupsHtml;
    }

    // Thêm món vào khay
    function addItemToCart(item, customOpts, qtyToAdd) {
      if (state.soldOut.includes(item.id)) {
        showToast('Món này tạm hết, anh chị chọn món khác giúp tiệm nhé');
        return;
      }
      const opts = customOpts || {};
      const tempId = item.hasTempOption ? opts.tempId || 'da' : '';
      const tempObj = DATA.customizeOptions.temperatures.find((t) => t.id === tempId);
      const sugarId = item.isFood || item.noSugarIce ? '' : opts.sugarId || 'vua';
      const sugarObj = DATA.customizeOptions.sugarLevels.find((s) => s.id === sugarId);
      const iceId =
        item.isFood || item.noSugarIce || tempId === 'nong' ? '' : opts.iceId || 'da-vua';
      const iceObj = DATA.customizeOptions.iceLevels.find((ic) => ic.id === iceId);

      const selectedToppings = Array.isArray(opts.toppingIds) ? opts.toppingIds : [];
      let toppingExtra = 0;
      const toppingNames = [];
      selectedToppings.forEach(function (tid) {
        const found = DATA.customizeOptions.toppings.find((tp) => tp.id === tid);
        if (found) {
          toppingExtra += Number(found.price) || 0;
          toppingNames.push(found.name);
        }
      });

      const note = String(opts.note || '').trim();
      const key = makeCartKey(item.id, {
        temp: tempId,
        sugar: sugarId,
        ice: iceId,
        toppings: selectedToppings,
        note: note
      });

      const qty = Math.max(1, Number(qtyToAdd) || 1);
      const existing = state.cart.find((c) => c.key === key);
      if (existing) {
        existing.qty += qty;
      } else {
        let displayName = item.name;
        if (item.hasTempOption) {
          displayName = item.name.replace(/\s*đá\s*\/\s*nóng/i, '').trim();
        }
        state.cart.push({
          key: key,
          itemId: item.id,
          name: displayName,
          unitPrice: item.price + toppingExtra,
          qty: qty,
          tempId: tempId,
          tempLabel: tempObj ? tempObj.label : '',
          sugarId: sugarId,
          sugarLabel: sugarObj ? sugarObj.label : '',
          iceId: iceId,
          iceLabel: iceObj ? iceObj.label : '',
          toppingIds: selectedToppings.slice(),
          toppingNames: toppingNames,
          note: note
        });
      }

      state.lastAddedItemId = item.id;
      saveCart();
      updateCartUI(true);
      renderTimeRitual();
      renderMenu();
      setTimeout(function () {
        if (state.lastAddedItemId === item.id) {
          state.lastAddedItemId = '';
        }
      }, 650);
      showToast('Đã thêm ' + qty + ' ' + item.name.replace(/\s*\/\s*nóng/i, '') + ' vào khay');
    }

    function decrementItemFromCart(itemId) {
      for (let i = state.cart.length - 1; i >= 0; i--) {
        if (state.cart[i].itemId === itemId) {
          state.cart[i].qty -= 1;
          if (state.cart[i].qty <= 0) {
            state.cart.splice(i, 1);
          }
          saveCart();
          updateCartUI(true);
          renderTimeRitual();
          renderMenu();
          return;
        }
      }
    }

    function clearCart() {
      state.cart = [];
      state.generalNote = '';
      saveCart();
      updateCartUI();
      renderTimeRitual();
      renderOrderDrawer();
      renderMenu();
    }

    function triggerBump(el) {
      if (!el) return;
      el.classList.remove('is-bumping');
      void el.offsetWidth;
      el.classList.add('is-bumping');
    }

    function updateCartUI(animate) {
      const totals = calculateCartTotals(state.cart);
      const headerCount = document.getElementById('headerCartCount');
      const floatingBar = document.getElementById('floatingOrderBar');
      const floatingCount = document.getElementById('floatingCartCount');
      const floatingTotal = document.getElementById('floatingCartTotal');

      if (headerCount) headerCount.textContent = String(totals.count);
      if (floatingBar) floatingBar.hidden = totals.count === 0;
      if (floatingCount) floatingCount.textContent = totals.count + ' món';
      if (floatingTotal) floatingTotal.textContent = formatVND(totals.total);
      if (animate) {
        triggerBump(headerCount);
        triggerBump(floatingCount);
      }
      if (cartListener) cartListener();
    }

    // Modal tùy chỉnh món
    function openCustomizeModal(itemId) {
      const item = DATA.items.find((i) => i.id === itemId);
      if (!item) return;
      const cat = DATA.categories.find((c) => c.id === item.categoryId);

      state.customizingItem = item;
      state.customState = {
        tempId: 'da',
        sugarId: 'vua',
        iceId: 'da-vua',
        toppingIds: [],
        note: '',
        qty: 1
      };

      document.getElementById('customizeItemCategory').textContent = cat ? cat.name : '';
      document.getElementById('customizeItemTitle').textContent = item.name;
      document.getElementById('customizeItemPrice').textContent = formatVND(item.price);
      const photoEl = document.getElementById('customizeItemPhoto');
      if (photoEl) {
        photoEl.src = './assets/images/menu/' + encodeURIComponent(item.id) + '.webp';
        photoEl.alt = item.name;
      }
      const tasteBox = document.getElementById('customizeTasteTags');
      if (tasteBox) {
        const notes =
          item.tasteNotes ||
          (DATA.categoryTasteNotes && DATA.categoryTasteNotes[item.categoryId]) ||
          [];
        tasteBox.innerHTML = notes
          .map((n) => '<span class="taste-tag">' + escapeHtml(n) + '</span>')
          .join('');
      }
      document.getElementById('customNoteInput').value = '';
      document.getElementById('customQtyValue').textContent = '1';

      const toastEl = document.getElementById('toastMsg');
      if (toastEl) toastEl.hidden = true;
      renderCustomizeChoices();
      document.getElementById('customizeModal').hidden = false;
    }

    function renderCustomizeChoices() {
      const item = state.customizingItem;
      const cs = state.customState;
      if (!item || !cs) return;

      const tempGroup = document.getElementById('tempOptionGroup');
      const sugarGroup = document.getElementById('sugarOptionGroup');
      const iceGroup = document.getElementById('iceOptionGroup');
      const toppingGroup = document.getElementById('toppingOptionGroup');

      tempGroup.hidden = !item.hasTempOption;
      if (item.hasTempOption) {
        document.getElementById('tempChoices').innerHTML = DATA.customizeOptions.temperatures
          .map(function (t) {
            return (
              '<button type="button" class="choice-pill' +
              (cs.tempId === t.id ? ' is-selected' : '') +
              '" data-opt-type="temp" data-opt-id="' +
              t.id +
              '">' +
              escapeHtml(t.label) +
              '</button>'
            );
          })
          .join('');
      }

      const hideDrinkAdjust = Boolean(item.isFood || item.noSugarIce);
      sugarGroup.hidden = hideDrinkAdjust;
      iceGroup.hidden = hideDrinkAdjust || cs.tempId === 'nong';

      if (!hideDrinkAdjust) {
        document.getElementById('sugarChoices').innerHTML = DATA.customizeOptions.sugarLevels
          .map(function (s) {
            return (
              '<button type="button" class="choice-pill' +
              (cs.sugarId === s.id ? ' is-selected' : '') +
              '" data-opt-type="sugar" data-opt-id="' +
              s.id +
              '">' +
              escapeHtml(s.label) +
              '</button>'
            );
          })
          .join('');

        document.getElementById('iceChoices').innerHTML = DATA.customizeOptions.iceLevels
          .map(function (ic) {
            return (
              '<button type="button" class="choice-pill' +
              (cs.iceId === ic.id ? ' is-selected' : '') +
              '" data-opt-type="ice" data-opt-id="' +
              ic.id +
              '">' +
              escapeHtml(ic.label) +
              '</button>'
            );
          })
          .join('');
      }

      const toppings = DATA.customizeOptions.toppings || [];
      toppingGroup.hidden = item.isFood || toppings.length === 0;
      if (!toppingGroup.hidden) {
        document.getElementById('toppingChoices').innerHTML = toppings
          .map(function (tp) {
            const sel = cs.toppingIds.includes(tp.id);
            return (
              '<button type="button" class="choice-pill' +
              (sel ? ' is-selected' : '') +
              '" data-opt-type="topping" data-opt-id="' +
              tp.id +
              '">' +
              escapeHtml(tp.name) +
              ' (+' +
              formatVND(tp.price) +
              ')</button>'
            );
          })
          .join('');
      }

      let extra = 0;
      cs.toppingIds.forEach(function (tid) {
        const tp = toppings.find((x) => x.id === tid);
        if (tp) extra += tp.price;
      });
      const subTotal = (item.price + extra) * cs.qty;
      document.getElementById('confirmCustomizeBtn').textContent =
        'Thêm vào khay · ' + formatVND(subTotal);
    }

    // Order Drawer
    function renderOrderDrawer() {
      const listEl = document.getElementById('orderItemsList');
      const countEl = document.getElementById('drawerTotalCount');
      const totalEl = document.getElementById('drawerTotalAmount');
      const tableInput = document.getElementById('orderTableInput');
      if (!listEl) return;

      if (tableInput && tableInput.value !== state.tableName) {
        tableInput.value = state.tableName;
      }

      const totals = calculateCartTotals(state.cart);
      if (countEl) countEl.textContent = String(totals.count);
      if (totalEl) totalEl.textContent = formatVND(totals.total);

      if (state.cart.length === 0) {
        listEl.innerHTML =
          '<div class="empty-state">' +
          '<p>Khay món của bạn đang trống. Hãy bấm dấu <strong>+</strong> cạnh món yêu thích để ghi món nhanh nhé!</p>' +
          '</div>';
        return;
      }

      listEl.innerHTML = state.cart
        .map(function (entry) {
          const meta = formatOptionSummary(entry);
          return (
            '<div class="order-row" data-key="' +
            escapeHtml(entry.key) +
            '">' +
            '<img class="order-row__thumb" src="./assets/images/menu/' +
            encodeURIComponent(entry.itemId) +
            '.webp" alt="" width="48" height="48" loading="lazy" decoding="async" />' +
            '<div class="order-row__info">' +
            '<strong>' +
            escapeHtml(entry.name) +
            '</strong>' +
            (meta ? '<div class="order-row__meta">' + escapeHtml(meta) + '</div>' : '') +
            '<div class="order-row__price">' +
            formatVND(entry.unitPrice * entry.qty) +
            '</div>' +
            '</div>' +
            '<div class="qty-stepper">' +
            '<button type="button" data-cart-act="dec" data-key="' +
            escapeHtml(entry.key) +
            '" aria-label="Giảm">&minus;</button>' +
            '<span>' +
            entry.qty +
            '</span>' +
            '<button type="button" data-cart-act="inc" data-key="' +
            escapeHtml(entry.key) +
            '" aria-label="Tăng">+</button>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    function openOrderDrawer() {
      const toastEl = document.getElementById('toastMsg');
      if (toastEl) toastEl.hidden = true;
      renderOrderDrawer();
      document.getElementById('orderDrawerModal').hidden = false;
    }

    // Màn hình chữ to cho nhân viên
    function openStaffScreen() {
      if (state.cart.length === 0) {
        showToast('Khay món đang trống, hãy chọn ít nhất 1 món nhé!');
        return;
      }
      const tableInput = document.getElementById('orderTableInput');
      if (tableInput) saveTableName(tableInput.value.trim());
      const noteInput = document.getElementById('orderGeneralNote');
      state.generalNote = noteInput ? noteInput.value.trim() : '';

      document.getElementById('orderDrawerModal').hidden = true;

      const titleEl = document.getElementById('staffScreenTitle');
      const listEl = document.getElementById('staffScreenList');
      const noteEl = document.getElementById('staffScreenGeneralNote');
      const totalEl = document.getElementById('staffScreenTotal');

      titleEl.textContent = state.tableName ? state.tableName : 'Khách gọi tại bàn / quầy';
      const totals = calculateCartTotals(state.cart);
      totalEl.textContent = formatVND(totals.total);

      listEl.innerHTML = state.cart
        .map(function (entry) {
          const opt = formatOptionSummary(entry);
          return (
            '<div class="staff-line">' +
            '<div>' +
            '<span class="staff-line__qty">' +
            entry.qty +
            '</span>' +
            '<span class="staff-line__name">' +
            escapeHtml(entry.name) +
            '</span>' +
            (opt ? '<span class="staff-line__opt">↳ ' + escapeHtml(opt) + '</span>' : '') +
            '</div>' +
            '<span class="staff-line__sum">' +
            formatVND(entry.qty * entry.unitPrice) +
            '</span>' +
            '</div>'
          );
        })
        .join('');

      if (state.generalNote) {
        noteEl.hidden = false;
        noteEl.textContent = 'Ghi chú bàn: ' + state.generalNote;
      } else {
        noteEl.hidden = true;
      }

      document.getElementById('staffScreenModal').hidden = false;
    }

    // Mở hộp thoại Mã QR Thanh toán (MoMo & 50+ Ngân hàng)
    function openPaymentQrModal() {
      const payModal = document.getElementById('paymentQrModal');
      if (!payModal) return;

      const tableInput = document.getElementById('orderTableInput');
      if (tableInput && tableInput.value.trim()) {
        saveTableName(tableInput.value.trim());
      }

      const drawerModal = document.getElementById('orderDrawerModal');
      const staffModal = document.getElementById('staffScreenModal');
      const toastEl = document.getElementById('toastMsg');
      if (drawerModal) drawerModal.hidden = true;
      if (staffModal) staffModal.hidden = true;
      if (toastEl) toastEl.hidden = true;

      const banner = document.getElementById('paymentAmountBanner');
      const tableLbl = document.getElementById('paymentTableLabel');
      const totalEl = document.getElementById('paymentTotalAmount');
      const hintEl = document.getElementById('paymentTransferHint');
      const totals = calculateCartTotals(state.cart);

      if (banner) {
        if (totals.count > 0) {
          banner.hidden = false;
          const pos = state.tableName ? state.tableName : 'Khách tại quán';
          if (tableLbl) tableLbl.textContent = pos + ' (' + totals.count + ' món)';
          if (totalEl) totalEl.textContent = formatVND(totals.total);
          const cleanTransfer = normalizeVietnamese(state.tableName || 'Tai quan')
            .replace(/[^a-z0-9 ]+/g, '')
            .trim()
            .toUpperCase();
          state.lastPaymentRawAmount = totals.total;
          state.lastPaymentTransferNote = (cleanTransfer || 'TAI QUAN') + ' 20TH08';
          if (hintEl) {
            hintEl.textContent = 'Nội dung gợi ý: ' + state.lastPaymentTransferNote;
          }
          const copyAmtBtn = document.getElementById('copyPayAmountBtn');
          if (copyAmtBtn) {
            copyAmtBtn.textContent = 'Chép số tiền (' + totals.total + ')';
          }
        } else {
          banner.hidden = true;
        }
      }

      payModal.hidden = false;
    }

    // Render Gallery & Lightbox (kèm đánh số Editorial kiểu Pentagram)
    function renderGallery() {
      const grid = document.getElementById('galleryGrid');
      if (!grid) return;
      const total = DATA.gallery.length;
      grid.innerHTML = DATA.gallery
        .map(function (g, idx) {
          const numStr = '0' + (idx + 1) + ' / 0' + total;
          return (
            '<div class="gallery-item" role="button" tabindex="0" data-gallery-idx="' +
            idx +
            '">' +
            '<span class="gallery-item__index">' +
            numStr +
            '</span>' +
            '<img src="' +
            escapeHtml(g.src) +
            '" alt="' +
            escapeHtml(g.title) +
            '" />' +
            '<div class="gallery-item__overlay">' +
            '<strong>' +
            escapeHtml(g.title) +
            '</strong>' +
            '<span>' +
            escapeHtml(g.caption) +
            '</span>' +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }

    // Hiệu ứng cuộn mượt tinh tế (cảm hứng Apple / Framer, tự tắt khi quét QR gọn)
    function initScrollReveal() {
      const targets = document.querySelectorAll(
        '#khong-gian, #acoustic, #chi-duong, #qr-studio'
      );
      if (!targets.length) return;
      if (
        document.body.classList.contains('qr-compact-mode') ||
        typeof root.IntersectionObserver !== 'function' ||
        (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)
      ) {
        targets.forEach((el) => el.classList.add('is-revealed'));
        return;
      }
      targets.forEach((el) => el.classList.add('reveal-on-scroll'));
      const obs = new root.IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
      );
      targets.forEach((el) => obs.observe(el));
    }

    function openLightbox(src, caption) {
      const lb = document.getElementById('imageLightbox');
      const img = document.getElementById('lightboxImg');
      const cap = document.getElementById('lightboxCaption');
      if (!lb || !img) return;
      img.src = src;
      img.alt = caption || '';
      if (cap) cap.textContent = caption || '';
      lb.hidden = false;
    }

    // QR Standee Studio
    function getEffectiveQrBaseUrl() {
      const input = document.getElementById('qrBaseUrlInput');
      const val = input && input.value.trim();
      if (val) return val;
      if (root.location && /^https?:/i.test(root.location.href) && !/^(localhost|127\.)/i.test(root.location.hostname)) {
        return root.location.origin + root.location.pathname;
      }
      return (DATA.brand && DATA.brand.siteUrl) || 'https://20th08.vn/';
    }

    function getQrCardStyle() {
      const sel = document.getElementById('qrCardStyleSelect');
      return (sel && sel.value) || 'dual';
    }

    function renderStandeePreview() {
      if (!QR) return;
      const tableInput = document.getElementById('qrTableInput');
      const badge = document.getElementById('standeeTableBadge');
      const qrBox = document.getElementById('standeeQrSvgBox');
      const cardEl = document.getElementById('qrStandeeCard');
      const singleHead = document.getElementById('standeeSingleHead');
      const payPane = document.getElementById('standeePayPane');
      if (!qrBox) return;

      const isDual = getQrCardStyle() === 'dual';
      if (cardEl) cardEl.classList.toggle('qr-standee-card--dual', isDual);
      if (singleHead) singleHead.hidden = isDual;
      if (payPane) payPane.hidden = !isDual;

      const tableName = (tableInput && tableInput.value.trim()) || 'Bàn 01';
      if (badge) badge.textContent = tableName;
      const fullUrl = buildQrMenuUrl(getEffectiveQrBaseUrl(), tableName);
      qrBox.innerHTML = QR.toSVG(fullUrl, {
        margin: 3,
        darkColor: '#3A2315',
        lightColor: isDual ? '#FFFFFF' : '#FCF9F3',
        rounded: true
      });
      qrBox.dataset.encodedUrl = fullUrl;
    }

    // Xuất ảnh PNG độ phân giải cao (Thẻ Đôi 1800x1260px hoặc Thẻ Đơn 1200x1620px) để gửi in thẻ đặt bàn
    function downloadStandeePng() {
      if (!QR) return;
      const tableInput = document.getElementById('qrTableInput');
      const tableName = (tableInput && tableInput.value.trim()) || 'Bàn 01';
      const fullUrl = buildQrMenuUrl(getEffectiveQrBaseUrl(), tableName);
      const matrix = QR.createMatrix(fullUrl);
      const isDual = getQrCardStyle() === 'dual';

      function drawRoundedRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      function drawQrMatrix(ctx, boxX, boxY, boxSize, bgFill) {
        ctx.fillStyle = bgFill;
        drawRoundedRect(ctx, boxX, boxY, boxSize, boxSize, 36);
        ctx.fill();
        ctx.strokeStyle = 'rgba(58, 35, 21, 0.22)';
        ctx.lineWidth = 4;
        ctx.stroke();

        const quiet = 3;
        const totalMods = matrix.size + quiet * 2;
        const cell = boxSize / totalMods;
        ctx.fillStyle = '#3A2315';
        for (let r = 0; r < matrix.size; r++) {
          for (let c = 0; c < matrix.size; c++) {
            if (matrix.modules[r][c]) {
              const px = boxX + (c + quiet) * cell;
              const py = boxY + (r + quiet) * cell;
              ctx.fillRect(Math.floor(px), Math.floor(py), Math.ceil(cell), Math.ceil(cell));
            }
          }
        }
      }

      function loadImg(src) {
        return new Promise(function (resolve) {
          const im = new Image();
          im.onload = function () {
            resolve(im);
          };
          im.onerror = function () {
            resolve(null);
          };
          im.src = src;
        });
      }

      if (isDual) {
        const W = 1800;
        const H = 1260;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#F6F1E7';
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = '#3A2315';
        ctx.lineWidth = 10;
        drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 46);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(58, 35, 21, 0.2)';
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, 54, 54, W - 108, H - 108, 34);
        ctx.stroke();

        Promise.all([
          loadImg('./assets/images/logo.png'),
          loadImg('./assets/images/qr-thanh-toan-ma.png')
        ]).then(function (imgs) {
          const logoImg = imgs[0];
          const payImg = imgs[1];

          if (logoImg) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(170, 152, 68, 0, Math.PI * 2);
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(logoImg, 102, 84, 136, 136);
            ctx.restore();
            ctx.strokeStyle = 'rgba(58, 35, 21, 0.28)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(170, 152, 68, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#3A2315';
          ctx.font = '700 62px "Cormorant Garamond", Georgia, serif';
          ctx.fillText('20th08 Coffee', 262, 132);
          ctx.fillStyle = '#6B4F3B';
          ctx.font = '500 29px "Be Vietnam Pro", sans-serif';
          ctx.fillText('Tiệm Cà Phê Sân Vườn & Acoustic', 262, 182);

          // Huy hiệu số bàn góc phải trên
          ctx.fillStyle = '#2F4B32';
          drawRoundedRect(ctx, W - 390, 104, 280, 92, 46);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 40px "Be Vietnam Pro", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(tableName, W - 250, 151);

          // 2 khung QR song song
          const paneW = 740;
          const paneH = 770;
          const paneY = 250;
          const leftPaneX = 115;
          const rightPaneX = W - 115 - paneW;

          [leftPaneX, rightPaneX].forEach(function (px) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
            drawRoundedRect(ctx, px, paneY, paneW, paneH, 36);
            ctx.fill();
            ctx.strokeStyle = 'rgba(58, 35, 21, 0.14)';
            ctx.lineWidth = 3;
            ctx.stroke();
          });

          // Nhãn bước 1
          ctx.fillStyle = '#E2ECE1';
          drawRoundedRect(ctx, leftPaneX + 120, paneY + 26, paneW - 240, 62, 31);
          ctx.fill();
          ctx.fillStyle = '#2F4B32';
          ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
          ctx.fillText('1. XEM MENU & CHỌN MÓN', leftPaneX + paneW / 2, paneY + 58);

          const qrSize = 556;
          drawQrMatrix(ctx, leftPaneX + (paneW - qrSize) / 2, paneY + 112, qrSize, '#FFFFFF');

          ctx.fillStyle = '#5C402D';
          ctx.font = '600 28px "Be Vietnam Pro", sans-serif';
          ctx.fillText('Quét xem thực đơn 15k – 40k tại bàn', leftPaneX + paneW / 2, paneY + 716);

          // Nhãn bước 2 (QR Thanh toán)
          ctx.fillStyle = '#F7EADC';
          drawRoundedRect(ctx, rightPaneX + 135, paneY + 26, paneW - 270, 62, 31);
          ctx.fill();
          ctx.fillStyle = '#8F4714';
          ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
          ctx.fillText('2. QUÉT THANH TOÁN', rightPaneX + paneW / 2, paneY + 58);

          const payBoxX = rightPaneX + (paneW - qrSize) / 2;
          const payBoxY = paneY + 112;
          ctx.fillStyle = '#FFFFFF';
          drawRoundedRect(ctx, payBoxX, payBoxY, qrSize, qrSize, 36);
          ctx.fill();
          ctx.strokeStyle = 'rgba(58, 35, 21, 0.22)';
          ctx.lineWidth = 4;
          ctx.stroke();

          if (payImg) {
            ctx.drawImage(payImg, payBoxX + 16, payBoxY + 16, qrSize - 32, qrSize - 32);
          }

          ctx.fillStyle = '#3A2315';
          ctx.font = '700 28px "Be Vietnam Pro", sans-serif';
          ctx.fillText('20TH08 COFFEE · MoMo & 50+ Ngân hàng', rightPaneX + paneW / 2, paneY + 716);

          // Dải Wi-Fi dưới cùng
          ctx.fillStyle = '#EDE5D5';
          drawRoundedRect(ctx, 360, 1054, W - 720, 82, 41);
          ctx.fill();
          ctx.fillStyle = '#3A2315';
          ctx.font = '700 34px "Be Vietnam Pro", sans-serif';
          ctx.fillText(
            'WIFI: ' + DATA.brand.wifi.ssid + '   •   PASS: ' + DATA.brand.wifi.pass,
            W / 2,
            1096
          );

          ctx.fillStyle = '#6B4F3B';
          ctx.font = '500 27px "Be Vietnam Pro", sans-serif';
          ctx.fillText('20 Vườn Lài nối dài, Phường An Phú Đông, Quận 12, TP.HCM', W / 2, 1176);

          const link = document.createElement('a');
          const slug = normalizeVietnamese(tableName).replace(/[^a-z0-9]+/g, '-') || 'ban';
          link.download = 'The-QR-Doi-20th08-' + slug + '.png';
          link.href = canvas.toDataURL('image/png');
          link.click();
          showToast('Đã tải ảnh Thẻ Đôi QR ' + tableName + ' nét cao!');
        });
        return;
      }

      // Thẻ Đơn Đứng (1200 x 1620 px)
      const W = 1200;
      const H = 1620;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#F6F1E7';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = '#3A2315';
      ctx.lineWidth = 10;
      drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 48);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(58, 35, 21, 0.22)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, 58, 58, W - 116, H - 116, 36);
      ctx.stroke();

      loadImg('./assets/images/logo.png').then(function (logoImg) {
        if (logoImg) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(200, 175, 86, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(logoImg, 114, 89, 172, 172);
          ctx.restore();

          ctx.strokeStyle = 'rgba(58, 35, 21, 0.28)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(200, 175, 86, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = '#2F4B32';
        drawRoundedRect(ctx, W - 410, 125, 290, 96, 48);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 42px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tableName, W - 265, 174);

        ctx.fillStyle = '#3A2315';
        ctx.font = '700 84px "Cormorant Garamond", Georgia, serif';
        ctx.fillText('Quét mã xem Thực Đơn', W / 2, 345);

        ctx.fillStyle = '#6B4F3B';
        ctx.font = '500 34px "Be Vietnam Pro", sans-serif';
        ctx.fillText('Chọn món nhanh tại bàn • Xem món tủ của tiệm', W / 2, 412);

        const qrBoxSize = 780;
        drawQrMatrix(ctx, (W - qrBoxSize) / 2, 475, qrBoxSize, '#FCF9F3');

        ctx.fillStyle = '#EDE5D5';
        drawRoundedRect(ctx, 160, 1310, W - 320, 100, 50);
        ctx.fill();
        ctx.fillStyle = '#3A2315';
        ctx.font = '700 38px "Be Vietnam Pro", sans-serif';
        ctx.fillText(
          'WIFI: ' + DATA.brand.wifi.ssid + '   •   PASS: ' + DATA.brand.wifi.pass,
          W / 2,
          1362
        );

        ctx.fillStyle = '#6B4F3B';
        ctx.font = '500 31px "Be Vietnam Pro", sans-serif';
        ctx.fillText('20th08 Coffee — 20 Vườn Lài nối dài, An Phú Đông, Quận 12', W / 2, 1480);

        const link = document.createElement('a');
        const slug = normalizeVietnamese(tableName).replace(/[^a-z0-9]+/g, '-') || 'ban';
        link.download = 'The-QR-20th08-' + slug + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('Đã tải ảnh thẻ QR ' + tableName + ' nét cao!');
      });
    }

    // In hàng loạt thẻ QR trên khổ A4
    function buildBatchCardsHtml(totalTables, isDual, base) {
      const cards = [];
      for (let i = 1; i <= totalTables; i++) {
        const label = 'Bàn ' + (i < 10 ? '0' + i : i);
        const url = buildQrMenuUrl(base, label);
        const svg = QR.toSVG(url, {
          margin: 3,
          darkColor: '#3A2315',
          lightColor: isDual ? '#FFFFFF' : '#FCF9F3',
          rounded: true
        });
        if (isDual) {
          cards.push(
            '<div class="qr-standee-card qr-standee-card--dual print-Only-Card">' +
              '<div class="qr-standee-card__top">' +
              '<div class="qr-standee-card__brand">' +
              '<img src="./assets/images/logo.png" alt="20th08" class="qr-standee-card__logo" />' +
              '<div class="qr-standee-card__brand-txt"><strong>20th08 Coffee</strong><span>Tiệm Cà Phê Sân Vườn</span></div>' +
              '</div>' +
              '<span class="qr-standee-card__table">' +
              escapeHtml(label) +
              '</span>' +
              '</div>' +
              '<div class="qr-standee-card__dual-grid">' +
              '<div class="qr-standee-pane">' +
              '<span class="qr-standee-pane__step">1. XEM MENU &amp; CHỌN MÓN</span>' +
              '<div class="qr-standee-card__code">' +
              svg +
              '</div>' +
              '<span class="qr-standee-pane__caption">Thực đơn 15k – 40k tại bàn</span>' +
              '</div>' +
              '<div class="qr-standee-pane qr-standee-pane--pay">' +
              '<span class="qr-standee-pane__step qr-standee-pane__step--pay">2. QUÉT THANH TOÁN</span>' +
              '<div class="qr-standee-card__code qr-standee-card__code--pay">' +
              '<img src="./assets/images/qr-thanh-toan-ma.png" alt="QR Thanh toán 20TH08 COFFEE" />' +
              '</div>' +
              '<span class="qr-standee-pane__caption"><strong>20TH08 COFFEE</strong> · MoMo &amp; 50+ NH</span>' +
              '</div>' +
              '</div>' +
              '<div class="qr-standee-card__wifi">' +
              '<span>WIFI: <strong>' +
              escapeHtml(DATA.brand.wifi.ssid) +
              '</strong></span>' +
              '<span class="dot">•</span>' +
              '<span>PASS: <strong>' +
              escapeHtml(DATA.brand.wifi.pass) +
              '</strong></span>' +
              '</div>' +
              '<div class="qr-standee-card__addr">20 Vườn Lài nối dài, An Phú Đông, Q.12</div>' +
              '</div>'
          );
        } else {
          cards.push(
            '<div class="qr-standee-card print-Only-Card">' +
              '<div class="qr-standee-card__top">' +
              '<img src="./assets/images/logo.png" alt="20th08" class="qr-standee-card__logo" />' +
              '<span class="qr-standee-card__table">' +
              escapeHtml(label) +
              '</span>' +
              '</div>' +
              '<div class="qr-standee-card__title">Quét mã xem Thực Đơn</div>' +
              '<div class="qr-standee-card__sub">Chọn món nhanh &amp; xem món tủ của tiệm</div>' +
              '<div class="qr-standee-card__code">' +
              svg +
              '</div>' +
              '<div class="qr-standee-card__wifi">' +
              '<span>WIFI: <strong>' +
              escapeHtml(DATA.brand.wifi.ssid) +
              '</strong></span>' +
              '<span class="dot">•</span>' +
              '<span>PASS: <strong>' +
              escapeHtml(DATA.brand.wifi.pass) +
              '</strong></span>' +
              '</div>' +
              '<div class="qr-standee-card__addr">20 Vườn Lài nối dài, An Phú Đông, Q.12</div>' +
              '</div>'
          );
        }
      }
      return cards.join('');
    }

    function printBatchStandees() {
      if (!QR) return;
      const countSel = document.getElementById('qrBatchCountSelect');
      const totalTables = Math.min(40, Math.max(1, Number(countSel && countSel.value) || 12));
      const base = getEffectiveQrBaseUrl();
      const isDual = getQrCardStyle() === 'dual';
      const sheet = document.getElementById('printBatchSheet');
      if (!sheet) return;

      sheet.className = 'print-only ' + (isDual ? 'is-dual-sheet' : 'is-single-sheet');
      sheet.innerHTML = buildBatchCardsHtml(totalTables, isDual, base);
      root.print();
    }

    // Gắn sự kiện tương tác
    function bindEvents() {
      // Nút chép Wi-Fi
      ['headerWifiBtn', 'stripCopyWifiBtn', 'bannerCopyWifiBtn'].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) {
          btn.addEventListener('click', function () {
            copyText(
              DATA.brand.wifi.pass,
              'Đã chép mật khẩu Wi-Fi 2008: ' + DATA.brand.wifi.pass
            );
          });
        }
      });

      // Banner thoát chế độ thu gọn QR
      const exitQrBtn = document.getElementById('bannerExitQrBtn');
      if (exitQrBtn) {
        exitQrBtn.addEventListener('click', function () {
          document.body.classList.remove('qr-compact-mode');
          root.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }

      // Chuyển tab nhóm món & bộ lọc theo gu
      const rail = document.getElementById('categoryRail');
      if (rail) {
        rail.addEventListener('click', function (e) {
          const pill = e.target.closest('[data-filter]');
          if (!pill) return;
          state.activeFilter = pill.getAttribute('data-filter') || 'all';
          renderMoodRail();
          renderCategoryRail();
          renderMenu();
        });
      }

      const moodRail = document.getElementById('moodFilterRail');
      if (moodRail) {
        moodRail.addEventListener('click', function (e) {
          const chip = e.target.closest('[data-mood]');
          if (!chip) return;
          const moodId = chip.getAttribute('data-mood');
          state.activeFilter = state.activeFilter === moodId ? 'all' : moodId;
          renderMoodRail();
          renderCategoryRail();
          renderMenu();
        });
      }

      // Tìm kiếm món
      const searchInput = document.getElementById('menuSearchInput');
      const clearSearchBtn = document.getElementById('clearSearchBtn');
      if (searchInput) {
        searchInput.addEventListener('input', function () {
          state.searchQuery = searchInput.value;
          if (clearSearchBtn) clearSearchBtn.hidden = !searchInput.value;
          renderMenu();
        });
      }
      if (clearSearchBtn && searchInput) {
        clearSearchBtn.addEventListener('click', function () {
          searchInput.value = '';
          state.searchQuery = '';
          clearSearchBtn.hidden = true;
          renderMenu();
          searchInput.focus();
        });
      }

      // Click trên thẻ món & khối gợi ý khung giờ (Thêm nhanh, Giảm nhanh hoặc Tùy chỉnh)
      function handleMenuActionClick(e) {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const act = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');
        const item = DATA.items.find((x) => x.id === id);
        if (!item) return;

        if (act === 'quick-add') {
          addItemToCart(item, null, 1);
        } else if (act === 'quick-dec') {
          decrementItemFromCart(id);
        } else if (act === 'customize') {
          openCustomizeModal(id);
        }
      }

      const menuContainer = document.getElementById('menuContainer');
      if (menuContainer) {
        menuContainer.addEventListener('click', handleMenuActionClick);
      }
      const ritualBox = document.getElementById('timeRitualBox');
      if (ritualBox) {
        ritualBox.addEventListener('click', handleMenuActionClick);
      }

      // Sự kiện trong Modal Tùy chỉnh
      const custModal = document.getElementById('customizeModal');
      if (custModal) {
        custModal.addEventListener('click', function (e) {
          if (e.target === custModal) {
            custModal.hidden = true;
            return;
          }
          const optBtn = e.target.closest('[data-opt-type]');
          if (optBtn && state.customState) {
            const type = optBtn.getAttribute('data-opt-type');
            const id = optBtn.getAttribute('data-opt-id');
            if (type === 'temp') state.customState.tempId = id;
            else if (type === 'sugar') state.customState.sugarId = id;
            else if (type === 'ice') state.customState.iceId = id;
            else if (type === 'topping') {
              const idx = state.customState.toppingIds.indexOf(id);
              if (idx >= 0) state.customState.toppingIds.splice(idx, 1);
              else state.customState.toppingIds.push(id);
            }
            renderCustomizeChoices();
          }
        });
      }

      document.getElementById('closeCustomizeBtn').addEventListener('click', function () {
        custModal.hidden = true;
      });
      document.getElementById('customQtyMinus').addEventListener('click', function () {
        if (!state.customState) return;
        state.customState.qty = Math.max(1, state.customState.qty - 1);
        document.getElementById('customQtyValue').textContent = String(state.customState.qty);
        renderCustomizeChoices();
      });
      document.getElementById('customQtyPlus').addEventListener('click', function () {
        if (!state.customState) return;
        state.customState.qty = Math.min(30, state.customState.qty + 1);
        document.getElementById('customQtyValue').textContent = String(state.customState.qty);
        renderCustomizeChoices();
      });
      document.getElementById('confirmCustomizeBtn').addEventListener('click', function () {
        if (!state.customizingItem || !state.customState) return;
        state.customState.note = document.getElementById('customNoteInput').value.trim();
        addItemToCart(state.customizingItem, state.customState, state.customState.qty);
        custModal.hidden = true;
      });

      // Mở / Đóng Khay món
      ['headerCartBtn', 'openOrderDrawerBtn', 'floatingBarOpenArea'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.addEventListener('click', openOrderDrawer);
      });

      const drawerModal = document.getElementById('orderDrawerModal');
      document.getElementById('closeOrderDrawerBtn').addEventListener('click', function () {
        drawerModal.hidden = true;
      });
      drawerModal.addEventListener('click', function (e) {
        if (e.target === drawerModal) drawerModal.hidden = true;
      });

      const orderTableInput = document.getElementById('orderTableInput');
      if (orderTableInput) {
        orderTableInput.addEventListener('input', function () {
          saveTableName(orderTableInput.value);
        });
      }

      document.getElementById('orderItemsList').addEventListener('click', function (e) {
        const btn = e.target.closest('[data-cart-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-cart-act');
        const key = btn.getAttribute('data-key');
        const idx = state.cart.findIndex((c) => c.key === key);
        if (idx < 0) return;

        if (act === 'inc') {
          state.cart[idx].qty += 1;
        } else if (act === 'dec') {
          state.cart[idx].qty -= 1;
          if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
        }
        saveCart();
        updateCartUI(true);
        renderTimeRitual();
        renderOrderDrawer();
        renderMenu();
      });

      document.getElementById('clearOrderBtn').addEventListener('click', function () {
        clearCart();
        showToast('Đã làm mới khay món');
      });

      document.getElementById('showStaffScreenBtn').addEventListener('click', openStaffScreen);

      const staffModal = document.getElementById('staffScreenModal');
      document.getElementById('closeStaffScreenBtn').addEventListener('click', function () {
        staffModal.hidden = true;
      });
      staffModal.addEventListener('click', function (e) {
        if (e.target === staffModal) staffModal.hidden = true;
      });

      document.getElementById('copyOrderTextBtn').addEventListener('click', function () {
        const txt = buildOrderSummaryText(state.cart, state.tableName, state.generalNote);
        copyText(txt, 'Đã sao chép nội dung đơn gọi món!');
      });

      function copyOrderAndOpen(url, channelName) {
        if (state.cart.length === 0) {
          showToast('Hãy chọn món vào khay trước khi gửi nhé!');
          return;
        }
        const tableVal = document.getElementById('orderTableInput').value.trim();
        saveTableName(tableVal);
        const noteVal = document.getElementById('orderGeneralNote').value.trim();
        state.generalNote = noteVal;
        const txt = buildOrderSummaryText(state.cart, state.tableName, state.generalNote);
        copyText(txt, 'Đã chép đơn! Đang mở ' + channelName + ' quán — anh chị dán gửi nhé');
        setTimeout(function () {
          root.open(url, '_blank', 'noopener');
        }, 450);
      }
      document.getElementById('sendMessengerOrderBtn').addEventListener('click', function () {
        copyOrderAndOpen(DATA.brand.links.messenger, 'Messenger');
      });
      const zaloOrderBtn = document.getElementById('sendZaloOrderBtn');
      if (DATA.brand.zalo) {
        zaloOrderBtn.addEventListener('click', function () {
          copyOrderAndOpen('https://zalo.me/' + DATA.brand.zalo, 'Zalo');
        });
      } else {
        zaloOrderBtn.hidden = true;
      }

      // Mở mã QR Thanh toán (MoMo & 50+ Ngân hàng)
      [
        'bannerPayQrBtn',
        'headerPayQrBtn',
        'stripPayQrBtn',
        'openPayQrFromMenuBtn',
        'drawerPayQrBtn',
        'staffPayQrBtn'
      ].forEach(function (id) {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', openPaymentQrModal);
      });

      const payModal = document.getElementById('paymentQrModal');
      const closePayBtn = document.getElementById('closePaymentQrBtn');
      if (closePayBtn && payModal) {
        closePayBtn.addEventListener('click', function () {
          payModal.hidden = true;
        });
      }
      if (payModal) {
        payModal.addEventListener('click', function (e) {
          if (e.target === payModal) payModal.hidden = true;
        });
      }

      const copyAmtBtn = document.getElementById('copyPayAmountBtn');
      if (copyAmtBtn) {
        copyAmtBtn.addEventListener('click', function () {
          if (state.lastPaymentRawAmount > 0) {
            copyText(
              String(state.lastPaymentRawAmount),
              'Đã chép số tiền: ' + state.lastPaymentRawAmount
            );
          }
        });
      }
      const copyNoteBtn = document.getElementById('copyPayNoteBtn');
      if (copyNoteBtn) {
        copyNoteBtn.addEventListener('click', function () {
          copyText(
            state.lastPaymentTransferNote,
            'Đã chép nội dung CK: ' + state.lastPaymentTransferNote
          );
        });
      }

      // Xem tờ Menu giấy gốc & Lightbox Gallery
      document.getElementById('openOriginalMenuBtn').addEventListener('click', function () {
        openLightbox(
          './assets/images/menu-goc.png',
          'Bảng Menu giấy gốc tại quầy — 20th08 Coffee (WIFI: 2008 · PASS: 20082008)'
        );
      });

      const galleryGrid = document.getElementById('galleryGrid');
      if (galleryGrid) {
        galleryGrid.addEventListener('click', function (e) {
          const card = e.target.closest('[data-gallery-idx]');
          if (!card) return;
          const g = DATA.gallery[Number(card.getAttribute('data-gallery-idx'))];
          if (g) openLightbox(g.src, g.title + ' — ' + g.caption);
        });
      }

      const lightbox = document.getElementById('imageLightbox');
      document.getElementById('closeLightboxBtn').addEventListener('click', function () {
        lightbox.hidden = true;
      });
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) lightbox.hidden = true;
      });

      // QR Studio
      const qrBaseInput = document.getElementById('qrBaseUrlInput');
      const qrTableInput = document.getElementById('qrTableInput');
      const qrStyleSelect = document.getElementById('qrCardStyleSelect');
      if (
        qrBaseInput &&
        /^https?:/i.test(root.location.href) &&
        !/^(localhost|127\.)/i.test(root.location.hostname)
      ) {
        qrBaseInput.value = root.location.origin + root.location.pathname;
      } else if (qrBaseInput && !qrBaseInput.value.trim()) {
        qrBaseInput.value = DATA.brand.siteUrl || 'https://20th08.vn/';
      }
      if (qrBaseInput) qrBaseInput.addEventListener('input', renderStandeePreview);
      if (qrTableInput) qrTableInput.addEventListener('input', renderStandeePreview);
      if (qrStyleSelect) qrStyleSelect.addEventListener('change', renderStandeePreview);

      document.getElementById('downloadQrPngBtn').addEventListener('click', downloadStandeePng);
      document.getElementById('printBatchQrBtn').addEventListener('click', printBatchStandees);
      document.getElementById('previewQrModeBtn').addEventListener('click', function () {
        const tbl = (qrTableInput && qrTableInput.value.trim()) || 'Bàn 01';
        saveTableName(tbl);
        const banner = document.getElementById('tableQrBanner');
        const label = document.getElementById('bannerTableLabel');
        if (banner) banner.hidden = false;
        if (label) label.textContent = 'tại ' + tbl;
        document.body.classList.add('qr-compact-mode');
        const input = document.getElementById('orderTableInput');
        if (input) input.value = tbl;
        const menuSec = document.getElementById('thuc-don');
        if (menuSec) menuSec.scrollIntoView({ behavior: 'smooth' });
        showToast('Đang xem chế độ khách quét QR tại ' + tbl);
      });

      // Phím Escape đóng mọi hộp thoại
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          custModal.hidden = true;
          drawerModal.hidden = true;
          staffModal.hidden = true;
          if (payModal) payModal.hidden = true;
          lightbox.hidden = true;
        }
      });
    }

    applyContactLinks();
    updateOpenStatus();
    applyUrlParams();
    initQuickGuide();
    renderTimeRitual();
    renderMoodRail();
    renderCategoryRail();
    renderMenu();
    renderGallery();
    updateCartUI();
    bindEvents();
    renderStandeePreview();
    initScrollReveal();

    // Đặt món gửi về quầy (scripts/dat-mon.js)
    if (root.DatMon) {
      root.DatMon.init({
        data: DATA,
        cart: () => state.cart,
        totals: () => calculateCartTotals(state.cart),
        clearCart: clearCart,
        setSoldOut: function (ids) {
          if (state.soldOut.join() === ids.join()) return;
          state.soldOut = ids.slice();
          renderMenu();
        },
        onCartChange: function (fn) {
          cartListener = fn;
        },
        formatVND: formatVND,
        escapeHtml: escapeHtml,
        showToast: showToast,
        copyText: copyText
      });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initBrowserApp);
    } else {
      initBrowserApp();
    }
  }

  return {
    normalizeVietnamese,
    formatVND,
    getRitualForHour,
    filterMenuItems,
    makeCartKey,
    calculateCartTotals,
    buildQrMenuUrl,
    buildOrderSummaryText,
    formatPhone
  };
});
