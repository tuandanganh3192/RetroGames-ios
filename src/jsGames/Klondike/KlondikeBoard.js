/**
 * Klondike — KlondikeBoard.js — BÀN CHƠI. Khung dọc 500x800.
 *
 * Kế thừa CardTable, nên đã có sẵn: nền dạ, HUD trên cùng có nút ✕ và ví coin,
 * phím back cứng bắt ở onKeyReleased, hộp xác nhận rời ván, và chỗ trừ banner.
 * File này chỉ lo bố cục bảy cột + bốn nền + nọc/bãi, và ba đường vào của ngón
 * tay: chạm để tự đi, kéo để tự đặt, chạm nọc để bốc.
 *
 * ── 52 SPRITE DỰNG MỘT LẦN, KHÔNG ĐẺ THÊM LÁ NÀO NỮA ─────────────────────
 *
 * Lá bài là số nguyên 0..51, nên `this._sp[id]` là ĐÚNG một CardSprite cho mỗi
 * lá, dựng hết trong ctor rồi không bao giờ tạo/xoá thêm. Mọi nước đi chỉ là
 * đổi vị trí và đổi z của những sprite đã có.
 *
 * Cách kia — mỗi lần đi thì tạo sprite mới ở đích, xoá sprite cũ ở nguồn — là
 * đúng con đường đã gây SIGSEGV giữa ván ở memory
 * drawnode-ve-lai-moi-khung-lam-crash: một ván Klondike đi 200+ nước, undo/redo
 * nữa là gấp đôi, tức hàng trăm lần cấp/thu node trong một ván. Ở đây số node
 * trong cây là HẰNG SỐ từ khung đầu tới khung cuối.
 *
 * Hệ quả tiện lợi: undo không cần code riêng. `state.undo()` rồi
 * `_relayout(true)` — cùng một hàm vẽ, chạy ngược cũng ra đúng.
 *
 * ── VÌ SAO THẢ BÀI TÍNH THEO KHOẢNG CÁCH, KHÔNG TÍNH THEO Ô CHỮ NHẬT ────
 *
 * `_dropTarget()` không hỏi "ngón tay có nằm trong ô cột 3 không". Nó lấy DANH
 * SÁCH NƯỚC ĐI HỢP LỆ từ `state.allMoves()`, rồi chọn nước có tâm đích gần đầu
 * chồng đang kéo nhất. Hai cái lợi:
 *   • Không bao giờ thả được vào chỗ sai luật, vì chỗ sai luật không có trong
 *     danh sách. Không phải kiểm luật lần thứ hai ở tầng hiển thị — mà kiểm hai
 *     lần là hai lần lệch nhau.
 *   • Tha thứ cho tay. Cột rộng 66 điểm, khe 4 điểm; đòi thả đúng trong ô là
 *     trượt liên tục trên màn 5 inch. Bán kính DROP_SNAP 60 nghĩa là thả lệch
 *     gần một thân lá vẫn ăn.
 */

/*
 * 06/11 (reskin KLONDIKE GOLD RUSH 1898): `KlondikeGold.board` (KlondikeGoldBoard.js) GHI DE ham cung ten o day VA ham
 * cung ten cua CardTable (_buildFelt, _buildHud, confirmBox...); ban goc cua file nay giu lai duoi ten `_kg<ten>`
 * (vd `_kg_winFlight`), ban goc CardTable goi qua `CardTable.prototype.<ten>.call(this)`. Khong co theme (ban live)
 * thi game y nhu cu.
 */
