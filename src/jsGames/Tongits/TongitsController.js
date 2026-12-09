/**
 * Tongits - TongitsController.js - cua vao canh choi.
 *
 * Khung man: NGANG 800x500, cc.ResolutionPolicy.FIXED_HEIGHT. KHONG dat o day -
 * GUIs.js da dat san truoc khi chay scene, dua vao co `portrait` cua muc trong
 * GameList (Tongits khong co co do, tuc la ngang). Dat lai lan nua trong nay la
 * hai cho cung quyet mot thu, va cho nao chay sau thi thang - kieu loi chi lo ra
 * tren may that.
 *
 * Ten `TongitsGameScene` la KHOA NOI VOI PORTAL: chuoi nay phai giong y het o BA
 * cho - `scene` cua muc trong cdn-parts.json, truong `scene` cua muc trong
 * GameList.js, va mot `case` trong GUIs.js._runJSScene. Lech mot chu la cham vao
 * o game xong man den, khong log gi.
 *
 * Mo SANH truoc roi moi vao ban, cung loi voi nam game bai da phat hanh: sanh la
 * noi xem vi, diem danh, mua luot xem bai, chon do kho va muc cuoc; bam PLAY moi
 * hoan sang TongitsTable.
 *
 * -- DOI LOP CON, TUYET DOI KHONG removeAllChildren() (#248) ------------------
 *
 * Camera mac dinh cua cc.Scene la mot DUA CON cua chinh scene. Quet sach con la
 * quet luon camera, ma Scene::render duyet cay node theo camera: het camera thi
 * may xoa nen xong bo qua ca cay. Man den thui trong khi node van du, van
 * visible, update van chay, log van ra deu - dung con benh da ngon gan mot ngay
 * o 2048 va da duoc va o Brick Quest va Stack.
 *
 * Nho dung lop con dang treo roi go minh no thi camera khong bao gio bi dung.
 */

var TongitsGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nap atlas bo bai NGAY, khong doi la dau tien: sanh co quat bai trang
        // tri nen no can atlas, va nap o day thi cu cham PLAY khong phai ganh
        // them mot lan giai nen 2048x1024.
        CardAssets.preload();
        // Bo art Tongits Go (res/Tonk) + art rieng Tongits (res/Tongits: man
        // FIGHT, huy hieu so la...): nap MOT lan o day cho ca sanh lan ban.
        TonkUi.addImages('res/Tongits/', TongitsTable.ART);
        TonkUi.preload();
        // 03/11: ao FIESTA GRANDE (mat bai, lung, 5 ban, avatar, popup, mau FIGHT) chi song trong scene Tongits.
        // Lap SAU addImages + preload: REMAP doi anh fight_* cua res/Tongits, anh tf_* nap luoi khi dung.
        if (typeof TongitsFiesta !== 'undefined') TongitsFiesta.install();
        cc.log('TONGITS: scene mo, do kho luu = ' + CardProfile.botLevel('tongits') +
               ', van do = ' + (TongitsTable.hasSave() ? 'co' : 'khong'));
        this._swap(new TongitsLobby(this));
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
     * `opts` = { level, stake, resume }. Truyen THANG tu sanh xuong chu khong de
     * ban tu doc CardProfile lai: nguoi choi vua bam may nut do va dang nhin
     * chung sang, nen con so o ban phai la dung con so do. Sanh co ghi vao ho so
     * roi, nhung doc lai la mo them mot duong cho hai ben lech nhau.
     *
     * `resume` = true thi TongitsTable tu doc ban luu; muc cuoc va do kho trong
     * ban luu THANG cai vua chon o sanh, vi van dang do da tinh tien theo muc cu.
     */
    startGame: function (opts) {
        this._swap(new TongitsTable(this, opts || {}));
    },

    /** Ban choi -> sanh. Xem ghi chu dau file ve viec dung lai chu khong dung lai. */
    backToLobby: function () {
        this._swap(new TongitsLobby(this));
    },

    onExit: function () {
        // Ho so chi ghi khi ban. Roi scene ma chua flush la mat coin vua thang
        // cua van cuoi - CardProfile.js dan flush o onExit cua MOI scene game bai.
        CardProfile.flush();
        // Tra VRAM cua bo art Tongits Go khi roi scene (nhu TonkController).
        TonkUi.unload();
        if (typeof TongitsFiesta !== 'undefined') TongitsFiesta.uninstall();
        this._super();
    }
});
