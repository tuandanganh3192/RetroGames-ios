// FILE: src/jsGames/HopBox/HBBoard.js
/**
 * Màn chơi Chick Carton (mockup A1 kit/gen/ref/a1_game_1080.png). Lõi luật HBCore + kéo HBDrag (KHÔNG sửa lõi; lớp này chỉ
 * đọc vị trí hiển thị + sự kiện board.drain()).
 *
 * Bố cục (stage rộng 1080, cao HH, y lên; số thiết kế đo trên mockup 1080 x 1920, y XUỐNG):
 *   - HUD neo đỉnh, thu u: nút BACK tròn trái, viên "LEVEL N" giữa, nút cài đặt phải (L.hud).
 *   - Kệ booster neo đáy NGAY TRÊN dải chừa banner (không vẽ dải, nền tranh phủ kín - anh 23/11) (L.strip, đợt 1 chưa bật banner nhưng vẫn chừa như mockup; banner
 *     thật cao hơn thì nâng kệ), 3 ô: Magnet / Claw / Shrinker, chưa mở = ổ khoá + biển "Level N".
 *   - Bàn phóng đều cho vừa dải giữa: cỡ ô C = min(bề ngang / số ô ngang, dải cao / số ô dọc, L.cmax); khung gỗ (board kit)
 *     + chuồng nhả (coop) chìa ra ngoài mép có máy.
 * Kéo: chạm khay -> HBDrag.begin (ghim cc.Touch theo id - bẫy JSB Touch không root); mỗi khung HBDrag.move(ngón, dt) với dt
 * chia bước <= 0,005 s trong lõi; thả -> end(); update(dt) trôi về ô. Sự kiện lõi -> gà nhảy vào ngăn (0,2 s; gà cuối 0,34 s
 * + giữ 0,14 s), khay đầy bay đi (0,22 s) + FX. Máy nhả: lõi chế độ hàng chờ (immediateDispenser false), nhả bé kế tiếp sau
 * >= 0,5 s (CardBoxQueueAdvanceMinDurationSeconds).
 * Dò kẹt: còn <= 6 khay mà đứng yên -> HBSolver cắt lát 4 ms / khung -> 'dead' thì popup Help me.
 */
var HBTouchPin = { m: {}, hold: function (t) { try { this.m[t.getID()] = t; } catch (e) { /* bỏ qua */ } } };