var KlondikeBoard = CardTable.extend((function (o) {
    var mix = (typeof KlondikeGold !== 'undefined' && KlondikeGold.board) ? KlondikeGold.board : {};
    for (var k in mix) {
        if (o[k] !== undefined) o['_kg' + k] = o[k];
        o[k] = mix[k];
    }
    return o;
})({

    /**
     * @param scene KlondikeGameScene — cần `backToLobby()`.
     * @param cfg   { seed, drawCount (1|3), vegas, difficulty ('easy'|'medium'|'hard') }
     */
    ctor: function (scene, cfg) {
        cfg = cfg || {};
        this._super({
            portrait: true,
            title: 'SOLITAIRE',
            font: KlondikeDefs.FONT,
            showCoins: true,
            onExitGame: function () { scene.backToLobby(); }
        });

        this.scene = scene;
        this.cfg = cfg;

        this.state = new KlondikeState(cfg.seed | 0, {
            drawCount: cfg.drawCount === 3 ? 3 : 1,
            vegas: !!cfg.vegas
        });
        // Ghi lai chu ky the bai sau moi nuoc, de goi y khong khuyen nhung cu
        // doi cho dua ban ve mot the da qua (xem KlondikeState._seenBefore).
        // Bo giai chay duoi node KHONG bat co nay.
        this.state.trackRepeat = true;

        // Lượt trợ giúp còn lại. Đếm THEO VÁN, không theo hồ sơ: mua bằng coin
        // thì cộng vào đây rồi ván sau lại về 3. Bán "undo vĩnh viễn" là bán
        // luôn cái khó của game.
        this._undoLeft = KlondikeDefs.FREE_UNDO;
        this._hintLeft = KlondikeDefs.FREE_HINT;

        this._over = false;      // ván đã kết thúc (thắng hoặc bí và đã báo)
        this._busy = false;      // đang chạy hoạt cảnh dài (auto về nền)
        this._hintRun = null;    // day la dang chop vien goi y (18/09 dot 2)

        this._computeLayout();
        this._buildSlots();
        this._buildCards();
        this._buildStats();
        this._buildButtons();
        this._initTouch();

        this._relayout(false);
        this._syncHud();
        this._dealIntro();
    },

    /**
     * Chia bai: bay cot bay ra tu chong noc, LAN LUOT TUNG HANG (anh chot 18/09).
     *
     * Vi sao tung hang chu khong tung cot: chia bai that cung di ngang - mot la
     * cho moi cot, quay lai dau, la thu hai... Di doc tung cot thi mat doc ra
     * "bay lan chia", di ngang thi doc ra "mot lan chia".
     *
     * Chi chay o van MOI (`state.moves` con 0). Van da di nuoc nao roi ma bay
     * lai tu dau la noi doi voi nguoi choi.
     *
     * Khong dung RepeatForever, khong dung DrawNode moi - moi la chay dung mot
     * moveTo (memory drawnode-ve-lai-moi-khung-lam-crash).
     */
    _dealIntro: function () {
        var D = KlondikeDefs, st = this.state, self = this;
        if (st.moves) return;
        var sx = this._slotX(D.LOC_STOCK), sy = this.topY;

        // 19/09 (anh chot, lam lai lan hai): "bai tu chong up bay lan luot ra
        // tung cot, moi cot tu tren xuong duoi, chi bay, ko xoay, up het. Sau
        // khi du bai cac cot thi tu phai qua trai, lan luot tung cot mo la bai
        // duoi cung".
        //
        // Ban truoc di theo HANG (mot la cho moi cot, quay lai dau, la thu
        // hai...) - dung cach chia bai that, nhung tren man hinh no ra 28 la
        // nhay loan xa va mat khong bam duoc cai gi. Di theo COT thi mat bam
        // duoc: mot cot moc len, xong, sang cot ke.
        //
        // 19/09 dot 6 (anh): cot chay tu PHAI sang TRAI, cung chieu voi pha lat
        // sau do. Ban truoc em chay trai->phai roi lat phai->trai, thanh ra mat
        // phai quet nguoc lai mot lan - hai pha cung mot chieu thi no lien mach.
        var order = [], i, k;
        for (i = D.COLS - 1; i >= 0; i--) {
            var t = st.tableau[i];
            var all = t.down.concat(t.up);
            for (k = 0; k < all.length; k++) {
                var pos = this._tabPos(i, k);
                order.push({ id: all[k], x: pos.x, y: pos.y });
            }
        }

        // Dua het ve chong noc, up mat.
        for (k = 0; k < order.length; k++) {
            var sp0 = this._sp[order[k].id];
            sp0.stopActionByTag(CardSprite.TAG_MOVE);
            sp0.setRotation(0);
            sp0.setScale(KlondikeDefs.CARD_SCALE);
            sp0.setPosition(sx, sy);
            if (sp0.faceUp) sp0.setCard(order[k].id, false);
        }

        this._busy = true;
        this._dealing = true;
        var tok = (this._dealTok = (this._dealTok || 0) + 1);

        // 19/09 dot 11 (anh: "van nhanh... fill het 1 cot roi moi fill cot tiep
        // theo, tu phai qua trai, khi fill het cot thi dung 0,5 s, sau do lat
        // lan luot tung la cuoi"). Thu tu thi da dung tu dot 6; cai sai la
        // NHIP. 0,04 giay mot la thi 28 la het trong hon mot giay - mat chi kip
        // thay mot vet trang quet qua ban, khong doc duoc la "tung la bay ra".
        // 0,11 giay dat 28 la trong ~3 giay: du cham de dem tung la, va van
        // ngan hon mot hoi tho.
        //
        // 19/09 lan 3 (anh: "effect chia bai dau van cho nhanh hon 1 chut"):
        // 0,11 -> 0,075. Ca doan chia tu ~5,5 giay con ~4. Khong ha sau hon:
        // duoi 0,06 thi hai la lien nhau chong tiep nhau tren duong bay va mat
        // doc ra mot VET chu khong con la tung la mot - dung cai loi cua ban
        // 0,04 hoi dot 6.
        var STEP = 0.075;
        for (var j = 0; j < order.length; j++) {
            (function (c, d2) {
                self.scheduleOnce(function () {
                    if (self._dealTok !== tok) return;
                    var sp = self._sp[c.id];
                    sp.stopActionByTag(CardSprite.TAG_MOVE);
                    // Chi BAY. Khong xoay, khong doi co - anh chot vay, va no
                    // dung: 28 la vua bay vua xoay la 28 thu dong dau, mat
                    // khong theo duoc la nao.
                    var a = cc.moveTo(0.22, cc.p(c.x, c.y))
                              .easing(cc.easeQuadraticActionOut());
                    a.setTag(CardSprite.TAG_MOVE);
                    sp.runAction(a);
                }, d2);
            })(order[j], j * STEP);
        }

        // Lat: tu cot PHAI sang cot TRAI, moi cot mot la duoi cung. Nghi 0,5
        // giay sau khi la cuoi cham ban - mot dau cham cau tach hai pha, khong
        // co no thi la cuoi vua dap xuong da thay bai lat, hai viec dinh vao
        // nhau. 19/09 lan 3: dau cham cau 0,5 -> 0,35 va nhip lat 0,22 -> 0,16,
        // cung mot li do voi STEP. Dau cham cau phai CON, chi ngan lai.
        var landed = order.length * STEP + 0.24 + 0.35;
        var FLIP_STEP = 0.16;
        var nFlip = 0;
        for (i = D.COLS - 1; i >= 0; i--) {
            var upList = st.tableau[i].up;
            if (!upList.length) continue;
            (function (card, d2) {
                self.scheduleOnce(function () {
                    if (self._dealTok !== tok) return;
                    self._sp[card].flip(true);
                }, d2);
            })(upList[upList.length - 1], landed + nFlip * FLIP_STEP);
            nFlip++;
        }

        this.scheduleOnce(function () {
            if (self._dealTok !== tok) return;
            self._dealDone();
        }, landed + nFlip * FLIP_STEP + 0.12);
    },

    /**
     * Ket thuc hoat canh chia - het gio HOAC nguoi choi cham de bo qua.
     *
     * Doi `_dealTok` truoc tien: moi lenh hen gio cua luot chia deu so token
     * roi moi lam gi, nen doi so la ca day lenh con lai tu tat. Khong the dung
     * `unscheduleAllCallbacks` - no giet luon dong ho `_tick`.
     */
    _dealDone: function () {
        this._dealTok = (this._dealTok || 0) + 1;
        this._dealing = false;
        this._busy = false;
        this._relayout(false);
        this._syncButtons();
    },

    onEnter: function () {
        this._super();
        // Banner CHỈ trong ván, không ở sảnh (#333, #334). Neo DƯỚI vì mép trên
        // của khung dọc là nơi đặt bốn ô nền — xem ghi chú attachBanner ở CardAds.
        this.attachBanner('Klondike');
        this.schedule(this._bannerKick, 2);
        // Đồng hồ đếm giây. Một nhịp/giây là đủ: nhãn chỉ hiện mm:ss, mà thưởng
        // thời gian tính bằng giây nguyên (§1.5).
        this.schedule(this._tick, 1);
    },

    onExit: function () {
        this.unschedule(this._tick);
        this.detachBanner();
        this._super();
    },

    /**
     * 09/11 (anh: "Trepeaks: chua update UI khi banner xuat hien trong ban choi ... check 1 loat cac game"). Cung loi TriPeaks:
     * NEW DEAL di qua `KlondikeGameScene._swap` - gan ban MOI truoc (onEnter -> attachBanner -> showBanner) roi moi go ban CU
     * (onExit -> CardAds.detachBanner -> hideBanner). hideBanner cua ban cu den SAU nen ca van moi MAT banner; con Java vua
     * phat loadAd() trong showBanner da bi GONE ngay - luot nap ve trung luc view GONE do getHeight() = 0 -> mBannerHeightPx
     * ket 0 -> lan sau banner hien (sanh -> PLAY) Java bao 0 du banner nam tren man -> de 4 nut duoi (harness shots_bnk0911.js
     * bnk_new / bnk_stale; onBannerHeight / _relayout 0 loi ke ca node chet JSB). Ban -> ban chi go listener + nhip 1 s cua
     * ban cu (CasualAds.detachBanner), KHONG hideBanner; ban -> sanh van ha banner nhu cu.
     */
    detachBanner: function () {
        this.unschedule(this._bannerKick);
        var sc = this.scene, nx = sc ? sc._content : null;
        if (nx && nx !== this && (nx instanceof KlondikeBoard) &&
            typeof CasualAds !== 'undefined' && CasualAds.detachBanner) {
            CasualAds.detachBanner(this);
            return;
        }
        CardTable.prototype.detachBanner.call(this);
    },

    /**
     * 09/11 (anh: "sua luon di nhe" - lo hong con lai cua loi banner de day nut): Java co the NHO chieu cao banner = 0 trong
     * khi banner dang nam tren man - luot nap QC trung dung luc view dang GONE (roi ban ve sanh dung luc dang nap):
     * onAdLoaded do getHeight() = 0 nen khong ghi, va getBannerHeightPx() tra 0 toi luot nap trung ke tiep. Nhip 1 s cua
     * CasualAds chi HOI Java (van 0) nen ban khong chua cho.
     * Cu 2 s: man dang xin banner (`_bannerWanted`) ma JS van nhan 0 thi nho Java DO LAI view (MyGameAds.relayoutBanner -
     * ham Java co tu c8343a4e cung luc getBannerHeightPx, dang dung sau xoay may): banner dang hien that -> do ra > 0 ->
     * bao len JS -> onBannerHeight don ban; chua co QC thi view cao 0, khong doi gi. Da co chieu cao thi khong goi gi.
     */
    _bannerKick: function () {
        if (typeof MyGameAds === 'undefined' || !MyGameAds.getInstance) return;
        var ads = MyGameAds.getInstance();
        if (!ads || !ads._bannerWanted || !ads._callBannerJava) return;
        if (ads.getBannerHeight() > 0) return;
        ads._callBannerJava('relayoutBanner', '()V');
    },

    /* ══ bố cục ═══════════════════════════════════════════════════════════ */

    /**
     * Tính sẵn mọi toạ độ. Gọi lại khi banner báo chiều cao thật.
     *
     * Chỉ có PHẦN DƯỚI phụ thuộc banner: hàng nút và hàng chỉ số bị đẩy lên, và
     * trần dưới của cột bài tụt theo. Phần trên (nọc, bãi, bốn nền) neo vào mép
     * trên nên không đụng tới — banner neo dưới thì mép trên không đổi.
     */
    _computeLayout: function () {
        var D = KlondikeDefs;
        var W = this.W, H = this.H;

        this.colX = [];
        for (var i = 0; i < D.COLS; i++) {
            this.colX.push(D.MARGIN_X + i * (D.CARD_W + D.COL_GAP) + D.CARD_W / 2);
        }

        // 18/09 (anh chot): dai DIEM / GIO / NUOC nam NGAY DUOI HUD, khong con
        // nam duoi day canh hang nut. Ba con so do la thu nguoi choi liec giua
        // van; de duoi day thi mat phai roi khoi ban bai xuong tan mep man, va
        // no bi ken giua hang nut voi banner.
        this.statY = H - CardTable.HUD_H - 6 - D.STATS_H / 2;

        // 18/09 dot 2 (anh chot): "phan bai cho thap xuong hon mot chut, tach
        // khoi khu score/time phia tren". Khe 10 diem la khe cua hai thu DINH
        // nhau; 30 la khe cua hai KHU khac nhau.
        // Hàng trên: tâm y của nọc / bãi / bốn nền.
        this.topY = this.statY - D.STATS_H / 2 - 30 - D.CARD_H / 2;

        // Mép TRÊN của lá đầu tiên trong mỗi cột.
        this.tabTop = this.topY - D.CARD_H / 2 - 16;

        // Hàng nút tinh tu duoi len, da tru banner.
        var base = this.bannerPad + 8;
        this.btnY = base + D.BTN_H / 2;
        this.tabBottom = base + D.BTN_H + 10;
    },

    /**
     * Banner trả về chiều cao thật. Dời hàng nút, hàng chỉ số, và xếp lại bài.
     *
     * #473: banner ĐÈ UI King Match vì layout tính sẵn theo chiều cao đoán
     * trước. Chiều cao banner không biết trước được — SDK trả về sau vài trăm
     * ms, và trên máy không có hàng thì nó là 0. Nên bố trí lại là bắt buộc.
     */
    onBannerHeight: function (h) {
        // Bo cuc doi giua chung thi cho keo cu khong con y nghia: `base` da do
        // theo bo cuc cu. Huy truoc roi hay xep lai.
        if (this._drag) this._cancelDrag();
        this._computeLayout();
        if (this._statNode) this._statNode.setPositionY(this.statY - this._statY0);
        if (this._btnNode) this._btnNode.setPositionY(this.btnY - this._btnY0);
        this._relayout(true);
    },

    /** Tâm x của một vị trí trên hàng trên (nọc col0, bãi col1, nền col3..6). */
    _slotX: function (loc) {
        var D = KlondikeDefs;
        if (loc === D.LOC_STOCK) return this.colX[0];
        if (loc === D.LOC_WASTE) return this.colX[1];
        return this.colX[3 + (loc - D.LOC_FOUNDATION)];
    },

    /**
     * Khoảng hở giữa các lá NGỬA của cột `col`, đã bóp cho vừa chiều cao.
     *
     * Lá úp luôn giữ nguyên OFF_DOWN 8: nó không mang thông tin gì ngoài "còn
     * mấy lá", bóp nó xuống nữa là chồng lá úp trông như một lá dày.
     */
    _upOffset: function (col) {
        var D = KlondikeDefs;
        var t = this.state.tableau[col];
        var nUp = t.up.length;
        if (nUp <= 1) return D.OFF_UP;

        var avail = this.tabTop - this.tabBottom - t.down.length * D.OFF_DOWN - D.CARD_H;
        var off = avail / (nUp - 1);
        if (off > D.OFF_UP) off = D.OFF_UP;
        // Sàn OFF_UP_MIN: dưới 12 điểm thì pip góc bị lá trên che mất, cả cột
        // thành một khối màu không đọc được. Cột dài quá sàn thì cho tràn xuống
        // dưới — tràn vào hàng chỉ số vẫn đọc được bài, còn bóp quá thì không.
        if (off < D.OFF_UP_MIN) off = D.OFF_UP_MIN;
        return off;
    },

    /** Tâm (x, y) của lá thứ `k` trong cột `col`. k tính trên down+up ghép lại. */
    _tabPos: function (col, k) {
        var D = KlondikeDefs;
        var t = this.state.tableau[col];
        var nDown = t.down.length;
        var y = this.tabTop - D.CARD_H / 2;
        if (k <= nDown) y -= k * D.OFF_DOWN;
        else y -= nDown * D.OFF_DOWN + (k - nDown) * this._upOffset(col);
        return cc.p(this.colX[col], y);
    },

    /* ══ ô rỗng ═══════════════════════════════════════════════════════════ */

    /**
     * Viền ô cho nọc, bãi, bốn nền và bảy cột. Vẽ MỘT DrawNode, một lần.
     *
     * Không vẽ lại khi bàn đổi: viền ô là chỗ CỐ ĐỊNH, lá bài chỉ đè lên nó.
     * Vẽ lại mỗi khung là memory drawnode-ve-lai-moi-khung-lam-crash.
     */
    _buildSlots: function () {
        var D = KlondikeDefs;
        var dn = new cc.DrawNode();
        var i;

        var box = function (cx, cy) {
            KlondikeBoard.roundRect(dn, cx - D.CARD_W / 2, cy - D.CARD_H / 2,
                                    D.CARD_W, D.CARD_H, 6, D.C.slot, D.C.slotEdge);
        };

        box(this._slotX(D.LOC_STOCK), this.topY);
        // 18/09 dot 2 (anh chot): "neu choi flip 3 thi o mo de rong hon, phu
        // hop 3 la". O bai o che do chia 3 xoe ba la sang phai, nen cai o ve
        // san phai dai bang ca ba - ve o mot than la thi hai la sau nam TRAN
        // ra ngoai o, doc nhu bai bi roi. Khe cot so 2 de trong (09/11: 2 x 26, con 22 diem toi o nen).
        if (this.state.drawCount === 3) {
            var wx0 = this._slotX(D.LOC_WASTE) - D.CARD_W / 2;
            KlondikeBoard.roundRect(dn, wx0, this.topY - D.CARD_H / 2,
                                    D.CARD_W + KlondikeBoard.WASTE_FAN * 2, D.CARD_H,
                                    6, D.C.slot, D.C.slotEdge);
        } else {
            box(this._slotX(D.LOC_WASTE), this.topY);
        }
        for (i = 0; i < 4; i++) box(this._slotX(D.LOC_FOUNDATION + i), this.topY);
        for (i = 0; i < D.COLS; i++) box(this.colX[i], this.tabTop - D.CARD_H / 2);

        this.addChild(dn, 1);

        // Hình chất mờ trong bốn ô nền. Người mới không tự hiểu ô nào nhận chất
        // nào, mà đặt sai một lá là mất lượt kéo — chỉ dẫn tĩnh rẻ hơn nhiều so
        // với một màn hướng dẫn.
        //
        // Bốn hình này là con ÁT của mỗi chất lấy thẳng từ atlas, làm mờ đi, chứ
        // KHÔNG phải bốn ký tự ♣♦♥♠. Hai lý do, cả hai đều cứng:
        //   1. font_helve.ttf chỉ có 246 codepoint và không có U+2660..2667. Thiếu
        //      glyph thì font này vẽ ra nguyên đoạn thông báo UTM nướng sẵn trong
        //      file — bốn ô nền thành bốn khối chữ Việt (xem CardTable._buildHud).
        //      Không font nào trong repo có ký tự chất, nên không có đường vòng.
        //   2. cards.plist không có frame chỉ-có-pip; con Át là frame gốc gần nhất
        //      với ý "ô này bắt đầu từ Át chất này", và nó đúng luật Klondike.
        for (i = 0; i < 4; i++) {
            // id lá = suit*13 + rank, rank 0 là Át ⇒ Át của chất i là i*13.
            var ace = new CardSprite(i * 13, true);
            ace.setScale(D.CARD_SCALE);
            ace.setCascadeOpacityEnabled(true);
            ace.setOpacity(58);
            ace.setPosition(this._slotX(D.LOC_FOUNDATION + i), this.topY);
            this.addChild(ace, 2);
        }
    },

    /* ══ 52 lá ════════════════════════════════════════════════════════════ */

    _buildCards: function () {
        this._sp = [];
        for (var id = 0; id < CardDefs.NUM_CARDS; id++) {
            var sp = new CardSprite(id, false);
            sp.setScale(KlondikeDefs.CARD_SCALE);
            // z thật gán ở _relayout. 3 là tầng nền của bài, trên viền ô (1) và
            // chữ chất (2), dưới HUD (10000) và popup (20000).
            this.addChild(sp, 3);
            this._sp.push(sp);
        }
    },

    /**
     * Đặt lại toàn bộ 52 lá theo trạng thái hiện tại.
     *
     * @param animate true thì lá nào đổi chỗ sẽ BAY tới chỗ mới, lá nào đổi mặt
     *                sẽ lật. false thì nhảy thẳng (dùng lúc chia bài).
     *
     * Đây là hàm vẽ DUY NHẤT của bàn. Đi, lùi, bốc nọc, vòng lại, auto về nền —
     * tất cả đều kết thúc ở đây. Một hàm vẽ nghĩa là không có đường nào làm màn
     * hình lệch với `state`, kể cả đường undo.
     */
    _relayout: function (animate) {
        var D = KlondikeDefs, st = this.state;
        var z = 3, i, k, sp, id, pos;

        // 19/09 dot 8 (anh: "hoat canh thang bi up va treo ngay o 4 coc, ko
        // bay"). Hang ve nay bat dau bang `stopActionByTag(TAG_MOVE)` roi
        // `setPosition` ve dung o - ma ca 52 cu bay ket van deu deo TAG_MOVE.
        // Bat cu ai goi `_relayout` giua chung la hoat canh chet dung tai cho:
        // la dung im o bon coc nen, roi cai lenh up cuoi cu chay dung gio nen
        // nhin ra "up va treo".
        //
        // Ma co it nhat ba duong goi KHONG do nguoi choi bam: banner tra ve
        // chieu cao that (`onBannerHeight`), dong ho, va cai `_relayout(false)`
        // hen gio cua `_markFlying` sau nuoc AUTO cuoi cung - nuoc thang. Chan
        // o DUNG MOT CHO, giong het cach chan la dang nam trong tay.
        if (this._winFly) return;

        // 19/09 (anh: "van thay bay ra het 1 loat, sau do game treo 2-3s ko
        // touch"). Cung mot can benh voi hoat canh thang, thu pham khac:
        // `onBannerHeight`. SDK quang cao tra chieu cao THAT sau vai tram mili
        // giay - tuc la dung giua luc chia bai - va `onBannerHeight` ket thuc
        // bang `_relayout(true)`. Hang ve dat MOI la vao dung cho logic cua no,
        // nen 28 la dang xep hang cho toi luot bay lien bay MOT LUOT. Xong thi
        // ban bai da day du, nhung `_busy` van bat cho het doan hoat canh -
        // ra dung cai "bay het mot loat roi treo 2-3 giay".
        //
        // Ban bai KHONG nhuc nhich theo banner: `topY`/`tabTop` do tu MEP TREN
        // xuong, banner chi doi `btnY`/`tabBottom`. Nen bo qua ca luot ve o day
        // la an toan - `onBannerHeight` van tu dich hang nut.
        if (this._dealing) return;

        // 18/09 (anh: "keo la du lung tung"): la DANG NAM TRONG TAY thi hang ve
        // nay khong duoc dung toi.
        //
        // Ban choi co ba duong goi `_relayout(true)` khong do nguoi choi bam:
        // banner tra ve chieu cao that (`onBannerHeight`), dong ho, va nuoc
        // AUTO. Duong nao chay trung luc ngon tay dang keo cung ban mot
        // `moveTo` len dung la dang keo; tu luc do mot ben la hanh dong bay ve
        // o cu, mot ben la `setPosition` theo ngon tay, hai ben danh nhau moi
        // khung -> la bai giat loan xa. Chan o DUNG MOT cho: hang ve.
        var held = null;
        if (this._drag) {
            held = {};
            for (i = 0; i < this._drag.cards.length; i++) held[this._drag.cards[i]] = 1;
        }

        // 18/09 dot 2 (anh: "khi keo, la bai o tren cac la khac (dung), nhung
        // khi tha ra, bay thi lai chim ben duoi").
        //
        // Buong tay la `_drag` thanh null, nen la vua tha khong con trong
        // `held` va an lai z theo THU TU CHONG BAI - tuc z cua CHO DEN. Trong
        // 0,22 giay bay, la dang o giua duong nhung mang z cua cho no chua toi,
        // nen no chui xuong duoi moi cot no bay ngang qua. Giu z bay cao cho
        // het cu bay, roi mot `_relayout(false)` tra z ve dung cho.
        var fly = this._flying;

        var place = function (card, x, y, faceUp) {
            sp = this._sp[card];
            if (held && held[card]) { sp.setLocalZOrder(CardSprite.Z_DRAG + z++); return; }
            if (fly && fly[card]) { sp.setLocalZOrder(CardSprite.Z_DRAG + z++); }
            else sp.setLocalZOrder(z++);
            sp.setVisible(true);
            if (animate && (Math.abs(sp.x - x) > 0.5 || Math.abs(sp.y - y) > 0.5)) {
                sp.moveTo(x, y);
            } else {
                sp.stopActionByTag(CardSprite.TAG_MOVE);
                sp.setPosition(x, y);
            }
            if (sp.faceUp !== faceUp) {
                if (animate) sp.flip(faceUp);
                else sp.setCard(card, faceUp);
            }
        }.bind(this);

        // Nọc: cả chồng nằm đúng một chỗ, úp. Không xoè ra: chồng nọc dày 24 lá,
        // xoè 1 điểm mỗi lá cũng là 24 điểm lệch khỏi ô, trông như bị lỗi.
        var sx = this._slotX(D.LOC_STOCK);
        for (i = 0; i < st.stock.length; i++) place(st.stock[i], sx, this.topY, false);

        // Bãi thải: chia 1 chỉ thấy lá trên; chia 3 xoè ĐÚNG BA lá cuối.
        //
        // Xoè ba lá không phải để đẹp. Ở chia 3 người chơi cần biết mình đang ở
        // đâu trong bộ ba để tính còn bao nhiêu lần bốc nữa mới gặp lại lá đang
        // cần — che hai lá dưới là lấy đi phép tính đó.
        var wx = this._slotX(D.LOC_WASTE);
        var fan = st.drawCount === 3 ? KlondikeBoard.WASTE_FAN : 0;
        var nW = st.waste.length;
        var shown = Math.min(nW, st.drawCount === 3 ? 3 : 1);
        for (i = 0; i < nW; i++) {
            var slot = i - (nW - shown);           // -1 trở xuống = lá bị che
            var dx = slot < 0 ? 0 : slot * fan;
            place(st.waste[i], wx + dx, this.topY, true);
        }

        // Nền: chỉ lá trên cùng đứng đúng ô, mấy lá dưới nằm chồng khít bên dưới.
        for (i = 0; i < 4; i++) {
            var fx = this._slotX(D.LOC_FOUNDATION + i);
            for (k = 0; k < st.foundation[i].length; k++) {
                place(st.foundation[i][k], fx, this.topY, true);
            }
        }

        // Bảy cột. z chạy theo thứ tự đặt nên lá dưới luôn nằm dưới.
        for (i = 0; i < D.COLS; i++) {
            var t = st.tableau[i];
            for (k = 0; k < t.down.length; k++) {
                pos = this._tabPos(i, k);
                place(t.down[k], pos.x, pos.y, false);
            }
            for (k = 0; k < t.up.length; k++) {
                pos = this._tabPos(i, t.down.length + k);
                place(t.up[k], pos.x, pos.y, true);
            }
        }

        this._syncStats();
        this._syncStock();
        this._syncButtons();
    },

    /* ══ hàng chỉ số ══════════════════════════════════════════════════════ */

    _buildStats: function () {
        var D = KlondikeDefs;
        var node = new cc.Node();
        node.setPosition(0, 0);
        this.addChild(node, 200);
        this._statNode = node;
        this._statY0 = this.statY;

        var dn = new cc.DrawNode();
        KlondikeBoard.roundRect(dn, 10, this.statY - D.STATS_H / 2, this.W - 20,
                                D.STATS_H, 10, D.C.panel, D.C.panelEdge);
        // Hai net doc mo chia dai thanh ba o bang nhau: khong co net thi ba cap
        // nhan-so troi trong mot dai dai 480 diem va mat phai tu ghep cap.
        var eg = D.C.panelEdge;
        var seg = cc.color(eg.r, eg.g, eg.b, 70);
        for (var q = 1; q <= 2; q++) {
            var qx = 10 + (this.W - 20) * q / 3;
            dn.drawSegment(cc.p(qx, this.statY - D.STATS_H / 2 + 10),
                           cc.p(qx, this.statY + D.STATS_H / 2 - 10), 0.5, seg);
        }
        node.addChild(dn);

        var mk = function (x, cap) {
            var c = new ccui.Text(cap, this._uiFont, 15);
            c.setAnchorPoint(0.5, 1);
            c.setPosition(x, this.statY + D.STATS_H / 2 - 11);
            c.setColor(KlondikeBoard.c(D.C.ink2));
            node.addChild(c);

            var v = new ccui.Text('0', this._uiFont, 32);
            v.setAnchorPoint(0.5, 0);
            v.setPosition(x, this.statY - D.STATS_H / 2 + 10);
            v.setColor(KlondikeBoard.c(D.C.gold));
            node.addChild(v);
            return v;
        }.bind(this);

        // Tam cua BA O do hai net doc chia ra, khong phai ba diem uoc luong.
        var q = this.W / 6;
        this._lbScore = mk(q, this.state.vegas ? 'VEGAS $' : 'SCORE');
        this._lbTime = mk(q * 3, 'TIME');
        this._lbMoves = mk(q * 5, 'MOVES');

        this._buildStockTag();
    },

    /**
     * 18/09 dot 2 (anh chot): "o chong bai dong, co so luong bai ben tren, khi
     * het thi co bieu tuong return de user biet".
     *
     * Hai thu nam de len o noc:
     *   - mot vien so la con lai, ngay TREN o noc;
     *   - mot mui ten vong tron VE trong long o, chi hien khi noc rong ma bai
     *     con - tuc con bam duoc de vong lai. Noc rong VA bai rong thi khong ve
     *     gi: luc do o noc la o chet, ve mui ten la moi nguoi choi bam mot cu
     *     khong bao gio an.
     */
    _buildStockTag: function () {
        var D = KlondikeDefs;
        var sx = this._slotX(D.LOC_STOCK), sy = this.topY;
        var node = new cc.Node();
        this.addChild(node, 205);
        this._stockNode = node;

        // 19/09 (anh chot, tham khao Tongits): con so nam GIUA chong bai tren
        // mot tam den trong, khong treo o mep tren nua.
        //
        // Treo o mep tren thi no an vao khoang tho giua dai chi so va hang bai
        // - dung cai khoang vua mo ra hom qua de tach hai khu. Dat giua chong
        // thi no doc nhu mot nhan dan len chong bai, va chong bai la thu no dang
        // noi ve.
        var dn = new cc.DrawNode();
        KlondikeBoard.roundRect(dn, sx - 23, sy - 15, 46, 30, 15,
                                [0, 0, 0, 165], [255, 255, 255, 60], 1);
        node.addChild(dn);

        var lb = new ccui.Text('0', this._uiFont, 21);
        lb.setAnchorPoint(0.5, 0.5);
        // 19/09 (anh: "so tren slot nen nang cao 1 chut, vao giua slot"). Tam
        // nen dat dung giua o noc roi, cai lech la o CHU: o vuong chu cua
        // ccui.Text chua ca phan duoi dong (g, y), ma chu so thi khong dung
        // den, nen can giua o vuong la chu so tut xuong vai pixel. Nang 3 px
        // de chu so - chu khong phai o vuong - nam giua tam nen.
        lb.setPosition(sx, sy + 3);
        lb.setColor(cc.color(255, 255, 255));
        node.addChild(lb);
        this._lbStock = lb;
        this._stockPlate = dn;

        // Mui ten vong lai. Ve san, chi bat/tat.
        var rd = new cc.DrawNode();
        KlondikeBoard.recycleIcon(rd, sx, sy, 17, KlondikeBoard.c(D.C.slotEdge));
        rd.setVisible(false);
        this.addChild(rd, 2);
        this._stockLoop = rd;
    },

    _syncStock: function () {
        if (!this._lbStock) return;
        var st = this.state;
        var n = st.stock.length;
        this._lbStock.setString('' + n);
        this._lbStock.setVisible(n > 0);
        this._stockPlate.setVisible(n > 0);
        this._stockLoop.setVisible(n === 0 && st.waste.length > 0);
    },

    _syncStats: function () {
        if (!this._lbScore) return;
        var st = this.state;
        this._lbScore.setString(st.vegas ? ('$' + st.score) : ('' + st.score));
        this._lbScore.setColor(KlondikeBoard.c(
            st.vegas && st.score < 0 ? KlondikeDefs.C.lose : KlondikeDefs.C.gold));
        this._lbMoves.setString('' + st.moves);
        this._syncTime();
    },

    _syncTime: function () {
        if (!this._lbTime) return;
        var s = this.state.elapsed | 0;
        var m = Math.floor(s / 60);
        var r = s % 60;
        this._lbTime.setString(m + ':' + (r < 10 ? '0' : '') + r);
    },

    /**
     * Một nhịp mỗi giây.
     *
     * Đồng hồ dừng khi ván xong hoặc đang chạy hoạt cảnh auto: thưởng thời gian
     * tính theo `elapsed`, nên để nó chạy trong lúc máy tự dồn bài về nền là trừ
     * điểm người chơi vì một việc họ không làm.
     */
    _tick: function () {
        if (this._over || this._busy) return;
        this.state.elapsed++;
        this._syncTime();
    },

    /* ══ hàng nút ═════════════════════════════════════════════════════════ */

    _buildButtons: function () {
        var self = this, D = KlondikeDefs;
        var node = new cc.Node();
        node.setPosition(0, 0);
        this.addChild(node, 200);
        this._btnNode = node;
        this._btnY0 = this.btnY;

        // Bốn nút, chia đều bề ngang. AUTO nằm cạnh NEW chứ không nằm đầu hàng:
        // nó chỉ sáng ở cuối ván, mà nút đầu hàng là nút ngón cái chạm nhiều
        // nhất — để một nút tối ở đó thì cú chạm đầu tiên của mọi ván là cú
        // chạm vào nút không ăn.
        var gap = 8;
        var bw = (this.W - 20 - gap * 3) / 4;
        var x0 = 10 + bw / 2;

        this._btnUndo = KlondikeBoard.button(this, 'UNDO', bw, D.BTN_H - 8,
            function () { self._onUndo(); }, { icon: 'undo' });
        this._btnHint = KlondikeBoard.button(this, 'HINT', bw, D.BTN_H - 8,
            function () { self._onHint(); }, { icon: 'hint' });
        this._btnAuto = KlondikeBoard.button(this, 'AUTO', bw, D.BTN_H - 8,
            function () { self._onAuto(); }, { icon: 'auto' });
        this._btnNew = KlondikeBoard.button(this, 'NEW', bw, D.BTN_H - 8,
            function () { self._onNew(); }, { icon: 'new' });

        var bs = [this._btnUndo, this._btnHint, this._btnAuto, this._btnNew];
        for (var i = 0; i < bs.length; i++) {
            bs[i].setPosition(x0 + i * (bw + gap), this.btnY);
            bs[i].removeFromParent(false);
            node.addChild(bs[i], 8);
        }
        // 19/09 (anh chot): GO nut cheat WIN. No tung nam o goc phai duoi roi
        // doi len dai ngang tren ban, nhung cho nao thi no cung la mot nut lac
        // giua ban co that. `_cheatWin` giu lai - goi duoc tu console khi can
        // soi lai hoat canh ket van - chi la khong con nut bam.
        this._syncButtons();
    },

    _syncButtons: function () {
        if (!this._btnUndo) return;
        var st = this.state;
        this._btnUndo.setLabel(this._undoLeft > 0 ? ('UNDO ' + this._undoLeft) : 'UNDO');
        this._btnUndo.setEnabled(!this._over && !this._busy && st.history.length > 0);
        this._btnHint.setLabel(this._hintLeft > 0 ? ('HINT ' + this._hintLeft) : 'HINT');
        this._btnHint.setEnabled(!this._over && !this._busy);
        // 19/09 (anh: "nut auto khong bao gio hoat dong"). Dieu kien cu la
        // `isAutoReady()` - khong con la up, noc VA bai deu rong. Nhung
        // `_checkEnd` cung doc dung cai co do va TU chay auto ngay khi no dung.
        // Tuc cai nut chi sang o dung mot trang thai ma o do no da chay roi:
        // khong bao gio bam duoc that.
        //
        // Nay nut sang khi CON it nhat mot la day len nen duoc (xem `_canAuto`),
        // va no day HET nhung la an toan. Duong tu dong van giu nguyen.
        this._btnAuto.setEnabled(!this._over && !this._busy && this._canAuto());
        this._btnNew.setEnabled(!this._busy);
    },

    _syncHud: function () {
        this.refreshCoins();
    },

    /**
     * Con la nao day len nen duoc khong?
     *
     * Khi ban da "auto ready" (het la up, noc/bai rong) thi moi nuoc len nen
     * deu di duoc. Truoc do thi CHI nhung la AN TOAN
     * (`isSafeToFoundation`) - day 5 co len nen trong khi 4 bich con nam up la
     * tu khoa ban, va do dung la cai nut nay se lam ho neu khong loc.
     */
    _canAuto: function () {
        var D = KlondikeDefs, st = this.state;
        var moves = st.allMoves();
        var free = st.isAutoReady();
        for (var i = 0; i < moves.length; i++) {
            var m = moves[i];
            if (m.to < D.LOC_FOUNDATION || m.from >= D.LOC_FOUNDATION) continue;
            if (free || st.isSafeToFoundation(st.topOf(m.from))) return true;
        }
        return false;
    },

    /* ══ ngón tay ═════════════════════════════════════════════════════════ */

    /**
     * MỘT listener cho cả bàn, không phải một listener mỗi lá.
     *
     * 52 listener nghĩa là 52 lần thử bắt mỗi cú chạm, và tệ hơn: thứ tự bắt
     * theo z, mà z đổi mỗi nước đi — lá vừa đặt lên chồng có thể vẫn còn
     * listener xếp sau lá dưới nó. Một listener rồi tự tìm lá theo z là thứ tự
     * luôn đúng theo trạng thái hiện tại.
     */
    _initTouch: function () {
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,
            onTouchBegan: function (touch) { return self._onDown(touch.getLocation()); },
            onTouchMoved: function (touch) { self._onMove(touch.getLocation()); },
            onTouchEnded: function (touch) { self._onUp(touch.getLocation()); },
            onTouchCancelled: function () { self._cancelDrag(); }
        }), this);
    },

    /** Chạm vào chỗ nào? Trả { loc, k } hoặc null. k là chỉ số trong `up`. */
    _pick: function (p) {
        var D = KlondikeDefs, st = this.state;
        var hw = D.CARD_W / 2, hh = D.CARD_H / 2, i, k, pos;

        var inCard = function (cx, cy) {
            return p.x >= cx - hw && p.x <= cx + hw && p.y >= cy - hh && p.y <= cy + hh;
        };

        // Nọc trước: ô nọc rỗng vẫn phải chạm được (để vòng lại), nên xét theo
        // Ô chứ không theo lá.
        if (inCard(this._slotX(D.LOC_STOCK), this.topY)) return { loc: D.LOC_STOCK, k: 0 };

        // Cột: quét TỪ CỘT NÀO CŨNG ĐƯỢC, nhưng trong cột phải quét từ lá TRÊN
        // xuống — lá trên đè lá dưới, nên lá trên phải thắng cú chạm.
        for (i = 0; i < D.COLS; i++) {
            var t = st.tableau[i];
            for (k = t.up.length - 1; k >= 0; k--) {
                pos = this._tabPos(i, t.down.length + k);
                if (inCard(pos.x, pos.y)) return { loc: i, k: k };
            }
        }

        // Bãi thải: chỉ lá TRÊN CÙNG nhấc được. Ở chia 3 hai lá xoè bên dưới
        // trông như cũng chạm được, nên phải khoanh đúng ô của lá trên cùng.
        if (st.waste.length) {
            var shown = Math.min(st.waste.length, st.drawCount === 3 ? 3 : 1);
            var dx = (shown - 1) * (st.drawCount === 3 ? KlondikeBoard.WASTE_FAN : 0);
            if (inCard(this._slotX(D.LOC_WASTE) + dx, this.topY)) {
                return { loc: D.LOC_WASTE, k: 0 };
            }
        }

        for (i = 0; i < 4; i++) {
            if (st.foundation[i].length
                && inCard(this._slotX(D.LOC_FOUNDATION + i), this.topY)) {
                return { loc: D.LOC_FOUNDATION + i, k: 0 };
            }
        }

        return null;
    },

    _onDown: function (p) {
        // 19/09 (anh: "game treo 2-3s ko touch"): dang chia ma cham mot cai la
        // XONG NGAY, khong phai ngoi nhin. Hoat canh chia dai gan sau giay -
        // dung cho lan dau, nhung tu van thu hai tro di no la mot canh cua
        // dong. Bo qua chu khong phai nuot cu cham: nuot thi nguoi choi nghi
        // may treo.
        if (this._dealing) { this._dealDone(); return false; }
        if (this._over || this._busy) return false;
        this._clearHint();

        var hit = this._pick(p);
        if (!hit) return false;

        var D = KlondikeDefs, st = this.state;

        // Nọc xử lý ngay ở touchBegan: không có nghĩa "kéo nọc đi đâu", nên đợi
        // touchEnded chỉ làm cú bốc trễ đi một nhịp.
        if (hit.loc === D.LOC_STOCK) {
            this._drawStock();
            return false;
        }

        // Chồng nhấc được: từ lá thứ k tới hết, và phải là dãy hợp lệ.
        var n = 1;
        if (hit.loc < D.LOC_WASTE) {
            n = st.tableau[hit.loc].up.length - hit.k;
            if (!st.isValidRun(hit.loc, hit.k)) {
                // Chạm vào giữa một dãy đứt: lắc lá cho biết là không nhấc được,
                // chứ không im lặng. Im lặng đọc thành "game treo".
                this._shake(st.tableau[hit.loc].up[hit.k]);
                return false;
            }
        }

        // Chot moi hoat canh con dang bay TRUOC khi do `base`. Nguoi choi keo
        // lien tay: cu truoc vua `_relayout(true)` (0,22 s bay), cu sau da bam
        // xuong. Do `sp.x` giua duong bay ra mot toa do GIUA TROI, va ca chong
        // keo se treo lech dung bang khoang con lai cua cu bay do.
        this._settle();

        this._drag = {
            from: hit.loc,
            n: n,
            cards: this._runCards(hit.loc, n),
            p0: cc.p(p.x, p.y),
            moved: false,
            base: []
        };
        for (var i = 0; i < this._drag.cards.length; i++) {
            var sp = this._sp[this._drag.cards[i]];
            this._drag.base.push(cc.p(sp.x, sp.y));
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setLocalZOrder(CardSprite.Z_DRAG + i);
            sp.lift();
        }
        return true;
    },

    /**
     * Dung moi hoat canh vi tri dang chay va dat lai ca bo bai dung o cua no.
     *
     * Goi ngay truoc khi bat dau mot cu keo: tu day tro di `sp.x/sp.y` bang
     * dung vi tri logic, nen `base` do ra la that.
     */
    _settle: function () {
        var D = KlondikeDefs;
        for (var i = 0; i < this._sp.length; i++) {
            var sp = this._sp[i];
            if (!sp) continue;
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.stopActionByTag(KlondikeBoard.TAG_SHAKE);
            sp.stopActionByTag(KlondikeBoard.TAG_HINT);
            sp.setRotation(0);
            if (!sp._lifted) sp.setScale(D.CARD_SCALE);
        }
        this._relayout(false);
    },

    /** `n` lá trên cùng của vị trí `loc`, theo thứ tự dưới -> trên. */
    _runCards: function (loc, n) {
        var pile = this.state._pileOf(loc);
        return pile.slice(pile.length - n);
    },

    _onMove: function (p) {
        var d = this._drag;
        if (!d) return;
        var dx = p.x - d.p0.x, dy = p.y - d.p0.y;

        if (!d.moved && Math.abs(dx) + Math.abs(dy) > KlondikeBoard.TAP_SLOP) d.moved = true;
        for (var i = 0; i < d.cards.length; i++) {
            var sp = this._sp[d.cards[i]];
            // Cat moi hanh dong bay con sot lai (hoat canh chia bai, hoat canh
            // tra la ve cho cu): con mot hanh dong nao dang chay la no ghi de
            // len `setPosition` ngay khung sau.
            sp.stopActionByTag(CardSprite.TAG_MOVE);
            sp.setPosition(d.base[i].x + dx, d.base[i].y + dy);
        }
    },

    _onUp: function (p) {
        var d = this._drag;
        if (!d) return;
        this._drag = null;

        for (var i = 0; i < d.cards.length; i++) this._sp[d.cards[i]].drop();
        this._markFlying(d.cards);

        // Chạm (không kéo) = "tự tìm chỗ cho tôi". Kéo = "đặt vào chỗ tôi chỉ".
        // Hai cử chỉ, hai ý định khác nhau, không được gộp: gộp thì mỗi cú chạm
        // hụt lại thành một nước đi ngoài ý muốn, và undo chỉ có ba lượt.
        var mv = d.moved
            ? this._dropTarget(d, p)
            : this._autoTarget(d.from, d.n);

        if (mv) {
            this._doMove(mv);
            return;
        }

        // Trả về chỗ cũ. Bay về chứ không nhảy về: nhảy về trông như lá bài
        // biến mất rồi hiện lại ở chỗ khác.
        this._relayout(true);
        if (!d.moved) return;

        // 18/09 (anh: "keo la tu chong no sang chong kia la loan"):
        //
        // Lac PHAI doi bay xong. `_shake` chup `sp.x` lam moc roi chay bon
        // `moveTo` TUYET DOI ve dung cai moc do. Goi ngay day thi moc chup
        // duoc la CHO VUA THA - tit ben cot kia - trong khi `_relayout(true)`
        // vua ban mot `moveTo` bay ve o cu. Hai hanh dong cung ghi position moi
        // khung, va lac la thang: la dung yen luon tai cho tha, khong bao gio
        // ve cot cu.
        //
        // Tu luc do ban bai va man hinh lech nhau: `_pick` do cham theo vi tri
        // LOGIC (`_tabPos`), nen cham vao la dang nhin thay thi khong trung la
        // nao, con cham vao o trong thi lai nhac trung la do. Do la cai "loan".
        var self = this, head = d.cards[0];
        this.runAction(cc.sequence(
            cc.delayTime(CardSprite.MOVE_DUR + 0.03),
            cc.callFunc(function () { self._shake(head); })));
    },

    /**
     * Danh dau mot chong la "dang bay" - giu z tren cung suot cu bay, roi tra
     * z ve dung cho. Xem ghi chu trong `_relayout`.
     */
    _markFlying: function (cards) {
        var self = this;
        var map = {};
        for (var i = 0; i < cards.length; i++) map[cards[i]] = 1;
        this._flying = map;
        var tok = (this._flyTok = (this._flyTok || 0) + 1);
        this.scheduleOnce(function () {
            if (self._flyTok !== tok) return;   // cu bay khac da bat dau
            self._flying = null;
            if (!self._drag) self._relayout(false);
        }, CardSprite.MOVE_DUR + 0.06);
    },

    _cancelDrag: function () {
        var d = this._drag;
        if (!d) return;
        this._drag = null;
        for (var i = 0; i < d.cards.length; i++) this._sp[d.cards[i]].drop();
        this._relayout(true);
    },

    /**
     * Nước đi ứng với chỗ vừa thả tay. Xem ghi chú đầu file.
     *
     * `allMoves()` là nguồn duy nhất: tầng hiển thị không tự phán nước nào hợp
     * lệ, nó chỉ chọn trong danh sách luật đã phát ra.
     */
    _dropTarget: function (d, p) {
        var D = KlondikeDefs;
        var moves = this.state.allMoves();
        var best = null, bestDist = KlondikeBoard.DROP_SNAP;
        var bestOv = 0, ovBest = null;
        var hw = KlondikeDefs.CARD_W, hh = KlondikeDefs.CARD_H;

        // Đầu chồng đang kéo — không phải ngón tay. Người chơi ngắm bằng lá bài
        // họ đang thấy, không ngắm bằng điểm dưới đầu ngón.
        var head = this._sp[d.cards[0]];
        var hx = head.x, hy = head.y;

        for (var i = 0; i < moves.length; i++) {
            var m = moves[i];
            if (m.from !== d.from || m.n !== d.n) continue;
            if (m.to === D.LOC_STOCK) continue;

            var tx, ty;
            if (m.to >= D.LOC_FOUNDATION) {
                tx = this._slotX(m.to);
                ty = this.topY;
            } else {
                var t = this.state.tableau[m.to];
                var pos = this._tabPos(m.to, t.down.length + t.up.length);
                tx = pos.x;
                ty = pos.y;
            }
            // 18/09: cham diem chinh la DIEN TICH CHONG LEN giua la dang keo va
            // o dich. Do khoang cach tam-toi-tam thi mot cu tha nam de HAN len o
            // dich - mat nguoi choi doc la trung - van co the xa hon 60 diem khi
            // cot dich dai, va nuoc di bi tu choi ma khong ro vi sao. Chong len
            // la thu mat nhin thay, nen lay no lam thuoc.
            var ox = Math.min(hx + hw / 2, tx + hw / 2) - Math.max(hx - hw / 2, tx - hw / 2);
            var oy = Math.min(hy + hh / 2, ty + hh / 2) - Math.max(hy - hh / 2, ty - hh / 2);
            if (ox > 0 && oy > 0) {
                var ov = ox * oy;
                if (ov > bestOv) { bestOv = ov; ovBest = m; }
            }

            var dist = Math.sqrt((tx - hx) * (tx - hx) + (ty - hy) * (ty - hy));
            if (dist < bestDist) { bestDist = dist; best = m; }
        }

        // Chong len TREN MOT PHAN TU dien tich la bai moi tinh. Duoi nguong do
        // thi la chi mon men canh o dich, va cu tha do nhieu phan la truot.
        if (ovBest && bestOv > hw * hh * 0.25) return ovBest;
        return best;
    },

    /**
     * Chạm một lá: đi đâu?
     *
     * Nền TRƯỚC cột. Đây là thói quen ba mươi năm của Microsoft Solitaire —
     * người chơi Mỹ chạm A hoặc 2 là mong nó bay lên nền, không mong nó nhảy
     * sang cột bên cạnh. Đổi thứ tự này là làm sai một thứ họ đã thuộc.
     *
     * Trong các cột thì ưu tiên cột CÒN LÁ, và trong đó lấy cột PHẢI NHẤT. Bỏ
     * một lá vào cột trống là tiêu mất một cột trống — tài nguyên quý nhất của
     * Klondike — nên chỉ làm khi không còn chỗ nào khác.
     */
    _autoTarget: function (from, n) {
        var D = KlondikeDefs, st = this.state;
        var moves = st.allMoves();
        var i, m, found = null, occupied = null, empty = null;

        for (i = 0; i < moves.length; i++) {
            m = moves[i];
            if (m.from !== from || m.n !== n || m.to === D.LOC_STOCK) continue;
            if (m.to >= D.LOC_FOUNDATION) {
                if (!found) found = m;
                continue;
            }
            var t = st.tableau[m.to];
            if (t.up.length === 0 && t.down.length === 0) {
                if (!empty || m.to > empty.to) empty = m;
            } else {
                if (!occupied || m.to > occupied.to) occupied = m;
            }
        }
        return found || occupied || empty;
    },

    /* ══ nước đi ══════════════════════════════════════════════════════════ */

    _drawStock: function () {
        var D = KlondikeDefs, st = this.state;
        if (st.stock.length) {
            this._doMove({ from: D.LOC_STOCK, to: D.LOC_WASTE,
                           n: Math.min(st.drawCount, st.stock.length) });
            return;
        }
        if (st.waste.length) {
            this._doMove({ from: D.LOC_WASTE, to: D.LOC_STOCK, n: st.waste.length });
            return;
        }
        // Nọc rỗng, bãi rỗng: không còn gì để bốc. Đây là trạng thái BÌNH THƯỜNG
        // ở cuối ván, không phải lỗi — im lặng là đúng.
    },

    _doMove: function (mv) {
        if (!this.state.apply(mv)) {
            this._relayout(true);
            return;
        }
        this._clearHint();
        this._relayout(true);
        this._syncHud();
        this._checkEnd();
    },

    /**
     * Ván đã xong chưa, hoặc đã chết chưa.
     *
     * Kiểm SAU MỌI nước, kể cả nước bốc nọc. Bàn chết ở Klondike không có tín
     * hiệu gì cả — người chơi bốc hết một vòng nọc, thấy không có gì, bốc vòng
     * nữa, rồi thoát app. Tự phát hiện và tự báo là chỗ giữ được phiên chơi đó.
     */
    _checkEnd: function () {
        if (this._over) return;
        var st = this.state;

        if (st.isWon()) { this._onWin(); return; }

        // Sẵn sàng auto: tự dồn luôn, không đợi bấm. Từ đây trở đi mọi nước đều
        // bắt buộc và duy nhất — bắt người chơi bấm 30 cú chạm bắt buộc là bắt
        // họ làm việc của cái máy.
        if (st.isAutoReady()) { this._runAuto(); return; }

        if (st.isStuck()) this._onStuck();
    },

    /* ══ AUTO ═════════════════════════════════════════════════════════════ */

    _onAuto: function () {
        // 19/09: cua chan o day cung la `isAutoReady()` - tuc bam vao nut cung
        // khong an not, ke ca khi nut da sang. Doi sang cung dieu kien voi
        // `_syncButtons`.
        if (this._over || this._busy) return;
        if (!this._canAuto()) { this._flash('NOTHING TO SEND UP'); return; }
        this._clearHint();
        this._runAuto();
    },

    /**
     * Dồn hết bài về nền, mỗi AUTO_MOVE_DELAY một lá.
     *
     * Có nhịp nghỉ chứ không dồn hết trong một khung: cú dồn cuối ván là phần
     * thưởng thị giác của cả ván Klondike. Xong tức thì thì người chơi chỉ thấy
     * bàn bỗng sạch, không thấy mình vừa thắng.
     */
    _runAuto: function () {
        if (this._busy) return;
        this._busy = true;
        this._syncButtons();
        this._autoStep();
    },

    _autoStep: function () {
        var self = this, D = KlondikeDefs, st = this.state;

        if (st.isWon()) {
            this._busy = false;
            this._onWin();
            return;
        }

        // Chỉ nhặt nước LÊN NỀN. Ở trạng thái isAutoReady thì không còn lá úp và
        // nọc/bãi đã rỗng, nên nước lên nền là đủ để về đích — thêm nước cột
        // sang cột vào đây là mở đường cho vòng lặp vô hạn.
        var moves = st.allMoves(), mv = null;
        var free = st.isAutoReady();
        for (var i = 0; i < moves.length; i++) {
            var m = moves[i];
            if (m.to < D.LOC_FOUNDATION || m.from >= D.LOC_FOUNDATION) continue;
            // Cung bo loc voi `_canAuto`: chua sach ban thi chi day la AN TOAN.
            if (!free && !st.isSafeToFoundation(st.topOf(m.from))) continue;
            mv = m;
            break;
        }
        if (!mv) {
            this._busy = false;
            this._syncButtons();
            return;
        }

        // 19/09 dot 6 (anh: "khi auto, la bai bay len bi layer ben duoi cac
        // cot bai"). `_relayout` rai z theo THU TU DAT: noc, bai thai, NEN, roi
        // moi den bay cot - nen la vua len nen mang z thap hon moi cot no bay
        // ngang qua. Cung benh voi la vua tha tay hom 18/09, va cung thuoc:
        // danh dau dang bay de no muon z cao trong suot cu bay.
        var flyCard = st.topOf(mv.from);
        st.apply(mv);
        if (flyCard >= 0) this._markFlying([flyCard]);
        this._relayout(true);
        this.runAction(cc.sequence(
            cc.delayTime(D.AUTO_MOVE_DELAY),
            cc.callFunc(function () { self._autoStep(); })
        ));
    },

    /* ══ UNDO / HINT ══════════════════════════════════════════════════════ */

    _onUndo: function () {
        var self = this, D = KlondikeDefs;
        if (this._over || this._busy) return;
        if (!this.state.history.length) return;

        if (this._undoLeft <= 0) {
            this._offer('OUT OF UNDO', 'NO UNDO LEFT IN THIS DEAL',
                        D.COST_UNDO, 'undo', function () {
                self._undo();
            });
            return;
        }
        this._undoLeft--;
        this._undo();
    },

    _undo: function () {
        this._clearHint();
        if (!this.state.undo()) return;
        // Bốc nọc chia 3 đẩy ba lá một lượt, nhưng undo của State đã trả đúng
        // `rec.n` lá về nọc, nên ở đây không cần biết là mấy lá — cứ vẽ lại.
        this._relayout(true);
        this._syncHud();
    },

    _onHint: function () {
        var self = this, D = KlondikeDefs;
        if (this._over || this._busy) return;

        if (this._hintLeft <= 0) {
            // 18/09 dot 2 (anh: "hint bi loi, sau khi xem video hoac mua thi
            // khong thay hoat dong"): luot vua mua khong bi tru. 20/09 phan tru
            // do da chuyen vao `_offer` de UNDO cung duoc chua - xem ghi chu o
            // do. Callback nay gio chi lam dung viec cua no.
            this._offer('OUT OF HINTS', 'NO HINTS LEFT IN THIS DEAL',
                        D.COST_HINT, 'hint', function () { self._showHint(); });
            return;
        }
        this._hintLeft--;
        this._syncButtons();
        this._showHint();
    },

    /**
     * Chớp viền lá NGUỒN của nước gợi ý.
     *
     * Chỉ đánh dấu nguồn, không vẽ mũi tên tới đích. Chỉ luôn cả đích là chơi hộ
     * — người chơi hết phải nghĩ, và HINT thành nút "đi giùm tôi" thay vì nút
     * "chỉ tôi chỗ tôi bỏ sót". §7 chốt vậy.
     */
    _showHint: function () {
        var D = KlondikeDefs;
        var mv = this.state.hint(true);
        this._syncButtons();

        // 19/09 (anh: "co luc bam khong thay hien gi ma mat 1"). Hai duong ra
        // cua ham nay truoc day khong ve gi len ban ca: khong con nuoc, va nuoc
        // goi y la boc noc. Nguoi choi thay mot dong chu nho roi het.
        //
        //  - khong con nuoc: TRA LAI luot. Khong co gi de chi thi khong duoc
        //    thu tien.
        //  - boc noc: van an luot (do la loi khuyen that), nhung phai CHOP O
        //    NOC len cho nguoi choi nhin thay chuong.
        if (!mv) {
            this._hintLeft++;
            this._syncButtons();
            this._flash('NO MOVES LEFT');
            // 19/09: goi y da het duong nghia la ban CHET. Do lai mot lan de
            // bang "NO MORE MOVES" hien ra - dung mot ham do (`isStuck`) chu
            // khong de hai cho tu ket luan hai kieu.
            this._checkEnd();
            return;
        }

        if (mv.from === D.LOC_STOCK || (mv.from === D.LOC_WASTE && mv.to === D.LOC_STOCK)) {
            this._clearHint();
            this._hintStock();
            this._flash(this.state.stock.length ? 'DRAW A CARD' : 'RESET THE STOCK');
            return;
        }

        // 18/09 dot 2 (anh chot): "khi goi y chuyen ca hang thi highlight ca
        // hang". Nuoc di mang san so la `mv.n`, nen lay dung ngan ay la cuoi
        // chong - sang moi la dau chong thi nguoi choi tuong chi di mot la, roi
        // keo mot la va thay no khong nhac duoc.
        var pile = this.state._pileOf(mv.from);
        var run = pile.slice(pile.length - mv.n);
        this._clearHint();
        this._hintRun = run;
        for (var i = 0; i < run.length; i++) this._hintOn(this._sp[run[i]]);

        var self = this;
        this.runAction(cc.sequence(
            cc.delayTime(KlondikeBoard.HINT_SEC),
            cc.callFunc(function () { self._clearHint(); })
        ));
    },

    /**
     * Vien goi y: hai vong XANH LA long nhau, mo-to luan phien, kem mot cu rung
     * rat nhe.
     *
     * 18/09 dot 2 (anh: "hint card border vang xau qua, doi thanh chuyen mau
     * xanh la hoi rung lac"). Vien vang cu la mot khung VUONG net 3 ve de len
     * mep la bo goc - bon goc ho ra bon cai tai, va vang thi lan vao chinh mau
     * vang cua diem so ngay tren dau.
     *
     * Hai DrawNode dung MOT LAN roi giau di (`sp._kh`), khong dung lai moi lan
     * bam HINT: mot van bam vai chuc lan, moi lan de mot DrawNode la dung con
     * duong da gay SIGSEGV o memory drawnode-ve-lai-moi-khung-lam-crash.
     */
    _hintOn: function (sp) {
        if (!sp) return;
        if (!sp._kh) {
            // 19/09 dot 10 (anh: "vien goi y cho khit voi la bai di, van con
            // khoang ho kia").
            //
            // O vuong cua CardSprite la 72x101, nhung THAN la bai khong chiem
            // het o do: do alpha cua res/CardKit/cards.png thi phan dac nam o
            // x 4..139 / y 2..195 cua khung nguon 144x202 - tuc le trong 2 diem
            // moi ben, rieng day 3 diem vi co bong do. Ve vien theo o vuong roi
            // con no them mot diem nua ra ngoai thanh ra ho hai ba diem, tren
            // may la mot khe ni xanh chay quanh la bai.
            //
            // Ve dung theo THAN bai: (2, 3) rong W-4 cao H-4.
            var W = CardSprite.W, H = CardSprite.H, R = 6;
            var mk = function (col, ew, pad) {
                var d = new cc.DrawNode();
                KlondikeBoard.roundRect(d, 2 - pad, 3 - pad,
                                        W - 4 + pad * 2, H - 4 + pad * 2, R + pad,
                                        [0, 0, 0, 0], col, ew);
                return d;
            };
            // 19/09 dot 9 (anh: "border la bai highlight doi mau vang cho noi
            // hon"). Xanh la mau cua CHINH cai ban - net xanh quanh la bai chim
            // vao nen ni, phai nhin ky moi thay. Vang la mau duy nhat tren ban
            // khong dung vao viec gi khac ngoai "nhin day".
            sp._kh = [mk([255, 240, 150], 3, 0), mk([255, 196, 0], 3, 0)];
            sp.addChild(sp._kh[0], 20);
            sp.addChild(sp._kh[1], 20);
        }
        var a = sp._kh[0], b = sp._kh[1];
        a.stopAllActions(); b.stopAllActions();
        a.setVisible(true); b.setVisible(true);
        a.setOpacity(255); b.setOpacity(0);
        // RepeatForever NGOAI CUNG (memory cc-repeatforever-ngoai-cung).
        a.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.38, 40), cc.fadeTo(0.38, 255))));
        b.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.38, 255), cc.fadeTo(0.38, 40))));

        sp.stopActionByTag(KlondikeBoard.TAG_HINT);
        sp.setRotation(0);
        var w = cc.repeatForever(cc.sequence(
            cc.rotateTo(0.09, -2.2), cc.rotateTo(0.18, 2.2), cc.rotateTo(0.09, 0),
            cc.delayTime(0.5)));
        w.setTag(KlondikeBoard.TAG_HINT);
        sp.runAction(w);
    },

    /** Chop vien xanh quanh O NOC - dung khi nuoc goi y la boc/vong lai. */
    _hintStock: function () {
        var D = KlondikeDefs;
        if (!this._stockRing) {
            var d = new cc.DrawNode();
            var sx = this._slotX(D.LOC_STOCK), sy = this.topY;
            KlondikeBoard.roundRect(d, sx - D.CARD_W / 2 + 2, sy - D.CARD_H / 2 + 3,
                                    D.CARD_W - 4, D.CARD_H - 4, 6,
                                    [0, 0, 0, 0], [255, 240, 150], 3);
            this.addChild(d, 207);
            this._stockRing = d;
        }
        var r = this._stockRing;
        r.stopAllActions();
        r.setVisible(true);
        r.setOpacity(255);
        // RepeatForever ngoai cung (memory cc-repeatforever-ngoai-cung), boc
        // trong mot Sequence co gioi han thoi gian song o `_showHint`.
        r.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.34, 50), cc.fadeTo(0.34, 255))));
        this._hintRun = [];   // de `_clearHint` co viec ma lam

        var self = this;
        this.runAction(cc.sequence(
            cc.delayTime(KlondikeBoard.HINT_SEC),
            cc.callFunc(function () { self._clearHint(); })));
    },

    _clearHint: function () {
        if (this._stockRing) {
            this._stockRing.stopAllActions();
            this._stockRing.setVisible(false);
        }
        var run = this._hintRun;
        if (!run) return;
        this._hintRun = null;
        for (var i = 0; i < run.length; i++) {
            var sp = this._sp[run[i]];
            if (!sp) continue;
            if (sp._kh) {
                sp._kh[0].stopAllActions(); sp._kh[0].setVisible(false);
                sp._kh[1].stopAllActions(); sp._kh[1].setVisible(false);
            }
            sp.stopActionByTag(KlondikeBoard.TAG_HINT);
            sp.setRotation(0);
        }
    },

    /* ══ NEW ══════════════════════════════════════════════════════════════ */

    /**
     * Ván mới. Hỏi lại nếu ván đang chạy dở — cùng lý do như nút thoát.
     *
     * Quảng cáo ở CÚ TAP chơi lại, không ở lúc ván kết thúc (#441, #445, #446).
     * Ván đang dở thì hỏi trước rồi mới chiếu: chiếu xong mới hiện hộp "mất ván
     * này?" là người chơi vừa xem 30 giây quảng cáo để rồi bấm NO.
     */
    _onNew: function () {
        var self = this;
        if (this._over || this.state.history.length === 0) {
            this._newDeal();
            return;
        }
        this.confirmBox('NEW DEAL?', 'THIS DEAL WILL BE LOST', function () { self._newDeal(); });
    },

    _newDeal: function () {
        var self = this;
        // BỎ seed đi: cùng seed = cùng bộ bài, tức NEW DEAL chia lại đúng ván
        // vừa thua. KlondikeGameScene.startGame thấy thiếu seed thì tự bốc ván
        // mới trong cùng ngăn độ khó — chơi lại y hệt ván cũ là lỗi khó chịu
        // nhất mà cũng khó thấy nhất, vì chỉ ai nhớ mặt bài mới nhận ra.
        // 19/09: SAN 45 GIAY giua hai interstitial, muon dung cua TriPeaks
        // (TriPeaksBoard.AD_FLOOR). Truoc day ben JS khong co san nao ca: nguoi
        // choi ngan HARD thua lien tuc - ma theo ban do mo phong thi ngan do
        // thang duoi 2% - bam NEW DEAL nam lan trong mot phut la nam lan
        // interstitial. Van quang cao ay khong kiem duoc bao nhieu, nhung no du
        // de nguoi ta go app.
        //
        // Van chiu them mot lop van tan suat ben Java (CasualAds); san nay la
        // lop CUA GAME, va no ton tai vi chi game moi biet "nam lan bam NEW
        // DEAL" khac "nam lan mo game".
        var now = Date.now();
        var go = function () {
            self.scene.startGame({
                drawCount: self.cfg.drawCount,
                difficulty: self.cfg.difficulty,
                vegas: self.cfg.vegas
            });
        };
        if (now - KlondikeBoard.lastAd < KlondikeBoard.AD_FLOOR) { go(); return; }
        KlondikeBoard.lastAd = now;
        CardAds.onReplayTap(go);
    },

    /* ══ kết ván ══════════════════════════════════════════════════════════ */

    _onWin: function () {
        if (this._over) return;
        this._over = true;
        this._busy = false;
        this._clearHint();
        this._syncButtons();

        var D = KlondikeDefs, st = this.state;
        var secs = st.elapsed | 0;
        var bonus = st.timeBonus(secs);
        st.score += bonus;

        // He so do kho nhan vao PHAN THUONG VAN (thang + nhanh), khong nhan
        // vao moc chuoi: chuoi la phan thuong cho viec CHOI TIEP, no phai giong
        // nhau o moi do kho - khong thi nguoi choi ngan DE khong bao gio thay
        // cai moc do dang gi.
        var mult = (D.REWARD_DIFF[this.cfg.difficulty] || 1) *
                   (this.cfg.drawCount === 3 ? D.REWARD_DRAW3 : 1);
        var coin = Math.round(D.REWARD_WIN * mult);
        var fast = secs > 0 && secs <= D.FAST_SEC;
        if (fast) coin += Math.round(D.REWARD_FAST * mult);

        // Chuỗi thắng: mốc 2/3/5 thưởng thêm. Đặt ở đây chứ không ở sảnh vì đây
        // là chỗ duy nhất biết ván vừa xong thắng hay thua.
        var s = CardProfile.stats('klondike');
        s.played = (s.played | 0) + 1;
        s.won = (s.won | 0) + 1;
        s.streak = (s.streak | 0) + 1;
        if (!s.bestMoves || st.moves < s.bestMoves) s.bestMoves = st.moves;
        if (!s.bestTimeMs || secs * 1000 < s.bestTimeMs) s.bestTimeMs = secs * 1000;
        var streakBonus = D.STREAK_REWARD[s.streak] || 0;
        coin += streakBonus;

        CardProfile.addCoins(coin);
        CardProfile.noteResult('klondike', true);
        CardProfile.touch();
        CardProfile.flush();
        this._syncHud();
        this._syncStats();

        var mm = Math.floor(secs / 60), ss = secs % 60;
        var stats = [
            ['SCORE', st.score],
            ['TIME', mm + 'm' + (ss < 10 ? '0' : '') + ss + 's'],
            ['MOVES', st.moves]
        ];
        if (bonus > 0) stats.push(['TIME BONUS', '+' + bonus]);

        var parts = [];
        if (fast) parts.push(['FAST', Math.round(D.REWARD_FAST * mult)]);
        if (streakBonus) parts.push(['STREAK ' + s.streak, streakBonus]);

        var self = this;
        this._winFlight(function () {
            self._endPanel('YOU WIN', {
                stats: stats,
                reward: { total: coin, parts: parts }
            }, D.C.win);
        });
    },

    _onStuck: function () {
        if (this._over) return;
        this._over = true;
        this._clearHint();
        this._syncButtons();

        var st = this.state;
        var s = CardProfile.stats('klondike');
        s.played = (s.played | 0) + 1;
        s.streak = 0;
        CardProfile.touch();

        // Thua liên tiếp 5 ván thì HỎI có chuyển sang bài dễ hơn không. Klondike
        // không có đối thủ, nên "hạ độ khó" ở đây nghĩa là đổi NGĂN HẠT GIỐNG —
        // ván sau lấy từ ngăn easy. Không tự đổi lặng lẽ (08-BOT-CHUNG §1).
        var ask = CardProfile.noteResult('klondike', false);
        CardProfile.flush();

        var notes = ['NO LEGAL MOVES LEFT'];
        if (ask && this.cfg.difficulty !== 'easy') {
            notes.push('TRY AN EASIER DEAL IN THE LOBBY');
        }
        this._endPanel('NO MORE MOVES', {
            notes: notes,
            stats: [['SCORE', st.score], ['MOVES', st.moves]]
        }, KlondikeDefs.C.lose);
    },

    /**
     * Bang ket van.
     *
     * @param title    chu to tren dai mau
     * @param o        {
     *                   notes  : mang cau van cham giua, in truoc bang so
     *                   stats  : mang [nhan, gia tri] - nhan trai, so phai
     *                   reward : { total, parts: [[nhan, so], ...] } hoac null
     *                 }
     * @param titleCol mau dai tieu de
     *
     * 19/09 (anh: "dong vang nhieu thong tin qua, coin, fast, streak. Thiet ke
     * lai"). Ban truoc nhoi ca ba thu vao MOT dong:
     *
     *     +135 COIN (FAST +25) (STREAK +60)
     *
     * Ba con so khac nhau, khac ca ve y nghia - mot cai la tong, hai cai kia la
     * ly do - ma in cung co chu, cung mau, cung mot dong, phan cach bang dau
     * ngoac. Muon biet minh duoc bao nhieu thi phai doc het dong roi tu loc.
     *
     * Nay tach lam hai tang: TONG in that to kem dong xu, con hai ly do tut
     * xuong mot dong nho mau nhat ben duoi. Mat bat duoc con so truoc, muon
     * biet vi sao thi doc tiep.
     */
    _endPanel: function (title, o, titleCol) {
        var self = this, D = KlondikeDefs;
        o = o || {};
        var notes = o.notes || [];
        var stats = o.stats || [];
        var rw = o.reward || null;
        var coin = rw ? (rw.total | 0) : 0;

        var pw = Math.min(424, this.W - 24);
        var HEAD = 72, ROW = 30, NOTE = 26;
        var ph = HEAD + notes.length * NOTE + stats.length * ROW + 20
                 + (rw ? 78 : 0) + (coin > 0 ? 62 : 0) + 84;
        var p = KlondikeBoard.panel(this, pw, ph);

        var dn = new cc.DrawNode();
        p.node.addChild(dn, 1);
        KlondikeBoard.roundRect(dn, p.x, p.y + p.h - HEAD, p.w, HEAD, 14,
                                [titleCol[0], titleCol[1], titleCol[2], 46]);
        dn.drawSegment(cc.p(p.x + 12, p.y + p.h - HEAD),
                       cc.p(p.x + p.w - 12, p.y + p.h - HEAD), 0.5,
                       KlondikeBoard.c([titleCol[0], titleCol[1], titleCol[2], 150]));

        var t = new ccui.Text(title, this._uiFont, 40);
        t.setAnchorPoint(0.5, 0.5);
        t.setPosition(p.x + p.w / 2, p.y + p.h - HEAD / 2);
        t.setColor(KlondikeBoard.c(titleCol));
        p.node.addChild(t, 2);
        t.setScale(0.6);
        t.runAction(cc.sequence(cc.scaleTo(0.18, 1.12).easing(cc.easeSineOut()),
                                cc.scaleTo(0.10, 1)));

        var mk = function (str, size, x, y, col, ax) {
            var l = new ccui.Text(str, self._uiFont, size);
            l.setAnchorPoint((ax === undefined) ? 0.5 : ax, 0.5);
            l.setPosition(x, y);
            l.setColor(KlondikeBoard.c(col));
            p.node.addChild(l, 2);
            return l;
        };

        var y = p.y + p.h - HEAD - 24, i;
        for (i = 0; i < notes.length; i++) {
            mk(notes[i], 16, p.x + p.w / 2, y, D.C.ink2);
            y -= NOTE;
        }
        // Nhan ben TRAI, so ben PHAI: ba cap "SCORE 4635" dan giua thi moi dong
        // mot do dai khac nhau va cot so nhay qua nhay lai.
        for (i = 0; i < stats.length; i++) {
            mk(stats[i][0], 17, p.x + 42, y, D.C.ink2, 0);
            mk('' + stats[i][1], 19, p.x + p.w - 42, y, D.C.ink, 1);
            y -= ROW;
        }

        var big = null, chips = null, bigY = 0;
        if (rw) {
            var yd = y + ROW / 2 - 6;
            dn.drawSegment(cc.p(p.x + 40, yd), cc.p(p.x + p.w - 40, yd), 0.5,
                           KlondikeBoard.c([D.C.panelEdge[0], D.C.panelEdge[1],
                                            D.C.panelEdge[2], 90]));
            // Tong: dong xu + con so, dat canh nhau va can giua CA CUM.
            big = new ccui.Text('+' + coin, this._uiFont, 34);
            big.setAnchorPoint(0, 0.5);
            big.setColor(KlondikeBoard.c(D.C.gold));
            p.node.addChild(big, 2);
            var ic = CardAssets.makeCoin(30);
            var bw2 = big.getContentSize().width;
            var tot = bw2 + (ic ? 36 : 0);
            var yb = yd - 30;
            bigY = yb;
            big.setPosition(p.x + p.w / 2 - tot / 2 + (ic ? 36 : 0), yb);
            if (ic) {
                ic.setAnchorPoint(0.5, 0.5);
                // 19/09 dot 6 (anh: "dong coin cho thap xuong 1 chut de bang
                // text ben canh"). Con so can giua theo O VUONG CHU, ma o vuong
                // chua ca phan duoi dong - nen tam chu SO nam thap hon tam o
                // vuong vai pixel. Dong xu can giua that thi no cao hon chu.
                ic.setPosition(p.x + p.w / 2 - tot / 2 + 15, yb - 4);
                p.node.addChild(ic, 2);
            }
            // Ly do: mot dong nho, cac cum cach nhau bang dau cham giua.
            var parts = rw.parts || [];
            var chipStr = function (list) {
                var str = '';
                for (var q = 0; q < list.length; q++) {
                    if (q) str += '   ';
                    str += list[q][0] + ' +' + list[q][1];
                }
                return str;
            };
            // Ha them 5 diem: dong ly do la chu thich cua con so tren, dinh
            // qua sat thi hai tang doc thanh mot khoi.
            chips = mk(parts.length ? chipStr(parts) : '', 14,
                       p.x + p.w / 2, yb - 32, D.C.ink2);
            this._rwChip = function (extra) {
                var l = parts.slice();
                l.push(extra);
                chips.setString(chipStr(l));
            };
        }

        var bw = Math.min(170, (pw - 58) / 2);
        var b1 = KlondikeBoard.button(this, 'NEW DEAL', bw, 54, function () {
            p.node.removeFromParent(true);
            self._newDeal();
        });
        var b2 = KlondikeBoard.button(this, 'LOBBY', bw, 54, function () {
            p.node.removeFromParent(true);
            self.doLeave();
        });
        b1.removeFromParent(false);
        b2.removeFromParent(false);
        b1.setPosition(p.x + p.w / 2 - bw / 2 - 10, p.y + 42);
        b2.setPosition(p.x + p.w / 2 + bw / 2 + 10, p.y + 42);
        p.node.addChild(b1, 3);
        p.node.addChild(b2, 3);

        if (coin > 0) {
            CardAssets.doubleUp(p.node, {
                x: p.x + p.w / 2, y: p.y + 104,
                w: 214, h: 46, z: 3, font: this._uiFont,
                amount: coin, kind: 'klondike_x2',
                // 19/09 (anh chot): "co hieu ung gold bat len va doi so, the
                // hien so coin duoc x2, nut x2 bien mat".
                vanish: true,
                onClaim: function (extra) {
                    if (self._rwChip) self._rwChip(['VIDEO', extra]);
                    if (!big) return;
                    big.setString('+' + (coin + extra));
                    // Bung sang: con so phong to roi ve, kem mot vong hat vang
                    // toa ra. Vong hat ve DUNG MOT LAN roi chi scale/fade -
                    // ve lai DrawNode moi khung la SIGSEGV giua van (memory
                    // drawnode-ve-lai-moi-khung-lam-crash).
                    big.setColor(cc.color(255, 255, 255));
                    big.runAction(cc.sequence(
                        cc.scaleTo(0.14, 1.45).easing(cc.easeSineOut()),
                        cc.scaleTo(0.16, 1),
                        cc.callFunc(function () {
                            big.setColor(KlondikeBoard.c(D.C.gold));
                        })));
                    var burst = new cc.DrawNode();
                    for (var q = 0; q < 10; q++) {
                        var a = Math.PI * 2 * q / 10;
                        CardTable.dot(burst, Math.cos(a) * 26, Math.sin(a) * 26,
                                      3.5, KlondikeBoard.c(D.C.gold));
                    }
                    burst.setPosition(p.x + p.w / 2, bigY);
                    p.node.addChild(burst, 1);
                    burst.setScale(0.25);
                    burst.runAction(cc.sequence(
                        cc.spawn(cc.scaleTo(0.42, 2.1).easing(cc.easeSineOut()),
                                 cc.fadeOut(0.42)),
                        cc.removeSelf()));
                },
                onDone: function () { self._syncHud(); }
            });
        }
    },

    /**
     * Hoat canh thang: bon day bai bay luon quanh man roi ve o noc.
     *
     * 18/09 dot 2 (anh chot): "khi chien thang, 4 day bai bay luon quanh man
     * hinh roi bay ve o bai dong, roi moi hien popup tong ket".
     *
     * 19/09 dot 11, anh chot lai ba diem:
     *
     *  - "sao thay la K tep luon o dau, de nhu binh thuong, cac la bay den lap
     *    dan, ko can dat san la K o tren". Truoc day z dat NGAY tu dau van cho
     *    ca 52 la: dot 5 tang dan theo idx (bon con A noi len tren chong nen tu
     *    khung dau), dot 6 dao nguoc (K deo z cao nhat nen no nam tren cung SUOT
     *    hoat canh, ve toi o noc roi van che het moi la ve sau). Ca hai deu sai
     *    cung mot kieu: quyet dinh z cua ca chong truoc khi bay. Nay moi la chi
     *    nhac z len DUNG LUC no cat canh, theo dung thu tu cat canh - nen o coc
     *    nen chong bai giu nguyen nep that, con o o noc thi la den sau lap len
     *    la den truoc.
     *  - "cac la bay luon theo dai quanh man hinh vai giay roi moi bay ve o
     *    stock". Bon chang bezier noi nhau: vong ra mot ben man, quet doc day,
     *    tat sang ben kia, roi moi chum ve o noc. Cac la xuat phat lech nhau
     *    0,03 giay nen ca doan tao thanh mot dai chu khong phai 52 duong roi.
     *  - "sau khi bay xong thi co action lat up lai": lat co hoat canh
     *    (`flip`), khong `setCard` cai roup nhu truoc.
     *
     * Moi la chay DUNG MOT action (memory drawnode-ve-lai-moi-khung-lam-crash:
     * khong dung DrawNode nao moi o day).
     */
    _winFlight: function (cb) {
        var D = KlondikeDefs, st = this.state, self = this;
        var tx = this._slotX(D.LOC_STOCK), ty = this.topY;
        var W = this.W, H = this.H;
        var list = [], f, k;
        // Lay tu la TREN CUNG xuong: K bay truoc, A bay cuoi - dung thu tu mat
        // nhin thay chong bai.
        for (k = 12; k >= 0; k--) {
            for (f = 0; f < 4; f++) {
                if (st.foundation[f].length > k) list.push(st.foundation[f][k]);
            }
        }
        if (!list.length || !cc.bezierTo) { cb(); return; }

        this._busy = true;
        this._winFly = true;
        // Nuoc AUTO cuoi cung vua hen mot `_relayout(false)` o mot phan mui
        // giay nua (xem `_markFlying`). Doi ma thi cai hen gio do tu thoi.
        this._flying = null;
        this._flyTok = (this._flyTok || 0) + 1;

        var STEP = 0.03, LEG = 0.72, TOTAL = LEG * 4;

        for (var i = 0; i < list.length; i++) {
            (function (id, idx) {
                var sp = self._sp[id];
                if (!sp) return;
                sp.stopActionByTag(CardSprite.TAG_MOVE);

                // Le sang hai ben luan phien: hai dai chay nguoc chieu nhau,
                // dep hon mot dai day 52 la va cung de mat bat duoc nhip.
                var side = (idx % 2) ? -1 : 1;
                var xf = side > 0 ? W * 0.90 : W * 0.10;   // me ben nay
                var xn = side > 0 ? W * 0.10 : W * 0.90;   // me ben kia
                var x0 = sp.x, y0 = sp.y;

                var leg1 = cc.bezierTo(LEG, [cc.p(x0 + side * 210, y0 - 30),
                                             cc.p(xf + side * 60, H * 0.70),
                                             cc.p(xf, H * 0.48)]);
                var leg2 = cc.bezierTo(LEG, [cc.p(xf + side * 70, H * 0.28),
                                             cc.p(xn - side * 70, H * 0.30),
                                             cc.p(xn, H * 0.20)]);
                var leg3 = cc.bezierTo(LEG, [cc.p(xn - side * 60, H * 0.08),
                                             cc.p(W * 0.5 - side * W * 0.42, H * 0.62),
                                             cc.p(W * 0.5, H * 0.52)]);
                var leg4 = cc.bezierTo(LEG, [cc.p(W * 0.5 + side * 170, H * 0.72),
                                             cc.p(tx - side * 190, ty - 190),
                                             cc.p(tx, ty)]);

                var a = cc.sequence(
                    cc.delayTime(idx * STEP),
                    // Nhac z DUNG LUC cat canh, khong som hon mot khung nao.
                    cc.callFunc(function () {
                        sp.setLocalZOrder(CardSprite.Z_DRAG + idx);
                    }),
                    cc.spawn(cc.sequence(leg1, leg2, leg3,
                                         leg4.easing(cc.easeSineOut())),
                             cc.rotateBy(TOTAL, side * 720)),
                    cc.callFunc(function () { sp.setRotation(0); }));
                a.setTag(CardSprite.TAG_MOVE);
                sp.runAction(a);
            })(list[i], i);
        }

        var landed = (list.length - 1) * STEP + TOTAL;

        // Ve du chong roi moi up - va up bang hoat canh lat, khong doi anh cai
        // roup. Con bay giua troi thi ngua, cham o noc moi up: hai the bai khac
        // nhau xuat hien cung luc la thu nhin ra ngay.
        this.scheduleOnce(function () {
            for (var q = 0; q < list.length; q++) {
                var s2 = self._sp[list[q]];
                if (s2) s2.flip(false);
            }
        }, landed + 0.06);

        this.scheduleOnce(function () {
            self._busy = false;
            self._winFly = false;
            cb();
        }, landed + 0.55);
    },

    /* ══ hộp mua lượt ═════════════════════════════════════════════════════ */

    /**
     * Hết lượt trợ giúp: mua bằng coin, hay xem video.
     *
     * Nhánh THẤT BẠI của rewarded PHẢI có đường ra. `CardAds.reward` gọi
     * cb(false) khi hết hàng hoặc người chơi bỏ giữa chừng; bản đầu của mấy game
     * casual coi như luôn thành công, nên hết hàng là bấm WATCH xong không thấy
     * gì xảy ra và người chơi tưởng game treo.
     */
    _offer: function (title, sub, price, kind, onGranted) {
        var self = this, D = KlondikeDefs;

        /*
         * 20/09 (anh: "kiem tra ki di"): mua/xem xong phai TRU DUNG MOT LUOT
         * roi moi chay viec, vi nguoi choi chi mo bang nay khi ho DANG bam nut
         * - cai luot vua mua duoc dung ngay tai cho.
         *
         * Khong tru thi ho mua 1 duoc 2: mot lan chay ngay va mot lan con nam
         * trong bo dem. Loi nay 18/09 da chua RIENG cho HINT (tru ngay trong
         * callback cua `_onHint`) ma khong mang sang UNDO - dung kieu "va mot
         * cho, bay cho kia con nguyen" da dinh o bug FINDING PLAYERS. Nen lan
         * nay dat o DAY, mot cho cho ca hai, va callback khong tru nua.
         */
        var take = function () {
            if (kind === 'undo') { if (self._undoLeft > 0) self._undoLeft--; }
            else { if (self._hintLeft > 0) self._hintLeft--; }
            self._syncButtons();
            onGranted();
        };

        // 19/09 dot 7 (anh: "popup out of hint xau va be, thiet ke lai"). Ban
        // truoc la cai hop 360x210: tieu de tro tren nen tron, hai nut mua/xem
        // dat CANH NHAU nen moi nut chi rong 160 va chu phai thu con 20, roi
        // mot vach LATER mong dinh day. Ba muc bang nhau ve suc nang thi mat
        // khong biet doc cai nao truoc.
        //
        // Nay dung cung ngon ngu voi bang ket van: dai tieu de co mau, mot huy
        // hieu to noi ngay "thu gi da het", roi hai lua chon xep DOC va rong
        // het bang - doc tu tren xuong la xong. LATER lui xuong duoi cung, nho
        // va nhat, vi no la duong thoat chu khong phai lua chon chinh.
        var pw = Math.min(424, this.W - 24);
        var HEAD = 66;
        var BOT = 20, LATER_H = 42, OPT_H = 62, ICON_R = 30;

        var yLater = BOT + LATER_H / 2;
        var yAd = yLater + LATER_H / 2 + 14 + OPT_H / 2;
        var yBuy = yAd + OPT_H / 2 + 12 + OPT_H / 2;
        var yIcon = yBuy + OPT_H / 2 + 18 + ICON_R;
        var ySub = yIcon + ICON_R + 20;
        var ph = ySub + 20 + HEAD;

        var p = KlondikeBoard.panel(this, pw, ph);
        var dn = new cc.DrawNode();
        p.node.addChild(dn, 1);

        // Dai tieu de: cung khuon voi `_endPanel` - nen mau nhat, mot net ngan
        // duoi chan, chu to.
        var gold = D.C.gold;
        KlondikeBoard.roundRect(dn, p.x, p.y + p.h - HEAD, p.w, HEAD, 14,
                                [gold[0], gold[1], gold[2], 46]);
        dn.drawSegment(cc.p(p.x + 12, p.y + p.h - HEAD),
                       cc.p(p.x + p.w - 12, p.y + p.h - HEAD), 0.5,
                       KlondikeBoard.c([gold[0], gold[1], gold[2], 150]));
        KlondikeBoard.panelText(p, title, 32, p.h - HEAD / 2, gold);
        if (sub) KlondikeBoard.panelText(p, sub, 15, ySub, D.C.ink2);

        // Huy hieu to: cai dang het nam giua mot dia tron. Ve DUNG MOT LAN roi
        // chi scale - DrawNode ve lai la duong den SIGSEGV.
        var cx = p.x + p.w / 2, cy = p.y + yIcon;
        KlondikeBoard.roundRect(dn, cx - ICON_R, cy - ICON_R, ICON_R * 2,
                                ICON_R * 2, ICON_R,
                                [gold[0], gold[1], gold[2], 34],
                                [gold[0], gold[1], gold[2], 120], 1);
        var ico = new cc.DrawNode();
        KlondikeBoard.btnIcon(ico, kind === 'undo' ? 'undo' : 'hint', 0, 0,
                              KlondikeBoard.c(gold));
        // 1,65 chu khong phai 1,9: o 1,9 mut tia tren cua bong den cham dung
        // vanh dia, nhin ra la cai icon bi cat chu khong phai nam trong dia.
        ico.setPosition(cx, cy - 1);
        ico.setScale(1.65);
        p.node.addChild(ico, 2);

        var close = function () { p.node.removeFromParent(true); };
        p.node._onBack = close;   // 02/10: phím back = LATER (CardTable.backTop)
        var bonus = D.AD_UNDO_BONUS;
        var word = (kind === 'undo') ? 'UNDO' : 'HINT';

        // Hai huy hieu dung chung mot tam x va mot co: dong xu 38 diem va bang
        // ▶ phong 1,45 lan (26 -> 38). Nhan lech 30 diem de tranh dai huy hieu
        // (40 + 19 = 59, chia doi la 30) - VA nut mua cung lech dung the, nen
        // doc tu tren xuong thay hai dong chu thang hang.
        var ICO_X = 40, ICO = 38, SHIFT = 30;
        var ow = pw - 56;
        var bBuy = KlondikeBoard.button(this, 'BUY 1 ' + word + '   ' + price,
                                        ow, OPT_H, function () {
            if (!CardProfile.spend(price)) { self._flash('NOT ENOUGH COINS'); return; }
            CardProfile.flush();
            self._syncHud();
            if (kind === 'undo') self._undoLeft += 1;
            else self._hintLeft += 1;
            close();
            take();
        }, { flat: true, shift: true, adShift: SHIFT });
        // Dong xu dat ben TRAI, dung cho huy hieu ▶ cua nut duoi: hai nut cung
        // mot nep doc - dau hieu trai, chu giua.
        var ic = CardAssets.makeCoin(ICO);
        if (ic) {
            ic.setAnchorPoint(0.5, 0.5);
            ic.setPosition(ICO_X, OPT_H / 2);
            bBuy.addChild(ic, 5);
        }

        // Nut phai la quang cao -> phai mang huy hieu ▶ (luat #183).
        var bAd = KlondikeBoard.button(this, 'WATCH AD   +' + bonus, ow, OPT_H,
                                       function () {
            close();
            CardAds.reward('card_' + kind, function (ok) {
                if (!ok) { self._flash('NO VIDEO RIGHT NOW'); return; }
                if (kind === 'undo') self._undoLeft += bonus;
                else self._hintLeft += bonus;
                take();
            });
        }, { ad: true, flat: true, badgeX: ICO_X, badgeSc: ICO / 26,
             adShift: SHIFT });

        var bNo = KlondikeBoard.button(this, 'LATER', pw - 180, LATER_H, close,
                                       { flat: true });

        var put = function (b, y) {
            b.removeFromParent(false);
            b.setPosition(p.x + p.w / 2, p.y + y);
            p.node.addChild(b, 3);
        };
        put(bBuy, yBuy);
        put(bAd, yAd);
        put(bNo, yLater);
    },

    /* ══ vặt ══════════════════════════════════════════════════════════════ */

    /** Ván chưa đi nước nào thì thoát không mất gì — CardTable.askLeave đọc cái này. */
    canLeaveFreely: function () {
        return this._over || this.state.history.length === 0;
    },

    /**
     * Lắc lá bài: "chỗ này không được".
     *
     * Dựng action mỗi lần gọi thì tốn, nhưng lắc là việc THƯA (một cú thả trượt
     * mới có một lần), không phải mỗi khung — nên không rơi vào bẫy dồn rác đã
     * ghi ở CardSprite.js.
     */
    _shake: function (card) {
        var sp = this._sp[card];
        if (!sp) return;
        var x = sp.x;
        sp.stopActionByTag(KlondikeBoard.TAG_SHAKE);
        var a = cc.sequence(
            cc.moveTo(0.05, x - 6, sp.y), cc.moveTo(0.05, x + 6, sp.y),
            cc.moveTo(0.05, x - 4, sp.y), cc.moveTo(0.05, x, sp.y)
        );
        a.setTag(KlondikeBoard.TAG_SHAKE);
        sp.runAction(a);
    },

    /**
     * Chu bao trong van.
     *
     * 18/09 dot 2 (anh: "khi hint, text bay nen can font chu dam, co nen, tham
     * khao tongits"). Ban cu la mot dong chu vang tran tren ni xanh, co 18,
     * khong nen - tren ban bai day mau no bien mat, va do la ly do chinh khien
     * HINT doc ra "bam khong an gi" khi nuoc goi y la BOC NOC (luc do game chi
     * in chu 'DRAW A CARD' chu khong sang la nao).
     *
     * Dung dung khuon cua TgKit._toast: LabelTTF co bong do, dat tren mot tam
     * nen den, troi len roi mo dan.
     */
    _flash: function (msg) {
        if (this._flashNode && this._flashNode.getParent()) {
            this._flashNode.removeFromParent(true);
        }
        var t = new cc.Node();
        t.setCascadeOpacityEnabled(true);

        var lb = new cc.LabelTTF(msg, this._uiFont, 22);
        lb.setColor(KlondikeBoard.c(KlondikeDefs.C.gold));
        if (lb.enableShadow) lb.enableShadow(cc.color(20, 12, 4, 255), cc.size(1, -2), 0);

        var tw = lb.getContentSize().width + 48, th = 42;
        var bg = new cc.LayerColor(cc.color(0, 0, 0, 165), tw, th);
        bg.setPosition(-tw / 2, -th / 2);
        t.addChild(bg, 0);
        lb.setPosition(0, 1);
        t.addChild(lb, 1);

        t.setPosition(this.W / 2, this.H * 0.42);
        this.addChild(t, CardTable.Z_POPUP + 10);
        this._flashNode = t;
        t.runAction(cc.sequence(
            cc.spawn(cc.moveBy(1.7, 0, 46).easing(cc.easeSineOut()),
                     cc.sequence(cc.delayTime(1.0), cc.fadeOut(0.7))),
            cc.removeSelf()));
    },

    /* ══ cheat ════════════════════════════════════════════════════════════ */

    /**
     * 18/09 dot 2 (anh: "trong game co cheat het van"). Dua het 52 la len nen
     * roi chay dung duong thang binh thuong - de con thay ca hoat canh thang.
     *
     * CHI hien khi `CardLobby.CHEAT`. Nut nay PHAI bien mat o ban phat hanh:
     * no la mot cu bam an 50+ coin.
     */
    _cheatWin: function () {
        var D = KlondikeDefs, st = this.state, i, k;
        if (this._over) return;
        this._clearHint();
        for (i = 0; i < 4; i++) {
            st.foundation[i] = [];
            for (k = 0; k < 13; k++) st.foundation[i].push(i * 13 + k);
        }
        for (i = 0; i < D.COLS; i++) { st.tableau[i].down = []; st.tableau[i].up = []; }
        st.stock = [];
        st.waste = [];
        // 19/09 (anh: "nut cheat win hoat dong lam card bay linh tinh").
        // Truoc day `_checkEnd` chay NGAY sau `_relayout(true)`: mot ben la 52
        // la dang bay ve bon o nen, mot ben la hoat canh thang cung 52 la do bay
        // di cho khac - hai luot bay danh nhau ngay tren cung mot sprite.
        //
        // Nay tach lam hai thi nhu anh ta: GOM ve bon o nen truoc, doi bay xong
        // roi moi tha ra cho bay luon quanh man.
        var self = this;
        this._busy = true;
        this._relayout(true);
        this.scheduleOnce(function () {
            self._busy = false;
            self._checkEnd();
        }, CardSprite.MOVE_DUR + 0.25);
    }
}));

