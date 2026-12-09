// FILE: src/jsGames/PixelFist/PFController.js
/**
 * Scene PixelFist — tên hiển thị STREET KNUCKLE: WORLD TOUR (anh chốt 29/10; id nội bộ / thư mục / tiền tố PF giữ nguyên).
 * Game đối kháng 1v1, bản dọc nhưng chơi NGANG 800x500 FIXED_HEIGHT như Super Pipo Run: portal gọi
 * `new PixelFistGameScene()` trong GUIs._runJSScene.
 * Luồng: tiêu đề -> chọn võ sĩ ->
 *   ARCADE: 7 đối thủ (xáo) + trùm M. BARON (id aurum), mỗi trận màn VS trước; thua -> CONTINUE? (YES đấu lại trận đó, điểm về 0);
 *           thắng hết -> phim kết -> tiêu đề.
 *   VERSUS CPU: chọn mình + đối thủ -> trận (độ khó theo OPTIONS) -> REMATCH / FIGHTERS / TITLE.
 *   TRAINING: chọn mình + bao cát -> trận không giờ, máu / nộ tự hồi.
 * Quảng cáo (PFAds, chính sách Dragon Castle / Pipo) chỉ ở chỗ chuyển màn, đi qua _ad(): thắng mỗi 2 trận ARCADE, hết phim
 * kết, CONTINUE? NO, rời kết quả VERSUS (mỗi 2 trận), QUIT trong tạm dừng; rewarded ở YES của CONTINUE? (PFContinue).
 * Đổi màn bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 */
var PixelFistGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        PFSave.load();
        PFArt.preload();
        PFSound.init();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                var c = self._content;
                if (c && c.onBack) c.onBack();
            }
        }), this);
        this.toTitle();
    },

    onExit: function () {
        this._gone = true;
        PFSave.flush();
        PFSound.stopAll();
        PFArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /** Interstitial ở mốc `pos` rồi go(); đang chờ quảng cáo thì bỏ qua lượt bấm thứ hai, rời scene rồi thì thôi. */
    _ad: function (pos, go) {
        if (this._adBusy) return;
        this._adBusy = true;
        var self = this;
        PFAds.interstitial(pos, function () {
            self._adBusy = false;
            if (!self._gone) go();
        });
    },

    _quit: function () {
        var self = this;
        this._ad('quit', function () { self.toTitle(); });
    },

    toTitle: function () {
        this.arc = null;
        this._swap(new PFTitle(this));
    },

    toSelect: function (mode) {
        this._swap(new PFSelect(this, mode));
    },

    // ------------------------------------------------------------ ARCADE
    startArcade: function (p1) {
        var others = [], r = PFData.ROSTER;
        for (var i = 0; i < r.length; i++) if (r[i] !== p1) others.push(r[i]);
        for (var j = others.length - 1; j > 0; j--) {
            var k = Math.floor(Math.random() * (j + 1)), t = others[j];
            others[j] = others[k]; others[k] = t;
        }
        others.push(PFData.BOSS);
        this.arc = { p1: p1, ladder: others, i: 0, score: 0, cont: 0 };
        this._arcNext();
    },

    /** Độ khó máy trận thứ i ARCADE theo OPTIONS: dễ / thường / khó, tăng dần, trùm cộng thêm. */
    arcLevel: function (i, boss) {
        var d = PFSave.get().diff, base = [0.12, 0.3, 0.5][d], inc = [0.05, 0.07, 0.07][d];
        return Math.min(1, base + i * inc + (boss ? 0.1 : 0));
    },

    _arcNext: function () {
        var a = this.arc, self = this, p2 = a.ladder[a.i], n = a.ladder.length;
        var sub = (p2 === PFData.BOSS ? 'FINAL BATTLE' : 'STAGE ' + (a.i + 1) + ' / ' + n) + '   -   ' +
            PFData.STAGES[PFData.char(p2).stage].name;
        this._swap(new PFVersus(a.p1, p2, sub, function () { self._arcFight(); }));
    },

    _arcFight: function () {
        var a = this.arc, self = this, p2 = a.ladder[a.i];
        this._swap(new PFFight({
            mode: 'arcade', p1: a.p1, p2: p2, lv: this.arcLevel(a.i, p2 === PFData.BOSS), score: a.score, stageNo: a.i,
            onEnd: function (res) { self._arcEnd(res); },
            onQuit: function () { self._quit(); }
        }));
    },

    _arcEnd: function (res) {
        var a = this.arc, self = this;
        PFSave.result(res.won);
        if (res.won) {
            a.score = res.score;
            a.i++;
            if (a.i >= a.ladder.length) {
                PFSave.cleared(a.p1, a.score);
                this._swap(new PFEnding(a.p1, a.score, function () {
                    self._ad('arcade_clear', function () { self.toTitle(); });
                }));
                return;
            }
            if (a.i % PFAds.EVERY === 0) this._ad('match_clear', function () { self._arcNext(); });
            else this._arcNext();
            return;
        }
        if (res.score > PFSave.get().best) { PFSave.get().best = res.score; PFSave.flush(); }
        this._swap(new PFContinue(a.p1, function (yes) {
            if (!yes) { self._ad('game_over', function () { self.toTitle(); }); return; }
            a.cont++;
            a.score = 0;
            self._arcNext();
        }));
    },

    // ------------------------------------------------------------ VERSUS / TRAINING
    startVersus: function (p1, p2) {
        var self = this, lv = [0.25, 0.55, 0.85][PFSave.get().diff];
        this._swap(new PFVersus(p1, p2, PFData.STAGES[PFData.char(p2).stage].name, function () {
            self._swap(new PFFight({
                mode: 'versus', p1: p1, p2: p2, lv: lv,
                onEnd: function (res) {
                    PFSave.result(res.won);
                    self._vsN = (self._vsN || 0) + 1;
                    self._swap(new PFResult(res, p1, p2, function (act) {
                        var go = function () {
                            if (act === 'rematch') self.startVersus(p1, p2);
                            else if (act === 'select') self.toSelect('versus');
                            else self.toTitle();
                        };
                        if (self._vsN % PFAds.EVERY === 0) self._ad('versus_end', go); else go();
                    }));
                },
                onQuit: function () { self._quit(); },
                onRestart: function () { self.startVersus(p1, p2); }
            }));
        }));
    },

    startTraining: function (p1, p2) {
        var self = this;
        this._swap(new PFFight({
            mode: 'training', p1: p1, p2: p2, stage: 'okinawa',
            onQuit: function () { self._quit(); },
            onRestart: function () { self.startTraining(p1, p2); }
        }));
    },

    exitGame: function () {
        PFSave.flush();
        PFSound.stopAll();
        GameUtils.backToMainScene();
    }
});