var HBBoard = cc.Layer.extend({
    // số đo mockup a1_game_1080 (y xuống). hud: tâm nút / viên; shelf: khung kệ + 3 ô; strip: dải kem đáy (chỗ banner)
    L: {
        // số đo mock916/m_game (tools/hopbox_ui/mock_layout.json -> cỡ ảnh art hiển thị, gồm lề trong suốt của ảnh)
        back: [97, 79.5, 127], settings: [985, 79, 127], pill: [540.5, 73, 439, 120, 0.686], pillCap: 50,
        // màn khó / siêu khó (mockup m_game_hard / m_game_superhard, tools/hopbox_ui/measure_hard.py): biển viền đỏ / tím + thẻ
        // "Hard" / "Super Hard" 9-slice ngang (nửa trên nấp sau biển, đè mái chuồng) [tâm x, tâm y, rộng, cao alpha, tỉ lệ góc]
        pillD: [null, [540, 73, 442, 118, 0.654], [540, 72.5, 442, 121, 0.666]], pillCapD: [50, 49, 49],
        // nhãn độ khó (anh 24/11: viên đỏ cũ "nhìn thì bé mà như button" -> vẽ lại như gốc): tab treo DẸT viền gỗ lobby3/tab_hard |
        // tab_superhard (Codex), 3-slice ngang, mép trên thẳng giắt 14 px sau đáy biển LEVEL (132) [tâm x, tâm y, rộng, cao hộp alpha];
        // chữ rời giữa PHẦN MẶT LỘ (đáy biển .. đáy mặt tại giữa) [chữ hoa, màu viền, độ dày viền (x cỡ font)]
        tabD: [null, [540, 156, 300, 76], [540, 156, 380, 76]], tabFace: [23, 192, 216],
        tabTextD: [null, [31, [104, 4, 2], 0.12], [31, [51, 3, 71], 0.085]],
        // bộ đếm vật sự kiện / vịt Derby như GỐC (ref_anh lan2/32: icon to + "x0" trắng, KHÔNG viên nền; anh 24/11 "slot ngô, chim
        // xanh bé quá"): giữa nút BACK và biển LEVEL, 2 dòng chồng quanh tâm dọc BACK. iw = rộng ô icon, ih = cao hộp alpha icon, row = khoảng 2 dòng,
        // cap = chữ hoa "xN", gap = khe icon -> chữ (chữ neo trái)
        // bộ đếm vật sự kiện / vịt: anh 24/11 "level dịch sang phải để 2 cái này to ra" (58 x 62 cap 32 -> 70 x 74 cap 40);
        // có bộ đếm thì biển LEVEL + thẻ Hard dời phải ctrDx
        // biển hẹp lại ctrPillW (không chỉ dời) để khe biển .. cài đặt còn chỗ cho bong bóng QC to
        // anh 24/11 màn 18 "chỗ đếm ngô hơi kích trần": cặp 2 dòng hạ dy dưới tâm BACK + khe dòng 76 -> đỉnh icon trên cách mép 28 px
        ctr: { iw: 70, ih: 74, row: 76, dy: 24, cap: 40, gap: 8 }, ctrDx: 34, ctrPillW: 390,
        // bong bóng QC ngoài bàn (BubbleItem, common game_rv_bubble_*: level 17, appear_time 30, time 6, limit 3 - QA_31_450 #4 đã
        // xác nhận): hiện khi 30 s liền KHÔNG bé nào vào hố (đồng hồ chỉ chạy lúc đang nhận chạm, về 0 mỗi lần có bé vào hố -
        // OnCatConsumed), không bấm thì tự ẩn sau 6 s, tối đa 3 lần HIỆN / lượt chơi, nhận thưởng 1 lần thì cả lượt không hiện nữa;
        // quà bốc mỗi lượt chơi: 80 % magnet / 20 % shrinker (RandomGetDropCatToolKind, < 80); wobble = nhịp lắc gọi (của mình) ;
        // map hole (ô khoá QC trong bàn): màn chính >= 17, đã xem >= 3 QC thưởng trọn đời, >= 1 lần kéo, đứng yên 10 s, 1 lần /
        // lượt, đã hiện thì lưu theo màn (chơi lại hiện từ đầu)
        // time 6 -> 10 s (anh 24/11 "giữ lâu hơn, giờ mất hơi nhanh"); nút trượt vào từ mép phải màn, hết giờ trượt ra
        rvb: { level: 17, after: 30, time: 10, limit: 3, magnet: 80, wobble: 2.4 }, mh: { level: 17, rv: 3, idle: 10, min: 2, max: 4, nodes: 120000, ms: 4000, tries: 3 },
        top: 168,                    // đáy khối HUD (bàn bắt đầu dưới đây; chuồng nhả trên được chìa lên tới đây)
        // ô kệ: rộng / cao 9-slice (mảng kem ô = ảnh - 60 px) theo mảng kem ô 1-2 mockup 211..214 x 192..193 (đo điểm ảnh
        // pix_blocks.game 23/11, bỏ huy hiệu)
        // thùng booster (24/11): hộp alpha kit booster_crate = thùng mockup 25..1054 x 1510..1774 dời lên 5 (đáy chạm dải đáy 141)
        // [tâm x, tâm y, rộng alpha]; ô giữ tương quan với thùng như mockup (1636,5 - 5)
        // anh 26/11 "khay đỡ booster mép trên nhìn như bị cắt": Codex vẽ lại khay (kit/gen/crate2/crate_a.png, thanh rào bo tròn, đầu
        // cột + búi rơm góc trọn) - hộp alpha cao hơn (0,310 / 0,256 bề rộng) mà thân ván giữ nguyên -> đáy hộp giữ 1768,5, tâm 1637 -> 1608,9
        shelf: [539.7, 1608.9, 1029], slots: [[263.5, 1631.5], [533.5, 1631.5], [808, 1631.5]], slot: [272.5, 252.5],
        // trong ô (gốc = tâm ô, y lên): icon [dx, dy, rộng], khoá, biển "Level N" [dx, dy, rộng, cao], huy hiệu đỏ, cao chữ hoa
        icon: { magnet: [1.5, 8, 165], claw: [0.5, 14, 138], shrinker: [0.5, 12, 150] }, lock: [-2, 32.5, 85.4],
        plaque: [1.5, -46.5, 230, 85.5], plaqueCap: 31.5, badge: [76.5, 79.5, 95.2], badgeCap: 39,
        // shelfTop = đáy hộp khung bàn: mép gỗ thấy được cao hơn đáy hộp ~10 px -> 1522 cho mép gỗ đè ~7 px lên thanh trên thùng
        // (đỉnh alpha 1505; đo điểm ảnh 24/11: 1510 còn hở dải cỏ 1500..1505)
        // khay vẽ lại 26/11: thanh rào giữa thấy được 1506 -> 1484,4 -> shelfTop 1522 -> 1500 (giữ crateVis 16, bàn không đè thanh rào)
        shelfTop: 1500, strip: 141, cmax: 205, side: 16, coopTop: 92,
        // mép trên THẤY ĐƯỢC của thùng booster (hàng rào + rơm) cao hơn shelfTop 16 px (đo ảnh dựng 1080 x 2160 / 2400) -> căn giữa
        // bàn theo mép này để khe trên / dưới bàn nhìn bằng nhau
        crateVis: 16,
        // chuồng nhả = HỐC thuộc khung bàn (anh chốt 23/11 bản 2: kit/gen/raw/coop_mock2.png; Elevator gốc ảnh 89 / 67 / 51): ô chuồng
        // vào mặt nạ dựng khung (HBArt.board extra) -> khung gỗ phình ôm đúng 1 ô, búi rơm 2 góc ngoài hốc, sàn hốc = sàn bàn. Trong hốc
        // (đv ô, tâm ô hốc): gà chờ TRỌN thân rộng chick ngồi trong ổ rơm (nest = [rộng ổ, đáy ổ dưới chân, ổ sau rộng / cao]), chân ở
        // feet[0] dưới tâm (hốc nhả lên / cạnh) hoặc feet[1] (hốc đỉnh - miệng ở đáy); con kế back = [lệch ngang ngược hướng nhả,
        // cao hơn [hốc đáy, hốc cạnh, hốc đỉnh] (hốc đáy ló rõ nửa đầu như mockup; hốc đỉnh thấp hơn cho khỏi trùm gỗ mép trên), cỡ, độ sáng];
        // hốc cạnh: 3 mũi tên giãn arrowSide[0], cả cụm nâng arrowSide[1] (khỏi đè búi đầu ổ rơm); 3 mũi tên ở miệng (cách tâm mouth, giãn arrowGap, rộng arrow; nằm SAU gà như Elevator gốc - đầu gà
        // to che mũi tên giữa); huy hiệu số rộng badge ở góc hốc phía
        // NGOÀI (bx, by); diềm mái đỏ vỏ sò ngoài mép NGOÀI hốc (val = [dài, cách mép ô, dày] - nằm DƯỚI khung, mép trong luồn
        // dưới gỗ); out = hốc chìa khỏi ô (khung + diềm) - phạm vi bàn
        coop: { chick: 0.7, feet: [0.42, 0.3], about: 0.02, back: [0.12, [0.28, 0.14, 0.2], 0.9, 205], nest: [1.0, 0.08, 0.8, 0.15],
                mouth: 0.47, arrowGap: 0.29, arrowSide: [0.25, 0.07], arrow: 0.15, badge: 0.34, bx: 0.33, by: 0.31, val: [1.8, 0.07, 0.41], out: 0.62 }
    },

    ctor: function (scene, level, opt) {
        this._super();
        opt = opt || {};
        this.scene = scene;
        this.level = level;
        this.opt = opt;
        var self = this, P = HBSave.get();
        var vs = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
        var vo = cc.director && cc.director.getVisibleOrigin ? cc.director.getVisibleOrigin() : cc.p(0, 0);
        this.K = vs.width / 1080;
        this.HH = vs.height / this.K;
        // TY: đỉnh vùng an toàn (HBArt.safeTop, tai thỏ / lỗ camera) - HUD đo từ TY, nền / lớp tối phủ trọn HH
        this.ST = HBArt.safeTop(this.HH); this.TY = this.HH - this.ST;
        HBArt.setStageScale(this.K);
        this.addChild(new cc.LayerColor(cc.color(120, 170, 90, 255), cc.winSize.width + 4, cc.winSize.height + 4), -1);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition(vo.x, vo.y);
        this.addChild(this.stage);
        this.pops = [];
        this.btns = [];
        this.state = 'intro';
        this.secs = 0;
        this.used = 0;                       // số booster đã dùng trong màn (DDA: chuẩn tb thay vì tnb)
        this.armed = null;
        this.fill = [];
        this.earlyTouch = true;               // HBUi.route: chạm mới lúc popup đang rút -> rút xong ngay, chạm về bàn (kéo được liền)
        this._busy = [];
        this._anim = 0;                      // số hoạt cảnh gà đang bay (thắng chờ hết)
        this._praiseT = 0;
        this._half = false;
        this._idle = 0;
        this._solver = null;
        this._deadShown = false;
        this._dirty = true;

        // Journey "Lantern Trail" (cụm 2): scene.startLevel(màn chính, {theme: 'journey', jn, lv, time, stars}) - bàn do HBJUi đưa
        // (journey_80.json), không DDA; HUD / kệ / bàn A3 (mockup kit/mock916_a3/mj_game), đồng hồ sao, thắng -> HBJUi.won
        this.J = this.opt.theme === 'journey';
        HBArt.setTheme(this.J ? 'journey' : 'main');
        var rec = this.J && this.opt.lv ? { lv: JSON.parse(JSON.stringify(this.opt.lv)), id: 'j' + (this.opt.jn | 0), looped: false, dda: null }
                                        : HBLevels.get(level, level >= HBTune.dda.start ? P.dda : null);
        if (!rec) { cc.log('HBBoard: khong co man ' + level); rec = HBLevels.get(1, null); }
        this.rec = rec;
        this.lv = rec.lv;
        this.diff = this.opt.trial || this.J ? 0 : Math.max(0, Math.min(2, this.lv.diff | 0));   // 1 Hard, 2 Super Hard
        if (this.J) this._jInit(P);
        // Duckling Derby + sự kiện thu thập (HBMeta đợt 2; chỉ màn chính, không màn thử / Journey): đổi màu màn cho vịt TRƯỚC khi
        // dựng lõi (derbyApply sửa bản sao lv), bé màu derbyColor vẽ bằng khung vịt (HBArt.setDuck); vật sự kiện gắn bé trên bàn
        var now = HBSave.now(), main = !this.opt.trial, q, ml = this.J ? Math.max(level, P.level | 0) : level;
        this.evTheme = null; this.evIdx = {}; this.duckC = -1; this.derby = false; this.got = { items: 0, ducks: 0 };
        if (main && HBMeta.derbyOn(P, now)) {
            this.derby = true;
            if (HBMeta.derbyLevelOn(P, ml, this.lv, now)) { HBMeta.derbyApply(this.lv); this.duckC = HBMeta.derbyColor(); }
        }
        HBArt.setDuck(this.duckC);
        HBBoard.cur = this;                  // màn mới dựng TRƯỚC khi màn cũ rời cây (HBController._swap): màn cũ không được xoá bảng vịt của màn mới
        if (main && HBMeta.eventOn(P, now)) {
            this.evTheme = HBMeta.eventTheme(P);
            var ei = HBMeta.eventItems(P, ml, this.lv, now);
            for (q = 0; q < ei.length; q++) this.evIdx[ei[q]] = 1;
        }
        if (this._pinataPrep) this._pinataPrep();       // đợt 3 (HBElem): Pinata từ màn 31
        this.B = HBCore.create(this.lv, { immediateDispenser: false, canProcessImmediate: function (d) { return self._dispFree(d); } });
        this.D = HBDrag.create(this.B);
        for (var i = 0; i < this.B.P; i++) this.fill.push(0);
        for (i = 0; i < this.B.D; i++) this._busy.push(0);

        this._layout();
        this._buildBg();
        this._buildHud();
        this._buildShelf();
        this._buildBoard();

        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { HBTouchPin.hold(t); return self._touch('began', t.getLocation(), t.getID()); },
            onTouchMoved: function (t) { HBTouchPin.hold(t); self._touch('moved', t.getLocation(), t.getID()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation(), t.getID()); },
            onTouchCancelled: function (t) { self._touch('ended', t.getLocation(), t.getID()); }
        }), this);
        this.scheduleUpdate();
    },

    onEnter: function () {
        this._super();
        var self = this;
        HBSound.music(true, 'game');
        this._intro();
        if (HBAds.bannerOn(this.level)) {                  // màn thử cũng có banner đáy như gốc (ảnh 57, 58)
            this._banner = HBAds.attachBanner(this, function (h) { self._onBanner(h); });
        }
    },

    onExit: function () {
        if (HBBoard.cur === this) { HBArt.setDuck(-1); HBBoard.cur = null; }
        if (this._banner) HBAds.detachBanner(this);
        if (this._flow) this._flow.stop();
        this._super();
    },

    // ================================================================ bố cục
    _layout: function () {
        var L = this.L, HH = this.HH, lv = this.lv, B = this.B;
        this.u = Math.max(0.62, Math.min(1, HH / 1920));
        var u = this.u;
        this._banH = HBAds.bannerOn(this.level) ? HBAds.bannerReserve() : 0;
        this.R = Math.max(L.strip, this._banH);
        this.topY = this.TY - L.top * u;                                    // đáy HUD (stage)
        this.shelfY = this.R + (1920 - L.strip - L.shelf[1]) * u;      // tâm kệ (stage), kệ đứng ngay trên dải đáy
        this.botY = this.R + (1920 - L.strip - L.shelfTop) * u;        // đỉnh kệ (stage)
        // phạm vi bàn theo ô: hộp sân + khung (0,42 ô) + chuồng nhả chìa ra (1,35 ô phía có máy)
        var minx = lv.w, maxx = -1, miny = lv.h, maxy = -1, x, y, d;
        for (y = 0; y < lv.h; y++) for (x = 0; x < lv.w; x++) if (B.floor[y * lv.w + x]) {
            minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
        }
        // khung gỗ chìa 0,42 ô quanh sân; chuồng nhả chìa ra phía có máy. Chuồng ĐỈNH (quay xuống) được nhô lên dải HUD giữa nút
        // BACK và cài đặt như mockup (đỉnh chuồng tới L.coopTop), còn khung bàn phải nằm dưới HUD.
        this.fb = { minx: minx, maxx: maxx, miny: miny, maxy: maxy };
        // hốc chuồng (ô ngoài sân, khung ôm quanh) chìa ra ngoài hộp sân: số ô cách mép sân + bề dày khung
        var ce = this._coopExt(), ex = { l: Math.max(0.42, ce.l), r: Math.max(0.42, ce.r), t: 0.42, b: Math.max(0.42, ce.b) }, coopT = ce.t;
        var cw = maxx - minx + 1 + ex.l + ex.r, chF = maxy - miny + 1 + ex.t + ex.b;
        // khung bàn nằm dưới đáy HUD - màn khó: dưới đáy thẻ Hard / Super Hard (thẻ hạ xuống cho lộ trọn mặt, TEST_MAY_V6 #4)
        var areaW = 1080 - 2 * L.side, areaH = this._hudBotY() - this.botY - 16, topC = this.TY - this._coopTopY() * u;
        var C = Math.min(areaW / cw, areaH / chF, L.cmax);
        if (coopT) C = Math.min(C, (topC - this.botY - 16) / (chF - ex.t + coopT));
        this.C = C;
        // bàn CĂN GIỮA dải [đỉnh thùng booster + 8, đáy HUD - 8], phần dư chia đều trên / dưới (anh 25/11 máy thật 18:9 màn 17: "bàn bị
        // dồn dưới chạm booster trong khi bên trên trống" - bỏ kiểu neo đáy trên thùng của 24/11; Journey / chuồng đáy vốn đã căn giữa)
        var bw = cw * C, bh = chF * C;
        var left = 540 - bw / 2, top = this._midBandY() + bh / 2;
        if (coopT) top -= Math.max(0, top - ex.t * C + coopT * C - topC);
        this.ox = left + (ex.l - minx) * C;
        this.oy = top - (ex.t - miny) * C;
        this.fb = { minx: minx, maxx: maxx, miny: miny, maxy: maxy };
    },
    /**
     * Đỉnh cho phép của chuồng ĐỈNH (px mockup y xuống): mặc định L.coopTop (mái nhô vào dải HUD giữa BACK và cài đặt như mockup);
     * màn chính có thẻ Hard / Super Hard dưới biển LEVEL hoặc bộ đếm bắp / vịt quanh tâm BACK -> mái phải nằm DƯỚI đáy các thứ đó
     * (+ 8): TEST_MAY_V4 #5 màn 20 mái chuồng chui dưới nhãn "Hard", vòng đếm vịt "x0" đè mái chuồng trái.
     */
    _coopTopY: function () {
        var L = this.L, y = L.coopTop;
        if (this.J) return y;
        var tb = this._tabBox();
        if (tb) y = Math.max(y, tb.bot + 8);
        var inm = this.evTheme ? (this.evTheme === 'corn' ? 'corn_cob_big' : this.evTheme + '_big') : '';
        var nr = (inm && HBArt.has('event', inm) ? 1 : 0) + (this.derby ? 1 : 0);
        if (nr) y = Math.max(y, L.back[1] + (nr - 1) * L.ctr.row * 0.5 + L.ctr.iw * 0.6 + 8);
        return y;
    },
    /**
     * Thẻ Hard / Super Hard (v8: thẻ trống + chữ rời) dưới biển LEVEL, đúng hộp mockup (mép trên nấp sau biển). Trả {cy (tâm hộp
     * alpha), bot (đáy hộp alpha), top, w, h, vis (mép trên PHẦN NHÌN THẤY = đáy biển)} px mockup y xuống.
     */
    _tabBox: function () {
        var L = this.L, D = this.diff;
        if (!D || !L.tabD[D]) return null;
        var TB = L.tabD[D], PL = L.pillD[D];
        return { cx: TB[0], cy: TB[1], w: TB[2], h: TB[3], top: TB[1] - TB[3] / 2, bot: TB[1] + TB[3] / 2,
                 vis: Math.max(TB[1] - TB[3] / 2, PL[1] + PL[3] / 2) };
    },
    /** Tâm dải trống cho bàn (stage): giữa đáy HUD và mép thấy được của thùng booster (L.crateVis) - khe trên / dưới bằng nhau. */
    _midBandY: function () {
        return (this.botY + (this.J ? 0 : this.L.crateVis * this.u) + this._hudBotY()) / 2;      // Journey: kệ sơn mài, giữa [kệ, HUD]
    },
    /** Đáy dải HUD (stage, y lên): đáy HUD hoặc đáy thẻ Hard / Super Hard nếu thấp hơn. */
    _hudBotY: function () {
        var tb = this._tabBox(), y = this.topY;
        if (tb) y = Math.min(y, this.TY - (tb.bot + 6) * this.u);
        return y;
    },
    /** Tâm ô (x, y) -> stage. */
    cellPos: function (x, y) { return cc.p(this.ox + (x + 0.5) * this.C, this.oy - (y + 0.5) * this.C); },
    /** Stage -> toạ độ ô liên tục (x phải, y xuống; số nguyên = góc trên-trái ô). */
    _toCell: function (sx, sy) { return { x: (sx - this.ox) / this.C, y: (this.oy - sy) / this.C }; },

    // ================================================================ dựng
    _buildBg: function () {
        // nền màn chơi kit đợt 5 (bg_game: trời + đồi + hàng rào, không khăn picnic); máy dài (>= 19:9) dùng bản 9:20 (dải giữa
        // = bg_game nguyên pixel, kit bg_game_tall.json: neo tâm, cắt đều trên dưới) - như nền sảnh
        var HH = this.HH, bn = HH / 1080 > 1.9 && HBArt.has('bg', 'bg_game_tall') ? 'bg_game_tall' : 'bg_game';
        var bg = HBArt.sprite('bg', bn), it = HBArt.info('bg', bn);
        if (it) {
            var k = Math.max(1080 / it.w, HH / it.h);
            bg.setScale(k);
            bg.setAnchorPoint(0.5, 0.5);
            bg.setPosition(540, HH / 2);
            if (it.h * k < HH - 1 && HBArt.has('bg', 'bg_game_ext')) {
                var ext = HBArt.band('bg', 'bg_game_ext', 1084, HH - it.h * k + 4);
                ext.setAnchorPoint(0.5, 0); ext.setPosition(540, 0);
                this.stage.addChild(ext, 0);
            }
        }
        this.stage.addChild(bg, 0);
        this._makeStrip();
    },
    /**
     * Dải đáy chỗ banner: KHÔNG vẽ (anh 23/11: nền màn phủ kín cả màn, banner nằm ĐÈ lên nền; chưa có / không có banner thì đáy
     * vẫn là tranh nền, không còn dải kem phẳng mockup). Bố cục vẫn chừa this.R (kệ đứng trên dải) - chỉ bỏ lớp màu.
     */
    _makeStrip: function () {
        if (this.strip) this.strip.removeFromParent(true);
        this.strip = null;
    },

    _buildHud: function () {
        if (this.J) { this._buildJHud(); return; }
        var L = this.L, u = this.u, HH = this.TY, self = this, st = this.stage;      // HUD dưới vùng an toàn (nền viền: this.HH)
        var bk = HBArt.ui('btn_back', L.back[2] * u);
        bk.setPosition(L.back[0] * u, HH - L.back[1] * u);
        st.addChild(bk, 40);
        this.btns.push({ node: bk, x: bk.getPositionX(), y: bk.getPositionY(), w: L.back[2] * u + 20, h: L.back[2] * u + 20, on: true,
                         cb: function () { self.onBack(); } });
        var se = HBArt.ui('btn_settings', L.settings[2] * u);
        se.setPosition(1080 - (1080 - L.settings[0]) * u, HH - L.settings[1] * u);
        st.addChild(se, 40);
        this.btns.push({ node: se, x: se.getPositionX(), y: se.getPositionY(), w: L.settings[2] * u + 20, h: L.settings[2] * u + 20,
                         on: true, cb: function () { HBPopups.settings(self, true); } });
        // biển LEVEL: màn khó / siêu khó đổi biển viền đỏ / tím + thẻ Hard / Super Hard + viền mờ quanh màn (mockup m_game_hard)
        var D = this.diff, pg = D ? 'hud' : 'ui', pn = D ? (D === 2 ? 'hud_level_pill_superhard' : 'hud_level_pill_hard') : 'pill_level';
        var PL = D ? L.pillD[D] : L.pill, hasC = this._ctrRows().length > 0, pdx = this._pdx = hasC ? L.ctrDx * u : 0;
        var pw = this._pw = (hasC ? Math.min(PL[2], L.ctrPillW) : PL[2]) * u;
        var pill = HBArt.atBox(HBArt.nineBox(pg, pn, pw, PL[3] * u, PL[4] * u, 90), 540 + (PL[0] - 540) * u + pdx, HH - PL[1] * u);
        pill._mk = 'game.pill_level';
        st.addChild(pill, 40);
        var title = HBText.LEVEL + ' ' + this.level;
        var pf = HBArt.faceOff(pg, pn, pill);
        this.lvLabel = HBArt.label(title, HBArt.capSize(L.pillCapD[D] * u), { w: pf.w * 0.9, mk: 'game.pill_level/t' });
        HBArt.onFace(this.lvLabel, pg, pn, pill);
        st.addChild(this.lvLabel, 41);
        this.hud = [bk, se, pill, this.lvLabel];
        if (this.opt.trial && HBArt.has('popup', 'tag_trial')) {
            // màn thử "Try It Early": thẻ popup/tag_trial treo dưới mép biển LEVEL (giữa)
            var tg = HBArt.spriteW('popup', 'tag_trial', 200 * u), ti = HBArt.info('popup', 'tag_trial');
            HBArt.atBBox(tg, 540 + pdx, HH - (PL[1] + PL[3] / 2) * u - (ti && ti.bbox ? (ti.bbox[3] - ti.bbox[1]) * tg._sy * 0.3 : 20 * u),
                         'popup', 'tag_trial');
            st.addChild(tg, 39);
            this.hud.push(tg);
        }
        if (D) {
            // thẻ trống 9-slice ngang (cao giữ tỉ lệ ảnh = cao mockup) + chữ rời GIỮA MẶT PHẦN NHÌN THẤY (dưới đáy biển LEVEL; mặt
            // art.json): TEST_MAY_V6 #4 / v8 - chữ mockup cao hơn tâm phần lộ 7 px, game canh theo phần lộ
            var tbx = this._tabBox(), tn = D === 2 ? 'tab_superhard' : 'tab_hard', ti = HBArt.info('lobby3', tn), TT = L.tabTextD[D];
            var tab = HBArt.atBox(HBJUi.nineH('lobby3', tn, tbx.w * u, tbx.h * u, Math.round(ti.w * 0.15), Math.round(ti.w * 0.15)),
                                  540 + (tbx.cx - 540) * u + pdx, HH - tbx.cy * u);
            tab._mk = 'game.tab';
            st.addChild(tab, 39);
            this.hud.push(tab);
            // đáy MẶT tại giữa tab (ảnh nguồn: mặt màu hàng 23..192 / 216, hộp alpha 5..210)
            var F = L.tabFace, fbot = tbx.top + (F[1] - 5) / (210 - 5) * tbx.h;
            var tl = HBArt.label(D === 2 ? HBText.SUPER_HARD : HBText.HARD, HBArt.capSize(TT[0] * u), { edge: TT[1], ow: TT[2],
                                 w: (tbx.w - 40) * u, mk: 'game.tab/t' });
            tl.setPosition(540 + (tbx.cx - 540) * u + pdx, HH - (tbx.vis + fbot) / 2 * u);
            st.addChild(tl, 39);
            this.hud.push(tl);
            var vn = D === 2 ? 'vignette_purple' : 'vignette_red';
            if (HBArt.has('hard', vn)) {
                var vg = HBArt.nine('hard', vn, 1084, this.HH + 4, 100);
                vg.setPosition(540, this.HH / 2);
                st.addChild(vg, 3);
                // kit MANIFEST: viền phát sáng nhấp nháy alpha 0,6 - 1 (repeatForever ngoài cùng)
                vg.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.9, 153).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.9, 255).easing(cc.easeSineInOut()))));
                this.vignette = vg;
            }
        }
        this._buildCounters();
        // CHỖ CHỪA đợt 2 (gốc từ màn 17, anh dặn 20/11): nút tròn booster + icon video NGAY DƯỚI nút cài đặt ("ngoài bàn": xem
        // QC nhận booster, không đụng bàn). Đợt 1 chỉ dựng nút rỗng ẩn + toạ độ; đợt 2 gắn hình + cb vào this.rvBtn.
        this.rvSlot = { x: se.getPositionX(), y: se.getPositionY() - 150 * u, w: L.settings[2] * u };
        this.rvBtn = { node: new cc.Node(), x: this.rvSlot.x, y: this.rvSlot.y, w: this.rvSlot.w + 20, h: this.rvSlot.w + 20,
                       on: false, cb: function () { self._bubbleTap(); } };
        this.rvBtn.node.setPosition(this.rvSlot.x, this.rvSlot.y);
        this.rvBtn.node.setVisible(false);
        st.addChild(this.rvBtn.node, 40);
        this.btns.push(this.rvBtn);
    },

    _buildShelf: function () {
        var L = this.L, u = this.u, st = this.stage, self = this, i;
        // kệ gỗ kit (booster_shelf) + ô vuông booster_slot đè lên (ô có sẵn trên kệ hơi dẹt - ghi chú kit), số đo m_game
        // màn thường: thùng gỗ kit booster_crate (hộp alpha rộng L.shelf[2], z 4 DƯỚI khung bàn 5); Journey: kệ sơn mài z 30
        var crate = !this.J && HBArt.has('ui', 'crate'), shelf;
        if (crate) {
            var ci = HBArt.info('ui', 'crate'), cb = ci.bbox || [0, 0, ci.w, ci.h];
            shelf = HBArt.ui('crate', ci.w * L.shelf[2] / (cb[2] - cb[0]) * u);
            HBArt.atBBox(shelf, 540 + ((L.shelf[0] || 540) - 540) * u, this.shelfY, 'ui', 'crate');
            shelf._crate = true;
        } else {
            shelf = HBArt.ui('shelf', L.shelf[2] * u);
            shelf.setPosition(540 + ((L.shelf[0] || 540) - 540) * u, this.shelfY);
        }
        st.addChild(shelf, crate ? 4 : 30);
        this.shelf = shelf;
        this.slots = [];
        for (i = 0; i < 3; i++) {
            var k = HBMeta.BOOSTERS[i], x = 540 + (L.slots[i][0] - 540) * u, y = this.shelfY + (L.shelf[1] - L.slots[i][1]) * u;
            var n = new cc.Node();
            n.setPosition(x, y);
            n._sx = n._sy = 1;
            st.addChild(n, 31);
            var sl = this.J ? HBArt.atBox(HBArt.nineBox('ui', 'slot', HBBoard.JL.slotW[i] * u, L.slot[1] * u, HBBoard.JL.slotK * u, 70), 0, 0)
                            : HBArt.nine('ui', 'slot', L.slot[0] * u, L.slot[1] * u, 70);
            if (this.J) sl._mk = 'jgame.slot' + i;
            n.addChild(sl, 0);
            var s = { k: k, node: n, x: x, y: y, w: L.slot[0] * u, h: L.slot[1] * u, on: true, kids: [],
                      vw: (this.J ? HBBoard.JL.slotW[i] : L.slot[0]) * u };
            s.cb = (function (s) { return function () { self._slotTap(s); }; })(s);
            this.slots.push(s);
            this.btns.push(s);
        }
        this._syncSlots();
    },

    /**
     * Tâm dọc (stage, y lên) chữ "Tap to Continue" (chữ hoa 34) của bóng thoại hướng dẫn, gốc ảnh 27 / 84: icon booster ở trên, chữ
     * ở dưới. TEST_MAY_V4 ⚪8: không đè icon + số booster; TEST_MAY_V6 ⚪11: không vắt ngang MÉP DƯỚI kệ (nửa trên gỗ, nửa dưới
     * dải kem). Dải kem giữa đáy kệ và mép trên banner đủ cao (máy không banner / banner thấp) -> chữ giữa dải kem; không thì chữ
     * nằm TRỌN trên kệ: đáy mực (gồm chân 'p' + viền) cách đáy hộp alpha kệ 6 px.
     */
    _tapContY: function () {
        var u = this.u, half = 32 * u, sb = this.R || 0, ban = this._banH || 0;
        if (this.shelf && this.shelf.getParent()) {
            var o = HBArt.bboxOff(this.shelf);
            if (o.h > 0) sb = this.shelf.getPositionY() + o.y - o.h / 2;
        }
        if (Math.min(sb, this.R || sb) - ban >= 2 * half + 12 * u) return (Math.min(sb, this.R || sb) + ban) / 2;
        return sb + half + 6 * u;
    },

    /**
     * Bộ đếm HUD như GỐC: icon TO (vật sự kiện = ảnh to của kỳ event/<chủ đề>_big ; vịt Derby = khung vịt 'stand') + "xN" trắng viền
     * nâu neo trái, không viên nền. Đặt giữa nút BACK và biển LEVEL; 2 dòng thì chồng quanh tâm dọc BACK.
     */
    _ctrRows: function () {
        var rows = [], inm = this.evTheme ? (this.evTheme === 'corn' ? 'corn_cob_big' : this.evTheme + '_big') : '';
        if (inm && HBArt.has('event', inm)) rows.push('item');
        if (this.derby) rows.push('duck');
        return rows;
    },
    _buildCounters: function () {
        var L = this.L, u = this.u, HH = this.TY, st = this.stage, rows = this._ctrRows(), i, C = L.ctr;
        this.ctr = {};
        var inm = this.evTheme ? (this.evTheme === 'corn' ? 'corn_cob_big' : this.evTheme + '_big') : '';
        if (!rows.length) return;
        var x0 = (L.back[0] + L.back[2] / 2) * u + 12, iw = C.iw * u, cy = HH - (L.back[1] + (rows.length > 1 ? C.dy : 0)) * u;
        for (i = 0; i < rows.length; i++) {
            var y = cy + (rows.length - 1) * C.row * u * (0.5 - i), icx = x0 + iw / 2, ic;
            // 2 icon CÙNG CAO hộp alpha (bắp đứng / vịt ngang: theo bề ngang thì vịt thấp hẳn)
            if (rows[i] === 'item') { ic = HBArt.spriteA('event', inm, 0, C.ih * u); HBArt.atBBox(ic, icx, y, 'event', inm); }
            else { ic = HBArt.spriteA('duck', 'stand', 0, C.ih * u); HBArt.atBBox(ic, icx, y, 'duck', 'stand'); }
            st.addChild(ic, 41);
            var lb = HBArt.label('x0', HBArt.capSize(C.cap * u), { ax: 0, edge: [62, 30, 8], mk: 'game.ctr_' + rows[i] + '/t' });
            lb.setPosition(x0 + iw + C.gap * u, y);
            st.addChild(lb, 42);
            this.hud.push(ic, lb);
            this.ctr[rows[i]] = { node: ic, label: lb, n: 0, at: cc.p(icx, y), w: iw * 1.6 };
        }
    },
    _ctrAdd: function (k) {
        var c = this.ctr && this.ctr[k];
        if (!c) return;
        c.n++;
        c.label.setText('x' + c.n);
        HBFx.punch(c.node, 1.12);
        if (c.node._duck) HBFx.punch(c.node._duck, 1.2);
        HBFx.burst(this.stage, c.at.x, c.at.y, { n: 6, names: ['sparkle'], r: c.w * 0.35, size: c.w * 0.16, z: 86 });
    },
    /** Vật sự kiện gắn bé (kit event/<chủ đề>_badge_on_chick): bé ÔM vật bên phải - rộng 0,5 thân, góc dưới phải (kit xem/corn_tren_ga). */
    _itemBadge: function (n) {
        var nm = this.evTheme + '_badge_on_chick';
        if (!n || !HBArt.has('event', nm)) return;
        var o = HBArt.bboxOff(n._sp), it = HBArt.info('event', nm), bb = it && it.bbox, w = o.w * 0.5;
        var s = HBArt.spriteW('event', nm, w * (bb ? it.w / (bb[2] - bb[0]) : 1));
        s.setPosition(o.x + o.w * 0.36, o.y - o.h * 0.12);
        n._body.addChild(s, 3);
        n._item = s;
    },
    /**
     * Vật sự kiện bay từ bé (stage px) lên bộ đếm, tới nơi thì +1. Tiếng (anh 25/11 "ngô bay lên khu đếm chưa có âm thanh"): bật lên
     * 'pinata_fly' như vịt Derby, tới bộ đếm 'pinata_collect'.
     */
    _flyItem: function (p) {
        var c = this.ctr && this.ctr.item, self = this;
        if (!c) return;
        var nm = this.evTheme + '_badge_on_chick', w = this.C * 0.5, s = HBArt.spriteW('event', nm, w), k = s._sx || 1;
        s.setPosition(p);
        this.stage.addChild(s, 85);
        HBSound.play('pinata_fly');
        var mid = cc.p((p.x + c.at.x) / 2 + 120, Math.max(p.y, c.at.y) + 160);
        s.runAction(cc.sequence(cc.scaleTo(0.12, k * 1.35).easing(cc.easeBackOut()),
            cc.spawn(cc.bezierTo(0.55, [p, mid, c.at]).easing(cc.easeSineIn()), cc.scaleTo(0.55, k * 0.9)),
            cc.callFunc(function () { HBSound.play('pinata_collect'); self._ctrAdd('item'); }),
            cc.spawn(cc.scaleTo(0.12, k * 1.3), cc.fadeOut(0.12)), cc.removeSelf(true)));
    },
    /**
     * Vịt Derby (khay vịt đầy, stage px; dl = trễ): vịt khung 'stand' bật lên (tiếng pinata_fly), bay cung lên bộ đếm vịt HUD,
     * tới nơi tiếng 'star' + đếm +1.
     */
    _flyDuck: function (p, dl) {
        var c = this.ctr && this.ctr.duck, self = this;
        if (!c) { this._ctrAdd('duck'); return; }
        var s = HBArt.spriteA('duck', 'stand', 0, this.C * 0.62), k = s.getScaleX();
        s.setPosition(p);
        this.stage.addChild(s, 85);
        var mid = cc.p((p.x + c.at.x) / 2 + 120, Math.max(p.y, c.at.y) + 160);
        s.setScale(0);
        s.runAction(cc.sequence(cc.delayTime(dl || 0), cc.callFunc(function () { HBSound.play('pinata_fly'); }),
            cc.scaleTo(0.16, k * 1.3).easing(cc.easeBackOut()), cc.delayTime(0.08),
            cc.spawn(cc.bezierTo(0.6, [p, mid, c.at]).easing(cc.easeSineIn()), cc.scaleTo(0.6, k * 0.9)),
            cc.callFunc(function () { HBSound.play('star'); self._ctrAdd('duck'); }),
            cc.spawn(cc.scaleTo(0.12, k * 1.3), cc.fadeOut(0.12)), cc.removeSelf(true)));
    },

    /** Tâm + cỡ (stage px) icon booster trong ô k (đích icon bay về từ popup Item Unlocked). */
    _slotIcon: function (k) {
        var i = HBMeta.BOOSTERS.indexOf(k), s = this.slots[i], ic = this.L.icon[k] || this.L.icon.claw, u = this.u;
        return s ? { x: s.x + ic[0] * u, y: s.y + ic[1] * u, w: ic[2] * u, s: s, i: i } : null;
    },
    /** Vẽ lại nội dung 3 ô booster theo hồ sơ (khoá + biển "Level N" / icon + huy hiệu đỏ số / dấu cộng). */
    _syncSlots: function () {
        var P = HBSave.get(), i, j;
        for (i = 0; i < this.slots.length; i++) {
            var s = this.slots[i], n = s.node, T = HBTune.boost[s.k], w = s.w, h = s.h, L = this.L, u = this.u;
            for (j = 0; j < s.kids.length; j++) s.kids[j].removeFromParent(true);
            s.kids = [];
            // z 0 phải là 0 (khung sáng 'slot_on' ruột kem ĐẶC dưới icon; trước `z || 1` đẩy khung lên trên icon -> ô cầm trông trống)
            var add = function (c, x, y, z) { c.setPosition(x, y); n.addChild(c, z === undefined ? 1 : z); s.kids.push(c); return c; };
            if (this._boHide && this._boHide[s.k] && !this.J) {
                // v8: chờ icon bay về (popup Item Unlocked) - ô trống
            } else if (!P.unlocked[s.k]) {
                add(HBArt.ui('ic_lock', L.lock[2] * u), L.lock[0] * u, L.lock[1] * u, 1);
                var pl = add(HBArt.band('ui', 'plaque', L.plaque[2] * u, L.plaque[3] * u), L.plaque[0] * u, L.plaque[1] * u, 2);
                pl._mk = 'game.plaque' + i;
                var pt = HBArt.label(HBText.Level + ' ' + T.unlock, HBArt.capSize(L.plaqueCap * u, true),
                                     { plain: true, w: HBArt.faceOff('ui', 'plaque', pl).w * 0.9, mk: 'game.plaque' + i + '/t' });
                add(HBArt.onFace(pt, 'ui', 'plaque', pl), pt.getPositionX(), pt.getPositionY(), 3);
            } else if (this.J) {
                this._jSlotIcons(s, i, P);
            } else {
                var ic = L.icon[s.k] || L.icon.claw;
                add(HBArt.ui('ic_' + s.k, ic[2] * u), ic[0] * u, ic[1] * u, 1);
                var cnt = P.boost[s.k] | 0, bx = L.badge[0] * u, by = L.badge[1] * u, bw = L.badge[2] * u;
                if (cnt > 0) {
                    var bd = add(HBArt.spriteW('badge', 'badge_count_red', bw), bx, by, 4);
                    bd._mk = 'game.badge' + i;
                    var bt = HBArt.label(String(cnt), HBArt.capSize(L.badgeCap * u), { edge: [110, 12, 12], mk: 'game.badge' + i + '/t' });
                    HBArt.onFace(bt, 'badge', 'badge_count_red', bd);
                    add(bt, bt.getPositionX(), bt.getPositionY(), 5);
                } else {
                    add(HBArt.spriteW('badge', 'badge_plus', bw), bx, by, 4);
                }
            }
            if (this.armed === s.k) {
                var ring = HBArt.nine('ui', 'slot_on', w * 1.125, h * 1.127, 80);
                add(ring, 0, 0, 0);
                ring.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.35, 120), cc.fadeTo(0.35, 255))));
            }
        }
    },

    _buildBoard: function () {
        var B = this.B, lv = this.lv, C = this.C, st = this.stage, i;
        var bn = HBArt.board(lv.w, lv.h, B.floor, B.wall, C, this._coopCells(), this._coopDirs());
        this._coopDeco(bn);
        bn.setPosition(this.ox, this.oy);
        st.addChild(bn, 5);
        this.boardNode = bn;
        // lớp chứa khay / gà / chuồng: cùng gốc với bàn
        this.layer = new cc.Node();
        this.layer.setPosition(this.ox, this.oy);
        st.addChild(this.layer, 10);
        this.trays = [];
        for (i = 0; i < B.P0; i++) this._makeTray(i);          // P0 = hố thật; P0..P-1 = thùng (màn 200+, lượt sau)
        // CHỖ CHỪA đợt 2: lớp vẽ ô booster QC TRÊN BÀN (búa + video chiếm ô trống, cản khay; lõi sẽ có
        // HBCore.spawnAdBlocks(cells) / clearAdBlocks() ở nhánh hopbox-gen). z 20: trên khay (10), dưới gà (30+).
        this.adLayer = new cc.Node();
        this.layer.addChild(this.adLayer, 20);
        this.cats = [];
        for (i = 0; i < B.C; i++) this.cats.push(B.cpin[i] && this._makePinata ? this._makePinata(B.cx[i], B.cy[i]) : this._makeChick(B.cc[i], B.cx[i], B.cy[i]));
        for (i = 0; i < B.C; i++) if (this.evIdx[i]) this._itemBadge(this.cats[i]);
        this.coops = [];
        for (i = 0; i < B.D; i++) this._makeCoop(i);
        if (this._elemBoard) this._elemBoard();          // đợt 3 (HBElem): chìa / sao gắn bé, nút buộc Combine
    },

    /** Gà đứng trên ô (x, y): thở + chớp + thỉnh thoảng nghiêng / nhún (HBAnim; chớp / đổi động tác hẹn giờ trong update). */
    _makeChick: function (color, x, y) {
        var C = this.C, n = HBAnim.makeChick(color, C * 0.92);
        n.setPosition((x + 0.5) * C, -(y + 1) * C + C * 0.08);
        this.layer.addChild(n, 30 + y);
        HBAnim.startIdle(n);
        n._cx = x; n._cy = y;
        return n;
    },

    /**
     * Diềm mái v2 theo demo coop_mock2 (anh 24/11 "mái ngói coop làm lại cho giống demo"; kit gen/cut_awning.py): dải 7 vỏ sò CONG
     * ôm đáy hốc, rộng 1,8 ô (demo 1,79) - ĐÈ lên 1/3 dưới thanh gỗ đáy hốc như demo (đai giữa ở 0,68 ô, mép ngoài gỗ 0,77), z 3 = trên gỗ, dưới búi rơm z 4, 2 đầu cong lên khuất sau góc gỗ / búi rơm.
     * L.coop.val [rộng ô, mép cell -> đỉnh hộp ảnh, dày hộp ảnh].
     * Diềm mái đỏ vỏ sò (kit coop2, Codex) ở mép NGOÀI mỗi hốc chuồng - phần của khung: thêm vào node khung bn (z 1: trên nền,
     * DƯỚI gỗ khung z 2-4 -> mép trong luồn dưới gỗ, 2 đầu khuất sau búi rơm góc). Hốc đáy: diềm dưới, tua rủ xuống; hốc đỉnh: diềm
     * trên, tua hướng lên; hốc trái / phải: diềm cạnh ngoài, tua hướng ra ngoài.
     */
    _coopDeco: function (bn) {
        var B = this.B, C = this.C, V = this.L.coop.val, d;
        if (!HBArt.has('coop2', 'coop_valance_down')) return;
        var NM = ['coop_valance_down', 'coop_valance_left', 'coop_valance_up', 'coop_valance_right'];
        // DÃY chuồng liền nhau cùng hướng (anh 25/11 soát Journey: 2 chuồng đáy sát nhau -> 2 diềm chồng chéo chữ X): cả dãy MỘT diềm
        // dài (Codex vẽ bản 2 / 3 / 4 hốc: coop_valance_<hướng>2 / 3 / 4 - cùng cỡ vỏ sò), tâm giữa dãy, dài n - 1 + V[0] ô
        var at = {}, w0 = this.lv.w, h0 = this.lv.h, runs = [], vf = {}, i2, st, ox = {};
        for (d = 0; d < B.D; d++) if (B.dt[d] !== 2) at[B.dx[d] + ',' + B.dy[d]] = d;
        // ô NGOÀI bàn: ô trống (không sân, không hốc) loang được tới mép lưới - lỗ kín trong lòng bàn không tính
        function emp(cx2, cy2) {
            return cx2 < 0 || cy2 < 0 || cx2 >= w0 || cy2 >= h0 || (B.floor[cy2 * w0 + cx2] !== 1 && at[cx2 + ',' + cy2] === undefined);
        }
        st = [];
        for (i2 = -1; i2 <= w0; i2++) { st.push([i2, -1]); st.push([i2, h0]); }
        for (i2 = 0; i2 < h0; i2++) { st.push([-1, i2]); st.push([w0, i2]); }
        while (st.length) {
            var cc2 = st.pop(), kk = cc2[0] + ',' + cc2[1];
            if (ox[kk] || cc2[0] < -1 || cc2[1] < -1 || cc2[0] > w0 || cc2[1] > h0 || !emp(cc2[0], cc2[1])) continue;
            ox[kk] = 1;
            st.push([cc2[0] + 1, cc2[1]], [cc2[0] - 1, cc2[1]], [cc2[0], cc2[1] + 1], [cc2[0], cc2[1] - 1]);
        }
        // diềm ở phía NGOÀI thật của hốc: sau lưng (ngược hướng nhả) nếu thông ra ngoài bàn; không thì 1 bên vuông góc (hốc ở khe mép
        // bàn nhả DỌC mép, Journey 42 / 70); không phía nào thông ra ngoài (chuồng giữa sân, vd Journey 38 / 62) -> không diềm.
        // vf = hướng nhả "tương đương" của diềm (diềm nằm phía ngược vf) - cùng quy ước NM / runs như hốc thường
        for (d = 0; d < B.D; d++) {
            if (B.dt[d] === 2) continue;
            for (i2 = 0; i2 < 3; i2++) {
                var od2 = (B.df[d] + [2, 1, 3][i2]) % 4, Dd = HBTune.DIRS[od2];
                if (ox[(B.dx[d] + Dd[0]) + ',' + (B.dy[d] + Dd[1])]) { vf[d] = (od2 + 2) % 4; break; }
            }
        }
        for (d = 0; d < B.D; d++) {
            if (B.dt[d] === 2 || vf[d] === undefined) continue;
            var f = vf[d], x = B.dx[d], y = B.dy[d], DX = HBTune.DIRS[f][0], DY = HBTune.DIRS[f][1];
            var ax = DY ? 1 : 0, ay = DY ? 0 : 1, pv = at[(x - ax) + ',' + (y - ay)];
            if (pv !== undefined && vf[pv] === f) continue;          // không phải đầu dãy
            var n = 1;
            while (at[(x + ax * n) + ',' + (y + ay * n)] !== undefined && vf[at[(x + ax * n) + ',' + (y + ay * n)]] === f) n++;
            var k0 = 0;
            while (k0 < n) {
                var m = n - k0 >= 4 && HBArt.has('coop2', (f === 0 || f === 2 ? NM[f] : (f === 1 ? 'coop_valance_down' : 'coop_valance_up')) + '4') ? 4 : (n - k0 === 4 ? 2 : Math.min(3, n - k0));
                runs.push([d, f, x + ax * k0, y + ay * k0, m, ax, ay, DX, DY]);
                k0 += m;
            }
        }
        for (var ri = 0; ri < runs.length; ri++) {
            var R = runs[ri], hz = R[1] === 0 || R[1] === 2, L = R[4] - 1 + V[0], nm, s, ii, th;
            // dãy >= 2 hốc cạnh (trái / phải): bản ngang xoay 90 độ thuận chiều kim đồng hồ (down -> trái, up -> phải; không lưu ảnh dọc)
            nm = R[4] > 1 ? (hz ? NM[R[1]] : (R[1] === 1 ? 'coop_valance_down' : 'coop_valance_up')) + R[4] : NM[R[1]];
            if (!HBArt.has('coop2', nm)) { nm = NM[R[1]]; L = V[0]; }
            ii = HBArt.info('coop2', nm);
            if (hz || nm === NM[R[1]]) {
                s = hz ? HBArt.spriteW('coop2', nm, L * C) : HBArt.spriteH('coop2', nm, L * C);
                th = ii ? (hz ? L * ii.h / ii.w : L * ii.w / ii.h) : V[2];
            } else {
                s = HBArt.spriteW('coop2', nm, L * C);
                s.setRotation(90);
                th = ii ? L * ii.h / ii.w : V[2];
            }
            // tâm diềm: giữa dãy, ra ngoài (ngược hướng nhả) 0,5 ô + V[1] + nửa bề dày (bề dày thật của bản đơn / đôi / ba / bốn)
            var o = 0.5 + V[1] + th / 2, mx = R[2] + R[5] * (R[4] - 1) / 2, my = R[3] + R[6] * (R[4] - 1) / 2;
            s.setPosition((mx + 0.5 - R[7] * o) * C, -(my + 0.5 - R[8] * o) * C);
            s._mk = 'coop' + R[0] + '.val';
            bn.addChild(s, 3);
        }
    },
    /** Ô hốc chuồng + ô silo (chỉ số ô lưới) - đưa vào mặt nạ dựng khung bàn: silo ĐỨNG TRÊN SÀN như vật dựng (25/11: ô silo là
     * lỗ có gờ / khe khung -> silo đè gờ, đè khung), khung bao như ô bàn. */
    _coopCells: function () {
        var B = this.B, w = this.lv.w, a = [], d;
        for (d = 0; d < B.D; d++) a.push(B.dy[d] * w + B.dx[d]);
        return a;
    },
    /** Hướng nhả của từng ô hốc ({chỉ số ô: B.df}) - HBArt.board dựng vách ngăn chuồng nằm trong khuyết (phía nhả để trống). */
    _coopDirs: function () {
        var B = this.B, w = this.lv.w, o = {}, d;
        for (d = 0; d < B.D; d++) if (B.dt[d] !== 2) o[B.dy[d] * w + B.dx[d]] = B.df[d];
        return o;
    },
    /** Hốc chuồng chìa khỏi hộp sân this.fb mỗi phía (ô, gồm khung + diềm mái L.coop.out; 0 = không chìa). */
    _coopExt: function () {
        var B = this.B, fb = this.fb, e = { l: 0, r: 0, t: 0, b: 0 }, d, FR = this.L.coop.out;
        for (d = 0; d < B.D; d++) {
            if (B.dt[d] === 2) continue;
            var x = B.dx[d], y = B.dy[d];
            if (x < fb.minx) e.l = Math.max(e.l, fb.minx - x + FR);
            if (x > fb.maxx) e.r = Math.max(e.r, x - fb.maxx + FR);
            if (y < fb.miny) e.t = Math.max(e.t, fb.miny - y + FR);
            if (y > fb.maxy) e.b = Math.max(e.b, y - fb.maxy + FR);
        }
        return e;
    },
    /**
     * Chuồng nhả d = HỐC thuộc khung bàn (khung + sàn dựng trong HBArt.board qua _coopCells): node ở tâm ô hốc; 3 mũi tên trắng nhỏ
     * ở miệng hốc chỉ vào bàn, gà chờ TRỌN thân + con kế phía sau (_syncCoop), huy hiệu xanh số còn lại ở góc hốc phía ngoài.
     */
    _makeCoop: function (d) {
        if (this.B.dt[d] === 2 && this._makeTower) { this._makeTower(d); return; }     // đợt 3: Tower 90 = silo trong bàn
        var B = this.B, C = this.C, f = B.df[d], x = B.dx[d], y = B.dy[d], K = this.L.coop, j;
        var DX = HBTune.DIRS[f][0], DY = HBTune.DIRS[f][1];
        var n = new cc.Node(), cx = (x + 0.5) * C, cy = -(y + 0.5) * C;
        n.setPosition(cx, cy);
        this.layer.addChild(n, 60);
        var door = new cc.Node();
        n.addChild(door, 1);
        // ổ rơm (kit coop2, Codex): nửa sau SAU gà, nửa trước TRƯỚC phần dưới thân gà chờ (không còn đường cắt ngang thân)
        var s0 = this._coopSlot({ tower: false, f: f, cw: C }, 0), nk = K.nest, nb = null, nf = null;
        if (HBArt.has('coop2', 'coop_nest_front')) {
            nf = HBArt.spriteW('coop2', 'coop_nest_front', nk[0] * C);
            nf.setAnchorPoint(0.5, 0);
            nf.setPosition(s0.x, s0.y - nk[1] * C);
            nf._mk = 'coop' + d + '.nest';
            door.addChild(nf, 5);
            nb = HBArt.spriteW('coop2', 'coop_nest_back', nk[0] * nk[2] * C);
            nb.setPosition(s0.x, s0.y + nk[3] * C);
            door.addChild(nb, -5);
        }
        var DIRN = ['up', 'right', 'down', 'left'], an = 'arrow_' + DIRN[f], ai = HBArt.info('dispenser', an), ab = ai && ai.bbox;
        var aw = K.arrow * C * (ab ? ai.w / (ab[2] - ab[0]) : 1), arrows = [];
        for (j = -1; j <= 1; j++) {
            var ar = HBArt.spriteW('dispenser', an, aw);
            ar.setPosition(DX * K.mouth * C + (DX ? 0 : j * K.arrowGap * C),
                -DY * K.mouth * C + (DY ? 0 : (j * K.arrowSide[0] + K.arrowSide[1]) * C));
            n.addChild(ar, 0);
            arrows.push(ar);
        }
        // huy hiệu: góc hốc phía NGOÀI (ngược miệng); hốc dọc (đỉnh / đáy) ở góc phải như mockup, hốc cạnh ở góc dưới
        var bx = DX ? -DX * K.bx : K.bx, by = DY ? DY * K.by : -K.by;
        // phía đặt huy hiệu có VÁCH NGĂN (ô bên cạnh là sân thật / chuồng cùng hướng - HBArt.frameV dựng vách trên mép chung): lật
        // sang phía kia; cả 2 phía có vách -> kéo vào cho mép huy hiệu cách tâm vách nửa bề dày vách (anh 25/11 soát: số đè vách)
        var self = this, w0 = this.lv.w;
        function divAt(cx2, cy2) {
            if (cx2 < 0 || cy2 < 0 || cx2 >= w0 || cy2 >= self.lv.h) return false;
            if (B.floor[cy2 * w0 + cx2] === 1) return true;
            for (var q2 = 0; q2 < B.D; q2++) if (B.dt[q2] !== 2 && B.dx[q2] === cx2 && B.dy[q2] === cy2 && B.df[q2] === f) return true;
            return false;
        }
        var px = DY ? 1 : 0, py = DY ? 0 : 1;      // phía huy hiệu: hốc dọc -> phải (+x), hốc cạnh -> dưới (+y lưới)
        var dPos = divAt(x + px, y + py), dNeg = divAt(x - px, y - py);
        if (dPos && !dNeg) { if (DY) bx = -bx; else by = -by; }
        else if (dPos && dNeg) {
            var lim = 0.5 - 0.1 - K.badge / 2;
            if (DY) bx = bx > 0 ? Math.min(bx, lim) : Math.max(bx, -lim); else by = by > 0 ? Math.min(by, lim) : Math.max(by, -lim);
        }
        // sau lưng hốc là ô sân (hốc ở khe mép nhả dọc mép, J42 / J70: có vách sau lưng) -> kéo huy hiệu khỏi vách đó
        if (divAt(x - DX, y - DY)) {
            var lim2 = 0.5 - 0.1 - K.badge / 2;
            if (DX) bx = bx > 0 ? Math.min(bx, lim2) : Math.max(bx, -lim2); else by = by > 0 ? Math.min(by, lim2) : Math.max(by, -lim2);
        }
        var bi = HBArt.info('badge', 'badge_count_darkgreen'), bb = bi && bi.bbox;
        var bd = HBArt.spriteW('badge', 'badge_count_darkgreen', K.badge * C * (bb ? bi.w / (bb[2] - bb[0]) : 1));
        bd.setPosition(bx * C, by * C);
        bd._mk = 'coop' + d;
        n.addChild(bd, 4);
        var lb = HBArt.label('0', HBArt.capSize(K.badge * C * 0.44), { edge: [10, 60, 20], mk: 'coop' + d + '/t' });
        HBArt.onFace(lb, 'badge', 'badge_count_darkgreen', bd);
        n.addChild(lb, 5);
        // from: chân gà chờ (toạ độ lớp bàn) - gà nhảy ra bắt đầu từ đúng chỗ gà đang đứng (HBAnim.eat)
        var c = { d: d, node: n, open: null, closed: null, door: door, arrows: arrows, nest: nf, badge: bd, label: lb, cw: C, chh: C, f: f,
                  peek: null, from: cc.p(cx + s0.x, cy + s0.y) };
        this.coops.push(c);
        this._syncCoop(d);
    },

    _syncCoop: function (d) {
        var B = this.B, c = this.coops[d], left = B.dLeft(d), k = B.dHead(d), j;
        if (c.open) c.open.setVisible(left > 0);
        if (c.closed) c.closed.setVisible(left <= 0);
        for (j = 0; c.arrows && j < c.arrows.length; j++) c.arrows[j].setOpacity(left > 0 ? 255 : 90);     // hốc hết gà: mũi tên mờ
        c.badge.setVisible(left > 0);
        c.label.setVisible(left > 0);
        c.label.setText(String(left));
        // anh 23/11: còn >= 2 con thì thấy 2 con GẦN NHẤT như máy nhả gốc (ảnh 89: con sắp ra ở cửa, con kế phía sau): con kế nhỏ
        // hơn, tối hơn, lệch NGƯỢC hướng nhả + lùi vào trong; một con nhảy ra thì con sau TIẾN lên chỗ trước, con thứ 3 lộ ra sau.
        // Màu theo đúng hàng đợi lõi (dq[d][đầu], dq[d][đầu + 1]); silo (tower) giữ 1 con.
        var c1 = left > 0 && k >= 0 ? B.dq[d][k].c : -1;
        var c2 = !c.tower && left > 1 && k >= 0 && B.dq[d][k + 1] ? B.dq[d][k + 1].c : -1;
        var promote = c.built && c.peek2 && c.peek2C === c1 && c1 >= 0;
        if (c.peek) { c.peek.removeFromParent(true); c.peek = null; }
        if (promote) {
            c.peek = c.peek2; c.peek2 = null;
            c.peek.setLocalZOrder(0);
            this._coopPeekAt(c, c.peek, 0, true);
        } else {
            if (c.peek2) { c.peek2.removeFromParent(true); c.peek2 = null; }
            if (c1 >= 0) {
                c.peek = this._coopPeek(c, c1, 0);
                if (c.built) HBAnim.peekUp(c.peek);      // gà kế tiếp nhô lên cửa khi tới lượt (lúc dựng bàn thì đứng sẵn)
            }
        }
        c.peekC = c1;
        if (c2 >= 0) {
            c.peek2 = this._coopPeek(c, c2, 1);
            if (c.built) { c.peek2.setOpacity(0); c.peek2.runAction(cc.sequence(cc.delayTime(0.12), cc.fadeIn(0.25))); }
        }
        c.peek2C = c2;
        c.built = true;
    },

    /**
     * Chỗ gà trong hốc (toạ độ node chuồng, chân gà): slot 0 = con sắp ra, TRỌN thân, chân dưới tâm hốc L.coop.feet ô, dịch about về
     * hướng nhả; slot 1 = con kế ngay phía sau - cao hơn back[1] ô (xa hơn), lệch back[0] ô ngược hướng nhả (hốc cạnh), nhỏ hơn,
     * tối hơn. Silo (tower) giữ cách cũ (gà ló cửa silo). Trả {x, y, k, t}.
     */
    _coopSlot: function (c, i) {
        if (c.tower) return { x: 0, y: -c.chh * 0.2, k: 1, t: 255 };
        var K = this.L.coop, C = c.cw, DX = HBTune.DIRS[c.f][0], DY = HBTune.DIRS[c.f][1];
        var fy = -(c.f === 2 ? K.feet[1] : K.feet[0]) * C;
        if (!i) return { x: DX * K.about * C, y: fy - DY * K.about * C, k: 1, t: 255 };
        var up = K.back[1][c.f === 0 ? 0 : (c.f === 2 ? 2 : 1)];
        return { x: -DX * K.back[0] * C, y: fy + up * C, k: K.back[2], t: K.back[3] };
    },
    /**
     * Gà trong hốc màu col ở slot i: khung stand TRỌN thân (anh 23/11: không còn đường cắt ngang thân); silo: nửa trên (cửa silo).
     * Nhãn coop<d>.ga<i> để đo pixel (do_coop.py).
     */
    _coopPeek: function (c, col, i) {
        var s;
        if (c.tower) {
            s = HBArt.chickA(col, 'stand', c.cw * 0.5 / HBAnim.CHICK_W);
            var it = HBArt.info(s._ag, s._an);
            if (it && it.bbox && s.setTextureRect) {
                var hh = Math.round(it.bbox[1] + (c.peekH || 0.634) * (it.bbox[3] - it.bbox[1]));
                s.setTextureRect(HBArt.rectOf(s._ag, s._an, 0, 0, it.w, hh));
                s.setAnchorPoint(0.5, 0);
            }
        } else {
            s = HBArt.chickA(col, 'stand', c.cw * this.L.coop.chick / HBAnim.CHICK_W);
            s._mk = 'coop' + c.d + '.ga' + i;
        }
        s._k0 = s._sx || s.getScaleX();
        s._peekC = col;
        c.door.addChild(s, i ? -1 : 0);
        this._coopPeekAt(c, s, i, false);
        return s;
    },
    /** Đặt / dời (anim) gà ló về slot i. */
    _coopPeekAt: function (c, s, i, anim) {
        var o = this._coopSlot(c, i), k = s._k0 * o.k;
        s._sx = s._sy = k;
        if (!anim) {
            s.setPosition(o.x, o.y); s.setScale(k); s.setColor(cc.color(o.t, o.t, o.t));
            return;
        }
        // dừng mọi action: gà sau còn đang fadeIn (lộ ra trễ 0,12 + 0,25 s) mà 2 lượt nhả sát nhau đẩy nó lên chỗ trước -> kẹt
        // trong suốt = "thang máy không thấy gà trước, chỉ thấy gà sau" (anh 24/11) -> trả đục 255
        s.stopAllActions();
        s.setOpacity(255);
        s.setVisible(true);
        s.runAction(cc.spawn(cc.moveTo(0.22, cc.p(o.x, o.y)).easing(cc.easeSineOut()),
            cc.sequence(cc.scaleTo(0.16, k * 1.06, k * 0.96).easing(cc.easeSineOut()), cc.scaleTo(0.12, k, k).easing(cc.easeBackOut())),
            cc.tintTo(0.22, o.t, o.t, o.t)));
    },

    // ================================================================ khay
    _syncTray: function (i) {
        var t = this.trays[i];
        if (!t || t.stone) return;
        var col = t.liners && t.liners.length ? this.B.ic[i] : this.B.pc[i];
        if (col !== t.bcol) this._trayBadge(i, col);
        // số đếm lùi lúc gà ĐÁP (cộng gà đã nuốt chưa đáp - HBAnim.inFlight); chỉ vẽ lại chữ TTF khi số đổi (hopbox-feel)
        var r = this.B.remaining(i) + HBAnim.inFlight(t, this.B.innerActive(i));
        if (t.liners && t.liners.length && !this.B.innerActive(i)) r = 0;       // lớp trong vừa đầy, chờ lột: ẩn số
        if (t.label._r !== r) { t.label._r = r; t.label.setText(String(r)); }
        t.badge.setVisible(r > 0);
        if (t.shadow) t.shadow.setVisible(r > 0);
        t.label.setVisible(r > 0);
    },
    _trayPos: function (i) { return cc.p(this.D.viewX(i) * this.C, -this.D.viewY(i) * this.C); },

    // ================================================================ intro / flow vào màn
    _intro: function () {
        var self = this, i;
        // bàn + khay rơi nhẹ vào, gà nảy so le (sảnh / bàn phải có nhịp)
        if (this.opt.slide) {
            this.stage.setPositionX(this.stage.getPositionX() + 1080 * this.K);
            this.stage.runAction(cc.moveBy(HBTune.fx.boardSwitch, cc.p(-1080 * this.K, 0)).easing(cc.easeSineOut()));
        } else {
            this.boardNode.setScale(0.9); this.boardNode.runAction(cc.scaleTo(0.35, 1).easing(cc.easeBackOut()));
            this.layer.setScale(0.9); this.layer.runAction(cc.scaleTo(0.35, 1).easing(cc.easeBackOut()));
        }
        for (i = 0; i < this.cats.length; i++) HBFx.popIn(this.cats[i], 0.15 + 0.012 * i, 0.4, 1);
        this.runAction(cc.sequence(cc.delayTime(this.opt.slide ? 0.5 : 0.45), cc.callFunc(function () { self._beforeLevel(); })));
    },

    _beforeLevel: function () {
        var self = this, P = HBSave.get();
        if (this.J) { this._jBefore(P); return; }
        var steps = HBFlow.beforeLevel(P, this.level, this.lv, this.opt), k;
        HBSave.flush();
        // v8: ô booster vừa mở để TRỐNG tới khi icon từ popup "Item Unlocked" bay về đáp (HBPopups.boosterUnlocked)
        this._boHide = {};
        for (k = 0; k < steps.length; k++) if (steps[k].t === 'booster') this._boHide[steps[k].k] = 1;
        this._syncSlots();
        var show = {
            hard: function (s, next) { self._hardIntro(s.diff, next); },
            booster: function (s, next) { HBPopups.boosterUnlocked(self, s.k, next); },
            element: function (s, next) { P.seen['el_' + s.k] = 1; HBSave.flush(); HBPopups.elementIntro(self, s.k, next); },
            drag: function (s, next) { self.state = 'play'; HBGuide.dragTutorial(self); next(); }
        };
        // bước meta (Welcome sự kiện / Derby, Well Done màn thử): HBPopMeta.levelShow(board) -> {bước: fn(s, next)}
        if (typeof HBPopMeta !== 'undefined' && HBPopMeta.levelShow) {
            var ms = HBPopMeta.levelShow(this) || {};
            for (k in ms) if (ms.hasOwnProperty(k) && !show[k]) show[k] = ms[k];
        }
        this._flow = HBFlow.run(steps, show, function () { self.state = 'play'; self._afterFlow(); }, this._log);
    },
    /** Hết bước vào màn: lần đầu có vật sự kiện trên bàn -> bóng thoại hướng dẫn (gốc màn 13 "Collect fluffy balls..."). */
    _afterFlow: function () {
        var P = HBSave.get(), any = false, k;
        if (this._mhOn() && P.seen['mh' + this.level]) this._mhForce = true;      // chơi lại màn đã hiện: hiện từ đầu (vẫn giải kiểm)
        if (this._pinataTip && this._pinataTip()) return;
        for (k in this.evIdx) if (this.evIdx.hasOwnProperty(k)) { any = true; break; }
        if (any && !P.seen.tip_items && HBText.EV && HBText.EV[this.evTheme]) {
            P.seen.tip_items = 1;
            HBSave.flush();
            HBGuide.itemsTip(this, HBText.EV[this.evTheme][2]);
            return;
        }
        if (this.guide && this.guide.bo) return;                // v8: đang hướng dẫn booster lần đầu - không câu mở màn đè bóng thoại
        this._startTip();           // gốc IsBlockedByOtherGuides: có hướng dẫn khác thì không có câu mở màn
    },
    /**
     * Tâm dọc dải chữ nhắc (HBUi.toast cao 130): khe trống LỚN hơn trong 2 khe [đáy HUD, đỉnh khung bàn + mái chuồng đỉnh] và
     * [đáy khung bàn + chuồng đáy, đỉnh kệ booster]; cả 2 khe < 100 thì dưới HUD như cũ (TEST_MAY_V4 ⚪3: "Tap a tray to fill
     * it!" ở topY - 60 che nửa 2 chuồng đỉnh màn 8).
     */
    _hintY: function () {
        var C = this.C, fb = this.fb, ce = this._coopExt(), ct = ce.t, cb = ce.b;
        var fTop = this.oy - (fb.miny - Math.max(0.42, ct)) * C, fBot = this.oy - (fb.maxy + 1 + Math.max(0.42, cb)) * C;
        // TEST_MAY_V6 ⚪6: khe trên tính từ đáy THẺ Hard / Super Hard (không phải đáy HUD) -> dải chữ không đè nhãn; khe vừa
        // dải chữ (cao 130 + 2 x 8) thì ưu tiên khe đó; không khe nào vừa thì đặt dải ĐÈ mép kệ booster (chỉ 2,6 s, không che
        // bàn / chuồng / nhãn)
        var hb = this._hudBotY(), gT = hb - fTop, gB = fBot - this.botY, need = 146;
        if (gT >= need || gB >= need) return (gT >= need && (gT >= gB || gB < need)) ? (hb + fTop) / 2 : (fBot + this.botY) / 2;
        return fBot - 73;
    },
    /**
     * Dải chữ nhắc lúc CẦM booster (anh 24/11 "text hướng dẫn đang bị đè, vẫn để phía trên bảng như cũ"): luôn TRÊN bàn - giữa khe
     * đáy HUD .. đỉnh bàn (gồm chuồng đỉnh); khe không vừa dải (130 + 2 x 8) thì dải phủ TRỌN biển LEVEL giữa HUD (tâm chữ HUD
     * mockup 74 px từ đỉnh; HUD đang bị lớp tối phủ) - không đè bàn / ô booster, không cắt ngang nửa biển.
     */
    _armHintY: function () {
        var C = this.C, fb = this.fb, ct = this._coopExt().t, fTop = this.oy - (fb.miny - Math.max(0.42, ct)) * C, hb = this._hudBotY();
        return hb - fTop >= 146 ? (hb + fTop) / 2 : this.TY - 74 * this.u;
    },
    /** Câu mở màn (HBFlow.startTip): dải kem chữ teal ở khe trống (_hintY), tự tắt sau 2,6 s. */
    _startTip: function () {
        if (!HBFlow.startTip || !HBText.START) return;
        var t = HBFlow.startTip(HBSave.get(), this.level, this.lv, this.opt), str = t ? HBText.START[t.k] : '';
        if (!str) return;
        HBSave.flush();
        if (this._log) this._log.push('tip:' + t.k);
        cc.log('HBTIP ' + this.level + ' ' + t.k + (t.k === 'start_1' ? ' ' + t.n : ''));
        this._tip = HBUi.toast(this, str.replace('{0}', t.n), this._hintY(), 2.6, 85);
    },
    /**
     * Màn KHÓ / SIÊU KHÓ (gốc lan2/19: con trùm to giữa bàn + chữ HARD, viền đỏ): cáo đỏ / cáo đêm (kit fox) đi vào giữa bàn,
     * tới nơi cau mày + chữ title_hard / title_super_hard bật lên đè ngang bụng, giữ 1,3 s rồi cáo đi tiếp ra mép phải, chữ mờ.
     */
    _hardIntro: function (diff, next) {
        var st = this.stage, v = diff === 2 ? 'night' : 'red';
        if (!HBArt.animMeta('fox')) { next(); return; }
        var midY = (this.topY + this.botY) / 2, fh = Math.min(560, (this.topY - this.botY) * 0.5);
        var ks = fh / 880, foot = midY - fh * 0.42;
        // nền tối nhẹ dưới cáo + chữ HARD / SUPER HARD (anh 24/11), mờ dần cùng lúc cáo đi
        var dm = new cc.LayerColor(cc.color(20, 14, 6, 255), 1084, this.HH + 4);
        dm.setPosition(-2, -2);
        dm.setOpacity(0);
        dm._mk = 'game.hardDim';
        st.addChild(dm, 89);
        dm.runAction(cc.sequence(cc.fadeTo(0.25, 120), cc.delayTime(HBAnim.P.fox.slide + 1.75 - 0.25), cc.fadeOut(0.45), cc.removeSelf(true)));
        var f = HBAnim.foxIn(st, v, 540, foot, ks, -260, 90);
        HBSound.play('fox');
        var tn = diff === 2 ? 'title_super_hard' : 'title_hard', ti = HBArt.info('popup', tn), tw = Math.min(900, fh * (diff === 2 ? 1.5 : 1.05));
        var t = HBArt.spriteW('popup', tn, tw * (ti && ti.bbox ? ti.w / (ti.bbox[2] - ti.bbox[0]) : 1)), tk = t._sx || 1;
        HBArt.atBBox(t, 540, foot + fh * 0.22, 'popup', tn);
        t.setScale(0.01);
        st.addChild(t, 91);
        var shake = cc.sequence(cc.moveBy(0.05, cc.p(8, 0)), cc.moveBy(0.1, cc.p(-16, 0)), cc.moveBy(0.05, cc.p(8, 0)));
        t.runAction(cc.sequence(cc.delayTime(HBAnim.P.fox.slide), cc.callFunc(function () { HBAnim.foxFrown(f); HBSound.vibrate(40); }),
            cc.scaleTo(0.28, tk).easing(cc.easeBackOut()), shake, cc.delayTime(1.3),
            cc.spawn(cc.scaleTo(0.25, tk * 1.15), cc.fadeOut(0.25)), cc.removeSelf(true)));
        f.runAction(cc.sequence(cc.delayTime(HBAnim.P.fox.slide + 1.75), cc.callFunc(function () { f.stopActionByTag(77); }),
            cc.spawn(cc.moveBy(0.45, cc.p(820, 0)).easing(cc.easeSineIn()), cc.fadeOut(0.45)),
            cc.callFunc(function () { next(); }), cc.removeSelf(true)));
        if (this.vignette) this.vignette.runAction(cc.sequence(cc.delayTime(HBAnim.P.fox.slide), cc.fadeTo(0.1, 255), cc.blink(0.6, 3)));
    },

    // ================================================================ chạm
    _touch: function (phase, loc, id) {
        var p = this.stage.convertToNodeSpace(loc), x = p.x, y = p.y;
        if (HBUi.route(this, phase, x, y)) {
            if (phase === 'began') this._endDrag();
            else if (id === this._touchId) {
                // popup bật lên GIỮA lúc đang chạm (kéo khay / giữ nút): thả khay ngay, nhả tay thì xoá _touchId (chạm sau đổi id vẫn nhận)
                this._endDrag();
                if (phase === 'ended') {
                    this._touchId = null;
                    if (this._down) { this._down.node.runAction(cc.scaleTo(0.1, this._down.node._sx || 1, this._down.node._sy || 1)); this._down = null; }
                }
            }
            return true;
        }
        if (phase === 'began') {
            var early = this._early;          // chạm này vừa cho popup rút xong sớm (HBUi.route): chỉ kéo khay, không bấm nút
            this._early = false;
            if (this._touchId !== undefined && this._touchId !== null && this._touchId !== id) return false;
            this._touchId = id;
            var b = HBUi.hitList(this.btns, x, y);
            if (b) {
                if (early) return true;
                this._down = b; b.node.runAction(cc.scaleTo(0.06, (b.node._sx || 1) * 0.92, (b.node._sy || 1) * 0.92)); return true;
            }
            if (this.state !== 'play') return true;
            if (HBAnim.toolBusy(this)) return true;          // hoạt cảnh booster đang chạy: khoá kéo / dùng tiếp ĐÚNG thời lượng đó
            var c = this._toCell(x, y), pi = this._pick(c.x, c.y), cn = this.B.cell(Math.floor(c.x), Math.floor(c.y));
            if (cn >= 0 && this.B.adBlock[cn]) { this._mapHoleTap(); return true; }
            if (this.armed) { this._useArmed(pi, c); return true; }
            if (pi >= 0 && this.D.begin(pi, c.x, c.y)) {
                this._dragPi = pi;
                this._ptr = c;
                this._drags = (this._drags | 0) + 1;
                this.trays[pi].node.setLocalZOrder(25);
                HBSound.play('drag');
                if (this.guide) HBGuide.touched(this);
                this._dirty = true;
            }
            return true;
        }
        if (id !== this._touchId) return true;
        if (phase === 'moved') {
            if (this._dragPi !== undefined && this._dragPi !== null) this._ptr = this._toCell(x, y);
            return true;
        }
        if (phase === 'ended') {
            this._touchId = null;
            if (this._down) {
                var d = this._down;
                this._down = null;
                d.node.runAction(cc.scaleTo(0.1, d.node._sx || 1, d.node._sy || 1).easing(cc.easeBackOut()));
                if (HBUi.hitList([d], x, y) === d) { HBSound.play('button'); d.cb(); }
                return true;
            }
            this._endDrag();
        }
        return true;
    },
    _endDrag: function () {
        if (this._dragPi === undefined || this._dragPi === null) return;
        var pi = this._dragPi;
        this._dragPi = null;
        this._bumpOn = false;
        if (this.D.isDragging()) this.D.end();
        this._drain();
        if (this.trays[pi] && !this.B.rem[pi]) this.trays[pi].node.setLocalZOrder(10);
    },
    /** Khay dưới điểm (x, y ô liên tục): đúng ô, không có thì ô gần nhất trong 0,45 ô. */
    _pick: function (fx, fy) {
        var B = this.B, cx = Math.floor(fx), cy = Math.floor(fy), pi = B.pieceAtCell(cx, cy);
        if (pi >= 0 && !B.rem[pi]) return pi;
        var best = -1, bd = 0.45 * 0.45, dx, dy;
        for (dy = -1; dy <= 1; dy++) for (dx = -1; dx <= 1; dx++) {
            var q = B.pieceAtCell(cx + dx, cy + dy);
            if (q < 0 || B.rem[q]) continue;
            var nx = Math.max(cx + dx, Math.min(fx, cx + dx + 1)), ny = Math.max(cy + dy, Math.min(fy, cy + dy + 1));
            var dd = (nx - fx) * (nx - fx) + (ny - fy) * (ny - fy);
            if (dd < bd) { bd = dd; best = q; }
        }
        return best;
    },

    // ================================================================ vòng khung
    update: function (dt) {
        if (dt > 0.1) dt = 0.1;
        var B = this.B, D = this.D, i;
        if (this.state === 'play' && !this.pops.length) {
            // Journey: đồng hồ chỉ chạy từ lần KÉO khay đầu tiên (anh 24/11 "đồng hồ chỉ đếm khi có sự di chuyển đầu tiên")
            if (this.J && !this._jGo && D.isDragging()) this._jGo = true;
            if (!this.J || this._jGo) this.secs += dt;
            if (this.J) this._jTick(dt);
            // "thời gian nghĩ" = từ lần kéo / dùng booster cuối (đợt 2: nhắc booster 40 s / 20 s, bong bóng QC từ màn 17)
            this.think = (this.D.isDragging() ? 0 : (this.think || 0) + dt);
        }
        if (this._dragPi !== undefined && this._dragPi !== null && D.isDragging() && this._ptr) {
            D.move(this._ptr.x, this._ptr.y, dt);
            var hitW = !!(D.normals && D.normals.length);
            if (hitW && !this._bumpOn) HBSound.play('bump');
            this._bumpOn = hitW;
            this._drain();
            if (!D.isDragging()) this._endDrag();
            else this._pushCheck();
        }
        HBAnim.tick(this.cats, dt, this.C, this.state === 'play' && !this.pops.length ? this.think : 0);
        D.update(dt);
        // vào màn: khay ĐỨNG SẴN trước miệng chuồng cũng nhận (anh 24/11 màn 14: khay đỏ trước chuồng đỏ không hút - lõi chỉ gom sau
        // khi khay di chuyển); chờ hết popup mở màn rồi mới nhả
        if (!this._dispInit && this.state === 'play' && !this.pops.length && !this._anim) {
            this._dispInit = true;
            for (i = 0; i < B.D; i++) B.enqueueBestAdjacent(i);
        }
        // máy nhả: rút bé kế tiếp khi hoạt cảnh chuồng xong
        if (B.pending.length) {
            var self = this;
            if (B.processPending(function (d) { return self._dispFree(d); })) this._drain();
        }
        for (i = 0; i < B.P; i++) {
            var t = this.trays[i];
            if (!t || t.gone) continue;
            t.node.setPosition(this._trayPos(i));
        }
        HBAnim.feelTick(this, dt);          // gà chờ / bật / bay / đáp theo vị trí khay VỪA đặt (hopbox-feel)
        if (this.clips && this.clips.length) this._syncClips();
        this._deadTick(dt);
        this._bubbleTick(dt);
        this._mapHoleTick();
        this._praiseT = Math.max(0, this._praiseT - dt);
    },
    _dispFree: function (d) { return Date.now() >= (this._busy[d] || 0); },
    /** Khay đang kéo bị chặn (độ lệch đàn hồi của HBDrag, chỉ đọc): gà khác màu ở ô chắn trước mặt rung "ngạc nhiên". */
    _pushCheck: function () {
        var D = this.D, B = this.B, i = D.active, ex = D.elX || 0, ey = D.elY || 0, th = HBAnim.P.surprise.push;
        if (i === undefined || i === null || i < 0 || (Math.abs(ex) < th && Math.abs(ey) < th)) return;
        var sx = 0, sy = 0, cells = B.cells[i], k, c, own = {}, tx, ty;
        if (Math.abs(ex) >= Math.abs(ey)) sx = ex > 0 ? 1 : -1; else sy = ey > 0 ? 1 : -1;
        for (k = 0; k < cells.length; k++) own[(B.px[i] + cells[k][0]) + ',' + (B.py[i] + cells[k][1])] = 1;
        for (k = 0; k < cells.length; k++) {
            tx = B.px[i] + cells[k][0] + sx; ty = B.py[i] + cells[k][1] + sy;
            if (own[tx + ',' + ty]) continue;
            for (c = 0; c < this.cats.length; c++) {
                var cn = this.cats[c];
                if (cn && cn._cx === tx && cn._cy === ty) HBAnim.surprised(cn, this.C);
            }
        }
    },

    // ================================================================ sự kiện lõi -> hình
    _drain: function () {
        var ev = this.B.drain(), i, e, eats = 0;
        for (i = 0; i < ev.length; i++) {
            e = ev[i];
            if (e.t === 'move') { this._dirty = true; this._idle = 0; }
            else if (e.t === 'eat') { this._onEat(e); eats++; }
            else if (e.t === 'done') this._onDone(e);
            else if (e.t === 'innerDone') this._onInnerDone(e);
            else if (e.t === 'colorDone') this._onColorDone(e);
            else if (e.t === 'win') this._onWin();
            else if (this._elemEvent) this._elemEvent(e);   // đợt 3: key / ice / pinata / unbind
        }
        if (eats) { this._dirty = true; this._bubbleEat(); }
        return ev.length;
    },

    /**
     * Bé vào khay (nhánh hopbox-feel 23/11): HBAnim.eat - gà nén tại chỗ, CHỜ miệng ngăn tới (trên màn hình) rồi bật cung thấp vào
     * ngăn đang đè lên nó, đáp đúng dáng ngồi (HBBoard.nestPose nếu có), bụi / sao từ hồ sprite, "pop" chuỗi; số khay đếm lùi lúc
     * đáp; chuồng nhả con kế sau 0,16 s. Vật sự kiện / vịt Derby / chuồng / lớp trong (_peel) gọi lại các hàm của bàn này.
     * _syncTray gọi gộp 1 lần / khung trong HBAnim.feelTick (1 bước nuốt 8 con = 1 lần vẽ chữ, không 8).
     */
    _onEat: function (e) {
        if (!this.trays[e.p]) return;
        HBAnim.eat(this, e);
        this._halfway();
    },

    /** Lớp trong của khay 2 lớp đầy: chờ con cuối của lớp trong đáp rồi lột (lót + gà lớp trong bay lên, mờ), huy hiệu đổi màu ngoài. */
    _onInnerDone: function (e) {
        var t = this.trays[e.p];
        if (!t) return;
        t.idone = true;
        this._peel(e.p);
    },
    _peel: function (i) {
        var t = this.trays[i], C = this.C, k;
        if (!t || !t.idone || t.ipend > 0 || t.peeled) return;
        t.peeled = true;
        var list = (t.liners || []).concat(t.iseats), L2 = HBBoard.LAYER;
        // khay ngoài (dựng grow): mảnh trượt về chỗ thường sau khi khay trong bay đi
        if (t.liners && t.liners.length && t.liners[0]._inner) {
            var tn = t.node;
            tn.runAction(cc.sequence(cc.delayTime(0.18 + L2.peel * 0.6), cc.callFunc(function () { HBArt.trayFit(tn, L2.fit); })));
        }
        for (k = 0; k < list.length; k++) {
            var n = HBBoard.nestNode(list[k]);           // gà lớp trong nằm trong ổ lót: bay / mờ cả clip (khuôn + gà)
            n.runAction(cc.sequence(cc.delayTime(0.18 + 0.04 * k), cc.spawn(cc.moveBy(0.32, cc.p(0, C * 0.6)).easing(cc.easeSineIn()),
                cc.scaleTo(0.32, (n._sx || n.getScaleX()) * 1.15), cc.fadeOut(0.32)), cc.removeSelf(true)));
        }
        t.liners = []; t.iseats = [];
        for (k = 0; k < t.cups.length; k++) {
            var cu = t.cups[k];
            HBFx.burst(t.node, cu.x, cu.y, { n: 4, names: ['sparkle', 'feather'], r: C * 0.6, size: C * 0.28, z: 9 });
        }
        HBSound.play('layer');
        this._syncTray(i);
    },

    /**
     * Khay đầy (lõi đã gỡ, nhánh hopbox-feel): khay trôi nốt vào ô của nó (HBDrag), chờ con cuối đáp rồi loé + sao + phồng + bay
     * đi (~0,35 s, HBAnim.trayDone) - không đứng khựng giữa đường, không chặn lượt kéo kế. Khen theo diện tích lúc bay (_praise).
     */
    _onDone: function (e) {
        var t = this.trays[e.p];
        if (!t) return;
        HBAnim.trayDone(this, t, e);
        this._dirty = true;
    },

    _onColorDone: function (e) {
        if (this.level < 5) return;
        this._float(HBText.COLOR_DONE, 58, this.oy - this.C * 0.5);
        HBSound.play('color_done');
    },
    _praise: function (area) {
        if (this.level < 6 || this._praiseT > 0 || area < HBTune.rules.motivateArea) return;
        this._praiseT = HBTune.rules.motivateCooldown;
        // ảnh chữ khen kit Codex (HBAnim.praise: bật nảy + nghiêng + sao, bay lên mờ ~0,8 s); thiếu ảnh thì chữ TTF
        HBAnim.praise(this, area >= HBTune.rules.motivateAmazingArea ? 2 : (area >= 3 ? 1 : 0));
        HBSound.play('praise');
    },
    _halfway: function () {
        if (this._half || this.level < HBTune.rules.halfwayFromLevel) return;
        if (this.B.eaten * 2 < this.B.totalCats) return;
        this._half = true;
        this._float(HBText.HALFWAY, 64, (this.topY + this.botY) / 2 + 80);
        HBSound.play('color_done');
    },
    /** Chữ nổi bay lên rồi mờ (khen / 50% / Color Complete) - không làm mờ chữ khác (luật "chữ bay qua không phải lỗi"). */
    _float: function (str, size, y) {
        var lb = HBArt.label(str, size);
        lb.setPosition(540, y);
        this.stage.addChild(lb, 80);
        lb.setScale(0.3);
        lb.runAction(cc.sequence(cc.scaleTo(0.25, 1).easing(cc.easeBackOut()), cc.delayTime(0.55),
            cc.spawn(cc.moveBy(0.4, cc.p(0, 60)), cc.fadeOut(0.4)), cc.removeSelf(true)));
    },

    // ================================================================ thắng
    _onWin: function () {
        if (this.state === 'won') return;
        this.state = 'won';
        this._endDrag();
        this.armed = null;
        var self = this, wait = HBAnim.winWait(this);    // con cuối bật + đáp + khay bay đi / booster xong (hopbox-feel; cũ ~1,13 s)
        HBGuide.clear(this);
        if (this._pinataWin) this._pinataWin();
        this.runAction(cc.sequence(cc.delayTime(wait), cc.callFunc(function () { self._win(); })));
    },
    _win: function () {
        var self = this, P = HBSave.get();
        if (this.opt.trial) { this.scene.afterTrial(this); return; }
        if (this.J) { this._jWin(); return; }
        HBSound.play('win');
        cc.log('HBWIN level ' + this.level + ' secs ' + Math.round(this.secs) + ' used ' + this.used);
        if (this.level >= HBTune.dda.start) HBDda.record(P.dda, this.lv, this.secs, this.used > 0, this.rec.looped);
        var res = HBMeta.onWin(P, { level: this.level, secs: this.secs, eaten: this.B.eaten, diff: this.lv.diff | 0, intro: !!this.lv.intro,
                                    items: this.got.items, ducks: this.got.ducks, pinata: this.B.pinataGot | 0 });
        HBSave.flush();
        var steps = HBFlow.afterWin(P, res, { interStart: HBAds.cfg().interStartLevel });
        this._winSteps = steps;
        if (this._log) this._log.push('win:' + this.level);
        this._flow = HBFlow.run(steps, HBPopups.winShow(this, res), null, this._log);
    },

    // ================================================================ bong bóng QC ngoài bàn (từ màn 17)
    _bubbleOn: function () { return this.level >= this.L.rvb.level && this.opt.theme !== 'journey' && HBArt.has('element', 'btn_ad_magnet'); },
    _bubbleTick: function (dt) {
        var R = this.L.rvb, b = this.rvBtn;
        if (!this._bubbleOn() || this.state !== 'play' || this.pops.length || this._bubGot || this._bubBusy) return;
        if (b.on) {                                               // đang hiện: không bấm thì tự ẩn sau R.time giây
            this._bubLive = (this._bubLive || 0) + dt;
            if (this._bubLive >= R.time) { this._bubbleHide(); this._bubT = 0; }
            return;
        }
        if ((this._bubN | 0) >= R.limit) return;
        this._bubT = (this._bubT || 0) + dt;
        if (this._bubT < R.after) return;
        this._bubT = 0;
        this._bubN = (this._bubN | 0) + 1;                        // đếm lần HIỆN (AddShowCount)
        this._bubbleShow();
    },
    /** Có bé vào hố: đồng hồ bong bóng về 0 (BubbleItem.OnCatConsumed). */
    _bubbleEat: function () { this._bubT = 0; },
    /** Quà của lượt chơi này (bốc 1 lần / board): 80 % magnet, 20 % shrinker; kit chưa có nút shrinker thì magnet (CAN_THEM). */
    _bubbleKind: function () {
        if (!this._bubK) {
            var sh = Math.floor(Math.random() * 100) >= this.L.rvb.magnet;
            this._bubK = sh && HBArt.has('element', 'btn_ad_shrinker') ? 'shrinker' : 'magnet';
        }
        return this._bubK;
    },
    /** Nút tròn quà + video (kit element/btn_ad_magnet | btn_ad_shrinker) ngay dưới nút cài đặt: nảy vào, lắc gọi, 6 s tự ẩn. */
    _bubbleShow: function () {
        // anh 24/11 "icon to hơn, có sáng nhẹ bên dưới thu hút người chơi": nút 1,4 x nút cài đặt (trước 1,05) + đĩa sáng phập phồng
        var b = this.rvBtn, n = b.node, w = this.rvSlot.w * 1.4, L = this.L, u = this.u;
        // chỗ: NGAY DƯỚI nút cài đặt (anh 20/11, "ngoài bàn"); khung bàn lên cao tới đó (bàn to) thì dời sang TRÁI nút cài đặt,
        // trong dải HUD giữa biển LEVEL và nút cài đặt - vẫn ngoài bàn, không đè ô / gà
        var frameTop = this.oy - this.fb.miny * this.C + this.C * 0.42, PL = this.diff ? L.pillD[this.diff] : L.pill;
        if (this.rvSlot.y - w / 2 < frameTop + 6) {
            var x0 = 540 + (this._pdx || 0) + (this._pw || PL[2] * u) / 2, x1 = this.rvSlot.x - L.settings[2] * u / 2;
            w = Math.min(w, x1 - x0 - 8);
            b.x = (x0 + x1) / 2; b.y = this.TY - L.settings[1] * u;
        } else { b.x = Math.min(this.rvSlot.x, 1080 - w / 2 - 14); b.y = this.rvSlot.y; }      // nút to: không lấn mép phải màn
        b.w = b.h = w + 20;
        n.setPosition(b.x, b.y);
        n.removeAllChildren(true);
        if (HBArt.has('popup', 'glow_disc')) {
            var gl = HBArt.spriteW('popup', 'glow_disc', w * 1.9), kg = gl._sx || 1;      // đĩa sáng vàng ấm (kit popup), quầng lộ ~0,45 w
            gl.setOpacity(200);
            n.addChild(gl, -1);
            gl.runAction(cc.repeatForever(cc.sequence(
                cc.spawn(cc.scaleTo(0.7, kg * 1.08).easing(cc.easeSineInOut()), cc.fadeTo(0.7, 255)),
                cc.spawn(cc.scaleTo(0.7, kg * 0.94).easing(cc.easeSineInOut()), cc.fadeTo(0.7, 170)))));
        }
        var s = HBArt.spriteW('element', 'btn_ad_' + this._bubbleKind(), w);
        n.addChild(s, 0);
        n._sx = n._sy = 1;
        this._bubLive = 0;
        n.setVisible(true);
        n.setScale(1);
        n.stopAllActions();
        // trượt vào từ NGOÀI mép phải màn (anh 24/11 "xuất hiện từ ngoài màn hình đẩy vào")
        n.setPosition(1080 + w, b.y);
        n.runAction(cc.moveTo(0.45, cc.p(b.x, b.y)).easing(cc.easeBackOut()));
        var W = this.L.rvb.wobble;
        s.runAction(cc.repeatForever(cc.sequence(cc.delayTime(Math.max(0.2, W - 0.55)), cc.rotateTo(0.1, 10), cc.rotateTo(0.15, -10),
            cc.rotateTo(0.15, 8), cc.rotateTo(0.1, -4), cc.rotateTo(0.05, 0))));
        b.on = true;
        HBSound.play('bubble');
    },
    _bubbleHide: function () {
        var b = this.rvBtn, n = b.node;
        b.on = false;
        n.stopAllActions();
        // trượt ra ngoài mép phải màn
        n.runAction(cc.sequence(cc.moveTo(0.35, cc.p(1080 + b.w, b.y)).easing(cc.easeBackIn()), cc.callFunc(function () { n.setVisible(false); })));
    },
    /** Xem QC thưởng -> +1 quà của lượt (bay vào ô booster), cả lượt không hiện nữa. QC không có / bỏ ngang: ẩn như hết giờ. */
    _bubbleTap: function () {
        var self = this, b = this.rvBtn, kind = this._bubbleKind();
        if (!b.on || this.state !== 'play' || this._bubBusy) return;
        this._bubBusy = true;
        HBAds.rewarded('rv_bubble', function (got) {
            self._bubBusy = false;
            if (!self.rvBtn.on) return;
            self._bubbleHide();
            self._bubT = 0;
            if (!got) return;
            self._bubGot = true;
            var sl = self.slots[HBMeta.BOOSTERS.indexOf(kind)], ic = HBArt.ui('ic_' + kind, 110), k = ic._sx || 1;
            ic.setPosition(b.x, b.y);
            self.stage.addChild(ic, 86);
            HBSound.play('pinata_fly');        // icon bật lên bay về ô; tới ô addBooster phát 'pinata_collect'
            var mid = cc.p((b.x + sl.x) / 2 - 160, (b.y + sl.y) / 2);
            ic.runAction(cc.sequence(cc.scaleTo(0.15, k * 1.3).easing(cc.easeBackOut()),
                cc.spawn(cc.bezierTo(0.6, [cc.p(b.x, b.y), mid, cc.p(sl.x, sl.y)]).easing(cc.easeSineIn()), cc.scaleTo(0.6, k)),
                cc.callFunc(function () { self.addBooster(kind, 1); }), cc.removeSelf(true)));
        });
    },

    // ================================================================ map hole: ô khoá QC trong bàn (từ màn 17)
    _mhOn: function () {
        return this.level >= this.L.mh.level && !this.opt.trial && this.opt.theme !== 'journey' && HBArt.has('element', 'cell_ad_hammer');
    },
    // anh 25/11 "icon xem quảng cáo nhận booster xuất hiện làm bảng thay đổi ... chỉ được thêm icon vào những ô trống có sẵn trên bàn,
    // không được tự ý thêm ô cho bảng ... không được làm bàn chơi bị kẹt": KHÔNG còn khoá ô ngoài hình bàn (mode Rectangle của gốc).
    // Ô búa chỉ đặt lên Ô SÂN TRỐNG có sẵn (B.emptyCells), và chỉ khi bàn vẫn thắng được: giải bàn hiện tại (solver 'solve', cắt lát
    // mỗi khung), lấy mọi ô khay chiếm trong suốt lời giải -> chỉ chọn ô trống NGOÀI các ô đó, rồi chạy lại lời giải trên bản sao có
    // ô búa: phải thắng mới đặt. Không giải được (kẹt / quá trần nút) hoặc không đủ ô -> không hiện lượt này.
    _mapHoleTick: function () {
        if (this._mhDone || this.state !== 'play' || this.pops.length || this._anim > 0 || !this._mhOn()) { this._mhS = null; return; }
        if (!this._mhForce) {
            if ((this._drags | 0) < 1 || (this.think || 0) < this.L.mh.idle || this.D.isDragging()) { this._mhS = null; return; }
            var P = HBSave.get();
            if ((P.ads.rv | 0) < this.L.mh.rv) return;
        }
        if (this.D.isDragging() || this.B.pending.length) { this._mhS = null; return; }
        var key = this.B.key(), M = this.L.mh;
        if (!this._mhS || this._mhKey !== key) {
            // pha 0: giải bàn hiện tại; pha 1: giải bản sao CÓ ô búa thử (this._mhTry) - bàn đổi giữa chừng thì làm lại từ đầu
            this._mhKey = key; this._mhPh = 0; this._mhTry = null; this._mhAtt = 0;
            this._mhS = HBSolver.create(this.B, { mode: 'solve', nodes: M.nodes, maxMs: M.ms });
        }
        var r = this._mhS.step(HBTune.solver.sliceMs);
        if (r === 'running') return;
        var cells = null;
        if (this._mhPh === 0) {
            if (r !== 'solved') return this._mhEnd(r);
            cells = this._mhPick(this._mhS.plan);
            if (!cells) { this._mhPh = 1; return this._mhNextTry(); }
        } else {
            if (r === 'solved') cells = this._mhTry;
            else if (++this._mhAtt < M.tries) return this._mhNextTry();
        }
        this._mhS = null;
        this._mhDone = true;                 // 1 lượt / ván
        if (cells && cells.length) this._lockMapHole(cells);
        else this._mhEnd(r);
    },
    _mhEnd: function (r) {
        this._mhS = null; this._mhDone = true;
        cc.log('HBMH skip ' + this.level + ' (' + r + ')');
    },
    /** Pha 1: chọn bộ ô trống rải xa nhau (ít dần theo lần thử), đặt lên bản sao, giải bản sao đó (cắt lát ở các khung sau). */
    _mhNextTry: function () {
        var M = this.L.mh, want = Math.max(M.min, M.max - this._mhAtt);
        var cells = this._mhSpread(this.B.emptyCells(), want);
        if (!cells) return this._mhEnd('few');
        var b = this._mhClone();
        if (b.spawnAdBlocks(cells) !== cells.length) return this._mhEnd('spawn');
        this._mhTry = cells;
        this._mhS = HBSolver.create(b, { mode: 'solve', nodes: M.nodes, maxMs: M.ms });
    },
    /** want ô từ cand: ô đầu ngẫu nhiên, mỗi ô sau xa các ô đã chọn nhất (rải đều bàn như ảnh gốc); thiếu M.min ô -> null. */
    _mhSpread: function (cand, want) {
        cand = cand.slice(0);
        if (cand.length < this.L.mh.min) return null;
        want = Math.min(want, cand.length);
        var out = [cand.splice(Math.floor(Math.random() * cand.length), 1)[0]], i, j;
        while (out.length < want && cand.length) {
            var bi = 0, bd = -1;
            for (i = 0; i < cand.length; i++) {
                var d = 1e9;
                for (j = 0; j < out.length; j++) d = Math.min(d, Math.abs(cand[i][0] - out[j][0]) + Math.abs(cand[i][1] - out[j][1]));
                if (d > bd) { bd = d; bi = i; }
            }
            out.push(cand.splice(bi, 1)[0]);
        }
        return out;
    },
    /** Bản sao lõi như HBSolver (gà chờ nhả ngay) để chạy lại lời giải. */
    _mhClone: function () {
        var b = HBCore.create(this.lv, { events: false, immediateDispenser: true }), i;
        b.restore(this.B.snapshot());
        for (i = 0; i < b.P; i++) { if (b.wait[i]) { b.wait[i] = 0; b.enqueueAdjacentForPiece(i); } }
        b.flushPending();
        return b;
    },
    /** Chạy lại plan trên b; used (tuỳ chọn) đánh dấu mọi ô có khay trong lúc chạy. Trả true nếu thắng. */
    _mhReplay: function (b, plan, used) {
        var k, j, n;
        function mark() { if (used) for (n = 0; n < b.n; n++) if (b.pieceAt[n] >= 0) used[n] = 1; }
        mark();
        for (k = 0; k < plan.length; k++) {
            for (j = 0; j < plan[k].path.length; j++) {
                if (!b.tryStep(plan[k].p, plan[k].path[j][0], plan[k].path[j][1])) return false;
                mark();
            }
        }
        return b.isWin();
    },
    /** Chọn ô búa: ô sân trống ngoài vết lời giải, rải xa nhau (gốc: 3-4 ô); kiểm lại bằng chạy plan trên bản sao có ô búa. */
    _mhPick: function (plan) {
        var b = this._mhClone(), used = new Uint8Array(b.n), M = this.L.mh;
        if (!this._mhReplay(b, plan, used)) return null;
        var cand = this.B.emptyCells().filter(function (c) { return !used[c[1] * b.w + c[0]]; });
        var out = this._mhSpread(cand, M.min + Math.floor(Math.random() * (M.max - M.min + 1)));
        if (!out) return null;
        var v = this._mhClone();
        if (v.spawnAdBlocks(out) !== out.length || !this._mhReplay(v, plan, null)) return null;
        return out;
    },
    /** Đặt ô búa QC lên các ô sân trống cells (đã kiểm không kẹt) - lõi spawnAdBlocks chặn khay; vẽ kit element/cell_ad_hammer. */
    _lockMapHole: function (cells) {
        var B = this.B, C = this.C, P = HBSave.get(), k;
        this._mhDone = true;
        this._mhForce = false;
        if (!B.spawnAdBlocks(cells)) return;
        P.seen['mh' + this.level] = 1;
        HBSave.flush();
        this._mh = [];
        var it = HBArt.info('element', 'cell_ad_hammer'), bb = it && it.bbox, j = 0;
        for (k = 0; k < B.n; k++) {
            if (!B.adBlock[k]) continue;
            var x = k % B.w, y = Math.floor(k / B.w), s = HBArt.spriteW('element', 'cell_ad_hammer', C * 0.96 * (bb ? it.w / (bb[2] - bb[0]) : 1));
            HBArt.atBBox(s, (x + 0.5) * C, -(y + 0.5) * C, 'element', 'cell_ad_hammer');
            var ks = s._sx || 1;
            s.setScale(0.01);
            this.adLayer.addChild(s, 0);
            s.runAction(cc.sequence(cc.delayTime(0.06 * j++), cc.scaleTo(0.3, ks).easing(cc.easeBackOut()),
                cc.callFunc((function (s, ks) { return function () {
                    s.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.2), cc.scaleTo(0.12, ks * 1.08), cc.scaleTo(0.18, ks))));
                }; })(s, ks))));
            this._mh.push(s);
        }
        HBSound.play('map_hole');
        this._settled();
    },
    /** Chạm ô búa: xem 1 QC "map_hole" -> mở MỌI ô khoá (thành sân chơi được), dựng lại nền bàn có các ô đó. */
    _mapHoleTap: function () {
        var self = this;
        if (this.state !== 'play' || this._mhBusy) return;
        this._mhBusy = true;
        HBAds.rewarded('map_hole', function (got) {
            self._mhBusy = false;
            if (!got || !self.B.adBlockCount()) return;
            var B = self.B, P = HBSave.get(), C = self.C, k;
            B.unlockMapHole();
            HBSound.play('hammer');
            delete P.seen['mh' + self.level];
            HBSave.flush();
            for (k = 0; k < self._mh.length; k++) {
                var s = self._mh[k], p = s.getPosition();
                s.stopAllActions();
                s.runAction(cc.sequence(cc.delayTime(0.04 * k), cc.spawn(cc.scaleTo(0.2, (s._sx || 1) * 1.25), cc.fadeOut(0.2)), cc.removeSelf(true)));
                HBFx.burst(self.layer, p.x, p.y, { n: 5, names: ['sparkle', 'feather'], r: C * 0.7, size: C * 0.3, z: 71 });
            }
            self._mh = [];
            self._settled();
            self._drain();
        });
    },
    /** Nền bàn có ô map hole (đang khoá hoặc đã mở) = ô sân thường: vẽ lại toàn bộ nền bàn, cùng gốc / cỡ ô. */
    _rebuildBoardBg: function () {
        var B = this.B, n = B.n, fl = [], wl = [], k;
        for (k = 0; k < n; k++) {
            var op = B.opened[k] === 1 || B.adBlock[k] === 1;
            fl.push(B.floor[k] || op ? 1 : 0);
            wl.push(B.wall[k] && !op ? 1 : 0);
        }
        var bn = HBArt.board(this.lv.w, this.lv.h, fl, wl, this.C, this._coopCells(), this._coopDirs());
        this._coopDeco(bn);
        bn.setPosition(this.ox, this.oy);
        this.stage.addChild(bn, 5);
        if (this.boardNode) { var old = this.boardNode; old.runAction(cc.sequence(cc.delayTime(0.25), cc.removeSelf(true))); }
        this.boardNode = bn;
    },

    // ================================================================ booster
    _slotTap: function (s) {
        var P = HBSave.get();
        if (this.state !== 'play') return;
        if (!P.unlocked[s.k]) { HBUi.toast(this, HBText.Level + ' ' + HBTune.boost[s.k].unlock, this.botY + 120, 1.2); return; }
        if (this.armed === s.k) { this._disarm(); return; }
        if ((P.boost[s.k] | 0) <= 0) { HBPopups.buyBooster(this, s.k); return; }
        if (this.armed) this._disarm();
        this.armed = s.k;
        if (this._tip && this._tip.getParent()) this._tip.removeFromParent(true);       // câu mở màn đang hiện cùng chỗ
        this._tip = null;
        this._armTip = HBUi.toast(this, s.k === 'magnet' ? HBText.MAGNET_HINT : HBText.BO[s.k][1], this._armHintY(), 0, 85);
        this._syncSlots();
        if (this.guide) HBGuide.armed(this);
        // tối phần còn lại, sáng ô booster + dải chữ nhắc + đích (bóng thoại lần đầu có lớp tối riêng)
        if (!(this.guide && this.guide.bo)) {
            this._armDim = HBGuide.armDim(this, s);
            if (this._armDim) { s.node.setLocalZOrder(86); this._armSlot = s; }       // nút booster trên lớp tối (không khoét ô)
        }
    },
    _disarm: function () {
        this.armed = null;
        if (this._armDim) { HBGuide.armUndim(this._armDim); this._armDim = null; }
        if (this._armSlot) { this._armSlot.node.setLocalZOrder(31); this._armSlot = null; }
        if (this.guide && this.guide.kind === 'tray') HBGuide.clear(this);
        if (this._armTip) { this._armTip.removeFromParent(true); this._armTip = null; }
        this._syncSlots();
    },
    _useArmed: function (pi, c) {
        var B = this.B, P = HBSave.get(), k = this.armed;
        if (k === 'claw') { this._useClaw(c); return; }
        if (k === 'shrinker') { this._useShrink(c); return; }
        if (k === 'magnet') {
            if (pi < 0 || !HBBoost.canMagnet(B, pi)) { this._disarm(); return; }
            this._disarm();
            // hoạt cảnh (HBAnim.useTool, hopbox-feel): nam châm bung + nạp + hút lần lượt; tiếng 'magnet' + tia 2 mép (_zap) ở trong
            if (!HBAnim.useTool(this, 'magnet', { p: pi }, function () { return HBBoost.magnet(B, pi); })) return;
            P.boost.magnet = Math.max(0, (P.boost.magnet | 0) - 1);
            HBSave.flush();
            this.used++;
            this.think = 0;
            this._syncSlots();
            if (this.guide) HBGuide.clear(this);
        }
    },
    /** Trừ 1 lượt booster k + ghi nhận đã dùng (DDA / nhắc booster / hướng dẫn). */
    _spent: function (k) {
        var P = HBSave.get();
        P.boost[k] = Math.max(0, (P.boost[k] | 0) - 1);
        HBSave.flush();
        this.used++;
        this.think = 0;
        this._syncSlots();
        if (this.guide) HBGuide.clear(this);
    },
    /**
     * Claw: chạm 1 bé trên bàn (ô chạm) hoặc 1 chuồng nhả (gần tâm chuồng <= 0,9 ô) -> HBBoost.claw / clawDisp: bé vào khay hợp lệ
     * còn thiếu ít nhất (lõi phát 'eat' như ăn thường -> gà nhảy vào khay). Hình: icon kẹp sà xuống đầu bé, khép, rút lên mờ.
     */
    _useClaw: function (c) {
        var B = this.B, C = this.C, x = Math.floor(c.x), y = Math.floor(c.y), n = B.cell(x, y), ci = n >= 0 ? B.catAt[n] : -1, d = -1, i;
        if (ci < 0 || !this.cats[ci]) {
            ci = -1;
            var bd = 0.9 * 0.9;
            for (i = 0; i < this.coops.length; i++) {
                var cp = this.coops[i].node, dx = cp.getPositionX() / C - c.x, dy = -cp.getPositionY() / C - c.y;
                if (dx * dx + dy * dy < bd) { bd = dx * dx + dy * dy; d = i; }
            }
        }
        var ok = ci >= 0 ? HBBoost.canClaw(B, ci) : (d >= 0 && HBBoost.canClawDisp(B, d));
        if (!ok) { HBUi.toast(this, HBText.BO.claw[1], this._armHintY(), 1.0, 85); return; }
        this._disarm();
        // hoạt cảnh (HBAnim.useTool, hopbox-feel): kẹp sà xuống, khép, nhấc gà, mang tới ngăn, thả nảy; tiếng 'claw' lúc khép
        if (!HBAnim.useTool(this, 'claw', { ci: ci, d: d }, function () { return ci >= 0 ? HBBoost.claw(B, ci) : HBBoost.clawDisp(B, d); })) return;
        this._spent('claw');
    },
    /**
     * Shrinker (màn 16 "Tap on a hole to shrink it"): chạm 1 ô của khay > 1 ô -> HBBoost.shrink: khay còn 1 ô tại ô chạm, GIỮ số
     * đã nuốt (huy hiệu giữ số còn thiếu), bỏ mũi tên. Dựng lại khay 1 ô: khay cũ co + mờ, khay mới nảy + vòng sáng.
     */
    _useShrink: function (c) {
        var B = this.B, C = this.C, x = Math.floor(c.x), y = Math.floor(c.y), pi = B.pieceAtCell(x, y);
        if (pi < 0 || B.rem[pi] || !HBBoost.canShrink(B, pi, this.level)) {
            HBUi.toast(this, HBText.BO.shrinker[1], this._armHintY(), 1.0, 85);
            return;
        }
        this._disarm();
        var old = this.trays[pi];
        if (!HBBoost.shrink(B, pi, x, y, this.level)) return;
        this._spent('shrinker');
        this.D.snap(pi);
        this.fill[pi] = 0;
        this._makeTray(pi);
        // hoạt cảnh (HBAnim.shrinkFx, hopbox-feel): súng bắp bắn tia, khay cũ co rút vào ô chạm, khay 1 ô nảy ra; tiếng 'shrink' lúc bắn
        HBAnim.shrinkFx(this, pi, old, x, y);
        this._dirty = true;
        this._drain();
    },
    /** Tia điện 2 mép màn khi dùng magnet (gốc: tia điện 2 mép). */
    _zap: function () {
        var HH = this.HH, i, j;
        if (!HBArt.has('fx', 'zap')) return;
        // kit fx/zap_magnet_v (tia dọc 233 x 963): mỗi mép 2 đoạn chồng dọc (mỗi đoạn cao HH / 2), lật ngang mép phải, nháy rồi tắt
        for (i = 0; i < 2; i++) {
            for (j = 0; j < 2; j++) {
                var z = HBArt.band('fx', 'zap', 170, HH / 2 + 30);
                z.setAnchorPoint(0.5, 0);
                if (i) z.setScaleX(-z.getScaleX());
                if (j) z.setScaleY(-z.getScaleY());
                z.setPosition(i ? 1080 - 55 : 55, j ? HH + 15 : -15);
                z.setOpacity(0);
                this.stage.addChild(z, 75);
                z.runAction(cc.sequence(cc.delayTime(0.04 * (i + 2 * j)), cc.fadeIn(0.08), cc.blink(0.5, 4), cc.fadeOut(0.2), cc.removeSelf(true)));
            }
        }
    },
    /** Thêm booster (mua / QC / Help me) rồi vẽ lại ô. */
    addBooster: function (k, n) {
        var P = HBSave.get();
        if (!P.unlocked[k]) { P.unlocked[k] = true; HBFlow.boosterEarly(P, k, false); }   // mở sớm: popup vẫn chờ ở màn mở (v8)
        HBSave.addBoost(k, n);
        HBSave.flush();
        this._syncSlots();
        var s = this.slots[HBMeta.BOOSTERS.indexOf(k)];
        if (s) HBFx.punch(s.node, 1.15);
        HBSound.play('pinata_collect');        // booster vào ô (QC bong bóng / mua / Help me) - anh 25/11 "booster bay về khu booster không có âm thanh"
    },

    // ================================================================ dò kẹt
    _deadTick: function (dt) {
        var B = this.B;
        if (this.state !== 'play' || this.pops.length || this._deadShown || this.D.isDragging() || B.pending.length || this._anim > 0) {
            this._idle = 0;
            return;
        }
        if (!HBSolver.shouldCheck(B)) { this._solver = null; return; }
        if (this._dirty) { this._dirty = false; this._solver = null; this._idle = 0; }
        this._idle += dt;
        if (this._idle < 0.6) return;
        if (!this._solver) this._solver = HBSolver.create(B, { mode: 'dead' });
        var r = this._solver.step(HBTune.solver.sliceMs);
        if (r === 'running') return;
        this._solver = null;
        this._dirty = false;
        this._idle = -1e9;                   // xong một lượt: chờ nước đi kế tiếp (_dirty) mới kiểm lại
        if (r === 'dead') { this._deadShown = true; HBPopups.helpMe(this); }
    },
    _settled: function () { this._dirty = true; this._idle = 0; this._deadShown = false; },

    // ================================================================ banner (từ màn 14)
    _onBanner: function (h) {
        this._banH = h || 0;                            // cao banner thật (stage px) - _tapContY tránh banner
        var R = Math.max(this.L.strip, h || 0);
        if (Math.abs(R - this.R) < 2) return;
        // kệ + dải đáy nâng theo banner thật; bàn giữ nguyên (đã chừa chỗ lúc dựng)
        var dy = R - this.R;
        this.R = R;
        for (var i = 0; i < this.slots.length; i++) { this.slots[i].y += dy; this.slots[i].node.setPositionY(this.slots[i].y); }
        this.shelfY += dy; this.botY += dy;
        var ch = this.stage.getChildren();
        for (i = 0; i < ch.length; i++) if (ch[i].getLocalZOrder() === 30) ch[i].setPositionY(this.shelfY);
        if (this.shelf && this.shelf._crate) this.shelf.setPositionY(this.shelf.getPositionY() + dy);       // thùng (z 4)
        this._makeStrip();
        this._fitAboveShelf();
    },
    /**
     * Banner thật khác phần chừa lúc dựng (bannerReserve ước theo DPI) -> kệ dời, bàn phải căn giữa lại dải [kệ + 8, đáy HUD - 8]
     * như _layout (anh 25/11: "bảng bên dưới đụng khu booster nhưng bên trên vẫn trống"). Dời nền + lớp khay / gà / chuồng (cùng gốc
     * ox, oy); không vượt đỉnh cho phép (đáy HUD, hoặc đỉnh chuồng _coopTopY khi có chuồng đỉnh); bàn cao hơn dải thì ưu tiên đáy
     * khung trên kệ.
     */
    _fitAboveShelf: function () {
        if (!this.boardNode || !this.layer) return;
        var C = this.C, fb = this.fb, ce = this._coopExt(), u = this.u;
        var fBot = this.oy - (fb.maxy + 1 + Math.max(0.42, ce.b)) * C, fTop = this.oy - (fb.miny - 0.42) * C;
        var hud = this._hudBotY(), lo = this.botY + 8;
        var dy = this._midBandY() - (fTop + fBot) / 2;
        var top = ce.t ? this.oy - fb.miny * C + ce.t * C : fTop;
        var room = (ce.t ? this.TY - this._coopTopY() * u : hud) - top;
        if (fBot + dy < lo) dy = lo - fBot;
        dy = Math.min(dy, room);
        if (Math.abs(dy) <= 0.5) return;
        this.oy += dy;
        this.boardNode.setPositionY(this.oy);
        this.layer.setPositionY(this.oy);
    },

    // ================================================================ thoát
    onBack: function () {
        if (HBUi.back(this)) return;
        if (this.armed) { this._disarm(); return; }
        if (this.state === 'won') return;
        HBPopups.takeBreak(this);
    },
    restart: function () {
        // Journey: chơi lại qua startJourney (đếm lượt thử - câu khen "first try" của Challenge Complete)
        if (this.J && this.scene.startJourney && this.opt.jn) { this.scene.startJourney(this.opt.jn | 0); return; }
        var o = {}, k;
        for (k in this.opt) if (this.opt.hasOwnProperty(k) && k !== 'slide') o[k] = this.opt[k];
        o.again = true;                                   // câu mở màn "chơi lại" (HBFlow.startTip)
        this.scene.startLevel(this.level, o);
    },
    toLobby: function () {
        if (this.J && this.scene.toJourney) this.scene.toJourney();     // Journey: rời màn về bản đồ
        else this.scene.toLobby();
    }
});

