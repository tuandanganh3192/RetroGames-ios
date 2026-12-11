/**
 * CardKit — CardShop.js — cửa hàng skin dùng chung của sáu game bài.
 *
 * Một lớp phủ tự chứa: gọi CardShop.open(layer) ở bất cứ sảnh hay bàn chơi nào
 * là ra đúng một cái tủ đồ, và mua ở game nào cũng dùng được ở năm game kia
 * (xem đầu CardSkins.js — một ví, một tủ, sáu game).
 *
 * ── VÌ SAO ĐO TỪ cc.winSize CHỨ KHÔNG TỪ Defs.W CỦA GAME ────────────────
 *
 * Sáu game có sáu file Defs, và Defs.W của Spades/Gin/Tonk từng ghim cứng 800
 * trong khi màn thật rộng 958 — đúng cái lỗi #570 làm ba cái sảnh bỏ không 158
 * điểm bên phải. File này KHÔNG đọc Defs của ai cả; nó đo màn thật rồi tự kẹp
 * kích thước, nên chạy đúng ở cả khung dọc 500x800 (Klondike, TriPeaks) lẫn
 * khung ngang 800x500 (Tonk, Spades, Hearts, Gin).
 *
 * ── VÌ SAO MỘT LISTENER CHO CẢ BẢNG ─────────────────────────────────────
 *
 * Chín ô hàng hoá cộng nút đóng là mười nút. Mười cc.EventListener chồng lên
 * nhau trên cùng một lớp phủ thì thứ tự nuốt chạm phụ thuộc thứ tự đăng ký —
 * thứ không nhìn thấy được lúc đọc code, và đã là nguồn của cả một lớp lỗi
 * "bấm nút này ăn nút kia". Ở đây một listener duy nhất trên nền mờ, nuốt sạch,
 * rồi tự dò ô nào chứa điểm chạm.
 *
 * ── VÌ SAO CHỮ TOÀN ASCII ───────────────────────────────────────────────
 *
 * font_helve.ttf chỉ có 246 codepoint. Thiếu glyph thì nó không vẽ ô tofu mà
 * vẽ nguyên đoạn "Font chữ UTM sử dụng / Bảng mã UNICODE" nướng sẵn trong file
 * (#553). Cả nhóm bài chỉ dùng ASCII cho nhãn — kể cả dấu nhân, dấu mũi tên.
 */

