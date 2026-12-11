// FILE: src/jsGames/SweetDash/SDController.js
/**
 * Scene của Gummy Rush (mã SweetDash; portal gọi `new SweetDashGameScene()` trong GUIs._runJSScene; khung NGANG 800 x 500 FIXED_HEIGHT do
 * GUIs.runJSGameScene đặt vì GameList không khai portrait). Luồng: SDLoading (nạp thật) -> SDLobby -> SDPlay (ván) -> kết quả
 * -> SDPlay mới / SDLobby. Đổi màn bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren lên scene (mất camera,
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
        if (!this._bootOk && (what === 'lobby' || what === 'daily')) {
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

    /** Về sảnh; lần đầu mỗi ngày còn quà ngày (SDDaily.due) thì màn DAILY REWARD trước (đóng / nhận xong -> sảnh). */
    toLobby: function () {
        var self = this;
        if (typeof SDDaily !== 'undefined' && SDDaily.due(SDSave.get())) {
            SDDaily.mark();
            this._swap(function () { return new SDDaily(self, {}); }, 'daily');
            return;
        }
        this._swap(function () { return new SDLobby(self); }, 'lobby');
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
        var p = new SDUi.Pop(owner, 219, { title: SDText.T.noLives, h: 306, titleSize: 24.8, onBack: close, close: close });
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
     *  hiện). Nút X. */
    settingsPop: function (owner) {
        var p = new SDUi.Pop(owner, 250, { title: SDText.T.settings, h: 226, titleSize: 24, onBack: function () { p.close(); }, close: function () { p.close(); } });
        var P = SDSave.get();
        var row = function (y, icon, label, get, set) {
            var r = SDUi.row(p.box, 200, { h: 44, z: 3 });
            r.setPosition(0, y);
            var ic = SDArt.sprite(icon);
            ic.setScale(26 / SDUi.contentPx(icon).h);
            p.add(ic, -76, y, 4);
            p.text(label, 19, -18, y, { maxW: 70 });
            var on = null, off = null;
            var sync = function () { on.n.setVisible(!!get()); off.n.setVisible(!get()); };
            var flip = function () { set(!get()); sync(); SDSave.flush(); };
            on = p.kbtn('green', 62, y, { w: 66, h: 32, text: SDText.T.on, size: 16 }, flip);
            off = p.kbtn('grey', 62, y, { w: 66, h: 32, text: SDText.T.off, size: 16 }, flip);
            sync();
        };
        row(22, 'ic.music', SDText.T.music, function () { return P.set.music; }, function (v) {
            P.set.music = v; SDSound.music(v, 'lobby');
        });
        row(-36, 'ic.sound', SDText.T.sound, function () { return P.set.sound; }, function (v) { P.set.sound = v; });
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