// ------------------------------------------------------------------ gà nằm TRONG ổ (v8)
/**
 * Số đo tư thế "gà nằm trong ổ, thò đầu ra" (anh 23/11, mẫu banner_r5_a: 3 gà trên bàn + khay hồng; mockup m_game ô vàng /
 * nâu): w = bề ngang hộp alpha khung gà / bề ngang miệng lỗ (gà to hơn lỗ, 2 bên + nửa dưới chìm dưới mép lỗ); top = đỉnh hộp
 * alpha (mũ / nơ / lá) THẤP hơn mép trên lỗ (x cao lỗ); up = khuôn cắt nới lên trên mép lỗ (x cao lỗ, đầu nhô không bị cắt);
 * lo = phần thân lộ tối thiểu (lỗ DẸT - ổ trứng bầu dục: co gà theo cao lỗ thay vì ngang); frame = khung gà khi nằm; sink / bob
 * = hoạt ảnh chui xuống ổ (cao vào từ, x cao lỗ) + nảy nhẹ.
 */
HBBoard.NEST = { w: 1.34, top: 0.05, lo: 0.68, up: 0.5, frame: 'stand', sink: 0.24, t: [0.1, 0.08, 0.07], bob: 0.035,
    // LÒNG lỗ trong ảnh ngăn tray/cup_* (150 x 150, đo độ gợn vân đan 10 màu: vành trái 7, phải 19, trên 12, dưới 11 px) [x0, y0,
    // x1, y1]: khuôn cắt gà co về lòng -> vành đan phải / dưới nằm TRƯỚC thân gà (gà chìm trong ổ như mockup m_game ô vàng);
    // trước cắt theo cả ảnh ngăn -> thân gà phủ vành, đáy cắt thẳng sát gờ sáng thân khay = "vệt trắng dưới bụng" (anh 24/11)
    // v9: ngăn 136 x 136 (tray_cut2.py), gờ miệng lỗ 6 px đều 4 phía
    cupIn: [6, 6, 130, 130],
    // gà trong NGĂN khay (đo mockup m_game ô vàng / nâu 24/11; anh 24/11 "cho gà to lên sát vành" -> 1,08): thân (bề ngang ở hàng mắt, REF 122 px khung) = fit x bề ngang
    // lòng lỗ; đáy hộp alpha (chân) thấp hơn mép trong vành dưới feet x cao lỗ (chân nấp sau vành trước); mặt giữa ngang lòng lỗ
    fit: 1.08, body: 122, feet: 0.03,
    // khuôn NGANG rộng maskW x ảnh ngăn: 2 bên thân gà KHÔNG bị cắt (tràn nhẹ lên vành - anh 24/11 "thế này nhìn rõ vết cắt");
    // dọc vẫn = lòng lỗ (bụng chìm sau vành trước, đầu / trang trí nhô qua bản khuôn dời lên)
    maskW: 1.3 };
