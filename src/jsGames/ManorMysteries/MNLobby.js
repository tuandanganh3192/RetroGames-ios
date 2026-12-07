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
        back: [81.5, 89.5, 124], hud: [177, 89.5, 288], hudTx: [190, 88.5, 70], gear: [994, 87.5, 126],
        tabs: [[125, 216], [335, 211.5], [548.5, 220], [758, 195.5], [962, 216.5]], tabY: 822,
        plate: [540.5, 948, 553], plateOrn: [[179.5, 943, 141.5], [904, 943.5, 138]], plateTx: [546.5, 946.5, 65],
        clipTop: 1100,                      // dải che trên vùng thẻ (dưới thanh rương sao) - hệ cũ, màn HỒ SƠ trừ FY
        // logo trong t_head (khớp mẫu ld_logo trên t_head 1510 px: tâm (739, 805,5), rộng 1190 -> x 1080/1510): màn loading bay về đây
        logo: [546, 641, 548],             // sảnh mới gc_s1b: logo nhỏ lại giữa 2 nút tròn (mockup 285, 335, rộng 286 px x 1,915)
        cols: [278.5, 806.5], row0: 1123, pitch: 442, cardW: 506,
        FY: 570                             // màn HỒ SƠ VỤ ÁN (gc_s1b B): tab 822 -> 252 (mockup 132 px x 1,908)
    },
    // trong thẻ 503 rộng (đo thẻ 'Rose Garden' hàng 2, gốc trên-trái thẻ); pic = lỗ khung t_card (cut_t6 in ra)
    CL: { pic: [251.5, 160, 326], name: [249, 328, 47, 425], pill: [254.5, 386, 160], pillTx: 39,
          lock: [254.5, 149.5, 110], lockPill: [253, 250, 160], lockTx: [279, 250, 56], solved: [388, 72, 192], neu: [391, 63, 169] },
    TAB_KEY: ['all', 'easy', 'med', 'hard', 'exp'], TAB_VIS: [210, 193, 217, 186, 208],
    // tab VI (ảnh _vi vẽ theo chữ: CHUYÊN GIA rộng, DỄ hẹp; cùng mép trái / phải 20..1067 với tab EN): [tâm x, rộng]
    TABS_VI: [[122.5, 205], [308, 150], [473.5, 165], [646.5, 165], [902, 330]],
    /** [tâm x, rộng sprite, rộng chạm] của tab i theo ngôn ngữ. */
    _tabGeo: function (i) {
        if (MNText.lang() === 'vi') { var v = this.TABS_VI[i]; return [v[0], v[1], v[1]]; }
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
        'Whispers at Supper': 'dining', 'The Twelfth Guest': 'music'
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
        this.addChild(this.st);
        this.pops = [];
        this.btns = [];
        this.tab = MNSave.get().tab;
        this._build();
        var self = this;
        this.step(function () {
            MNUi.listen(self); self._staged = false;
            self.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { MNChapter.autoStory(self); })));
        });
        // lần đầu vào game = vụ hướng dẫn tương tác (MNController.startTutorial); popup How to play chỉ còn ở nút ?
    },

    onEnter: function () {
        this._super();
        MNAds.hideBanner();
        MNSound.music(true, 'lobby');
    },

    HALE: { x: 540.5, y: 449 },     // tâm canvas Hale theo px t_head (1510 x 1042) - cut_hale_head.py / hale_geo.json
    step: function (fn) { if (this._staged) this._steps.push(fn); else fn(); },

    /** Toạ độ mockup (x, y xuống) -> stage. */
    _mx: function (x) { return this.OX + x; },
    // màn thấp (tablet 4:3): đầu sảnh + tab + thẻ nâng lên tối đa 140 (cắt bớt trời phía trên tranh) để vùng thẻ còn >= 2 hàng;
    // HUD (pill khiên, bánh răng) vẫn neo đỉnh. lift tính ở ctor trước khi dựng.
    _my: function (y) { return this.TY - y + (y > 150 ? this.lift || 0 : 0); },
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
        // t_head_nh = đầu sảnh KHÔNG Hale (Hale tách riêng). Đổi tên khi đổi nội dung: tên cũ còn trong texture cache của app
        // (portal sống qua nhiều lần mở game) -> máy anh thấy 2 Hale (01/12)
        // t_head_hub = t_head_nh bỏ logo cũ (Codex vẽ lại vườn chỗ logo, ghép SIFT lệch < 0,4 px, mép mờ): logo nhỏ đặt riêng (S1b)
        var head = MNArt.sprite('t_head_hub', 1080);
        head.setAnchorPoint(0.5, 1);
        head.setPosition(this._mx(540), this._my(0) + this.lift);
        this.hubN.addChild(head, 45);
        this.head = head;                // màn loading: tranh dinh thự bay về khớp đầu sảnh rồi hoà vào
        this._hale(head);
        MNUi.Fx.twinkle(this.hubN, this._mx(560), this._my(560), 560, 220, 6, 46);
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
        this.step(function () { self._buildHud(); });
        this.step(function () { self._strip(); self._buildTabs(); });
        this.step(function () { self._buildPlate(); self._buildFilesHead(); });
        this.step(function () { self._buildHub(); });
        this._fillCards(true);
    },

    /**
     * Hale tách khỏi đầu sảnh (anh 01/12 "Hale bước ra"): t_head không còn Hale; Hale 3 khung Codex (hale_h1 thường / h2 chớp mắt /
     * h3 kính nhích, cùng canvas, khớp SIFT vào Hale cũ - tools/mn/cut_hale_head.py) đặt đúng chỗ cũ, logo ld_logo đè lên trên Hale
     * (khít logo cũ). Vào sảnh: Hale trồi lên từ sau logo + nảy (Fx.stepIn, giữ tới lúc chuyển cảnh) rồi chớp mắt / nhích kính lặp.
     */
    _hale: function (head) {
        var kh = head.getScale(), hx0 = head.getPositionX(), hy0 = head.getPositionY(), HW = head.getContentSize().width;
        var G = this.HALE, hl = new cc.Node(), fr = [], i;
        hl.setCascadeOpacityEnabled(true);
        hl.setPosition(hx0 + (G.x - HW / 2) * kh, hy0 - G.y * kh);
        var HN = ['hale_h1', 'hale_h2', 'hale_h3'];       // tên đủ (check tìm ảnh theo chuỗi)
        for (i = 1; i <= 3; i++) {
            var sp = MNArt.sprite(HN[i - 1]);
            sp.setScale(kh);
            sp.setVisible(i === 1);
            hl.addChild(sp);
            fr.push(sp);
        }
        this.hubN.addChild(hl, 45);
        this.haleN = hl;
        var lg = MNArt.sprite('ld_logo', this.LO.logo[2]), LG = MNLobby.logoGeo();
        lg.setPosition(LG.x, LG.y);
        this.hubN.addChild(lg, 45);
        this.logoS = lg;
        var show = function (k) { return cc.callFunc(function () { for (var q = 0; q < 3; q++) fr[q].setVisible(q === k); }); };
        var life = function () {
            hl.runAction(cc.repeatForever(cc.sequence(cc.delayTime(2.4), show(1), cc.delayTime(0.13), show(0), cc.delayTime(2.6),
                show(2), cc.delayTime(0.75), show(0), cc.delayTime(1.2), show(1), cc.delayTime(0.12), show(0))));
        };
        MNUi.Fx.stepIn(hl, 0, 150, life);
    },

    _buildHud: function () {
        var self = this, L = this.LO;
        // HUD: pill khiên | bánh răng
        // pill khiên: cạnh nút BACK (thu 0,68 để lọt giữa BACK và nơ mũ Hale); đầu sảnh bị nâng (lift > 24, máy lùn / tablet) thì mũ
        // Hale lên ngang HUD -> dời pill sang phải Hale (trên mái dinh thự, trước bánh răng) - không đè Hale / logo (anh 01/12)
        var hs = this.lift > 24 ? 0.9 : 0.68, hx = this.lift > 24 ? 720 : L.back[0] + L.back[2] / 2 + 12 + 46 + L.hud[2] * hs / 2;
        this.hudGeo = { x: hx, s: hs };
        var hp = this._put('t_hud_pill', L.hud[2] * hs, this._mx(hx), this._my(L.hud[1]), 60, false, this.hubN);
        MNUi.Fx.slideIn(hp, 0.05, -300, 0);
        this.coinLb = MNArt.label(MNText.num(MNSave.get().shields), Math.round(L.hudTx[2] * hs), MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
        this.coinLb.setAnchorPoint(0, 0.5);         // số bắt đầu ngay sau khiên như mockup
        this.coinLb.setPosition(this._mx(hx + (L.hudTx[0] - L.hud[0]) * hs), this._my(L.hudTx[1]));
        this.hubN.addChild(this.coinLb, 61);
        MNUi.Fx.slideIn(this.coinLb, 0.05, -300, 0);
        var bk = MNUi.btn(this, this.st, 'b_back', L.back[2], 0, this._mx(L.back[0]), this._my(L.back[1]), function () { self.onBack(); }, { z: 60 });
        MNUi.Fx.slideIn(bk.node, 0.05, -300, 0);
        var gb = MNUi.btn(this, this.st, 't_gear', L.gear[2], 0, this._mx(L.gear[0]), this._my(L.gear[1]), function () { MNPopups.settings(self, false); }, { z: 60 });
        var chb = MNCheat.button(this, this.hubN, this._mx(122), this.TY - 196, 190);   // chỉ gói test; không theo lift (tablet: lift đẩy CHEAT lên đè BACK); chỉ ở sảnh (màn HỒ SƠ: đè tab)
        if (chb) chb.grp = 'HUB';
        MNUi.Fx.slideIn(gb.node, 0.05, 200, 0);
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
        if (!list.length) return;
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
        var tag = MNArt.sprite('t_size_pill', C.pill[2]);
        tag.setPosition(px(C.pill[0]), py(C.pill[1]));
        add(tag, 6);
        var n = info ? info.n : 0;
        if (!sl.tl || sl.n !== n) {
            // nhãn cỡ có viền (10 nhãn TTF): giữ theo ô, chỉ dựng lại khi đổi cỡ
            if (sl.tl && sl.tl.getParent()) sl.tl.removeFromParent(true);
            sl.tl = MNArt.label(info ? n + 'x' + n : '', C.pillTx, MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
            sl.tl.setPosition(px(C.pill[0]), py(C.pill[1]) + 1);
            node.addChild(sl.tl, 7);
            sl.n = n;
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
            var lk = MNArt.sprite('t_lock', C.lock[2]);
            lk.setPosition(px(C.lock[0]), py(C.lock[1]));
            add(lk, 8);
            var lp = MNArt.sprite('t_lock_pill', C.lockPill[2]);
            lp.setPosition(px(C.lockPill[0]), py(C.lockPill[1]));
            add(lp, 8);
            var nd = String(MNSave.need(cd.lv, cd.idx));
            if (!sl.ln || sl.lnS !== nd) {
                // số khiên có viền (10 nhãn TTF): giữ theo ô, chỉ dựng lại khi đổi số
                if (sl.ln && sl.ln.getParent()) sl.ln.removeFromParent(true);
                sl.ln = MNArt.label(nd, C.lockTx[2], MNArt.C.white, { font: 'round', outline: MNArt.C.shadow });
                sl.ln.setPosition(px(C.lockTx[0]), py(C.lockTx[1]));
                node.addChild(sl.ln, 9);
                sl.lnS = nd;
            }
            sl.ln.setVisible(true);
        }
        if (sl.ln && (cd.solved || cd.next || cd.open)) sl.ln.setVisible(false);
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
        if (!cd.open) { MNPopups.toast(this, MNText.fmt(MNText.T.lockedShields, MNSave.need(cd.lv, cd.idx))); MNUi.Fx.shake(cd.node); return; }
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
        if (this.coinLb && this.coinLb._lb) this.coinLb._lb.setString(MNText.num(MNSave.get().shields));
        var ch = this._refreshCards();
        if (this._hubRefresh) this._hubRefresh();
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
        this.scene.exitGame();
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
MNLobby.liftFor = function (TY) {
    // sảnh mới (gc_s1b A): khối dưới cần tới y 1880 (mockup 1911 cao); màn thấp hơn -> nâng đầu sảnh tối đa 140 (cắt trời)
    return Math.max(0, Math.min(140, 1880 - TY));
};

/** Logo trong đầu sảnh trên stage (tâm x, y + bề rộng hiện của ld_logo) - tính trước khi dựng sảnh. */
MNLobby.logoGeo = function () {
    var S = MNArt.stage(1800), L = MNLobby.prototype.LO;
    return { x: (S.W - 1080) / 2 + L.logo[0], y: S.TY - L.logo[1] + MNLobby.liftFor(S.TY), w: L.logo[2] };
};
