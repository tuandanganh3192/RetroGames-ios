// FILE: src/jsGames/ManorMysteries/MNLobby.js
/**
 * Sảnh Manor Mysteries - dựng GIỐNG HỆT cột sảnh mockup t6 (anh chọn 30/11; E:\HHT\_out\detective\themes\t6_manor.png, quy
 * về 1080 x 2411 ở manor-art/meas/t6_lobby_1080.png). Toạ độ / cỡ trong LO, CL đo bằng script trên mockup đó (gốc trên-trái,
 * y xuống), đầu sảnh neo TY (dưới tai thỏ); lưới thẻ cuộn tới đáy màn (mockup không có nút PLAY).
 *
 * Mảnh (Codex vẽ lại từ chính crop t6, tools/mn/cut_t6.py -> ui/t_*.webp): đầu sảnh t_head (Hale chibi ló trên logo, dinh thự,
 * nhà kính, đèn, hoa hồng), pill khiên HUD, bánh răng, 5 tab ALL / EASY / MEDIUM / HARD / EXPERT (mỗi tab một ảnh, chữ sẵn),
 * tấm "x / y solved" + hoa văn, khung thẻ da (t_card), ruy băng SOLVED / NEW!, ổ khoá + pill khiên số khiên mở vụ, pill cỡ,
 * 18 tranh sơ đồ mặt bằng t_plan_* (mỗi vụ chọn theo tên). Mọi sprite co ĐỀU 2 trục.
 *
 * Tab (MNSave.TABS): ALL = 150 vụ theo thứ tự mức, EASY = rất dễ 5x5 + dễ 6x6, MEDIUM / HARD / EXPERT = một mức.
 * Cuộn: một listener (MNUi.listen), kéo > 14 đv = cuộn, thả có quán tính; dải che trên vùng thẻ là chính nền nỉ (bg_felt,
 * setTextureRect). Sảnh KHÔNG có banner. Hiệu ứng vào sảnh: HUD trượt, logo lấp lánh, tab bung lần lượt, thẻ bung theo hàng,
 * khiên đếm số.
 */