/**
 * Tâm MẶT (trung điểm 2 mắt) khung <màu>_stand, px khung (gốc trên-trái, khung 154 x 169) - đo điểm ảnh 2 đốm mắt
 * (hopbox-tmp/face/face_meas.py, 24/11). Anh 24/11 "gà trong khay trông như lệch ... căn theo mặt nó": hộp alpha gồm cả trang trí
 * (lá 3 thuỳ, sao, mũ, nơ, vỏ trứng: đỉnh 16..30 px, rộng 134..143) -> căn / co theo hộp làm mặt lệch. Mắt mọi màu cách nhau
 * ~46 px = cùng tỉ lệ vẽ -> MỌI màu chung 1 cỡ (hộp chuẩn REF: rộng 137, cao 142, đỉnh 25,3 = trung bình 10 màu) và đặt MẶT
 * đúng chỗ mặt gà chuẩn (tâm ngang lỗ, dọc như gà chuẩn đỉnh thấp hơn mép lỗ NEST.top).
 */
HBBoard.FACE = {
    REF: [137, 142, 25.3, 93.4],
    blue: [77.9, 94.0], brown: [77.4, 92.7], green: [77.2, 92.6], orange: [78.1, 94.1], pink: [75.8, 92.4],
    purple: [77.3, 95.0], red: [77.0, 95.9], turquoise: [78.4, 92.5], white: [77.6, 93.0], yellow: [78.1, 92.2],
    // vịt (khung duck/stand 211 x 214): mặt + bề ngang thân ở hàng mắt (đo alpha 24/11) - chỉ dùng trong ngăn khay (holeIn)
    duck: [106, 114.7, 171]
};
/**
 * Tư thế nghỉ của gà `ch` trong lỗ `hole` (không dựng gì): {x, y, s, f} - (x, y) toạ độ CHA của lỗ (node khay), s tỉ lệ node gà,
 * f tên khung. ch: sprite khung anim (HBArt.chickA: _ag / _kc) hoặc sprite thường có ch._sg / ch._sn (nhóm / tên ảnh, vd pinata).
 * Gà bay tới (x, y + sink x cao lỗ) với tỉ lệ s rồi nestPose.
 */
