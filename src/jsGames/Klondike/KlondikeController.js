/**
 * Klondike — KlondikeController.js — cảnh và đường đi giữa sảnh với bàn chơi.
 *
 * `GUIs._runJSScene` dựng `KlondikeGameScene` rồi `cc.director.runScene`. Tên
 * lớp này phải khớp `case` trong GUIs.js và trường `scene` trong
 * cdn-parts.json — đó là khoá nối duy nhất giữa ô game và phần CDN. Thiếu case
 * là ô game bấm không lên gì mà không có một dòng lỗi nào (đã ship hai lần:
 * #398 Minesweeper, #516 King Match).
 *
 * KHÔNG đặt độ phân giải thiết kế ở đây. GUIs.js đã đặt theo cờ `portrait`
 * trong GameList TRƯỚC khi cảnh chạy; đặt lần nữa ở đây là hai chỗ cùng sở hữu
 * một thứ, và cái ghi sau thắng — lệch này chỉ lộ trên máy thật.
 */

var KlondikeGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        CardAssets.preload();
        // 06/11 (reskin KLONDIKE GOLD RUSH): theme doi mat / lung bai, ten + gia + anh 8 lung / 5 ban, nen ban - SAU
        // preload (atlas CardKit da nap, theme chi ghi de ham doc khung) va TRUOC khi dung sanh. Ban live khong co file
        // KlondikeGold.js -> bo qua, game y nhu cu.
        if (typeof KlondikeGold !== 'undefined') KlondikeGold.install();
        this._swap(new KlondikeLobby(this));
    },

    /**
     * Đổi màn: THÊM cái mới TRƯỚC, gỡ cái cũ SAU.
     *
     * Không `removeAllChildren()` trên scene: nó quét luôn camera mặc định, cây
     * node còn nguyên nhưng không có gì được vẽ — đúng vụ màn đen của 2048
     * (memory scene-camera-removeallchildren). Và không `runScene`, vì mỗi lần
     * runScene là dựng lại cả cảnh cho một việc chỉ là đổi lớp con.
     */
    _swap: function (node) {
        var old = this._content;
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Vào ván. `cfg` không mang `seed` thì tự bốc trong ngăn hạt giống.
     *
     * Bốc ở ĐÂY chứ không ở sảnh, vì nút NEW DEAL trong bàn chơi cũng đi qua
     * đường này. Để sảnh bốc thì NEW DEAL phải chia lại đúng bộ bài vừa thua —
     * chơi lại y hệt ván cũ là lỗi khó chịu nhất mà cũng khó thấy nhất, vì nó
     * chỉ lộ khi người chơi nhớ mặt bài.
     */
    startGame: function (cfg) {
        cfg = cfg || {};
        if (!cfg.seed) cfg.seed = KlondikeGameScene.pickSeed(cfg.drawCount, cfg.difficulty);
        this._swap(new KlondikeBoard(this, cfg));
    },

    backToLobby: function () {
        this._swap(new KlondikeLobby(this));
    },

    onExit: function () {
        CardProfile.flush();
        // tra lai do dung chung (gia / ten / anh lung + ban, mat bai) cho 8 game ngang + TriPeaks
        if (typeof KlondikeGold !== 'undefined') KlondikeGold.uninstall();
        this._super();
    }
});

/**
 * Một hạt giống trong ngăn (chia 1|3) x (dễ|vừa|khó).
 *
 * Ngăn do tools/klondike-solver.js chấm bằng máy giải chạy THẬT trên từng bộ
 * bài, không phải đoán theo mặt bài. Ngăn rỗng — bản CDN cũ chưa có
 * KlondikeSeeds.js — thì chia bừa: ván không được chấm độ khó, nhưng nút PLAY
 * vẫn phải lên bàn.
 */
KlondikeGameScene.pickSeed = function (drawCount, difficulty) {
    var clock = (new Date().getTime() & 0x7fffffff) || 1;
    var table = (typeof KlondikeSeeds !== 'undefined') ? KlondikeSeeds : null;
    var bin = table && (table['draw' + (drawCount === 3 ? 3 : 1)] || {})[difficulty || 'medium'];
    if (!bin || !bin.length) return clock;
    // CardRng chứ không Math.random: luật chung của tầng luật (00-TONG-QUAN
    // §193) là không có Math.random ở đâu cả — có một chỗ là sẽ có chỗ thứ hai,
    // và chỗ thứ hai sẽ nằm trong State, nơi tool giải phải tái lập được.
    return bin[new CardRng(clock).int(bin.length)];
};