/* ── hằng số riêng của tầng hiển thị ─────────────────────────────────────── */

// Xoè bãi thải ở chia 3. 18 điểm hở đúng cột pip góc của lá bên dưới.
/**
 * Icon cua bon nut duoi ban. Ve tay, chi bang drawSegment / drawPoly LOI /
 * drawRect - JSB khong co drawSolidPoly (memory jsb-khong-co-drawsolidpoly).
 *
 * Cung bo hinh voi dai vat pham cua TriPeaks de hai game doc doc nhu mot bo.
 */
KlondikeBoard.btnIcon = function (dn, key, cx, cy, col) {
    var i, a, pts, e, yy;

    var arc = function (r, a0, a1, wgt) {
        var q = [];
        for (i = 0; i <= 16; i++) {
            a = a0 + (a1 - a0) * (i / 16);
            q.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
        }
        for (i = 1; i < q.length; i++) dn.drawSegment(q[i - 1], q[i], wgt, col);
        return q;
    };
    var tri = function (ax, ay, bx, by, sx, sy) {
        dn.drawPoly([cc.p(ax, ay), cc.p(bx, by), cc.p(sx, sy)], col, 0, col);
    };
    var box = function (x0, y0, w, h, wgt) {
        dn.drawRect(cc.p(x0, y0), cc.p(x0 + w, y0 + h), cc.color(0, 0, 0, 0), wgt, col);
    };

    if (key === 'undo') {
        // Mui ten quay NGUOC chieu kim dong ho, gan kin vong.
        //
        // Dau mui ten phai nam DOC THEO huong di cua cung, khong phai mot tam
        // giac chi xuong dat o cuoi cung - lan truoc lam the thi no ra mot cai
        // chu C co cuc buou. Tinh huong tiep tuyen tu hai diem cuoi roi dung
        // tam giac quanh no.
        // Chay NGUOC chieu kim dong ho va ket o goc TREN-TRAI: do la huong
        // cua dau ↺ ai cung doc thanh "lui lai". Ket o tren-phai la dau ↻ -
        // dau LAM LAI, nghia nguoc han.
        var q = arc(9, Math.PI * 1.30, Math.PI * 2.68, 2.2);
        e = q[q.length - 1];
        var pv = q[q.length - 2];
        var vx = e.x - pv.x, vy = e.y - pv.y;
        var vl = Math.sqrt(vx * vx + vy * vy) || 1;
        vx /= vl; vy /= vl;
        // nx,ny = phap tuyen; dau mui ten = hai canh lui lai + mot dinh nhoi toi.
        var nx = -vy, ny = vx;
        tri(e.x - vx * 3 + nx * 4.5, e.y - vy * 3 + ny * 4.5,
            e.x - vx * 3 - nx * 4.5, e.y - vy * 3 - ny * 4.5,
            e.x + vx * 5.5, e.y + vy * 5.5);

    } else if (key === 'hint') {
        // Bong den CO TIA. Mot vong tron tron khong noi duoc gi; ba tia ngan
        // toa ra moi lam no thanh "y tuong".
        dn.drawCircle(cc.p(cx, cy + 2.5), 6.5, 0, 18, false, 2.0, col);
        dn.drawSegment(cc.p(cx - 3.5, cy - 5.5), cc.p(cx + 3.5, cy - 5.5), 2.0, col);
        dn.drawSegment(cc.p(cx - 2.5, cy - 9), cc.p(cx + 2.5, cy - 9), 2.0, col);
        var RAY = [[0, 12.5], [-9.5, 8], [9.5, 8]];
        for (i = 0; i < RAY.length; i++) {
            var rx = RAY[i][0], ry = RAY[i][1] - 2.5;
            var len = Math.sqrt(rx * rx + ry * ry);
            dn.drawSegment(cc.p(cx + rx / len * 9.5, cy + 2.5 + ry / len * 9.5),
                           cc.p(cx + rx / len * 13, cy + 2.5 + ry / len * 13), 1.8, col);
        }

    } else if (key === 'auto') {
        // Hai mui nhon di len ra khoi mot cai VACH - "day het len nen". Hai
        // tam giac khong co vach thi doc ra nut tang am luong.
        for (i = 0; i < 2; i++) {
            yy = cy - 4 + i * 8;
            tri(cx - 7.5, yy, cx + 7.5, yy, cx, yy + 7);
        }
        dn.drawSegment(cc.p(cx - 8, cy - 9), cc.p(cx + 8, cy - 9), 2.4, col);

    } else {
        // MOT la bai + dau cong.
        //
        // Da thu ba la xoe roi hai la xoe: o co 22 diem, hai duong vien 2 diem
        // cua hai hinh chu nhat nghieng chong len nhau va ra mot cuc trang dac.
        // Icon o co nay chi chua duoc MOT hinh. Mot la bai va mot dau cong thi
        // du: dau cong la thu ai cung doc thanh "them cai moi".
        box(cx - 11, cy - 9, 13, 18, 1.9);
        dn.drawSegment(cc.p(cx + 4, cy + 3), cc.p(cx + 12, cy + 3), 2.2, col);
        dn.drawSegment(cc.p(cx + 8, cy - 1), cc.p(cx + 8, cy + 7), 2.2, col);
    }
};