/**
 * Lòng lỗ (không gồm vành đan) của lỗ là ảnh ngăn tray/cup_*: {ci: info ảnh, I: [x0, y0, x1, y1] px ảnh,
 * cx, cy: tâm ẢNH (toạ độ cha), kx, ky: px cha / px ảnh}; lỗ khác (ổ trứng, pinata...) -> null.
 */
HBBoard.holeIn = function (hole) {
    var N = HBBoard.NEST, n = hole.n || '', I = /^cup_/.test(n) ? N.cupIn : null;
    if (!I || (hole.g || 'tray') !== 'tray') return null;
    var ci = HBArt.info('tray', n);
    if (!ci) return null;
    var kx = hole.sc && hole.sc.length ? hole.sc[0] : (hole.sc || hole.w / ci.w), ky = hole.sc && hole.sc.length ? hole.sc[1] : kx;
    return { ci: ci, I: I, cx: hole.sx === undefined ? hole.x : hole.sx, cy: hole.sy === undefined ? hole.y : hole.sy, kx: kx, ky: ky };
};
HBBoard.nestGeom = function (ch, hole) {
    var N = HBBoard.NEST, g = ch._ag || ch._sg || 'chick', kc = ch._kc || (ch._an ? ch._an.split('_')[0] : 'yellow');
    var f = ch._ag ? kc + '_' + N.frame : ch._sn, nw = hole.nw || N.w;
    var it = HBArt.info(g, g === 'duck' ? HBArt.duckName(f) : f), b = it && it.bbox, s = ch._sx || 1;
    var FC = g === 'chick' && ch._ag && HBBoard.FACE[kc], R = HBBoard.FACE.REF, FD = g === 'duck' && HBBoard.FACE.duck;
    var hin = (FC || FD) && b && !hole.nlo ? HBBoard.holeIn(hole) : null;
    if (hin) {
        var F = FC || FD;
        // ngăn khay / lót: lòng lỗ (px ảnh) -> toạ độ cha; gà trọn trong lòng, mặt giữa ngang, chân nấp sau vành dưới
        var I = hin.I, ap0 = ch.getAnchorPoint ? ch.getAnchorPoint() : { x: 0.5, y: 0.5 };
        var icx = hin.cx + ((I[0] + I[2]) / 2 - hin.ci.w / 2) * hin.kx, ib = hin.cy - (I[3] - hin.ci.h / 2) * hin.ky;
        s = N.fit * (I[2] - I[0]) * hin.kx / (F[2] || N.body);
        return { x: icx - (F[0] - ap0.x * it.w) * s, y: ib - N.feet * (I[3] - I[1]) * hin.ky - (it.h - b[3] - ap0.y * it.h) * s,
                 s: s, f: f };
    }
    if (FC && b) {
        // gà: cỡ chung theo hộp chuẩn REF, MẶT về tâm ngang lỗ; dọc: mặt ở chỗ mặt gà chuẩn (ổ dẹt nlo: lộ nlo x cao chuẩn)
        s = hole.nlo ? nw * hole.w / R[0] : Math.min(nw * hole.w / R[0], (1 - N.top) * hole.h / (N.lo * R[1]));
        var ap = ch.getAnchorPoint ? ch.getAnchorPoint() : { x: 0.5, y: 0.5 };
        var fx = (FC[0] - ap.x * it.w) * s, fy = (it.h - FC[1] - ap.y * it.h) * s;
        var top0 = hole.nlo ? hole.y - hole.h / 2 + hole.nlo * R[1] * s : hole.y + hole.h / 2 - N.top * hole.h;
        return { x: hole.x - fx, y: top0 - (R[3] - R[2]) * s - fy, s: s, f: f };
    }
    if (b) s = hole.nlo ? nw * hole.w / Math.max(1, b[2] - b[0])
                        : Math.min(nw * hole.w / Math.max(1, b[2] - b[0]), (1 - N.top) * hole.h / (N.lo * Math.max(1, b[3] - b[1])));
    var sx0 = ch._sx, sy0 = ch._sy;
    ch._sx = ch._sy = s;
    var o = HBArt.bboxOff(ch, g, f);
    ch._sx = sx0; ch._sy = sy0;
    // đỉnh hộp alpha: mặc định thấp hơn mép trên lỗ NEST.top; hole.nlo (ổ dẹt) = lộ đúng nlo cao gà trên mép dưới lỗ
    var top = hole.nlo ? hole.y - hole.h / 2 + hole.nlo * o.h : hole.y + hole.h / 2 - N.top * hole.h;
    // vịt (mặt to giữa thân, không trang trí): dọc theo hộp, ngang theo mặt (mắt giữa 106 / khung 211, hộp 12..199)
    var dx = g === 'duck' && b ? ((b[0] + b[2]) / 2 - 106) * s : 0;
    return { x: hole.x - o.x + dx, y: top - (o.y + o.h / 2), s: s, f: f };
};
/**
 * Tư thế CUỐI gà nằm TRONG ổ (dùng ở mọi chỗ gà ngồi: khay A1 / Journey, lớp trong khay 2 lớp, khay trứng trang thắng): gà khung
 * ĐỨNG (không giỏ) phóng to lấp kín miệng lỗ, CẮT theo hình miệng lỗ bằng cc.ClippingNode - khuôn là SPRITE ảnh lỗ (cùng ảnh /
 * tỉ lệ ảnh ngăn đã vẽ: hole.g / hole.n / hole.sc) + chính ảnh đó dời lên NEST.up x cao lỗ (mũ / nơ / lá nhô qua mép trên không bị
 * cắt), alphaThreshold 0,5 (CẤM DrawNode làm khuôn: JSB ra ô vuông). Nửa dưới thân chìm dưới mép lỗ, không thấy chân.
 *   ch: sprite gà khung anim đang là con của node khay (cùng cha với lỗ);
 *   hole: {x, y, w, h, g, n, sc} tâm + cỡ miệng lỗ (toạ độ node khay) + ảnh khuôn (HBArt.tray cups[k] / lót khay 2 lớp); sc số
 *         hoặc [sx, sy] (khuôn co lệch: ổ trứng bầu dục = ảnh đĩa tròn co dẹt). Tuỳ chọn: z (z của clip, mặc định z hiện tại của
 *         gà); anim (false: đặt thẳng tư thế nghỉ, không chui / nảy); delay (giây ẩn gà trước khi chui), sink (thay NEST.sink);
 *         capW: phần khuôn phía trên = HÌNH CHỮ NHẬT rộng capW (lõi đặc của ảnh khuôn, hole.core = [x0, y0, x1, y1] px ảnh) thay
 *         cho bản dời lên (khuôn bầu dục dời lên thì eo lại giữa 2 bản); nw (thay NEST.w) + nlo (ổ dẹt: lộ đúng nlo cao gà,
 *         đầu nhô qua mép trên).
 * Dừng MỌI action của gà, chuyển gà vào clip (retain / release), đặt khung + tỉ lệ + vị trí nghỉ, rồi (anim) chui từ trên xuống
 * ổ + nảy nhẹ. Gọi xong ĐỪNG chạy thêm action dời / co lên gà (nó đã ở toạ độ clip) - bay / mờ cả khối thì chạy trên clip.
 * Trả (và gán ch._nest) {clip, x, y, s, hole}: clip = ClippingNode con của cha cũ, đặt ở TÂM lỗ, cascade opacity; (x, y, s) =
 * vị trí (toạ độ clip) + tỉ lệ nghỉ của gà.
 */
