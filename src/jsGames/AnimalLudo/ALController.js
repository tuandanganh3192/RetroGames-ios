// FILE: src/jsGames/AnimalLudo/ALController.js
/**
 * Scene AnimalLudo — LUDO BEAST: CROWN CLASH (anh đặt 30/10, trước là tên tạm Animal Ludo; cờ cá ngựa đấu 3 boss trên 5 đảo),
 * bản dọc nhưng chơi NGANG 800x500
 * FIXED_HEIGHT như Street Knuckle: portal gọi `new AnimalLudoGameScene()` trong GUIs._runJSScene.
 * Luồng: tiêu đề -> bản đồ 5 đảo x 5 màn (ALMap; ANIMAL STABLE: mở khoá / nâng cấp / chọn thú) -> ván -> kết quả (sao,
 * thưởng xu, kim cương, mảnh) -> màn kế / đánh lại / chuồng thú / bản đồ.
 * Quảng cáo (ALAds) chỉ ở chỗ nghỉ: bấm nút ở bảng kết quả (mỗi ALAds.EVERY ván), QUIT trong tạm dừng; rewarded = x2 xu.
 * Đổi màn bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased rồi chuyển cho lớp đang treo (onBack).
 */
var AnimalLudoGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        ALSave.load();
        ALArt.preload();
        ALSound.init();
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
        ALSave.flush();
        ALSound.stopAll();
        ALArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    _ad: function (pos, go) {
        if (this._adBusy) return;
        this._adBusy = true;
        var self = this;
        ALAds.interstitial(pos, function () {
            self._adBusy = false;
            if (!self._gone) go();
        });
    },

    toTitle: function () { this._swap(new ALTitle(this)); },

    toStable: function () { this._swap(new ALStable(this)); },

    /** Bản đồ; fresh = chỉ số đảo vừa mở (ô màn đảo đó hiện dần + tên đảo). */
    toMap: function (fresh) { this._swap(new ALMap(this, fresh)); },

    startMatch: function (stage) {
        var self = this, p = ALSave.get(), a = p.animal, lv = p.lv[a] || 1;
        this._swap(new ALPlay({
            stage: stage, animal: a, lv: lv, streak: ALSave.failsOf(stage), dice: p.dice,
            onEnd: function (res) { self._end(res, a, lv); },
            onQuit: function () { self._ad('quit', function () { self.toTitle(); }); },
            onRestart: function () { self.startMatch(stage); }
        }));
    },

    _end: function (res, a, lv) {
        var self = this;
        var gain = ALSave.matchEnd(res.won, res.reward, res.stage, res.stars);
        this._n = (this._n || 0) + 1;
        this._swap(new ALResult(res, a, lv, gain, function (act) {
            var go = function () {
                if (act === 'next') self.startMatch(Math.min(ALData.STAGES, res.stage + 1));
                else if (act === 'island') self.toMap(ALData.island(gain.unlocked));
                else if (act === 'retry') self.startMatch(res.stage);
                else if (act === 'stable') self.toStable();
                else self.toMap();
            };
            if (self._n % ALAds.EVERY === 0) self._ad('match_end', go); else go();
        }));
    },

    exitGame: function () {
        ALSave.flush();
        ALSound.stopAll();
        GameUtils.backToMainScene();
    }
});