var MNLobby = cc.Layer.extend({
    // ---- số đo mockup t6 (1080 x 2411, y xuống): tâm (x, y) + bề rộng hiện
    LO: {
        // anh 01/12: nút BACK góc trên trái (cùng kiểu bàn chơi: b_back 124 ở x 81,5), pill khiên dời sang phải nút
        back: [117, 107, 146], hud: [177, 107, 288], hudTx: [190, 106, 70], gear: [973, 107, 144],     // đo tờ A / B / S5 (02/12)
        tabs: [[125, 216], [335, 211.5], [548.5, 220], [758, 195.5], [962, 216.5]], tabY: 822,
        plate: [540.5, 948, 553], plateOrn: [[179.5, 943, 141.5], [904, 943.5, 138]], plateTx: [546.5, 946.5, 65],
        clipTop: 1100,                      // dải che trên vùng thẻ (dưới thanh rương sao) - hệ cũ, màn HỒ SƠ trừ FY
        // logo trong t_head (khớp mẫu ld_logo trên t_head 1510 px: tâm (739, 805,5), rộng 1190 -> x 1080/1510): màn loading bay về đây
        // sảnh mới gc_s1b: logo nhỏ lại giữa 2 nút tròn (mockup 285, 335, rộng 286 px x 1,915); 02/12 +15: tâm tờ A y 342,5 (do_sanh2.py)
        logo: [546, 656, 548],
        cols: [278.5, 806.5], row0: 1123, pitch: 442, cardW: 506,
        FY: 570                             // màn HỒ SƠ VỤ ÁN (gc_s1b B): tab 822 -> 252 (mockup 132 px x 1,908)
    },
    // trong thẻ 503 rộng (đo thẻ 'Rose Garden' hàng 2, gốc trên-trái thẻ); pic = lỗ khung t_card (cut_t6 in ra)
    DIM_SOLVED: cc.color(170, 170, 170), DIM_LOCK: cc.color(150, 150, 150), DIM_LOCK_FR: cc.color(170, 170, 170),
    CL: { pic: [251.5, 160, 326], name: [249, 328, 47, 425], pill: [254.5, 386, 160], pillTx: 39,
          lock: [254.5, 149.5, 110], lockPill: [253, 250, 160], lockTx: [279, 250, 56], solved: [388, 72, 192], neu: [391, 63, 169] },
    TAB_KEY: ['all', 'easy', 'med', 'hard', 'exp'], TAB_VIS: [210, 193, 217, 186, 208],
    // tab VI (ảnh _vi vẽ theo chữ: CHUYÊN GIA rộng, DỄ hẹp; cùng mép trái / phải 20..1067 với tab EN): [tâm x, rộng]
    TABS_VI: [[122.5, 205], [308, 150], [473.5, 165], [646.5, 165], [902, 330]],
    /** [tâm x, rộng sprite, rộng chạm] của tab i theo ngôn ngữ. */
    _tabGeo: function (i) {
        return [this.LO.tabs[i][0], this.LO.tabs[i][1], this.TAB_VIS[i]];
    },
    // tranh theo TÊN vụ (30 tên dùng chung 5 mức), vụ lạ -> phòng chiếm nhiều ô nhất
    TITLE_PIC: {
        'The Missing Will': 'study', 'A Cold Supper': 'dining', 'Midnight Bells': 'chapel', 'The Locked Library': 'library',
        'Poison at Tea': 'tearoom', 'The Last Waltz': 'ballroom', 'The Broken Clock': 'hall', 'Shadows in the Hall': 'parlour',
        'The Velvet Glove': 'bedroom', 'A Toast Gone Wrong': 'cellar', 'The Silent Study': 'study2', 'Tea at Four': 'tearoom',
        'Ballroom Secrets': 'ballroom', 'The Crimson Letter': 'library2', 'A Storm at Dusk': 'garden', 'The Empty Chair': 'music',
        'Footsteps Upstairs': 'bedroom', 'The Garden Gate': 'garden', 'A Candle Snuffed': 'chapel', 'The Butler Rang Twice': 'kitchen',
        'The Hidden Key': 'gallery', 'A Rose for Nobody': 'greenhouse', 'The Cellar Door': 'cellar', 'Fog on the Moor': 'greenhouse',
        'The Final Course': 'dining', 'The Silver Spoon': 'kitchen', 'A Bitter Brandy': 'billiard', 'The Portrait Room': 'gallery',
        'Whispers at Supper': 'dining', 'The Stranger': 'bedroom',
        // vụ chốt (MNStory.KEY_TITLE, 12/12): tranh phòng gần nơi của chương nhất
        'The Secret Shelf': 'library2', 'An Extra Place Card': 'ballroom', 'The Empty Orchid Pot': 'greenhouse', 'The Confession Box': 'chapel',
        'The Sealed Vintage': 'cellar', 'The Silent Sonata': 'music', 'Hoofprints at Dawn': 'garden', 'The Burnt Recipe': 'kitchen',
        'Quarter Past Three': 'hall', 'The Drifting Boat': 'garden', 'The Scratched Portrait': 'gallery', 'The Bell Board': 'kitchen',
        "A Comet's Map": 'study2', 'Lost in the Maze': 'garden'
    },
    ROOM: { 'Study': 'study', 'Library': 'library', 'Dining Room': 'dining', 'Ballroom': 'ballroom', 'Kitchen': 'kitchen',
            'Greenhouse': 'greenhouse', 'Parlour': 'parlour', 'Hall': 'hall', 'Wine Cellar': 'cellar', 'Billiard Room': 'billiard',
            'Gallery': 'gallery', 'Music Room': 'music', 'Bedroom': 'bedroom', 'Garden': 'garden' },

    ctor: function (scene, first, staged) {
        this._super();
        // dựng RẢI trong lúc thanh loading chạy (anh 01/12 "loading xong treo"): staged -> phần dựng xếp hàng this._steps
        this._staged = !!staged;
        this._steps = [];
        this.scene = scene;
        this.first = first;
        var S = MNArt.stage(1800);
        this.st = S.node; this.W = S.W; this.H = S.H; this.TY = S.TY; this.OX = (S.W - 1080) / 2;
        this.lift = MNLobby.liftFor(S.TY);
        this.down = MNLobby.downFor(S.TY);       // màn dài hơn tờ mk_long: cả khối sảnh (trừ HUD) dời xuống, phần dư = trời của tranh
        this._geo();                              // MNHub: t nội suy 16:9 (mk_a2) .. ~20:9 (mk_long)
        this.addChild(this.st);
        this.pops = [];
        this.btns = [];
        this.tab = MNSave.get().tab;
        this._build();
        var self = this;
        this.step(function () {
            MNUi.listen(self); self._staged = false;
            self.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { MNChapter.autoStory(self); self._prefetch(); })));
        });
        // lần đầu vào game = vụ hướng dẫn tương tác (MNController.startTutorial); popup How to play chỉ còn ở nút ?
    },

    onEnter: function () {
        this._super();
        MNAds.hideBanner();
        MNSound.music(true, 'lobby');
    },

    step: function (fn) { if (this._staged) this._steps.push(fn); else fn(); },

    /** Toạ độ mockup (x, y xuống) -> stage. */
    _mx: function (x) { return this.OX + x; },
    // màn thấp (tablet 4:3): đầu sảnh + tab + thẻ nâng lên tối đa 140 (cắt bớt trời phía trên tranh) để vùng thẻ còn >= 2 hàng;
    // HUD (pill khiên, bánh răng) vẫn neo đỉnh. lift tính ở ctor trước khi dựng.
    _my: function (y) { return this.TY - y + (y > 150 ? (this.lift || 0) - (this.down || 0) : 0); },
    /** Toạ độ màn HỒ SƠ VỤ ÁN (hệ cũ của lưới, dời lên FY; không nâng). */
    _fy: function (y) { return this.TY - (y - this.LO.FY); },

    _put: function (name, w, x, y, z, flip, par) {
        var s = MNArt.sprite(name, w);
        s.setPosition(x, y);
        if (flip) s.setScaleX(-s.getScaleX());
        (par || this.st).addChild(s, z);
        return s;
    },

    _build: function () {
        var self = this, L = this.LO;
        var bg = MNArt.sprite('bg_felt'), cs = bg.getContentSize();
        var k = Math.max(this.W / cs.width, this.H / cs.height);
        bg.setScale(k);
        bg.setPosition(this.W / 2, this.H / 2);
        this.st.addChild(bg, 0);
        this.bgK = k; this.bgCS = cs;
        this.mode = 'hub';
        this.hubN = new cc.Node(); this.st.addChild(this.hubN, 11);
        this.fl = new cc.Node(); this.st.addChild(this.fl, 10);
        this.fl.setVisible(false);
        var head;
        {
            // sảnh B1 (13/12): tranh cổng vườn lb_bg phủ kín màn (co phủ, giữa ngang, neo đáy), Hale đứng cả người, logo dưới HUD
            // nền = MỘT tấm liền lb_bgx (anh 13/12: "4 cạnh viền mang hình ghép ảnh giả" -> bỏ hết lớp ghép trời / kéo đáy / lật gương).
            // Codex vẽ nối 4 phía quanh tấm sạch của mockup (bản 2, anh 13/12: 2 bên vườn thoáng thay tường hồng, đường lát đá chạy
            // tới đáy thay vườn xanh). Tranh Codex trùng khít tấm vào (SIFT 901 điểm, tỉ lệ 1,0001) -> suy từ khớp lb_bg3:
            // px lobref = 0,7808 x px tấm + (-126,9; -202,4). Tấm phủ x -132..672, y -202..1004 của khung -> đủ cho 3:4 .. 20:9; màn dài / rộng hơn nữa thì phóng
            // tối thiểu quanh điểm giữa đáy cho phủ kín.
            var G1 = MNLobby.b1Geo(this.W, this.H), pk = 0.7808 * G1.S;
            // màn rộng (iPad, W/H > 0,6: lộ cả phần nối 2 bên) -> lb_bgw: cùng tấm (trùng khít điểm ảnh) nhưng Codex vẽ lại 2 dải bên thành
            // cột hồng ôm sát mép ngoài (anh 13/12: "cột hoa hồng nên luôn ôm sát viền"); điện thoại: cột hồng của lb_bgx đã sát mép
            // lb_bgw2 (anh 15/12 "vườn xanh tràn ra đường gạch, rõ vệt thẳng"): Codex vẽ khóm hồng viền 2 mép đường dưới cột cổng, ghép
            // đúng 2 dải đó vào lb_bgw cũ (SIFT lệch < 0,3 px, mặt nạ mờ 10 px) - phần còn lại giữ từng điểm ảnh. Tên mới: cache ảnh cùng tên
            head = MNArt.sprite(this.W / this.H > 0.6 ? 'lb_bgw2' : 'lb_bgx');
            var hs = head.getContentSize(), bl = G1.X(-126.9), bt = G1.Y(-202.4), bw = hs.width * pk, bh = hs.height * pk;
            var cx0 = this.W / 2, f = Math.max(1, (cx0 - 0) / Math.max(1, cx0 - bl), (this.W - cx0) / Math.max(1, bl + bw - cx0), this.H / Math.max(1, bt));
            head.setAnchorPoint(0, 1); head.setScale(pk * f);
            head.setPosition(cx0 + (bl - cx0) * f, bt * f);
            this.hubN.addChild(head, 45);
            this._haleB1();
        }
        this.head = head;                // màn loading: tranh dinh thự bay về khớp đầu sảnh rồi hoà vào
        this.areaTop = this._fy(L.clipTop);
        this.areaBot = 0;
        this.ribLb = null;
        this.content = new cc.Node();
        this.fl.addChild(this.content, 20);
        this.tabNodes = [];
        if (this._staged) {      // ảnh to vẽ lần đầu (GPU) mỗi khung một tấm, dưới màn loading
            bg.setVisible(false); head.setVisible(false);
            this.step(function () { bg.setVisible(true); return 'frame'; });
            this.step(function () { head.setVisible(true); return 'frame'; });
        }
        // anh 02/12 "Sảnh bỏ viền vàng bao quanh đi": bỏ khung vàng quanh màn (MNArt.screenFrame) ở sảnh, sự kiện, bản đồ chương
        this.step(function () { self._buildHud(); });
        this.step(function () { self._strip(); self._buildTabs(); });
        this.step(function () { self._buildPlate(); self._buildFilesHead(); });
        this.step(function () { self._buildHub(); });
        this._fillCards(true);
    },

    /** Hale B1: cả người (lb_hale, Codex tách từ mockup) đứng giữa, chân khuất sau 2 thẻ; thở nhẹ + nhún. Logo nhỏ dưới HUD. */
    _haleB1: function () {
        // Hale (lb_hale, cả người, tách từ mockup): rộng 185 px lobref, tâm x 272, đỉnh mũ y 282; chân khuất sau 2 thẻ (như mockup)
        var G = MNLobby.b1Geo(this.W, this.H), M = MNLobby.LM.hale, hl = new cc.Node(), sp = MNArt.sprite('lb_hale', M.w * G.S);
        hl.setCascadeOpacityEnabled(true);
        // anh 14/12 "đang đứng mà nâng lên hạ xuống, không bóng -> bay bay": neo CHÂN (đáy ảnh), thở = ngực phồng 0,8 % từ chân lên
        // (chân đứng yên trên nền)
        var sh0 = MNArt.sprite('lb_hale', M.w * G.S), H0 = MNArt.h(sh0);
        sp.setAnchorPoint(0.5, 0); sp.setPosition(0, -H0); hl.addChild(sp, 1);
        // anh 15/12 "thám tử ở lobby không có bóng dưới chân" (ảnh máy màn cao: 2 giày lộ ở khe giữa 2 thẻ): bóng neo ĐẾ GIÀY trên ảnh
        // lb_hale 456 x 816 (giày trái x 74..195 đáy y ~805, giày phải 240..405 đáy ~788 -> tâm x 240, tâm bóng 14 px trên đáy ảnh),
        // rộng 430 px ảnh, dẹt; màn thấp thẻ che chân thì che luôn bóng như che giày
        var hk = H0 / 816;
        var hsd = MNArt.sprite('g_hshadow', 430 * hk);
        hsd.setScaleY(hsd.getScaleY() * 1.1);
        hsd.setPosition((240 - 228) * hk, -H0 + 30 * hk); hl.addChild(hsd, 0);          // anh 15/12 lần 2 "bóng hơi ở phía trước": tâm 30 px trên đáy ảnh, dẹt hơn
        // KHÔNG phóng Hale ở màn dài (anh 15/12: "nhân vật che toà nhà phía sau") - giữ cỡ mockup, dinh thự luôn lộ trên đầu
        hl.setPosition(G.X(M.cx), G.Y(M.top));
        this.hubN.addChild(hl, 47);
        this.haleN = hl; this.haleHand = null;
        sp.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(1.8, sp.getScaleX() * 1.004, sp.getScaleY() * 1.008).easing(cc.easeSineInOut()),
            cc.scaleTo(1.8, sp.getScaleX(), sp.getScaleY()).easing(cc.easeSineInOut()))));
        // logo mockup (đầu Hale ló trên chữ): lb_logo kéo đúng hộp logo; thiếu thì ld_logo
        // anh 13/12: logo bỏ đầu thám tử, to hơn -> ld_logo (chữ) rộng 260 px lobref, tâm y 138
        var LG = MNLobby.logoGeo(), lg = MNArt.sprite('ld_logo', LG.w * 260 / 202.7);
        lg.setPosition(LG.x, LG.y + 4 * MNLobby.b1Geo(this.W, this.H).S);
        this.hubN.addChild(lg, 48);
        this.logoS = lg;
    },
    _buildHud: function () {
        var self = this, L = this.LO;
        // HUD: BACK | [LV] [khiên] | bánh răng - 2 viên cùng cỡ, khe đều (anh 03/12, MNLobby.hudRow; chạm LV = HỒ SƠ THÁM TỬ)
        this.hud = MNLobby.hudRow(this.hubN, this.OX, this._my(L.hud[1]), 61);
        this.coinLb = null;
        MNUi.Fx.slideIn(this.hud.lv, 0.05, -300, 0);
        MNUi.Fx.slideIn(this.hud.sh, 0.05, 300, 0);
        // bản một game trên iOS không được rời game: BACK chỉ còn ở màn HỒ SƠ (về sảnh) - gắn vào this.fl (ẩn cùng màn) +
        // grp FILES (setMode tắt chạm ở sảnh); phím back cứng giữ nguyên (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        var bk = MNUi.btn(this, canLeave ? this.st : this.fl, 'b_back', L.back[2], 0, this._mx(L.back[0]), this._my(L.back[1]), function () { self.onBack(); }, { z: canLeave ? 60 : 70 });
        if (!canLeave) { bk.grp = 'FILES'; bk.on = this.mode === 'files'; }
        MNUi.Fx.slideIn(bk.node, 0.05, -300, 0);
        var gb = MNUi.btn(this, this.st, 't_gear', L.gear[2], 0, this._mx(L.gear[0]), this._my(L.gear[1]), function () { MNPopups.settings(self, false); }, { z: 60 });
        var chb = MNCheat.button(this, this.hubN, this._mx(122), this.TY - 196, 190);   // chỉ gói test; không theo lift (tablet: lift đẩy CHEAT lên đè BACK); chỉ ở sảnh (màn HỒ SƠ: đè tab)
        if (chb) chb.grp = 'HUB';
        MNUi.Fx.slideIn(gb.node, 0.05, 200, 0);
        // đáy hàng HUD (đv stage): popup không được lấn lên (MNUi.Pop.place, anh 03/12) - màn chương / sự kiện có HUD cùng hàng
        this.hudBot = Math.min(bk.y - bk.h / 2, gb.y - gb.h / 2, this._my(L.hud[1]) - MNLobby.HUD.PH / 2);
    },

    _buildTabs: function () {
        var self = this, L = this.LO, i;
        for (i = 0; i < MNSave.TAB_ORDER.length; i++) {
            (function (i) {
                var key = MNSave.TAB_ORDER[i], t = self._tabGeo(i);
                var b = MNUi.btn(self, self.fl, self._tabImg(i, key === self.tab), t[1], 0, self._mx(t[0]), self._fy(L.tabY),
                    function () { self.setTab(key); }, { z: 60, sound: 'select' });
                b.w = t[2];      // vùng chạm = phần hiện của tab trên mockup
                b.grp = 'FILES'; b.on = self.mode === 'files';
                self.tabNodes.push(b);
                MNUi.Fx.popIn(b.node, 0.35 + i * 0.06);
            })(i);
        }
    },

    _buildPlate: function () {
        var L = this.LO, i;
        // tấm x / y solved + hoa văn
        MNUi.Fx.popIn(this._put('t_plate', L.plate[2], this._mx(L.plate[0]), this._fy(L.plate[1]), 60, false, this.fl), 0.6);
        for (i = 0; i < 2; i++) {
            var po = L.plateOrn[i];
            MNUi.Fx.popIn(this._put('t_orn', po[2], this._mx(po[0]), this._fy(po[1]), 60, i === 1, this.fl), 0.65, undefined, 0.3);
        }
    },

    /** Số khiên + cấp trên HUD (dựng lại nhãn: setString chỉ đổi chữ chính, viền giữ số cũ). */
    /** Tải NGẦM nhóm chương đang chơi + 2 chương kế (12/12, MNChapter.prefetchNext) khi đã qua hướng dẫn; lỗi / mất mạng thì im. */
    _prefetch: function () {
        if (MNSave.get().tut) MNChapter.prefetchNext();
    },
    _coinSet: function () {
        if (this.hud) this.hud.set();
        // màn chương / sự kiện đang mở có hàng HUD riêng (p._hud): cập nhật luôn (chỉ popup chưa đóng)
        for (var i = 0; i < (this.pops || []).length; i++) { var q = this.pops[i]; if (q && q._hud && !q.closed) q._hud.set(); }
    },

    _tabImg: function (i, on) { return 't_tab_' + this.TAB_KEY[i] + (on ? '_on' : '_off'); },

    /** Dải che trên vùng thẻ = chính nền nỉ cắt đúng chỗ (thẻ trôi qua nằm dưới dải). */
    _strip: function () {
        var k = this.bgK, cs = this.bgCS, W = this.W, H = this.H;
        var x0 = (W - cs.width * k) / 2, top = (H + cs.height * k) / 2;
        var ty1 = Math.min(cs.height, (top - this.areaTop) / k);
        if (ty1 < 1) return;
        var s = MNArt.sprite('bg_felt');
        s.setTextureRect(cc.rect(0, 0, cs.width, ty1));
        s.setScale(k);
        s.setAnchorPoint(0, 1);
        s.setPosition(x0, top);
        this.fl.addChild(s, 40);
    },

    setTab: function (key) {
        if (key === this.tab) return;
        var t0 = Date.now();
        this.tab = key;
        MNSave.get().tab = key;
        MNSave.flush();
        for (var i = 0; i < this.tabNodes.length; i++) {
            var b = this.tabNodes[i], t = this._tabGeo(i);
            var nb = MNArt.sprite(this._tabImg(i, MNSave.TAB_ORDER[i] === key), t[1]);
            nb.setPosition(b.x, b.y);
            this.fl.addChild(nb, 60);
            b.node.removeFromParent(true);
            b.node = nb;
            nb._bs = [nb.getScaleX(), nb.getScaleY()];
        }
        this._fillCards(false);
        MNDiag.send('mn_perf', 'doi tab ' + key + ' ' + this.cards.length + ' vu: ' + (Date.now() - t0) + 'ms, pool ' + this._pool.length + ' o');
    },

    /** Danh sách vụ của tab: [{lv, idx}] theo thứ tự mức. */
    _list: function () {
        var lvs = MNSave.TABS[this.tab], out = [], i, j;
        for (i = 0; i < lvs.length; i++) for (j = 1; j <= MNLevels.count(lvs[i]); j++) out.push({ lv: lvs[i], idx: j });
        return out;
    },

    /**
     * Lưới hồ sơ ẢO HOÁ (anh 01/12 "chạm TẤT CẢ treo một lúc - chỉ load ô đang hiện"): this.cards = DỮ LIỆU mọi vụ của tab
     * (lv, idx, x, y, trạng thái) - không node; node thẻ chỉ có cho các hàng đang thấy + 1 hàng đệm mỗi phía, lấy từ POOL ô
     * (this._pool, mỗi ô = node + khung t_card dựng 1 lần, luôn gắn trên content, ẩn khi rảnh) - cuộn tới đâu gán lại nội dung ô
     * tới đó (_bind: tranh sơ đồ, tên, cỡ, nhãn ĐÃ GIẢI / MỚI / khoá). Đổi tab = đổi dữ liệu + gán lại ô đang thấy, không dựng lưới.
     */
    _fillCards: function (intro) {
        var self = this, L = this.LO, list = this._list(), i, solved = 0, next = -1;
        // vị trí cuộn RIÊNG mỗi tab (anh 01/12 "TẤT CẢ kéo lên đầu, qua tab khác, về lại thì ở lưng chừng"): dừng quán tính trước,
        // lưu offset thật của tab vừa rời; tab mới: đặt giới hạn cuộn (theo số vụ CỦA TAB ĐÓ) rồi mới khôi phục, rồi mới gán ô
        this.content.stopAllActions();
        this._drag = null;
        if (!this._tabY) this._tabY = {};
        if (this._filledTab) this._tabY[this._filledTab] = this.content.getPositionY();
        this._filledTab = this.tab;
        this.content.setPositionY(0);
        if (!this._pool) { this._pool = []; this._pend = []; }
        this._pend.length = 0;
        for (i = 0; i < this._pool.length; i++) this._unbind(this._pool[i]);
        if (!this.cardH) { var f0 = MNArt.sprite('t_card', L.cardW); this.cardH = MNArt.h(f0); }
        for (i = 0; i < list.length; i++) {
            var it = list[i], row = Math.floor(i / 2), col = i % 2;
            it.solved = MNSave.isSolved(it.lv, it.idx);
            it.open = MNSave.isOpen(it.lv, it.idx);
            if (it.solved) solved++;
            else if (it.open && next < 0) next = i;
            it.i = i; it.row = row; it.col = col; it.w = L.cardW; it.h = this.cardH;
            it.x = this._mx(L.cols[col]);
            it.y = this._fy(L.row0 + row * L.pitch) - it.h / 2;
            it.node = null; it.slot = null;
        }
        for (i = 0; i < list.length; i++) list[i].next = i === next;
        this.cards = list;
        this.next = next >= 0 ? list[next] : null;
        this._solvedN = solved;
        this._anim = intro ? 1 : 2;          // 1 = bay lên (mở sảnh), 2 = bung (đổi tab)
        this.step(function () {
            if (self.ribLb && self.ribLb.getParent()) self.ribLb.removeFromParent(true);
            self.ribLb = MNArt.label(MNText.fmt(MNText.T.solvedOf, solved, list.length), L.plateTx[2], MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
            MNArt.fit(self.ribLb, 480, 0);
            self.ribLb.setPosition(self._mx(L.plateTx[0]), self._fy(L.plateTx[1]));
            self.fl.addChild(self.ribLb, 61);
            if (intro) MNUi.Fx.popIn(self.ribLb, 0.6);          // chữ bung cùng tấm (không nổi một mình trước tấm)
        });
        var rows = Math.ceil(list.length / 2);
        var lastBot = this._fy(L.row0 + (rows - 1) * L.pitch) - this.cardH;
        this.minY = 0;
        this.maxY = Math.max(0, this.areaBot + 30 - lastBot);
        // đã từng xem tab này: đúng chỗ cũ; mở sảnh lần đầu: cuộn tới vụ kế (chơi tiếp); lần đầu vào tab khác: đầu danh sách
        var y0 = this._tabY[this.tab];
        if (y0 === undefined) y0 = intro && next >= 0 ? (Math.floor(next / 2) - 1) * L.pitch : 0;
        this.content.setPositionY(Math.max(this.minY, Math.min(this.maxY, y0)));
        this.step(function () { self._virt(); self._anim = null; });
    },

    /** Gán ô pool cho các hàng đang thấy (+1 hàng đệm), thả ô của hàng đã khuất. Dựng rải: mỗi ô mới là 1 bước. */
    _virt: function () {
        var L = this.LO, oy = this.content.getPositionY(), list = this.cards || [], i, sl;
        if (!list.length || this.mode !== 'files') return;      // anh 09/12 bỏ màn HỒ SƠ khỏi sảnh: lưới ẩn không gán ô (không nạp tranh thừa)
        // hàng r thấy khi đáy thẻ < areaTop và đỉnh > areaBot (toạ độ content + oy)
        var top0 = this._fy(L.row0) + oy;                     // đỉnh hàng 0
        var rA = Math.max(0, Math.floor((top0 - this.areaTop) / L.pitch) - 1);
        var rB = Math.min(Math.ceil(list.length / 2) - 1, Math.ceil((top0 - this.areaBot) / L.pitch) + 1);
        for (i = 0; i < this._pool.length; i++) {
            sl = this._pool[i];
            if (sl.cd && (sl.cd.row < rA || sl.cd.row > rB || list[sl.cd.i] !== sl.cd)) this._unbind(sl);
        }
        var vA = Math.max(0, Math.floor((top0 - this.areaTop) / L.pitch)), vB = Math.ceil((top0 - this.areaBot) / L.pitch);
        for (i = rA * 2; i <= Math.min(list.length - 1, rB * 2 + 1); i++) {
            var cd = list[i];
            if (cd.slot) continue;
            sl = null;
            for (var k = 0; k < this._pool.length; k++) if (!this._pool[k].cd) { sl = this._pool[k]; break; }
            if (!sl) { sl = this._newSlot(); this._pool.push(sl); }
            if (this._staged) {
                cd.slot = sl; sl.cd = cd;           // giữ chỗ; gán thật ở bước rải (ảnh lớn vẽ lần đầu: mỗi ô 1 khung)
                this._steps.push((function (self, sl, cd, an) { return function () { if (sl.cd === cd) self._bind(sl, cd, an); return 'frame'; }; })(this, sl, cd, this._anim));
            } else if (cd.row >= vA && cd.row <= vB) this._bind(sl, cd, this._anim);
            else {
                // hàng đệm (chưa thấy): gán dần 1 ô / khung - cuộn / đổi tab không gánh cả hàng đệm trong 1 khung
                cd.slot = sl; sl.cd = cd;
                this._pend.push([sl, cd]);
            }
        }
        if (this._pend.length && !this._pendOn) {
            this._pendOn = true;
            var self = this, PN = cc.Node.extend({ update: function () {
                var q = self._pend;
                while (q.length && q[0][0].cd !== q[0][1]) q.shift();         // ô đã bị lấy lại cho vụ khác
                if (q.length) { var e = q.shift(); self._bind(e[0], e[1], null); }
                if (!q.length) { self._pendOn = false; this.unscheduleUpdate(); this.removeFromParent(true); }
            } });
            var pn = new PN();
            this.addChild(pn);
            pn.scheduleUpdate();
        }
    },

    /** Ô pool: node + khung thẻ (dựng 1 lần, gắn content suốt đời sảnh - không bị nhả). */
    _newSlot: function () {
        var node = new cc.Node();
        node.setCascadeOpacityEnabled(true);
        node.setVisible(false);
        var fr = MNArt.sprite('t_card', this.LO.cardW);
        node.addChild(fr, 5);
        this.content.addChild(node, 1);
        return { node: node, fr: fr, parts: [], cd: null, n: 0, tl: null, ln: null, lnS: '' };
    },

    _unbind: function (sl) {
        if (sl.cd) { sl.cd.slot = null; sl.cd.node = null; sl.cd.thumb = null; }
        sl.cd = null;
        sl.node.stopAllActions();
        sl.node.setVisible(false);
    },

    /** Gán nội dung vụ cd vào ô sl (dừng action cũ, gỡ phần cũ; nhãn cỡ "NxN" giữ lại nếu cùng cỡ). */
    _bind: function (sl, cd, anim) {
        var C = this.CL, CW = this.LO.cardW, CH = this.cardH, info = MNLevels.info(cd.lv, cd.idx), node = sl.node, i;
        this._binds = (this._binds || 0) + 1;
        node.stopAllActions();
        for (i = 0; i < sl.parts.length; i++) { sl.parts[i].stopAllActions(); if (sl.parts[i].getParent()) sl.parts[i].removeFromParent(true); }
        sl.parts = [];
        node.setScale(1); node.setOpacity(255); node.setRotation(0);
        node.setPosition(cd.x, cd.y);
        node.setLocalZOrder(cd.next ? 2 : 1);
        node.setVisible(true);
        sl.cd = cd; cd.slot = sl; cd.node = node;
        var kc = CW / 503, px = function (x) { return x * kc - CW / 2; }, py = function (y) { return CH / 2 - y * kc; };
        var add = function (n, z) { node.addChild(n, z); sl.parts.push(n); return n; };
        cd.pic = { x: px(C.pic[0]), y: py(C.pic[1]), w: C.pic[2] * kc, img: this._plan(info) };
        cd.thumb = add(this._thumb(cd), 1);
        var nm = MNArt.label(info ? MNText.title(info.title) : '?', C.name[2], cc.color(14, 26, 70), { font: 'black' });
        MNArt.fit(nm, C.name[3], 0);
        nm.setPosition(px(C.name[0]), py(C.name[1]));
        add(nm, 6);
        // 3 trạng thái (anh 07/12): mở chưa giải = sáng; đã giải = tranh + khung tối nhẹ (tem / sao / tên sáng); khoá = tranh xám tối +
        // khoá vàng giữa tranh + viên "CHAPTER n" thay "5x5". Khung t_card là của ô pool: đặt màu MỖI lần gán.
        var lockCh = !cd.open ? MNProgress.chapterOf(cd.lv, cd.idx) : 0;
        sl.fr.setColor(cd.solved ? this.DIM_SOLVED : lockCh ? this.DIM_LOCK_FR : cc.color(255, 255, 255));
        if (cd.solved) cd.thumb.setColor(this.DIM_SOLVED);
        else if (lockCh) cd.thumb.setColor(this.DIM_LOCK);
        var tagW = lockCh ? C.pill[2] * 1.45 : C.pill[2];
        var tag = lockCh ? MNPopups._slice3('t_size_pill', tagW, C.pill[2] * 76 / 214, 36) : MNArt.sprite('t_size_pill', C.pill[2]);
        tag.setPosition(px(C.pill[0]), py(C.pill[1]));
        add(tag, 6);
        var n = info ? info.n : 0, key = lockCh ? 'c' + lockCh + MNText.lang() : 's' + n;
        if (!sl.tl || sl.n !== key) {
            // nhãn cỡ có viền (10 nhãn TTF): giữ theo ô, chỉ dựng lại khi đổi chữ
            if (sl.tl && sl.tl.getParent()) sl.tl.removeFromParent(true);
            sl.tl = MNArt.label(lockCh ? MNText.fmt(MNText.T.chapterNo, lockCh) : info ? n + 'x' + n : '', C.pillTx * (lockCh ? 0.82 : 1), MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
            if (lockCh) MNArt.fit(sl.tl, tagW - 44, 0);
            sl.tl.setPosition(px(C.pill[0]), py(C.pill[1]) + 1 - (lockCh ? MNPopups.capDy('round', C.pillTx * 0.82 * sl.tl.getScaleY()) : 0));
            node.addChild(sl.tl, 7);
            sl.n = key;
        }
        if (cd.solved) {
            // hàng 3 sao trên mép dưới tranh (mockup gc_s1b B): viên tối + sao đạt / sao rỗng
            var ns = MNProgress.stars(cd.lv, cd.idx), sp = MNPopups._slice3('c_pill_time', 190 * kc, 52 * kc, 90);
            sp.setPosition(px(251.5), py(268)); add(sp, 7);
            for (var si = 0; si < 3; si++) {
                var sv = MNArt.sprite(si < ns ? 'c_star' : 'c_star_e', 46 * kc);
                sv.setPosition(px(251.5 + (si - 1) * 54), py(268)); add(sv, 8);
            }
        }
        if (cd.solved || cd.next) {
            var rc = cd.solved ? C.solved : C.neu, rb = MNArt.sprite(cd.solved ? 't_solved' : 't_new', rc[2]);
            rb.setPosition(px(rc[0]), py(rc[1]));
            add(rb, 8);
            if (cd.next) MNUi.Fx.breathe(rb, 0.06, 1.2, 1.2);
        } else if (!cd.open) {
            // khoá vàng GIỮA tranh (mảnh t_lock có sẵn của thẻ / bản đồ)
            var lk = MNArt.sprite('t_lock', C.lock[2]);
            lk.setPosition(cd.pic.x, cd.pic.y);
            add(lk, 8);
        }
        if (sl.ln) sl.ln.setVisible(false);
        // hiệu ứng chỉ cho ô đang hiện lúc mở sảnh / đổi tab (bung lần lượt theo hàng thấy)
        if (anim) {
            var vr = cd.row - Math.max(0, Math.floor((this._fy(this.LO.row0) + this.content.getPositionY() - this.areaTop) / this.LO.pitch));
            if (anim === 1) MNUi.Fx.riseIn(node, 0.7 + vr * 0.1 + cd.col * 0.05, 260);
            else MNUi.Fx.popIn(node, 0.02 + vr * 0.06 + cd.col * 0.03, 1, 0.6);
        }
    },

    /** Tranh sơ đồ cho vụ: theo tên vụ, không có thì phòng chiếm nhiều ô nhất. */
    _plan: function (info) {
        if (!info) return 't_plan_study';
        if (this.TITLE_PIC[info.title]) return 't_plan_' + this.TITLE_PIC[info.title];
        var cnt = {}, best = -1, bi = 0, i;
        for (i = 0; i < info.roomOf.length; i++) cnt[info.roomOf[i]] = (cnt[info.roomOf[i]] || 0) + 1;
        for (i in cnt) if (cnt[i] > best) { best = cnt[i]; bi = i; }
        var r = info.rooms[bi];
        return 't_plan_' + (this.ROOM[r && r.name] || 'study');
    },


    /** Tranh sơ đồ cho ô tranh (co đều; vụ khoá = bản xám Codex vẽ, như mockup). */
    _thumb: function (cd) {
        var p = cd.pic, g = MNArt.sprite(cd.open ? p.img : p.img.replace('t_plan_', 't_plang_'), p.w);
        g.setPosition(p.x, p.y);
        return g;
    },


    _scrollTo: function (y) {
        y = Math.max(this.minY, Math.min(this.maxY, y));
        this.content.setPositionY(y);
        this._virt();
    },

    playNext: function () {
        if (this.next) this.scene.startCase(this.next.lv, this.next.idx);
        else MNPopups.toast(this, MNText.T.allSolved);
    },

    openCard: function (cd) {
        // khoá theo chương: toast chung như bản đồ "Finish <chương đang chơi> first"
        if (!cd.open) { MNSound.play('wrong'); MNPopups.toast(this, MNText.fmt(MNText.T.chLocked, MNChapter.chName(MNProgress.curChapter()))); MNUi.Fx.shake(cd.node); return; }
        MNSound.play('button');
        MNUi.Fx.squash(cd.node);                 // phản hồi tức thì (< 100 ms) trước khi hồ sơ bay ra
        this.scene.startCase(cd.lv, cd.idx, this._rectOf(cd));
    },

    /** Hộp thẻ vụ trên màn (toạ độ thế giới) cho màn chuyển hồ sơ. */
    _rectOf: function (cd) {
        if (!cd || !cd.node || !cd.node.getParent()) return null;
        var p = cd.node.getParent().convertToWorldSpace(cd.node.getPosition()), k = this.st.getScaleX(), w = this.LO.cardW * k;
        return { x: p.x, y: p.y, w: w, h: w * 0.84 };
    },

    /** Thẻ vụ (lv, idx) đang hiện trong vùng thẻ -> hộp trên màn; không thấy -> null (hồ sơ thu về giữa). */
    cardRect: function (lv, idx) {
        if (this.mode !== 'files') return null;             // lưới thẻ không hiện (sảnh): hồ sơ thu về giữa
        var L = this.cards || [];
        for (var i = 0; i < L.length; i++) if (L[i].lv === lv && L[i].idx === idx && L[i].node && L[i].node.getParent()) {
            var r = this._rectOf(L[i]), k = this.st.getScaleX();
            if (r && r.y / k < this.areaTop + 40 && r.y / k > this.areaBot - 40) return r;
        }
        return null;
    },

    /** Vào bàn: sảnh giữ sống nhưng ẩn, không nhận chạm. */
    sleep: function (on) {
        this._asleep = !!on;
        this.setVisible(!on);
    },

    /** Về từ bàn: hiện lại, nhạc sảnh, không banner, số khiên + thẻ cập nhật (bung nhẹ). */
    /** Về từ bàn (sảnh giữ sống): hiện lại, nhạc, số khiên; CHỈ dựng lại thẻ đổi trạng thái (giải / mở / NEW). Trả số thẻ đổi. */
    wake: function () {
        this.sleep(false);
        MNAds.hideBanner();
        try { MNSound.music(true, 'lobby'); } catch (e) { /* im */ }
        this._coinSet();
        var ch = this._refreshCards();
        if (this._hubRefresh) this._hubRefresh();
        // bản đồ chương còn mở dưới vụ vừa chơi (vào từ nhà / CONTINUE / lời dẫn): dựng lại cho số n/10, Hale, nhà đúng (anh 07/12 "giải xong
        // back về sơ đồ vẫn ghi 0/10")
        for (var mi = (this.pops || []).length - 1; mi >= 0; mi--) {
            var mp = this.pops[mi];
            if (mp && mp._jm && !mp.closed) { mp.close(); MNChapter.map(this); break; }
        }
        if (this._filesRefresh && this.fl) this._filesRefresh();      // thanh rương sao HỒ SƠ: sao mới từ vụ vừa giải (đứng 0/15 cũ - máy 07/12)
        // về sảnh (giữ sống) khi sang chương mới chưa xem giới thiệu -> mở giới thiệu chương (như lúc dựng sảnh)
        var self = this;
        this.stopActionByTag && this.stopActionByTag(771);
        var a = cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { MNChapter.autoStory(self); self._prefetch(); }));
        a.setTag && a.setTag(771);
        this.runAction(a);
        return ch;
    },

    _refreshCards: function () {
        var L = this.LO, list = this._list(), i, solved = 0, next = -1, ch = 0;
        if (!this.cards || list.length !== this.cards.length) { this._fillCards(false); return -1; }
        for (i = 0; i < list.length; i++) {
            list[i].solved = MNSave.isSolved(list[i].lv, list[i].idx);
            list[i].open = MNSave.isOpen(list[i].lv, list[i].idx);
            if (list[i].solved) solved++;
            else if (list[i].open && next < 0) next = i;
        }
        for (i = 0; i < this.cards.length; i++) {
            var cd = this.cards[i], nw = list[i];
            if (cd.solved === nw.solved && cd.open === nw.open && cd.next === (i === next)) continue;
            cd.solved = nw.solved; cd.open = nw.open; cd.next = i === next;
            if (cd.slot) {                     // đang hiện: gán lại ô, bung nhẹ lúc hồ sơ bay về; khuất thì cuộn tới mới gán
                this._bind(cd.slot, cd);
                MNUi.Fx.popIn(cd.node, 0.32, 1, 0.6);
            }
            ch++;
        }
        this.next = next >= 0 ? list[next] : null;
        if (this._solvedN !== solved && this.ribLb) {
            var rl = MNArt.label(MNText.fmt(MNText.T.solvedOf, solved, list.length), L.plateTx[2], MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
            MNArt.fit(rl, 480, 0);
            rl.setPosition(this.ribLb.getPosition());
            this.fl.addChild(rl, 61);
            this.ribLb.removeFromParent(true);
            this.ribLb = rl;
        }
        this._solvedN = solved;
        this._virt();
        return ch;
    },

    /** Đo mượt lúc cuộn (mn_perf): từ chạm vùng thẻ tới khi quán tính dừng 0,3 s - số khung, khung > 50 ms, ô gán thêm. */
    _scrollPerf: function () {
        var self = this, now = Date.now();
        if (this._sp) { this._sp.idle = 0; return; }
        var sp = this._sp = { n: 0, j: 0, mx: 0, last: now, idle: 0, y: this.content.getPositionY(), t0: now, b0: this._binds || 0 };
        var SP = cc.Node.extend({ update: function () {
            var t = Date.now(), dt = t - sp.last;
            sp.last = t; sp.n++;
            if (sp.n > 1) { if (dt > 50) sp.j++; if (dt > sp.mx) sp.mx = dt; }
            var y = self.content.getPositionY();
            if (self._drag || Math.abs(y - sp.y) > 0.5) sp.idle = 0; else sp.idle += dt;
            sp.y = y;
            if (sp.idle > 300) {
                this.unscheduleUpdate(); this.removeFromParent(true); self._sp = null;
                if (sp.n > 15) MNDiag.send('mn_perf', 'cuon ' + (t - sp.t0) + 'ms: ' + sp.n + ' khung, >50ms ' + sp.j + ', max ' + sp.mx + 'ms, gan ' + ((self._binds || 0) - sp.b0) + ' o');
            }
        } });
        var n = new SP();
        this.addChild(n);
        n.scheduleUpdate();
    },

    onBack: function () {
        if (MNUi.back(this)) return;
        if (this.mode === 'files') { this.setMode('hub'); return; }
        // anh 02/12: BACK ở sảnh hỏi lại trước khi rời game (back lần nữa / KHÔNG = ở lại)
        var self = this, T = MNText.T;
        MNPopups.confirm(this, { title: T.leaveT, text: T.leaveQ, yes: T.yes, no: T.no, onYes: function () { self.scene.exitGame(); } });
    },

    // ================================================================ chạm
    _touchW: function (phase, loc) {
        if (this._asleep) return false;
        var p = MNUi.toStage(this, loc);
        return this._touch(phase, p.x, p.y);
    },

    _touch: function (phase, x, y) {
        if (MNUi.route(this, phase, x, y)) return true;
        if (!this._bst) this._bst = {};
        if (phase === 'began') {
            this._drag = null;
            if (MNUi.press(this._bst, this.btns, phase, x, y)) return true;
            if (this.mode === 'files' && y < this.areaTop && y > this.areaBot) {
                this.content.stopAllActions();
                this._drag = { y0: y, c0: this.content.getPositionY(), moved: false, ly: y, v: 0 };
                this._scrollPerf();
            }
            return true;
        }
        if (this._bst.down) { MNUi.press(this._bst, this.btns, phase, x, y); return true; }
        var d = this._drag;
        if (!d) return true;
        if (phase === 'moved') {
            if (Math.abs(y - d.y0) > 14) d.moved = true;
            if (d.moved) {
                d.v = y - d.ly;
                d.ly = y;
                this._scrollTo(d.c0 + (y - d.y0));
            }
            return true;
        }
        this._drag = null;
        if (phase !== 'ended') return true;
        if (!d.moved) {
            var oy = this.content.getPositionY();
            for (var i = 0; i < this.cards.length; i++) {
                var cd = this.cards[i];
                if (Math.abs(x - cd.x) <= cd.w / 2 && Math.abs(y - (cd.y + oy)) <= cd.h / 2) { this.openCard(cd); break; }
            }
            return true;
        }
        var self = this, v = d.v * 6, from = this.content.getPositionY(), acts = [];
        if (Math.abs(v) > 30) {
            for (var s = 1; s <= 10; s++) {
                (function (t) {
                    acts.push(cc.delayTime(0.03));
                    acts.push(cc.callFunc(function () { self._scrollTo(from + v * (1 - (1 - t) * (1 - t))); }));
                })(s / 10);
            }
            this.content.runAction(cc.sequence(acts));
        }
        return true;
    }
});

