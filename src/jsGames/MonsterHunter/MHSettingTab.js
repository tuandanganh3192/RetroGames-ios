// FILE: src/jsGames/MonsterHunter/MHSettingTab.js
/**
 * MHSettingTab — tab SETTINGS (SettingTabManager gốc): Sound (bật/tắt cả nhạc lẫn tiếng như nút nhạc trong
 * pause), Notification (chỉ lưu lựa chọn). Anh chốt 09/10: bỏ Sign in và T.O.S. Góp ý anh 06/11 (MONSTER HUNTER): khung
 * nhỏ gọn theo mockup Codex (mc-reskin-art/gen/fb0611/set_mock), BỎ dòng version + nút Privacy, hai nút to:
 *   MORE GAMES (hổ phách) — về danh sách game của app (MHController.exitGame, như Yes ở thoại thoát);
 *   VISIT US (ngọc, dựng lại từ nút Privacy) — trang Play Store của CHÍNH app đang chạy (gói lấy từ Android).
 * Cheat gói test (MH_CHEAT_PKGS) KHÔNG còn nằm ở tab này: gom vào một popup CHEAT (MHSettingTab.cheatPopup), mở từ nút
 * CHEAT cạnh nút BACK ở sảnh tab BATTLE (MHLobby._buildCheat).
 */
// Nút cheat cho anh test (10/10): CHỈ hiện ở gói test. Chuỗi gói lấy từ NativeUtils.getPackageNameJS (nướng cứng trong JS,
// như GameList ẩn ô "(test)"), nên bản app khác không bao giờ thấy dù dùng chung phần game trên CDN.
var MH_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var MH_CHEAT_GEMS = 10000;
var MH_CHEAT_HATCH_S = 10;      // cheat "HATCH IN 10s": trứng đang ấp nở sau ngần này giây
var MHSettingTab = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    var c = MHLayout.find(node, 'Container'), self = this, sc = lobby.scope;
    this.sound = MHLayout.find(c, 'SoundBtn');
    this.noti = MHLayout.find(c, 'NotiBtn');
    sc.on(this.sound, function () {
        var on = !MHProfile.sound();
        MHProfile.setSound(on);
        MHProfile.setMusic(on);
        if (on) MHSound.music('lobby'); else MHSound.stopMusic();
        self.refresh();
    });
    sc.on(this.noti, function () {
        var d = MHProfile.data();
        d.noti = d.noti === false;
        MHProfile.save();
        self.refresh();
    });
    ['SignInBtn', 'TOS', 'versionText'].forEach(function (n) { var b = MHLayout.find(c, n); if (b) b.setVisible(false); });
    // App "một game" trên iOS: không được rời game -> ẩn MORE GAMES, không gắn chạm (Scope.hit bỏ node ẩn) (anh 11/12).
    var more = MHLayout.find(c, 'moreGameBtn');
    if (!MHSettingTab.canLeave()) { if (more) more.setVisible(false); }
    else sc.on(more, function () {
        MHSound.click();
        lobby.scene.exitGame();
    });
    sc.on(MHLayout.find(c, 'pivacy'), function () {
        MHSound.click();
        MHSettingTab.openStore();
    });
    this.refresh();
};
MHSettingTab.cheatOn = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return MH_CHEAT_PKGS.indexOf(pkg) >= 0;
};
/** false = app "một game" trên iOS: ẩn mọi nút về danh sách game (MORE GAMES, mũi tên góc trái trên sảnh) (anh 11/12). */
MHSettingTab.canLeave = function () {
    return !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
};
MHSettingTab.prototype = {
    refresh: function () {
        MHBattlePopups.setSprite(this.sound, MHProfile.sound() ? 'btn_sound_on' : 'btn_sound_off');
        MHBattlePopups.setSprite(this.noti, MHProfile.data().noti === false ? 'noti_off' : 'noti_on');
    },
    onFocus: function () { this.refresh(); },
    /** Wow 05/11 (MH_FX): vào tab thì khung bung nhẹ, icon bánh răng + các nút (cả nút cheat gói test) bung so le. */
    wow: function () {
        var F = MH_FX, L = MHLayout, c = MHLayout.find(this.node, 'Container'), list = [];
        L.popIn(MHLayout.find(this.node, 'bg'), 0, { from: 0.9, over: 1.02 });
        L.popIn(MHLayout.find(this.node, 'bg/innerBg/setting'), F.tab0, { from: 0.3 });
        ['SoundBtn', 'NotiBtn', 'moreGameBtn', 'pivacy'].forEach(function (n) { list.push(MHLayout.find(c, n)); });
        L.stagger(list, F.tab0 + 0.03, Math.min(F.tabStep, (F.tapMax - F.tab0 - 0.03) / Math.max(1, list.length)));
    }
};
/** Trang Play Store của app đang chạy (Play Store bắt link play.google.com, máy không có thì mở trình duyệt). */
MHSettingTab.openStore = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageName ? NativeUtils.getPackageName() : '';
    if (pkg) cc.sys.openURL('https://play.google.com/store/apps/details?id=' + pkg);
};

