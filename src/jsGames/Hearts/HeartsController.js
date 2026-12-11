/**
 * Hearts — HeartsController.js — cua vao canh choi.
 *
 * Khung man: NGANG 800x500, cc.ResolutionPolicy.FIXED_HEIGHT. Khong dat o day —
 * GUIs.js da dat san truoc khi chay scene, dua vao co `portrait` cua muc trong
 * GameList. Dat lai lan nua trong nay la hai cho cung quyet mot thu, va cho nao
 * chay sau thi thang — kieu loi chi lo ra tren may that.
 *
 * Ten `HeartsGameScene` la KHOA NOI VOI PORTAL (GameList tro toi dung chuoi
 * nay, va GUIs._runJSScene co mot `case` mang dung chuoi nay). Doi ten bien la
 * cham vao o game xong man den, khong log gi. Cai `switch` trong GUIs KHONG co
 * nhanh `default`, nen thieu `case` thi cham vao o game khong co GI xay ra —
 * khong loi, khong log, khong man den de ma doan.
 *
 * Mo SANH truoc roi moi vao ban, cung loi voi Gin Rummy / Spades / Stack / Onet.
 *
 * Ve sanh thi DUNG LAI sanh tu dau chu khong giu san mot the hien cu: coin vua
 * thang va so van vua choi phai hien dung ngay khi quay ra, ma sanh doc may con
 * so do dung mot lan luc dung. Voi Hearts con them hai ly do: nut CONTINUE co
 * hien hay khong phu thuoc ban luu (vua doi ngay trong van vua roi), va moc diem
 * ket tran co the vua doi.
 *
 * ── DOI LOP CON, TUYET DOI KHONG removeAllChildren() (#248) ──────────────
 *
 * Camera mac dinh cua cc.Scene la mot DUA CON cua chinh scene. Quet sach con la
 * quet luon camera, ma Scene::render duyet cay node theo camera: het camera thi
 * may xoa nen xong bo qua ca cay. Man den thui trong khi node van du, van
 * visible, update van chay, log van ra deu — dung con benh da ngon gan mot ngay
 * o 2048 va da duoc va o Brick Quest, Stack, Gin Rummy, Spades.
 */

var HeartsGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        // Nap atlas bo bai NGAY, khong doi luc dung la dau tien: sanh co quat bai
        // trang tri nen no can atlas, va nap o day thi cu cham PLAY khong phai
        // ganh them mot lan giai nen 2048x1024.
        CardAssets.preload();
        TonkUi.preload();          // vo Tongits Go (14/09)
        // 04/11: ao GRAND OCEAN LINER (mat bai, lung, 5 ban, avatar, popup, am thanh) chi song trong scene Hearts.
        // Lap SAU preload: anh hln_* nap luoi khi dung, khong don het vao VRAM luc mo scene.
        if (typeof HeartsLiner !== 'undefined') HeartsLiner.install();
        this._swap(new HeartsLobby(this));
    },

    /** Thay lop con dang treo. Chi go DUNG no, camera cua scene khong bi dung. */
    _swap: function (node) {
        var old = this._content;
        // Gan lop moi TRUOC roi moi go lop cu: cung mot khung hinh nen mat khong
        // bat duoc, nhung cay node khong co luc nao rong — lo ctor lop moi nem
        // ngoai le thi man hinh van con lop cu chu khong den.
        this._content = node;
        this.addChild(node);
        if (old && old.getParent()) old.removeFromParent(true);
    },

    /**
     * Sanh -> ban choi.
     *
     * `resume` do SANH quyet chu khong de ban tu do ban luu: sanh vua hien nut
     * CONTINUE hay NEW MATCH va nguoi choi vua bam dung mot trong hai, nen ban
     * phai lam dung cai vua bam. De ban tu do la mo duong cho nut NEW MATCH mo ra
     * mot tran cu.
     *
     * Do kho cung truyen thang xuong, cung ly do: nut DE/THUONG/KHO dang sang o
     * sanh phai la do kho cua tran sap choi.
     */
    startGame: function (levelIdx, resume) {
        this._swap(new HeartsTable(this, levelIdx, !!resume));
    },

    /** Ban choi -> sanh. Xem ghi chu dau file ve viec dung lai chu khong dung lai. */
    backToLobby: function () {
        this._swap(new HeartsLobby(this));
    },

    onExit: function () {
        // Ho so chi ghi khi ban. Roi scene ma chua flush la mat coin vua thang cua
        // van cuoi — CardProfile.js dan flush o onExit cua MOI scene game bai.
        CardProfile.flush();
        TonkUi.unload();
        if (typeof HeartsLiner !== 'undefined') HeartsLiner.uninstall();
        this._super();
    }
});
