// FILE: src/jsGames/SweetDash/SDController.js
/**
 * Scene của Gummy Rush (mã SweetDash; portal gọi `new SweetDashGameScene()` trong GUIs._runJSScene; khung NGANG 800 x 500 FIXED_HEIGHT do
 * GUIs.runJSGameScene đặt vì GameList không khai portrait). Luồng: SDLoading (nạp thật) -> SDLobby -> SDPlay (ván) -> kết quả
 * -> SDPlay mới / SDLobby. Người mới (SDTut.need: cờ SDTut.ON + hồ sơ chưa xong hướng dẫn + chưa chơi ván nào): SDLoading ->
 * SDPlay ván HƯỚNG DẪN (startTut) -> bảng WELL DONE! -> SDLobby. Đổi màn bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren lên scene (mất camera,
 * màn đen). Phím back bắt ở onKeyReleased (onKeyPressed không nhận back Android) rồi chuyển cho lớp đang treo (onBack).
 * Dựng lớp bọc try/catch + SDDiag: lỗi JS bản release là câm; dựng hỏng thì hiện chữ báo + 4 s sau tự về portal.
 */
var SDDiag = (function () {
    var KEY = 'sd_stage', _sent = {};

    function store() { try { return cc.sys.localStorage; } catch (e) { return null; } }

    function send(ev, msg) {
        msg = String(msg);
        cc.log('SweetDash ' + ev + ': ' + msg);
        try {
            if (typeof Analytics !== 'undefined' && Analytics.logEvent) Analytics.logEvent(ev, msg.substring(0, 200));
        } catch (e) { /* analytics không được làm hỏng game */ }
    }

    function stack(e) {
        var s = e && e.stack ? String(e.stack).split('\n') : [], out = [];
        for (var i = 0; i < s.length && out.length < 3; i++) if (s[i]) out.push(s[i].replace(/^\s+/, '').substring(0, 60));
        return out.join(' < ');
    }

    return {
        stage: function (s) { var l = store(); try { if (l) l.setItem(KEY, s); } catch (e) { /* bỏ qua */ } },
        clear: function () { var l = store(); try { if (l) l.removeItem(KEY); } catch (e) { /* bỏ qua */ } },
        reportPrev: function () {
            var l = store(), v = null;
            try { v = l ? l.getItem(KEY) : null; } catch (e) { v = null; }
            if (v) send('sd_prev_stuck', v);
        },
        error: function (where, e) { send('sd_error', where + ': ' + e + ' | ' + stack(e)); },
        once: function (ev, msg) {
            if (_sent[ev + msg]) return;
            _sent[ev + msg] = 1;
            send(ev, msg);
        },
        send: send,
        /** Hẹn giờ bằng action trên node (schedule hàm ẩn danh không chạy trên JSB); không có thì setTimeout. */
        later: function (node, sec, fn) {
            if (node && node.runAction && cc.sequence && cc.delayTime && cc.callFunc) node.runAction(cc.sequence(cc.delayTime(sec), cc.callFunc(fn)));
            else if (typeof setTimeout === 'function') setTimeout(fn, sec * 1000);
        }
    };
})();

var SweetDashGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        SDDiag.reportPrev();
        SDDiag.stage('enter');
        SDDiag.send('sd_boot', 'enter');
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape && code !== cc.KEY.backspace) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
                else if (self._failed) self.exitGame();
            }
        }), this);
        try {
            SDArt.setQ();
            SDSave.load();
            this.toLoading();
        } catch (e) {
            this._fail('enter', e);
        }
    },

    onExit: function () {
        try {
            SDSave.flush();
            SDSound.stopAll();
            SDAds.hideBanner();
            SDArt.unload();
        } catch (e) {
            SDDiag.error('exit', e);
        }
        this._super();
    },

    _swap: function (make, what) {
        var node = null;
        SDDiag.stage('build ' + what);
        try { node = make(); } catch (e) { this._fail('build ' + what, e); return; }
        if (!node) { this._fail('build ' + what, 'null'); return; }
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
        // Dựng xong thì gỡ dấu mọi lần (không chỉ lần sảnh đầu): về sảnh bằng HOME rồi thoát app không được thành
        // sd_prev_stuck "build lobby" giả ở lần mở sau.
        if (this._bootOk) SDDiag.later(this, 0.5, function () { SDDiag.clear(); });
        if (!this._bootOk && (what === 'lobby' || what === 'daily' || what === 'tutorial')) {
            this._bootOk = true;
            var self = this;
            SDDiag.later(this, 0.5, function () {
                SDDiag.clear();
                var vs = cc.director.getVisibleSize ? cc.director.getVisibleSize() : cc.winSize;
                SDDiag.send('sd_boot', 'ok ' + what + ' win ' + Math.round(cc.winSize.width) + 'x' + Math.round(cc.winSize.height) +
                    ' vis ' + Math.round(vs.width) + 'x' + Math.round(vs.height) + ' safe ' + SDArt.safeSide() + ' q ' + SDArt.q().toFixed(2) +
                    ' kids ' + (self._content && self._content.getChildren ? self._content.getChildren().length : -1));
            });
        }
    },

    /** Dựng hỏng: gửi lỗi, hiện chữ báo, 4 s sau tự về portal — không để màn trống không lối ra. */
    _fail: function (where, e) {
        SDDiag.error(where, e);
        if (this._failed) return;
        this._failed = true;
        try {
            var ws = cc.winSize;
            this.addChild(new cc.LayerColor(cc.color(60, 20, 40, 255), ws.width, ws.height), 100);
            var t = new cc.LabelTTF('GUMMY RUSH ERROR\n' + where + '\n' + String(e).substring(0, 160), 'Arial', 20,
                cc.size(ws.width * 0.9, 0), cc.TEXT_ALIGNMENT_CENTER);
            t.setPosition(ws.width / 2, ws.height / 2);
            this.addChild(t, 101);
        } catch (e2) { /* tới đây thì chỉ còn đường về */ }
        var self = this;
        SDDiag.later(this, 4, function () { self.exitGame(); });
    },

    toLoading: function () {
        var self = this;
        this._swap(function () { return new SDLoading(self); }, 'loading');
    },

    /** Sau màn nạp: người mới -> thẳng ván hướng dẫn (không qua sảnh); còn lại -> sảnh. */
    afterLoad: function () {
        if (typeof SDTut !== 'undefined' && SDTut.need(SDSave.get())) this.startTut();
        else this.toLobby();
    },

    /** Ván HƯỚNG DẪN (SDTut): không trừ mạng, không đếm ván / interstitial / banner. Cheat + RESTART trong ván gọi lại được. */
    startTut: function () {
        var self = this;
        SDAds.hideBanner();
        this._swap(function () { return new SDPlay(self, { tut: true }); }, 'tutorial');
    },

    /** Về sảnh; lần đầu mỗi ngày còn quà ngày (SDDaily.due) thì sảnh hiện popup DAILY REWARD (anh 02/12: popup, không màn riêng). */
    toLobby: function () {
        var self = this, daily = typeof SDDaily !== 'undefined' && SDDaily.due(SDSave.get());
        if (daily) SDDaily.mark();
        this._swap(function () { return new SDLobby(self, { daily: daily }); }, 'lobby');
    },

    /** Vào ván MỚI (PLAY ở sảnh / CHƠI LẠI / RESTART): trừ 1 mạng; hết mạng thì hiện popup hết mạng trên màn `owner`. */
    tryStart: function (owner) {
        var P = SDSave.get();
        if (!SDMeta.useLife(P)) {
            SDSave.flush();
            if (owner && owner.pops) this.livesPop(owner, true);
            else this.toLobby();
            return false;
        }
        SDSave.flush();
        this.startRun();
        return true;
    },

    // ------------------------------------------------------------------ popup dùng chung (sảnh + bàn chơi)
    /** Hết mạng / thêm mạng (mockup g8 "OUT OF LIVES"): tim đồng hồ + "Next life in" / "4:59" + xem video +1 mạng; nút X.
     *  fromRun: ván vừa xong -> đóng = về sảnh. Nút +1 LIFE là nút CUỐI (harness). */
    livesPop: function (owner, fromRun) {
        var self = this, P = SDSave.get();
        var close = function () { p.close(); if (fromRun && !(owner instanceof SDLobby)) self.toLobby(); };
        // trong ván (CHƠI LẠI hết mạng): phóng như popup bàn chơi (SDPlay.POP_GROW); ở sảnh giữ cỡ mockup như popup sảnh khác
        var grow = typeof SDPlay !== 'undefined' && owner instanceof SDPlay ? SDPlay.POP_GROW : 1;
        var p = new SDUi.Pop(owner, 219, { title: SDText.T.noLives, h: 306, titleSize: 24.8, grow: grow, onBack: close, close: close });
        var hc = SDArt.sprite('k2.ic.heartClock');
        hc.setScale(86 / SDUi.contentPx('k2.ic.heartClock').h);
        p.add(hc, p.mx(194), p.my(193));
        hc.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, hc.getScale() * 1.05), cc.scaleTo(0.5, hc.getScale()))));
        // chùm 3 tia vàng hai bên tim (mockup g8 OUT OF LIVES: tâm chùm x 71 / 314, y 185 px, phần vàng cao 78 px; tia kit4 mập hơn
        // -> thu 0,93 cho khớp hộp đo), đập cùng nhịp tim
        p.fans = [SDUi.fan('L', 75 * 500 / 873), SDUi.fan('R', 75 * 500 / 873)];
        p.add(p.fans[0], p.mx(71), p.my(185), 3); p.add(p.fans[1], p.mx(314), p.my(185), 3);
        for (var fi = 0; fi < 2; fi++) {
            var fk = p.fans[fi].sdK;
            p.fans[fi].runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.5, fk * 1.08), cc.scaleTo(0.5, fk))));
        }
        var sub = p.text('', 21.1, p.mx(190), p.my(298), { maxW: p.w - 30 });
        var clk = p.text('', 37.8, p.mx(190), p.my(345), { maxW: p.w - 30 });
        var show = function () {
            var q = SDMeta.lives(P), full = q.n >= q.max;
            sub.setText(full ? SDText.T.full : SDText.T.noLivesSub);
            clk.setText(full ? '' : SDMeta.clock(q.next));
        };
        show();
        p.kbtn('green', p.mx(193), p.my(440), { w: 183, h: 50, text: SDText.T.getLife, size: 25, icon: 'k4.ic.camera', iconH: 35 * 500 / 873 / SDUi.CAM_W, ix: -45.2, tx: 25 }, function () {
            SDAds.rewarded('life', function (ok) {
                if (ok) { SDMeta.addLife(P, 1); SDSave.flush(); SDSound.play('heart'); }
                p.close();
                if (ok && fromRun) self.tryStart(owner);
                else if (!ok) SDDiag.send('sd_ad', 'life no video');
            });
        });
        // đồng hồ chạy trong popup (action trên chính popup: đóng là dừng)
        p.layer.runAction(cc.repeatForever(cc.sequence(cc.delayTime(1), cc.callFunc(show))));
        p.open();
        return p;
    },

    /**
     * BACK ở sảnh (nút góc trên trái + phím Back): popup "LEAVE GAME?" theo mockup anh duyệt runner-work/rl-tre/cx/m3_leave.png
     * (03/12; số đo px mockup -> đv ở SweetDashGameScene.LEAVE, đo runner-work/rl-b/meas/m3*.py): khung kem viền sọc + tấm tiêu đề đè sát
     * mép trên (tỉ lệ như mockup — harness platePlace 'leave') + X; hình Gummy buồn vẫy tay + cửa thoát (kit7 'k7.leave', Codex vẽ
     * lại nền trong suốt theo mockup); 2 dòng chữ; STAY (xanh, đóng) | LEAVE (cam + icon nhà, về portal) cùng tâm dọc, cùng cao, chữ
     * cùng cỡ cùng đường chân. X / back = STAY.
     */
    leavePop: function (owner) {
        var self = this, T = SDText.T, L = SweetDashGameScene.LEAVE;
        if (owner.pops && owner.pops.length) return null;
        SDUi.need('tre');
        var p = new SDUi.Pop(owner, L.w, { title: T.leaveT, h: L.h, dy: L.dy, titleSize: L.titleSz, plate: L.plate, closeAt: L.close,
            onBack: function () { p.close(); }, close: function () { p.close(); } });
        var art = SDTreasure.U.spr(p.box, 'k7.leave', L.art[0], L.art[1], { h: L.art[2], c: true }, 4), ak = art.getScale();
        art.setScale(ak * 0.4);
        art.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.3, ak).easing(cc.easeBackOut())));
        p.art = art;
        p.q = p.text(T.leaveQ, L.q[1], 0, L.q[0], { maxW: L.w - 30 });
        p.sub = p.text(T.leaveSub, L.sub[1], 0, L.sub[0], { maxW: L.w - 30 });
        var B = L.btn;
        p.stay = p.kbtn('green', -B.x, B.y, { w: B.w, h: B.h, text: T.stay, size: B.sz, ty: B.ty, tx: 0 }, function () { p.close(); });
        p.leave = p.kbtn('orange', B.x, B.y, { w: B.w, h: B.h, text: T.leave, size: B.sz, ty: B.ty, icon: 'ic.home', iconH: B.icH, ix: B.ix,
            tx: B.tx }, function () {
            p.close();
            self.exitGame();
        });
        p.open();
        owner.leaveP = p;
        return p;
    },

    /** TREASURES / SHOP / MISSIONS / thư: "Coming soon" — khung g8 + tem COMING SOON + nút OK vàng; nút X. */
    soonPop: function (owner, title) {
        var p = new SDUi.Pop(owner, 230, { title: title, h: 236, titleSize: 24, onBack: function () { p.close(); }, close: function () { p.close(); } });
        var tag = SDArt.sprite('pop.soon');
        var tk = 150 / SDUi.contentPx('pop.soon').w;
        p.add(tag, 0, 22);
        tag.setScale(tk * 0.4);
        tag.runAction(cc.sequence(cc.delayTime(0.15), cc.scaleTo(0.3, tk).easing(cc.easeBackOut())));
        p.text(SDText.T.soonSub, 16, 0, -34, { maxW: p.w - 44 });
        p.kbtn('yellow', 0, -p.h * 0.5 + 40, { w: 120, h: 42, text: 'OK', size: 21 }, function () { p.close(); });
        p.open();
        return p;
    },

    /** Cài đặt: nhạc / tiếng bật tắt — khung g8, mỗi dòng một hàng kem (icon + chữ + nút ON xanh / OFF xám chồng nhau, bật / tắt
     *  hiện). Nút X. Hàng ĐỔI NÚT (mockup anh duyệt rl-j/codex/mock_settings2.png + 2 chỉnh 03/12): icon vòng 2 mũi tên, màn demo
     *  nhỏ (chỉ 2 viên chữ JUMP / SLIDE theo bố trí đang dùng) BÊN TRÁI nút SWITCH; SWITCH cùng cỡ + cùng cột nút các hàng trên;
     *  bấm = 2 viên trượt đổi chỗ + SDSave.swap lưu ngay (ván sau áp dụng). Hàng TUTORIAL (chạy lại ván hướng dẫn như bản gốc
     *  "Settings > Tutorial"): khi SDTut.ON, hoặc gói test (SDCheat) để thử trước khi anh duyệt art. Số đo: SDController.SET. */
    settingsPop: function (owner) {
        var self = this, S = SweetDashGameScene.SET, q = S.q;
        var tut = typeof SDTut !== 'undefined' && (SDTut.ON || (typeof SDCheat !== 'undefined' && SDCheat.on()));
        if (!SDArt.loaded('setk')) SDArt.loadPage('setk');
        SDUi.need('g1k');
        // 07/12 (anh: "popup cài đặt + vùng switch nhìn tạm bợ"): theo mockup Codex runner-work/rl-g/mock/mock_settings3.png (px mockup,
        // tâm khung S.c, q đv / px): hàng MUSIC / SOUND (icon | vạch ngăn | nhãn trái + CÔNG TẮC trượt), CONTROLS (icon tay cầm | nhãn +
        // màn demo JUMP / SLIDE + nút vuông xanh mũi tên đổi), TUTORIAL (PLAY); khung cao theo số hàng
        var X = function (px) { return (px - S.c[0]) * q; };
        var h = (S.f[1] - (tut ? 0 : S.rows[3] - S.rows[2])) * q, top = h * 0.5;
        var Yr = function (py) { return top - (py - S.f0) * q; };            // py: px mockup tính từ mép trên khung mockup
        var y1 = Yr(S.rows[0]), y2 = Yr(S.rows[1]), ySw = Yr(S.rows[2]), yTut = Yr(S.rows[3]);
        var p = new SDUi.Pop(owner, S.f[0] * q, { title: SDText.T.settings, h: h, titleSize: S.titleSz,
            dx: (S.c[0] - S.sc[0]) * q, dy: 10 - (S.c[1] - S.sc[1]) * q + (S.f[1] * q - h) * 0.5, gap: -S.xOver * q - 1, botM: 2,
            plate: { w: S.plate[0] * q, h: S.plate[1] * q, top: S.plate[2] * q, kind: 'settings' }, closeAt: [S.x[0] * q, S.x[1] * q, S.x[2] * q],
            onBack: function () { p.close(); }, close: function () { p.close(); } });
        var P = SDSave.get();
        var icon = function (key, x, y, hh) {
            var ic = SDArt.sprite(key);
            ic.setScale(hh / SDUi.contentPx(key).h);
            p.add(ic, x, y, 4);
            return ic;
        };
        var labels = [];
        // vạch ngăn: vạch cam đặc cắt thẳng mockup (G4 08/12; trước k4.fx.divider kem viền nâu khác mockup)
        var sep = function (x, y) { return icon('g4.divider', x, y, S.sepH * q); };
        // hàng chuẩn: Ô kem + icon + vạch ngăn + nhãn canh TRÁI. G3 08/12 (anh: "slot có 2 border nên chật ... bo tròn nhiều nên chạm
        // vào UI bên trong"): ô g3.slot MỘT viền cam mảnh, góc bo NHỎ như mockup (bán kính S.slotR px mockup) — dựng 9 mảnh từ art Codex
        var slotK = S.slotR * q * SDKit.PXU / S.slotArtR;
        var base = function (y, hh, ic, icx, ich, sx, lx, label, lsz) {
            var r = SDHeroes.U.plain9(p.box, 'g3.slot', S.rowW * q, hh * q, { z: 3, cap: S.slotCap, k: slotK });
            r.setPosition(X(S.rowX), y);
            var i = icon(ic, X(icx), y, ich * q);
            sep(X(sx), y);
            var l = p.text(label, lsz, 0, y, { maxW: S.lbW * q });
            l.setPosition(X(lx) + l.textW() * l.getScale() * 0.5, y);
            l.sdX0 = X(lx);
            labels.push(l);
            return { row: r, ic: i, lb: l };
        };
        // công tắc trượt: rãnh BẬT xanh / TẮT xám + núm trắng viền xám (G3 08/12: Codex vẽ lại đúng công tắc mockup mock_settings3 —
        // trang g3k; trước rãnh kit C viền xanh đậm dày + núm kem to sát mép), chữ ON / OFF trắng
        var track = function (n, key, W) {
            var sp = SDArt.sprite(key), c = SDUi.contentPx(key), k = W / c.w;
            sp.setScale(k); sp.sdK = k;
            n.addChild(sp, 0);
            return sp;
        };
        var toggle = function (y, get, set) {
            var W = S.sw[0] * q, H = S.sw[1] * q, n = new cc.Node();
            if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
            p.add(n, X(S.swX), y, 5);
            var tOn = track(n, 'g3.swOn', W), tOff = track(n, 'g3.swOff', W);
            var lOn = SDArt.label(SDText.T.on, S.swSz, { edge: [12, 92, 10], owK: 0.07 }), lOff = SDArt.label(SDText.T.off, S.swSz, { edge: [78, 82, 92], owK: 0.07 });
            lOn.setPosition(S.swTx[0] * q, S.swTy * q); lOff.setPosition(S.swTx[1] * q, S.swTy * q);
            n.addChild(lOn, 2); n.addChild(lOff, 2);
            var kn = SDArt.sprite('g3.knob'), kk = S.knob[1] * q / SDUi.contentPx('g3.knob').h;
            kn.setScale(kk);
            n.addChild(kn, 3);
            var t = { n: n, bg: { sdW: W, sdH: H }, on: tOn, off: tOff, knob: kn, lbOn: lOn, lbOff: lOff, get: get };
            t.kx = function (v) { return (v ? S.knob[0] : -S.knob[0]) * q; };
            t.sync = function (anim) {
                var v = !!get(), T = S.swT;
                tOn.stopAllActions(); tOff.stopAllActions(); kn.stopAllActions(); lOn.stopAllActions(); lOff.stopAllActions();
                tOn.setVisible(true); tOff.setVisible(true); lOn.setVisible(v); lOff.setVisible(!v);
                if (!anim) {
                    tOn.setOpacity(v ? 255 : 0); tOff.setOpacity(v ? 0 : 255);
                    kn.setPosition(t.kx(v), S.knob[2] * q);
                    return;
                }
                // trượt: núm lướt sang (nhún dẹt rồi bật lại), rãnh đổi màu mờ chéo, chữ hiện sau khi núm qua
                tOn.runAction(cc.fadeTo(T, v ? 255 : 0)); tOff.runAction(cc.fadeTo(T, v ? 0 : 255));
                kn.runAction(cc.moveTo(T, cc.p(t.kx(v), S.knob[2] * q)).easing(cc.easeSineInOut()));
                kn.runAction(cc.sequence(cc.scaleTo(T * 0.5, kk * 1.12, kk * 0.92), cc.scaleTo(T * 0.5, kk).easing(cc.easeBackOut())));
                var lb = v ? lOn : lOff, lk = lb.getScale();
                lb.setOpacity(0); lb.setScale(lk * 0.7);
                lb.runAction(cc.sequence(cc.delayTime(T * 0.6), cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.16, lk).easing(cc.easeBackOut()))));
            };
            t.sync(false);
            var b = p.hitBtn(n, W, H, function () { set(!get()); t.sync(true); SDSave.flush(); });
            t.b = b;
            return t;
        };
        // hàng TUTORIAL dựng TRƯỚC (nút bung sớm theo thứ tự tạo — Pop.open), đặt dưới cùng
        if (tut) {
            p.tutRow = base(yTut, S.rowH, 'ic.play', S.icX[3], S.icH[3], S.sepX[0], S.lbX[0], SDText.T.tutorial, S.lbSz[3]);
            p.tutBtn = p.kbtn('green', X(S.play[0]), yTut, { w: S.play[1] * q, h: S.play[2] * q, text: SDText.T.tutRun, size: S.playSz, face: true }, function () { p.close(); self.startTut(); });
        }
        p.musicRow = base(y1, S.rowH, 'ic.music', S.icX[0], S.icH[0], S.sepX[0], S.lbX[0], SDText.T.music, S.lbSz[0]);
        p.musicBtn = toggle(y1, function () { return P.set.music; }, function (v) { P.set.music = v; SDSound.music(v, 'lobby'); });
        p.soundRow = base(y2, S.rowH, 'ic.sound', S.icX[1], S.icH[1], S.sepX[0], S.lbX[0], SDText.T.sound, S.lbSz[1]);
        p.soundBtn = toggle(y2, function () { return P.set.sound; }, function (v) { P.set.sound = v; });
        // ---- hàng CONTROLS (đổi nút): icon tay cầm | CONTROLS + màn demo + nút vuông đổi
        p.swRow = base(ySw, S.swH, 'k11.ic.pad', S.icX[2], S.icH[2], S.sepX[1], S.lbX[1], SDText.T.controls, S.lbSz[2]);
        p.swapIc = p.swRow.ic;
        var demo = SDArt.sprite('set.demo');
        var dfs = SDArt.frameSize(SDArt.frame('set_demo'));                  // khung = hình + lề trong suốt 3 px mỗi bên
        var dk = S.demo[2] * q / ((dfs.w - 6) * demo.getScale());          // thu demo + 2 viên theo rộng màn demo mockup
        demo.setScale(demo.getScale() * dk);
        p.add(demo, X(S.demo[0]), ySw + (S.rows[2] - S.demo[1]) * q, 4);
        var dw = (dfs.w - 6) * demo.getScale(), dh = (dfs.h - 6) * demo.getScale();
        demo.sdW = dw; demo.sdH = dh; demo.sdK = dk;
        p.demo = demo;
        // nhãn: cao chữ hoa = mockup mọi hàng (MUSIC / SOUND / TUTORIAL rộng ~ mockup); CONTROLS (mockup vẽ chữ hẹp, Asap rộng hơn 25 %)
        // phải hở màn demo >= lbGap -> CHỈ nhãn CONTROLS thu cho vừa (G3 08/12: trước thu ĐỀU mọi nhãn -> cả 4 nhỏ hơn mockup 15 %)
        var room = X(S.demo[0]) - dw * 0.5 - S.lbGap - X(S.lbX[1]), L0 = p.swRow.lb, cw = L0.textW() * L0.getScale();
        if (cw > room) {
            L0.setScale(L0.getScale() * room / cw);
            L0.setPositionX(L0.sdX0 + L0.textW() * L0.getScale() * 0.5);
        }
        var pw = S.pillW * dk, ph = S.pillH * dk, dx = X(S.demo[0]), dy = demo.getPositionY();
        var px = dw * 0.5 - S.pillIn * dk - pw * 0.5, py = -dh * 0.5 + S.pillIn * dk + ph * 0.5 + S.pillUp * dk;
        var pill = function (txt) {
            var n = new cc.Node();
            if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
            var sp = SDArt.sprite('g3.pill');                 // G3: viên hồng MỘT viền (Codex vẽ lại viên mockup)
            sp.setScale(pw / SDUi.contentPx('g3.pill').w);
            n.addChild(sp, 0);
            var lb = SDArt.label(txt, S.pillTxt, { edge: [105, 1, 10], owK: 0.07 });   // chữ giữ cỡ (>= 11 dp), viên thu theo demo; viền mảnh như mockup
            SDArt.fit(lb, pw - 5);
            lb.setPosition(0, S.pillTy * dk);
            n.addChild(lb, 1);
            n.sp = sp; n.lb = lb; n.sdW = pw; n.sdH = ph;
            p.add(n, dx, dy + py, 5);
            return n;
        };
        p.pillJ = pill(SDText.T.jumpW);
        p.pillS = pill(SDText.T.slideW);
        p.pillX = [dx - px, dx + px]; p.pillY = dy + py; p.pillW = pw; p.pillH = ph;
        var place = function (anim) {
            var sw = SDSave.swap(), xj = p.pillX[sw ? 1 : 0], xs = p.pillX[sw ? 0 : 1];
            p.pillJ.stopAllActions(); p.pillS.stopAllActions();
            if (anim) {
                p.pillJ.runAction(cc.moveTo(S.swapT, cc.p(xj, p.pillY)).easing(cc.easeSineInOut()));
                p.pillS.runAction(cc.moveTo(S.swapT, cc.p(xs, p.pillY)).easing(cc.easeSineInOut()));
            } else {
                p.pillJ.setPosition(xj, p.pillY); p.pillS.setPosition(xs, p.pillY);
            }
        };
        place(false);
        // nút vuông bo góc xanh + 2 mũi tên trắng (G3 08/12: Codex vẽ lại ĐÚNG nút mockup, mũi tên vẽ liền; trước nút kit D xanh nõn + icon
        // vòng tròn trắng khác mockup) — bấm: nút nảy
        p.swapBtn = p.btn('g3.swap', X(S.swap[0]), ySw + (S.rows[2] - S.swap[1]) * q, { w: S.swap[2] * q, z: 6, hitW: Math.max(S.swap[2] * q, 54), hitH: 54 }, function () {
            SDSave.swap(!SDSave.swap());
            place(true);
            var sp0 = p.swapBtn.sp, k0 = sp0.sdK;
            sp0.stopAllActions(); sp0.setScale(k0);
            sp0.runAction(cc.sequence(cc.scaleTo(0.1, k0 * 1.12, k0 * 0.92), cc.scaleTo(0.22, k0).easing(cc.easeBackOut())));
        });
        var sqc = SDUi.contentPx('g3.swap'), sqk = S.swap[2] * q / sqc.w;
        p.swapBtn.bg = { sdW: S.swap[2] * q, sdH: sqc.h * sqk };
        p.open();
        return p;
    },

    startRun: function () {
        var self = this, P = SDSave.get();
        P.runs++;
        SDSave.flush();
        SDAds.runStarted();
        this._swap(function () { return new SDPlay(self); }, 'run ' + P.runs);
    },

    exitGame: function () {
        try {
            SDSave.flush();
            SDSound.stopAll();
            SDAds.hideBanner();
        } catch (e) { /* vẫn phải về */ }
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});

