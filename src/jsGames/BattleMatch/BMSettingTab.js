// FILE: src/jsGames/BattleMatch/BMSettingTab.js
/**
 * BMSettingTab — tab SETTINGS (tab 0, SettingTabManager gốc) trên bố cục gốc HorizontalScrollableArea/Container/
 * SettingLayout mà sảnh (BMLobby._buildTab) dựng sẵn rồi truyền node vào. Mã gốc decompiled/_global/SettingTabManager.c:
 *   Init 0x3B00E8             IS_MUTE (GameTools.IsMute) khác SoundManager.IsMuted thì Mute() cho khớp; UpdateSoundBtn;
 *                             lần đầu (isInited): versionText = "ver " + Application.version, UpdateNotiBtn(cờ 11),
 *                             signInBtn.SetActive(true), UpdateSigninBtn, nghe 3001 (OnStartFocusTab).
 *   OnSoundBtnClicked 0x3B0634   SoundManager.Mute() (đảo tắt tiếng CẢ nhạc lẫn tiếng), SetMute(IsMuted()) ghi IS_MUTE,
 *                             sprite btn_sound_off / btn_sound_on (cùng bộ OfficialSpriteCollection của nút).
 *   OnNotiBtnClicked 0x3B071C    b = cờ 11 (đang TẮT thông báo): b -> SetNotification (hẹn lại 3 thông báo), không ->
 *                             ClearNotification; UpdateNotiBtn(!b) (noti_off khi tắt, bộ OfficialSpriteCollection2);
 *                             GAMEFLAG đảo bit 0x800.
 *   OnSigninBtnClicked 0x3B0828  chưa đăng nhập GPGS -> SignIn(m__0 0x3B0A68: thành công thì tô trắng; THẤT BẠI KHÔNG LÀM
 *                             GÌ, không thoại — câu "Can't sign in. Please check your internet connection." chỉ có ở nút
 *                             leaderboard / achievement của tab Home, IMH3PartyServiceManager 0x2A1550 / 0x2A16D0);
 *                             đã đăng nhập -> SignOut rồi tô lại. UpdateSigninBtn 0x3B0504 / OnStartFocusTab 0x3B05FC
 *                             (3001 với tab 0): tk2dSprite.color trắng nếu đã đăng nhập, Color.red nếu chưa.
 *   OnMoreGameBtnClicked 0x3B093C / OnPrivacyBtnClicked 0x3B09A0 / OnTOSBtnclicked 0x3B0A04: Application.OpenURL
 *                             (play.google.com/store/apps/developer?id=vCubegame, vcubegame.wixsite.com/home/privacy,
 *                             vcubegame.wixsite.com/home/term-of-service).
 * Bấm nút không phát tiếng (nút gốc chỉ co theo tk2dUITweenItem, Scope lo).
 *
 * Clone:
 *   - Sound: BMProfile.setMute (IS_MUTE); BMSound đọc cờ mỗi lần phát. Tắt thì dừng nhạc + mọi tiếng đang kêu; bật lại thì
 *     BMSound.refreshMusic() phát lại bản nhạc đang chọn TỪ ĐẦU (SoundManager gốc chỉ tắt tiếng, bản nhạc vẫn chạy ngầm).
 *   - Notification: chỉ đảo cờ 11 + sprite (thông báo đẩy cục bộ đã bỏ theo spec 10/10).
 *   - Sign in: không có GPGS = luôn chưa đăng nhập: tô đỏ, bấm = SignIn thất bại = không gì xảy ra (như gốc mất mạng).
 *   - Link theo quyết định đã chốt ở Monster Catch (spec 10/10 áp lại): "More games" mở trang Play Store của CHÍNH app (gói
 *     hỏi Android, mỗi bản app một trang), Privacy mở GameUtils.PRIVACY_POLICY_URL; không mở trang nào của vCubegame —
 *     T.O.S (app không có trang điều khoản) chỉ ghi log.
 *   - Spec 10/10 ẩn Sign in, T.O.S, Notification (BMSettingTab.HIDDEN; ẩn trong BMLayout.quiet vì gốc không tắt nút nào nên
 *     không kêu OnDisable). Hàng còn nút ẩn thì dồn về giữa, giữ khoảng cách gốc của hàng (280 / 261 px). HIDDEN rỗng = đủ 6
 *     nút đúng chỗ gốc.
 *   - Version: "ver " + versionName gốc 1.1.0 (decoded/apktool.yml = Application.version của bản Android).
 *   - Gói test (BM_CHEAT_PKGS) có thêm hai nút cheat dưới khung: +BM_CHEAT_GEMS gem, mở khoá mọi quái.
 * Lỗi gốc đã sửa: không có.
 * Giao diện tab: {node, onFocus(), refresh()}.
 */
