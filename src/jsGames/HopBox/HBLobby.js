// FILE: src/jsGames/HopBox/HBLobby.js
/**
 * Sảnh Chick Carton (mockup A1 kit/gen/ref/a1_lobby_1080.png): nền trang trại, nút BACK (về portal) trái trên, viên xu giữa,
 * cài đặt phải; logo; nút tính năng tròn hai bên (SPIN, lịch Login 7, quà Daily Gift, cúp xếp hạng); gà mẹ + gà con; viên
 * streak; nút PLAY / LEVEL N to + huy hiệu phần tử. Tính năng CHƯA tới mốc mở thì ẨN như gốc (Login 7 từ màn 8, Daily Gift
 * từ 10, streak từ 11, thanh sự kiện 13, cúp Derby 14 (hạng trong cúp + đồng hồ kỳ), SPIN 18, heo đất 25 (đồng hồ kỳ)).
 * Nút PLAY theo màn kế: thường xanh "PLAY", Hard đỏ "HARD", Super Hard tím "SUPER HARD" (mockup m_lobby_hard_v2); huy hiệu
 * phần tử theo NỘI DUNG màn kế (HBMeta.mechTag, như gốc NextLevelMechTagProvider).
 * Vào sảnh: các cụm hiện lần lượt (logo rơi nảy, nút bung so le, ví trượt + đếm số, gà mẹ nhún), rồi hàng popup tự bật của
 * sảnh (HBFlow.lobbyEnter: chốt Derby -> cứu streak -> Login 7 -> Daily Gift -> Welcome sự kiện). Đồng hồ cập nhật mỗi giây.
 * Sảnh KHÔNG banner (luật studio) -> onEnter gọi hideBanner.
 * Bố cục: HUD neo đỉnh, khối giữa (logo .. PLAY, y thiết kế 160..1880) phóng đều cho vừa, căn giữa; nền cover.
 */