/**
 * Popup LEAVE GAME? — số đo mockup m3_leave (px mockup x k = 500 / 884 cao màn mockup; khung mép ngoài viền sọc [441..1083] x
 * [203..867]): đv quanh tâm khung (y lên). plate: tâm tấm dưới mép trên khung top, cao h (thân đỏ 219..315 px), rộng w (467..1054);
 * close: [cách mép phải, cách mép trên, rộng] tâm nút X (1043, 225), đường kính 80 px; art [x, y, cao hộp nội dung] (khớp mẫu
 * k7_leave vào mockup: hộp 559..976 x 336..608); q / sub: [y tâm mực chữ (đỉnh chữ cao .. chân), cỡ] (cỡ = cao chữ x / 0,523 em
 * = cao đỉnh k / 0,744 em của Asap); btn: tâm x = +-B.x, y, rộng, cao (STAY 485..751, LEAVE 765..1041, cả hai 721..822), cỡ chữ
 * CHUNG (mockup STAY 29 / LEAVE 24 -> 27: cùng cỡ, cùng đường chân), ty tâm mực chữ trên tâm nút, icon nhà ix / cao, tx chữ LEAVE.
 */
/**
 * Popup Cài đặt — 07/12 theo mockup Codex runner-work/rl-g/mock/mock_settings3.png (1536 x 1024; G3 08/12: VÙNG MÀN của mockup là
 * y 70..926 (trên / dưới là dải xám) -> q = 500 / 856 đv / px, sc = tâm màn mockup; trước lấy 500 / 1024 nên cả popup nhỏ 0,84 x; đo bằng
 * script runner-work/rl-g/g1: viền sọc khung [400..1135] x [206..909], hàng = mép viền cam ngoài .. gờ dưới): c tâm khung, f [rộng,
 * cao] khung (có hàng TUTORIAL; không có thì bớt khoảng 2 tâm hàng cuối), f0 mép trên; plate [rộng, cao, tâm dưới mép trên]; x nút X
 * [cách mép phải, cách mép trên, rộng]; rows tâm y 4 hàng (MUSIC, SOUND, CONTROLS cao swH, TUTORIAL), rowX / rowW / rowH viên kem;
 * icX / icH icon từng hàng, sepX vạch ngăn (hàng thường / CONTROLS) cao sepH, lbX mép TRÁI nhãn (cỡ lbSz = cao chữ hoa 28 px / 0,7);
 * công tắc: tâm swX, sw [rộng, cao] rãnh, chữ ON / OFF lệch swTx [bật, tắt] (px quanh tâm rãnh), núm [lệch x +-, cao, dy], swT giây
 * trượt; play [x, rộng, cao] nút PLAY (TUTORIAL); demo [tâm x, tâm y, rộng] màn demo, swap [tâm x, tâm y, rộng, cao, cao icon] nút
 * vuông đổi nút. Viên demo pillW x pillH (đv ở cỡ demo cũ, thu theo demo), swapT giây trượt đổi chỗ. G3: ô hàng = mép viền cam ngoài
 * .. hết gờ dưới (đo g3: 347..447 / 580..740, x 439..1095), slotR bán kính góc ô (px mockup), slotArtR = bán kính góc ở art g3_slot (px, pack_g3 SLOT_R), slotCap = cạnh
 * mảnh góc 9 mảnh (px art; G4 08/12: 44 -> 50 — mép art còn cong nhẹ tới ~49 px nên cắt ở 44 thì cạnh giữa kéo dọc lộ BẬC ở 2 đầu ô,
 * soi 4x; 50 x 2 + 2 vẫn lọt ô thường 101 px).
 * G4 08/12: xOver (px mockup) = nút X ĐÈ đáy thanh trên bao nhiêu. Mockup: vòng X 1066..1155 x 161..252, đáy sọc kẹo thanh trên
 * 166 px (= 56,1 đv dưới mép màn) -> X đè 5 px; Pop gap = -(xOver q) - 1 (đỉnh khối Pop = đỉnh vòng X + 1): popup ĐÚNG CỠ mockup (fit 1),
 * X đè thanh đúng như mockup; thanh dựng (sảnh 11gummy) dày hơn thanh mockup 4,5 đv (đáy 60,6 đv) nên khối thấp hơn mockup ~3 đv.
 * Trước gap 10 (khe >= 8 dp dưới thanh) -> cả khối thu 0,97 và dồn sát đáy màn. Harness: X đè thanh <= mockup + 1 đv,
 * khung / tấm tiêu đề cách thanh >= 8 dp. lbSz [MUSIC, SOUND, CONTROLS, TUTORIAL]: cỡ Asap khớp IoU mặt nạ mực từng nhãn mockup (G4 lbfit.py:
 * 39,0 / 39,0 / 36,2 px mockup) — bề ngang tự nhiên, không ép / giãn.
 */
