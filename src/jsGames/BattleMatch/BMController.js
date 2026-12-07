// FILE: src/jsGames/BattleMatch/BMController.js
/**
 * Battle Match (clone Battle Match 3 của vCube) — cửa vào: BattleMatchGameScene.
 *
 * Đổi lớp con bằng _swap như controller của Monster Catch: KHÔNG removeAllChildren trên scene (mất camera, màn đen — bài học
 * 2048 / Brick Quest). Mở game = LoadingScene gốc (OpenningPoppupManager): ảnh nền + thanh LOADING, tối thiểu 1 s,
 * rồi StartScene = sảnh BMLobby (4 tab + thanh trên + popup sảnh BMPopups); back cứng do sảnh xử lý (đóng popup / về tab
 * BATTLE / thoại "Exit" gốc, Yes -> exitGame).
 * Về danh sách game của app: exitGame() -> GameUtils.backToMainScene().
 */
var BattleMatchGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        BMProfile.load();
        BMArt.preload();
        BMSound.preload();
        // nhạc tắt/hiện dần chạy theo khung của scene
        this.schedule(this._tickSound, 0);
        // OpenningPoppupManager.Init(1) lần mở đầu: SetVolumeMusic(0,5); CheckFirstTimePlayGame: đội trống -> đội đầu +
        // SetFirstDay (quà lần đầu), rồi LoadStartScene như mọi lần
        BMSound.musicVolume(0.5);
        BMProfile.firstRun();
        var self = this;
        this._loading(function () { return self._startScene(); });
    },
    onExit: function () {
        BMSound.stopAll();
        // rời game giữa màn chờ: nhả màn đích đang giữ
        var L = this._ld;
        this._ld = null;
        if (L && L.node && L.node.release) L.node.release();
        this._super();
    },
    _tickSound: function (dt) { BMSound.tick(dt); },


    /** Lớp chặn chạm (và phím back) trên cùng lúc chờ đổi màn; cover = phủ LoadingCover gốc. */
    _block: function (cover) {
        this._unblock();
        var n = new cc.Node();
        if (cover) {
            var st = BMLayout.stage(n), c = BMLayout.build('loadingcover', { hy: st.hy, hx: st.hx });
            c.setVisible(true);
            BattleMatchGameScene.coverArt(BMLayout.find(c, 'bg (1)'), st);
            st.addChild(c);
        }
        this._guard(n);
        this.addChild(n, 1000);
        this._blocker = n;
    },
    _unblock: function () {
        if (this._blocker) { this._blocker.removeFromParent(true); this._blocker = null; }
    },
    /** Nuốt mọi chạm và phím back của node (màn chờ gốc không có nút nào). */
    _guard: function (n) {
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE, swallowTouches: true,
            onTouchBegan: function () { return true; }
        }), n);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); }
        }), n);
    },
    /** Gắn màn mới, gỡ màn cũ (LoadScene gốc hủy scene cũ: tween đang bật kêu sfx_click). */
    _swap: function (node, k) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        k = (k || 0) + (old ? BMLayout.tweensOn(old) : 0);
        if (old && old.getParent()) old.removeFromParent(true);
        if (k) BMSound.clicks(k);
    },

    /**
     * LoadingScene gốc. OpenningPoppupManager.LoadStartScene (iterator 0x2EB5B0, initDuration = 1): LoadSceneAsync giữ
     * allowSceneActivation = false; khung nào cảnh đích chưa nạp xong (progress <= 0,89) thì chỉ vẽ thanh khi
     * timePassed < 0,9 x initDuration; nạp xong thì mỗi khung vẽ timePassed / initDuration (SetProgressBar kẹp 0..1),
     * đủ initDuration mới cho cảnh hiện — không vẽ nốt 1. timePassed += deltaTime (Unity kẹp 1/3 s).
     * Lần mở đầu gốc chờ thêm đăng nhập Google Play Games (waitSigninCountdown 3 s, callback đặt 0): clone không có
     * GPGS nên không chờ. Clone dựng màn đích dần trong lúc chờ (thay LoadSceneAsync nạp nền); tween bị Init tắt lúc
     * dựng (BMLayout.collect) kêu một lượt khi màn đích hiện.
     */
    _loading: function (make) {
        var self = this, old = this._content;
        var begin = function () {
            var ls = self._loadingScreen();
            self.addChild(ls.node, 900);
            if (old) {
                var k = BMLayout.tweensOn(old);
                if (old.getParent()) old.removeFromParent(true);
                if (k) BMSound.clicks(k);
            }
            self._content = null;
            self._unblock();
            // soundConnection LoadingScene (crossfade crossDuration 1 s)
            BMSound.crossTo('LoadingScene');
            self._ld = { make: make, node: null, box: { k: 0 }, ready: false, t: 0, ls: ls };
            self.schedule(self._loadTick, 0);
        };
        if (!old) { begin(); return; }
        this._block(true);
        this.scheduleOnce(begin, 0);
    },
    _loadTick: function (dt) {
        var L = this._ld;
        if (!L) return;
        if (!L.ready) {
            if (L.t < 0.9) L.ls.set(L.t);
            L.t += Math.min(dt, 1 / 3);
            // "nạp nền": khung đầu dựng màn đích, mỗi khung sau dựng thêm một phần
            try {
                if (!L.node) {
                    L.node = BMLayout.collect(L.make, L.box);
                    // node chưa gắn vào scene qua hết khung là JSB nhả native (khung sau Invalid Native Object): giữ
                    // tới lúc gắn
                    if (L.node.retain) L.node.retain();
                    L.ready = !L.node.buildStep;
                } else {
                    L.ready = !BMLayout.collect(function () { return L.node.buildStep(); }, L.box);
                }
            } catch (e) {
                // lỗi JS trong release là câm: ghi ra logcat, có màn đích rồi thì cho hiện luôn (khỏi kẹt màn chờ)
                cc.log('BM loading: ' + e + (e && e.stack ? '\n' + e.stack : ''));
                if (L.node) L.ready = true;
            }
            return;
        }
        if (L.t < 1) {
            L.ls.set(L.t);
            L.t += Math.min(dt, 1 / 3);
            return;
        }
        this.unschedule(this._loadTick);
        this._ld = null;
        this._content = L.node;
        this.addChild(L.node);
        if (L.node.release) L.node.release();
        L.ls.node.removeFromParent(true);
        if (L.box.k) BMSound.clicks(L.box.k);
    },
    /**
     * LoadingScene gốc: ảnh nền artwork_loading + logo, thanh loadingbarBg ở y -8,73 m: fill loadingbar (tk2dSlicedSprite
     * neo trái) rộng t x 800, con trỏ icon_MH x = Lerp(loadingbar, loadingCursor, t) (SetProgressBar 0x2EB3F0).
     * Reskin (anh 06/11 "lõi progress không khít nền"): 3 lớp cùng tờ Codex — rãnh ld_track (hình của loadingbarBg) < ruột
     * ld_fill = ProgressTimer mặt cắt thẳng cùng cỡ cùng tâm rãnh (BMArt.bar, % = phần lộ từ mép trái) < viền rỗng ld_rim;
     * cầu bắt chạy theo mép phải phần ruột đã lộ.
     */
    _loadingScreen: function () {
        var root = new cc.Node(), st = BMLayout.stage(root, 0, 'LoadingScene');
        var sc = BMLayout.build('LoadingScene', { hy: st.hy, hx: st.hx });
        sc.setVisible(true);
        BattleMatchGameScene.coverArt(BMLayout.find(sc, 'bg'), st);
        st.addChild(sc);
        this._guard(root);
        var bar = BMLayout.find(sc, 'loadingbarBg'), fill = BMLayout.find(bar, 'loadingbar');
        var cur = BMLayout.find(bar, 'loadingCursor');
        var pt = fill && fill._vis && fill._vis.setPercentage ? fill._vis : null;
        // pad = lề trong suốt 2 px (= 2 đơn vị) quanh ảnh ruột (cut_fb0611.py): 0 % / 100 % là mép hình thật
        var w = pt ? BMArt.size('OfficialSpriteCollection2/ld_fill').w : 0, pad = 2;
        var x0 = pt ? fill.getPositionX() - w * pt.getAnchorPoint().x + pad : 0, span = Math.max(0, w - 2 * pad);
        var set = function (t) {
            t = Math.max(0, Math.min(1, t));
            if (pt) pt.setPercentage(w > 0 ? (pad + span * t) / w * 100 : t * 100);
            if (cur && pt) cur.setPositionX(x0 + span * t);
        };
        set(0);
        return { node: root, set: set };
    },

    /**
     * StartScene gốc = sảnh BMLobby (4 tab, thanh trên, popup sảnh), mở ở tab BATTLE (StartSceneManager.Start: SetFocus(2,
     * true)); ba tab còn lại dựng dần qua buildStep trong màn chờ. Phím back cứng do sảnh nghe (popup / về BATTLE / thoại Exit
     * -> exitGame).
     */
    _startScene: function () {
        // soundConnection StartScene (cùng bản với LoadingScene: phát tiếp); StartSceneManager.Start: SetVolumeMusic(0,5)
        BMSound.crossTo('StartScene');
        BMSound.musicVolume(0.5);
        return new BMLobby(this, 2);
    },
    /**
     * SignalManager.LoadMatchScene(levelIndex) 0x4868A8: GameEventCenter.UnsubscribeAll, curLevelIndex = levelIndex,
     * LoadSceneAsync("MatchScene") KHÔNG qua màn chờ: sảnh đứng tới khi trận dựng xong rồi đổi cảnh. Clone: chặn chạm,
     * khung sau xoá đăng ký sự kiện, dựng trận và gỡ sảnh cùng lúc (_swap). o: tuỳ chọn của BMBattleLayer; hook popup trận
     * (pause, item, kết trận, rương quà) mặc định lấy từ BMBattlePopups.opts, không đè hook đã truyền.
     */
    startBattle: function (levelIndex, o) {
        var self = this;
        this._block(false);
        this.scheduleOnce(function () {
            BMPopups.reset();
            var box = { k: 0 }, node = BMLayout.collect(function () {
                var opts = o || {};
                if (typeof BMBattlePopups !== 'undefined' && BMBattlePopups.opts) opts = BMBattlePopups.opts(opts);
                return new BMBattleLayer(self, levelIndex, opts);
            }, box);
            self._swap(node, box.k);
            self._unblock();
        }, 0);
    },
    /**
     * LoadStartSceneCmd 0x372BD0 (rời trận: ClearEntityWorldCmd phủ LoadingCover, nạp "LoadingScene" rồi StartScene) = như
     * lúc mở game: _loading (khung bấm phủ LoadingCover), dựng sảnh sau UnsubscribeAll; StartSceneManager.Start luôn mở tab
     * BATTLE.
     */
    showLobby: function () {
        var self = this;
        this._loading(function () { BMPopups.reset(); return self._startScene(); });
    },
    exitGame: function () {
        BMSound.stopAll();
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
/**
 * fb0911 việc 14 (anh 09/11 "Gui loading chưa full trên dưới, còn viền đen"): tranh nền màn tải BG_loading vẽ khung 16:9 (1080 x
 * 1920 thiết kế); máy dài hơn gốc chỉ kéo bản tối 'behind' lấp hai đầu (dải xám đen). Phóng ĐỀU hình nền (cover, không méo, cắt
 * bớt hai bên) cho phủ kín mọi tỉ lệ; logo / thanh tải giữ chỗ.
 */
BattleMatchGameScene.coverArt = function (node, st) {
    var v = node && node._vis;
    if (!v || !st) return;
    var k = Math.max(1, (2 * st.hy) / 1920, (2 * (st.hx || 540)) / 1080);
    if (k > 1.0001) v.setScale(v.getScaleX() * k, v.getScaleY() * k);
};
