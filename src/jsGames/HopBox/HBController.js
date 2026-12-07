// FILE: src/jsGames/HopBox/HBController.js
/**
 * Scene Chick Carton (tên mã HopBox; portal gọi `new HopBoxGameScene()` trong GUIs._runJSScene, xoay dọc vì GameList khai
 * portrait). Sảnh (HBLobby) -> màn (HBBoard) -> luồng sau thắng (HBFlow + HBPopups) -> màn kế / sảnh.
 * Đổi màn hình bằng cách thay đúng MỘT lớp con (_swap) — không removeAllChildren() lên scene (mất camera, màn đen).
 * Phím back bắt ở onKeyReleased (onKeyPressed không nhận back của Android) rồi chuyển cho lớp đang treo.
 */
var HopBoxGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        HBSave.load();
        HBMeta.touchDay(HBSave.get(), HBSave.now());
        HBSave.flush();
        HBAds.loadCfg();
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                var c = self._content;
                if (typeof HBCheat !== 'undefined' && HBCheat.key(code, c)) return;   // gói test: phím DPAD thắng / bot
                if (code !== cc.KEY.back && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (c && c.onBack) c.onBack();
            }
        }), this);
        var P = HBSave.get();
        // người mới (chưa thắng màn nào): vào thẳng màn 1 như gốc (sảnh mở sau màn đầu)
        if (P.level <= 1 && !P.wins) this.startLevel(1);
        else this.toLobby();
    },

    onExit: function () {
        HBSave.flush();
        HBSound.stopAll();
        HBArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
        HBFx.reset();
    },

    toLobby: function () { this._swap(new HBLobby(this)); },

    // ---- Journey "Lantern Trail" (cụm 2): bản đồ HBJUi.Map (popup giới thiệu tự hiện lần đầu của đợt); nút n -> bàn Journey
    toJourney: function () { this._swap(new HBJUi.Map(this)); },
    startJourney: function (n) {
        var P = HBSave.get(), st0 = P.jr ? P.jr.start : 0;
        // đợt vừa hết (bấm LEVEL N+1 / chơi lại sau giờ kết thúc): sang đợt mới -> về bản đồ đợt mới, không chơi nút n của đợt
        // mới (đang khoá) - test jtime C9
        HBJMeta.ensure(P, HBSave.now());
        if (st0 && P.jr.start !== st0) { HBSave.flush(); this.toJourney(); return; }
        var nd = HBJMeta.node(n, P);
        if (!nd) { this.toJourney(); return; }
        HBJMeta.onStart(P, n);
        this.startLevel(nd.main, { theme: 'journey', jn: n, lv: nd.lv, time: nd.time, stars: nd.stars });
    },

    /** level = số màn người chơi thấy; o: {slide: trượt từ phải (sau thắng không có trang thưởng)}. */
    startLevel: function (level, o) {
        var P = HBSave.get();
        P.plays = (P.plays | 0) + 1;
        HBSave.flush();
        var b = new HBBoard(this, Math.max(1, level | 0), o || {});
        if (typeof HBCheat !== 'undefined') HBCheat.gameButton(b);
        this._swap(b);
    },

    /**
     * Màn thử "Try It Early" (FutureMechUILogic, nhóm 2 = không QC trước khi chơi): offer = HBMeta.trialOffer(L) {k, S, levels,
     * left}; chơi json S rồi S + 1, không thưởng / streak / tiến độ; xong -> interstitial (nếu tới hạn) -> Trial Complete -> LEVEL N.
     * opt màn thử: {trial: k (phần tử), trialStep 0 | 1, trialFrom: L, trialLeft, trialS}.
     */
    startTrial: function (offer, from) {
        var P = HBSave.get();
        P.trial.n = (P.trial.n | 0) + 1;
        P.seen['trial_' + offer.k] = 1;          // đã thử phần tử này -> không mời lại (gốc ảnh 55 -> 66..75, QA #7)
        HBSave.flush();
        this.startLevel(offer.levels[0], { trial: offer.k, trialStep: 0, trialFrom: from | 0, trialLeft: offer.left | 0, trialS: offer.S });
    },

    /** Bàn gọi khi thắng màn thử (HBBoard._win với opt.trial). */
    afterTrial: function (board) {
        var self = this, o = board.opt || {}, P = HBSave.get();
        // màn thử thứ 2 = json S + 1 (Barricade: 450 rồi 451 - gói 451_550 có màn thử thứ 2, lv.trial); bộ màn chưa có json đó
        // (S + 1 vượt bộ, indexFor sẽ quay vòng về màn 101 không có phần tử) -> chỉ chơi json S rồi Trial Complete
        if ((o.trialStep | 0) === 0 && HBLevels.count() >= (o.trialS | 0) + 1) {
            var next = {}, k;
            for (k in o) if (o.hasOwnProperty(k)) next[k] = o[k];
            next.trialStep = 1;
            delete next.slide; delete next.fromWin;
            board.runAction(cc.sequence(cc.delayTime(0.5), cc.callFunc(function () { self.startLevel((o.trialS | 0) + 1, next); })));
            return;
        }
        var show = function () { if (typeof HBPopMeta !== 'undefined') HBPopMeta.trialComplete(board, null); else self.startLevel(P.level); };
        board.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
            if (HBAds.interDue(P.level)) HBAds.showInter(show);
            else show();
        })));
    },

    exitGame: function () {
        HBSave.flush();
        HBSound.stopAll();
        HBAds.hideBanner();
        if (typeof GameUtils !== 'undefined' && GameUtils.backToMainScene) GameUtils.backToMainScene();
    }
});