HBBoard.nestPose = function (ch, hole) {
    var N = HBBoard.NEST, par = ch.getParent(), gm = HBBoard.nestGeom(ch, hole), z = hole.z === undefined ? ch.getLocalZOrder() : hole.z;
    // khuôn: ảnh lỗ đúng chỗ ảnh đã vẽ (hole.sx / sy = tâm ảnh nếu khác tâm hộp alpha, vd lót) + bản dời lên NEST.up x cao lỗ
    var st = new cc.Node(), k, ox = hole.sx === undefined ? 0 : hole.sx - hole.x, oy = hole.sy === undefined ? 0 : hole.sy - hole.y;
    var scx = hole.sc && hole.sc.length ? hole.sc[0] : (hole.sc || 1), scy = hole.sc && hole.sc.length ? hole.sc[1] : scx;
    // ngăn khay / lót (HBBoard.holeIn): khuôn = ảnh CO về lòng lỗ (vành đan không thuộc khuôn -> nằm TRƯỚC thân gà)
    var hin = HBBoard.holeIn(hole), kx = 1, ky = 1, ix = 0, iy = 0;
    if (hin) {
        var I = hin.I, ci = hin.ci;
        kx = N.maskW || (I[2] - I[0]) / ci.w; ky = (I[3] - I[1]) / ci.h;
        ix = ((I[0] + I[2]) / 2 - ci.w / 2) * scx; iy = -((I[1] + I[3]) / 2 - ci.h / 2) * scy;
    }
    for (k = 0; k < (hole.capW ? 1 : 2); k++) {
        var sp = HBArt.sprite(hole.g || 'tray', hole.n);
        sp.setScale(scx * kx, scy * ky);
        sp.setPosition(ox + ix, oy + iy + k * N.up * hole.h);
        st.addChild(sp);
    }
    if (hole.capW && hole.core) {
        var cr = hole.core, cw = Math.max(1, cr[2] - cr[0]), chh = Math.max(1, cr[3] - cr[1]), uh = (0.5 + N.up) * hole.h;
        var cap = HBArt.part(hole.g || 'tray', hole.n, cr[0], cr[1], cr[2], cr[3]);
        cap.setAnchorPoint(0.5, 0);
        cap.setScale(hole.capW / cw, uh / chh);
        cap.setPosition(0, 0);
        st.addChild(cap);
    }
    var clip = new cc.ClippingNode(st);
    clip.setAlphaThreshold(0.5);
    clip.setCascadeOpacityEnabled(true);
    clip.setPosition(hole.x, hole.y);
    ch.stopAllActions();
    if (par) {
        par.addChild(clip, z);
        ch.retain();
        ch.removeFromParent(false);
        clip.addChild(ch, 1);
        ch.release();
    } else clip.addChild(ch, 1);
    if (ch._ag) HBArt.frameTo(ch, gm.f);
    ch.setRotation(0);
    ch._sx = ch._sy = gm.s;
    var rx = gm.x - hole.x, ry = gm.y - hole.y;
    var nest = { clip: clip, x: rx, y: ry, s: gm.s, hole: hole };
    ch._nest = nest;
    if (hole.anim === false) { ch.setScale(gm.s); ch.setPosition(rx, ry); return nest; }
    // chui xuống ổ: từ cao hơn NEST.sink x cao lỗ (đúng chỗ hopInto đáp), lún quá 1 chút rồi nảy về vị trí nghỉ
    var h = hole.h, T = N.t, sk = hole.sink === undefined ? N.sink : hole.sink;
    ch.setPosition(rx, ry + sk * h);
    ch.setScale(gm.s * 1.06, gm.s * 0.94);
    var settle = cc.spawn(
        cc.sequence(cc.moveTo(T[0], cc.p(rx, ry - N.bob * h)).easing(cc.easeSineIn()),
                    cc.moveTo(T[1], cc.p(rx, ry + N.bob * 0.6 * h)).easing(cc.easeSineOut()),
                    cc.moveTo(T[2], cc.p(rx, ry)).easing(cc.easeSineInOut())),
        cc.sequence(cc.scaleTo(T[0], gm.s * 0.96, gm.s * 1.04), cc.scaleTo(T[1] + T[2], gm.s, gm.s).easing(cc.easeBackOut())));
    if (hole.delay > 0) {
        ch.setVisible(false);
        ch.runAction(cc.sequence(cc.delayTime(hole.delay), cc.callFunc(function () { ch.setVisible(true); }), settle));
    } else ch.runAction(settle);
    return nest;
};
/** Node bay / mờ cả khối của gà ngồi (clip nếu nằm trong ổ, không thì chính nó). */
HBBoard.nestNode = function (ch) { return ch && ch._nest ? ch._nest.clip : ch; };
/**
 * Khay 2 lớp như game gốc (ref_anh/lan4/57, anh 24/11): ring = bề dày viền màu NGOÀI lộ quanh khay trong (x ô, gốc ~0,05 - viền
 * mảnh); lớp trong = khay đủ ngăn màu lớp trong phủ đúng đường viền ô.
 */
