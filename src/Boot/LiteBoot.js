/**
 * Bản iOS LITE (nhánh ios-lite-no-games, 09/12/2026, anh: "bản ios không games ... chỉ giữ lại phần từ loading >
 * thư viện import game, loading cũng ko request remote config gì, hoàn toàn offline").
 *
 * Màn loading ngắn rồi vào thẳng Thư viện (IOSLibraryUI). Không remote config (cấu hình cố định: LiteConfig.js), không
 * CDN. Có quảng cáo + gói Premium + analytics + thông báo giữ chân (anh 09/12). Ảnh dùng lại kit thư viện (res/ios_lib): nền lưới, nhân vật
 * tay cầm (hero_all = hình to chip ALL), chữ RETRO LIBRARY (bản base; app mới thay ảnh chữ) — vào thư viện không đổi phong cách.
 */
var LiteBoot = cc.Layer.extend({
    ctor: function () {
        this._super();
        this.setCascadeOpacityEnabled(true);
        var W = cc.winSize.width, H = cc.winSize.height, F = RGL.frame(RGL.FR.LIB);
        RGL.background(this);

        var hero = RGL.sprite("hero_all"), hs = hero.getContentSize();
        hero.setScale(Math.min(W * 0.46 / hs.width, H * 0.3 / hs.height));
        hero.setPosition(W / 2, H * 0.56);
        this.addChild(hero, 2);

        var title = RGL.fit("title_retro_library", W * 0.62, null);
        title.setPosition(W / 2, H * 0.56 - hero.getBoundingBox().height / 2 - F.s(36));
        this.addChild(title, 3);

        var note = RGL.text("LOADING", RGL.F.PIX, F.s(11) / RGL.CAP[RGL.F.PIX], RGL.C.WHITE, { ax: 0 });
        note.setPosition(W / 2 - note._w / 2, F.b(860));      // neo trái: chấm chạy không làm chữ nhảy
        this.addChild(note, 3);
        var dots = 0;
        note.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            dots = (dots + 1) % 4;
            note._lbl.setString("LOADING" + ["", ".", "..", "..."][dots]);
        }))));

        hero.setOpacity(0);
        hero.runAction(cc.spawn(cc.fadeIn(0.35), cc.sequence(cc.moveBy(0, 0, -F.s(14)), cc.moveBy(0.35, 0, F.s(14)).easing(cc.easeBackOut()))));
        LiteBoot.services();
        this.scheduleOnce(this._enter.bind(this), LiteBoot.TIME);
    },

    _enter: function () {
        var self = this;
        IOSLibraryUI.open();
        // Báo native JS đã sẵn sàng: Thư viện xả sự kiện giữ lại (tệp "Open In" / AirDrop lúc app còn tắt).
        NativeUtils.onBootComplete();
        this.runAction(cc.sequence(cc.fadeOut(0.25), cc.callFunc(function () { self.removeFromParent(); })));
    }
});
LiteBoot.TIME = 1.2;

/** Quảng cáo (MyGameAds -> AdsIOS: hỏi ATT rồi init LevelPlay) + Premium (IOSPremiumUI) bằng cấu hình cố định.
 *  Mỗi dịch vụ một try: một cái hỏng không kéo cái kia (như GuiSplash.bootServices bản đủ). */
LiteBoot.services = function () {
    var boot = [
        function () { Analytics.init(); },
        function () { MyGameAds.getInstance().init(); },
        function () { IOSPremiumUI.onConfig(); }
    ];
    for (var i = 0; i < boot.length; i++) {
        try { boot[i](); } catch (e) { cc.error("LiteBoot.services: dich vu thu " + i + " loi: " + e); }
    }
};
