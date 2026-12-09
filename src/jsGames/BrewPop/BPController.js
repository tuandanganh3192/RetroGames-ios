// FILE: src/jsGames/BrewPop/BPController.js
/**
 * Scene của Brew Pop! (portal gọi `new BrewPopGameScene()` trong GUIs._runJSScene, xoay dọc sẵn).
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 *
 * Luồng (theo Foodie Pop gốc, BPMeta): lần đầu vào thẳng ngày 1 (hướng dẫn) -> thắng 7 ngày đầu thì vào thẳng ngày kế,
 * từ ngày 8 về sảnh; PLAY ở sảnh: hết tim -> popup hết mạng, ngày khó -> popup ngày khó rồi mới vào bàn; thua -> mất 1
 * tim, popup SHOP CLOSED (chơi lại / về sảnh). Vào sảnh lần đầu trong ngày thì mở điểm danh 7 ngày nếu còn ô nhận.
 */
/**
 * Vết chơi (anh 14/11 "có lỗi crash đang chơi bị văng app"; app test không có báo crash native): mốc nhẹ vào
 * localStorage 'bp_trail' (vào ngày, popup kết, booster, mỗi 20 s trong bàn), rời game / app xuống nền thì đánh dấu
 * sạch. Lần vào game sau còn mốc CHƯA sạch = văng giữa chừng -> PostHog 'bp_crash_trail' (item = mốc cuối | giây từ lúc
 * vào game | số mốc) rồi ghi đè. Ghi localStorage là SQLite đồng bộ: chỉ ghi ở mốc thưa (Bomb Knight DCTrail từng giật vì
 * ghi ~60 lần liền).
 */
var BPTrail = (function () {
    var KEY = 'bp_trail', cur = null;
    function write() { try { cc.sys.localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} }
    function begin() {
        try {
            var s = cc.sys.localStorage.getItem(KEY), o = s ? JSON.parse(s) : null;
            if (o && !o.clean && typeof Analytics !== 'undefined' && Analytics.logEvent) {
                Analytics.logEvent('bp_crash_trail', String(o.ev || '?') + '|' + Math.round(((o.ts || 0) - (o.t0 || 0)) / 1000) +
                                   's|n' + (o.n || 0));
            }
        } catch (e) {}
        cur = { t0: Date.now(), ts: Date.now(), ev: 'enter', clean: 0, n: 0 };
        write();
    }
    function mark(ev) {
        if (!cur) return;
        cur.ev = ev; cur.ts = Date.now(); cur.n++; cur.clean = 0;
        write();
    }
    function clean(why) { if (!cur) return; cur.clean = 1; cur.ev = why; cur.ts = Date.now(); write(); }
    return { begin: begin, mark: mark, clean: clean };
})();

var BrewPopGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        BPTrail.begin();
        // app xuống nền = rời sạch (bị hệ thống giết lúc ở nền không phải văng); lên lại thì mốc tiếp tục
        if (cc.game && cc.game.EVENT_HIDE && cc.eventManager.addCustomListener) {
            this._hideL = cc.eventManager.addCustomListener(cc.game.EVENT_HIDE, function () { BPTrail.clean('bg'); });
            this._showL = cc.eventManager.addCustomListener(cc.game.EVENT_SHOW, function () { BPTrail.mark('fg'); });
        }
        BPSave.load();
        BPArt.preload();
        BPSound.init();
        BPSound.play('logo');
        BPMeta.touchLogin();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
            }
        }), this);
        var r = BPSave.shop('hut');
        if (r.best === 0 && r.day <= 1 && !BPSave.get().tut.first) this.startDay(1);
        else this.toLobby('home', true);
    },

    onExit: function () {
        BPTrail.clean('exit');
        if (this._hideL) { cc.eventManager.removeListener(this._hideL); this._hideL = null; }
        if (this._showL) { cc.eventManager.removeListener(this._showL); this._showL = null; }
        BPSave.flush();
        BPSound.stopAll();
        BPArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    nextDay: function () {
        var P = BPSave.get(), n = BPLevels[P.shop] ? BPLevels[P.shop].length : 30;
        return Math.max(1, Math.min(n, BPSave.shop().day || 1));
    },

    toLobby: function (tab, greet) {
        BPTrail.mark('lobby');
        var lob = new BPLobby(this, tab || 'home');
        if (this._content) BPSound.play('scene');
        this._swap(lob);
        BPSound.music('lobby');
        if (greet && BPMeta.loginClaimable()) {
            lob.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { BPPopups.login7(lob); })));
        }
    },

    /** Nút PLAY ở sảnh: kiểm tim, ngày khó. */
    playCurrent: function () {
        var host = this._content, self = this, d = this.nextDay();
        if (!BPSave.canPlay()) { BPPopups.noLives(host, function () { self.playCurrent(); }); return; }
        this.gate(host, d);
    },

    /** Chơi ngày d chọn ở popup chọn ngày (ngày đã thắng = chơi lại; hết tim thì popup hồi tim trước). */
    playDay: function (d) {
        var host = this._content, self = this;
        if (!BPSave.canPlay()) { BPPopups.noLives(host, function () { self.playDay(d); }); return; }
        this.gate(host, d);
    },

    /** Ngày khó / siêu khó: popup trước khi vào bàn (gốc appear_level_hard), ngày thường vào thẳng. */
    gate: function (host, d) {
        var self = this, sid = BPSave.get().shop, df = BPMeta.diff(sid, d);
        if (df > 0) {
            var lv = BPLevels[sid][Math.min(d, BPLevels[sid].length) - 1];
            BPPopups.dayStart(host, d, df, lv && lv.cust ? lv.cust.length : 0, function () { self.startDay(d); });
        } else this.startDay(d);
    },

    startDay: function (d) {
        BPTrail.mark('D' + d + ':start');
        if (this._content) BPSound.play('scene');
        this._swap(new BPBoard(this, d));
        BPSound.music('game');
    },

    /** Bàn chơi báo thắng (sau popup thắng, nút NEXT). */
    afterWin: function (day) {
        var self = this;
        // về sảnh (anh 21/11 "các level sau, khoảng 3-5 level thì mới về lobby, hiện tại cứ chơi xong 1 level lại về lobby"):
        // trước ngày OUT_HOME_FROM đi thẳng ngày kế; từ đó cứ HOME_EVERY ngày về sảnh một lần (trước ngày 8, 12, 16 ...);
        // hết tim / hết ngày của tiệm (ngày kế = chính ngày vừa thắng: mở tiệm mới ở sảnh) thì về sảnh
        var go = function () {
            var nd = self.nextDay(), M = BPMeta;
            var home = !BPSave.canPlay() || nd <= day ||
                       (nd >= M.OUT_HOME_FROM && (nd - M.OUT_HOME_FROM) % M.HOME_EVERY === 0);
            if (home) self.toLobby('home'); else self.gate(self._content, nd);
        };
        if (day >= 10 && typeof CasualAds !== 'undefined') CasualAds.roundEnded(go); else go();
    },

    retry: function (day) {
        var self = this;
        if (!BPSave.canPlay()) { BPPopups.noLives(this._content, function () { self.retry(day); }); return; }
        this.gate(this._content, day);
    },

    backToLobby: function () { this.toLobby('home'); },

    exitGame: function () {
        BPSave.flush();
        BPSound.stopAll();
        GameUtils.backToMainScene();
    }
});