HBBoard.LAYER = { ring: 0.07, peel: 0.32, fit: 0.28 };
/** Dựng lớp trong (khay màu `icol`, cùng ô) làm con z 2 của khay ngoài n (dựng với grow); trả node (node.cups = ngăn lớp trong). */
HBBoard.innerLayer = function (n, cells, C, icol) {
    var inn = HBArt.tray(icol, cells, C);
    inn._inner = true;
    inn.setCascadeOpacityEnabled(true);
    n.addChild(inn, 2);
    return inn;
};
/** Lỗ của gà LỚP TRONG khay 2 lớp: ngăn k của khay trong (HBBoard.innerLayer); hết lớp thì ngăn (lót liner_<màu> cũ đã gỡ 26/11). */
HBBoard.prototype._linerHole = function (t, k) {
    var ls = t.liners && (t.liners.length === 1 && t.liners[0]._inner ? t.liners[0] : t.liners[k]), cup = t.cups[k];
    return ls && ls._inner ? (ls.cups[k] || cup) : cup;
};

// ES5: hàm dựng khay gán riêng (giữ prototype gọn)
HBBoard.prototype._makeTray = function (i) {
    if (this.B.beh[i] === 1 && this._makeStone) { this._makeStone(i); return; }       // đợt 3: Stone 150
    var B = this.B, C = this.C, cells = B.cells[i], col = B.pc[i];
    var two = B.innerActive(i), n = HBArt.tray(col, cells, C, two ? { grow: HBBoard.LAYER.ring * C } : null), k, bx = -1, by = -1;
    var sx = 0, sy = 0;
    // Journey A3: quầng sáng khay (kit element/tray_glow) TẮT - anh 24/11 "khay xanh, vàng cắt lỗi còn lem nhem 2 bên": các kiểu mảnh
    // quầng trong kit đậm nhạt khác nhau (cạnh alpha ~25, góc / cạnh khác 70-150) nên ghép theo ô ra từng khối loang
    if (this.J && HBBoard.J_TRAY_GLOW) n.addChild(HBArt.trayGlow(col, cells, C), -1);
    for (k = 0; k < cells.length; k++) {
        sx += cells[k][0] + 0.5; sy += cells[k][1] + 0.5;
        if (cells[k][1] > by || (cells[k][1] === by && cells[k][0] > bx)) { bx = cells[k][0]; by = cells[k][1]; }
    }
    n.setPosition(this._trayPos(i));
    this.layer.addChild(n, 10);
    var t = { node: n, cups: n.cups, gone: false, cx: sx / cells.length, cy: sy / cells.length, bx: bx, by: by, bcol: -2,
              liners: [], iseats: [], ifill: 0, ipend: 0, idone: false, peeled: false };
    this.trays[i] = t;
    // khay 2 lớp (màn 30+): lớp trong = NGUYÊN khay màu lớp trong (HBBoard.innerLayer) trong viền khay ngoài; lột khi đầy (_peel)
    if (two) t.liners.push(HBBoard.innerLayer(n, cells, C, B.ic[i]));
    if (B.arrow[i]) this._trayArrow(n, cells, B.arrow[i]);
    if (this._elemTray) this._elemTray(i);            // đợt 3 (HBElem): viền sao / băng / xích + ổ khoá
    this._syncTray(i);
};

/**
 * Mũi tên khay một chiều (màn 15+, MovementConstraint 1 ngang / 2 dọc) - kit element/arrow_double_*: đoạn ô LIỀN dài nhất theo
 * trục (hàng / cột; bằng nhau thì lấy giữa các đoạn); >= 2 ô: arrow_double_long Scale9 ngang (khay dọc xoay 90°) dài 0,84 đoạn;
 * 1 ô: arrow_double_h / _v ngắn 0,74 ô. Nằm trên ngăn, dưới gà ngồi (gốc lan3/40).
 */
HBBoard.prototype._trayArrow = function (n, cells, dir) {
    var C = this.C, by = {}, k, key, best = 0, picks = [];
    for (k = 0; k < cells.length; k++) {
        key = dir === 1 ? cells[k][1] : cells[k][0];
        (by[key] = by[key] || []).push(dir === 1 ? cells[k][0] : cells[k][1]);
    }
    for (key in by) {
        if (!by.hasOwnProperty(key)) continue;
        var v = by[key].sort(function (a, b) { return a - b; }), a0 = v[0], j;
        for (j = 1; j <= v.length; j++) {
            if (j < v.length && v[j] === v[j - 1] + 1) continue;
            var len = v[j - 1] - a0 + 1;
            if (len > best) { best = len; picks = []; }
            if (len === best) picks.push([+key, (a0 + v[j - 1] + 1) / 2]);
            if (j < v.length) a0 = v[j];
        }
    }
    var cl = 0, ca = 0;
    for (k = 0; k < picks.length; k++) { cl += picks[k][0] + 0.5; ca += picks[k][1]; }
    cl /= picks.length; ca /= picks.length;
    var x = dir === 1 ? ca * C : cl * C, y = -(dir === 1 ? cl : ca) * C, s;
    if (best >= 2 && HBArt.has('element', 'arrow_double_long')) {
        // dài 0,88 đoạn như gốc (lan3/40); kit v2 đầu tam giác to nhọn (gen/cut_arrow2.py, anh 24/11 "nhìn như cụt 2 đầu")
        // anh 24/11 lần 2 "có mũi tên nhọn, có mũi tên thì đứt đầu ... thân to hơn": kit v3 thân x2 (gen/raw/arrow3.png); KHÔNG
        // Scale9 (đường nối đầu - thân hở trên JSB): 3 mảnh cùng ảnh - đầu trái / thân giãn ngang / đầu phải, thân giãn lấn dưới 2
        // đầu OV px -> liền một khối. Đầu = lề 9-slice cũ nine.json [.., phải 163, .., trái 162] (đầu tới chỗ thân + 6)
        var li = HBArt.info('element', 'arrow_double_long'), L = best * C * 0.88, H = C * 0.36 * li.h / ((li.bbox ? li.bbox[3] - li.bbox[1] : li.h) || 1);
        var Wt = L * li.w / ((li.bbox ? li.bbox[2] - li.bbox[0] : li.w) || 1), k = H / li.h, hl = 162, hr = 163, OV = 6;
        var m0 = li.w - hl - hr, mw = Math.max(1, Wt - (hl + hr) * k);
        s = new cc.Node();
        var al = HBArt.sprite('element', 'arrow_double_long'), am = HBArt.sprite('element', 'arrow_double_long'), ar = HBArt.sprite('element', 'arrow_double_long');
        if (al.setTextureRect) {
            al.setTextureRect(HBArt.rectOf('element', 'arrow_double_long', 0, 0, hl, li.h));
            am.setTextureRect(HBArt.rectOf('element', 'arrow_double_long', hl, 0, m0, li.h));      // chỉ đoạn thân đều
            ar.setTextureRect(HBArt.rectOf('element', 'arrow_double_long', li.w - hr, 0, hr, li.h));
        }
        al.setAnchorPoint(0, 0.5); al.setScale(k); al.setPosition(-Wt / 2, 0);
        ar.setAnchorPoint(1, 0.5); ar.setScale(k); ar.setPosition(Wt / 2, 0);
        am.setScale((mw + 2 * OV * k) / m0, k); am.setPosition(-Wt / 2 + hl * k + mw / 2, 0);        // lấn OV dưới mỗi đầu
        s.addChild(am, 0); s.addChild(al, 1); s.addChild(ar, 1);
        if (dir === 2) s.setRotation(90);
    } else {
        var sn = dir === 1 ? 'arrow_double_h' : 'arrow_double_v', si = HBArt.info('element', sn), sb = si && si.bbox;
        if (dir === 1) s = HBArt.spriteW('element', sn, C * 0.74 * (sb ? si.w / (sb[2] - sb[0]) : 1));
        else { s = HBArt.spriteW('element', sn, 10); var kh = C * 0.74 / ((sb ? sb[3] - sb[1] : si ? si.h : 10) || 1); s.setScale(kh); s._sx = s._sy = kh; }
    }
    s.setPosition(x, y);
    s._mk = 'arrow';
    n.addChild(s, 1);
    n._arrow = s;
};

/** Huy hiệu số khay (kit badge2): đĩa ĐẶC màu col (khay 2 lớp: màu lớp đang nhận), góc dưới phải ô cuối; dựng lại khi đổi lớp. */
HBBoard.prototype._trayBadge = function (i, col) {
    var t = this.trays[i], n = t.node, C = this.C, bx = t.bx, by = t.by;
    if (t.badge) { t.badge.removeFromParent(true); t.shadow.removeFromParent(true); t.label.removeFromParent(true); }
    // đĩa ĐẶC màu khay, đường kính 40 % cạnh ô; số trắng viền = màu x 0,42 (khay trắng: số teal viền trắng); bóng tối mờ 1,14x
    var bn = 'badge_' + HBArt.kc(col), bi = HBArt.info('badge2', bn), bb = bi && bi.bbox, dia = C * 0.40;
    var bwImg = dia * (bb ? bi.w / (bb[2] - bb[0]) : 1), px = (bx + 1) * C - dia * 0.5 - C * 0.02, py = -(by + 1) * C + dia * 0.5 + C * 0.02;
    var sh = HBArt.spriteW('badge2', bn, bwImg * 1.14);
    sh.setColor(cc.color(0, 0, 0)); sh.setOpacity(70);
    sh.setPosition(px, py - C * 0.02);
    n.addChild(sh, 5);
    var bd = HBArt.spriteW('badge2', bn, bwImg);
    bd.setPosition(px, py);
    bd._mk = 'tray' + i;
    n.addChild(bd, 6);
    var rgb = HBArt.TRAY_RGB[col] || [120, 120, 120], white = HBArt.kc(col) === 'white';
    var lb = HBArt.label('0', HBArt.capSize(dia * 0.46), white ? { color: HBArt.TEAL, edge: [255, 255, 255], ow: 0.1, mk: 'tray' + i + '/t' } :
                        { edge: [Math.round(rgb[0] * 0.42), Math.round(rgb[1] * 0.42), Math.round(rgb[2] * 0.42)], ow: 0.1, mk: 'tray' + i + '/t' });
    HBArt.onFace(lb, 'badge2', bn, bd);
    n.addChild(lb, 7);
    if (t.bcol !== -2) { HBFx.punch(bd, 1.25); }
    t.badge = bd; t.shadow = sh; t.label = lb; t.bcol = col;
};

// ================================================================ Journey "Lantern Trail" (cụm 2) - phía bàn
/**
 * Số đo mockup kit/mock916_a3/mj_game (tools/hopbox_ui/measure_jgame.py -> mock_layout_jgame.json), px 1080 x 1920 y XUỐNG,
 * HỘP ALPHA [x0, y0, x1, y1]. HUD: back · avatar (3 mặt theo giờ còn) · thanh giờ 2 đoạn (ô giờ | rãnh + ruột + 3 sao) · cài đặt;
 * biển "JOURNEY N" giữa dưới thanh; viên đếm (vật sự kiện + vịt Derby) dưới biển; kệ booster_a3 + 3 ô; bàn A3 + quầng khay.
 * Kit chưa có biển đỏ treo 2 đèn lồng như mockup -> tạm jl/title_plaque cùng hộp (kit/CAN_THEM.md); có `jl/level_plaque` thì
 * tự dùng. Kệ kit (sơn mài tím, ô nướng sẵn cách 350 px nguồn) khác kệ gỗ mockup -> phóng 0,806 cho ô nướng sẵn trùng tâm 3 ô
 * mockup (cách 282) và nấp sau ô; hai đầu kệ tràn mép màn (CAN_THEM).
 */
HBBoard.JL = {
    back: [19, 17, 120, 119], settings: [967, 17, 1069, 120], avatar: [147, 16, 260, 127],
    bar: [286, 23, 940, 102], barSplit: 489,       // thanh giờ: ô giờ (đoạn 1) | rãnh (đoạn 2) giãn riêng (mockup ô giờ rộng hơn kit)
    // anh 25/11 "lõi progress chưa vào đúng nền bên dưới (hơi thấp hơn)", "cụm progress và sao dịch sang trái và lên trên": đo điểm
    // ảnh rãnh tối trong thanh (hopbox-tmp/safe): rãnh x 417..846 (+ barDx -69,5 -> 486,5..915,5), y 49..76 -> ruột (cũ 490..930 x
    // 51..81: thấp 2 px, đầy thì thò quá đầu phải rãnh 14 px) khớp rãnh, sao giữa dọc rãnh
    fill: [488, 49, 914.5, 77],                    // ruột khi đầy (hộp alpha), co từ phải theo giờ còn
    // anh 24/11: sao "cho vào giữa thanh" -> tâm sao = tâm dọc ruột (66; trước 55,8 lồi lên mép trên)
    stars: [602.5, 721, 852.5], starY: 63, starW: 45, timeCap: 32, timeY: 61.5,
    // anh 24/11 "con gà cam bên trái thanh progress có tác dụng gì, không có thì bỏ và cho thanh ra giữa": avatar chỉ đổi mặt theo giờ
    // (trang trí) -> bỏ; cả cụm thanh dời ngang cho tâm thanh (286..940) = tâm khoảng giữa BACK .. cài đặt (120..967)
    barDx: (120 + 967) / 2 - (286 + 940) / 2, warnSec: 20,
    plaque: [379, 134, 709, 219], plaqueS: 0.69, plaqueCap: 30, plaqueT: [544, 171],   // plaqueT = tâm chữ mockup
    pill: [326, 224, 755, 306], pillS: 0.656,
    item: [374, 238, 433, 294], itemT: [474.5, 264], duck: [577, 229, 640, 293], duckT: [680.5, 264], ctrCap: 30, ctrHalf: 25.5,
    top: 316, coopTop: 290, shelfTop: 1497,
    // kệ kit đợt 6 (booster_a3/booster_shelf.json): kệ gỗ TRỐNG vẽ rộng đúng 1080, mép trên ảnh y 1481,6 -> tâm ảnh y 1481,6 + 288 / 2
    shelf: [540, 1625.6, 1080], slots: [[262, 1628.5], [544, 1628.5], [826.5, 1628.5]], slotA: [231, 183], slotW: [230, 230, 233],
    slotK: 0.73,
    // biển đỏ 2 đèn lồng kit đợt 6 (journey_a3/jl_level_plaque.json): ảnh 1476 x 472 vẽ vào hộp 340..747 x 103..232 (tỉ lệ đều
    // 0,2757), chữ ở face_center (738, 263) ảnh nguồn
    lplaque: { k: 0.2757, box: [340, 103, 747, 232], fc: [738, 263], body: [134, 1344] },
    // trong ô (gốc = tâm ô, y LÊN): icon [dx, dy, rộng alpha], huy hiệu đỏ [dx, dy, rộng alpha] góc dưới phải; shrinker = súng bắp
    // kit đợt 6 (booster_a3/booster_shrinker)
    iconA: { magnet: [-4, 4.5, 134], claw: [1, 0, 140], shrinker: [-3.5, 1.5, 148] }, badgeA: [80, -53.5, 77.5], badgeX: [79, 79.5, 81], badgeCap: 35
};
/** Giờ kiểu gốc: "2m0s", "7m40s", "45s". */
HBBoard.jTime = function (s) {
    s = Math.max(0, s | 0);
    var m = Math.floor(s / 60);
    return (m > 0 ? m + 'm' : '') + (s % 60) + 's';
};
HBBoard.prototype._jInit = function () {
    var J = HBBoard.JL, L = this.L, o = {}, k;
    for (k in L) if (L.hasOwnProperty(k)) o[k] = L[k];
    o.top = J.top; o.coopTop = J.coopTop; o.shelfTop = J.shelfTop; o.shelf = J.shelf; o.slots = J.slots; o.slot = J.slotA;
    this.L = o;
    this.jt = Math.max(1, +this.opt.time || 120);
    this.jLit = 3;
    this._jSec = -1;
    this._jBlink = 0;
    this._jOut = false;
    this._jWarn = false;
};
/** Số sao theo giờ CÒN (HBJourney.stars: > 50 % 3, > 25 % 2, > 0 1, hết giờ 0). */
HBBoard.prototype._jStars = function () {
    var left = Math.max(0, this.jt - this.secs);
    if (typeof HBJourney !== 'undefined' && HBJourney.table && HBJourney.table()) return HBJourney.stars(left, this.jt);
    var r = left / this.jt;
    return r <= 0 ? 0 : (r <= 0.25 ? 1 : (r <= 0.5 ? 2 : 3));
};
HBBoard.prototype._jX = function (x) { return 540 + (x - 540) * this.u; };
HBBoard.prototype._jY = function (y) { return this.TY - y * this.u; };