// Nút cheat cho anh test: CHỈ hiện ở gói test. Chuỗi gói lấy từ NativeUtils.getPackageNameJS (nướng cứng trong JS), nên bản
// app khác không bao giờ thấy dù dùng chung phần game trên CDN.
var BM_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var BM_CHEAT_GEMS = 10000;
var BMSettingTab = function (lobby, node) {
    this.lobby = lobby;
    this.node = node;
    var c = BMLayout.find(node, 'Container'), self = this;
    this.c = c;
    this.sound = BMLayout.find(c, 'SoundBtn');
    this.noti = BMLayout.find(c, 'NotiBtn');
    this.signIn = BMLayout.find(c, 'SignInBtn');
    this.cheats = [];
    // sprite đang hiện của hai nút bật / tắt (refresh chạy mỗi lần sảnh refreshTop: chỉ dựng lại khi đổi)
    this._spr = { sound: this.sound && this.sound._def.sp, noti: this.noti && this.noti._def.sp };
    // tên hàm onClick gốc của từng nút (tk2dUIItem.SendMessageOnClickMethodName)
    lobby.scope.bind(c, {
        OnSoundBtnClicked: function () { self.onSound(); },
        OnNotiBtnClicked: function () { self.onNoti(); },
        OnSigninBtnClicked: function () { self.onSignIn(); },
        OnMoreGameBtnClicked: function () { BMSettingTab.openStore(); },
        OnPrivacyBtnClicked: function () { BMSettingTab.openPrivacy(); },
        OnTOSBtnclicked: function () { BMSettingTab.openTos(); }
    });
    BMLayout.quiet(function () { self._hide(BMSettingTab.HIDDEN); });
    BMLayout.setText(BMLayout.find(c, 'versionText'), 'ver ' + BMSettingTab.VERSION);
    // OnStartFocusTab: sang tab Settings (3001, tab 0) thì tô lại nút Sign in theo trạng thái đăng nhập
    BMPopups.on(BMPopups.EV.START_FOCUS, function (d) { if (d && d.focusedSceneTab === 0) self._signTint(); }, lobby);
    if (BMSettingTab.cheatOn()) this._cheat(c);
    this._signTint();
    this.refresh();
};
BMSettingTab.prototype = {
    /** Sảnh vừa chuyển sang tab này (SetFocus, cùng lúc sự kiện 3001). */
    onFocus: function () { this.refresh(); },
    /** UpdateSoundBtn(IS_MUTE) + UpdateNotiBtn(cờ 11): số liệu hồ sơ đổi (lobby.refreshTop) hay vừa bấm. */
    refresh: function () {
        this._sprite('sound', this.sound, 'OfficialSpriteCollection/' + (BMProfile.muted() ? 'btn_sound_off' : 'btn_sound_on'));
        this._sprite('noti', this.noti, 'OfficialSpriteCollection2/' +
                     (BMProfile.flag(BMSettingTab.FLAG_NOTI) ? 'noti_off' : 'noti_on'));
    },
    _sprite: function (k, n, name) {
        if (!n || this._spr[k] === name) return;
        this._spr[k] = name;
        BMPopups.setSprite(n, name);
    },
    /** OnSoundBtnClicked: đảo tắt tiếng cả nhạc lẫn tiếng, ghi IS_MUTE. */
    onSound: function () {
        var mute = !BMProfile.muted();
        BMProfile.setMute(mute);
        if (mute) {
            BMSound.stopMusic();
            BMSound.stopEffects();
        } else BMSound.refreshMusic();
        this.refresh();
    },
    /** OnNotiBtnClicked: đảo cờ 11 (gốc kèm SetNotification / ClearNotification — clone không có thông báo đẩy). */
    onNoti: function () {
        BMProfile.setFlag(BMSettingTab.FLAG_NOTI, !BMProfile.flag(BMSettingTab.FLAG_NOTI));
        this.refresh();
    },
    /** OnSigninBtnClicked: không có GPGS -> SignIn thất bại ngay, callback gốc m__0(false) không làm gì. */
    onSignIn: function () {
        if (BMSettingTab.signedIn()) { this._signTint(); return; }
        cc.log('BMSettingTab: khong co Google Play Games, dang nhap that bai');
    },
    /** UpdateSigninBtn: trắng nếu đã đăng nhập, đỏ nếu chưa (tk2dSprite.color nhân màu ảnh). */
    _signTint: function () {
        if (this.signIn && this.signIn._vis) BMArt.tint(this.signIn._vis, BMSettingTab.signedIn() ? '#ffffffff' : '#ff0000ff');
    },
    /** Ẩn các nút trong list; hàng nào còn nút bị ẩn thì các nút còn lại dồn về giữa, giữ khoảng cách gốc của hàng. */
    _hide: function (list) {
        var c = this.c, rows = BMSettingTab.ROWS, i, j, n;
        for (i = 0; i < (list || []).length; i++) {
            n = BMLayout.find(c, list[i]);
            if (n) n.setVisible(false);
        }
        for (i = 0; i < rows.length; i++) {
            var all = [], vis = [];
            for (j = 0; j < rows[i].length; j++) {
                n = BMLayout.find(c, rows[i][j]);
                if (!n) continue;
                all.push(n);
                if (n.isVisible()) vis.push(n);
            }
            if (all.length < 2 || !vis.length || vis.length === all.length) continue;
            var gap = (all[all.length - 1]._def.p[0] - all[0]._def.p[0]) / (all.length - 1);
            for (j = 0; j < vis.length; j++) vis[j].setPositionX((j - (vis.length - 1) / 2) * gap);
        }
    },
    /**
     * Hai nút cheat dưới khung Settings (gói test): dựng từ nút QUIT (btn_yellow) của TourPausePopup, nới rộng 400 px,
     * y -650 (dưới khung, trên thanh tab).
     */
    _cheat: function (c) {
        var lb = this.lobby, self = this, src = BMLayout.def('tourpausepopup', 'TourPausePopup/frame/pauseContent/endgameBtn');
        if (!src) return;
        function btn(name, x, label, fn) {
            var d = JSON.parse(JSON.stringify(src));
            d.n = name; d.p = [x, -650]; d.dim = [400, 138.4]; d.box = [0, -14, 468, 176];
            var b = BMLayout.build(d);
            c.addChild(b, BMLayout.zOrder(d));
            BMLayout.restamp(b);
            BMLayout.setText(BMLayout.find(b, 'resumeText (1)'), label);
            lb.scope.on(b, fn);
            return b;
        }
        this.cheats = [btn('cheatGemBtn', -220, '+' + BM_CHEAT_GEMS + ' <sprite=0>', function () { self.cheatGems(); }),
                       btn('cheatMonsterBtn', 220, 'ALL MONSTERS', function () { self.cheatMonsters(); })];
    },
    cheatGems: function () {
        BMProfile.addGem(BM_CHEAT_GEMS);
        BMSound.play('sfx_buy_gem');
        this.lobby.refreshTop();
    },
    cheatMonsters: function () {
        var n = BMSettingTab.unlockAll();
        BMSound.play('sfx_buy_confirm');
        this.lobby.refreshTop();
        BMSettingTab.toast(n ? 'Unlocked ' + n + ' monsters' : 'All monsters already unlocked');
    }
};

