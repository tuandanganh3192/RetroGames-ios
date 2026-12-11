/**
 * CardKit — CardLobby.js — bộ khung sảnh dùng chung của sáu game bài.
 *
 * ── VẤN ĐỀ ĐANG CHỮA (#614) ─────────────────────────────────────────────
 *
 * Sáu sảnh cũ là 2587 dòng, và mỗi cái tự dựng lại cùng một thứ: nền dạ, quạt
 * bài, bảng STATS bốn dòng, bảng SHOP bán PEEK, hàng ba nút độ khó, ô điểm
 * danh, toast, listener phím back. Sảnh Tonk bày sẵn 27 món cùng lúc trên một
 * màn 800x500 — ba hàng chọn, hai bảng, bốn nhãn nhóm — và người chơi mở game
 * lên phải đọc hết chừng ấy trước khi tìm ra nút PLAY.
 *
 * ── BỐ CỤC ZINGPLAY (#617) ──────────────────────────────────────────────
 *
 * NGANG (Tonk, Gin, Spades, Hearts) — nhân vật trái, hệ nút phải:
 *
 *   +--------------------------------------------------+
 *   | < BACK        GIN RUMMY              [xu] 1240   |  thanh trên, 56
 *   |                          +---------------------+ |
 *   |        (\_/)             |                     | |
 *   |        ( NPC )  (quạt)   |        PLAY         | |  to nhất, rõ nhất
 *   |        /   \             +---------------------+ |
 *   |       /     \            [    NEW MATCH       ] | |
 *   |      |       |           [ SETUP  NORMAL >    ] | |
 *   |  +----------------------------------------------+|
 *   |  |  [DAILY]        [SHOP]        [STATS]        ||  bottom bar CÓ NỀN
 *   +--+----------------------------------------------++
 *
 * DỌC (Klondike, TriPeaks) — cùng ba tầng, nhưng NPC nằm TRÊN cột nút thay vì
 * bên trái: màn 500 điểm ngang không đủ chỗ cho hai cột cạnh nhau, ép vào là
 * NPC bé bằng con tem và cột nút hẹp hơn cả nút PLAY cũ.
 *
 * Vì sao nhân vật chiếm hẳn một nửa màn: sảnh cũ ("một sân khấu, ba cửa") lấy
 * quạt bài làm sân khấu, mà quạt bài mờ 52/255 trên nền nỉ xanh thì nhìn từ xa
 * là một vệt xám — sảnh nào cũng giống sảnh nào. Ông vua đứng đó là thứ DUY
 * NHẤT trong màn nói được "đây là game bài" trước khi người chơi đọc chữ.
 *
 * Ảnh NPC là art gốc chép từ res/RoyalMatch, KHÔNG vẽ tay (luật của chủ dự án).
 * Xem CardAssets.makeNpc.
 *
 * Thẻ tóm tắt vẫn nằm trong cột nút chứ không tụt xuống bottom bar: nó là câu
 * trả lời cho "tôi sắp vào ván kiểu gì", phải đứng cạnh nút PLAY mới có nghĩa.
 * Bottom bar giữ đúng những thứ KHÔNG dính tới ván sắp chơi — quà ngày, gian
 * hàng, bảng thành tích.
 *
 * ── VÌ SAO MỘT LISTENER CHO CẢ SẢNH ─────────────────────────────────────
 *
 * Cùng lý do đã ghi ở đầu CardShop.js: mười cc.EventListener chồng nhau thì thứ
 * tự nuốt chạm phụ thuộc thứ tự đăng ký, thứ không nhìn thấy được lúc đọc code.
 * Ở đây một listener trên chính layer, dò một danh sách hình chữ nhật theo đúng
 * thứ tự đăng ký. Cũng vì thế sảnh KHÔNG gọi `_addBackButton` của Popups.js
 * nữa — hàm đó tự dựng listener riêng và tự vẽ khung nút, mà "< BACK" giờ nằm
 * trong thanh trên.
 *
 * ── CHỮ TOÀN ASCII ──────────────────────────────────────────────────────
 *
 * font_helve.ttf chỉ có 246 codepoint; thiếu glyph thì nó không vẽ ô tofu mà vẽ
 * nguyên đoạn "Font chữ UTM sử dụng / Bảng mã UNICODE" nướng sẵn trong file
 * (#553). Không dùng dấu chấm giữa, mũi tên, hay gạch dài — chỉ '-' và '>'.
 *
 * ── GAME CON KHAI GÌ ────────────────────────────────────────────────────
 *
 * Kế thừa `CardLobby.extend({ setup: function () { return {...} } })`. Bảng khai
 * báo, không phải mã dựng hình:
 *
 *   game        khoá CardProfile ('gin', 'tonk', ...)
 *   title       tên in ở thanh trên
 *   font        ttf của game
 *   theme       _popupTheme cho hộp "LEAVE GAME?" dùng chung
 *   npc         đường dẫn ảnh nhân vật, ví dụ 'res/Klondike/npc.png'
 *   fan         mảng chỉ số lá bài trang trí (thường 5 lá), hoặc null
 *   chips()     mảng chuỗi ngắn cho thẻ tóm tắt, vd ['NORMAL', 'TO 100']
 *   rows()      mảng [nhãn, giá trị] cho bảng STATS
 *   opts()      mảng hàng cài đặt cho bảng SETUP (xem _openSetup)
 *   canResume() có ván dở không — quyết định PLAY hay CONTINUE
 *   play(res)   bấm PLAY/CONTINUE
 *   newGame()   bấm NEW MATCH (chỉ cần khi canResume có lúc trả true)
 *   playSub()   dòng chữ nhỏ trong nút PLAY, vd 'LEVEL 37', hoặc bỏ trống
 *   second      nút phụ ngay dưới PLAY khi KHÔNG có ván dở: {label, cb}.
 *               Dùng đúng cái nấc mà NEW MATCH chiếm khi có ván dở, nên hai
 *               thứ không bao giờ đụng nhau. TriPeaks để cửa LEVELS ở đây.
 *   extra       món tiêu hao bán trong CardShop (xem CardShop.open)
 */

var CardLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();

        this.scene = scene;

        // KHÔNG lấy Defs.W/H của game: 800x500 (hay 500x800) là cỡ THIẾT KẾ.
        // GUIs.js chỉ ghim FIXED_HEIGHT nên bề ngang giãn theo máy — máy
        // 1600x900 cho cc.winSize.width = 888,9, ghim 800 là bỏ không 158px
        // thật thành dải đen bên phải (#570).
        this.W = this._W = cc.winSize.width;
        this.H = this._H = cc.winSize.height;
        // 08/12 iOS: vung an toan tren (CardTable.safeTop - chi iOS doc > 0); sanh theme do thanh tren / logo tu H - ST.
        this.ST = (typeof CardTable !== 'undefined' && CardTable.safeTop) ? CardTable.safeTop() : 0;

        var cfg = this.setup() || {};
        this.cfg = cfg;
        this.game = cfg.game;
        // 15/09: mỗi game một hồ sơ — mọi CardProfile.* từ đây đọc đúng ví này.
        CardProfile.use(this.game);

        // Popups.js đọc đúng ba trường này (_W, _H, _uiFont).
        this._uiFont = cfg.font || CardTable.FONT;
        this._popupTheme = cfg.theme || null;

        this._hits = [];       // {rect, cb} — dò theo thứ tự đăng ký
        // 18/09: vùng KÉO (thanh mức cược). `{rect, moved(p), ended()}` — chạm
        // rơi vào đây thì nuốt cả cử chỉ, danh sách `_hits` không xét nữa.
        this._drags = [];
        this._drag = null;
        this._sheet = null;    // bảng phủ đang mở (SETUP / STATS)
        this._busy = false;    // đã bấm PLAY, chặn bấm lần hai

        this._layout();
        this._buildFelt();
        // 19/09 (anh: "cho hieu ung cac thanh phan xuat hien khi vao lobby cho
        // sinh dong"). Gom node theo TUNG CUM dung luc dung: chup danh sach con
        // truoc va sau moi ham dung, phan chenh lech chinh la cum do. Cach nay
        // khong phai sua mot dong nao trong sau ham dung - ma chung no dang rai
        // node ra ca chuc cho, sua tay la chac chan sot.
        var gTop  = this._grab(this._buildTopBar);
        var gNpc  = this._grab(this._buildNpc);
        var gSum  = this._grab(this._buildSummary);
        var gPlay = this._grab(this._buildPlay);
        var gBar  = this._grab(this._buildBottomBar);
        this._initInput();
        this._sync();
        this._introGroups = [gTop, gNpc, gSum, gPlay, gBar];

        return true;
    },

    /** Game con ghi đè. Trả về bảng khai báo — xem đầu file. */
    setup: function () { return {}; },

    /** Chay `fn` roi tra ve danh sach node ma no vua them vao sanh. */
    _grab: function (fn) {
        var before = this.getChildren().slice();
        fn.call(this);
        var after = this.getChildren(), out = [], i;
        for (i = 0; i < after.length; i++) {
            if (before.indexOf(after[i]) < 0) out.push(after[i]);
        }
        return out;
    },

    /**
     * Cac cum truot vao cho khi mo sanh.
     *
     * CHI DOI VI TRI, khong dung opacity: `cc.DrawNode` tren JSB khong noi mo
     * theo `setOpacity` - mot nua so node o day la DrawNode (nen the, thanh
     * duoi, vien nut), lam mo thi chu mo ma khung van hien nguyen, nhin nhu
     * loi. Truot thi moi loai node deu truot nhu nhau.
     *
     * Moi cum vao tu phia no thuoc ve: thanh tren tu tren xuong, thanh duoi tu
     * duoi len, the tom tat tu trai, nut PLAY tu phai, nhan vat noi len tai
     * cho. Nen the dung yen - no la cai phong, khong phai do dac trong phong.
     */
    _intro: function () {
        var groups = this._introGroups;
        if (!groups) return;

        // 19/09 (anh: "8 game bai deu bi loi, vao la npc lo lung, mat het
        // nut"). CHI KHUNG DOC. Sanh ngang la TgLobby, va no KHONG chiu duoc
        // hang ve nay: nhan vat cua no chay hai `cc.repeatForever` (tho + lac)
        // ma `_intro` mo dau bang `stopAllActions()`, con cac cua o thanh duoi
        // thi bi `_syncDaily`/`_autoDaily` goi `stopAllActions()` ngay sau
        // onEnter - giet dung cai `moveTo` dang dua chung tu duoi man len. Ket
        // qua: thanh duoi ke ca sau cai nut o lai ngoai man, va doan chan cat
        // cua nhan vat von duoc thanh duoi che gio ho ra - thanh "npc lo lung".
        //
        // Khung doc (Klondike, TriPeaks) khong co nut nao chay hanh dong lien
        // tuc va khong ai goi `stopAllActions` len chung.
        if (this.L.wide) return;

        var W = this.W, H = this.H;
        // 19/09 lan 3 (anh: "bo delay effect vao van, nhin loi qua, cho action
        // lien muot hon: bottom bar o duoi nang len, top bar va title o tren
        // roi xuong, btn play o phai qua, setup o trai qua, ra het thi npc moi
        // xuat hien").
        //
        // LEAD 0,35 da bo. No sinh ra de cho may xoay man ngang->doc, nhung cai
        // gia phai tra la nua giay dau nguoi choi nhin vao mot cai sanh TRONG
        // - doc ra la game treo chu khong phai game sap chay hoat canh.
        //
        // Bon cum con lai vao GAN NHU CUNG LUC (lech 0,06) chu khong xep hang
        // nhu truoc: bon huong khac nhau thi mat theo duoc ca bon, con xep
        // hang 0,38 giay thi no thanh bon canh roi rac.
        //
        // NHAN VAT tach rieng hoan toan - khong truot, ma HIEN RA sau khi bon
        // cum kia da ve cho. Day la thu tu anh chot, va no dung: nhan vat la
        // cai duy nhat o sanh khong phai nut bam, cho no vao sau cung thi mat
        // doc duoc thu tu "khung da xong, gio toi nguoi".
        //
        // dx, dy, tre. Thu tu trung voi thu tu truyen vao; `null` = tu xu ly.
        var FROM = [
            [0,  Math.round(H * 0.16), 0.00],   // thanh tren + dai ten game
            null,                               // nhan vat - xem duoi
            [-Math.round(W * 0.60), 0, 0.06],   // the tom tat, tu TRAI
            [ Math.round(W * 0.60), 0, 0.06],   // PLAY, tu PHAI
            [0, -Math.round(H * 0.22), 0.00]    // thanh duoi, tu DUOI len
        ];
        var DUR = 0.42;

        var g, i, nd;
        for (g = 0; g < groups.length; g++) {
            var f = FROM[g];
            if (!f) continue;
            for (i = 0; i < groups[g].length; i++) {
                nd = groups[g][i];
                // Cho NHA do lan dau va giu lai: vao sanh lan hai ma do lai thi
                // gap doan hoat canh cu chua chay xong la do trung cho tam.
                if (nd.__hx === undefined) {
                    nd.__hx = nd.getPositionX();
                    nd.__hy = nd.getPositionY();
                }
                var x = nd.__hx, y = nd.__hy;
                nd.stopAllActions();
                nd.setPosition(x + f[0], y + f[1]);
                nd.runAction(cc.sequence(
                    cc.delayTime(f[2]),
                    // Cubic chu khong phai quadratic: cham dan sau hon o doan
                    // cuoi, va do moi la khac nhau giua "truot vao" va "bi nem
                    // vao roi dung phanh".
                    cc.moveTo(DUR, cc.p(x, y)).easing(cc.easeCubicActionOut())
                ));
            }
        }

        // Nhan vat: hien ra TAI CHO sau khi khung da xong. Mo dan + no nhe tu
        // 0,92 - khong truot, vi moi huong truot deu dam vao mot cum vua di
        // qua duong do.
        var npcIn = 0.06 + DUR;
        var npcs = groups[1] || [];
        for (i = 0; i < npcs.length; i++) {
            nd = npcs[i];
            if (nd.__hs === undefined) nd.__hs = nd.getScale();
            nd.stopAllActions();
            nd.setOpacity(0);
            nd.setScale(nd.__hs * 0.92);
            nd.runAction(cc.sequence(
                cc.delayTime(npcIn),
                cc.spawn(cc.fadeIn(0.26),
                         cc.scaleTo(0.30, nd.__hs).easing(cc.easeCubicActionOut()))));
        }

        // Chan cham cho toi khi moi thu ve cho. Vung cham la o chu nhat CO
        // DINH, khong chay theo node - bam trong luc truot la bam trung mot nut
        // chua ve toi noi. Tong thoi gian nua giay, ngan hon mot cai cham.
        this._busy = true;
        var self = this;
        this.scheduleOnce(function () {
            self._busy = false;
            // Nhan vat khong bat cham nao, nen khong can cho no xong moi mo
            // khoa - nhung dat lai tu tay thi phai dat het, xem duoi.
            // DAT LAI TAN TAY khi het gio. Hang ve tren dua vao `moveTo` chay
            // tron, ma mot hanh dong bi ai do `stopAllActions` giua chung la
            // node do nam lai ngoai man VINH VIEN - dung cai loi vua lam hong
            // tam sanh ngang. Mot vong lap re tien nay bao dam khong co node
            // nao ket lai, du sau nay co ai them hanh dong vao sanh.
            for (var g2 = 0; g2 < groups.length; g2++) {
                for (var i2 = 0; i2 < groups[g2].length; i2++) {
                    var n2 = groups[g2][i2];
                    n2.stopAllActions();
                    if (n2.__hx !== undefined) n2.setPosition(n2.__hx, n2.__hy);
                    if (n2.__hs !== undefined) n2.setScale(n2.__hs);
                    n2.setOpacity(255);
                }
            }
        }, npcIn + 0.36);
    },

    /* ══ bố cục ═══════════════════════════════════════════════════════════
     *
     * Ba khối cố định — thanh trên, bottom bar, và phần GIỮA còn lại — rồi chia
     * phần giữa thành "ô nhân vật" và "cột nút". Không ghim toạ độ tuyệt đối:
     * cột nút tự dựng chồng lên nhau và tự căn giữa theo chỗ còn thừa, nên thêm
     * hay bớt hàng NEW MATCH không phải dời tay hàng nào cả.
     *
     * `wide` quyết định cả bố cục: ngang thì NPC bên trái cột nút, dọc thì NPC
     * nằm trên. Ngưỡng là W > H chứ không phải tên game — chính cc.winSize nói
     * máy đang xoay kiểu gì (#570), Defs.W không nói.
     */
    _layout: function () {
        var W = this.W, H = this.H;
        var L = {};

        L.topH = 56;
        L.pad  = 12;
        L.wide = W > H;

        // 18/09 (anh chot): khung DOC co mot dai ten game ngay duoi thanh tren,
        // chu art co lon. Khung ngang khong doi (TgLobby co vo rieng).
        L.titleH = L.wide ? 0 : 62;

        /* ── bottom bar ─────────────────────────────────────────────────── */
        // 18/09: 68 -> 88 o khung doc. Ba cua gio la icon + chu, o cu 68 diem
        // khong du cho icon nao doc duoc ra hinh gi.
        L.barH = L.wide ? 62 : 88;
        L.barY = 8;
        L.barX = L.pad;
        L.barW = W - L.pad * 2;

        /* ── phần giữa ──────────────────────────────────────────────────── */
        var midBot = L.barY + L.barH + 10;
        var midTop = H - L.topH - L.titleH - 6;

        /* ── cột nút ────────────────────────────────────────────────────── */
        // Hỏi MỘT lần và nhớ lại: `canResume` của Spades/Hearts đọc
        // localStorage, gọi nó ở bốn chỗ trong một lần dựng là bốn lần chạm đĩa.
        L.resume = !!(this.cfg.canResume && this.cfg.canResume());

        // Nút phụ: NEW MATCH khi có ván dở, còn không thì `cfg.second` nếu game
        // có khai (TriPeaks: LEVELS). Một nấc, hai công dụng loại trừ nhau.
        L.second = L.resume
            ? { label: 'NEW MATCH', cb: null }
            : (this.cfg.second || null);

        // 40% bề ngang chứ không 34%: thẻ tóm tắt nằm trong cột này, và dòng dài
        // nhất của nó là Tonk ("NORMAL  -  ANTE 5  -  4 PLAYERS", 31 ký tự ≈ 312
        // điểm ở cỡ 14). Cột 302 điểm là tràn ngay; 355 thì vừa. Nhân vật bên
        // trái vẫn còn ~490 điểm, thừa sức cho ảnh cao 423.
        L.colW = L.wide
            ? Math.max(300, Math.min(380, Math.round(W * 0.40)))
            : Math.min(380, W - L.pad * 2);
        L.colX = L.wide ? (W - L.pad - L.colW) : Math.round((W - L.colW) / 2);

        // PLAY cao gần gấp đôi hai hàng dưới nó. Đây là chỗ DUY NHẤT trong sảnh
        // cần nhìn thấy từ khoảng cách cầm điện thoại trên đùi.
        // 18/09: khung doc nut to hon - day la ba thu duy nhat bam duoc o sanh.
        L.playH = L.wide ? 92 : 100;
        L.secH  = L.wide ? 50 : 60;
        L.sumH  = L.wide ? 52 : 58;

        var stackH = L.playH + 14 + L.sumH + (L.second ? L.secH + 12 : 0);

        // Ngang: cụm nút căn giữa theo chiều cao phần giữa — hai bên hở đều thì
        // mắt không thấy nó "rơi xuống đáy". Dọc: dí xuống sát bottom bar để
        // dành hết phần trên cho NPC, vì màn dọc cao gấp rưỡi.
        // 19/09 (anh: "de 2 nut play setup cao len 1 chut"): khung doc nang
        // cum nut len. Luot dau em nang 42 diem, anh bao "nut play cao qua" -
        // ha con 12; anh xem tiep bao "btn play, setup xuong 1 xiu" - con 0,
        // tuc cum nut ve dung cho cu, chi con nhan vat la doi.
        var stackTop = L.wide
            ? Math.round(midBot + (midTop - midBot + stackH) / 2)
            : midBot + stackH + 12;
        if (stackTop > midTop) stackTop = midTop;

        var y = stackTop;
        L.playY = y - L.playH;            y = L.playY - 14;
        if (L.second) { L.secY = y - L.secH; y = L.secY - 12; }
        L.sumY  = y - L.sumH;

        /* ── ô nhân vật ─────────────────────────────────────────────────── */
        // Ngang: cả dải bên trái cột nút. Dọc: cả dải trên cụm nút.
        L.npcX = L.pad;
        L.npcW = L.wide ? (L.colX - 16 - L.pad) : (W - L.pad * 2);
        // Dọc: mốc là ĐỈNH cụm nút (`stackTop`), không phải `sumY`. Cột xếp từ
        // trên xuống — PLAY trên cùng, thẻ SETUP dưới cùng — nên `sumY` là đáy
        // cụm; lấy nó làm sàn cho nhân vật là dựng ảnh đè lên cả ba nút.
        // 19/09 (anh: "de to ra, cat bot phan chan, nut play de len doan cat
        // duoi cua npc de do lo"). Khung doc: san nhan vat tut XUONG TRONG nut
        // PLAY. Nut PLAY o z 3 con nhan vat z 2 nen phan chim bi che; ma day
        // anh da mo dan ve trong suot (tools/make_cardnpc.py) nen khong co net
        // cat nao de ma lo, ke ca doan nut khong che toi.
        //
        // He so nay di qua ba luot: 0,52 (anh bao "de len npc nhieu qua") ->
        // 0,22 -> 0,50. Khong phai em quay lai cho cu: luot 0,52 di kem cum nut
        // nang 42 diem va `maxH = 1,00`, nen nhan vat bi day len sat title. Lan
        // nay cum nut ve cho cu va `maxH` con 0,88, nen cung he so do lai ra
        // nhan vat NAM CAO HON ma dau van cach title.
        L.npcY = L.wide ? midBot : (L.playY + Math.round(L.playH * 0.50));
        L.npcH = Math.max(80, midTop - L.npcY);
        L.npcCx = L.npcX + L.npcW / 2;
        L.npcCy = L.npcY + L.npcH / 2;

        this.L = L;
    },

    /* ══ nền ══════════════════════════════════════════════════════════════ */

    /**
     * Nỉ + vệt sáng + thanh trên, tất cả trong MỘT DrawNode.
     *
     * Tách riêng thành hàm để `repaintFelt()` gọi lại được sau khi mua nỉ mới
     * trong cửa hàng: CardSkins.paintFelt tự clear() rồi vẽ, nên vẽ thanh trên
     * SAU nó chứ không phải trước.
     */
    _buildFelt: function () {
        // Anh nen cua hai game bai DOC - xem bang BG trong CardAssets. Game nao
        // khong co ten trong bang thi `bgSprite` tra null va sanh di duong cu.
        var bg = CardAssets.bgSprite(this.W, this.H);
        if (bg) {
            this.addChild(bg, -2);
            // Ngoai sanh man mong hon trong van (110 so voi 150): o day khong
            // co gi phai doc ky, de anh song mot chut. Mau man lay theo NI dang
            // dung - xem ghi chu o CardTable._buildFelt.
            var f = CardTable.FELT;
            var veil = new cc.LayerColor(cc.color(f.r, f.g, f.b, 110),
                                         this.W, this.H);
            this.addChild(veil, -1);
            this._bgImg = bg;
            this._bgVeil = veil;
        }
        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, 0);
        this._paintFelt();
    },

    _paintFelt: function () {
        var W = this.W, H = this.H, L = this.L, d = this._bgDn;
        // Co anh nen thi bo hoan quang sang ni: quang sang la de mot mat phang
        // mot mau do khong chet, con day da co anh roi.
        if (this._bgImg) {
            d.clear();
            if (this._bgVeil) {
                var f2 = CardTable.FELT;
                this._bgVeil.setColor(cc.color(f2.r, f2.g, f2.b));
            }
            this._paintTopBar();
            return;
        }

        // Vệt sáng là ngọn đèn rọi vào NHÂN VẬT, nên tâm nó đặt ở tâm ô nhân vật
        // chứ không phải tâm màn. Rọi vào giữa màn thì bên trái tối om, ông vua
        // đứng trong bóng, mà cột nút bên phải thì đã có nền riêng nên vệt sáng
        // trượt qua đó cũng chẳng thêm được gì.
        CardSkins.paintFelt(d, W, H, {
            cx: L.wide ? L.npcCx : W / 2,
            cy: L.npcCy, rx: 0.52, ry: 0.46, rings: CardTable.GLOW_RINGS, glow: 18
        });

        this._paintTopBar();
    },

    /**
     * Thanh tren: nen dac + mot net sang duoi chan.
     *
     * 19/09 (anh: "cho button phia tren noi bat hon"). Tren nen ni tron thi
     * thanh nay dung mau HUD_BG la du tach bach. Tren mot tam anh nhieu mau va
     * nhieu chi tiet thi khong: nut BACK va cum vi troi tren canh song bai. Nen
     * khi CO anh, thanh duoc dan them mot lop den 120 va net chan day gap doi
     * (2 diem, dam hon) - du de cum nut doc ra mot dai rieng.
     */
    _paintTopBar: function () {
        var W = this.W, H = this.H, L = this.L, d = this._bgDn;
        var hasBg = !!this._bgImg;
        d.drawRect(cc.p(0, H - L.topH), cc.p(W, H), CardTable.HUD_BG, 0, CardTable.HUD_BG);
        if (hasBg) {
            var dk = cc.color(0, 0, 0, 120);
            d.drawRect(cc.p(0, H - L.topH), cc.p(W, H), dk, 0, dk);
        }
        var lit = CardTable.FELT_LIT;
        var ec = cc.color(lit.r, lit.g, lit.b, hasBg ? 150 : 90);
        d.drawRect(cc.p(0, H - L.topH), cc.p(W, H - L.topH + (hasBg ? 2 : 1)),
                   ec, 0, ec);
    },

    /**
     * Mua nỉ mới xong thì tô lại màn đang mở.
     *
     * CardSkins đã thay CardTable.FELT/FELT_LIT/HUD_BG bằng getter, nên mọi thứ
     * VẼ LẠI sau lúc này tự ra màu mới; thứ duy nhất cần đụng là những hình đã
     * vẽ xong từ trước. Nút thì không: nút dùng bảng màu riêng, không theo nỉ.
     */
    repaintFelt: function () {
        this._paintFelt();
        this._paintSummary();
    },

    /* ══ thanh trên ═══════════════════════════════════════════════════════ */

    _buildTopBar: function () {
        var W = this.W, H = this.H, L = this.L, cy = H - L.topH / 2;
        var font = this._uiFont;

        // 11/12 (anh): khong duoc roi game (app mot game iOS) thi khong ve "< BACK" (o cham bo o _initInput)
        if (this._canLeave()) {
            var back = new ccui.Text('< BACK', font, 18);
            back.setAnchorPoint(0, 0.5);
            back.setPosition(14, cy);
            back.setColor(CardTable.INK_DIM);
            this.addChild(back, 2);
        }

        // 18/09 (anh chot): khung DOC dua ten game XUONG mot dai rieng ngay
        // duoi thanh tren, chu art co lon. Thanh tren chi con BACK va vi.
        //
        // Vi sao khong de ca hai: doc duoc ten game hai lan tren cung mot man
        // hinh la mot lan thua. Thanh tren giu ten o khung NGANG vi ben do
        // khong co cho nao khac (TgLobby lai co vo rieng, khong di qua day).
        if (L.wide) {
            var title = new ccui.Text(this.cfg.title || '', font, 24);
            title.setAnchorPoint(0.5, 0.5);
            title.setPosition(W / 2, cy);
            title.setColor(CardTable.GOLD);
            this.addChild(title, 2);
        } else {
            // 18/09 dot 2 (anh chot): "title to hon, dep hon, co stroke ben
            // ngoai". `enableOutline` cua ccui.Text khong an chac tren JSB
            // (chi an voi LabelTTF he cu, va im lang khi khong an) - nen vien
            // o day la TAM BAN SAO mau den xep quanh chu that: bon huong
            // thang + bon huong cheo. Tam label cho MOT dong chu la re; day
            // la mot lan dung luc vao sanh, khong phai moi khung.
            // 19/09 (anh chot): ha thap mot chut. Co chu len 56 trong dai cao
            // 62 nen tam chu dat +2 la dinh chu gan cham thanh tren.
            // 19/09 dot 11 (anh: "cho thap them 1 chut nua"): -6 -> -14.
            var ty = H - L.topH - L.titleH / 2 - 14;
            var OUT = [[-3, 0], [3, 0], [0, -3], [0, 3],
                       [-2, -2], [2, -2], [-2, 2], [2, 2]];
            for (var oi = 0; oi < OUT.length; oi++) {
                var ol = new ccui.Text(this.cfg.title || '', CardLobby.ART_FONT,
                                       CardLobby.TITLE_SIZE);
                ol.setAnchorPoint(0.5, 0.5);
                ol.setPosition(W / 2 + OUT[oi][0], ty + OUT[oi][1]);
                ol.setColor(cc.color(12, 26, 18));
                this.addChild(ol, 1);
            }
            var big = new ccui.Text(this.cfg.title || '', CardLobby.ART_FONT,
                                    CardLobby.TITLE_SIZE);
            big.setAnchorPoint(0.5, 0.5);
            big.setPosition(W / 2, ty);
            big.setColor(CardTable.GOLD);
            this.addChild(big, 2);
        }

        this._coinTag = CardAssets.coinTag(this, W - 16, cy, 22, 2, font);
    },

    /* ══ ô nhân vật ═══════════════════════════════════════════════════════ */

    /**
     * Nhân vật đứng một mình trong nửa trái màn.
     *
     * Từng có một quạt năm lá bài mờ dựng sau lưng nhân vật. Nó bị gỡ sau đợt
     * test tay #617: ở cả sáu sảnh quạt rơi đúng vào giữa ngực/mặt nhân vật —
     * ô nhân vật giờ chiếm trọn nửa trái nên `npcCx/npcCy` không còn là một
     * khoảng trống cạnh nhân vật nữa, nó LÀ nhân vật. Kết quả đọc ra thành một
     * vệt bài trắng lơ lửng đè lên ảnh, không phải chiều sâu. Bố cục ZingPlay
     * đang theo cũng chỉ có nhân vật ở nửa trái, không có gì khác.
     *
     * Quạt còn một tác dụng phụ: nó nạp sớm atlas bộ bài để ván mở ra không
     * khựng ở khung đầu. Tác dụng đó giữ lại bằng một dòng preload() thẳng —
     * rẻ hơn và không phải vẽ gì.
     */
    _buildNpc: function () {
        var L = this.L;

        CardAssets.preload();

        // Ảnh có thể chưa về (phần CDN tải thiếu) — makeNpc trả null, và ô nhân
        // vật đơn giản là bỏ trống. Sảnh vẫn bấm được, đó mới là thứ quan trọng.
        // 18/09 (anh: "NPC cho cao len"): khung doc tu 0,64 -> 0,92 be ngang o.
        // O nhan vat o khung doc cao gan 700 diem ma anh chi cao ~420 - con lai
        // la khoang trong giua ten game va nut PLAY.
        // 18/09 dot 2 (anh chot): khung doc thu NPC lai mot chut - de nguyen
        // thi ong vua cham hai mep va an het khoang tho quanh ten game vua
        // phong to.
        // Khung doc noi rong het co: anh da cat het chan nen no khong con cham
        // hai mep nhu ong vua cu, va day o thi da nam trong nut PLAY.
        // 0,88 chu khong phai 1,00: anh bao "dau npc dung vao title roi". O
        // 1,00 thi anh cao het o, ma dinh o cham day dai ten game.
        var maxW = L.npcW * (L.wide ? 0.80 : 0.98);
        var maxH = L.npcH * (L.wide ? 0.94 : 0.88);
        var npc = CardAssets.makeNpc(this.cfg.npc || 'king', maxW, maxH);
        if (!npc) return;

        // Đứng trên "sàn" của ô chứ không lơ lửng giữa ô: chân nhân vật đặt cách
        // đáy ô 6 điểm. Căn giữa theo chiều dọc thì ảnh cao và ảnh thấp treo ở
        // hai độ cao khác nhau, mỗi sảnh nhìn ra một kiểu.
        //
        // Từng có một bệ tối bo tròn vẽ dưới chân cho nhân vật khỏi "dán" lên
        // nền nỉ. Gỡ ở đợt #617: bệ đặt theo `npcY` — đáy Ô — còn bàn chân nằm
        // theo đáy VÙNG ĐỤC của ảnh, mà cả hai ảnh đều chừa một dải trong suốt
        // bên dưới. Hai mốc lệch nhau gần 40px, nên trên máy nó đọc ra một vệt
        // đen lơ lửng dưới chân chó chứ không phải cái bóng. Muốn dựng lại thì
        // phải đo dải trong suốt của từng ảnh, không đoán theo chiều cao.
        npc.setAnchorPoint(0.5, 0);
        npc.setPosition(L.npcCx - (L.wide ? 24 : 0), L.npcY + 6);
        this.addChild(npc, 2);
    },

    /* ══ thẻ tóm tắt ══════════════════════════════════════════════════════ */

    /**
     * Một dải bấm được, in sẵn cấu hình sắp vào ván.
     *
     * Thay cho ba hàng nút chọn bày sẵn giữa màn. Người chơi phần lớn không đổi
     * gì — họ chỉ cần BIẾT mình đang ở NORMAL, chứ không cần ba cái nút để đổi
     * nó lúc nào cũng chìa ra.
     */
    _buildSummary: function () {
        var L = this.L, font = this._uiFont;
        var x = L.colX;
        L.sumW = L.colW;

        this._sumRect = cc.rect(x, L.sumY, L.sumW, L.sumH);
        this._sumDn = new cc.DrawNode();
        this.addChild(this._sumDn, 2);

        var cy = L.sumY + L.sumH / 2;

        // HAI dòng chứ không một: cột nút hẹp hơn cả màn, mà chuỗi cấu hình của
        // Tonk dài 31 ký tự. Xếp "SETUP" ngồi cùng hàng với nó là ăn mất 60 điểm
        // đầu hàng — đúng chỗ thiếu. Tách ra, dòng dưới được dùng cả bề ngang.
        // 19/09: sanh nao khong con gi de chinh (`_noSetup` - TriPeaks tu khi
        // bo AUTO) thi KHONG in nhan SETUP va khong in mui >. Hai dau hieu do
        // noi "bam vao day di", ma o chan cham lai khong duoc dang ky - bam
        // khong co gi xay ra la loi nang hon la thieu mot cai nhan.
        if (!this._noSetup) {
            var tag = new ccui.Text('SETUP', font, 11);
            tag.setAnchorPoint(0, 0.5);
            tag.setPosition(x + 14, cy + 13);
            tag.setColor(CardTable.GOLD);
            this.addChild(tag, 3);
        }

        // Khe thật của dòng dưới: trừ lề trái 14 và mũi > bên phải 22.
        L.chipSlot = L.sumW - 36;

        // 19/09 (anh: "phan thong tin star, best cho to len va o giua slot
        // den"). Sanh khong con the SETUP (`_noSetup`) thi cai the nay khong
        // con la mot cai NUT nua - no la mot dai thong tin. Luc do dong chu
        // phai nam giua va doc duoc tu xa; neo trai + co 14 la khuon cua mot
        // dong phu duoi nhan SETUP, ma nhan do da bi bo.
        var chipMid = this._noSetup;
        this._lbChips = new ccui.Text('', font, chipMid ? 19 : 14);
        this._lbChips.setAnchorPoint(chipMid ? 0.5 : 0, 0.5);
        this._lbChips.setPosition(chipMid ? (x + L.sumW / 2) : (x + 14),
                                  chipMid ? cy : (cy - 11));
        this._lbChips.setColor(chipMid ? CardTable.GOLD : CardTable.INK);
        this.addChild(this._lbChips, 3);
        if (chipMid) L.chipSlot = L.sumW - 24;

        if (!this._noSetup) {
            var chev = new ccui.Text('>', font, 20);
            chev.setAnchorPoint(1, 0.5);
            chev.setPosition(x + L.sumW - 14, cy);
            chev.setColor(CardTable.INK_DIM);
            this.addChild(chev, 3);
        }

        this._paintSummary();
    },

    _paintSummary: function () {
        var r = this._sumRect;
        this._sumDn.clear();
        // 18/09 (anh chot): the SETUP bo vien sang, chi con tam den trong -
        // cung mot ngon ngu voi thanh duoi va cac nut phang.
        CardTable.roundRect(this._sumDn, r.x, r.y, r.width, r.height, 10,
                            cc.color(0, 0, 0, 110));
    },

    /* ══ việc chính ═══════════════════════════════════════════════════════ */

    _buildPlay: function () {
        var L = this.L, self = this;

        // CONTINUE là vàng vì nó là việc NÊN làm khi có ván dở; PLAY xanh lá.
        // Hai nút không bao giờ cùng tồn tại, nên màu ở đây mang nghĩa "cái này
        // là việc chính", không phải phân biệt hai lựa chọn.
        this._btPlay = this._mkBtn({
            x: L.colX, y: L.playY,
            w: L.colW, h: L.playH, z: 3,
            // Cỡ 38: nút cao 92 và rộng 355, chữ 30 trong đó trông như nhãn dán
            // trên một tấm bảng trống. Đây là thứ to nhất màn hình theo yêu cầu.
            // 19/09 (anh: "text play trong btn play to hon, co border" +
            // "btn play co border"). Bo `flat`: o sanh khung doc gio co ANH NEN
            // phia sau chu khong con la mot khoi mau phang, ma tren anh nen thi
            // mot nut khong vien khong co gi tach no khoi canh nen - dung ly do
            // ma 18/09 da bo vien, nay quay nguoc lai vi cai nen da khac.
            label: L.resume ? 'CONTINUE' : 'PLAY', size: 46, hot: L.resume,
            outline: cc.color(0, 0, 0, 190), outlineW: 3,
            edgeW: 3, r: 12,
            // Ô chữ nhỏ chỉ dựng khi game có khai `playSub`: CardTable.button
            // không tạo nhãn phụ nếu không truyền `sub`, và thêm một nhãn rỗng
            // vào mọi nút PLAY chỉ để đấy là dịch chữ chính lên vài điểm.
            sub: this.cfg.playSub ? this.cfg.playSub() : undefined,
            cb: function () { self._play(L.resume); }
        });

        if (!L.second) return;

        var sec = L.second;
        this._btNew = this._mkBtn({
            x: L.colX, y: L.secY,
            w: L.colW, h: L.secH, z: 3,
            label: sec.label, size: 21,
            outline: cc.color(0, 0, 0, 170), outlineW: 2,
            edgeW: 2, r: 10,
            cb: function () {
                if (sec.cb) { sec.cb(); return; }
                self._play(false);
            }
        });
    },

    _play: function (resume) {
        // Chặn bấm lần hai: chuyển cảnh mất vài khung, và hai lần startGame là
        // hai bàn chơi chồng nhau.
        if (this._busy) return;
        this._busy = true;
        CardProfile.flush();
        if (!resume && this.cfg.newGame) this.cfg.newGame();
        // 20/09 (anh soi Spades): "an play o lobby khi ko du tien, thay hien
        // text not enough coin..., sau do ko bam duoc bat cu btn nao nua".
        //
        // Ba sanh (Gin / Hearts / Spades) chan tien NGAY O SANH: chung toast
        // roi `return` - khong vao ban, ma `_busy` da bat len va khong ai ha
        // xuong. Sanh khoa cung, ke ca nut BACK, nen khong con duong nao ra.
        //
        // Hai lop luoi:
        //   1. `cfg.play` tra ve `false` = TU CHOI -> ha `_busy` ngay;
        //   2. du no quen tra ve gi, sau 1,2 s ma sanh VAN CON tren cay (tuc
        //      khong he chuyen canh) thi tu ha. Sanh nao viet sau nay quen mat
        //      luat 1 cung khong the khoa chet may nguoi choi duoc nua.
        var refused = this.cfg.play ? (this.cfg.play(resume) === false) : false;
        if (refused) { this._busy = false; return; }
        var self = this;
        this.scheduleOnce(function () {
            if (self.getParent()) self._busy = false;
        }, 1.2);
    },

    /* ══ thanh dưới ═══════════════════════════════════════════════════════ */

    /**
     * Ba tính năng phụ ngồi trên MỘT tấm nền chạy hết bề ngang.
     *
     * Tấm nền là thứ tách chúng khỏi việc chính: nhìn vào sảnh, mắt đọc được
     * ngay "phần trên là chơi, dải dưới là mấy thứ bên lề". Ba nút rời trôi
     * giữa nỉ thì chúng nặng ngang cụm PLAY, mà chúng không đáng thế.
     *
     * Chia đều theo tâm ô (`inner*(i+0.5)/3`) chứ không xếp liền nhau: nút hẹp
     * hơn ô của nó, nên giữa hai nút luôn có khe, và khe đó tự co giãn theo bề
     * ngang màn mà không cần hằng số nào.
     */
    /**
     * Anh cua thanh duoi, nam trong res/CardKit/ui (ban sao cua res/Tonk).
     *
     * Vi sao CHEP chu khong tro thang sang res/Tonk: phan CDN cua Klondike va
     * TriPeaks chi goi kem res/CardKit (xem cdn-parts.json). Tro sang res/Tonk
     * thi tren may that `fileOk` tra false va ca hang cua mat icon - dung cai
     * bay da lam bay lung bai o hai game nay thanh mau phang. Sau anh la nhe
     * (161 KB ca bo).
     */
    _uiIcon: function (name, h) {
        var path = 'res/CardKit/ui/' + name + '.png';
        if (!CardSkins.fileOk(path)) return null;
        var sp = new cc.Sprite(path);
        var sz = sp.getContentSize();
        if (!sz.height) return null;
        sp.setScale(h / sz.height);
        return sp;
    },

    /**
     * Thanh duoi theo DUNG kieu tam game ngang (anh chot 18/09): mot tam nen den
     * trong chay het be ngang, tren do la cac cua dang ICON + mot dong chu nho,
     * khong nut nao co vien.
     *
     * Truoc day sanh doc ve ba nut pill co vien sang. Dat canh tam nen den thi
     * ba cai vien do la ba duong ke khong lien quan, va hai nhom game doc ra
     * nhu hai app khac nhau.
     *
     * So cua VA viec chung lam thi KHONG doi: DAILY (diem danh + video), SHOP,
     * STATS - anh dan ro "tinh nang giu nguyen".
     */
    _buildBottomBar: function () {
        var L = this.L, self = this;

        var bg = new cc.DrawNode();
        CardTable.roundRect(bg, L.barX, L.barY, L.barW, L.barH, 14,
                            cc.color(0, 0, 0, 170));
        this.addChild(bg, 1);

        var inner = L.barW - 16;
        var slot  = inner / 3;
        var bw    = Math.round(Math.min(slot - 12, 200));
        var bh    = L.barH - 10;
        var by    = L.barY + 5;
        function slotX(i) {
            return Math.round(L.barX + 8 + slot * (i + 0.5) - bw / 2);
        }

        // Cua = nut PHANG khong nen (chi de bat cham + hieu ung nhun) + icon
        // rieng ben tren + chu nho ben duoi, giong het `door()` cua TgLobby.
        var door = function (i, icon, label, iconH, cb, offCb) {
            var bt = self._mkBtn({
                x: slotX(i), y: by, w: bw, h: bh, z: 3,
                label: '', size: 17, sub: label, subSize: 13,
                flat: true, bare: true,
                cb: cb, offCb: offCb
            });
            var ic = self._uiIcon(icon, iconH);
            if (ic) {
                ic.setPosition(bt.cx, bt.cy + 13);
                self.addChild(ic, 4);
                bt.__icon = ic;
            }
            return bt;
        };

        // Icon cao bh-42 chu khong bh-30: o bh-30 no trum xuong tan dong chu
        // (soi may that 18/09).
        // 01/10: cua XAM (het ca diem danh lan video hom nay) van nghe cham -
        // `_tapDaily` bao BACK TOMORROW chu khong im lang.
        var tapDaily = function () { self._tapDaily(); };
        this._btDaily = door(0, 'icon_daily',   'DAILY',  bh - 42, tapDaily, tapDaily);
        door(1, 'icon_shop',    'SHOP',  bh - 42, function () { self.openShop(); });
        door(2, 'icon_profile', 'STATS', bh - 40, function () { self._openStats(); });

        // Cham do nhap nhay o cua DAILY khi con viec de lam; tich xanh khi da
        // diem danh. Hai thu nay truoc day la `badge`/`dot` ve trong nut, gio
        // nut khong con nen nen chung thanh anh rieng nhu ben game ngang.
        // 18/09 (anh soi): cham do va tich xanh tung nam CHUNG mot cho nen de
        // len nhau. Hai thu nay noi hai chuyen khac han - "con viec" va "xong
        // roi" - nen phai doc duoc rieng: tich ben TRAI icon, cham ben PHAI.
        var d = this._uiIcon('red_dot', 16);
        if (d) {
            d.setPosition(this._btDaily.cx + 26, this._btDaily.cy + 24);
            this.addChild(d, 5);
            d.runAction(cc.repeatForever(cc.sequence(
                cc.fadeTo(0.9, 70), cc.fadeTo(0.9, 255))));
            this._dailyDot = d;
        }
        var t = this._uiIcon('tick_daily', 24);
        if (t) {
            t.setPosition(this._btDaily.cx - 26, this._btDaily.cy + 24);
            this.addChild(t, 5);
            this._dailyTick = t;
        }
    },

    /**
     * Cửa DAILY có BA trạng thái, và cả ba đều đáng bấm:
     *
     *   1. chưa điểm danh hôm nay  -> vàng + chấm đỏ, bấm là ăn quà
     *   2. đã điểm danh, còn lượt  -> huy hiệu video, bấm là +40 xu
     *   3. hết cả hai              -> xám, ghi rõ mai quay lại
     *
     * Gộp hai thứ vào một cửa chứ không tách "DAILY" và "FREE COINS" thành hai
     * nút: sau cú điểm danh đầu ngày, nút DAILY cũ nằm đấy xám ngoét suốt phần
     * còn lại của ngày — một phần tư hàng nút chết. Ở trạng thái 2 nó thành chỗ
     * kiếm xu, tức là cái sảnh vẫn còn một việc để làm.
     */
    /**
     * Cua DAILY co BA trang thai. Tu 18/09 cua nay la ICON + mot dong chu, nen
     * trang thai doc o DONG CHU DUOI va o cham do / tich xanh, khong con o nhan
     * giua nut (nhan giua bo trong, viet vao do la de chu len icon).
     */
    _syncDaily: function () {
        var bt = this._btDaily;
        var dot = this._dailyDot, tick = this._dailyTick;
        if (CardProfile.canCheckin()) {
            bt.setSub('DAILY');
            bt.setEnabled(true);
            if (dot) dot.setVisible(true);
            if (tick) tick.setVisible(false);
            return;
        }
        var left = this._adMaxDay() - this._adUsedToday();
        // 03/10 (anh chot): MOT trong hai icon moi luc. Con luot video thi cua
        // van con viec -> chi cham do; tich xanh chi khi xong het hom nay.
        if (tick) tick.setVisible(left <= 0);
        if (left > 0) {
            bt.setSub('FREE COINS ' + left);
            bt.setEnabled(true);
            if (dot) dot.setVisible(true);
        } else {
            bt.setSub('BACK TOMORROW');
            bt.setEnabled(false);
            if (dot) dot.setVisible(false);
        }
    },

    // 15/09 (anh chốt): quota video sảnh là CỦA TỪNG GAME — game nào cũng có
    // AD_MAX_DAY lượt riêng, game nọ không ăn vào game kia. Bộ đếm nằm trong
    // hồ sơ của game (CardProfile.lobbyAdUsed / noteLobbyAd).
    _adUsedToday: function () { return CardProfile.lobbyAdUsed(); },

    /**
     * Han muc video sanh MOI NGAY cua sanh nay.
     *
     * 19/09 (tools/solo-econ-sim.js): hai game khung doc khai 6 thay vi 4. Do
     * khong phai de nguoi choi giau hon ma vi ho KHONG CO duong nao khac:
     * tam game ngang thang mot van la an tien cua ba nguoi kia, con Klondike
     * va TriPeaks thi nguon thu duy nhat tu viec choi la thang van / qua man -
     * ma ban do mo phong cho thay nguoi choi yeu thang 15% va nguoi ket o
     * chang 121-200 thi qua man 10%. Ho het tien va ngoi do.
     *
     * Doi lai, day cung la huong TOT NHAT cho quang cao: rewarded la dinh dang
     * duoc xem TU NGUYEN, eCPM cao nhat, va khong cat ngang van nao. Them hai
     * lan hien moi nguoi moi ngay o day dang gia hon nhieu so voi nhet them
     * interstitial vao giua.
     */
    _adMaxDay: function () {
        var n = this.cfg.adMaxDay;
        return (n === undefined) ? CardLobby.AD_MAX_DAY : n;
    },
    _noteAdUsed:  function () { CardProfile.noteLobbyAd(); },

    /** Xu (icon) cho hieu ung bay; sanh Tongits Go ghi de bang coin_icon. */
    _coinSprite: function (sz) { return CardAssets.makeCoin(sz); },
    /** Dich cua xu bay = o vi tren thanh dau. */
    _coinTarget: function () { return { x: this.W - 60, y: this.H - 30 }; },

    /**
     * Xu bay ve vi (14/09, theo Galaxy Wing): bung ra quanh diem bam, dung nua
     * giay cho mat bat kip, roi bay ve o vi; `onLand` goi khi xu dau HA CANH
     * (chu dung de cap nhat so - so nhay truoc khi xu toi la mat khong noi duoc).
     */
    _flyCoins: function (fromX, fromY, count, onLand) {
        var self = this, tg = this._coinTarget();
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.5, hold = 0.45, pop = 0.18, landed = false;
        var land = function () {
            if (landed) return;
            landed = true;
            if (onLand) onLand();
            // 15/09: nảy ĐỒNG XU của ví (coinTag.bump) chứ không scale cả node —
            // con của coinTag đặt theo toạ độ tuyệt đối nên scale node là cả ví
            // nhảy về góc màn (anh soi "scale hơi lố").
            if (self._coinTag && self._coinTag.bump) self._coinTag.bump();
        };
        for (var i = 0; i < count; i++) {
            (function (i) {
                var c;
                try { c = self._coinSprite(20); } catch (e) { c = null; }
                if (!c) { if (i === 0) land(); return; }
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 26 + Math.random() * 14;
                var sx = fromX + Math.cos(ang) * rad, sy = fromY + Math.sin(ang) * rad * 0.6;
                c.setPosition(fromX, fromY);
                self.addChild(c, CardTable.Z_POPUP + 5);
                var s0 = c.getScale() || 1;
                c.setScale(s0 * 0.45);
                var delay = i * 0.045;
                // 15/09: bung ra KHONG phong qua co (1,25 -> 1,04 la du thay), bay ve
                // vi theo mot duong VONG (bezier: vong len roi ha xuong) thay vi duong
                // thang, ha canh thi nho lai vua phai chu khong teo ve 0,4.
                var mx = (sx + tg.x) / 2, my = Math.max(sy, tg.y) + 46;
                c.runAction(cc.sequence(
                    cc.delayTime(delay),
                    cc.spawn(cc.moveTo(pop, sx, sy).easing(cc.easeOut(2)),
                             cc.scaleTo(pop, s0 * 1.04).easing(cc.easeSineOut())),
                    cc.delayTime(hold),
                    cc.spawn(cc.bezierTo(dur, [cc.p(mx, my), cc.p(mx, my), cc.p(tg.x, tg.y)]).easing(cc.easeSineIn()),
                             cc.scaleTo(dur, s0 * 0.78)),
                    cc.callFunc(function () { land(); }),
                    cc.spawn(cc.fadeOut(0.14), cc.scaleTo(0.14, s0 * 0.62)),
                    cc.removeSelf()));
            })(i);
        }
        // Phong ho: sprite khong tao duoc / bi go som thi van cap nhat so.
        this.scheduleOnce(function () { land(); }, (count - 1) * 0.05 + pop + hold + dur + 0.2);
    },

    _tapDaily: function () {
        var self = this;

        if (CardProfile.canCheckin()) {
            var r = CardProfile.checkin();
            this.toast('DAY ' + r.streak + '  +' + r.reward);
            var b = this._btDaily;
            var ok = b && b.cx !== undefined && b.cy !== undefined;
            this._flyCoins(ok ? b.cx : this.W / 2, ok ? b.cy : this.H / 2, 6, function () { self._sync(); });
            return;
        }

        // Hết lượt video hôm nay: cửa đã xám (_syncDaily) nhưng vẫn nghe chạm
        // (offCb) — bấm vào phải có câu trả lời, không im lặng (01/10).
        if (this._adUsedToday() >= this._adMaxDay()) { this.toast('BACK TOMORROW'); return; }

        CardAds.reward('card_lobby', function (ok) {
            // Nhánh cb(false) BẮT BUỘC phải xử lý: không có video thì người chơi
            // vừa bấm một nút và không có gì xảy ra cả, và họ sẽ bấm lại.
            if (!ok) { self.toast('NO VIDEO RIGHT NOW'); return; }
            CardProfile.addCoins(CardLobby.AD_REWARD);
            self._noteAdUsed();
            CardProfile.flush();
            self.toast('+' + CardLobby.AD_REWARD);
            var b2 = self._btDaily;
            var ok2 = b2 && b2.cx !== undefined && b2.cy !== undefined;
            self._flyCoins(ok2 ? b2.cx : self.W / 2, ok2 ? b2.cy : self.H / 2, 5, function () { self._sync(); });
        });
    },

    /* ══ cửa hàng ═════════════════════════════════════════════════════════ */

    openShop: function () {
        var self = this;
        CardShop.open(this, {
            font: this._uiFont,
            coin: function (sz) { return self._coinSprite(sz); },
            sheet: function (o) { return self._makeSheet(o); },
            // Anh nut dong cua vo game (Tonk khoac Tongits Go co `close.png`).
            // Vo nao khong co thi CardShop tu ve mot hinh vuong bo goc.
            closeArt: this._shopCloseArt ? function (sz) { return self._shopCloseArt(sz); }
                                         : null,
            // Món tiêu hao riêng của game (PEEK) bày chung một quầy với mặt bài
            // và nỉ bàn. Xem ghi chú "hàng tiêu hao" trong CardShop.open.
            extra: this.cfg.extra || null,
            // 18/09: hai game khung doc (Klondike, TriPeaks) khong ban nen ban.
            noFelt: !!this.cfg.noFelt,
            onChange: function () { self.repaintFelt(); self._sync(); },
            onClose:  function () { self._sync(); }
        });
    },

    /**
     * Khung bảng phủ cho STATS / SETUP. Tách thành một hàm để game con thay
     * được VỎ (Tonk khoác art Tongits Go — nền tối 9-slice + nút sprite) mà
     * không phải chép lại cả _openStats/_openSetup/_togglePage. Mặc định là
     * đúng CardTable.sheet như trước, năm game còn lại không đổi gì.
     */
    _makeSheet: function (o) { return CardTable.sheet(this, o); },

    /* ══ bảng STATS ═══════════════════════════════════════════════════════ */

    /**
     * Bang STATS.
     *
     * 18/09 (anh chot): moi dong cach nhau 36 diem va co mot NET KE MO ngan
     * giua hai dong. Bang cu la tam dong chu xep sat nhau, mat phai tu doi
     * tung cap nhan-so; mot net ngang mo 1 diem la du de tach ra ma khong bien
     * cai bang thanh cai bang tinh.
     */
    _openStats: function () {
        var rows = (this.cfg.rows ? this.cfg.rows() : []) || [];
        var self = this;
        var cheat = !!CardLobby.CHEAT;
        var h = 96 + rows.length * 36 + 62 + (cheat ? 54 : 0);

        var sh = this._makeSheet({
            w: 360, h: h, font: this._uiFont,
            onClose: function () { self._sheet = null; }
        });
        this._sheet = sh;
        sh.frame();

        sh.text('STATS', 24, sh.cx, sh.top - 32, CardTable.GOLD);

        var lit = CardTable.FELT_LIT;
        var line = cc.color(lit.r, lit.g, lit.b, 46);
        var y = sh.top - 76;
        for (var i = 0; i < rows.length; i++) {
            sh.text(rows[i][0], 15, sh.x + 26, y, CardTable.INK_DIM, 0);
            sh.text('' + rows[i][1], 18, sh.x + sh.w - 26, y, CardTable.INK, 1);
            if (i < rows.length - 1 && sh.dn) {
                sh.dn.drawSegment(cc.p(sh.x + 24, y - 18),
                                  cc.p(sh.x + sh.w - 24, y - 18), 0.5, line);
            }
            y -= 36;
        }

        if (cheat) {
            sh.btn({
                x: sh.cx - 110, y: sh.y + 74, w: 220, h: 42,
                label: 'CHEAT +' + CardLobby.CHEAT_COINS, size: 16, hot: true,
                cb: function () {
                    CardProfile.addCoins(CardLobby.CHEAT_COINS);
                    CardProfile.flush();
                    self._sync();
                    self.toast('+' + CardLobby.CHEAT_COINS);
                    sh.close();
                }
            });
        }

        sh.btn({
            x: sh.cx - 80, y: sh.y + 20, w: 160, h: 42,
            label: 'CLOSE', size: 20,
            cb: function () { sh.close(); }
        });
    },

    /* ══ bảng SETUP ═══════════════════════════════════════════════════════
     *
     * `cfg.opts()` trả về mảng hàng, mỗi hàng một trong hai dạng:
     *
     *   { label, choices: ['EASY','NORMAL','HARD'],
     *     get: fn -> chỉ số, set: fn(i), note: fn -> chuỗi giải thích }
     *
     *   { label, page: [ {label, get: fn -> bool, set: fn(bool)}, ... ] }
     *
     * Dạng thứ hai mở TRANG KHÁC trên CÙNG cái bảng (sh.reset) chứ không bật
     * thêm một lớp phủ nữa: Tonk có bảy công tắc luật, nhét chung một trang là
     * tràn khung 500 điểm, mà chồng hai lớp phủ thì bấm back một nhát chỉ đóng
     * được một lớp và người chơi tưởng máy treo.
     */
    _openSetup: function () {
        var list = (this.cfg.opts ? this.cfg.opts() : []) || [];
        if (!list.length) { this.toast('NOTHING TO SET UP'); return; }

        var self = this;
        // 18/09: 78 -> 92 va chan 62 -> 76. Dong ghi chu cua moi hang nam o
        // `by - 20`; o buoc 78 no de dung len NHAN cua hang ke duoi, con dong
        // ghi chu cuoi cung thi de len nut DONE. Hai con so nay la khoang ho
        // cho dong ghi chu do, khong phai trang tri.
        var ROW = 104, TITLE = 52, FOOT = 84;
        var h = TITLE + list.length * ROW + FOOT;

        var sh = this._makeSheet({
            w: 452, h: h, font: this._uiFont,
            onClose: function () { self._sheet = null; self._sync(); }
        });
        this._sheet = sh;
        this._setupPage(sh, list);
    },

    _setupPage: function (sh, list) {
        var self = this;
        sh.reset();
        sh.frame();
        sh.text('SETUP', 26, sh.cx, sh.top - 32, CardTable.GOLD);

        var y = sh.top - 72;
        for (var i = 0; i < list.length; i++) {
            // NGAN MO giua hai muc (18/09 dot 2). Ke TRUOC hang thu hai tro di,
            // khong ke duoi hang cuoi: mot net ngay tren nut DONE lai chia bang
            // thanh "phan noi dung" va "phan nut" mot lan nua.
            //
            // 19/09 (anh: "vach ke mo phai o DUOI dong flips chu, chia theo
            // phan ma"): moi MUC la nhan + hang nut + dong ghi chu, ba thu di
            // voi nhau. Net ke o `y + 34` roi vao giua dong ghi chu cua muc
            // tren va hang nut cua chinh no - tuc no cat DOI muc tren. Dong ghi
            // chu cua muc tren nam o `y + 26`, nhan cua muc nay o `y`, nen cho
            // duy nhat dung la khoang giua hai cai do.
            if (i > 0) {
                var ly = y + 13;
                var ec = CardTable.FELT_LIT;
                sh.dn.drawSegment(cc.p(sh.x + 22, ly), cc.p(sh.x + sh.w - 22, ly),
                                  0.5, cc.color(ec.r, ec.g, ec.b, 64));
            }
            this._setupRow(sh, list[i], y);
            y -= 104;
        }

        sh.btn({
            x: sh.cx - 90, y: sh.y + 20, w: 180, h: 46,
            label: 'DONE', size: 21, hot: true,
            cb: function () { sh.close(); }
        });
    },

    _setupRow: function (sh, row, y) {
        var self = this;
        sh.text(row.label, 14, sh.x + 24, y, CardTable.INK_DIM, 0);

        if (row.page) {
            sh.btn({
                x: sh.x + sh.w - 152, y: y - 18, w: 128, h: 36,
                label: 'OPEN >', size: 16,
                cb: function () { self._togglePage(sh, row); }
            });
            return;
        }

        var n = row.choices.length;
        var gap = 10;
        var w = Math.floor((sh.w - 48 - gap * (n - 1)) / n);
        var by = y - 56, bts = [];

        var pick = function (idx) {
            return function () {
                row.set(idx);
                CardProfile.flush();
                for (var k = 0; k < bts.length; k++) bts[k].setHot(k === idx);
                if (note && row.note) note.setString(row.note());
            };
        };

        var cur = row.get();
        for (var i = 0; i < n; i++) {
            bts.push(sh.btn({
                x: sh.x + 24 + (w + gap) * i, y: by, w: w, h: 42,
                label: row.choices[i], size: 16, hot: (i === cur),
                // 18/09 dot 2 (anh chot): khong vien; dang chon moi co vien, va
                // net MONG (1 thay vi 2).
                edgeHot: true, edgeW: 1,
                cb: pick(i)
            }));
        }

        var note = null;
        if (row.note) {
            note = sh.text(row.note(), 12, sh.cx, by - 22, CardTable.INK_DIM);
        }
    },

    /**
     * Trang công tắc (Tonk: bảy luật biến thể).
     *
     * Hàng có hai dạng. Dạng thường là công tắc ON/OFF (`get`/`set`). Dạng thứ
     * hai là nút ĐẢO QUA LẠI giữa vài giá trị (`text` in ra chữ đang chọn,
     * `tap` đảo sang giá trị kế) — Tonk có hai luật kiểu ấy: chia 5 hay 7 lá,
     * và ngưỡng tonk 11 hay 13. Nhét chúng thành ON/OFF là bắt người chơi đoán
     * "ON" nghĩa là 5 hay 7.
     */
    _togglePage: function (sh, row) {
        var self = this, list = row.page;
        sh.reset();
        sh.frame();
        sh.text(row.label, 22, sh.cx, sh.top - 30, CardTable.GOLD);

        var y = sh.top - 74, i;
        var mk = function (item, ty) {
            var cyc = !!item.text;
            var bt = sh.btn({
                x: sh.x + sh.w - 122, y: ty - 15, w: 98, h: 30,
                label: cyc ? item.text() : (item.get() ? 'ON' : 'OFF'),
                size: 14, hot: cyc ? true : item.get(),
                cb: function () {
                    if (cyc) {
                        item.tap();
                        bt.setLabel(item.text());
                    } else {
                        var v = !item.get();
                        item.set(v);
                        bt.setLabel(v ? 'ON' : 'OFF');
                        bt.setHot(v);
                    }
                    CardProfile.flush();
                }
            });
            sh.text(item.label, 14, sh.x + 24, ty, CardTable.INK, 0);
        };
        for (i = 0; i < list.length; i++) { mk(list[i], y); y -= 40; }

        sh.btn({
            x: sh.cx - 80, y: sh.y + 18, w: 160, h: 42,
            label: '< BACK', size: 20,
            cb: function () {
                self._setupPage(sh, (self.cfg.opts ? self.cfg.opts() : []) || []);
            }
        });
    },

    /* ══ cập nhật ═════════════════════════════════════════════════════════ */

    /** Đồng bộ mọi thứ đọc từ hồ sơ. Gọi sau mỗi thay đổi và ở onEnter. */
    _sync: function () {
        if (this._coinTag) this._coinTag.set(CardProfile.coins());
        if (this._lbChips && this.cfg.chips) {
            var s = (this.cfg.chips() || []).join('  -  ');
            this._lbChips.setString(s);
            // Lưới an toàn cho ngày có game khai thêm một nhãn: đo bề ngang THẬT
            // rồi hạ cỡ chữ cho vừa khe. Không dùng setDimensions vì nó khoá
            // getContentSize().width về đúng con số đã đặt (#LabelTTF), đo xong
            // là mù luôn.
            var slot = this.L.chipSlot || 999;
            for (var sz = 14; sz > 9; sz--) {
                this._lbChips.setFontSize(sz);
                if (this._lbChips.getContentSize().width <= slot) break;
            }
        }
        if (this._btPlay && this.cfg.playSub) {
            this._btPlay.setSub(this.cfg.playSub());
        }
        this._syncDaily();
    },

    /* ══ chạm + phím ══════════════════════════════════════════════════════ */

    /**
     * Đăng ký nút và ô chạm của nó trong một nhịp.
     *
     * Nút tắt nuốt chạm im lặng, trừ khi khai `offCb` (01/10: cửa DAILY / FREE
     * COINS hết lượt vẫn phải trả lời BACK TOMORROW).
     */
    _mkBtn: function (o) {
        o.font = o.font || this._uiFont;
        var bt = CardTable.button(this, o);
        var self = this;
        this._hits.push({
            rect: bt.rect,
            cb: function () {
                if (!bt.enabled()) { if (o.offCb) o.offCb(bt); return; }
                bt.bump();
                if (o.cb) o.cb(bt);
            }
        });
        return bt;
    },

    /**
     * 11/12 (anh): app "mot game" tren iOS (vao thang game chu, khong co menu) -> roi game vo nghia, sanh AN nut back
     * (ca o cham). Hoi qua typeof: portal cu chua co GameUtils.canLeaveGame thi van nhu cu. Moi sanh ve (TgLobby,
     * *VegasLobby, *GoldLobby...) goi ham nay luc dung nut back. Phim back cung giu nguyen (iOS khong co phim do).
     */
    _canLeave: function () {
        return !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
    },

    /**
     * Hop "roi game?".
     *
     * 18/09 (anh chot): KHONG dung `_showExitPopup` cua portal nua. Hop do
     * dung bo mau rieng cua menu app (khung xanh la, chu trang) nen dat tren
     * sanh tim TriPeaks no doc ra nhu mot cua so cua app khac dan de len.
     * Hop nay ve bang DUNG bo mau cua theme dang chay, va dung dung hinh dang
     * voi hop trong ban choi (CardTable.confirmBox) - cung mot cau hoi thi
     * phai cung mot cai hop.
     */
    _exitPopup: function () {
        var self = this, W = this.W, H = this.H;
        if (this._exitBox) return;

        var box = new cc.Node();
        this.addChild(box, CardTable.Z_POPUP + 10);
        this._exitBox = box;

        var dw = Math.min(360, W - 40), dh = 210;
        var dx = (W - dw) / 2, dy = (H - dh) / 2;
        var btnW = Math.min(132, (dw - 88) / 2), btnH = 54, btnY = dy + 30;
        var yesX = W / 2 - btnW - 22, noX = W / 2 + 22;

        var dn = new cc.DrawNode();
        dn.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 170), 0,
                    cc.color(0, 0, 0, 170));
        CardTable.roundRect(dn, dx, dy, dw, dh, 12, CardTable.PANEL,
                            CardTable.FELT_LIT);
        // 18/09 dot 2 (anh chot): xanh la + cam, giong CardTable.confirmBox.
        // Do + xanh duong la bo mau hop he dieu hanh, lac khoi bang mau cua bo
        // game bai.
        // 20/09 (anh: "thieu chua sua popup leave khi bam back tu lobby").
        // Hom qua em moi doi nut YES o hop TRONG BAN (CardTable.confirmBox) ma
        // quen hop o SANH - hai hop phai giong het nhau, do la ly do hop nay ton
        // tai. Sanh nao khai `theme.yes` thi lay mau do; khong khai thi xanh la.
        var th = this._popupTheme || {};
        var col = function (a, r, g, b, al) {
            return a ? cc.color(a[0], a[1], a[2], a[3] === undefined ? al : a[3])
                     : cc.color(r, g, b, al);
        };
        CardTable.roundRect(dn, yesX, btnY, btnW, btnH, 8,
                            col(th.yes, 38, 132, 74, 240),
                            col(th.yesEdge, 120, 226, 160, 220));
        CardTable.roundRect(dn, noX, btnY, btnW, btnH, 8,
                            cc.color(198, 110, 28, 240), cc.color(255, 190, 110, 220));
        box.addChild(dn, 0);

        var mk = function (str, size, x, y, col) {
            var t = new ccui.Text(str, self._uiFont, size);
            t.setAnchorPoint(0.5, 0.5);
            t.setPosition(x, y);
            t.setColor(col);
            box.addChild(t, 1);
        };
        mk('LEAVE GAME?', 26, W / 2, dy + dh - 54, CardTable.GOLD);
        mk('BACK TO THE GAME LIST', 13, W / 2, dy + dh - 92, CardTable.INK_DIM);
        mk('YES', 23, yesX + btnW / 2, btnY + btnH / 2, cc.color(255, 255, 255));
        mk('NO', 23, noX + btnW / 2, btnY + btnH / 2, cc.color(255, 255, 255));

        var close = function () {
            if (!self._exitBox) return;
            self._exitBox.removeFromParent(true);
            self._exitBox = null;
        };
        var yes = cc.rect(yesX, btnY, btnW, btnH);
        var no  = cc.rect(noX, btnY, btnW, btnH);

        // Listener RIENG, nuot sach: hop nay phu len ca sanh nen khong duoc de
        // mot cu cham nao roi xuong cac nut ben duoi.
        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; },
            onTouchEnded: function (touch) {
                var q = touch.getLocation();
                if (cc.rectContainsPoint(yes, q)) {
                    close();
                    cc.eventManager.removeListener(lis);
                    if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) {
                        GameUtils.backToMainScene();
                    }
                    return;
                }
                if (cc.rectContainsPoint(no, q)) {
                    close();
                    cc.eventManager.removeListener(lis);
                }
            }
        });
        cc.eventManager.addListener(lis, box);
        box._onBack = close;   // 02/10: back lần nữa = NO (CardTable.backTop)
    },

    _initInput: function () {
        var self = this, L = this.L, H = this.H, W = this.W;
        // 08/12 iOS: thanh tren ha xuong ST (vung an toan) -> o cham tinh tu day thanh toi mep man (ST = 0: y nhu cu).
        var st = this.ST || 0;

        // Hai ô chạm không có nút: "< BACK" và cụm xu ở thanh trên. Đăng ký SAU
        // các nút để nút thắng nếu có chồng lấn (không có, nhưng thứ tự này là
        // thứ tự đọc được).
        // 11/12 (anh): app mot game iOS -> khong dang ky o "< BACK" (nut da an, khong de vung cham vo hinh)
        if (this._canLeave()) {
            this._hits.push({
                rect: cc.rect(0, H - st - L.topH, 100, L.topH + st),
                cb: function () { self._exitPopup(); }
            });
        }
        this._hits.push({
            // Chạm vào ví là mở tủ đồ — cử chỉ ai cũng thử, và nó dẫn đúng chỗ
            // tiêu tiền. Cửa SHOP vẫn còn cho người không nghĩ ra.
            rect: cc.rect(W - 130, H - st - L.topH, 130, L.topH + st),
            cb: function () { self.openShop(); }
        });
        // 18/09: sảnh nào bỏ thẻ SETUP (`_noSetup`, xem TgLobby) thì không đăng
        // ký ô chạm này — chỗ đó giờ là thanh kéo mức cược.
        if (!this._noSetup) {
            this._hits.push({
                rect: this._sumRect,
                cb: function () { self._openSetup(); }
            });
        }

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                self._drag = null;
                if (self._busy) return true;
                var q = touch.getLocation(), k;
                for (k = 0; k < self._drags.length; k++) {
                    if (cc.rectContainsPoint(self._drags[k].rect, q)) {
                        self._drag = self._drags[k];
                        self._drag.moved(q);
                        break;
                    }
                }
                return true;
            },
            onTouchMoved: function (touch) {
                if (self._drag) self._drag.moved(touch.getLocation());
            },
            onTouchCancelled: function () { self._drag = null; },
            onTouchEnded: function (touch) {
                if (self._drag) {
                    var d = self._drag;
                    self._drag = null;
                    if (d.ended) d.ended();
                    return;
                }
                if (self._busy) return;
                var p = touch.getLocation();
                for (var i = 0; i < self._hits.length; i++) {
                    if (cc.rectContainsPoint(self._hits[i].rect, p)) {
                        // Lỗi trong một nút KHÔNG được giết cả sảnh. Không có
                        // lưới này thì một ngoại lệ giữa `startGame` để `_busy`
                        // bật vĩnh viễn: bàn chơi không mở ra, mà sảnh cũng
                        // không còn bấm được gì nữa — đọc ra y hệt "treo game".
                        // Đúng cái anh gặp khi TonkDefs thiếu ba màu đồng hồ.
                        try { self._hits[i].cb(); }
                        catch (e) {
                            self._busy = false;
                            cc.log('CardLobby: nut nem loi - ' +
                                   (e && e.message) + '\n' + (e && e.stack));
                        }
                        return;
                    }
                }
            }
        }), this);

        // Phím back cứng CHỈ bắn onKeyReleased — bắt ở onKeyPressed là bắt hụt
        // (memory back-cung-chi-onkeyreleased).
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (key, event) {
                if (key !== cc.KEY.back && key !== cc.KEY.escape) return;
                // Nuốt phím: listener back của portal (BaseUI, fixed priority 1)
                // chạy SAU listener này và bật hộp "LEAVE GAME?" màu xanh của nó
                // đè lên popup riêng của game (soi BlueStacks 11/09).
                if (event && event.stopPropagation) event.stopPropagation();
                // Lớp phủ nuốt được CHẠM nhưng không nuốt được PHÍM. Không chặn
                // ở đây thì mở tủ đồ rồi bấm back sẽ ăn ngay hộp "LEAVE GAME?"
                // chẳng hiểu từ đâu ra (cùng bẫy đã vá ở CardTable.askLeave).
                // 02/10 (#F): back() - hop hoi "BUY X?" dang mo thi chi dong hop do.
                if (CardShop.isOpen()) { CardShop.back(); return; }
                // 02/10 (anh chốt #3): popup / bảng / hộp LEAVE GAME? đang mở thì
                // back ĐÓNG cái trên cùng. Trước đây popup DAILY đang mở mà back là
                // bật LEAVE GAME? đè lên, còn hộp LEAVE GAME? đang mở thì back im.
                if (CardTable.backTop(self)) return;
                if (self._sheet && self._sheet.alive()) { self._sheet.close(); return; }
                self._exitPopup();
            }
        }), this);
    },

    /* ══ tiện ích ═════════════════════════════════════════════════════════ */

    /**
     * Dòng chữ báo ngắn ở ngay trên hàng ba cửa.
     *
     * Đặt ở đó chứ không giữa màn: cái cần báo luôn là kết quả của một cú bấm ở
     * hàng dưới cùng ("+40", "DAY 3 +80"), mà mắt đang ở đó.
     */
    toast: function (msg) {
        // Toast truoc da tu go (removeSelf) thi `_toastLb` la xac JSB: goi
        // getParent() len no la "Invalid Native Object", nem giua callback ->
        // moi thu SAU toast (xu bay, _sync) khong chay. Day la ly do FREE COINS
        // chi an lan dau (soi logcat BlueStacks 15/09). Ha tham chieu TRUOC
        // removeSelf, va boc getParent trong try cho chac.
        var old = this._toastLb, alive = false;
        this._toastLb = null;
        if (old) { try { alive = !!old.getParent(); } catch (e) { alive = false; } }
        if (alive) old.removeFromParent(true);
        var L = this.L, self = this;
        var t = new ccui.Text(msg, this._uiFont, 20);
        t.setAnchorPoint(0.5, 0.5);
        t.setPosition(this.W / 2, L.barY + L.barH + 22);
        t.setColor(CardTable.GOLD);
        this.addChild(t, CardTable.Z_HUD);
        this._toastLb = t;
        t.runAction(cc.sequence(
            cc.moveBy(0.9, 0, 18), cc.fadeOut(0.35),
            cc.callFunc(function () { if (self._toastLb === t) self._toastLb = null; }),
            cc.removeSelf()));
    },

    /* ══ vòng đời ═════════════════════════════════════════════════════════ */

    onEnter: function () {
        this._super();
        // Quay lại sảnh từ một ván xong: xu, thành tích, ván dở đều đã đổi.
        // `_busy` phải hạ, không thì bấm PLAY lần nữa không ăn.
        this._busy = false;
        this._sync();
        // Chay hoat canh o DAY chu khong phai trong ctor: sanh song lai sau moi
        // van (layer giu nguyen, chi onEnter chay lai), nen dat trong ctor thi
        // ca doi chi thay mot lan duy nhat. Va `_busy = false` ngay tren se xoa
        // mat cai khoa cham cua hoat canh neu dat truoc.
        this._intro();
    },

    onExit: function () {
        // Ghi ví cưỡng bức — thiếu dòng này là thoát app đúng lúc mất xu vừa
        // kiếm (xem đầu CardProfile.js).
        CardProfile.flush();
        this._super();
    }
});