/** Thanh giờ (2 đoạn) + ruột + 3 sao + chữ giờ vào `par` dời (dx, dy); trả {bar, fill, stars[], time}. Dùng cho HUD và hướng dẫn. */
HBBoard.prototype._jBarGroup = function (par, dx, dy, z) {
    var J = HBBoard.JL, u = this.u, self = this, out = { stars: [] }, i;
    var it = HBArt.info('jl', 'timer_bar');
    if (!it) return out;
    var bb = it.bbox || [0, 0, it.w, it.h], sk = it.s || 1, k = (J.bar[3] - J.bar[1]) * u / (bb[3] - bb[1]);
    // kit (px nguồn 1058 x 198): ô giờ 27..326, vách ngăn tới 358,6, rãnh 360..990, đầu bo phải 990..1058
    var xs = Math.round(358.6 * sk);
    var wA = (J.barSplit - J.bar[0]) * u + bb[0] * k, wB = (J.bar[2] - J.barSplit) * u + (it.w - bb[2]) * k;
    var bar = HBArt.nineSeg('jl', 'timer_bar', [{ x0: 0, x1: xs, w: wA, l: Math.round(60 * sk), r: Math.round(58.6 * sk) },
                                                 { x0: xs, x1: it.w, w: wB, l: Math.round(4 * sk), r: Math.round(68 * sk) }], k);
    var left = this._jX(J.bar[0]) - bb[0] * k;
    bar.setPosition(left + (wA + wB) / 2 + dx, this._jY((J.bar[1] + J.bar[3]) / 2) + ((bb[1] + bb[3]) / 2 - it.h / 2) * k + dy);
    par.addChild(bar, z);
    out.bar = bar;
    // ruột: cc.ProgressTimer TYPE_BAR mặt cắt thẳng (anh 24/11 "phải dùng progress của cocos", luật progress-bar-mat-cat-thang)
    // bọc ruột DÀI đúng khổ JL.fill (kit gen/mk_jfill.py: 3-slice ảnh ruột Codex); thiếu ảnh dài thì 9-slice cũ
    var fl2 = HBArt.info('jl', 'timer_fill_long'), fi = fl2 ? null : HBArt.info('jl', 'timer_fill');
    var fx0 = this._jX(J.fill[0]), fwD = (J.fill[2] - J.fill[0]) * u;
    if (fl2) {
        var pt = new cc.ProgressTimer(HBArt.sprite('jl', 'timer_fill_long'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScale(fwD / fl2.w, (J.fill[3] - J.fill[1]) * u / fl2.h);
        pt.setPosition(fx0 + fwD / 2 + dx, this._jY((J.fill[1] + J.fill[3]) / 2) + dy);     // neo giữa (neo ProgressTimer khác máy)
        pt.setPercentage(100);
        par.addChild(pt, z + 1);
        out.fill = pt; out.pt = pt; out.fw = fwD;
    }
    if (fi) {
        var fb = fi.bbox || [0, 0, fi.w, fi.h], fk = (J.fill[3] - J.fill[1]) * u / (fb[3] - fb[1]);
        var fm = (fi.w - (fb[2] - fb[0])) * fk, fw = (J.fill[2] - J.fill[0]) * u;
        var fill = HBArt.nine('jl', 'timer_fill', fw + fm, fi.h * fk, 45, fk);
        fill.setAnchorPoint(0, 0.5);
        fill.setPosition(this._jX(J.fill[0]) - fb[0] * fk + dx, this._jY((J.fill[1] + J.fill[3]) / 2) + ((fb[1] + fb[3]) / 2 - fi.h / 2) * fk + dy);
        par.addChild(fill, z + 1);
        out.fill = fill; out.fw = fw; out.fm = fm; out.fk = fk; out.fmin = Math.max(1, 82 * fk - fm);
    }
    // 3 sao như GỐC (ref_anh lan8_journey/96: sao sát nhau ở nửa trái rãnh): MÉP TRÁI sao i đúng mốc giờ còn t_i (0 / 25 / 50 %,
    // HBJourney stars) trên ruột -> ruột co qua sao nào thì sao đó tối đúng lúc mất sao
    var TS = typeof HBJourney !== 'undefined' && HBJourney.table && HBJourney.table() ? HBJourney.table().stars : null;
    var tS = [0, TS ? TS[0] : 0.25, TS ? TS[1] : 0.5], hw = J.starW * u / 2;
    for (i = 0; i < 3; i++) {
        var x = fx0 + tS[i] * fwD + hw + dx, y = this._jY(J.starY) + dy;
        var off = HBArt.spriteA('jl', 'star_off', J.starW * 1.02 * u);
        HBArt.atBBox(off, x, y, 'jl', 'star_off');
        off.setVisible(false);
        par.addChild(off, z + 2);
        var on = HBArt.spriteA('jl', 'star_on', J.starW * u);
        HBArt.atBBox(on, x, y, 'jl', 'star_on');
        par.addChild(on, z + 3);
        out.stars.push({ on: on, off: off });
    }
    // chữ giờ giữa MẶT ô giờ (luật căn giữa; ô giờ kit 27..326 px nguồn)
    var fx0 = left + 27 * sk * k, fx1 = left + wA - (xs - 326 * sk) * k;
    var tl = HBArt.label(HBBoard.jTime(Math.ceil(this.jt - this.secs - 1e-6)), HBArt.capSize(J.timeCap * u),
                         { edge: [21, 18, 43], w: (fx1 - fx0) * 0.92 });
    tl.setPosition((fx0 + fx1) / 2 + dx, this._jY(J.timeY) + dy);
    par.addChild(tl, z + 3);
    out.time = tl;
    out.timeX = (fx0 + fx1) / 2;
    return out;
};

HBBoard.prototype._buildJHud = function () {
    var J = HBBoard.JL, u = this.u, st = this.stage, self = this, i, b;
    function bc(q) { return { x: (q[0] + q[2]) / 2, y: (q[1] + q[3]) / 2, w: q[2] - q[0], h: q[3] - q[1] }; }
    this.hud = [];
    // nút back / cài đặt sơn mài: neo góc như bản A1 (x thu theo u về mép màn)
    b = bc(J.back);
    var bk = HBArt.spriteA('jl', 'btn_back', b.w * u);
    HBArt.atBBox(bk, b.x * u, this._jY(b.y), 'jl', 'btn_back');
    st.addChild(bk, 40);
    this.btns.push({ node: bk, x: b.x * u, y: this._jY(b.y), w: b.w * u + 20, h: b.h * u + 20, on: true, cb: function () { self.onBack(); } });
    b = bc(J.settings);
    var sx = 1080 - (1080 - b.x) * u, se = HBArt.spriteA('jl', 'btn_settings', b.w * u);
    HBArt.atBBox(se, sx, this._jY(b.y), 'jl', 'btn_settings');
    st.addChild(se, 40);
    this.btns.push({ node: se, x: sx, y: this._jY(b.y), w: b.w * u + 20, h: b.h * u + 20, on: true,
                     cb: function () { HBPopups.settings(self, true); } });
    // avatar gà cam (chỉ đổi mặt theo giờ, không tác dụng): bỏ theo anh 24/11; thanh giờ ra giữa (JL.barDx)
    this.jAv = null;
    this.hud.push(bk, se);
    // thanh giờ + ruột + sao + chữ giờ
    var g = this._jBarGroup(st, J.barDx * u, 0, 40);
    this.jBar = g;
    this.jTimeLb = g.time;
    for (i = 0; i < g.stars.length; i++) {
        // sao sáng lấp lánh lệch pha (repeatForever ngoài cùng)
        var on = g.stars[i].on, k = on._sx || 1;
        on.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.4 + 0.35 * i), cc.scaleTo(0.12, k * 1.22).easing(cc.easeSineOut()),
                                                  cc.scaleTo(0.2, k).easing(cc.easeSineIn()))));
    }
    // biển "JOURNEY N" (kit chưa có biển đỏ 2 đèn lồng của mockup -> title_plaque cùng hộp)
    b = bc(J.plaque);
    var pn = HBArt.has('jl', 'level_plaque') ? 'level_plaque' : 'title_plaque', pl;
    var LP = J.lplaque, lpi = pn === 'level_plaque' ? HBArt.info('jl', pn) : null, pk = 0, pcx = 0, pcy = 0;
    if (lpi) {
        // ảnh nguyên vào hộp kit (tỉ lệ đều), tâm ảnh = tâm hộp
        pk = LP.k * u * 1476 / lpi.w;
        pl = HBArt.spriteW('jl', pn, lpi.w * pk);
        pcx = this._jX((LP.box[0] + LP.box[2]) / 2); pcy = this._jY((LP.box[1] + LP.box[3]) / 2);
        pl.setPosition(pcx, pcy);
    } else {
        // biển tạm title_plaque: cùng cỡ thân biển mockup, TÂM MẶT biển = tâm chữ mockup (biển đỏ mockup gờ dưới dày, mặt cao hơn tâm)
        pl = HBArt.nineBox('jl', pn, b.w * u, b.h * u, J.plaqueS * u, 62);
        var pf0 = HBArt.faceOff('jl', pn, pl);
        pl.setPosition(this._jX(J.plaqueT[0]) - pf0.x, this._jY(J.plaqueT[1]) - pf0.y);
    }
    pl._mk = 'jgame.plaque';
    st.addChild(pl, 40);
    var pf = HBArt.faceOff('jl', pn, pl);
    var pt = HBArt.label(HBText.J.JOURNEY + ' ' + (this.opt.jn | 0), HBArt.capSize(J.plaqueCap * u),
                         { w: lpi ? (LP.body[1] - LP.body[0]) * pk * 0.86 : pf.w * 0.9, color: [252, 245, 221], edge: [120, 36, 18], mk: 'jgame.plaque/t' });
    HBArt.onFace(pt, 'jl', pn, pl);         // level_plaque: art.json face = mặt đỏ giữa 2 gờ vàng đo trên điểm ảnh (pack_atlas FACE_INSCRIBED)
    st.addChild(pt, 41);
    this.hud.push(pl, pt);
    this._buildJCounters();
    // bong bóng QC: Journey không có (gốc lan9 #30: Journey không QC trong bàn) - giữ ô rỗng cho mã chung
    this.rvSlot = { x: sx, y: this._jY(b.y), w: 100 * u };
    this.rvBtn = { node: new cc.Node(), x: sx, y: this._jY(b.y), w: 1, h: 1, on: false, cb: function () { } };
    this.rvBtn.node.setVisible(false);
    st.addChild(this.rvBtn.node, 40);
    this.btns.push(this.rvBtn);
};

/** Viên đếm Journey (mockup: 1 viên dài, vật sự kiện "x0" + vịt "x0"); chỉ 1 loại thì cặp đó vào giữa viên. */
HBBoard.prototype._buildJCounters = function () {
    var J = HBBoard.JL, u = this.u, st = this.stage, rows = [], i;
    this.ctr = {};
    var inm = this.evTheme ? (this.evTheme === 'corn' ? 'corn_cob_big' : this.evTheme + '_big') : '';
    if (inm && HBArt.has('event', inm)) rows.push('item');
    if (this.derby) rows.push('duck');
    if (!rows.length) return;
    var pb = J.pill;
    var pill = HBArt.atBox(HBArt.nineBox('jl', 'counter_pill', (pb[2] - pb[0]) * u, (pb[3] - pb[1]) * u, J.pillS * u, 74),
                           this._jX((pb[0] + pb[2]) / 2), this._jY((pb[1] + pb[3]) / 2));
    st.addChild(pill, 40);
    this.hud.push(pill);
    for (i = 0; i < rows.length; i++) {
        var r = rows[i], ib = r === 'item' ? J.item : J.duck, tp = r === 'item' ? J.itemT : J.duckT;
        var sh = rows.length === 1 ? (pb[0] + pb[2]) / 2 - (ib[0] + tp[0] + J.ctrHalf) / 2 : 0;
        var icx = this._jX((ib[0] + ib[2]) / 2 + sh), icy = this._jY((ib[1] + ib[3]) / 2), iw = (ib[2] - ib[0]) * u, ic;
        if (r === 'item') { ic = HBArt.spriteA('event', inm, iw); HBArt.atBBox(ic, icx, icy, 'event', inm); }
        else { ic = HBArt.spriteA('duck', 'stand', iw); HBArt.atBBox(ic, icx, icy, 'duck', 'stand'); }
        st.addChild(ic, 41);
        // số đếm trắng viền xanh đêm (Baloo; chữ hoa 30 cho '0' cao 32 + bề ngang 'x0' như mockup - Fredoka hẹp hơn 9 px)
        var lb = HBArt.label('x0', HBArt.capSize(J.ctrCap * u), { edge: [20, 24, 66] });
        lb.setPosition(this._jX(tp[0] + sh), this._jY(tp[1]));
        st.addChild(lb, 42);
        this.hud.push(ic, lb);
        this.ctr[r] = { node: ic, label: lb, n: 0, at: cc.p(icx, icy), w: iw * 1.6 };
        // nhân vật động: vịt chớp mắt / vui, bắp nảy nhẹ (đổi khung / nhún tại chỗ - hộp không trôi)
        if (r === 'duck' && HBArt.hasFrame && HBArt.hasFrame('duck', 'blink')) {
            (function (d) {
                d.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.6), cc.callFunc(function () { HBArt.frameTo(d, 'blink'); }),
                    cc.delayTime(0.14), cc.callFunc(function () { HBArt.frameTo(d, 'stand'); }))));
            })(ic);
        } else {
            var k0 = ic._sx || 1;
            ic.runAction(cc.repeatForever(cc.sequence(cc.delayTime(3.1), cc.scaleTo(0.14, k0 * 1.08, k0 * 0.94),
                                                      cc.scaleTo(0.2, k0 * 0.97, k0 * 1.05), cc.scaleTo(0.16, k0))));
        }
    }
};

/** Ô booster Journey: icon + huy hiệu theo hộp alpha mockup mj_game (huy hiệu góc DƯỚI phải). */
HBBoard.prototype._jSlotIcons = function (s, i, P) {
    var J = HBBoard.JL, u = this.u, n = s.node, ia = J.iconA[s.k] || J.iconA.claw, nm = 'ic_' + s.k;
    var ic = HBArt.spriteA('ui', nm, ia[2] * u);
    HBArt.atBBox(ic, ia[0] * u, ia[1] * u, 'ui', nm);
    n.addChild(ic, 1);
    s.kids.push(ic);
    var cnt = P.boost[s.k] | 0, bn = cnt > 0 ? 'badge_count_red' : 'badge_plus', B = J.badgeA;
    var bd = HBArt.spriteA('badge', bn, B[2] * u);
    HBArt.atBBox(bd, (J.badgeX[i] || B[0]) * u, B[1] * u, 'badge', bn);
    n.addChild(bd, 4);
    s.kids.push(bd);
    if (cnt > 0) {
        bd._mk = 'jgame.badge' + i;
        var bt = HBArt.label(String(cnt), HBArt.capSize(J.badgeCap * u), { edge: [110, 12, 12], mk: 'jgame.badge' + i + '/t' });
        HBArt.onFace(bt, 'badge', 'badge_count_red', bd);
        n.addChild(bt, 5);
        s.kids.push(bt);
    }
};

/** Mỗi khung khi đang chơi: chữ giờ, ruột, sao rơi, mặt avatar (chớp mắt / lim dim khi đứng yên lâu). */
HBBoard.prototype._jTick = function (dt) {
    var T = this.jt, left = Math.max(0, T - this.secs), sec = Math.ceil(left - 1e-6), g = this.jBar;
    if (!g) return;
    if (sec !== this._jSec) {
        this._jSec = sec;
        if (g.time) {
            g.time.setText(HBBoard.jTime(sec));
            if (sec <= 10 && sec > 0) { HBFx.punch(g.time, 1.1); HBSound.play('timer_tick'); }
            // anh 24/11 "còn 20s thì chuyển đỏ và nháy nhẹ": chữ giờ đỏ, nháy đỏ <-> hồng nhạt 0,45 s (đổi màu, không đụng opacity:
            // nhãn là cc.Node không cascade)
            if (sec <= HBBoard.JL.warnSec && !this._jWarn) {
                this._jWarn = true;
                var tl = g.time;
                tl.setTextColor([255, 72, 60]);
                tl.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.45), cc.callFunc(function () { tl.setTextColor([255, 176, 168]); }),
                    cc.delayTime(0.45), cc.callFunc(function () { tl.setTextColor([255, 72, 60]); }))));
            }
        }
    }
    this._jSetFill(g, left / T);
    var lit = this._jStars();
    while (this.jLit > lit) { this.jLit--; this._jLoseStar(this.jLit); }
    var f = left / T, face = f > 0.5 ? 'normal' : (f > 0.2 ? 'bored' : 'asleep');
    if (face === 'normal' && (this.think || 0) > 8) face = 'bored';      // đứng yên lâu: lim dim (gốc lan8 #25)
    this._jBlink += dt;
    if (face === 'normal' && this._jBlink > 3.4) face = 'asleep';        // chớp mắt
    if (this._jBlink > 3.52) this._jBlink = 0;
    this._jFace(face);
    if (left <= 0 && !this._jOut) {
        // hết giờ: không thua (gốc "the timer running out won't make you fail"), chỉ thanh rung nhẹ
        this._jOut = true;
        if (g.bar) g.bar.runAction(cc.sequence(cc.moveBy(0.05, cc.p(-6, 0)), cc.moveBy(0.1, cc.p(12, 0)), cc.moveBy(0.05, cc.p(-6, 0))));
    }
};
HBBoard.prototype._jSetFill = function (g, frac) {
    var fl = g && g.fill;
    if (!fl) return;
    if (g.pt) { g.pt.setPercentage(100 * Math.max(0, Math.min(1, frac))); return; }
    var w = g.fw * Math.max(0, Math.min(1, frac));
    if (w <= 0.5) { fl.setVisible(false); return; }
    fl.setVisible(true);
    w = Math.max(w, g.fmin);
    if (Math.abs(w - (g._w || 0)) < 0.5) return;
    g._w = w;
    var img = w + g.fm;
    if (fl._nineK) fl.setContentSize(cc.size(img / fl._nineK, fl.getContentSize().height));
    else { var fi = HBArt.info('jl', 'timer_fill'); if (fi) fl.setScaleX(img / fi.w); }
};
HBBoard.prototype._jLoseStar = function (i) {
    var s = this.jBar && this.jBar.stars[i];
    if (!s) return;
    var on = s.on, k = on._sx || 1;
    s.off.setVisible(true);
    HBFx.punch(s.off, 1.2);
    on.stopAllActions();
    on.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, k * 1.6), cc.fadeOut(0.35), cc.moveBy(0.35, cc.p(0, -26 * this.u))),
                             cc.callFunc(function () { on.setVisible(false); })));
    HBFx.burst(this.stage, on.getPositionX(), on.getPositionY(), { n: 6, names: ['sparkle'], r: 40 * this.u, size: 18 * this.u, z: 86 });
};
HBBoard.prototype._jFace = function (f) {
    if (!this.jAv || f === this.jFaceNow || !this.jAv[f]) return;
    this.jAv[this.jFaceNow].setVisible(false);
    this.jAv[f].setVisible(true);
    this.jFaceNow = f;
};

/** Vào màn Journey: không bước màn chính; lần đầu: hướng dẫn đồng hồ (gốc lan7/84). */
HBBoard.prototype._jBefore = function (P) {
    var self = this;
    this._syncSlots();
    var go = function () { self.state = 'play'; self._afterFlow(); };
    if (!P.seen.j_timer && HBText.J && HBText.J.GUIDE_TIMER) {
        P.seen.j_timer = 1;
        HBSave.flush();
        this._jTimerTip(go);
        return;
    }
    go();
};
/** Hướng dẫn đồng hồ: màn tối, bản sao thanh giờ sáng tại chỗ, bóng thoại đuôi trên chỉ vào thanh, "Tap to Continue". */
HBBoard.prototype._jTimerTip = function (done) {
    var p = new HBUi.Pop(this, 0, 0, { panel: false, dim: 160, closable: true }), bx0 = 540, by0 = p.box.getPositionY(), J = HBBoard.JL, u = this.u;
    var g = this._jBarGroup(p.box, -bx0 + J.barDx * u, -by0, 2), i;
    if (g.bar) g.bar._noStagger = true;
    if (g.fill) g.fill._noStagger = true;
    if (g.time) g.time._noStagger = true;
    for (i = 0; i < g.stars.length; i++) { g.stars[i].on._noStagger = true; g.stars[i].off._noStagger = true; }
    var bw = 760, bi = HBArt.info('guide', 'bubble_tail_top'), bb = bi && bi.bbox ? bi.bbox : [0, 0, 636, 351];
    var bub = HBArt.spriteW('guide', 'bubble_tail_top', bw * (bi ? bi.w / (bb[2] - bb[0]) : 1)), k = bub._sy || 1;
    var bh = (bb[3] - bb[1]) * k, tipY = this._jY(J.bar[3]) - 10 * u;
    HBArt.atBBox(bub, this._jX((J.fill[0] + J.fill[2]) / 2) + J.barDx * u - bx0 - 60, tipY - bh / 2 - by0, 'guide', 'bubble_tail_top');
    p.box.addChild(bub, 3);
    var f = HBArt.faceOff('guide', 'bubble_tail_top', bub);
    var lb = HBArt.label(HBText.J.GUIDE_TIMER, 38, { plain: true, wrap: f.w * 0.88 });
    lb.setPosition(bub.getPositionX() + f.x, bub.getPositionY() + f.y);
    p.box.addChild(lb, 4);
    var tc = HBArt.label(HBText.TAP_CONTINUE, HBArt.capSize(34));
    // ván gỗ trước kệ booster, dưới icon (gốc ảnh 84; TEST_MAY_V4 ⚪8: trước dưới bóng thoại = đè hàng ô trên cùng) - cùng chỗ spotTip
    tc.setPosition(0, this._tapContY() - by0);
    p.box.addChild(tc, 4);
    tc.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 110), cc.fadeTo(0.6, 255))));
    p.onClose = done;                     // đóng kiểu nào (chạm / Back / close) cũng vào chơi
    p.tapAnywhere(function () { p.closeFx(); });
    p.open();
};

/** Thắng màn Journey: sao theo giờ còn -> HBJUi.won (Challenge Complete + rương + nút kế); thiếu HBJUi thì về bản đồ / sảnh. */
HBBoard.prototype._jWin = function () {
    var stars = this._jStars();
    HBSound.play('win');
    cc.log('HBJWIN j' + (this.opt.jn | 0) + ' secs ' + Math.round(this.secs) + ' stars ' + stars);
    if (this._log) this._log.push('jwin:' + (this.opt.jn | 0) + ':' + stars);
    var r = { jn: this.opt.jn | 0, secs: this.secs, time: this.jt, stars: stars, items: this.got.items, ducks: this.got.ducks,
              eaten: this.B.eaten, pinata: this.B.pinataGot | 0 };
    if (typeof HBJUi !== 'undefined' && HBJUi.won) HBJUi.won(this, r);
    else this.toLobby();
};
