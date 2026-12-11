/**
 * CardKit — CardSkins.js — mặt lưng bài và màu nỉ bàn mua bằng coin.
 *
 * Đây là CHỖ TIÊU COIN của cả sáu game bài. Trước file này, coin chỉ có đường
 * vào (thắng ván, điểm danh, nút x2, nút +40 ngoài sảnh) mà không có đường ra;
 * một cái ví chỉ biết phình lên là một cái ví người chơi thôi nhìn, và khi họ
 * thôi nhìn ví thì mọi nút "xem quảng cáo lấy coin" cũng mất luôn nghĩa.
 *
 * Giá lấy đúng hai hằng số đã khai từ đợt Klondike đầu tiên và bỏ không từ đó
 * tới giờ: KlondikeDefs.PRICE_CARD_BACK (1200) và PRICE_FELT (2400).
 * 18/09 (econ-sim bo D): 500/800 -> 1200/2400 - nguoi choi deu (3 tran/ngay)
 * mua ao dau tien ngay 3-6, nen dau tien ngay ~16-30; ca bo 7 ao + 4 nen =
 * 18.000 coin, du de choi vai thang.
 *
 * ── VÌ SAO ĐỒ TRANG TRÍ CHỨ KHÔNG PHẢI ĐỒ MẠNH LÊN ──────────────────────
 *
 * Bán booster (thêm undo, thêm hint, thêm chip) thì người chơi mua xong ván
 * dễ hẳn đi, mà sáu game này đều là game một mình đấu với bot — làm ván dễ đi
 * là làm mất luôn thứ duy nhất khiến họ mở lại app. Đồ trang trí thì tiêu bao
 * nhiêu cũng không đụng vào độ khó, và nó ở lại trên màn hình MỖI ván sau đó,
 * nên người chơi thấy được mình đã tiêu tiền vào đâu.
 *
 * ── VÌ SAO NỈ BÀN LÀ MÓN ĐẮT HƠN ─────────────────────────────────────────
 *
 * Lưng bài chỉ thấy khi có lá úp; ván Klondike chơi tới cuối thì gần như không
 * còn lá úp nào. Nỉ bàn thì phủ toàn màn, mọi lúc, ở CẢ SÁU game và cả sảnh.
 * Nó là món đổi diện mạo mạnh nhất trong túi, nên đắt hơn là đúng.
 *
 * ── MỘT VÍ, MỘT TỦ ĐỒ, SÁU GAME ──────────────────────────────────────────
 *
 * Mua nỉ ở Solitaire thì Tonk cũng đổi nỉ. Cùng lý do mà CardProfile để chung
 * một ví: người chơi coi tab CARDS là MỘT app, mua đồ ở đây mà sang cửa bên
 * cạnh nó biến mất là một sự khó hiểu không cần thiết.
 */

