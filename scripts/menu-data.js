/**
 * DỮ LIỆU CẤU HÌNH QUÁN & THỰC ĐƠN — 20th08 COFFEE (TIỆM CÀ PHÊ)
 * Anh Thái chỉ cần sửa file này khi muốn đổi giá, thêm món mới, cập nhật SĐT hoặc lịch nhạc Acoustic.
 */
(function (root, factory) {
  const data = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = data;
  }
  if (root) {
    root.CAFE_DATA = data;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  return {
    brand: {
      shortName: '20th08',
      name: '20th08 Coffee',
      subtitle: 'Tiệm Cà Phê Sân Vườn & Acoustic',
      tagline:
        'Hạnh phúc đôi khi chỉ là ngồi dưới bóng râm, nhâm nhi ly cà phê và ngắm nhìn thời gian trôi chậm lại.',
      openedSince: '22.12.2026',
      address: '20 Vườn Lài nối dài, Phường An Phú Đông, Quận 12, TP.HCM',
      addressShort: '20 Vườn Lài nối dài, An Phú Đông, Q.12',
      addressNote:
        'Lưu ý: Quán nằm trên đường Vườn Lài nối dài (Phường An Phú Đông, Quận 12) — anh chị bấm nút Chỉ đường bên dưới để tránh nhầm đường Vườn Lài quận Tân Phú.',
      hours: '06:30 – 22:30 (Mỗi ngày)',
      openHour: 6.5,
      closeHour: 22.5,
      priceRange: '15.000đ – 40.000đ',
      siteUrl: 'https://20th08.vn/',
      phone: '0967333239', // Đổi số tại đây: mọi nút Gọi trên web tự đổi theo
      zalo: '0967333239', // Số Zalo nhận tin nhắn & đơn của khách
      wifi: {
        ssid: '2008',
        pass: '20082008'
      },
      payment: {
        merchantName: '20TH08 COFFEE',
        qrId: 'COM-QRC ID: 3441690',
        providerLabel: 'MoMo QR Thế hệ 2.0 · Nhận tiền từ mọi Ví Điện Tử & 50+ Ngân hàng',
        note: 'Quét mã bằng App Ngân hàng bất kỳ (Vietcombank, MB, Techcombank, VietinBank, BIDV, ACB, Sacombank...) hoặc Ví MoMo.',
        // Nội dung mã QR trong ảnh dưới. Web gắn thêm số tiền và số đơn vào mã này cho từng đơn.
        // Đổi tài khoản nhận tiền thì phải thay cả dòng này lẫn 2 ảnh QR.
        emv: '00020101021126220007vn.momo0207344169038630010A000000727013300069710250119PMC26114161000000430208QRIBFTTA53037045802VN63049156',
        cardImage: './assets/images/qr-thanh-toan.png',
        matrixImage: './assets/images/qr-thanh-toan-ma.png',
        maNganHang: 'momo' // Mã VietQR của nơi giữ tài khoản nhận, dùng cho nút mở app ngân hàng
      },
      links: {
        facebook: 'https://www.facebook.com/profile.php?id=61597451717215',
        messenger: 'https://m.me/61597451717215',
        tiktok: 'https://www.tiktok.com/@20th08cafe',
        tiktokHandle: '@20th08cafe',
        // Mã địa điểm của ghim "20TH08 coffee" trên Google Maps (anh Thái xác nhận đúng vị trí 25/12/2026).
        // Dùng mã này thay cho tìm theo địa chỉ, vì tìm địa chỉ sẽ ra một điểm khác cách quán 750 m.
        googlePlaceId: 'ChIJPT19ZAApdTER8GHzc95B1RA',
        googleMaps:
          'https://www.google.com/maps/search/?api=1&query=20TH08%20coffee&query_place_id=ChIJPT19ZAApdTER8GHzc95B1RA',
        directions:
          'https://www.google.com/maps/dir/?api=1&destination=20TH08%20coffee&destination_place_id=ChIJPT19ZAApdTER8GHzc95B1RA',
        review: 'https://search.google.com/local/writereview?placeid=ChIJPT19ZAApdTER8GHzc95B1RA',
        mapLat: 10.8625487,
        mapLng: 106.6912647
      },
      acoustic: {
        badge: 'Đêm Nhạc Acoustic Dưới Tán Cây',
        title: 'Ánh đèn lồng ấm & những bản tình ca mộc',
        description:
          'Khi phố lên đèn, khu vườn 20th08 dịu lại dưới ánh đèn mây tre ấm áp và giai điệu Acoustic gần gũi. Ghé tiệm cùng người thương hoặc nhóm bạn, gọi ly nước quen thuộc và để lòng nhẹ tênh.',
        highlights: [
          'Không gian sân vườn cây cổ thụ thoáng mát tự nhiên',
          'Đêm nhạc Acoustic định kỳ & các dịp lễ đặc biệt',
          'Nhắn Fanpage để cập nhật lịch diễn mới nhất & giữ bàn đẹp'
        ]
      }
    },

    // Đặt món gửi về quầy. Để trống api thì tắt, web quay về cách đưa màn hình cho nhân viên.
    datMon: {
      api: '',
      // Thông tin bắt buộc công khai trên trang Điều kiện đặt món (Luật Thương mại điện tử, Điều 11)
      chuQuan: '',
      maSoThue: ''
    },

    customizeOptions: {
      temperatures: [
        { id: 'da', label: 'Uống đá' },
        { id: 'nong', label: 'Uống nóng' }
      ],
      sugarLevels: [
        { id: 'vua', label: 'Ngọt vừa (chuẩn quán)' },
        { id: 'it-ngot', label: 'Ít ngọt' },
        { id: 'khong-duong', label: 'Không đường / rất ít ngọt' }
      ],
      iceLevels: [
        { id: 'da-vua', label: 'Đá vừa' },
        { id: 'it-da', label: 'Ít đá' },
        { id: 'da-rieng', label: 'Để đá riêng' }
      ],
      // Khi quán triển khai thêm Topping tính tiền, anh chỉ cần thêm dòng { id: 'tc-trang', name: 'Trân châu trắng', price: 5000 } vào mảng dưới đây:
      toppings: []
    },

    // Màn "ly bay" đầu trang chủ (không hiện khi khách quét QR tại bàn).
    // Tắt: đổi bat thành false. Tên, mô tả, giá lấy tự động từ danh sách món bên dưới.
    lyBay: {
      bat: true,
      mon: [
        { id: 'cf-muoi', anh: 'ly-ca-phe-muoi', hat: 'hat-ca-phe', nen: 'ca-phe' },
        { id: 'matcha-latte', anh: 'ly-matcha-latte', hat: 'la-tra', nen: 'matcha' },
        { id: 'tra-qua-mong', anh: 'ly-tra-qua-mong', hat: 'mam-xoi', nen: 'qua-mong' },
        { id: 'tra-dao-mat-ong', anh: 'ly-tra-dao-mat-ong', hat: 'mieng-dao', nen: 'dao' }
      ]
    },

    // Bộ lọc theo Gu & Tâm trạng (lấy cảm hứng từ Airbnb Discovery)
    moodFilters: [
      {
        id: 'mood-refresh',
        name: 'Giải nhiệt trưa nắng',
        icon: '☀️',
        itemIds: [
          'tra-qua-mong',
          'tra-luu-do',
          'tra-oi-hong',
          'tra-dua-luoi-la-dua',
          'tra-dao-mat-ong',
          'ep-coc-xi-muoi',
          'ep-cam',
          'ep-thom',
          'ep-dua-hau',
          'dua-tuoi',
          'sc-da'
        ]
      },
      {
        id: 'mood-awake',
        name: 'Tỉnh táo & Đậm vị',
        icon: '☕',
        itemIds: ['cf-den', 'cf-sua', 'cf-muoi', 'bac-xiu', 'redbull', 'ts-o-long']
      },
      {
        id: 'mood-light',
        name: 'Thanh nhẹ · Ít béo',
        icon: '🌿',
        itemIds: [
          'tra-nhan-huong-lai',
          'tra-vai-hoa-hong',
          'tra-dau-tay',
          'ep-ca-rot',
          'dua-tuoi',
          'sc-viet-quat',
          'sc-dau'
        ]
      },
      {
        id: 'mood-acoustic',
        name: 'Nhâm nhi đêm Acoustic',
        icon: '🎸',
        itemIds: [
          'banh-trang-met',
          'banh-trang-muoi-ot',
          'matcha-latte',
          'cacao-latte',
          'caramel-latte',
          'khoai-mon-latte',
          'ts-pho-mai-dam',
          'tra-vai-hoa-hong'
        ]
      }
    ],

    // Gợi ý thức uống theo khung giờ thực tế tại vườn (lấy cảm hứng từ Aesop Sensory Storytelling)
    timeRituals: [
      {
        id: 'morning',
        fromHour: 5,
        toHour: 11,
        badge: '☀️ Buổi sáng tại vườn · 06:30 – 11:00',
        title: 'Nắng sớm xuyên kẽ lá & hương cà phê rang mộc',
        desc: 'Khoảng sân gỗ buổi sáng mát lành rất hợp với một ly cà phê đậm vị hoặc bạc xỉu kem béo nhẹ nhàng.',
        itemIds: ['cf-muoi', 'cf-sua', 'bac-xiu']
      },
      {
        id: 'afternoon',
        fromHour: 11,
        toHour: 17.5,
        badge: '🌿 Trưa & Chiều dưới tán cây · 11:00 – 17:30',
        title: 'Dịu mát cơn nắng cùng trà trái cây & ép tươi',
        desc: 'Ngồi dưới bóng cây cổ thụ, gọi một ly trà thanh mát hoặc nước ép cóc xí muội chua ngọt là sảng khoái tức thì.',
        itemIds: ['tra-qua-mong', 'tra-dua-luoi-la-dua', 'ep-coc-xi-muoi']
      },
      {
        id: 'evening',
        fromHour: 17.5,
        toHour: 24,
        badge: '🏮 Đêm đèn lồng & Acoustic · 17:30 – 22:30',
        title: 'Chút ngọt êm ấm áp cho buổi tối thong thả',
        desc: 'Khi khu vườn lên đèn mây tre, khách quen thường chọn Latte sánh mịn, trà hoa thơm dịu cùng mẹt bánh tráng rôm rả.',
        itemIds: ['matcha-latte', 'ts-pho-mai-dam', 'banh-trang-met']
      }
    ],

    // Hồ sơ hương vị (Taste Notes) hiển thị khi chạm xem chi tiết món
    categoryTasteNotes: {
      coffee: ['Hạt rang mộc đậm', 'Thơm nồng tự nhiên', 'Chuẩn gu Sài Gòn'],
      latte: ['Sữa tươi sánh mịn', 'Ngọt dịu vừa vặn', 'Hậu béo êm'],
      tea: ['Nền trà thanh khiết', 'Trái cây tươi mát', 'Giải nhiệt nhanh'],
      milktea: ['Đậm hương cốt trà', 'Béo thơm không ngấy', 'Dễ uống'],
      yaourt: ['Lên men dịu mát', 'Chua ngọt cân bằng', 'Tốt cho tiêu hóa'],
      juice: ['Ép tươi nguyên chất', 'Ngọt lành tự nhiên', 'Giàu vitamin'],
      snack: ['Đậm đà bắt vị', 'Làm mới khi gọi', 'Hợp nhâm nhi nhóm']
    },

    categories: [
      {
        id: 'coffee',
        name: 'Cà Phê',
        enName: 'Coffee',
        icon: 'coffee',
        description: 'Đậm vị hạt rang mộc truyền thống & kem muối béo mịn'
      },
      {
        id: 'latte',
        name: 'Latte',
        enName: 'Creamy Latte',
        icon: 'latte',
        description: 'Sữa tươi sánh mịn hòa quyện cốt matcha, cacao, caramel'
      },
      {
        id: 'tea',
        name: 'Trà Trái Cây',
        enName: 'Fruit Tea',
        icon: 'tea',
        description: 'Thanh mát tự nhiên, cực hợp ngồi dưới tán cây buổi trưa chiều'
      },
      {
        id: 'milktea',
        name: 'Trà Sữa',
        enName: 'Milk Tea',
        icon: 'milktea',
        description: 'Đậm hương trà, béo dịu vừa vặn không ngấy'
      },
      {
        id: 'yaourt',
        name: 'Sữa Chua',
        enName: 'Yaourt',
        icon: 'yaourt',
        description: 'Sữa chua lên men dịu mát kết hợp mứt trái cây tươi'
      },
      {
        id: 'juice',
        name: 'Nước Ép & Dừa',
        enName: 'Fresh Juice',
        icon: 'juice',
        description: 'Ép tươi nguyên chất, giữ trọn vị ngọt lành tự nhiên'
      },
      {
        id: 'snack',
        name: 'Ăn Vặt',
        enName: 'Snacks',
        icon: 'snack',
        description: 'Món nhâm nhi rôm rả cùng hội bạn dưới sân vườn'
      }
    ],

    items: [
      // 1. CÀ PHÊ (5 món)
      {
        id: 'cf-den',
        categoryId: 'coffee',
        name: 'Cà phê đen đá / nóng',
        price: 20000,
        hasTempOption: true,
        featured: false,
        desc: 'Cà phê pha đậm truyền thống, thơm nồng hậu ngọt.'
      },
      {
        id: 'cf-sua',
        categoryId: 'coffee',
        name: 'Cà phê sữa đá / nóng',
        price: 25000,
        hasTempOption: true,
        featured: false,
        desc: 'Cà phê đậm quyện sữa đặc béo thơm chuẩn gu Sài Gòn.'
      },
      {
        id: 'bac-xiu',
        categoryId: 'coffee',
        name: 'Bạc xỉu đá / nóng',
        price: 25000,
        hasTempOption: true,
        featured: true,
        badge: 'Dễ uống',
        desc: 'Nhiều sữa thơm béo, thoảng nhẹ hương cà phê dịu dàng.'
      },
      {
        id: 'cf-muoi',
        categoryId: 'coffee',
        name: 'Cà phê muối',
        price: 30000,
        hasTempOption: false,
        featured: true,
        badge: 'Món tủ',
        desc: 'Lớp kem muối mặn nhẹ sánh mịn tôn trọn vị cà phê đậm đà.'
      },
      {
        id: 'redbull',
        categoryId: 'coffee',
        name: 'Redbull',
        price: 25000,
        hasTempOption: false,
        noSugarIce: true,
        featured: false,
        desc: 'Nước tăng lực ướp lạnh sảng khoái tức thì.'
      },

      // 2. LATTE (4 món)
      {
        id: 'matcha-latte',
        categoryId: 'latte',
        name: 'Matcha Latte',
        price: 35000,
        featured: true,
        badge: 'Món tủ',
        desc: 'Trà xanh matcha thơm dịu hòa quyện sữa tươi mát lành.'
      },
      {
        id: 'caramel-latte',
        categoryId: 'latte',
        name: 'Caramel Latte',
        price: 35000,
        featured: false,
        desc: 'Sữa tươi béo nhẹ quyện sốt caramel thơm ngọt ấm áp.'
      },
      {
        id: 'cacao-latte',
        categoryId: 'latte',
        name: 'Cacao Latte',
        price: 35000,
        featured: false,
        desc: 'Cacao nguyên chất đắng nhẹ hòa cùng sữa tươi sánh mịn.'
      },
      {
        id: 'khoai-mon-latte',
        categoryId: 'latte',
        name: 'Khoai môn Latte',
        price: 35000,
        featured: false,
        desc: 'Hương khoai môn bùi thơm dịu ngọt, sắc tím bắt mắt.'
      },

      // 3. TRÀ TRÁI CÂY (8 món)
      {
        id: 'tra-qua-mong',
        categoryId: 'tea',
        name: 'Trà quả mọng',
        price: 35000,
        featured: true,
        badge: 'Best Seller',
        desc: 'Chua ngọt thanh tao từ các loại quả mọng đỏ mọng, giải nhiệt cực đã.'
      },
      {
        id: 'tra-luu-do',
        categoryId: 'tea',
        name: 'Trà lựu đỏ',
        price: 35000,
        featured: true,
        badge: 'Best Seller',
        desc: 'Sắc đỏ rực rỡ, vị trà thanh khiết quyện hương lựu tươi mát.'
      },
      {
        id: 'tra-oi-hong',
        categoryId: 'tea',
        name: 'Trà ổi hồng',
        price: 35000,
        featured: false,
        desc: 'Thơm lừng hương ổi hồng chín mọng, chua ngọt cân bằng.'
      },
      {
        id: 'tra-dau-tay',
        categoryId: 'tea',
        name: 'Trà dâu tây',
        price: 35000,
        featured: false,
        desc: 'Vị dâu tây tươi tắn trên nền trà lài thanh nhẹ.'
      },
      {
        id: 'tra-dua-luoi-la-dua',
        categoryId: 'tea',
        name: 'Trà dưa lưới lá dứa',
        price: 35000,
        featured: true,
        badge: 'Nên thử',
        desc: 'Ngọt mát hương dưa lưới hòa cùng mùi lá dứa thơm dịu rất riêng.'
      },
      {
        id: 'tra-vai-hoa-hong',
        categoryId: 'tea',
        name: 'Trà vải hoa hồng',
        price: 35000,
        featured: false,
        desc: 'Ngọt thanh vị vải kết hợp hương hoa hồng thoang thoảng tinh tế.'
      },
      {
        id: 'tra-dao-mat-ong',
        categoryId: 'tea',
        name: 'Trà đào mật ong',
        price: 35000,
        featured: false,
        desc: 'Trà đào thơm mát dịu cổ họng với vị ngọt thanh từ mật ong.'
      },
      {
        id: 'tra-nhan-huong-lai',
        categoryId: 'tea',
        name: 'Trà nhãn hương lài',
        price: 35000,
        featured: false,
        desc: 'Nền trà ướp hoa lài thanh nhã quyện vị nhãn ngọt giòn.'
      },

      // 4. TRÀ SỮA (5 món)
      {
        id: 'ts-truyen-thong',
        categoryId: 'milktea',
        name: 'Trà sữa truyền thống',
        price: 35000,
        featured: false,
        desc: 'Đậm cốt hồng trà quen thuộc, béo thơm vừa miệng.'
      },
      {
        id: 'ts-o-long',
        categoryId: 'milktea',
        name: 'Trà sữa ô long',
        price: 35000,
        featured: false,
        desc: 'Hương trà ô long rang thanh khiết, hậu trà rõ nét không ngấy.'
      },
      {
        id: 'ts-thai-do',
        categoryId: 'milktea',
        name: 'Trà sữa thái đỏ',
        price: 35000,
        featured: false,
        desc: 'Đậm hương thảo mộc trà Thái đỏ đặc trưng, béo mịn.'
      },
      {
        id: 'ts-gao-rang',
        categoryId: 'milktea',
        name: 'Trà sữa gạo rang',
        price: 35000,
        featured: false,
        desc: 'Thơm bùi mùi gạo rang ấm áp, vị ngọt nhẹ thanh tao.'
      },
      {
        id: 'ts-pho-mai-dam',
        categoryId: 'milktea',
        name: 'Trà sữa phô mai dầm',
        price: 40000,
        featured: true,
        badge: 'Món tủ',
        desc: 'Trà sữa thơm ngậy kết hợp lớp phô mai dầm béo mặn cuốn hút.'
      },

      // 5. SỮA CHUA / YAOURT (3 món)
      {
        id: 'sc-da',
        categoryId: 'yaourt',
        name: 'Sữa chua đá',
        price: 30000,
        featured: false,
        desc: 'Sữa chua đánh đá mát lạnh, chua dịu nhẹ nhàng.'
      },
      {
        id: 'sc-viet-quat',
        categoryId: 'yaourt',
        name: 'Sữa chua việt quất',
        price: 35000,
        featured: false,
        desc: 'Sữa chua sánh mịn quyện sốt việt quất tím thơm ngọt.'
      },
      {
        id: 'sc-dau',
        categoryId: 'yaourt',
        name: 'Sữa chua dâu',
        price: 35000,
        featured: false,
        desc: 'Chua ngọt hài hòa cùng mứt dâu tây đỏ mọng.'
      },

      // 6. NƯỚC ÉP & DỪA TƯƠI (6 món)
      {
        id: 'ep-coc-xi-muoi',
        categoryId: 'juice',
        name: 'Nước ép cóc xí muội',
        price: 35000,
        featured: true,
        badge: 'Giải nhiệt',
        desc: 'Chua thanh vị cóc tươi chấm phá chút mặn ngọt xí muội cực bắt vị.'
      },
      {
        id: 'ep-cam',
        categoryId: 'juice',
        name: 'Nước ép cam',
        price: 35000,
        featured: false,
        desc: 'Cam tươi vắt nguyên chất giàu vitamin C.'
      },
      {
        id: 'ep-thom',
        categoryId: 'juice',
        name: 'Nước ép thơm',
        price: 35000,
        featured: false,
        desc: 'Thơm chín ép tươi ngọt dịu, hương thơm nhiệt đới sảng khoái.'
      },
      {
        id: 'ep-ca-rot',
        categoryId: 'juice',
        name: 'Nước ép cà rốt',
        price: 35000,
        featured: false,
        desc: 'Ngọt tự nhiên, thanh mát và bổ dưỡng.'
      },
      {
        id: 'ep-dua-hau',
        categoryId: 'juice',
        name: 'Nước ép dưa hấu',
        price: 35000,
        featured: false,
        desc: 'Đỏ tươi mát ngọt, xua tan cái nắng Sài Gòn.'
      },
      {
        id: 'dua-tuoi',
        categoryId: 'juice',
        name: 'Dừa tươi',
        price: 35000,
        noSugarIce: true,
        featured: false,
        desc: 'Nước dừa tươi mát lành thanh khiết tự nhiên.'
      },

      // 7. ĂN VẶT (2 món)
      {
        id: 'banh-trang-muoi-ot',
        categoryId: 'snack',
        name: 'Bánh tráng muối ớt',
        price: 15000,
        isFood: true,
        featured: false,
        desc: 'Cay mặn đậm đà, món nhâm nhi vui miệng khi trò chuyện.'
      },
      {
        id: 'banh-trang-met',
        categoryId: 'snack',
        name: 'Bánh tráng mẹt',
        price: 40000,
        isFood: true,
        featured: true,
        badge: 'Đi nhóm',
        desc: 'Mẹt bánh tráng đầy đặn nhiều đồ ăn kèm cho nhóm bạn cùng thưởng thức.'
      }
    ],

    gallery: [
      {
        src: './assets/images/gallery/san-vuon-tan-cay.jpg',
        title: 'Khoảng sân gỗ dưới tán cây cổ thụ',
        caption: 'Bóng mát tự nhiên cả ngày dài với ghế xếp gỗ & canvas mộc mạc'
      },
      {
        src: './assets/images/gallery/goc-guong-troi.jpg',
        title: 'Góc gương bầu trời & sỏi trắng',
        caption: 'Góc check-in đặc trưng phản chiếu mây trời giữa vườn hoa tươi'
      },
      {
        src: './assets/images/gallery/den-long-acoustic.jpg',
        title: 'Đêm lên đèn lồng & nhạc Acoustic',
        caption: 'Không gian lung linh, ấm cúng mỗi tối dưới những chùm đèn mây tre'
      },
      {
        src: './assets/images/gallery/san-vuon-nang.jpg',
        title: 'Nắng xuyên qua kẽ lá',
        caption: 'Góc nhìn từ tầng lửng gỗ xuống khu vườn rợp bóng dây leo'
      },
      {
        src: './assets/images/gallery/san-go-cau-thang.jpg',
        title: 'Lối cầu thang gỗ & góc ngồi riêng tư',
        caption: 'Thoáng đãng, rộng rãi cho cả buổi hẹn đôi lẫn hội nhóm bạn bè'
      }
    ]
  };
});