var CardShop = (function () {

    var _open = null;               // node đang mở, null nếu đóng
    var _ask = null;                // 02/10 (#F): hộp hỏi "BUY X?" đang mở trên tủ, null nếu không

    /* ── bảng màu ─────────────────────────────────────────────────────── */

    // Nền bảng và màu nút đã về CardTable (PANEL / BTN*), chỗ này chỉ còn màu
    // riêng của gian hàng.
    var C_TITLE = cc.color(255, 214, 0, 255);
    var C_LABEL = cc.color(150, 176, 158, 255);
    var C_NAME  = cc.color(236, 240, 236, 255);
    var C_SEL   = cc.color(255, 214, 0, 255);   // viền món đang dùng
    var C_LOCK  = cc.color(96, 118, 104, 255);  // viền món chưa mua
    var C_POOR  = cc.color(214, 96, 88, 255);   // giá khi không đủ tiền

    /**
     * Cụm giá "[xu] 500" CĂN GIỮA quanh `cx`.
     *
     * Phải xếp lại mỗi lần đổi chữ vì "500" và "TAP TO USE" lệch nhau bảy ký
     * tự; ghim cứng vị trí icon thì lúc thì icon dính chữ, lúc thì hở một
     * khoảng trắng to (cùng lý do đã ghi ở CardAssets.coinTag).
     */
    /**
     * Do NHAC chu khi dat canh mot icon tron.
     *
     * 20/09 (anh: "icon coin va text coin ko thang hang"). `ccui.Text` neo 0,5
     * can giua O CHU, ma o chu gom ca khoang chua duoi danh cho phan duoi cua
     * g/y/p - chu so thi khong dung den khoang do. Icon lai la mot hinh tron
     * can giua HINH HOC. Dat hai thu do cung mot `y` thi mat doc ra lech.
     *
     * 0,1 co chu la con so da qua tay anh o nut UNBLOCK (xem TonkUi.tableButton,
     * muc "NHAC CHU tren nut deo huy hieu") - dung lai dung so do chu khong doan
     * mot so moi, va dat o MOT cho de vi tien va dong gia khong bao gio lech
     * nhau mot cach khac nhau.
     */
    function _inkLift(size) { return Math.round(size * 0.1); }

    function _priceTag(parent, cx, y, font, size, mkCoin, ax) {
        var ic = (mkCoin || CardAssets.makeCoin)(Math.round(size * 1.15));
        var iw = ic ? Math.round(size * 1.15) : 0;
        if (ic) parent.addChild(ic);

        var lb = new ccui.Text('', font, size);
        lb.setAnchorPoint(0, 0.5);
        lb.setPositionY(y + _inkLift(size));
        parent.addChild(lb);

        // 20/09: `ax` = 0,5 (mac dinh, can giua quanh `cx`) hoac 0 (`cx` la mep
        // TRAI). Bo cuc ngang moi xep gia trong mot cot chu can trai, ma can
        // giua o do thi cac dong gia so le nhau theo do dai con so.
        ax = (ax === undefined) ? 0.5 : ax;
        var gap = 4;
        return {
            set: function (text, showCoin, col) {
                lb.setString(text);
                lb.setColor(col);
                var lw = lb.getContentSize().width;
                var w = (showCoin ? iw + gap : 0) + lw;
                var x0 = cx - w * ax;
                if (ic) {
                    ic.setVisible(!!showCoin);
                    ic.setPosition(x0 + iw / 2, y);
                }
                lb.setPositionX(x0 + (showCoin ? iw + gap : 0));
            }
        };
    }

    /**
     * Lá bài mẫu cao `h` điểm, nhuộm màu `rgb`.
     *
     * Dựng tay chứ không gọi CardAssets.makeBack(): makeBack nhuộm theo món
     * ĐANG CHỌN, mà cả năm ô ở đây đều phải hiện màu của riêng nó — dùng
     * makeBack là năm ô ra năm lá đỏ giống hệt nhau.
     *
     * Viền là sprite CON và cha KHÔNG bật cascade color, nên viền xám giữ
     * nguyên màu dù lá nhuộm gì. Xem đầu tools/pack_cardkit_atlas.py.
     */
    function _backSwatch(rgb, h, sk) {
        var bf = sk ? CardSkins.backImgFrame(sk) : null;
        if (bf) {
            var si = new cc.Sprite(bf);
            si.setScale(h / CardAssets.SRC_H);
            si.setCascadeOpacityEnabled(true);
            return si;
        }
        var f = CardAssets.backFrame();
        var s = f ? new cc.Sprite(f) : new cc.Sprite();
        s.setColor(cc.color(rgb[0], rgb[1], rgb[2], 255));
        s.setScale(h / CardAssets.SRC_H);
        // cascadeColor để TẮT (viền phải giữ màu xám riêng), nhưng cascade
        // OPACITY thì phải BẬT — không thì lúc làm mờ lá chưa mua, thân lá mờ
        // đi còn viền vẫn đục, nhìn như lá bị thủng ruột.
        s.setCascadeOpacityEnabled(true);
        var e = CardAssets.edgeFrame();
        if (e) {
            var edge = new cc.Sprite(e);
            edge.setPosition(CardAssets.SRC_W / 2, CardAssets.SRC_H / 2);
            s.addChild(edge);
        }
        return s;
    }

    /** Miếng nỉ mẫu: nền + quầng sáng + vệt HUD tối ở mép trên. */
    function _feltSwatch(dn, sk, x, y, w, h) {
        var base = cc.color(sk.felt[0], sk.felt[1], sk.felt[2], 255);
        CardTable.roundRect(dn, x, y, w, h, 5, base);

        var cx = x + w / 2, cy = y + h * 0.46;
        var rx = w * 0.40, ry = h * 0.34;
        for (var i = 4; i >= 1; i--) {
            var t = i / 4, pts = [];
            for (var a = 0; a < 24; a++) {
                var th = a * Math.PI * 2 / 24;
                pts.push(cc.p(cx + Math.cos(th) * rx * t, cy + Math.sin(th) * ry * t));
            }
            var c = cc.color(sk.lit[0], sk.lit[1], sk.lit[2],
                             Math.round(30 * (1 - t) + 8));
            dn.drawPoly(pts, c, 0, c);
        }

        var hud = cc.color(sk.hud[0], sk.hud[1], sk.hud[2], 255);
        dn.drawRect(cc.p(x + 1, y + h - 9), cc.p(x + w - 1, y + h - 1), hud, 0, hud);
    }

    return {

        isOpen: function () { return !!(_open && _open.alive()); },

        /** 02/10 (#F): hộp hỏi "BUY X?" đang mở trên tủ đồ. */
        asking: function () { return !!(_ask && _ask.alive()); },

        /** Cho tools/table-run.js: bảng tủ đồ đang mở (có `.tiles` = ô hàng). */
        _sheet: function () { return _open; },

        /**
         * 02/10 (play test vong 3 #F): phím back cứng khi tủ đồ đang mở. Hộp hỏi
         * "BUY X?" đang mở thì back = CANCEL - đóng hộp, GIỮ tủ (luật "hộp hỏi đang
         * mở thì back là NO"). Trước đây mọi chỗ bắt phím back gọi thẳng close():
         * tủ bên dưới đóng, hộp hỏi mồ côi trên sảnh; bấm BUY vẫn trừ tiền rồi
         * `use` chạm nhãn của tủ đã giải phóng - JSB ném "Invalid Native Object",
         * ví trên sảnh không đổi số (gặp thật Pusoy 11:53).
         */
        back: function () {
            if (this.asking()) { _ask.close(); _ask = null; return; }
            this.close();
        },

        close: function () {
            // 02/10 (#F): đóng tủ thì đóng luôn hộp hỏi - không để nó mồ côi.
            if (_ask && _ask.alive()) _ask.close();
            _ask = null;
            if (_open) _open.close();
            _open = null;
        },

        /**
         * Mở tủ đồ trên `parent`.
         *
         * @param opts {
         *   font:     ttf, mặc định CardTable.FONT
         *   z:        thứ tự vẽ, mặc định CardTable.Z_POPUP
         *   onChange: gọi sau MỌI lần mua hoặc đổi món. Chỗ gọi dùng nó để tô
         *             lại nỉ (CardSkins.paintFelt) và cập nhật ví trên HUD.
         *   onClose:  gọi khi bảng đóng.
         *   extra:    món TIÊU HAO riêng của game, hoặc bỏ trống. Xem ghi chú
         *             "hàng tiêu hao" ngay dưới đây.
         *             { label, sub, price, count: fn -> số, buy: fn -> bool }
         * }
         * Trả về đối tượng sheet của CardTable.sheet.
         */
        open: function (parent, opts) {
            opts = opts || {};
            if (this.isOpen()) this.close();

            var self = this;
            var font = opts.font || CardTable.FONT;
            var W = cc.winSize.width;

            // Mặt bài và nỉ bàn là hàng CHUNG của cả sáu game, nhưng bốn game có
            // thêm đúng một món tiêu hao của riêng nó (Gin/Spades/Hearts/Tonk bán
            // PEEK). Bày nó ở đây chứ không dựng một quầy thứ hai ngoài sảnh:
            // sảnh mới chỉ có ba cửa, thêm cửa thứ tư cho một món hàng là đi
            // ngược đúng cái việc đang làm. "Chỗ tiêu tiền" phải là MỘT chỗ.
            var extra = opts.extra || null;
            // 14/09: xu la ANH cua vo (coin_icon) khi sanh dua vao, khong ve vector.
            var mkCoin = opts.coin || function (sz) { return CardAssets.makeCoin(sz); };

            // Khung, nền mờ, hai tầng panel/inner, listener và hoạt cảnh bật ra
            // đều nằm trong CardTable.sheet — đoạn ấy trước kia viết tay ngay
            // tại đây, giờ dùng chung với bảng SETUP/STATS của sảnh.
            // `opts.sheet`: sảnh nào có khung riêng (Tonk khoác art Tongits Go)
            // đưa hàm dựng khung của nó vào; bỏ trống thì đúng khung chung.
            var mkSheet = opts.sheet || function (o) { return CardTable.sheet(parent, o); };
            var H = cc.winSize.height;

            /* ── 18/09: bay hang XUONG DONG thay vi mot hang dai ────────────
             *
             * Bay lung bai tren khung DOC (Klondike / TriPeaks, rong 500) an ra
             * o rong 452/7 = 64 diem, trong khi la bai cao 96 da rong 68 - bay
             * la de len nhau. Hang ngang 800 thi vua, nen loi chi lo o hai game
             * doc va chi lo sau khi bay them la thu tam.
             *
             * Cach chua: KHONG ep mot hang. Do be ngang that roi chia so o moi
             * hang, thieu thi xuong dong, va chieu cao bang tinh theo so hang
             * chu khong ghim 430/484.
             *
             * `opts.noFelt`: hai game doc KHONG ban nen ban nua (anh chot
             * 18/09) - man doc chi thay mot vien ni quanh bay cot bai, mua mot
             * tam nen 2.400 coin de nhin thay chung ay la mua hớ.
             */
            var noFelt = !!opts.noFelt;

            /* == 20/09 - BO CUC KHUNG NGANG (anh: "shop 8 game ngang thiet ke
             * dang xau qua, giup toi thiet ke lai khoa hoc va dep hon")
             * ==================================================================
             *
             * Ba cho hong cua ban cu, do bang so tren khung 800x500:
             *
             *   1. Hai muc chia luoi KHAC NHAU. Lung bai chia 9 cot, ni chia 8
             *      cot - nen khong o nao cua hang duoi thang hang voi hang tren.
             *      Mat doc mot bang co hai truc doc lech nhau la thay ngay du
             *      khong goi ten duoc.
             *   2. Hang ni co 5 mon nhung nam trong luoi 8 cot: 276 diem be
             *      ngang bo trong, don thanh hai khoang trong to hai ben.
             *   3. Mon hang KHONG CO o chua. Mieng mau, ten, gia deu tha noi
             *      tren nen bang; thu duy nhat noi "ba dong nay la MOT mon" la
             *      khoang cach. Nen mat phai tu gom nhom, va cham thi khong biet
             *      vung nao an.
             *
             * Va chieu cao: dung het 432 trong khi tran cho 484 - thua 52 diem
             * bo khong, trong khi mon hang thi be.
             *
             * Ban 20/09 nhip 3 (anh: "ben card back to hon han ben felt, op
             * them nen card cang roi, ten thi de len card") - HAI DAI NGANG:
             *
             *   +-------------------------------------------------------+
             *   |  SHOP                                    [xu] 12,340  |
             *   |  CARD BACKS                                        8  |
             *   |   [__]  [__]  [__]  [__]  [__]  [__]  [__]  [__]      |
             *   |   CROWN  BOLT  BLOOM  STAR  HEART DAISY DIAMOND ...   |
             *   |   1200   1200  1200   1200  1200  1200  1200   ...    |
             *   |  TABLE FELT                                        5  |
             *   |   [ ni ]   [ ni ]   [ ni ]   [ ni ]   [ ni ]          |
             *   |   CASINO   BEACH    GARDEN   CARPET   OCEAN           |
             *   |                   [ CLOSE ]                           |
             *   +-------------------------------------------------------+
             *
             * Vi sao XEP CHONG chu khong phai hai cot canh nhau: hai cot canh
             * nhau thi bat buoc phai chia be ngang, ma hai loai hang hoa lai
             * KHAC HINH DANG - la bai DUNG can nhieu be ngang hon mieng ni NAM,
             * nen chia kieu gi cung ra mot ben to mot ben nho. Xep chong thi ca
             * hai dai deu an HET be ngang bang: bang nhau theo dinh nghia,
             * khong con chuyen "ben nay to hon ben kia".
             *
             * Va KHONG CON NEN O. Nen o la thu da lam roi bang: mat ban toi,
             * khay toi, o toi - ba muc toi de len nhau, trong khi chinh hang
             * hoa (lung bai, mieng ni) moi la thu ruc ro. Nay hang hoa nam
             * THANG tren mat ban, phan cach bang KHOANG TRONG chu khong bang
             * mang mau. Chi con MOT net ke: vien vang quanh mon dang dung.
             *
             * Khung DOC (Klondike/TriPeaks) KHONG dung bo cuc nay: man doc hep,
             * 8 o mot hang thi moi o con 55 diem. Hai game do giu nguyen ban
             * xep doc cu - va chung cung chi ban lung bai (`noFelt`).
             */
            var WIDE = !noFelt && W >= H * 1.25;

            var BACK_H = 96, FELT_H = 60;
            var innerW = Math.min(W - 24, 760) - 24;
            var perBack = Math.max(2, Math.floor(innerW / 78));
            var perFelt = Math.max(2, Math.floor(innerW / 88));
            var nRowBack = Math.ceil(CardSkins.BACKS.length / perBack);
            var nRowFelt = noFelt ? 0 : Math.ceil(CardSkins.FELTS.length / perFelt);
            // mot hang = mieng mau + ten + gia + khe
            // 18/09 dot 2 (anh chot): "2 hang de cach nhau them mot chut".
            // 46 -> 62: khoang nay chua TEN + GIA cua hang tren, nen 46 vua du
            // xep chu ma khong du de mat tach duoc hang nay voi hang kia.
            var blkBack = BACK_H + 62;
            var blkFelt = FELT_H + 62;
            // Chieu cao = dung nhung khoang da dat o phan bo cuc ben duoi:
            //   82   tu dinh bang xuong mep tren hang lung dau tien
            //   moi hang lung: buoc 142, hang CUOI con them ten + gia = 128
            //   46   khe + nhan TABLE FELT
            //   moi hang ni: buoc 106, hang cuoi them ten + gia = 92
            //   84   hang tieu hao (neu co), 52/84  khe + hang nut duoi cung.
            //   Khong co hang tieu hao thi khe phai RONG HON: luc do thu cuoi
            //   cung cua bang la DONG GIA cua hang mau, ma dong gia dung sat
            //   nut CLOSE thi de len nhau (soi may thuc 18/09, khung doc).
            var needH = 82 + (nRowBack - 1) * blkBack + (BACK_H + 32)
                      + (noFelt ? 0 : (46 + (nRowFelt - 1) * blkFelt + (FELT_H + 32)))
                      + (extra ? 84 + 52 : 84);

            /* -- so do cua ban NGANG: hai dai an het be ngang ------------ */
            var L = null;
            if (WIDE) {
                L = {
                    PAD: 18,
                    HEAD: 52,        // dai tieu de co mau + vi + nut X
                    LAB: 28,         // dong nhan muc
                    SGAP: 22,        // khe giua hai dai
                    GAPB: 8,         // khe giua cac o lung bai
                    GAPF: 10,        // khe giua cac o ni
                    // 20/09 nhip 4 (anh chot): bo nut CLOSE xanh o day bang,
                    // doi sang dau X do o goc. Day bang tu 56 xuong con 20 -
                    // 36 diem do di thang vao hang hoa, chu yeu la mieng ni.
                    FOOT: 20,
                    XBTN: 34,        // duong kinh nut X o goc
                    // Ba moc do tinh tu DAY o. Dat o day, mot cho, de khong bao
                    // gio lap lai canh "ten de len mieng mau": khoang cach
                    // SWY - NAME = 15 diem, trong khi nua hop dong chu co 8.
                    PRICE: 12,       // tam dong gia
                    NAME: 33,        // tam dong ten
                    SWY: 48          // DAY cua mieng mau
                };
                L.nB = CardSkins.BACKS.length;
                L.nF = CardSkins.FELTS.length;
                var inner = Math.min(W - 24, 820) - 2 * L.PAD;
                // O lay so NGUYEN (moi o rong bang nhau tuyet doi), phan du
                // duoc do vao KHE - nen o cuoi cung cua ca hai dai deu ket thuc
                // dung mep phai. Neu de khe co dinh roi lam tron be ngang o thi
                // hai dai lech nhau vai diem o mep phai - do la cai loi "2 ben
                // khong can doi" o dang tinh vi nhat cua no.
                L.CWB = Math.floor((inner - (L.nB - 1) * L.GAPB) / L.nB);
                L.CWF = Math.floor((inner - (L.nF - 1) * L.GAPF) / L.nF);
                L.GAPB = (inner - L.nB * L.CWB) / (L.nB - 1);
                L.GAPF = (inner - L.nF * L.CWF) / (L.nF - 1);
                // Mieng mau lay BE NGANG tu o roi SUY RA chieu cao theo ti le
                // that cua no - khong bao gio bop hinh. La bai 1:1,403 (xem
                // CardSprite.W/H), mieng ni 1,7:1.
                L.SWB = Math.min(L.CWB - 10, 80);
                L.SHB = Math.round(L.SWB * 1.403);
                // Ni bi kep chieu cao: de no tu cao theo be ngang o thi mot
                // mieng ni to gan bang la bai, ma no chi la mot mang mau tron.
                // 36 diem doi duoc tu nut CLOSE di thang vao day: nguong 62 cua
                // nhip truoc len 76.
                L.SHF = Math.min(Math.round((L.CWF - 10) / 1.7), 76);
                L.SWF = Math.round(L.SHF * 1.7);
                L.TB = L.SWY + L.SHB + 8;      // cao mot o lung bai
                L.TF = L.SWY + L.SHF + 8;      // cao mot o ni
                L.EX = extra ? 76 : 0;
                needH = L.HEAD + L.LAB + L.TB + L.SGAP + L.LAB + L.TF
                      + L.EX + L.FOOT;
            }

            var sh = mkSheet({
                w: Math.min(W - 24, WIDE ? 820 : 760),
                h: Math.min(H - 16, needH), z: opts.z, font: font,
                edge: CardSkins.feltLit(),
                onClose: function () {
                    _open = null;
                    if (opts.onClose) opts.onClose();
                }
            });
            _open = sh;

            var px = sh.x, py = sh.y, PW = sh.w, PH = sh.h, top = sh.top;
            var dn = sh.dn, face = sh.face;

            var mk = function (s, size, x, y, col, anchorX) {
                return sh.text(s, size, x, y, col, anchorX);
            };

            /* ── bố cục ──────────────────────────────────────────────── */

            var yTitle   = top - 30;
            var yLabA    = top - 66;
            var yBackTop = yLabA - 16;
            var yLabB    = yBackTop - nRowBack * blkBack - 14;
            var yFeltTop = yLabB - 16;
            var yPriceB  = noFelt ? (yBackTop - nRowBack * blkBack)
                                  : (yFeltTop - nRowFelt * blkFelt + 14);
            var btnH     = 42, btnW = Math.min(160, PW - 120);
            var yBtn     = py + 14;

            // Ban NGANG: dong tieu de nam trong dai dau bang, moc do lay tu so
            // do `L` chu khong tu cac hang so cua ban doc.
            // Ban NGANG: hai DAI xep chong, moi dai an het be ngang bang.
            var bandA = null, bandB = null, xBtn = null;
            if (WIDE) {
                yTitle = top - L.HEAD / 2;
                var ix = px + L.PAD, iw = PW - 2 * L.PAD;
                bandA = { x: ix, w: iw, lab: top - L.HEAD - L.LAB / 2,
                          top: top - L.HEAD - L.LAB, h: L.TB,
                          cw: L.CWB, gap: L.GAPB };
                bandB = { x: ix, w: iw,
                          lab: bandA.top - L.TB - L.SGAP - L.LAB / 2,
                          top: bandA.top - L.TB - L.SGAP - L.LAB, h: L.TF,
                          cw: L.CWF, gap: L.GAPF };
                btnW = Math.min(200, PW - 120);
                yBtn = py + 16;
                // 20/09 nhip 2 (anh: "nut close vong tron nhieu mau trang va
                // rang cua, cho ra ngoai khung"). Nut nam VAT qua goc bang -
                // quen mat o moi app - va ve bang ANH that neu nguoi goi dua
                // sang (`closeArt`). DrawNode khong khu rang cua: mot duong
                // tron ve bang 24 doan thang thi o co nay nhin ro tung doan.
                xBtn = { cx: px + PW - 4, cy: top - 4 };
                xBtn.rect = cc.rect(xBtn.cx - L.XBTN / 2 - 4, xBtn.cy - L.XBTN / 2 - 4,
                                    L.XBTN + 8, L.XBTN + 8);
                // Anh that (`close.png` cua bo Tongits Go) neu nguoi goi dua
                // sang: anh co bien mem san, khong bao gio rang cua. Khong co
                // thi `redraw` ve mot hinh VUONG bo goc - canh thang thi cung
                // khong rang cua, con hon mot duong tron gap khuc.
                //
                // Dung o DAY chu khong o cuoi `open()`: `redraw()` chay truoc
                // do, ma no doc `xBtn.art` de biet co phai ve hinh du phong
                // khong. Dat sau thi lan ve dau tien ve ca hai, chong len nhau.
                if (opts.closeArt) {
                    var ca = opts.closeArt(L.XBTN);
                    if (ca) {
                        ca.setPosition(xBtn.cx, xBtn.cy);
                        face.addChild(ca, 8);
                        xBtn.art = true;
                    }
                }
            }

            mk('SHOP', WIDE ? 24 : 26, px + (WIDE ? 22 : 18), yTitle, C_TITLE, 0);
            var coinTag = (function (x, y, size) {
                var lb = new ccui.Text('0', font, size);
                lb.setAnchorPoint(1, 0.5);
                lb.setPosition(x, y + _inkLift(size));
                lb.setColor(cc.color(255, 214, 0));
                face.addChild(lb);
                var iw = Math.round(size * 1.2), ic = mkCoin(iw);
                if (ic) { ic.setAnchorPoint(0.5, 0.5); face.addChild(ic); }
                var gap = Math.round(size * 0.3);
                var out = { set: function (n) {
                    lb.setString('' + n);
                    if (ic) ic.setPosition(x - lb.getContentSize().width - gap - iw / 2, y);
                } };
                out.set(CardProfile.coins());
                return out;
            })(px + PW - (WIDE ? 62 : 16), yTitle, 20);

            if (WIDE) {
                // Nhan muc + SO MON ben phai cot: mot con so nho o day tra loi
                // truoc cau hoi "co bao nhieu cai de xem" ma khong bat nguoi
                // choi tu dem.
                mk('CARD BACKS', 14, bandA.x, bandA.lab, C_LABEL, 0);
                mk('' + L.nB, 14, bandA.x + bandA.w, bandA.lab, C_LOCK, 1);
                mk('TABLE FELT', 14, bandB.x, bandB.lab, C_LABEL, 0);
                mk('' + L.nF, 14, bandB.x + bandB.w, bandB.lab, C_LOCK, 1);
            } else {
                mk('CARD BACKS', 13, px + 18, yLabA, C_LABEL, 0);
                if (!noFelt) mk('TABLE FELT', 13, px + 18, yLabB, C_LABEL, 0);
            }

            /* ── ô hàng hoá ──────────────────────────────────────────── */

            var tiles = [];

            var addRow = function (kind, list, swatchH, yTopSw, yName, yPrice, nCol) {
                // O rong theo SO COT CUA HANG DAY nhat, khong theo so mon cua
                // chinh hang nay: hang cuoi con 3 mon ma chia deu ca be ngang
                // thi ba o do to gap doi hang tren, nhin nhu lech bang.
                var cellW = (PW - 24) / (nCol || list.length);
                // Lá bài giữ đúng tỉ lệ poker 1.403 (xem CardSprite.W/H); miếng
                // nỉ thì lấp gần hết ô, kẹp 96 để hàng bốn ô không thành bốn
                // tấm thảm to hơn cả lá bài ngay trên nó.
                var swW = (kind === 'back') ? Math.round(swatchH / 1.403)
                                            : Math.min(cellW - 14, 96);
                for (var i = 0; i < list.length; i++) {
                    var sk = list[i];
                    var cx = px + 12 + cellW * (i + 0.5);
                    if (list.length < (nCol || list.length)) {
                        // Hang thieu mon thi CAN GIUA bang, khong dat le trai.
                        cx += cellW * ((nCol - list.length) / 2);
                    }
                    var t = {
                        kind: kind, sk: sk, cx: cx,
                        // Ô chạm phủ từ dòng giá lên hết miếng mẫu: ngón tay
                        // chạm vào chữ tên cũng phải ăn, không bắt người chơi
                        // nhắm đúng miếng mẫu bé bằng con tem.
                        rect: cc.rect(cx - cellW / 2, yPrice - 11,
                                      cellW, (yTopSw + 6) - (yPrice - 11)),
                        swX: cx - swW / 2,
                        swY: yTopSw - swatchH,
                        swW: swW,
                        swH: swatchH,
                        lbName: mk(kind === 'back' ? CardSkins.backName(sk) : sk.name,
                                   12, cx, yName, C_NAME),
                        price: _priceTag(face, cx, yPrice, font, 12, mkCoin)
                    };
                    if (kind === 'back') {
                        // 16/09: la CLASSIC nhuom theo game nen o mau phai hoi
                        // CardSkins chu khong doc thang sk.color.
                        var s = _backSwatch(CardSkins.tintOf(sk), swatchH, sk);
                        s.setAnchorPoint(0.5, 0.5);
                        s.setPosition(cx, yTopSw - swatchH / 2);
                        face.addChild(s);
                        t.sprite = s;
                        // Ti le THAT cua mieng nay - cu nay khi chon phai nay
                        // quanh dung no (xem `use`).
                        t.sx = s.getScaleX();
                        t.sy = s.getScaleY();
                    } else if (sk.bg && CardSkins.fileOk(sk.bg)) {
                        // Nen ban la ANH: mieng mau la chinh anh do thu nho.
                        var sb = new cc.Sprite(sk.bg);
                        var a = sb.getContentSize();
                        // Anh chua vao cache thi contentSize la 0 -> chia cho 0
                        // ra Infinity. Thoi thi bo qua mieng mau con hon ve mot
                        // tam anh to bang ca man hinh.
                        if (a.width > 0 && a.height > 0) {
                            t.sx = swW / a.width;
                            t.sy = swatchH / a.height;
                            sb.setScale(t.sx, t.sy);
                            sb.setAnchorPoint(0.5, 0.5);
                            sb.setPosition(cx, yTopSw - swatchH / 2);
                            face.addChild(sb);
                            t.sprite = sb;
                            t.img = true;
                        }
                    }
                    tiles.push(t);
                }
            };

            var addGrid = function (kind, list, swatchH, yTop, per, blk) {
                for (var r = 0; r * per < list.length; r++) {
                    var yTopSw = yTop - r * blk;
                    addRow(kind, list.slice(r * per, r * per + per), swatchH,
                           yTopSw, yTopSw - swatchH - 14, yTopSw - swatchH - 32,
                           per);
                }
            };
            /* -- ban NGANG: MOT ham cho ca hai dai ----------------------- *
             *
             * Ca hai dai dung chung mot ham, chi khac be ngang o va kich thuoc
             * mieng mau - nen ten va gia cua ca hai deu nam o DUNG MOT do cao
             * so voi day o, va khong the co chuyen dai nay xep kieu nay, dai
             * kia xep kieu khac.
             *
             * KHONG co `t.plate`: o cham van la hinh chu nhat bao ca cum (mieng
             * mau + ten + gia) nhung khong ve nen. Ranh gioi giua hai mon la
             * KHOANG TRONG - de mat, va du rong (>= 8 diem) de ngon tay khong
             * bam nham.
             */
            var addBand = function (kind, list, band, swW, swH) {
                for (var i = 0; i < list.length; i++) {
                    var sk = list[i];
                    var bx = Math.round(band.x + i * (band.cw + band.gap));
                    var by = band.top - band.h;
                    var cx = bx + band.cw / 2;
                    var t = {
                        kind: kind, sk: sk, cx: cx, wide: true,
                        rect: cc.rect(bx, by, band.cw, band.h),
                        swX: cx - swW / 2, swY: by + L.SWY, swW: swW, swH: swH,
                        lbName: mk(kind === 'back' ? CardSkins.backName(sk) : sk.name,
                                   12, cx, by + L.NAME, C_NAME),
                        price: _priceTag(face, cx, by + L.PRICE, font, 12, mkCoin)
                    };
                    if (kind === 'back') {
                        var sp = _backSwatch(CardSkins.tintOf(sk), swH, sk);
                        sp.setAnchorPoint(0.5, 0.5);
                        sp.setPosition(cx, t.swY + swH / 2);
                        face.addChild(sp);
                        t.sprite = sp;
                        t.sx = sp.getScaleX();
                        t.sy = sp.getScaleY();
                    } else if (sk.bg && CardSkins.fileOk(sk.bg)) {
                        var sb = new cc.Sprite(sk.bg);
                        var a = sb.getContentSize();
                        if (a.width > 0 && a.height > 0) {
                            t.sx = swW / a.width;
                            t.sy = swH / a.height;
                            sb.setScale(t.sx, t.sy);
                            sb.setAnchorPoint(0.5, 0.5);
                            sb.setPosition(cx, t.swY + swH / 2);
                            face.addChild(sb);
                            t.sprite = sb;
                            t.img = true;
                        }
                    }
                    tiles.push(t);
                }
            };

            if (WIDE) {
                addBand('back', CardSkins.BACKS, bandA, L.SWB, L.SHB);
                addBand('felt', CardSkins.FELTS, bandB, L.SWF, L.SHF);
            } else {
                addGrid('back', CardSkins.BACKS, BACK_H, yBackTop, perBack, blkBack);
                if (!noFelt) {
                    addGrid('felt', CardSkins.FELTS, FELT_H, yFeltTop, perFelt, blkFelt);
                }
            }

            /* ── hàng tiêu hao ───────────────────────────────────────── */

            var xtName = null, xtPrice = null, xtBtn = null;
            if (extra) {
                // Ban ngang: hang tieu hao nam DUOI ca hai cot, tren nut CLOSE.
                // (Hien khong game nao bat no - 20/09 anh chot bo ban PEEK -
                // nhung duong nay phai dung san neu co mon khac.)
                var yEx = WIDE ? (py + L.FOOT + L.EX / 2 - 4) : (yPriceB - 40);
                mk('EXTRAS', 13, px + 18, yEx + 22, C_LABEL, 0);
                xtName = mk('', 15, px + 18, yEx, C_NAME, 0);
                if (extra.sub) mk(extra.sub, 11, px + 18, yEx - 20, C_LABEL, 0);
                // Giá đi qua _priceTag như mọi giá khác trong bảng: nó dựng icon
                // đồng tiền vàng chứ không viết chữ 'COIN'. Nhãn nút chỉ là 'BUY'
                // — nút không vẽ được icon, mà một bảng có hai kiểu ghi giá thì
                // kiểu nào cũng thành khó đọc.
                xtPrice = _priceTag(face, px + PW - 210, yEx, font, 13, mkCoin);
                xtBtn = sh.btn({
                    x: px + PW - 150, y: yEx - 20, w: 132, h: 40,
                    label: 'BUY', size: 18,
                    cb: function () {
                        if (CardProfile.coins() < extra.price) { sh.shake(); return; }
                        ask('BUY ' + extra.label + '?', extra.price, function () {
                            if (!extra.buy()) { sh.shake(); return; }
                            coinTag.set(CardProfile.coins());
                            redraw();
                            if (opts.onChange) opts.onChange('extra', null);
                        });
                    }
                });
            }

            /* ── vẽ lại toàn bảng ────────────────────────────────────── */

            var redraw = function () {
                dn.clear();
                sh.frame();

                // KHONG ve nen gi them. Mot net ke mo duoi moi nhan muc la du
                // de tach nhan khoi hang hoa; con lai de KHOANG TRONG lam viec.
                // Ve nen cho tung o la cach nhanh nhat de bang thanh roi: mat
                // ban toi, khay toi, o toi - ba muc toi de len nhau, trong khi
                // thu ruc ro nhat lai la chinh hang hoa.
                if (WIDE) {
                    // DAI TIEU DE CO MAU. Mau lay tu chinh bo ni dang dung
                    // (`lit` / `hud`), nen doi ni la ca bang doi tong mau theo -
                    // cua hang mang mau cua mat ban ma nguoi choi da chon, chu
                    // khong phai mot mang xam dung chung cho moi thu.
                    var fk = CardSkins.feltSkin();
                    // 20/09 nhip 2 (anh: "nen title cho dap hon va sat ra bien
                    // hon"). Alpha 46 -> 120: o 46 thi mang mau chi hon nen
                    // bang mot chut, doc ra la "co le co gi do" chu khong ra
                    // mot cai dai. Le trong 8 -> 2: dai chay gan het be ngang
                    // bang, nen no la MOT DAI chu khong phai mot cai the noi
                    // giua bang.
                    var lit = cc.color(fk.lit[0], fk.lit[1], fk.lit[2], 120);
                    var line = cc.color(fk.lit[0], fk.lit[1], fk.lit[2], 255);
                    var hy = top - L.HEAD;
                    CardTable.roundRect(dn, px + 2, hy + 3, PW - 4, L.HEAD - 4, 10,
                                        lit, cc.color(0, 0, 0, 0));
                    dn.drawRect(cc.p(px + 2, hy + 3), cc.p(px + PW - 2, hy + 6), line, 0, line);

                    var hair = cc.color(255, 255, 255, 20);
                    [bandA, bandB].forEach(function (b) {
                        var uy = b.top + 4;
                        dn.drawRect(cc.p(b.x, uy), cc.p(b.x + b.w, uy + 1), hair, 0, hair);
                    });

                    // Khong co anh that thi ve HINH VUONG bo goc, khong ve
                    // hinh tron: DrawNode khong khu rang cua, ma mot duong tron
                    // o co 34 diem duoc ghep tu 24 doan thang - nhin ro tung
                    // doan. Canh thang thi khong co van de do.
                    if (!xBtn.art) {
                        var xr = L.XBTN / 2, xc = xBtn.cx, yc = xBtn.cy;
                        CardTable.roundRect(dn, xc - xr, yc - xr, L.XBTN, L.XBTN, 6,
                                            cc.color(196, 48, 48, 255),
                                            cc.color(255, 255, 255, 60));
                        var a = xr * 0.40, ink = cc.color(255, 255, 255, 255);
                        dn.drawSegment(cc.p(xc - a, yc - a), cc.p(xc + a, yc + a), 2.4, ink);
                        dn.drawSegment(cc.p(xc - a, yc + a), cc.p(xc + a, yc - a), 2.4, ink);
                    }
                }

                var coins = CardProfile.coins();
                for (var i = 0; i < tiles.length; i++) {
                    var t = tiles[i];
                    var owned = CardSkins.owns(t.kind, t.sk.id);
                    var using = owned && (CardSkins.selected(t.kind) === t.sk.id);

                    if (t.kind === 'felt' && !t.img) _feltSwatch(dn, t.sk, t.swX, t.swY, t.swW, t.swH);
                    if (t.sprite) t.sprite.setOpacity(owned ? 255 : 130);

                    // MOT kieu danh dau cho ca hai khung: vien VANG = dang
                    // dung, vien xam = chua mua, da mua ma chua dung thi khong
                    // vien. Vien la net ke duy nhat trong bang, nen mon dang
                    // dung tim ra duoc ngay tu xa.
                    if (using || !owned) {
                        var pad = 5;
                        CardTable.roundRect(dn, t.swX - pad, t.swY - pad,
                                            t.swW + pad * 2, t.swH + pad * 2, 7,
                                            cc.color(0, 0, 0, 0),
                                            using ? C_SEL : C_LOCK);
                    }

                    if (using)       t.price.set('IN USE', false, C_SEL);
                    else if (owned)  t.price.set(t.wide ? 'OWNED' : 'TAP TO USE', false, C_LABEL);
                    else             t.price.set('' + t.sk.price, true,
                                                 coins >= t.sk.price ? C_TITLE : C_POOR);
                    t.lbName.setColor(owned ? C_NAME : C_LABEL);
                }

                if (extra) {
                    xtName.setString(extra.label + '  x' + extra.count());
                    xtPrice.set('' + extra.price, true,
                                coins >= extra.price ? C_TITLE : C_POOR);
                    xtBtn.setEnabled(coins >= extra.price);
                }
            };
            redraw();

            /* ── chạm ────────────────────────────────────────────────── */

            // 15/09 (anh chot): HOI truoc khi tru tien. Bang nho dung cung `mkSheet`
            // nen chay dung ca hai vo (khung chung / khung Tongits Go), nam de len
            // tu do (z cao hon) va khong dong khi cham ra ngoai.
            var ask = function (title, price, yes) {
                // 18/09 dot 2 (anh chot): "de text va icon coin to ra". Day la
                // hop DUY NHAT trong bo nay tieu tien that, ma gia lai in cung
                // co chu voi dong gia trong hang. Gia phai la thu to nhat trong
                // hop.
                var c = mkSheet({ w: 430, h: 236, z: (opts.z || CardTable.Z_POPUP) + 5, font: font,
                                  edge: CardSkins.feltLit(), tapOutside: false });
                _ask = c;
                c.frame();
                c.text(title, 26, c.cx, c.top - 50, C_TITLE);
                var pt = _priceTag(c.face, c.cx, c.top - 104, font, 30, mkCoin);
                pt.set('' + price, true, C_TITLE);
                c.btn({ x: c.cx - 180, y: c.y + 26, w: 172, h: 50, label: 'BUY', size: 21, hot: true,
                        cb: function () { c.close(); _ask = null; yes(); } });
                c.btn({ x: c.cx + 8, y: c.y + 26, w: 172, h: 50, label: 'CANCEL', size: 21,
                        cb: function () { c.close(); _ask = null; } });
                // 02/10 (#F): hop hoi `tapOutside: false` nen sheet KHONG tu khai
                // `_onBack`; khai o day de CardTable.backTop cung thay no (= CANCEL).
                c.node._onBack = function () { c.close(); _ask = null; };
            };

            var use = function (t) {
                CardSkins.select(t.kind, t.sk.id);
                coinTag.set(CardProfile.coins());
                redraw();
                if (t.sprite) {
                    // 16/09 (anh bao "mua nen bang xong background phinh to,
                    // de lung tung"): truoc day cu nay nay dung CUNG MOT ti le
                    // `backH / SRC_H` cho moi mieng - dung cho la bai, nhung
                    // mieng nen ban la anh 1600x800 nen bi keo len gap muoi lan,
                    // phu kin ca man hinh. Nay quanh ti le CUA CHINH no.
                    var bx = (t.sx === undefined) ? BACK_H / CardAssets.SRC_H : t.sx;
                    var by = (t.sy === undefined) ? BACK_H / CardAssets.SRC_H : t.sy;
                    t.sprite.stopAllActions();
                    t.sprite.setScale(bx, by);
                    t.sprite.runAction(cc.sequence(
                        cc.scaleTo(0.08, bx * 1.14, by * 1.14),
                        cc.scaleTo(0.08, bx, by)));
                }
                if (opts.onChange) opts.onChange(t.kind, t.sk.id);
            };

            var tap = function (t) {
                if (CardSkins.owns(t.kind, t.sk.id)) { use(t); return; }
                // Không đủ tiền. Lắc bảng thay vì bật một popup: popup ở
                // đây là chặn đường người chơi đang lướt hàng, mà thứ họ
                // cần biết chỉ là "chưa đủ" — dòng giá đã đỏ sẵn, cái
                // lắc chỉ để họ biết cú chạm CÓ được ghi nhận.
                if (CardProfile.coins() < t.sk.price) { sh.shake(); return; }
                // 18/09 dot 2 (anh: "ten skin la bai sua lai cho dung"): o hai
                // game doc, lung bai la o mau phang nen ten hien thi da doi
                // thanh ten MAU (CardSkins.backName). Rieng dong nay con doc
                // `sk.name` - hop xac nhan hien 'BUY CROWN?' trong khi o hang
                // ghi 'CORAL'. Mot mon hai ten la mot loi ro rang.
                ask('BUY ' + (t.kind === 'back' ? CardSkins.backName(t.sk) : t.sk.name)
                    + '?', t.sk.price, function () {
                    if (!CardSkins.buy(t.kind, t.sk.id)) { sh.shake(); return; }
                    use(t);
                });
            };

            // Ô hàng đăng ký TRƯỚC nút CLOSE: hai vùng không chồng nhau nên thứ
            // tự không đổi kết quả, nhưng sheet dò theo thứ tự đăng ký nên cứ
            // giữ nếp "hàng hoá trước, nút điều khiển sau" cho dễ đọc.
            var mkTap = function (t) { return function () { tap(t); }; };
            sh.tiles = tiles;   // cho tools/table-run.js do o hang
            for (var ti = 0; ti < tiles.length; ti++) {
                sh.hit(tiles[ti].rect, mkTap(tiles[ti]));
            }

            if (WIDE) {
                // Khung NGANG: chi con dau X o goc. O cham rong hon hinh ve 4
                // diem moi be de ngon tay khong truot ra ngoai.
                sh.hit(xBtn.rect, function () { self.close(); });
            } else {
                sh.btn({
                    x: (W - btnW) / 2, y: yBtn, w: btnW, h: btnH,
                    label: 'CLOSE', size: 22,
                    cb: function () { self.close(); }
                });
            }

            return sh;
        }
    };
})();