var CardSkins = (function () {

    /**
     * Lưng bài. Màu là màu NHUỘM — khung "back" trong atlas được đóng ở dạng
     * trắng-xám (xem tools/pack_cardkit_atlas.py, BACK_TINT trắng) rồi nhuộm
     * lúc chạy bằng setColor. Nhuộm là phép NHÂN, nên atlas phải trắng: nếu
     * atlas đã đỏ sẵn như bản trước thì nhân với xanh ra một màu nâu bùn chứ
     * không ra xanh, và cả bộ skin thành vô nghĩa.
     *
     * 'red' phải đứng đầu và phải MIỄN PHÍ: nó chính là màu đang có, nên người
     * chơi cũ mở app lên không thấy bộ bài của mình bỗng đổi màu.
     */
    // 12/09: lung bai LA ANH cua Tongits Go (res/Tonk/backs, tools/extract_skins_art.py).
    // `color` la mau du phong khi game khong co file (phan CDN khong chua res/Tonk).
    //
    // 16/09 (anh gui bo anh moi): bay la dang ban doi het sang bo lung tram
    // (sao / vuong mien / hoa / tia set / tulip...). ID GIU NGUYEN - ai dang dung
    // skin nao van dung skin do, chi doi file anh + ten hien thi + mau du phong;
    // doi id la ca lang mat skin da mua vi CardProfile luu THEO ID.
    // Hai la nua trong bo (tulip.png, wave.png) tung nam san trong res ma chua
    // dang ky ban; 27/09 da xoa khoi res/Tonk/backs cho nhe phan tai (moi game bai
    // deu keo ca thu muc backs). Muon them lai thi lay tu git (commit truoc 27/09).
    var BACKS = [
        { id: 'red',     name: 'CLASSIC',  color: [176,  38,  48], price: 0 },
        { id: 'dots',     name: 'CROWN',     color: [225,  70,  70], price: 1200, img: 'res/Tonk/backs/crown.png' },
        { id: 'xmas',     name: 'BOLT',      color: [120, 180,  60], price: 1200, img: 'res/Tonk/backs/bolt.png' },
        { id: 'unicorn',  name: 'BLOOM',     color: [ 70, 150, 220], price: 1200, img: 'res/Tonk/backs/bloom.png' },
        { id: 'shield',   name: 'STAR',      color: [190,  70, 150], price: 1200, img: 'res/Tonk/backs/star.png' },
        { id: 'cake',     name: 'HEART',     color: [235,  70, 110], price: 1200, img: 'res/Tonk/backs/heart.png' },
        { id: 'paw',      name: 'DAISY',     color: [240, 140,  50], price: 1200, img: 'res/Tonk/backs/daisy.png' },
        { id: 'diamond',  name: 'DIAMOND',   color: [170,  60, 140], price: 1200, img: 'res/Tonk/backs/diamond.png' }
    ];

    /**
     * Nỉ bàn. Mỗi bộ ba màu, KHÔNG phải một:
     *
     *   felt — nền phẳng phủ toàn màn.
     *   lit  — quầng sáng giữa bàn (CardTable._buildFelt vẽ mười vòng elip mờ
     *          dần bằng màu này). Phải SÁNG HƠN felt rõ rệt, không thì quầng
     *          sáng biến mất và bàn phẳng lì.
     *   hud  — thanh trên cùng. Phải là bản TỐI HƠN của felt: để nguyên xanh lá
     *          trên nỉ đỏ thì thanh HUD đọc như của một game khác dán đè lên.
     *
     * Ba màu này đi thành bộ chứ không suy ra bằng công thức nhân/chia độ sáng:
     * chia độ sáng máy móc thì nỉ xám ra quầng sáng xám (vô hình) và nỉ đỏ ra
     * HUD hồng.
     */
    // 12/09: nen ban = ANH (bg) cho cac game vo Tongits Go; mau felt/lit/hud van
    // dung cho game ve ni bang DrawNode (Klondike...).
    // 18/09 (anh chot): ni MAC DINH la ni XANH LA (CASINO) cho moi game; BEACH
    // (anh bai bien xanh duong, id 'green' la ten cu) thanh hang ban. Bo mien
    // phi luon la FELTS[0] - `_store` seed va `_find` roi ve day.
    var FELTS = [
        { id: 'casino', name: 'CASINO',
          felt: [ 21,  78,  48], lit: [ 74, 166, 112], hud: [ 12,  38,  27], price: 0,
          bg: 'res/Tonk/felt_casino.jpg' },
        { id: 'green', name: 'BEACH',
          felt: [ 21,  68,  48], lit: [ 74, 156, 112], hud: [ 12,  38,  27], price: 2400,
          bg: 'res/Tonk/table_bg.jpg' },
        { id: 'garden', name: 'GARDEN',
          felt: [ 60,  40,  20], lit: [180, 140,  90], hud: [ 30,  20,  10], price: 2400,
          bg: 'res/Tonk/felt_garden.jpg' },
        { id: 'carpet', name: 'CARPET',
          felt: [ 66,  20,  30], lit: [170,  88,  86], hud: [ 38,  11,  17], price: 2400,
          bg: 'res/Tonk/felt_carpet.jpg' },
        { id: 'ocean', name: 'OCEAN',
          felt: [ 17,  60,  96], lit: [ 72, 144, 196], hud: [  9,  30,  50], price: 2400,
          bg: 'res/Tonk/felt_ocean.jpg' }
    ];
    /**
     * 18/09 (anh chot): TriPeaks co THEME RIENG va KHONG doc tu tu do.
     *
     * Hai game khung doc khong ban nen ban nua, nen chung khong con duong nao
     * doi mau - de nguyen thi Klondike va TriPeaks xanh la y het nhau, mo len
     * khong biet dang o game nao. Klondike giu xanh la (CASINO), TriPeaks lay
     * tim dem: khac han ma van la mau toi cho la bai noi len.
     *
     * Khong them vao FELTS: FELTS chinh la bay hang cua CardShop, them vao do
     * la bay ban mot mon khong ai mua duoc.
     */
    var FIXED_FELT = {
        tripeaks: { id: 'nightfall', name: 'NIGHTFALL',
                    felt: [ 34,  28,  72], lit: [124, 104, 212],
                    hud:  [ 18,  15,  40], price: 0,
                    // Ni tim ma nut van xanh la thi hai mau danh nhau ngay o
                    // sanh. Chi theme nao KHAI BAO hai khoa nay moi doi mau
                    // nut; chin game con lai khong khai nen giu nguyen bo xanh
                    // la cu cua CardTable.
                    btn:  [ 84,  62, 168], btnEdge: [168, 146, 246],
                    panel: [ 26,  20,  54] }
    };

    var _frames = {};

    /**
     * 16/09 (anh chot): la CLASSIC khong phai ANH - no la khung "back" trang cua
     * atlas roi NHUOM mau, nen moi game cho mot mau rieng, nhin lung bai la biet
     * dang o game nao. Hearts do va Spades den/xam la anh chi dinh; sau game con
     * lai chia deu pho mau cho khong ai trung ai.
     *
     * Khoa la id game cua CardProfile (xem GAMES trong CardProfile.js). Game nao
     * khong co trong bang (Klondike / TriPeaks) thi giu nguyen mau do co dien.
     */
    var CLASSIC_TINT = {
        hearts:   [186,  40,  48],      // do - chat bai co
        spades:   [ 58,  62,  72],      // den xam
        tongits:  [ 26, 132,  78],      // xanh la
        tonk:     [ 38,  92, 182],      // xanh duong
        poker:    [112,  58, 168],      // tim
        pusoy:    [ 18, 130, 142],      // xanh ngoc
        pusoydos: [214, 106,  32],      // cam
        gin:      [198, 150,  30],      // vang
        tripeaks: [ 92,  72, 190]       // tim - khop theme NIGHTFALL (18/09)
    };

    /**
     * 18/09 (anh chot): ten lung bai RIENG cho hai game doc.
     *
     * Bay cai ten CROWN / BOLT / BLOOM / STAR / HEART / DAISY / DIAMOND la ten
     * cua BAY TAM ANH trong bo art Tongits Go. Hai game doc khong goi kem bo
     * anh do (cdn-parts.json chi cho chung res/CardKit), nen o day lung bai la
     * khung trang cua atlas duoc NHUOM mau - nguoi choi thay bay o mau phang ma
     * ten lai la 'CROWN', 'BOLT'. Giu nguyen hinh, doi ten thanh ten MAU.
     *
     * Khoa van la id cu nen ai da mua gi thi van giu nguyen mon do.
     */
    /**
     * 19/09 (anh chot): hai game doc dung y het lung bai cua ban NGANG - ca
     * hinh lan ten.
     *
     * 18/09 o day tung co mot bang doi ten rieng (RUBY/CORAL/LIME...) vi
     * cdn-parts.json chi goi `res/CardKit` cho Klondike/TriPeaks, nen bay tam
     * anh trong `res/Tonk/backs` khong toi may va lung bai rot ve o mau phang.
     * Nay da them `res/Tonk/backs` vao phan cua hai game do, anh toi noi, nen
     * ten goc (CROWN / BOLT / BLOOM / STAR / HEART / DAISY / DIAMOND) lai dung
     * voi cai mat nhin thay - va mot mon hang chi con MOT ten tren ca muoi game.
     */
    var BACK_NAME_BY_GAME = {};

    var HUD_ALPHA = 235;        // giữ nguyên độ đục cũ của CardTable.HUD_BG

    function _find(list, id) {
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return list[0];         // hồ sơ hỏng / id lạ thì rơi về bộ miễn phí
    }

    /**
     * Tủ skin của GAME ĐANG ĐỨNG (15/09: mỗi game một tủ, xem CardProfile).
     * Bù khoá thiếu cho hồ sơ đời trước.
     */
    function _store() {
        var s = CardProfile.skins();
        if (!s.back) s.back = BACKS[0].id;
        // 14/09: lung 'TONGITS' (chu Tongits Go) da bo khoi tu hang.
        var okBack = false;
        for (var bi = 0; bi < BACKS.length; bi++) if (BACKS[bi].id === s.back) okBack = true;
        if (!okBack) s.back = BACKS[0].id;
        // 18/09: ho so doi truoc dang o BEACH (mac dinh cu) thi keo ve CASINO
        // MOT lan (co `feltV2`); ai da mua ni khac thi giu nguyen lua chon.
        if (!s.feltV2) {
            s.feltV2 = 1;
            if (!s.felt || s.felt === 'green') s.felt = FELTS[0].id;
        }
        if (!s.felt) s.felt = FELTS[0].id;
        // Hai bộ miễn phí luôn nằm trong tủ. Ghi thẳng vào `owned` chứ không
        // xử lý riêng "price === 0" ở chỗ kiểm tra: một chỗ quyết định thì
        // không bao giờ có cảnh nút bảo "đã mua" mà hàm mua lại bảo "chưa".
        if (!(s.owned instanceof Array)) s.owned = [];
        var seed = ['back:' + BACKS[0].id, 'felt:' + FELTS[0].id], i;
        for (i = 0; i < seed.length; i++) {
            if (s.owned.indexOf(seed[i]) < 0) s.owned.push(seed[i]);
        }
        return s;
    }

    return {

        BACKS: BACKS,
        FELTS: FELTS,

        /* ── đang chọn gì ─────────────────────────────────────────────── */

        /** Bản ghi lưng bài đang chọn (cả object, không phải id). */
        back: function () { return _find(BACKS, _store().back); },

        /** Ten hien thi cua mot lung bai o game DANG DUNG (xem BACK_NAME_BY_GAME). */
        backName: function (sk) {
            var m = BACK_NAME_BY_GAME[CardProfile.cur()];
            return (m && m[sk.id]) || sk.name;
        },

        /** Bản ghi nỉ đang chọn (game có theme riêng thì trả theme đó). */
        feltSkin: function () {
            var fx = FIXED_FELT[CardProfile.cur()];
            if (fx) return fx;
            return _find(FELTS, _store().felt);
        },

        /**
         * cc.Color để nhuộm khung "back".
         *
         * Trả cc.Color mới mỗi lần chứ không giữ sẵn một cái dùng chung: JSB
         * cầm THAM CHIẾU khi setColor, nên một chỗ nào đó lỡ sửa .r của màu
         * dùng chung là đổi màu lưng bài ở mọi lá đang nằm trên bàn.
         */
        /** File co trong goi khong (JSB); tren trinh duyet coi nhu co. */
        fileOk: function (path) {
            try {
                if (typeof jsb !== 'undefined' && jsb.fileUtils) return jsb.fileUtils.isFileExist(path);
            } catch (e) { }
            return true;
        },
        /** Khung anh lung bai cua skin dang chon (null = dung khung atlas + nhuom mau). */
        backImgFrame: function (sk) {
            sk = sk || this.back();
            if (!sk.img || !this.fileOk(sk.img)) return null;
            if (_frames[sk.id]) return _frames[sk.id];
            var tex = cc.textureCache.addImage(sk.img);
            if (!tex) return null;
            var f = new cc.SpriteFrame(tex, cc.rect(0, 0, tex.width, tex.height));
            // JSB: doi tuong native cua SpriteFrame chi song nho sprite dang giu;
            // ban truoc bi huy la frame trong cache thanh "Invalid Native Object"
            // ngay dong dau ban sau (soi 14/09, Pusoy van #24). Cat vao
            // spriteFrameCache de cocos giu ho suot doi app.
            var key = 'cardskin_back_' + sk.id;
            cc.spriteFrameCache.addSpriteFrame(f, key);
            f = cc.spriteFrameCache.getSpriteFrame(key) || f;
            _frames[sk.id] = f;
            return f;
        },
        /**
         * Mau nhuom cua mot lung bai. Rieng la CLASSIC lay mau THEO GAME DANG
         * DUNG (CLASSIC_TINT) - cua hang cung goi ham nay de o mau khop voi bai
         * that tren ban.
         */
        tintOf: function (sk) {
            sk = sk || this.back();
            if (sk.id === BACKS[0].id) {
                var t = CLASSIC_TINT[CardProfile.cur()];
                if (t) return t;
            }
            return sk.color;
        },
        backColor: function () {
            var c = this.tintOf();
            return cc.color(c[0], c[1], c[2], 255);
        },

        /* ── tủ đồ ────────────────────────────────────────────────────── */

        owns: function (kind, id) {
            return _store().owned.indexOf(kind + ':' + id) >= 0;
        },

        price: function (kind, id) {
            return _find(kind === 'back' ? BACKS : FELTS, id).price | 0;
        },

        /**
         * Mua. Trả true nếu vừa trừ tiền xong.
         *
         * Đã có rồi thì trả FALSE chứ không trả true "cho tiện": chỗ gọi phân
         * biệt được hai ca này để còn chọn giữa hoạt cảnh mua và hoạt cảnh
         * đổi. Mua hai lần cùng một món là mất 500 coin không lấy lại được.
         */
        buy: function (kind, id) {
            if (this.owns(kind, id)) return false;
            var p = this.price(kind, id);
            if (!CardProfile.spend(p)) return false;
            _store().owned.push(kind + ':' + id);
            CardProfile.touch();
            CardProfile.flush();    // tiêu tiền thì ghi NGAY, xem CardProfile
            return true;
        },

        /** Chọn món đã có. Trả false nếu chưa mua. */
        select: function (kind, id) {
            if (!this.owns(kind, id)) return false;
            var s = _store();
            s[kind === 'back' ? 'back' : 'felt'] = id;
            CardProfile.touch();
            CardProfile.flush();
            return true;
        },

        selected: function (kind) {
            return kind === 'back' ? _store().back : _store().felt;
        },

        /* ── màu bàn ──────────────────────────────────────────────────── */

        felt:    function () { var c = this.feltSkin().felt; return cc.color(c[0], c[1], c[2], 255); },
        feltLit: function () { var c = this.feltSkin().lit;  return cc.color(c[0], c[1], c[2], 255); },
        hudBg:   function () { var c = this.feltSkin().hud;  return cc.color(c[0], c[1], c[2], HUD_ALPHA); },

        /** Nen bang phu cua theme (null = giu mau mac dinh). */
        panelColor: function () {
            var c = this.feltSkin().panel;
            if (!c) return null;
            return cc.color(c[0], c[1], c[2], 246);
        },

        /** Mau nen nut cua theme (null = giu bo mac dinh cua CardTable). */
        btnColor: function (edge) {
            var sk = this.feltSkin();
            var c = edge ? sk.btnEdge : sk.btn;
            if (!c) return null;
            return cc.color(c[0], c[1], c[2], edge ? 220 : 240);
        },

        /** Tô một DrawNode thành tấm nỉ đầy đủ: nền phẳng + quầng sáng giữa.
         *
         * Gom về đây vì bảy chỗ đang chép cùng một vòng lặp elip: CardTable và
         * sáu sảnh. Chép bảy lần thì đổi màu nỉ phải sửa bảy chỗ, mà sót một
         * chỗ là một màn hình lạc tông giữa bộ — đúng kiểu lỗi không ai soi ra
         * vì mỗi màn nhìn riêng đều bình thường.
         *
         * `d` được CLEAR trước khi vẽ, nên gọi lại chính hàm này là cách tô lại
         * nỉ sau khi người chơi đổi skin, không cần dựng DrawNode mới. Dựng mới
         * mỗi lần đổi là dồn rác đúng kiểu đã gây SIGSEGV ở
         * drawnode-ve-lai-moi-khung-lam-crash.
         */
        paintFelt: function (d, W, H, opts) {
            opts = opts || {};
            var rings = opts.rings || 10;
            var peak  = (opts.glow === undefined) ? 16 : opts.glow;
            var base  = this.felt(), lit = this.feltLit();

            d.clear();
            d.drawRect(cc.p(0, 0), cc.p(W, H), base, 0, base);

            var cx = (opts.cx === undefined) ? W / 2 : opts.cx;
            var cy = (opts.cy === undefined) ? H * 0.52 : opts.cy;
            var rx = W * (opts.rx || 0.62), ry = H * (opts.ry || 0.40);

            // drawPoly, KHÔNG drawSolidPoly — JSB không có hàm đó và nó ném lỗi
            // câm trên bản release (memory jsb-khong-co-drawsolidpoly).
            for (var i = rings; i >= 1; i--) {
                var t = i / rings, pts = [];
                for (var a = 0; a < 40; a++) {
                    var th = a * Math.PI * 2 / 40;
                    pts.push(cc.p(cx + Math.cos(th) * rx * t, cy + Math.sin(th) * ry * t));
                }
                var c = cc.color(lit.r, lit.g, lit.b, Math.round(peak * (1 - t) + 4));
                d.drawPoly(pts, c, 0, c);
            }
        }
    };
})();