// 18/09 dot 2: nhip giua HAI LA luc ban bai (truoc la nhip giua hai HANG).
// 28 la x 0,04 = 1,1 giay cho ca thi ban - nhanh nhu may chia bai that.
KlondikeBoard.DEAL_STEP = 0.04;
// 09/11 (anh thu may that: "o mode flip 3, slot dat 3 la de rong ra them 1 chut de 3 la do de sat vao nhau"): 18 -> 26.
// Ba la xoe dai 66 + 2 x 26 = 118 diem: mep phai la tren cung o x 195, o nen dau tien bat dau o x 217 -> con khe 22
// (cot so 2 hang tren de trong). Moi la duoi ho 26 diem = du ca chu so lan chat o goc, khong con dinh sat.
KlondikeBoard.WASTE_FAN = 26;

// Vượt ngần này điểm (tổng |dx|+|dy|) thì tính là KÉO, không tính là CHẠM. 10 là
// độ rung tay bình thường khi gõ trên màn cảm ứng; để 4 thì mỗi cú chạm đều bị
// đọc thành cú kéo hụt và nút "tự đi" coi như không tồn tại.
KlondikeBoard.TAP_SLOP = 10;

// Bán kính bắt đích khi thả bài. Gần một thân lá (66) — xem ghi chú đầu file.
KlondikeBoard.DROP_SNAP = 60;

