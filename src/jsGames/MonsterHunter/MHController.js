// FILE: src/jsGames/MonsterHunter/MHController.js
/**
 * Monster Catch (clone Poke Clash) — cửa vào: MonsterHunterGameScene.
 *
 * Lần đầu (chưa chọn quái khởi đầu) vào MHTutorial; sau đó sảnh MHLobby. Đổi lớp con bằng _swap như
 * StackController: KHÔNG removeAllChildren trên scene (mất camera, màn đen — bài học 2048/Brick Quest).
 * Đổi màn theo scene gốc:
 *   - Về sảnh (QUIT, hết trận, Pick and keep) và mở game: LoadingScene (ảnh nền + thanh LOADING, tối thiểu 1 s) — _loading.
 *   - Vào trận: LoadScene("PlayScene") đồng bộ, không màn chờ (sảnh đứng hình tới khi trận dựng xong); tutorial và
 *     RETRY / NEXT BATTLE của Challenge (ClearEntityWorldCmd) phủ LoadingCover trước — _load.
 * Mỗi lần nạp scene gốc gọi GameEventCenter.UnsubscribeAll: MHChallenge.reset() trước khi dựng màn mới.
 * Trận đầu tiên khi chưa học (cờ safariTut) luôn kèm đạo diễn tutorial, vào từ đâu cũng vậy (gốc:
 * GameLogicSystem..ctor gọi CreateTutorialMonster khi cờ 10 chưa bật).
 * Về danh sách game của app: exitGame() -> GameUtils.backToMainScene().
 */
var MonsterHunterGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        MHProfile.load();
        MHArt.preload();
        MHSound.preload();
        // nhạc tắt/hiện dần chạy theo khung của scene (cả lúc màn chờ, cả trong trận)
        this.schedule(this._tickSound, 0);
        // OpenningPoppupManager.Init lần mở đầu: SetVolumeMusic(0,5); CheckFirstTimePlayGame: đội trống -> TutorialScene
        MHSound.musicVolume(0.5);
        var self = this, tut = !MHProfile.starter();
        if (tut) MHProfile.setFirstDay();
        this._loading(function () { return tut ? new MHTutorial(self) : new MHLobby(self, 2); });
    },
    onExit: function () {
        MHSound.stopAll();
        // rời game giữa màn chờ: nhả màn đích đang giữ
        var L = this._ld;
        this._ld = null;
        if (L && L.node && L.node.release) L.node.release();
        this._super();
    },
    _tickSound: function (dt) { MHSound.tick(dt); },

    /** Lớp chặn chạm (và phím back) trên cùng lúc chờ đổi màn; cover = phủ LoadingCover gốc. */
    _block: function (cover) {
        this._unblock();
        var n = new cc.Node();
        if (cover) {
            var st = MHLayout.stage(n), c = MHLayout.build('loadingcover', { hy: st.hy, hx: st.hx });
            c.setVisible(true);
            st.addChild(c);
            this._coverArt(c, MHLayout.find(c, 'bg (1)'), st);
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
    /**
     * Gắn màn mới, gỡ màn cũ. Gỡ = LoadScene gốc hủy scene cũ: mọi tk2dUITweenItem đang bật OnDisable -> sfx_click chồng,
     * cộng k tiếng của màn mới (tween Init tắt lúc dựng, MHLayout.collect) — cùng một khung nên kêu chung một cụm.
     */
    _swap: function (node, k) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        k = (k || 0) + (old ? MHLayout.tweensOn(old) : 0);
        if (old && old.getParent()) old.removeFromParent(true);
        if (k) MHSound.clicks(k);
    },

    /**
     * LoadPlaySceneCmd gốc = SceneManager.LoadScene("PlayScene") đồng bộ, KHÔNG màn chờ: khung sau hủy sảnh và dựng trận
     * cùng lúc (sảnh đứng hình tới lúc đó). cover: TutorialManager.OnNextBtnClicked phủ LoadingCover trước khi bắn
     * loadPlaySceneSignal. Nhạc: soundConnection PlayScene (MHBattleLayer.onEnter).
     */
    _load: function (make, cover) {
        var self = this;
        this._block(cover);
        this.scheduleOnce(function () {
            MHChallenge.reset();
            var box = { k: 0 }, node = MHLayout.collect(make, box);
            self._swap(node, box.k);
            self._unblock();
        }, 0);
    },

    /**
     * LoadStartSceneCmd gốc = SceneManager.LoadScene("LoadingScene") (về sảnh từ trận; mở app cũng vào scene này trước).
     * Từ trận: ClearEntityWorldCmd phủ LoadingCover ngay khung bấm; khung sau LoadScene hủy trận (tween đang bật kêu) và
     * hiện LoadingScene; soundConnection LoadingScene = nhạc sảnh (crossfade 1 s). OpenningPoppupManager.LoadStartScene:
     * mỗi khung SetProgressBar(timePassed / 1) rồi timePassed += deltaTime (Unity kẹp 1/3 s), đủ 1 s mới cho scene đích
     * hiện (allowSceneActivation) — đo 08/10: QUIT kêu hai cụm cách nhau 1,09 s. Clone dựng màn đích dần trong lúc chờ
     * (thay LoadSceneAsync nạp nền); tween bị Init tắt lúc dựng (MHLayout.collect) kêu một lượt khi màn đích hiện, như
     * StartSceneManager.Start -> InitTabs.
     */
    _loading: function (make) {
        var self = this, old = this._content;
        var begin = function () {
            var ls = self._loadingScreen();
            self.addChild(ls.node, 900);
            if (old) {
                var k = MHLayout.tweensOn(old);
                if (old.getParent()) old.removeFromParent(true);
                if (k) MHSound.clicks(k);
            }
            self._content = null;
            self._unblock();
            MHChallenge.reset();
            MHSound.crossTo('lobby', 1);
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
        // OpenningPoppupManager.LoadStartScene: còn dưới initDuration thì vẽ thanh theo timePassed rồi cộng deltaTime
        if (L.t < 1 || !L.ready) {
            L.ls.set(L.t);
            L.t += Math.min(dt, 1 / 3);
            // "nạp nền": khung đầu dựng màn đích, mỗi khung sau dựng thêm một phần (sảnh: một tab)
            try {
                if (!L.node) {
                    L.node = MHLayout.collect(L.make, L.box);
                    // node chưa gắn vào scene qua hết khung là JSB nhả native (khung sau Invalid Native Object): giữ
                    // tới lúc gắn
                    if (L.node.retain) L.node.retain();
                    L.ready = !L.node.buildStep;
                } else if (!L.ready) {
                    L.ready = !MHLayout.collect(function () { return L.node.buildStep(); }, L.box);
                }
            } catch (e) {
                // lỗi JS trong release là câm: ghi ra logcat, có màn đích rồi thì cho hiện luôn (khỏi kẹt màn chờ)
                cc.log('MH loading: ' + e + (e && e.stack ? '\n' + e.stack : ''));
                if (L.node) L.ready = true;
            }
            return;
        }
        this.unschedule(this._loadTick);
        this._ld = null;
        this._content = L.node;
        this.addChild(L.node);
        if (L.node.release) L.node.release();
        L.ls.node.removeFromParent(true);
        if (L.box.k) MHSound.clicks(L.box.k);
    },
    /**
     * LoadingScene gốc: ảnh nền artwork_loading + logo, thanh loadingbarBg ở y -8,73 m: fill loadingbar (tk2dSlicedSprite
     * neo trái) rộng t x lengthInPixel 800, con trỏ icon_MH x = Lerp(startPos = loadingbar, endPos = loadingCursor, t).
     */
    _loadingScreen: function () {
        var root = new cc.Node(), st = MHLayout.stage(root, 0, 'LoadingScene');
        var sc = MHLayout.build('LoadingScene', { hy: st.hy, hx: st.hx });
        sc.setVisible(true);
        st.addChild(sc);
        this._coverArt(null, MHLayout.find(sc, 'bg'), st);
        this._guard(root);
        var bar = MHLayout.find(sc, 'loadingbarBg'), fill = MHLayout.find(bar, 'loadingbar');
        var cur = MHLayout.find(bar, 'loadingCursor');
        var x0 = fill ? fill.getPositionX() : 0, x1 = cur ? cur.getPositionX() : 0;
        var set = function (t) {
            t = Math.max(0, Math.min(1, t));
            if (fill) MHLayout.sliceSize(fill, Math.round(t * 800));
            if (cur) cur.setPositionX(x0 + (x1 - x0) * t);
        };
        set(0);
        return { node: root, set: set };
    },

    /**
     * Anh 06/11 "background ko phủ hết, còn trắng trên và dưới": tranh màn tải (Codex vẽ nới cao 9:20) phủ kín mọi tỉ lệ màn,
     * giữ tỉ lệ (MHLayout.coverKeep). Tấm trắng gốc phía sau (Sprite0 của tranh; nền LoadingCover) tô tối cùng màu tranh —
     * máy dài hơn tranh cũng không lộ trắng. cover = node LoadingCover (null ở màn tải).
     */
    _coverArt: function (cover, bg, st) {
        var DARK = '#0b2229ff';
        if (bg && bg._vis) MHLayout.coverKeep(bg._vis, bg._def.sp, st.hy, st.hx * 2);
        var wb = bg && MHLayout.find(bg, 'Sprite0');
        if (wb && wb._vis) MHArt.tint(wb._vis, DARK);
        if (cover && cover._vis) MHArt.tint(cover._vis, DARK);
    },

    showLobby: function (tab) {
        var self = this;
        this._loading(function () { return new MHLobby(self, tab === undefined ? 2 : tab); });
    },
    /**
     * GameLogicSystem / SurvivalLogicSystem.OnStartGame gốc: cờ HaveNoCooldownItem (mua ở ZoneInfo) bật thì tắt và mở
     * NoCooldownPopup — trận nào vào trước (Safari hay Challenge) thì ăn.
     */
    _takeNoCooldown: function () {
        var nc = MHProfile.noCooldown();
        if (nc) MHProfile.setNoCooldown(false);
        return nc;
    },
    /**
     * LoadPlaySceneCmd gốc (curLevelIndex = khu). o.cover: vào từ tutorial / NEXT BATTLE cuối khu Challenge (LoadingCover);
     * o.keepZone: không ghi khu đang chọn ở sảnh (gốc chỉ ZoneInfo START mới SetLastPlayedLevelIndex).
     */
    startBattle: function (zone, o) {
        var self = this, t = MHTutorial.battleOpts(), k;
        o = o || {};
        for (k in t) if (!(k in o)) o[k] = t[k];
        if (o.noCooldown === undefined) o.noCooldown = this._takeNoCooldown();
        if (!o.keepZone) MHProfile.setZone(zone);
        MHTour.lastScene = 1;
        this._load(function () {
            var L = new MHBattleLayer(self, zone, o);
            // OnStartGame gốc: CreatePool effect skill đội — bể vỏ hiệu ứng + program GL dựng sẵn (MHSkillFx.prewarm)
            if (typeof MHSkillFx !== 'undefined' && MHSkillFx.prewarm) MHSkillFx.prewarm(L);
            return L;
        }, !!o.cover);
    },
    /**
     * LoadSurvivalSceneCmd gốc (BATTLE! ở LevelMap, RETRY / NEXT BATTLE): curLevelIndex = màn, lastScene = 3, nạp
     * PlayScene đồng bộ. Trận ở khu chapter - 1 (nền theo theme). o.cover: từ trận (ClearEntityWorldCmd phủ LoadingCover).
     */
    startSurvival: function (level, o) {
        var self = this, row = MHData.survival[level];
        o = o || {};
        if (o.noCooldown === undefined) o.noCooldown = this._takeNoCooldown();
        o.survival = row;
        o.level = level;
        MHTour.lastScene = 3;
        this._load(function () {
            var L = new MHBattleLayer(self, row.ch - 1, o);
            if (typeof MHSkillFx !== 'undefined' && MHSkillFx.prewarm) MHSkillFx.prewarm(L);
            return L;
        }, !!o.cover);
    },
    /**
     * LoadTournamentSceneCmd gốc (MINE! / video khiên ở bản đồ Mining): lastScene = 2, nạp MiningScene đồng bộ, không màn
     * chờ. Về sảnh từ trận này thì sảnh tự mở lại bản đồ (MHLobby).
     */
    startMining: function () {
        var self = this;
        MHTour.lastScene = 2;
        this._load(function () { return new MHMiningLayer(self); }, false);
    },
    exitGame: function () {
        MHSound.stopAll();
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