/** Độ nâng đầu sảnh trên màn thấp (dùng chung ctor + logoGeo). */
/**
 * Hàng HUD đầu màn (anh 03/12 "level và khiên 2 slot nên ngang nhau, level ở bên trái"): BACK | [LV] [khiên] | bánh răng.
 * 2 viên CÙNG cỡ (c_pill_time 3 mảnh, PW x PH đv), cùng tâm dọc với BACK / bánh răng, khe ĐỀU: BACK - LV = LV - khiên = khiên -
 * bánh răng. Trong viên: icon + số thành 1 khối canh giữa theo mép viên (số co cho vừa). Dùng chung sảnh / màn chương / sự kiện.
 *   MNLobby.hudRow(par, ox, y, z) -> { lv: viên, sh: viên, set: function () (cập nhật số khiên + cấp) }
 *   viên: node; viên._x / _y toạ độ trong par (để làm vùng chạm).
 */
MNLobby.HUD = { PW: 262, PH: 84, IC: 70, FS: 46 };
MNLobby.hudX = function () {
    var L = MNLobby.prototype.LO, H = MNLobby.HUD, bR = L.back[0] + L.back[2] / 2, gL = L.gear[0] - L.gear[2] / 2, g = (gL - bR - 2 * H.PW) / 3;
    return { lv: bR + g + H.PW / 2, sh: gL - g - H.PW / 2, gap: g };
};
/**
 * Điền viên HUD (CẤP / khiên). Anh 15/12: icon SÁT ĐẦU viên (cách mép trái 10 đv), chữ giữa phần trống còn lại.
 */
