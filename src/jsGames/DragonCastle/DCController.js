// FILE: src/jsGames/DragonCastle/DCController.js
/**
 * Scene Bomb Knight: Dragon Castle (portal goi `new DragonCastleGameScene()` trong GUIs._runJSScene; khung NGANG 800x500
 * FIXED_HEIGHT do runJSGameScene dat - ban doc nhung choi ngang nhu Super Pipo Run). Logic = DCSim (dich tu ban 3D).
 * Luong: tieu de -> (NEW GAME) phim mo dau -> ban do Round 1 -> man choi ... -> ban do giua cac Round -> phim ket.
 * Doi man hinh bang cach thay dung MOT lop con (_swap) - khong removeAllChildren() len scene (mat camera, man den).
 * Phim back bat o onKeyReleased (onKeyPressed khong nhan back cua Android) roi chuyen cho lop dang treo.
 */
var DragonCastleGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        var self = this;
        DCSave.load();
        DCArt.preload();
        DCSound.init();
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
        DCSave.flush();
        DCSound.stopAll();
        DCArt.unload();
        this._super();
    },

    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    toTitle: function () {
        this._swap(new DCTitle(this));
    },

    startGame: function (fresh) {
        var self = this, p = DCSave.get(), camp;
        if (!fresh && p.resume && p.resume.stageId) {
            var r = p.resume;
            camp = DCSim.campaign.createCampaign(r.stageId, r.loadout);
            camp.lives = r.lives || camp.lives;
            camp.score = r.score || 0;
            camp.deaths = r.deaths || 0;
            camp.startStageId = r.startStageId || r.stageId;
            // so lan CONTINUE con lai di theo ban luu (thoat ra vao lai khong duoc hoi lai 3 lan); ban luu cu chua co thi giu mac dinh
            if (typeof r.continues === 'number' && r.continues >= 0) camp.continuesLeft = r.continues;
            var round = +String(r.stageId).split('-')[0];
            this.showMap(round, function () { self._play(camp); }, round);
            return;
        }
        p.runs = (p.runs || 0) + 1;
        DCSave.flush();
        camp = DCSim.campaign.createCampaign('1-1');
        this._swap(new DCStory('intro', function () {
            p.intro = true;
            DCSave.flush();
            self.showMap(1, function () { self._play(camp); }, 1);
        }));
    },

    /** Cheat (goi test): vao thang man stageId, do mang theo loadout (mac dinh do khoi dau), khong qua ban do. */
    startAt: function (stageId, loadout) {
        DCSound.pauseMusic(false);
        this._play(DCSim.campaign.createCampaign(stageId, loadout || undefined));
    },

    _play: function (camp) {
        this._swap(new DCPlay(this, camp));
    },

    /** Ban do: toRound = Round sap choi; fromRound mac dinh = Round truoc do. */
    showMap: function (toRound, done, fromRound) {
        var play = this._content instanceof DCPlay ? this._content : null;
        var self = this;
        var from = fromRound || Math.max(1, toRound - 1);
        var map = new DCMap(from, toRound, function () {
            if (play) {
                self._content = play;
                play.setVisible(true);
                map.removeFromParent(true);
            }
            done();
        });
        if (play) {
            // giu man choi (chien dich) song duoi ban do, chi an di
            play.setVisible(false);
            this.addChild(map, 10);
            this._content = map;
        } else this._swap(map);
    },

    showEnding: function (score) {
        var self = this;
        this._swap(new DCStory('ending', function () { self.toTitle(); }, score));
    },

    exitGame: function () {
        DCSave.flush();
        DCSound.stopAll();
        GameUtils.backToMainScene();
    }
});