KlondikeBoard.HINT_SEC = 2.4;
KlondikeBoard.TAG_SHAKE = 77;
KlondikeBoard.TAG_HINT = 78;

/**
 * Moc lan cuoi chieu interstitial, dung CHUNG cho moi ban.
 *
 * Phai la bien TINH chu khong phai truong cua layer: moi van la mot
 * KlondikeBoard moi, de trong instance thi van nao cung thay "chua chieu lan
 * nao" va cai san khong bao gio co tac dung. (Giong TriPeaksBoard.lastAd.)
 */
KlondikeBoard.lastAd = 0;
KlondikeBoard.AD_FLOOR = 45000;

/**
 * Mui ten vong tron "bam de vong lai noc". Ve bang drawSegment + drawPoly LOI,
 * khong drawSolidPoly (memory jsb-khong-co-drawsolidpoly).
 */
KlondikeBoard.recycleIcon = function (dn, cx, cy, r, col) {
    var i, a, q = [];
    for (i = 0; i <= 22; i++) {
        a = Math.PI * (0.18 + 1.52 * (i / 22));
        q.push(cc.p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    for (i = 1; i < q.length; i++) dn.drawSegment(q[i - 1], q[i], 2.6, col);
    var e = q[q.length - 1];
    dn.drawPoly([cc.p(e.x - 6, e.y + 3), cc.p(e.x + 6, e.y + 3), cc.p(e.x, e.y - 8)],
                col, 0, col);
};

/* ── tiện ích vẽ, dùng chung với KlondikeLobby ───────────────────────────── */

/** Mảng [r,g,b] hoặc [r,g,b,a] -> cc.color. Xem ghi chú C ở KlondikeDefs.js. */
KlondikeBoard.c = function (a) {
    return cc.color(a[0], a[1], a[2], (a[3] === undefined) ? 255 : a[3]);
};

/**
 * Chữ nhật bo góc TÔ ĐẶC, vẽ bằng `drawPoly`.
 *
 * `drawSolidPoly` KHÔNG tồn tại trong JSB: gọi nó ném lỗi câm trong bản release
 * và cả node biến mất (memory jsb-khong-co-drawsolidpoly, Two Cars mất xe).
 */
KlondikeBoard.roundRect = function (dn, x, y, w, h, r, fill, edge, ew) {
    var pts = [], i, a, seg = 5;
    var cor = [[x + w - r, y + h - r, 0], [x + r, y + h - r, Math.PI / 2],
               [x + r, y + r, Math.PI], [x + w - r, y + r, Math.PI * 1.5]];
    for (i = 0; i < 4; i++) {
        for (a = 0; a <= seg; a++) {
            var th = cor[i][2] + (a / seg) * (Math.PI / 2);
            pts.push(cc.p(cor[i][0] + Math.cos(th) * r, cor[i][1] + Math.sin(th) * r));
        }
    }
    dn.drawPoly(pts, KlondikeBoard.c(fill), edge ? ((ew === undefined) ? 2 : ew) : 0,
                KlondikeBoard.c(edge || fill));
};

/**
 * Huy hiệu "xem video": màn hình sáng + tam giác play màu nền nút.
 *
 * Vẽ bằng `drawPoly` chứ KHÔNG `drawSolidPoly` (memory jsb-khong-co-drawsolidpoly).
 * Vẽ VÀO DrawNode của nút, trong `redraw`, nên nó đổi màu theo trạng thái bật/tắt
 * cùng một lượt — để riêng một DrawNode thì nút tắt mà huy hiệu vẫn sáng.
 */
KlondikeBoard.playBadge = function (dn, cx, cy, on, sc) {
    var D = KlondikeDefs;
    sc = sc || 1;
    var face = on ? D.C.ink : D.C.ink2;
    var back = on ? D.C.btn : D.C.btnOff;
    var w = 26 * sc, h = 18 * sc;
    KlondikeBoard.roundRect(dn, cx - w / 2, cy - h / 2, w, h, 4 * sc, face);
    dn.drawPoly([cc.p(cx - 4 * sc, cy + 6 * sc), cc.p(cx - 4 * sc, cy - 6 * sc),
                 cc.p(cx + 7 * sc, cy)],
                KlondikeBoard.c(back), 0, KlondikeBoard.c(back));
};

/**
 * Nút chữ nhật bo góc, tự vẽ. Thêm vào `layer` ở z 8.
 *
 * Hai tầng node như CardTable._iconButton: tầng ngoài đo cú chạm và KHÔNG bao
 * giờ bị scale, tầng trong mới co lại lúc nhấn. Gộp một tầng thì lúc thả tay
 * phải quy đổi toạ độ trên node đang scale 0,93 và bấm sát mép sẽ trượt.
 *
 * `style` (không bắt buộc): { ad }. `ad: true` vẽ thêm huy hiệu "xem video" bên
 * trái. Klondike là game bài CUỐI CÙNG còn thiếu cờ này: hai nút gọi
 * `CardAds.reward` (WATCH VIDEO ngoài sảnh, WATCH +n trong bảng hết lượt) trông
 * y hệt nút thường, người chơi bấm xong mới biết mình vừa mở quảng cáo — đúng
 * cái luật #183 đã dựng lên để chặn.
 */
KlondikeBoard.button = function (layer, label, w, h, cb, style) {
    var D = KlondikeDefs;
    style = style || {};
    var node = new cc.Node();
    node.setContentSize(w, h);
    node.setAnchorPoint(0.5, 0.5);

    var visual = new cc.Node();
    visual.setPosition(w / 2, h / 2);
    node.addChild(visual);

    var dn = new cc.DrawNode();
    dn.setPosition(-w / 2, -h / 2);
    visual.addChild(dn);

    // Huy hiệu ▶ chiếm dải x 8..34 (playBadge vẽ từ cx-13 tới cx+13 với cx=21),
    // nên nhãn phải căn giữa dải CÒN LẠI 34..w, tức lệch 34/2 = 17 so với tâm
    // nút — KHÔNG phụ thuộc bề ngang. Nới nút không bao giờ chữa được đè huy
    // hiệu, đó là bài học của #593.
    // 19/09 dot 9 (anh: popup het luot "bo border nut, icon trong nut cho to
    // va thang hang"). Bon khoa MO THEM, mac dinh y nguyen nep cu nen hang nut
    // trong van khong doi mot diem nao:
    //   flat    - khong ve vien;
    //   badgeX  - tam x cua huy hieu (mac dinh 21);
    //   badgeSc - he so phong to huy hieu;
    //   adShift - do lech cua nhan, de nhan tranh huy hieu;
    //   shift   - ap `adShift` cho ca nut KHONG phai quang cao, de nut mua va
    //             nut xem co chu nam dung cung mot cho.
    var AD_SHIFT = (style.adShift !== undefined) ? style.adShift : 17;

    // 18/09 (anh chot): nut co ICON thi chu tut xuong duoi, giong dai vat pham
    // cua TriPeaks. Khong co icon thi chu van nam giua nhu cu.
    var hasIcon = !!style.icon;
    var t = new ccui.Text(label, layer._uiFont || D.FONT,
                          hasIcon ? 14 : Math.round(h * 0.40));
    t.setAnchorPoint(0.5, 0.5);
    t.setPosition((style.ad || style.shift) ? AD_SHIFT : 0,
                  hasIcon ? -(h / 2 - 14) : 0);
    visual.addChild(t);

    var on = true;
    var redraw = function () {
        dn.clear();
        KlondikeBoard.roundRect(dn, 0, 0, w, h, 8,
                                on ? D.C.btn : D.C.btnOff,
                                style.flat ? null
                                           : (on ? D.C.btnEdge : D.C.btnOffEdge));
        t.setColor(KlondikeBoard.c(on ? D.C.ink : D.C.ink2));
        // Icon ve VAO DrawNode cua chinh nut, trong cung luot redraw nay, de nut
        // tat thi icon xam theo cung mot lan (#183).
        if (hasIcon) {
            KlondikeBoard.btnIcon(dn, style.icon, w / 2, h - 24,
                                  KlondikeBoard.c(on ? D.C.ink : D.C.ink2));
        }
        if (style.ad) {
            KlondikeBoard.playBadge(dn, style.badgeX || 21, h / 2, on,
                                    style.badgeSc || 1);
        }
    };
    redraw();

    node.setEnabled = function (v) {
        v = !!v;
        if (v === on) return;
        on = v;
        redraw();
    };
    node.setLabel = function (s) { t.setString(s); };
    node.isEnabled = function () { return on; };
    // Nút sảnh đổi nhãn khi hết lượt xem trong ngày ('NO ADS LEFT TODAY'), lúc đó
    // nó thôi là nút quảng cáo nên huy hiệu phải tắt theo.
    node.setAd = function (v) {
        v = !!v;
        if (v === !!style.ad) return;
        style.ad = v;
        t.setPositionX((v || style.shift) ? AD_SHIFT : 0);
        redraw();
    };

    var rect = cc.rect(0, 0, w, h);
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function (touch, event) {
            var tg = event.getCurrentTarget();
            if (!tg.isVisible()) return false;
            if (!cc.rectContainsPoint(rect, tg.convertToNodeSpace(touch.getLocation())))
                return false;
            visual.setScale(0.93);
            return true;
        },
        onTouchEnded: function (touch, event) {
            var tg = event.getCurrentTarget();
            var inside = cc.rectContainsPoint(
                rect, tg.convertToNodeSpace(touch.getLocation()));
            visual.setScale(1);
            // Nút tối vẫn NUỐT cú chạm nhưng KHÔNG gọi cb: khác Gin Rummy. Ở đây
            // nút tối nghĩa là "chưa tới lúc" (AUTO khi bàn còn lá úp), không có
            // gì để nhắc — mà nhắc thì thành một dòng chữ nhảy ra vô nghĩa.
            if (inside && on && cb) cb();
        },
        onTouchCancelled: function () { visual.setScale(1); }
    }), node);

    layer.addChild(node, 8);
    return node;
};