/** Application.version gốc (versionName của APK Battle Match 3). */
BMSettingTab.VERSION = '1.1.0';
/** GameEventFlag 11: người chơi TẮT thông báo (GAMEFLAG bit 0x800). */
BMSettingTab.FLAG_NOTI = 11;
/** Nút ẩn theo spec 10/10 (rỗng = đủ 6 nút như gốc). */
BMSettingTab.HIDDEN = ['NotiBtn', 'SignInBtn', 'TOS'];
/** Hai hàng nút của Container (trái -> phải) để dồn về giữa khi có nút ẩn. */
BMSettingTab.ROWS = [['SoundBtn', 'NotiBtn', 'SignInBtn'], ['pivacy', 'TOS']];
/** Gói test có nút cheat (NativeUtils.getPackageNameJS). */
BMSettingTab.cheatOn = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return BM_CHEAT_PKGS.indexOf(pkg) >= 0;
};
/** IMH3PartyServiceManager.IsSignedIn: clone không có Google Play Games. */
BMSettingTab.signedIn = function () { return false; };
/** "More games": trang Play Store của app đang chạy (Play Store bắt link play.google.com, máy không có thì mở trình duyệt). */
BMSettingTab.openStore = function () {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageName ? NativeUtils.getPackageName() : '';
    if (pkg) cc.sys.openURL('https://play.google.com/store/apps/details?id=' + pkg);
};
/** Privacy: link chính sách chung của app (như mục Privacy ở menu app). */
BMSettingTab.openPrivacy = function () {
    if (typeof GameUtils !== 'undefined' && GameUtils.PRIVACY_POLICY_URL) cc.sys.openURL(GameUtils.PRIVACY_POLICY_URL);
};
/** T.O.S: app không có trang điều khoản, không mở trang của vCubegame (nút ẩn theo spec). */
BMSettingTab.openTos = function () { cc.log('BMSettingTab: app khong co trang T.O.S'); };
/**
 * Cheat "ALL MONSTERS" (như bản Monster Catch): mọi quái đang bật (DatabaseCenter.IsMonsterEnable: id >= 1, on) chưa bắt
 * thì vào Caught (3) với ít nhất 1 token; trả số quái vừa mở.
 */