// Video sảnh: +100 coin, tối đa 6 lượt MỖI NGÀY MỖI GAME (ví riêng, quota
// riêng). Số chốt bằng tools/econ-sim.js 15/09: 40 x 5 = 200/ngày không cứu
// nổi người chơi yếu ở bàn 50 (4 ván là hết), họ bị khoá cả ngày; 100 x 6 = 600
// đủ 12 ván Tonk / 6 ván Hearts để chơi tiếp - và đó chính là 6 lượt video.
// 18/09 (econ-sim bo D): 100 x 6 = 600/ngay chi bang xem video la qua nhieu so
// voi mot tran thang (120); gio 60 x 4 = 240.
// Font chu art cua dai ten game (ban sao PaytoneOne cua bo Tongits Go).
CardLobby.ART_FONT = 'res/CardKit/ui/PaytoneOne.ttf';

// 18/09 (anh yeu cau de test): nut cong vang trong bang STATS. Ban phat hanh
// PHAI de false - day la cua hau vao vi tien.
// 18/09 dot 2: co chu ten game o sanh doc. 40 -> 56.
CardLobby.TITLE_SIZE = 56;

// 31/10 (anh chot): dong CHEAT luon hien o hai ban test - com.app.test (ngang) / com.app.test.portrait (doc) - va
// luon tat o moi ban clone. Ten goi lay tu NativeUtils.getPackageNameJS (nuong cung trong JS portal tung ban app) nen
// ban clone dung chung phan game tren CDN khong bao gio thay. Truoc la co tay `false` (ban test cung mat).
CardLobby.CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
CardLobby.CHEAT = (function () {
    try {
        var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
        return CardLobby.CHEAT_PKGS.indexOf(pkg) >= 0;
    } catch (e) { return false; }
})();
CardLobby.CHEAT_COINS = 100000;

// 05/11/2026 (anh: "free coin cung giam nhu de xuat"): 60 -> 30 cung dot von khoi diem 100 + cuu tro 100 - 4 luot/ngay
// = 120 coin, khong con lon hon ca von ban dau
CardLobby.AD_REWARD  = 30;
CardLobby.AD_MAX_DAY = 4;