// ------------------------------------------------------------------ popup CHEAT (gói test)
/**
 * Góp ý anh 06/11 "Phần cheat cho vào 1 popup, đặt button cheat ở sảnh tab battle, cạnh btn Back về menu, thêm cheat unlock
 * all đảo, breed trứng nhanh": chỉ gói test (MHSettingTab.cheatOn), mở từ nút CHEAT của MHLobby._buildCheat. Khung đá
 * mc_panel + tiêu đề, 6 nút hổ phách 2 cột (chữ trắng viền tối) + CLOSE ngọc; chạm nền tối / phím back cũng đóng. Tầng 1:
 * thanh gem sảnh vẫn sáng trên lớp tối nên thấy ngay số gem cộng. Popup con (quà ngày, thoại RESET) mở tầng 2, nằm trên.
 */
MHSettingTab.CHEAT_BTN = [380, 112];
MHSettingTab._dailyN = 0;
MHSettingTab._cheatDef = function (labels) {
    var S2 = 'OfficialSpriteCollection2/', W = MHSettingTab.CHEAT_BTN[0], H = MHSettingTab.CHEAT_BTN[1];
    var PW = 860, PH = 790, kids = [], i;
    // đợt 4 (đo tieu_de.py: chữ cao hơn tâm mặt nút 3,6 px nút vàng / 4,6 px nút ngọc) -> hạ chữ về giữa mặt nút
    function txt(t, w, h, dy) {
        return { n: 'label', p: [0, dy], z: -0.1, box2: [w, h, 4], ui: 1,
                 tx: { t: t, f: 'LilitaOne-Regular SDF', fs: 44, al: 5, c: '#ffffffff', wrap: 1, ol: [0.2, '#2a1608ff'],
                       auto: [24, 44] } };
    }
    function btn(name, x, y, w, label, mint) {
        // mc_btn_mint lưu theo ss 1,5 (như nút RESUME của popup Pause), mc_btn_gold theo ss 1
        var d = { n: name, p: [x, y], z: -0.2, sl: S2 + (mint ? 'mc_btn_mint' : 'mc_btn_gold'), bd: [0.06, 0.06, 0.3, 0.3],
                  an: 4, dim: mint ? [w / 1.5, H / 1.5] : [w, H], btn: 'On' + name, box: [0, 0, w, H], tw: [0.9, 0.9, 0.1, 1],
                  c: [txt(label, w - 34, H - 22, mint ? -0.6 : 0.4)] };
        if (mint) d.ss = [1.5, 1.5];
        return d;
    }
    kids.push({ n: 'panel', z: 0, sl: S2 + 'mc_panel', bd: [0.085, 0.085, 0.085, 0.085], an: 4, dim: [PW, PH],
                btn: 'OnPanel', box: [0, 0, PW, PH] });
    kids.push({ n: 'title', p: [0, 300], z: -0.1, box2: [640, 90, 4], ui: 1,
                tx: { t: 'CHEAT (TEST ONLY)', f: 'LilitaOne-Regular SDF', fs: 60, al: 5, c: '#ffffffff', wrap: 1,
                      ol: [0.2, '#2a1608ff'], auto: [30, 60] } });
    for (i = 0; i < labels.length; i++) {
        kids.push(btn('Cheat' + i, (i % 2 ? 1 : -1) * (W / 2 + 12), 172 - Math.floor(i / 2) * (H + 26), W, labels[i], false));
    }
    kids.push(btn('Close', 0, -292, 360, 'CLOSE', true));
    return { n: 'MHCheatPopup', pb: ['dim', 'frame'], c: [
        { n: 'dim', z: 0.1, sp: 'OfficialSpriteCollection/whiteBackground', col: '#000000b4', ss: [1000, 1600],
          btn: 'OnDim', box: [0, 0, 4000, 6000] },
        { n: 'frame', z: -1, c: kids }
    ] };
};
MHSettingTab.cheatPopup = function (lb) {
    var labels = ['+' + MH_CHEAT_GEMS + ' <sprite=0>', 'ALL MONSTERS', 'ALL ZONES', 'HATCH IN ' + MH_CHEAT_HATCH_S + 's',
                  'DAILY 1..7', 'RESET PLAYER'];
    var p = new MHLayout.Popup(lb, MHSettingTab._cheatDef(labels), { layer: 1 });
    if (lb.pushPopup) lb.pushPopup(p);
    function close() { if (!p.closed) p.close(); }
    var acts = [
        function () {
            MHProfile.addGems(MH_CHEAT_GEMS);
            MHSound.play('sfx_buy_gem');
            lb.refreshTop();
        },
        function () {
            var n = MHProfile.cheatUnlockAll();
            MHSound.play('sfx_buy_confirm');
            lb.refreshTop();
            MHBattlePopups.toast(n ? 'Unlocked ' + n + ' monsters' : 'All monsters already unlocked');
        },
        // mở mọi khu (đảo): như mở khu bằng gem (MHLobbyPopups.zoneInfo START) nhưng tới khu cuối, không trừ gem
        function () {
            var all = MHData.cities.length, had = MHProfile.areaCount();
            MHSound.play('sfx_buy_confirm');
            if (had >= all) { MHBattlePopups.toast('All ' + all + ' zones already unlocked'); return; }
            MHProfile.setArea(all);
            MHChallenge.zoneUnlocked();
            var home = lb.tabs && lb.tabs[lb.HOME];
            if (home && home.refresh) home.refresh();
            MHBattlePopups.toast('Unlocked all ' + all + ' zones');
        },
        // trứng đang ấp (hoặc đang chờ trứng mới) nở sau MH_CHEAT_HATCH_S giây
        function () {
            var ok = lb.breed && lb.breed.model && lb.breed.model.cheatHatch(MH_CHEAT_HATCH_S);
            MHSound.play('sfx_buy_confirm');
            MHBattlePopups.toast(ok ? 'Egg hatches in ' + MH_CHEAT_HATCH_S + 's' : 'Egg is ready - open the BREED tab');
        },
        // mở quà ngày 1 -> 7 lần lượt (soát popup Daily theo mockup gen/m3/m3_daily mà không chờ sang ngày)
        function () {
            MHSettingTab._dailyN = MHSettingTab._dailyN % 7 + 1;
            MHRewardBall.open(lb, MHRules.dailyRewards(MHSettingTab._dailyN, MHProfile.areaCount(), Math.random),
                              { layer: 2, daily: MHSettingTab._dailyN });
        },
        // xoá hồ sơ, dựng lại scene từ đầu (soát màn chọn partner + quà ngày 1 như người chơi mới)
        function () {
            MHBattlePopups.dialog(lb, { text: 'Reset all Monster Hunter progress (test only)?', ok: 'RESET', cancel: 'NO',
                                        layer: 2,
                                        onOk: function () {
                                            MHProfile.reset();
                                            cc.director.runScene(new MonsterHunterGameScene());
                                        } });
        }
    ];
    var map = { OnDim: close, OnPanel: function () {}, OnClose: function () { MHSound.click(); close(); } };
    for (var i = 0; i < acts.length; i++) {
        (function (fn) { map['OnCheat' + i] = function () { if (!p.closed) fn(); }; })(acts[i]);
    }
    p.bind(map);
    p.onBack = close;
    // wow: tiêu đề bung, các nút bung so le, CLOSE vào sau cùng
    // (nút dựng trong code, không có trong MHLayoutData: lấy con trực tiếp của khối, không find theo đường dẫn)
    var F = MH_FX, L = MHLayout, fr = p.content, list = [];
    L.popIn(fr.getChildByName('title'), F.body0 - 0.04, { from: 0.4 });
    for (var k = 0; k < acts.length; k++) list.push(fr.getChildByName('Cheat' + k));
    list.push(fr.getChildByName('Close'));
    L.stagger(list, F.body0, 0.035, { from: 0.4 });
    return p;
};