BMSettingTab.unlockAll = function () {
    var P = BMProfile, M = BMData.monsters, n = 0, k;
    for (k in M) {
        var id = +k, m = M[k];
        if (!(id >= 1) || !m || m.on !== true || P.isCaught(id)) continue;
        if (P.tokens(id) < 1) P.addTokens(id, 1 - P.tokens(id));
        P.setDex(id, P.CAUGHT);
        n++;
    }
    return n;
};
/** Thông báo ngắn của Android (máy không có thì ghi log). */
BMSettingTab.toast = function (s) {
    if (typeof NativeUtils !== 'undefined' && NativeUtils.showToast) NativeUtils.showToast(s);
    else cc.log('BM toast: ' + s);
};

// ------------------------------------------------------------------ reskin 03/11 (anh: bỏ tab Settings)
/**
 * Anh 03/11: "bỏ tab setting, cho nó là 1 button trên tab journey, mở gui chỉ có sound và music" + "thêm cheat resource
 * trong game, thêm btn back về menu game". Tab 0 không còn trên thanh tab (BMLobby.BAR_TABS); tab Journey có cột nút tròn
 * góc phải (bm_layout.py RESKIN_ADD HomeLayout/Layout, neo RT): homeSet (bánh răng) mở popup SETTINGS (Sound / Music tắt
 * riêng — BMProfile.setSound / setMusic), homeCheat (chỉ gói test, BM_CHEAT_PKGS) mở bảng cheat tài nguyên. Nút về menu
 * game: đợt 3 (anh 06/11 "giống các game khác ở bên trái trên") là nút BACK tròn navBack góc trên trái (BMLobby.onBack ->
 * askQuit), không còn homeMenu trong cột phải.
 */
