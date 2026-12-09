/**
 * Tonk - TonkController.js - cua vao canh choi.
 *
 * Khung man: NGANG 800x500, cc.ResolutionPolicy.FIXED_HEIGHT. Khong dat o day -
 * GUIs.js da dat san truoc khi chay scene, dua vao co `portrait` cua muc trong
 * GameList (Tonk khong co co do, tuc la ngang). Dat lai lan nua trong nay la hai
 * cho cung quyet mot thu, va cho nao chay sau thi thang - kieu loi chi lo ra tren
 * may that.
 *
 * Ten `TonkGameScene` la KHOA NOI VOI PORTAL: chuoi nay phai giong y het o BA
 * cho - `scene` cua muc trong cdn-parts.json, truong `scene` cua muc trong
 * GameList.js, va mot `case` trong GUIs.js._runJSScene. Lech mot chu la cham vao
 * o game xong man den, khong log gi.
 *
 * Mo SANH truoc roi moi vao ban, cung loi voi Gin Rummy / Stack / Onet: sanh la
 * noi xem vi, diem danh, mua luot xem bai, chon do kho, muc cuoc, so nguoi va
 * bang luat bien the; bam PLAY moi hoan sang TonkTable.
 *
 * -- DOI LOP CON, TUYET DOI KHONG removeAllChildren() (#248) ----------------
 *
 * Camera mac dinh cua cc.Scene la mot DUA CON cua chinh scene. Quet sach con la
 * quet luon camera, ma Scene::render duyet cay node theo camera: het camera thi
 * may xoa nen xong bo qua ca cay. Man den thui trong khi node van du, van
 * visible, update van chay, log van ra deu - dung con benh da ngon gan mot ngay
 * o 2048 va da duoc va o Brick Quest va Stack.
 *
 * Nho dung lop con dang treo roi go minh no thi camera khong bao gio bi dung.
 */

var TonkGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nap atlas bo bai NGAY, khong doi luc dung la dau tien: sanh co quat bai
        // trang tri nen no can atlas, va nap o day thi cu cham PLAY khong phai
        // ganh them mot lan giai nen 2048x1024.
        CardAssets.preload();
        // Bo art Tongits Go (res/Tonk): nap MOT lan o day cho ca sanh lan ban.
        TonkUi.preload();
        // 03/11: ao HARLEM NIGHTS (mat bai, lung, 5 ban, avatar, popup) chi song trong scene Tonk.
        // Lap SAU preload: anh th_* nap luoi khi dung, khong don het vao VRAM luc mo scene.
        TonkHarlem.install();
        cc.log('TONK: scene mo, do kho luu = ' + CardProfile.botLevel('tonk'));
        this._swap(new TonkLobby(this));
    },

    /** Thay lop con dang treo. Chi go DUNG no, camera cua scene khong bi dung. */
    _swap: function (node) {
        var old = this._content;
        // Nap lop moi TRUOC roi moi go lop cu: cung mot khung hinh nen mat khong
        // bat duoc, nhung cay node khong co luc nao rong - lo ctor lop moi nem
        // ngoai le thi man hinh van con lop cu chu khong den.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Sanh -> ban choi.
     *
     * `opts` = { level, stake, nPlayers, rules }. Truyen THANG tu sanh xuong chu
     * khong de ban tu doc CardProfile lai: nguoi choi vua bam may nut do va dang
     * nhin chung sang, nen con so o ban phai la dung con so do. Sanh co ghi vao
     * ho so roi, nhung doc lai la mo them mot duong cho hai ben lech nhau.
     */
    startGame: function (opts) {
        this._swap(new TonkTable(this, opts || {}));
    },

    /** Ban choi -> sanh. Xem ghi chu dau file ve viec dung lai chu khong dung lai. */
    backToLobby: function () {
        this._swap(new TonkLobby(this));
    },

    onExit: function () {
        // Ho so chi ghi khi ban. Roi scene ma chua flush la mat coin vua thang cua
        // van cuoi - CardProfile.js dan flush o onExit cua MOI scene game bai.
        CardProfile.flush();
        // Hai nen 1600x800 + ~45 sprite: tra VRAM khi roi Tonk, khong de lai
        // cho game ke tiep (cung ly do voi CardAssets.unload).
        TonkUi.unload();
        TonkHarlem.uninstall();
        this._super();
    }
});