MNLobby.hudFill = function (pill, icon, str) {
    var H = MNLobby.HUD, C = MNArt.C, PAD = 10, gap = 8;
    if (pill._lab) { pill._lab.removeFromParent(true); pill._lab = null; }
    if (!pill._ic) { pill._ic = MNArt.sprite(icon, 0, H.IC); pill.addChild(pill._ic, 3); }
    var ic = pill._ic, iw = MNArt.w(ic), ih = MNArt.h(ic), lb = MNArt.label(str, H.FS, C.white, { font: 'round', outline: C.shadow });
    ic.setPosition(PAD + iw / 2, H.PH / 2);
    var x0 = PAD + iw + gap, x1 = H.PW - 24;
    MNArt.fit(lb, x1 - x0, H.PH - 20);
    lb.setPosition((x0 + x1) / 2, H.PH / 2 - MNPopups.capDy('round', H.FS * lb.getScaleY()));
    pill.addChild(lb, 4);
    pill._lab = lb;
};
MNLobby.hudRow = function (par, ox, y, z) {
    var H = MNLobby.HUD, X = MNLobby.hudX(), mk = function (x) {
        var n = MNPopups._slice3('c_pill_time', H.PW, H.PH, 90);
        n.setPosition(ox + x, y); n._x = ox + x; n._y = y;
        par.addChild(n, z);
        return n;
    };
    var r = { lv: mk(X.lv), sh: mk(X.sh) };
    r.set = function () {
        // anh 15/12 "icon cấp có hình ruy băng, bên trong trống nhìn như lỗi": g_medal (dải ruy băng để trống ghi chữ - kit sổ tay) ->
        // huy hiệu vàng kính lúp + nguyệt quế g_bd_solve50 (cùng bộ huy hiệu, không có chỗ trống)
        MNLobby.hudFill(r.lv, 'g_bd_solve50', MNText.fmt(MNText.T.rankLv, MNProgress.rank().idx + 1));
        MNLobby.hudFill(r.sh, 'c_sv_shield', MNText.num(MNSave.get().shields));
    };
    r.set();
    return r;
};