/**
 * ── BA HẰNG SỐ CỦA CardTable BIẾN THÀNH HÀM ĐỌC ─────────────────────────
 *
 * CardTable.FELT / FELT_LIT / HUD_BG được khai ở cuối CardTable.js như ba giá
 * trị chết. Sau file này chúng thành thuộc tính CHỈ ĐỌC lấy màu từ skin đang
 * chọn. Mười ba chỗ đang đọc ba khoá đó (CardTable, sáu sảnh, bảng chọn màn
 * TriPeaks...) không phải sửa một dòng nào, và quan trọng hơn: game bài thứ
 * bảy viết sau này cũng tự đúng màu mà không cần ai nhớ nhắc.
 *
 * Vì sao là thuộc tính đọc-lười chứ không phải gán đè một lần lúc nạp file:
 * gán đè thì phải chọn một thời điểm, mà thời điểm nào cũng sai một ca — gán
 * lúc nạp file thì đổi skin giữa phiên không ăn, gán trong ctor của CardTable
 * thì sáu SẢNH không đi qua đó (sảnh kế thừa cc.Layer, không kế thừa
 * CardTable). Đọc lười thì không có thời điểm nào để chọn sai.
 *
 * Bọc try/catch vì đây là thứ duy nhất trong cả nhóm bài phụ thuộc vào
 * Object.defineProperty chạy được trên đối tượng lớp do cc.Class sinh ra. Hỏng
 * thì rơi về đúng ba màu xanh lá cũ — bộ skin mất tác dụng, nhưng không có màn
 * hình nào đen.
 */
try {
    var _PANEL_DEF = CardTable.PANEL;
    Object.defineProperty(CardTable, 'PANEL', {
        get: function () { return CardSkins.panelColor() || _PANEL_DEF; },
        configurable: true
    });
    var _BTN_DEF  = CardTable.BTN;
    var _EDGE_DEF = CardTable.BTN_EDGE;
    Object.defineProperty(CardTable, 'BTN', {
        get: function () { return CardSkins.btnColor(false) || _BTN_DEF; },
        configurable: true
    });
    Object.defineProperty(CardTable, 'BTN_EDGE', {
        get: function () { return CardSkins.btnColor(true) || _EDGE_DEF; },
        configurable: true
    });
    Object.defineProperty(CardTable, 'FELT', {
        get: function () { return CardSkins.felt(); }, configurable: true
    });
    Object.defineProperty(CardTable, 'FELT_LIT', {
        get: function () { return CardSkins.feltLit(); }, configurable: true
    });
    Object.defineProperty(CardTable, 'HUD_BG', {
        get: function () { return CardSkins.hudBg(); }, configurable: true
    });
} catch (e) {
    cc.log('CardSkins: khong gan duoc mau ni dong - giu mau mac dinh (' + e + ')');
}