BMSettingTab.journey = function (lobby, layout) {
    var L = BMLayout, set = L.find(layout, 'homeSet'), ch = L.find(layout, 'homeCheat');
    if (set) lobby.scope.on(set, function () { BMSound.click(); BMSettingTab.popup(lobby); }, { fixed: true, down: 0.9 });
    if (ch) {
        ch.setVisible(BMSettingTab.cheatOn());
        lobby.scope.on(ch, function () { BMSound.click(); BMSettingTab.cheatPopup(lobby); }, { fixed: true, down: 0.9 });
    }
};
/** Popup SETTINGS (BMLayoutData 'settingspopup'): hai nút tròn Sound / Music bật tắt riêng, OK / chạm nền / back đóng. */
BMSettingTab.popup = function (lobby) {
    var p = BMPopups.open(lobby, 'settingspopup', { layer: 2 }), S = 'OfficialSpriteCollection2/st_';
    function draw() {
        BMPopups.setSprite(p.find('frame/soundBtn'), S + (BMProfile.sound() ? 'snd_on' : 'snd_off'));
        BMPopups.setSprite(p.find('frame/musicBtn'), S + (BMProfile.music() ? 'mus_on' : 'mus_off'));
    }
    function close() { if (!p.closed) p.close(); }
    p.bind({
        OnSoundClicked: function () {
            var on = !BMProfile.sound();
            BMProfile.setSound(on);
            if (!on) BMSound.stopEffects(); else BMSound.click();
            draw();
        },
        OnMusicClicked: function () {
            var on = !BMProfile.music();
            BMProfile.setMusic(on);
            if (on) BMSound.refreshMusic(); else BMSound.stopMusic();
            BMSound.click();
            draw();
        },
        OnCloseClicked: close
    });
    p.onBack = close;
    draw();
    // wow 05/11: linh vật đầu bung + loé, hai nút tròn + chữ bung so le, OK thở + vệt sáng
    var F = BMLayout.fx, f = function (s) { return p.find('frame/' + s); };
    F.head(f('head'), BM_FX.LAND, { dy: 40 });
    F.popup(p, { t0: BM_FX.LAND + 0.12, items: [f('soundBtn'), f('soundText'), f('musicBtn'), f('musicText')], main: f('okBtn') });
    return p;
};
/** Bảng cheat tài nguyên (gói test): mỗi nút cộng một thứ, bảng mở tới khi chạm nền / CLOSE / back. */
BMSettingTab.CHEATS = [
    ['+10000 GOLD', function () { BMProfile.addGold(10000); BMPopups.trigger(BMPopups.EV.GOLD); }],
    ['+1000 GEMS', function () { BMProfile.addGem(1000); BMPopups.trigger(BMPopups.EV.GEM); }],
    ['FULL HEARTS', function () {
        var P = BMProfile, d = P.maxHeart() - P.heart();
        if (d > 0) P.addHeart(d);
        BMPopups.trigger(BMPopups.EV.HEART);
    }],
    ['+3 KEYS', function () { BMProfile.addItem(BMProfile.KEY_ITEM, 3); BMPopups.trigger(BMPopups.EV.KEY); }],
    ['+50 TOKENS', function () {
        var P = BMProfile, M = BMData.monsters, k;
        for (k in M) if (+k >= 1 && M[k] && M[k].on === true && P.isCaught(+k)) P.addTokens(+k, 50);
        BMPopups.trigger(BMPopups.EV.CHANGE_TEAM);
    }],
    ['ALL MONSTERS', function () {
        var n = BMSettingTab.unlockAll();
        BMSettingTab.toast(n ? 'Unlocked ' + n + ' monsters' : 'All monsters already unlocked');
        BMPopups.trigger(BMPopups.EV.CHANGE_TEAM);
    }],
    // fb0911 việc 20 (8): trận KẾ đội còn 1 máu -> thua ngay (soát FULL REVIVE video trên máy; route 1 không thua được)
    ['TEAM HP 1', function () {
        if (typeof BMMatch !== 'undefined') BMMatch.cheatTeamHp = 1;
        BMSettingTab.toast('Next battle: team HP = 1');
    }]
];
BMSettingTab.cheatPopup = function (lobby) {
    var p = BMPopups.open(lobby, 'cheatpopup', { layer: 2 }), map = {};
    function close() { if (!p.closed) p.close(); }
    BMSettingTab.CHEATS.forEach(function (c, i) {
        var lbl = 'frame/cheat' + i + '/label';
        p.text(lbl, c[0]);
        map['OnCheat' + i] = function () {
            c[1]();
            BMSound.play('sfx_buy_gem');
            lobby.refreshTop();
        };
    });
    map.OnCloseClicked = close;
    p.bind(map);
    p.onBack = close;
    // wow 05/11: tiêu đề + 6 nút cheat + CLOSE bung so le (bảng thử, không có nút chính)
    var items = [p.find('frame/title')], i;
    for (i = 0; i < BMSettingTab.CHEATS.length; i++) items.push(p.find('frame/' + 'cheat' + i));
    items.push(p.find('frame/closeBtn'));
    BMLayout.fx.popup(p, { items: items });
    return p;
};