MNLobby.liftFor = function (TY) {
    // sảnh mới (gc_s1b A): khối dưới cần tới y 1880 (mockup 1911 cao); màn thấp hơn -> nâng đầu sảnh tối đa 140 (cắt trời)
    return Math.max(0, Math.min(140, 1880 - TY));
};

/**
 * Hình học sảnh B4 (anh duyệt 2 tờ 02/12: mk_a2 16:9 cao 1004 px tờ, mk_long ~20:9 cao 1260 px tờ; px tờ = ngang 564):
 *  t  = 0 (16:9) .. 1 (~20:9): toạ độ / cỡ từng khối nội suy giữa 2 tờ (MNHub._gy / _gx / _l)
 *  dn = phần dài hơn mk_long (px tờ): cả khối dưới HUD dời xuống, phần dư = trời của tranh
 *  up = nâng đầu sảnh khi màn thấp hơn 16:9 (tablet, liftFor), sq = phần còn thiếu sau khi nâng -> ép khối dưới theo trọng số
 */
MNLobby.hubGeo = function (TY) {
    var KH = 1080 / 564, Hm = TY / KH, up = MNLobby.liftFor(TY) / KH;
    return { t: Math.max(0, Math.min(1, (Hm - 1004) / 256)), dn: Math.max(0, Hm - 1260), up: up, sq: Math.min(0, Hm + up - 1004) };
};
/** Độ dời xuống (đv) của khối sảnh dưới HUD khi màn dài hơn tờ mk_long. */
MNLobby.downFor = function (TY) { return MNLobby.hubGeo(TY).dn * 1080 / 564; };

{      // sảnh B1 (anh chọn 12/12; sảnh cũ gỡ 14/12) - HUD theo mockup lobref (đo lưới, x2 ra đơn vị 1080): BACK / bánh răng to hơn, cao hơn; 2 viên LV / khiên to như mockup
    MNLobby.prototype.LO.back = [105, 90, 145]; MNLobby.prototype.LO.gear = [978, 90, 140];
    MNLobby.prototype.LO.hud = [MNLobby.prototype.LO.hud[0], 82, MNLobby.prototype.LO.hud[2]];
    MNLobby.HUD = { PW: 316, PH: 90, IC: 78, FS: 50 };
}
/** Logo trong đầu sảnh trên stage (tâm x, y + bề rộng hiện của ld_logo) - tính trước khi dựng sảnh (màn loading bay về đây). */
MNLobby.logoGeo = function () { var S1 = MNArt.stage(1800); return MNLobby.b1Logo(S1.W, S1.H, S1.TY); };