/** Hộp giữa màn có nền mờ nuốt chạm. Trả { node, x, y, w, h }. */
KlondikeBoard.panel = function (layer, w, h) {
    var W = layer.W, H = layer.H;
    var node = new cc.Node();
    layer.addChild(node, CardTable.Z_POPUP);

    var scrim = new cc.DrawNode();
    scrim.drawRect(cc.p(0, 0), cc.p(W, H), cc.color(0, 0, 0, 165), 0, cc.color(0, 0, 0, 165));
    node.addChild(scrim);

    var x = (W - w) / 2, y = (H - h) / 2;
    var dn = new cc.DrawNode();
    KlondikeBoard.roundRect(dn, x, y, w, h, 14, KlondikeDefs.C.panel,
                            KlondikeDefs.C.panelEdge);
    node.addChild(dn);

    // Nuốt sạch chạm: ngón tay lỡ chạm xuyên qua nền mờ là đi luôn một nước bài
    // dưới hộp, mà undo chỉ có ba lượt.
    cc.eventManager.addListener(cc.EventListener.create({
        event: cc.EventListener.TOUCH_ONE_BY_ONE,
        swallowTouches: true,
        onTouchBegan: function () { return true; }
    }), node);

    return { node: node, x: x, y: y, w: w, h: h };
};

KlondikeBoard.panelText = function (panel, s, size, dy, col) {
    var t = new ccui.Text(s, KlondikeDefs.FONT, size);
    t.setAnchorPoint(0.5, 0.5);
    t.setPosition(panel.x + panel.w / 2, panel.y + dy);
    t.setColor(KlondikeBoard.c(col));
    panel.node.addChild(t, 2);
    return t;
};