SweetDashGameScene.SET = {
    q: 500 / 856, sc: [768, 498], c: [767.5, 557.5], f: [735, 703], f0: 206, plate: [678, 94, 65], titleSz: 33.5, x: [24, 5, 92],
    rowX: 767, rowW: 656, rowH: 101, swH: 161, slotR: 42, slotArtR: 44, slotCap: 50, rows: [397, 513, 659.5, 806],
    icX: [505, 505, 492, 508], icH: [50, 49, 45, 46], sepX: [563, 537], sepH: 59, lbX: [587, 556], lbW: 300, lbSz: [22.78, 22.78, 23.3, 21.14], lbGap: 3.6,
    xOver: 5,
    swX: 975, sw: [186, 64], swSz: 17.9, swTx: [-21.5, 32.5], swTy: 1, knob: [52.5, 54, 0], swT: 0.18,
    play: [975.5, 189, 64], playSz: 20.3,
    demo: [854, 658, 242], swap: [1034.5, 664, 92, 78, 52],
    pillW: 54, pillH: 26.7, pillIn: 5, pillUp: 3, pillTxt: 16.7, pillTy: 0.8, swapT: 0.25
};

SweetDashGameScene.LEAVE = (function () {
    var k = 500 / 884;
    return {
        w: 642 * k, h: 664 * k, dy: 4.4, titleSz: 34, titleY: 2.3,
        plate: { w: 587 * k, h: 96 * k, top: 64 * k, kind: 'leave' },
        close: [40 * k, 22 * k, 80 * k],
        art: [5.9 * k, 63.4 * k, 272 * k],
        q: [-60.0, 23.4], sub: [-83.3, 18.3],
        btn: { x: 142.5 * k, y: -236.5 * k, w: 271 * k, h: 101 * k, sz: 27, ty: 2.3, ix: -71 * k, icH: 46 * k, tx: 22 }
    };
})();