var HBLobby = cc.Layer.extend({
    // SẢNH V3 (anh 24/11: "ghép chuẩn mockup", mockup kit/mock916/m_lobby_v3.png 941 x 1672 -> 1080 x 1920). Số đo bằng script
    // hopbox-tmp/lb3/meas_kit3.py (khớp mảnh kit lên mockup) + meas_txt3.py (hộp chữ) + meas_ev3.py (thanh sự kiện):
    // [x, y (xuống), rộng (, cao)] ; *Box = hộp ALPHA [x0, y0, x1, y1] ; *Cap = cao chữ hoa px. Kit mới kit/lobby3 (Codex,
    // gen/cut_lb3.py): viên xu liền nút "+", 5 nút tròn viền đậm + biển nhãn, thanh sự kiện 3 lớp, nút JOURNEY to + thẻ giờ cam.
    L: {
        back: [113, 89.5, 127], settings: [981.5, 86.5, 130],
        // viên xu (lobby3/coin_pill: xu trái + nút "+" phải nướng liền): hộp alpha [tâm x, tâm y, rộng, cao], 3-slice ngang giữ
        // xu / nút tròn (mép cắt = tỉ lệ bề ngang ảnh); chữ "1,250" tâm chữ hoa [x, y]
        coin: [544.5, 85, 431, 124], coinCaps: [0.364, 0.26], coinCap: 48, coinText: [545, 83.5],
        logo: [541, 514, 539.4],
        // quanh logo: quầng [dx, dy, rộng] + lấp lánh [dx, dy (lên), rộng] so tâm logo (logo v3 = 0,93 v2)
        logoHalo: [0, 9, 707], logoSpark: [[-251, 102, 60], [-290, 37, 41], [253, 112, 56], [290, 48, 43], [-200, -149, 47],
                                           [219, -140, 50], [5, 177, 37]],
        // nút tròn (lobby3/fb_*, ảnh 330 có lề -> rộng ảnh = đường kính x 1,0186): [x, y, rộng ảnh]
        spin: [132.5, 663.5, 229.2], login: [132.5, 906.5, 232.3], gift: [950, 664, 232.3], cup: [951, 902.5, 233.3],
        // heo đất: anh 24/11 "piggy bị nhỏ và ko thẳng các btn bên trên" -> cùng ảnh / cỡ nút cúp (ảnh fb_* chung canvas 392, vành
        // như nhau), tâm x cột phải 951, tâm y cách đều (quà 664 -> cúp 902,5 -> heo 1141, bước 238,5); mockup v3 vẽ heo 196 lệch phải 17
        piggy: [951, 1141, 233.3],
        // nhãn trắng viền dưới nút (SPIN / CLAIM): tâm chữ hoa dưới tâm nút ; chấm "!" [dx, dy lên, rộng]
        fbCap: 33, fbLabel: 56, fbLy: { login: 58.5, gift: 57 }, fbLx: { gift: 1.5 }, alert: [70, 87, 76], alertDx: { spin: -7.5 },
        // biển kem dưới cúp / heo (lobby3/label_plate, 3-slice): [dy dưới tâm nút, rộng, cao hộp alpha] ; chữ nâu cao chữ hoa
        plate: { cup: [62.5, 185, 50], piggy: [62.5, 185, 50] }, plateCap: 27, plateColor: [62, 32, 12],
        cupRank: [0, 40.5, 35],
        // thanh sự kiện 3 lớp (lobby3/ev_rim rỗng + ev_groove + ev_fill ProgressTimer): hộp alpha khung ; lỗ khung trong ảnh
        // NGUỒN 1427 x 222 (rãnh / ruột phủ lỗ + 3 px) ; ruột hiện từ x evFillX0 (bên phải bắp, mockup "1/10" ruột xanh 290..345)
        evBar: [134, 191, 963, 314], evSrc: [1427, 222], evGroove: [57, 54, 1004, 164], evFillX0: 282,
        evIcon: [217, 250, 147], evHalo: [217, 250, 240], evCorn: 124,
        evText: [533.5, 250.3, 37.5], evX30: [883, 246.5, 45], evCoin: [782, 249],
        // thẻ giờ kem dưới thanh: dò mép mockup v3 vành kem 395..683 x 281..351 (= v2)
        evTimer: [539, 316],
        cast: [559.5, 1164.5, 1021.4],
        // cast tách lớp: toạ độ cast_positions.json (đo trên mockup cũ, khớp hộp cast v2 [58, 743]) -> v3: [x0 cũ, y0 cũ, x0 mới,
        // y0 mới, tỉ lệ] (khớp mẫu cast_picnic_group: v2 s 1,148 hộp [58, 743] ; v3 s 0,943 hộp [117, 735])
        castT: [58, 743, 117, 735, 0.8214],
        // anh 25/11 "gà trông giả": gà xanh / tím trong khay nâng 30 (chân thò dưới đáy khay trước) ; bóng dưới chân cast (fx/shadow_oval):
        // [rộng / rộng alpha lớp, tâm bóng trên đáy alpha (x rộng bóng), độ đục mỗi lớp]
        castShadow: { hen: [0.7, 0.02, 230], chick_yellow_basket: [0.9, 0.03, 255], chick_orange: [0.92, 0.03, 255],
                      chick_pink_seeds: [0.88, 0.03, 255], chick_turquoise_can: [0.9, 0.03, 255], egg_tray_back: [1.05, 0.05, 255] },
        // khớp TỪNG lớp lên mockup v3 (hopbox-tmp/lb3/meas_cast3.py: hộp ảnh đủ [x0, y0, rộng] ; khay sau = khay trước) - đè castT
        castPos: { chick_blue: [361.7, 1143.7, 210.1], chick_orange: [109.9, 1105.9, 237.3], chick_pink_seeds: [670.5, 996.5, 217.0],
                   chick_purple: [507.3, 1147.9, 198.1], chick_turquoise_can: [717.1, 1189.7, 219.7], chick_yellow_basket: [178.4, 945.4, 309.5],
                   egg_tray_back: [352.4, 1232.8, 348.6], egg_tray_front: [352.4, 1232.8, 348.6], hen: [314.9, 682.9, 445.8] },
        streak: [541, 1445.5, 241.5, 85, 0.492], streakCap: 41, streakText: [587.5, 1443.5],
        // PLAY: 2 kiểu. pj = có JOURNEY (mockup v3: PLAY trên, JOURNEY dưới cùng cỡ, huy hiệu nhỏ đè trái PLAY) ; p = chưa mở
        // Journey (anh 24/11: "PLAY to hơn cho dễ bấm và đỡ trống" -> cỡ PLAY mockup v2, giữa khoảng streak .. đáy)
        // play [x, y, rộng, cao hộp alpha, tỉ lệ góc] ; playH cao theo ảnh nút xanh / đỏ / tím ; 2 dòng chữ hoa + tâm so mặt nút
        // anh 25/11 "btn play và journey thẳng hàng và to ngang nhau" (bỏ bản Codex vẽ lại pjr: "xấu, làm như cũ"): PLAY và JOURNEY
        // CÙNG tâm x 538, CÙNG hộp 554 x 180 (PLAY nới 467 -> 554, JOURNEY 190 -> 180), khe dọc 12; huy hiệu đè mép trái PLAY 31 như cũ;
        // viên streak lên 8 (khe 10 tới PLAY)
        pj: { play: [538, 1588, 554, 180, 0.808], playH: [177.3, 180, 180], playCap: [55, 35], playDy: [26.5, -36],
              elem: [204.5, 1582.5, 175], elemTag: [206.5, 1652, 180, 55.5], elemCap: 21 },
        // anh 24/11 "Arrow Tray nhỏ hơn, chỉ là 1 tag gắn cạnh PLAY, giờ nhìn như 1 button": huy hiệu cỡ kiểu pj (175) đè mép trái
        // PLAY 31 px (gốc ảnh 53: huy hiệu nhỏ dính đầu trái nút LEVEL), thẻ tên như pj
        p: { play: [567, 1685, 591, 235, 1.048], playH: [231.5, 235, 235], playCap: [73, 47], playDy: [35.5, -48.5],
             elem: [215, 1679.5, 175], elemTag: [217, 1749, 180, 55.5], elemCap: 21 },
        // thẻ tên phần tử (đo điểm ảnh mockup v3 24/11: thẻ "Arrow Tray" 185..362 x 1629..1681, chữ 201..346 -> lề chữ 16 mỗi bên):
        // rộng = max(rộng mockup, rộng chữ + 2 x lề) để tên dài (Double Tray) không bị co chữ
        elemPad: 17,
        // nút JOURNEY (lobby3/btn_journey_big trơn + đèn lồng rời lobby3/journey_lantern): hộp alpha, 3-slice mép [trái, phải] theo bề ngang ảnh ;
        // chữ [x, y, cao chữ hoa] ; thẻ giờ cam (lobby3/timer_tag_red, đồng hồ nướng trái) hộp alpha + chữ [x, y, cao]
        // anh 24/11 "play và journey xem lại đúng mockup chưa" (đo hopbox-tmp/pj_meas): chữ JOURNEY quét cỡ font game lấy IoU tốt
        // nhất trên mực mockup (cao chữ hoa 52 IoU 0,77, mực 344 x 58 tâm 539 / 1774; cũ 61 -> mực 393 x 63 chạm đèn lồng) ; x bù lệch
        // mực / neo nhãn ; thẻ giờ cam: mép ngoài mockup 412..667, đáy 1901 (cũ 407..677, đáy 1904) ; chữ giờ tâm mực mockup 565,5 / 1865,5
        // 24/11 tối: nút + đèn lồng vẽ lại Codex chung 1 tờ (kit/gen/cut_pj2.py), đèn lồng RỜI đứng thẳng: jLantern = hộp alpha
        // [x0, y0, x1, y1] khổ mockup (thân đỏ mockup 719..803, tâm 761 ; chóp 1677 .. tua 1810 - đo hopbox-tmp/pj_gen/meas2.py)
        journey: [261, 1690, 815, 1870], jCaps: [0.2, 0.3], jText: [538.5, 1778.5, 52], jLantern: [715, 1688, 807, 1817],
        // 24/11 tối: thẻ giờ vẽ lại Codex theo mockup (kit/gen/cut_pj2.py): đồng hồ nhỏ không chuông, nằm
        // trọn trong thẻ (đồng hồ 0,15..0,33 bề ngang ảnh -> mép trái 3-slice 0,36 để không kéo méo đồng hồ)
        jTag: [411, 1833, 668, 1900], jTagCaps: [0.36, 0.12], jTagText: [566, 1867, 27],
        // nút CHEAT (bản test): phải nút BACK (anh 24/11)
        cheat: [252, 88, 140, 64],
        // đổi theo kiểu PLAY (_build gán từ pj / p)
        play: null, playH: null, playCap: null, playDy: null, elem: null, elemTag: null, elemCap: null,
        playKind: [['btn_play', 'PLAY', [3, 57, 5]], ['btn_play_hard', 'HARD', [67, 1, 1]], ['btn_play_super', 'SUPER HARD', [48, 6, 78]]],
        midTop: 160, midBot: 1920          // khối giữa = cả phần dưới HUD (máy 1920 khớp đúng toạ độ mockup)
    },

    ctor: function (scene) {
        this._super();
        this.scene = scene;
        var self = this;
        var vs = cc.director && cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
        var vo = cc.director && cc.director.getVisibleOrigin ? cc.director.getVisibleOrigin() : cc.p(0, 0);
        this.K = vs.width / 1080;
        this.HH = vs.height / this.K;
        HBArt.setStageScale(this.K);
        this.u = Math.max(0.62, Math.min(1, this.HH / 1920));
        // TY: đỉnh vùng an toàn (dưới tai thỏ / lỗ camera - HBArt.safeTop); HUD + khối giữa đo từ TY, nền vẫn phủ trọn HH
        this.ST = HBArt.safeTop(this.HH); this.TY = this.HH - this.ST;
        var avail = this.TY - this.L.midTop * this.u, need = this.L.midBot - this.L.midTop;
        this.ks = Math.min(1, avail / need);
        this.midY = this.TY - this.L.midTop * this.u - (avail - need * this.ks) * 0.5;
        // máy dài (khối giữa căn giữa -> hở dưới HUD): thanh sự kiện NEO dưới HUD như mockup (cách viên xu như máy 1920) - anh 24/11
        // "thanh progress ngô đẩy lên cao hơn để logo cao lên và to hơn": evUp = khoảng nâng (px sân khấu), logo dùng chỗ trống đó
        // anh 25/11 "button play và journey ... cứ lộn xộn" (máy 20:9: khối giữa căn giữa -> cụm PLAY / JOURNEY lơ lửng, dưới trống
        // ~12 % màn): cụm nút đáy (streak, PLAY, huy hiệu, JOURNEY) NEO ĐÁY như mockup (cách đáy như máy 1920) -> bDn = cả phần hở
        // dưới; gà mẹ + gà con + khăn picnic xuống nửa phần đó (cDn) để khoảng trống chia đều trên / dưới cụm gà
        this.bDn = Math.max(0, this.midY - need * this.ks);
        this.cDn = this.bDn * 0.5;
        this.evUp = Math.max(0, (this.TY - this.L.evBar[1] * this.u) - (this.midY - (this.L.evBar[1] - this.L.midTop) * this.ks));
        this.addChild(new cc.LayerColor(cc.color(120, 170, 90, 255), cc.winSize.width + 4, cc.winSize.height + 4), -1);
        this.stage = new cc.Node();
        this.stage.setScale(this.K);
        this.stage.setPosition(vo.x, vo.y);
        this.addChild(this.stage);
        this.pops = [];
        this.btns = [];
        // kiểu khối PLAY: có JOURNEY (mockup v3: PLAY trên, JOURNEY dưới) / chưa mở Journey (PLAY to) - L riêng từng sảnh
        var L = {}, k, P = HBSave.get(), jOn = typeof HBJUi !== 'undefined' && typeof HBJMeta !== 'undefined' && HBJMeta.open(P);
        for (k in this.L) if (this.L.hasOwnProperty(k)) L[k] = this.L[k];
        var md = jOn ? L.pj : L.p;
        for (k in md) if (md.hasOwnProperty(k)) L[k] = md[k];
        this.L = L;
        this._jMode = !!jOn;
        this._build();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { HBTouchPin.hold(t); return self._touch('began', t.getLocation()); },
            onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation()); }
        }), this);
    },

    onEnter: function () {
        this._super();
        var self = this;
        HBAds.hideBanner();
        HBSound.music(true, 'lobby');
        this.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
            var steps = HBFlow.lobbyEnter(HBSave.get(), HBSave.now());
            HBFlow.run(steps, {
                derbyEnd: function (s, next) { HBPopMeta.derbyEnd(self, function () { self.refresh(); next(); }); },
                rescue: function (s, next) { HBPopMeta.streakRescue(self, s, function () { self.refresh(); next(); }, false); },
                login: function (s, next) { HBPopups.login7(self, next); },
                gift: function (s, next) { HBPopups.dailyGift(self, next); },
                event: function (s, next) { HBPopMeta.eventIntro(self, s, next); }
            }, function () { self.refresh(); }, self._log);
        })));
        this.schedule(this._tick, 1);
    },

    /** Mỗi giây: đồng hồ sự kiện / Derby / heo; kỳ hết thì dựng lại trạng thái nút. */
    _tick: function () {
        var P = HBSave.get(), now = HBSave.now(), ev = HBMeta.eventOn(P, now), cup = HBMeta.derbyOn(P, now) || (P.cup.season && P.level >= HBMeta.F.cup);
        if (ev !== this._evOn || HBMeta.piggyOn(P, now) !== this._pigOn) { this.refresh(); return; }
        if (ev && this.evTimer) this.evTimer.lb.setText(HBMeta.fmtLeft(HBMeta.eventLeft(P, now)));
        if (cup && this.fb.cup.label) this.fb.cup.label.setText(HBMeta.fmtLeft(HBMeta.derbyLeft(P, now)));
        if (this._pigOn && this.fb.piggy.label) this.fb.piggy.label.setText(HBMeta.fmtLeft(HBMeta.piggyLeft(P, now)));
    },

    /** Điểm khối giữa (x, yd thiết kế) -> stage. */
    _p: function (x, yd) { return cc.p(540 + (x - 540) * this.ks, this.midY - (yd - this.L.midTop) * this.ks); },
    /** _p cho cụm nút đáy (neo đáy, xem bDn) / cụm gà (cDn). */
    _pb: function (x, yd) { var p = this._p(x, yd); p.y -= this.bDn; return p; },
    _pc: function (x, yd) { var p = this._p(x, yd); p.y -= this.cDn; return p; },
    _h: function (x, yd) { return cc.p(x < 540 ? x * this.u : 1080 - (1080 - x) * this.u, this.TY - yd * this.u); },

    _btn: function (node, x, y, w, h, cb) {
        var b = { node: node, x: x, y: y, w: w, h: h, cb: cb, on: true };
        this.btns.push(b);
        return b;
    },

    _build: function () {
        var st = this.stage, L = this.L, HH = this.HH, u = this.u, s = this.ks, P = HBSave.get(), self = this, i, p;
        // nền cover + dải nối khi máy cao
        // máy dài (>= 19:9) dùng nền 9:20 của kit (dải giữa khớp nền 9:16) để không phóng cắt mất đất / trời
        HBArt.setTheme('main');
        // nền v3 (Codex tách thẳng từ mockup m_lobby_v3: khăn picnic gọn, gà đứng đúng chỗ) - kit lobby/lobby_bg3(_tall)
        var bgG = HBArt.has('lobby', 'lobby_bg3') ? 'lobby' : 'bg', b3 = bgG === 'lobby';
        // (nền dài cũ lobby_bg_tall gỡ 26/11: chỉ bản v3 có bản máy dài)
        var bn = b3 && HH / 1080 > 1.9 && HBArt.has('lobby', 'lobby_bg3_tall') ? 'lobby_bg3_tall' : (b3 ? 'lobby_bg3' : 'bg_lobby');
        var it = HBArt.info(bgG, bn), bg = HBArt.sprite(bgG, bn);
        if (it) { var k = Math.max(1080 / it.w, HH / it.h); bg.setScale(k); bg.setAnchorPoint(0.5, 0.5); bg.setPosition(540, HH / 2); }
        st.addChild(bg, 0);
        // HUD
        // bản một game trên iOS không được rời game: không tạo nút BACK sảnh (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            p = this._h(L.back[0], L.back[1]);
            var bk = HBArt.ui('btn_back', L.back[2] * u);
            bk.setPosition(p); st.addChild(bk, 40);
            HBFx.popIn(bk, 0.05, 0.4);
            this._btn(bk, p.x, p.y, L.back[2] * u + 20, L.back[2] * u + 20, function () { self.onBack(); });
        }
        p = this._h(L.settings[0], L.settings[1]);
        var se = HBArt.ui('btn_settings', L.settings[2] * u);
        se.setPosition(p); st.addChild(se, 40);
        HBFx.popIn(se, 0.1, 0.4);
        this._btn(se, p.x, p.y, L.settings[2] * u + 20, L.settings[2] * u + 20, function () { HBPopups.settings(self, false); });
        // viên xu v3 (lobby3/coin_pill: xu trái + nút "+" phải nướng LIỀN trong viên - anh 24/11 "dấu cộng ko ăn nhập"): 3-slice
        // ngang theo hộp alpha mockup (giữ tròn xu / nút) ; chữ giữa rãnh tối giữa xu và nút như mockup
        p = cc.p(540 + (L.coin[0] - 540) * u, this.TY - L.coin[1] * u);
        var cpi = HBArt.info('lobby3', 'coin_pill');
        var cp = HBArt.atBox(HBJUi.nineH('lobby3', 'coin_pill', L.coin[2] * u, L.coin[3] * u, Math.round(cpi.w * L.coinCaps[0]),
                                         Math.round(cpi.w * L.coinCaps[1])), p.x, p.y);
        cp._mk = 'lobby.coin';
        st.addChild(cp, 40);
        this.coinLabel = HBArt.label('0', HBArt.capSize(L.coinCap * u), { w: L.coin[2] * u * 0.42, edge: [44, 7, 3], mk: 'lobby.coin/t' });
        this.coinLabel.setPosition(540 + (L.coinText[0] - 540) * u, this.TY - L.coinText[1] * u);
        st.addChild(this.coinLabel, 41);
        HBFx.slideIn(cp, 0.2, 0, 220); HBFx.slideIn(this.coinLabel, 0.2, 0, 220);
        HBFx.countUp(this.coinLabel, 0, P.coins, 0.6, null, 0.5);
        // logo (máy dài: thanh sự kiện nâng evUp -> logo TO thêm tối đa 20 % (đáy giữ, đỉnh lên) rồi cả khối lên 40 % phần dư, cách
        // gà mẹ xa hơn, cách thẻ giờ đều hơn)
        var li = HBArt.info('lobby', 'logo_chick_carton'), lh = (li ? li.h / li.w : 0.636) * L.logo[2] * s;
        var lg = Math.min(0.2 * lh, this.evUp * 0.6), lk = (lh + lg) / lh;
        p = this._p(L.logo[0], L.logo[1]);
        p.y += lg / 2 + (this.evUp - lg) * 0.4;
        s = s * lk;
        this.logo = HBArt.ui('logo', L.logo[2] * s);
        this.logo.setPosition(p); st.addChild(this.logo, 20);
        var lfx = new cc.Node();
        lfx.setPosition(p); st.addChild(lfx, 19);
        HBAnim.halo(lfx, L.logoHalo[0] * s, L.logoHalo[1] * s, L.logoHalo[2] * s, 0);
        var lsp = new cc.Node(), sp = [], q;
        lsp.setPosition(p); st.addChild(lsp, 21);
        for (q = 0; q < L.logoSpark.length; q++) sp.push([L.logoSpark[q][0] * s, L.logoSpark[q][1] * s, L.logoSpark[q][2] * s]);
        HBAnim.sparkles(lsp, sp, 0);
        HBFx.dropIn(this.logo, 0.1, 360);
        this.logo.runAction(cc.sequence(cc.delayTime(1.2), cc.callFunc(function () { HBFx.breathe(self.logo, 0.025, 2.0); })));
        s = this.ks;
        // cast sảnh TÁCH LỚP (kit lobby/cast + cast_positions.json, toạ độ trên m_lobby 941 x 1672 -> x 1080/941): vẽ theo z (gà mẹ
        // sau cùng, khay trứng 2 lớp kẹp gà xanh / tím), neo chân, động lệch pha (HBAnim.castIdle). Thiếu kit tách lớp -> 1 sprite cũ.
        var cg = HBArt.manifest().groups.cast || null, cnames = [], nm, KM = 1080 / 941;
        if (cg) for (nm in cg) if (cg.hasOwnProperty(nm) && cg[nm].pos && nm !== 'cast_egg_tray') cnames.push(nm);
        this.castNodes = [];
        if (cnames.length) {
            cnames.sort(function (a, b) { return cg[a].pos.z - cg[b].pos.z; });
            for (q = 0; q < cnames.length; q++) {
                // toạ độ mockup cũ -> v3 (L.castT: cả cụm thu 0,82 + dời theo khớp mẫu cast_picnic_group)
                var ps = cg[cnames[q]].pos, T = L.castT, cw = ps.src[0] * ps.k_mock * KM * T[4], chh = ps.src[1] * ps.k_mock * KM * T[4];
                var cx0 = T[2] + (ps.tl[0] * KM - T[0]) * T[4], cy0 = T[3] + (ps.tl[1] * KM - T[1]) * T[4];
                var cP = L.castPos[cnames[q].slice(5)];
                if (cP) { cx0 = cP[0]; cy0 = cP[1]; chh = cP[2] * ps.src[1] / ps.src[0]; cw = cP[2]; }
                var cn = HBArt.spriteW('cast', cnames[q], cw * s);
                cn.setAnchorPoint(0.5, 0);
                cn.setPosition(this._pc(cx0 + cw / 2, cy0 + chh));
                cn._mk = 'lobby.cast';
                st.addChild(cn, 12 + Math.round(ps.z * 2));
                HBFx.popIn(cn, 0.3 + 0.06 * q, 0.6);
                this.castNodes.push({ n: cn, k: cnames[q] });
                // anh 25/11 "mấy con gà ở lobby trông giả vì không có bóng như mockup": bóng mềm (fx/shadow_oval) dưới chân hộp alpha,
                // rộng theo L.castShadow (tỉ lệ bề rộng alpha); gà trong khay trứng (xanh / tím) dùng chung bóng khay; z 11 = trên nền,
                // dưới mọi lớp cast
                var shK = L.castShadow[cnames[q].slice(5)], cbi = HBArt.info('cast', cnames[q]);
                if (shK && cbi && cbi.bbox && HBArt.has('fx', 'shadow_oval')) {
                    var cks = cw * s / cbi.w, cb = cbi.bbox, sw = (cb[2] - cb[0]) * cks * shK[0];
                    // ảnh bóng kit rất nhạt (alpha đỉnh 67) -> chồng 2 lớp: đỉnh ~ 35-40 % như bóng mockup
                    for (var sj = 0; sj < 2; sj++) {
                        var shd = HBArt.spriteA('fx', 'shadow_oval', sw * (sj ? 0.72 : 1));
                        shd.setPosition(cn.getPositionX() + ((cb[0] + cb[2]) / 2 - cbi.w / 2) * cks,
                                        cn.getPositionY() + (cbi.h - cb[3]) * cks + sw * shK[1]);
                        shd._mk = 'lobby.cast_shadow';
                        st.addChild(shd, 11);
                        shd.setOpacity(0);
                        shd.runAction(cc.sequence(cc.delayTime(0.4 + 0.06 * q), cc.fadeTo(0.3, shK[2])));
                    }
                }
            }
            var castL = this.castNodes;
            this.runAction(cc.sequence(cc.delayTime(1.1), cc.callFunc(function () { HBAnim.castIdle(castL); })));
        } else {
            p = this._pc(L.cast[0], L.cast[1]);
            var ci = HBArt.info('ui', 'cast');
            this.cast = HBArt.spriteW('ui', 'cast', L.cast[2] * s);
            if (ci) {
                this.cast.setAnchorPoint(0.5, 0);
                this.cast.setPosition(p.x, p.y - ci.h * this.cast._sy * 0.5);
            } else this.cast.setPosition(p);
            st.addChild(this.cast, 12);
            HBFx.popIn(this.cast, 0.3, 0.6);
        }
        // nút tính năng (ẩn khi chưa mở) - v3 lobby3/fb_*: vành kem dày + viền nâu đậm ngoài, đĩa gỗ tối (anh 24/11: "2 dãy
        // button dọc chìm vào nền quá")
        this.fb = {};
        this._fbtn('spin', 'fb_spin', L.spin, HBText.SPIN, HBMeta.spinOpen(P), 0.5, function () {
            HBPopMeta.luckySpin(self, {}, function () { self.refresh(); });
        });
        this._fbtn('login', 'fb_login', L.login, HBText.CLAIM, HBMeta.loginOpen(P), 0.58, function () { HBPopups.login7(self); });
        this._fbtn('gift', 'fb_gift', L.gift, HBText.CLAIM, HBMeta.giftOpen(P), 0.54, function () { HBPopups.dailyGift(self); });
        this._fbtn('cup', 'fb_cup', L.cup, ' ', P.level >= HBMeta.F.cup, 0.62, function () {
            HBPopMeta.derbyBoard(self, { lobby: true }, function () { self.refresh(); });
        }, { plate: L.plate.cup });
        // anh 26/11 "button piggy bank không diễn action như các button trong dãy mà hiện luôn": dựng với cờ thật (trước false ->
        // không popIn, refresh() bật hiện thẳng) -> bung theo nhịp cùng dãy
        this._fbtn('piggy', 'fb_piggy', L.piggy, ' ', HBMeta.piggyOn(HBSave.get(), HBSave.now()), 0.66, function () {
            HBPopMeta.piggy(self, { lobby: true }, function () { self.refresh(); });
        }, { plate: L.plate.piggy });
        // hạng Derby trên mặt cúp vàng (mockup v3: số nâu đậm giữa lòng cúp)
        var cupN = this.fb.cup.node;
        this.cupRank = HBArt.label('', HBArt.capSize(L.cupRank[2] * s), { plain: true, font: HBArt.FONT_T(), color: [82, 40, 8] });
        this.cupRank.setPosition(L.cupRank[0] * s, L.cupRank[1] * s);
        cupN.addChild(this.cupRank, 2);
        // thanh sự kiện thu thập (đợt 2, từ màn 13)
        this._buildEvent();
        // streak (từ màn 11 = sau khi thắng màn 10)
        // anh 24/11 "button x1 và play phải thẳng hàng nhau": tâm ngang viên streak = tâm ngang nút PLAY (kiểu p / pj)
        p = this._pb(L.play[0], L.streak[1]);
        this.streakNode = new cc.Node();
        this.streakNode.setPosition(p); st.addChild(this.streakNode, 22);
        var spl = HBArt.atBox(HBArt.nineBox('ui', 'pill_streak', L.streak[2] * s, L.streak[3] * s, L.streak[4] * s, 45), 0, 0);
        spl._mk = 'lobby.streak';                     // soát pixel (do_lech): cụm mặt trời nướng sẵn + chữ giữa mặt viên
        this.streakNode.addChild(spl, 0);
        // chữ "xN": mặt trời + đồi nướng sẵn LIỀN mép trái mặt viên (không phải icon rời) -> chữ giữa PHẦN MẶT XANH còn lại [mép
        // phải đồi .. mép phải mặt] (TEST_MAY_V6 rà viên icon + chữ: theo mockup chữ lệch trái 8,5 px / lên 4,5 px so phần xanh);
        // dọc: chữ hoa giữa mặt xanh (art.json face, loang pack_atlas.FACE_TA)
        this.streakLabel = HBArt.label('x0', HBArt.capSize(L.streakCap * s), { edge: [3, 19, 76], mk: 'lobby.streak/t' });
        var sfr = HBArt.faceRest(spl, 'ui', 'pill_streak');           // HBArt.FACE_LEFT: mặt xanh trọn từ cột 189 / 449
        if (sfr) this.streakLabel.setPosition(sfr.x, sfr.y);
        else this.streakLabel.setPosition((L.streakText[0] - L.streak[0]) * s, -(L.streakText[1] - L.streak[1]) * s);
        this.streakNode.addChild(this.streakLabel, 1);
        this.streakNode._sx = this.streakNode._sy = 1;
        // anh 26/11 "button streak hiện x0 rồi biến mất": popIn (waitShow) BẬT LẠI node sau 0,7 s dù refresh() đã ẩn (chuỗi = 0) ->
        // chỉ bung khi viên thật sự hiện, không thì ẩn ngay từ đầu
        var P0 = HBSave.get(), n0 = HBSave.now(), s0 = P0.level >= HBMeta.F.streak && P0.streak.cur > 0 &&
                 (HBMeta.streakAlive(P0, n0) || HBMeta.streakOffer(P0, n0));
        if (s0) HBFx.popIn(this.streakNode, 0.7, 0.4);
        else this.streakNode.setVisible(false);
        // anh 24/11 "button x1 ko hoạt động": chạm viên streak = xem bảng Daily Streak (7 ngày + thưởng), không đổi chuỗi
        this.streakBtn = this._btn(this.streakNode, p.x, p.y, L.streak[2] * s, L.streak[3] * s + 20 * s, function () {
            var P2 = HBSave.get(), nw = HBSave.now(), al = HBMeta.streakAlive(P2, nw);
            HBPopups.streak(self, { cur: al ? P2.streak.cur : 0, view: true, played: al && P2.streak.last === HBMeta.dayKey(nw) }, function () {});
        });
        this.streakBtn.on = false;
        // PLAY + LEVEL N + huy hiệu phần tử
        p = this._pb(L.play[0], L.play[1]);
        var pw = L.play[2] * s, ph = L.play[3] * s;          // hộp alpha nút
        this.play = new cc.Node();
        this.play.setPosition(p); st.addChild(this.play, 30);
        this.play._sx = this.play._sy = 1;
        this._playKind(this._diffOf(P.level));      // ảnh nút + 2 dòng chữ theo độ khó màn kế (vệt sáng cắt theo ảnh nút)
        HBFx.popIn(this.play, 0.6, 0.4);
        this.play.runAction(cc.sequence(cc.delayTime(1.1), cc.callFunc(function () { HBFx.breathe(self.play, 0.045, 1.3); })));
        this._btn(this.play, p.x, p.y, pw + 20, ph + 20, function () { self.scene.startLevel(HBSave.get().level); });
        p = this._pb(L.elem[0], L.elem[1]);
        this.elemNode = new cc.Node();
        this.elemNode.setPosition(p); st.addChild(this.elemNode, 31);
        this.elemNode._sx = this.elemNode._sy = 1;
        HBFx.popIn(this.elemNode, 0.75, 0.4);
        if (typeof HBJUi !== 'undefined') HBJUi.lobbyHook(this);      // Journey (cụm 2): nút JOURNEY từ màn 28, PLAY còn 80 % ngang
        if (typeof HBCheat !== 'undefined') HBCheat.lobbyButton(this);
        this.refresh();
    },

    /**
     * Nút tính năng tròn (lobby3/fb_*) + nhãn + chấm đỏ "!" khi có quà. o.plate [dy dưới tâm, rộng, cao hộp alpha]: chữ nâu trên
     * biển kem (cúp / heo, mockup v3); không có thì chữ trắng viền xanh đè đáy nút (SPIN / CLAIM).
     */
    _fbtn: function (key, img, at, txt, on, delay, cb, o) {
        o = o || {};
        var s = this.ks, p = this._p(at[0], at[1]), n = new cc.Node(), w = at[2] * s, lb = null;
        n.setPosition(p); this.stage.addChild(n, 25);
        n._sx = n._sy = 1;
        n.addChild(HBArt.spriteW('lobby3', img, w), 0);
        if (o.plate) {
            var pi = HBArt.info('lobby3', 'label_plate'), pq = o.plate;
            var pl = HBArt.atBox(HBJUi.nineH('lobby3', 'label_plate', pq[1] * s, pq[2] * s, Math.round(pi.w * 0.3), Math.round(pi.w * 0.3)),
                                 0, -pq[0] * s);
            pl._mk = 'lobby.plate';
            n.addChild(pl, 1);
            lb = HBArt.label(txt, HBArt.capSize(this.L.plateCap * s), { plain: true, font: HBArt.FONT_T(), color: this.L.plateColor,
                                                                          w: pq[1] * s * 0.84, mk: 'lobby.plate/t' });
            lb.setPosition(0, -pq[0] * s); n.addChild(lb, 2);
        } else if (txt) {
            lb = HBArt.label(txt, HBArt.capSize((o.cap || this.L.fbCap) * s), { w: w * 0.9, edge: o.edge || [5, 51, 5] });
            lb.setPosition((this.L.fbLx[key] || 0) * s, -(this.L.fbLy[key] || this.L.fbLabel) * s); n.addChild(lb, 2);
        }
        var A = this.L.alert, dot = HBArt.spriteW('badge', 'badge_alert', A[2] * s);
        dot.setPosition((A[0] + (this.L.alertDx[key] || 0)) * s, A[1] * s); n.addChild(dot, 3);
        n.setVisible(!!on);
        if (on) HBFx.popIn(n, delay, 0.3);
        this.fb[key] = { node: n, dot: dot, label: lb, b: cb ? this._btn(n, p.x, p.y, w, w, cb) : null };
        if (this.fb[key].b) this.fb[key].b.on = !!on;
    },

    /**
     * Thanh sự kiện (mockup v3) 3 LỚP như luật progress-bar-mat-cat-thang: rãnh gỗ (lobby3/ev_groove) < ruột xanh cc.ProgressTimer
     * mặt cắt thẳng (ev_fill) < khung rỗng ev_rim (viền + túi kem cuối thanh có xu nướng sẵn) - hết cảnh ruột 9-slice có viền
     * riêng thành 2 viền. Bắp to + quầng nắng (tia xoay) CÙNG TÂM đè đầu trái (anh 24/11: "ánh sáng và ngô lệch nhau"); chữ trắng
     * "x/cần", thưởng mốc "xN" trên túi kem (mốc booster: icon booster đè xu), đồng hồ kỳ dưới thanh. Bấm = Welcome.
     */
    _buildEvent: function () {
        var L = this.L, s = this.ks, self = this, st = this.stage, n = new cc.Node();
        st.addChild(n, 24);
        n._sx = n._sy = 1;
        this.evNode = n;
        // khung: band co giãn theo hộp alpha mockup (khung ảnh 1427 x 222 nguồn ~ hộp mockup 829 x 123: lệch tỉ lệ < 1 %)
        var B = L.evBar, ri = HBArt.info('lobby3', 'ev_rim'), rb = ri.bbox || [0, 0, ri.w, ri.h];
        var sx = (B[2] - B[0]) / Math.max(1, rb[2] - rb[0]), sy = (B[3] - B[1]) / Math.max(1, rb[3] - rb[1]);
        var rim = HBArt.band('lobby3', 'ev_rim', ri.w * sx * s, ri.h * sy * s);
        var c = this._p(B[0] + (ri.w / 2 - rb[0]) * sx, B[1] + (ri.h / 2 - rb[1]) * sy);
        rim.setPosition(c);
        rim._mk = 'lobby.ev_rim';
        n.addChild(rim, 2);
        // rãnh + ruột phủ lỗ khung (toạ độ ảnh NGUỒN L.evSrc -> ảnh đóng gói k)
        var k = ri.w / L.evSrc[0], G = L.evGroove;
        var g0 = B[0] + (G[0] * k - rb[0]) * sx, g1 = B[0] + (G[2] * k - rb[0]) * sx;
        var gy0 = B[1] + (G[1] * k - rb[1]) * sy, gy1 = B[1] + (G[3] * k - rb[1]) * sy;
        var gc = this._p((g0 + g1) / 2, (gy0 + gy1) / 2), gw = (g1 - g0) * s, gh = (gy1 - gy0) * s;
        var gr = HBArt.band('lobby3', 'ev_groove', gw, gh);
        gr.setPosition(gc);
        n.addChild(gr, 0);
        var fi = HBArt.info('lobby3', 'ev_fill'), pt = new cc.ProgressTimer(HBArt.sprite('lobby3', 'ev_fill'));
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        pt.setScaleX(gw / Math.max(1, fi.w));
        pt.setScaleY(gh / Math.max(1, fi.h));
        pt.setPosition(gc);
        pt.setPercentage(0);
        n.addChild(pt, 1);
        this.evPt = pt;
        // % ProgressTimer theo tiến độ v: ruột hiện từ mép phải bắp (L.evFillX0) tới cuối rãnh
        this._evPc = function (v) { return Math.max(0, Math.min(100, (L.evFillX0 - g0 + v * (g1 - L.evFillX0)) / (g1 - g0) * 100)); };
        // quầng nắng vàng + tia xoay cùng tâm bắp, đè đầu trái khung
        var hp = this._p(L.evHalo[0], L.evHalo[1]), hl = new cc.Node();
        n.addChild(hl, 3);
        HBAnim.halo(hl, hp.x, hp.y, L.evHalo[2] * s, 0);
        var ry = HBArt.spriteW('fx', 'rays', L.evHalo[2] * s);
        ry.setPosition(hp);
        hl.addChild(ry, 1);
        ry.runAction(cc.repeatForever(cc.rotateBy(14, 360)));
        var tp = this._p(L.evText[0], L.evText[1]);
        this.evText = HBArt.label('0/0', HBArt.capSize(L.evText[2] * s), { edge: [42, 7, 3], w: 260 * s });
        this.evText.setPosition(tp); n.addChild(this.evText, 6);
        var xp = this._p(L.evX30[0], L.evX30[1]);
        this.evX = HBArt.label('x0', HBArt.capSize(L.evX30[2] * s), { plain: true, font: HBArt.FONT_T(), color: [5, 86, 84], w: 130 * s });
        this.evX.setPosition(xp); n.addChild(this.evX, 6);
        this.evXIcon = new cc.Node();
        n.addChild(this.evXIcon, 6);
        var tm = this._p(L.evTimer[0], L.evTimer[1]);
        this.evTimer = HBPopMeta.timerTag(n, tm.x, tm.y, s, '', 5, 'lobby.ev_timer');
        this.evIconNode = new cc.Node();
        n.addChild(this.evIconNode, 5);
        var bw = (B[2] - B[0]) * s, bh = (B[3] - B[1] + 100) * s;
        this.evBtn = this._btn(n, c.x, c.y, bw, bh, function () {
            var P = HBSave.get();
            HBPopMeta.eventIntro(self, { theme: HBMeta.eventTheme(P) }, function () { self.refresh(); });
        });
        n.setPositionY(this.evUp);
        this.evBtn.y += this.evUp;
        this.evBtn.pivot = cc.p(0, this.evUp);     // node gom ở gốc màn: nhún quanh tâm thanh (_touch), thu nhẹ 0,97
        this.evBtn.press = 0.97;
        n.setVisible(false);
        this.evBtn.on = false;
        this._evTheme = null;
    },

    /** Cập nhật thanh sự kiện (ẩn khi chưa tới mốc 13). */
    _refreshEvent: function (P, now) {
        var L = this.L, s = this.ks, on = HBMeta.eventOn(P, now);
        this._evOn = on;
        this.evNode.setVisible(on);
        this.evBtn.on = on;
        if (!on) return;
        var th = HBMeta.eventTheme(P), g = HBMeta.eventGoal(P), k;
        if (this._evTheme !== th) {
            this._evTheme = th;
            this.evIconNode.removeAllChildren(true);
            var big = { corn: 'corn_cob_big', berry: 'berry_big', bow: 'bow_big', seed: 'seed_big' }[th];
            // kỳ bắp: bắp ĐỨNG THẲNG như mockup v3 (lobby3/corn_up, cao 155 px) ; chủ đề khác: icon to của kỳ
            var ip = this._p(L.evIcon[0], L.evIcon[1]), ic = th === 'corn' && HBArt.has('lobby3', 'corn_up') ?
                HBArt.spriteW('lobby3', 'corn_up', L.evCorn * s) : HBArt.spriteW('event', big, L.evIcon[2] * s);
            ic.setPosition(ip);
            this.evIconNode.addChild(ic, 0);
            HBFx.breathe(ic, 0.04, 1.8);
        }
        this.evPt.setPercentage(this._evPc(Math.max(0, Math.min(1, g.have / Math.max(1, g.need)))));
        this.evText.setText(g.have + '/' + g.need);
        this.evXIcon.removeAllChildren(true);
        var bk = null;
        for (k = 0; k < HBMeta.BOOSTERS.length; k++) if (g.reward[HBMeta.BOOSTERS[k]]) bk = HBMeta.BOOSTERS[k];
        if (bk) {
            var xp = this._p(L.evCoin[0], L.evCoin[1]), bi = HBArt.ui('ic_' + bk, 74 * s);      // đè xu nướng sẵn trong túi kem
            bi.setPosition(xp);
            this.evXIcon.addChild(bi, 0);
            this.evX.setText('x' + g.reward[bk]);
        } else this.evX.setText('x' + (g.reward.coin | 0));
        this.evTimer.lb.setText(HBMeta.fmtLeft(HBMeta.eventLeft(P, now)));
    },

    /** Nút PLAY theo độ khó màn kế (0 thường / 1 Hard / 2 Super Hard): đổi ảnh nút + dòng 1 + viền chữ. */
    _playKind: function (diff) {
        if (this._pk === diff) return;
        this._pk = diff;
        var L = this.L, s = this.ks, K = L.playKind[diff] || L.playKind[0];
        if (this.playBg) this.playBg.removeFromParent(true);
        if (this.playShine) { this.playShine.removeFromParent(true); this.playShine = null; }
        var pw = L.play[2] * s, ph = (L.playH[diff] || L.play[3]) * s;
        var pb = HBArt.atBox(HBArt.nineBox('ui', K[0], pw, ph, L.play[4] * s, 100), 0, 0);
        pb._mk = 'lobby.btn_play';
        this.play.addChild(pb, 0);
        this.playBg = pb;
        this.playShine = HBAnim.shine(this.play, 'ui', K[0], pb, 1);      // vệt sáng cắt theo chính ảnh nút (9-slice)
        var pf = HBArt.faceOff('ui', K[0], pb);
        pf.x += pb.getPositionX(); pf.y += pb.getPositionY();
        if (this.playL1) { this.playL1.removeFromParent(true); this.playL2.removeFromParent(true); }
        var line1 = diff === 1 ? HBText.HARD.toUpperCase() : (diff === 2 ? HBText.SUPER_HARD.toUpperCase() : HBText.PLAY);
        this.playL1 = HBArt.label(line1, HBArt.capSize(L.playCap[0] * s), { edge: K[2], w: pf.w * 0.8, mk: 'lobby.btn_play/t' });
        this.playL1.setPosition(pf.x, pf.y + L.playDy[0] * s); this.play.addChild(this.playL1, 2);
        this.playL2 = HBArt.label(HBText.LEVEL + ' 0', HBArt.capSize(L.playCap[1] * s), { edge: K[2], w: pf.w * 0.8, mk: 'lobby.btn_play/t' });
        // dòng 1 dài ("SUPER HARD") bị thu theo bề ngang -> giữ khe 2 dòng như mockup, dời dòng 2 lên cho khối 2 dòng vẫn giữa mặt
        var c1 = L.playCap[0] * (this.playL1._sx || 1), gap = -2 * L.playDy[1] - L.playCap[0];
        this.playL2.setPosition(pf.x, pf.y - (c1 + gap) * s / 2); this.play.addChild(this.playL2, 2);
        this._plY = [this.playL1.getPositionY(), this.playL2.getPositionY(), L.playCap[1] * s];
    },
    /**
     * Số màn dài ("LEVEL 200") làm dòng 2 bị thu theo bề ngang (HBArt.label w) -> hộp chữ hoa dòng 2 co quanh tâm, khối 2 dòng
     * lệch lên tới 1,3 px (do_lech màn 200 / 300 / 400 / 450): dời cả 2 dòng xuống 1/4 phần co để khối vẫn giữa mặt nút.
     */
    _playLevelText: function (str) {
        this.playL2.setText(str);
        if (!this._plY) return;
        var d = (1 - (this.playL2._sx || 1)) * this._plY[2] / 4;
        this.playL1.setPositionY(this._plY[0] - d);
        this.playL2.setPositionY(this._plY[1] - d);
    },

    /** Cập nhật xu, chấm "!", streak, nút LEVEL sau khi nhận quà / cheat. */
    refresh: function () {
        var P = HBSave.get(), now = HBSave.now(), s = this.ks;
        this.coinLabel.setText(HBText.num(P.coins));
        var lo = this.fb.login, gi = this.fb.gift;
        lo.node.setVisible(HBMeta.loginOpen(P)); lo.b.on = HBMeta.loginOpen(P); lo.dot.setVisible(HBMeta.loginReady(P, now));
        gi.node.setVisible(HBMeta.giftOpen(P)); gi.b.on = HBMeta.giftOpen(P); gi.dot.setVisible(HBMeta.giftReady(P, now) && P.gift.idx === 0);
        var sp = this.fb.spin, cu = this.fb.cup, pg = this.fb.piggy;
        sp.node.setVisible(HBMeta.spinOpen(P)); sp.b.on = HBMeta.spinOpen(P); sp.dot.setVisible(HBMeta.spinFree(P, now));
        var cupOn = P.level >= HBMeta.F.cup;
        if (cupOn) { HBMeta.derbyEnsure(P, now); HBMeta.derbyTick(P, now); }
        HBSave.flush();                         // kỳ sự kiện / Derby có thể vừa mở ở đây
        cu.node.setVisible(cupOn); cu.b.on = cupOn; cu.dot.setVisible(false);
        if (cupOn) {
            this.cupRank.setText(String(HBMeta.derbyRank(P)));
            cu.label.setText(HBMeta.fmtLeft(HBMeta.derbyLeft(P, now)));
        }
        this._pigOn = HBMeta.piggyOn(P, now);
        pg.node.setVisible(this._pigOn); pg.b.on = this._pigOn; pg.dot.setVisible(!!HBMeta.piggyClaimable(P, now));
        if (this._pigOn) pg.label.setText(HBMeta.fmtLeft(HBMeta.piggyLeft(P, now)));
        this._refreshEvent(P, now);
        // anh 26/11 "button streak hiện x0 rồi biến mất": chuỗi đứt (bỏ >= 1 ngày, vd cheat Next day 2 lần) mà còn chờ mời cứu -> viên
        // vẫn ghi SỐ CŨ (đang cứu được); đứt hẳn (đã mời / bỏ cứu) -> ẨN, không bao giờ hiện "x0"
        var sAl = HBMeta.streakAlive(P, now), sOn = P.level >= HBMeta.F.streak && P.streak.cur > 0 && (sAl || HBMeta.streakOffer(P, now));
        this.streakNode.setVisible(sOn);
        if (this.streakBtn) this.streakBtn.on = sOn;
        this.streakLabel.setText('x' + P.streak.cur);
        this._playKind(this._diffOf(P.level));
        this._playLevelText(HBText.LEVEL + ' ' + P.level);
        this.elemNode.removeAllChildren(true);
        var el = HBMeta.mechTag(this._lvOf(P.level)), L = this.L, w = L.elem[2] * s, ic = el ? HBPopups.elIcon(el, w * 0.6) : null;
        if (ic) {
            this.elemNode.addChild(HBArt.ui('elem_frame', w), 0);
            ic.setPosition(0, w * 0.08); this.elemNode.addChild(ic, 1);
            // thẻ kem tên phần tử (lobby/tag_small) đè đáy huy hiệu như mockup; chữ teal giữa mặt thẻ
            // anh 24/11 "slot dưới arrow tray như ko dùng 9 slice nên bị kéo méo": thẻ 300 x 145 kéo về 204 x 59 (lệch tỉ lệ 1,7x)
            // -> 9-slice giữ góc tròn (lề kit nine.json, góc co theo cao thẻ), chữ giữa hộp alpha thẻ
            var tw = L.elemTag[2] * s, th = L.elemTag[3] * s, ti = HBArt.info('ui', 'tag_small'), tb = ti && ti.bbox ? ti.bbox[3] - ti.bbox[1] : 145;
            var tx = (L.elemTag[0] - L.elem[0]) * s, ty = -(L.elemTag[1] - L.elem[1]) * s;
            var t = HBArt.label(HBText.EL[el] ? HBText.EL[el][0] : el, HBArt.capSize(L.elemCap * s, true),
                                { plain: true, w: 300 * s, mk: 'lobby.elem_tag/t' });
            if (t.textW) tw = Math.max(tw, (t.inkW ? t.inkW() : t.textW()) + 2 * L.elemPad * s);   // tên dài: thẻ rộng theo MỰC chữ, không co chữ
            var tg = HBArt.atBox(HBArt.nineBox('ui', 'tag_small', tw, th, th / tb, 40), tx, ty);
            tg._mk = 'lobby.elem_tag';
            this.elemNode.addChild(tg, 2);
            t.setPosition(tx, ty);
            this.elemNode.addChild(t, 3);
        }
    },

    /** Màn chính `level` (không DDA, có đệm) - độ khó nút PLAY + huy hiệu phần tử. */
    _lvOf: function (level) {
        if (this._lvCache && this._lvCache.k === level) return this._lvCache.lv;
        var r = HBLevels.get(level, null);
        this._lvCache = { k: level, lv: r ? r.lv : null };
        return this._lvCache.lv;
    },
    _diffOf: function (level) { var lv = this._lvOf(level); return lv ? Math.max(0, Math.min(2, lv.diff | 0)) : 0; },

    _touch: function (phase, loc) {
        var p = this.stage.convertToNodeSpace(loc), x = p.x, y = p.y;
        if (HBUi.route(this, phase, x, y)) return true;
        if (phase === 'began') {
            var b = HBUi.hitList(this.btns, x, y);
            this._down = b;
            if (b) {
                // nhún quanh TÂM nút (b.x, b.y): node gom đặt ở gốc màn (thanh sự kiện: con theo toạ độ tuyệt đối) mà thu quanh gốc node
                // thì cả cụm trôi xuống / sang trái (anh 25/11 "click thanh progress sảnh, progress lệch hẳn xuống dưới") -> dời node bù.
                // b.press: độ thu riêng (thanh sự kiện 0,97 - "action click nhẹ nhàng thôi")
                var nd = b.node, k = b.press || 0.92;
                nd.runAction(cc.scaleTo(0.06, (nd._sx || 1) * k, (nd._sy || 1) * k));
                if (b.pivot) nd.runAction(cc.moveTo(0.06, cc.p(b.x - k * (b.x - b.pivot.x), b.y - k * (b.y - b.pivot.y))));
            }
            return true;
        }
        if (phase === 'ended' && this._down) {
            var d = this._down;
            this._down = null;
            d.node.runAction(cc.scaleTo(0.12, d.node._sx || 1, d.node._sy || 1).easing(cc.easeBackOut()));
            if (d.pivot) d.node.runAction(cc.moveTo(0.12, d.pivot).easing(cc.easeBackOut()));
            if (HBUi.hitList([d], x, y) === d) { HBSound.play('button'); d.cb(); }
        }
        return true;
    },

    /** BACK / phím back ở sảnh: đóng popup trên cùng, không có thì hỏi lại (anh 25/11) rồi mới về portal. */
    onBack: function () {
        if (HBUi.back(this)) return;
        var self = this;
        HBPopups.leaveGame(this, function () { self.scene.exitGame(); });
    }
});
