/**
 * GalaxyWingLobby.js
 * SẢNH của Galaxy Wing: cửa vào trước khi chơi.
 *
 * Vì sao có sảnh (khác 13 game casual còn lại vào thẳng màn chơi): Galaxy Wing là
 * game duy nhất có KINH TẾ BỀN (coin + nâng cấp vĩnh viễn) và bộ GIỮ CHÂN (điểm
 * danh, nhiệm vụ). Sảnh là nơi những thứ đó sống — tiêu coin, điểm danh, mở màn
 * nhiệm vụ — rồi mới bấm PLAY.
 *
 * Tích hợp KHÔNG đụng GUIs.js/xoay màn: GalaxyWingGameScene.onEnter dựng sảnh này
 * thay vì GameLayer. PLAY gọi scene.startGame() để hoán sang GameLayer. Nút LOBBY
 * ở màn kết ván chạy lại scene nên quay về đúng đây.
 *
 * Giao diện (reskin 03/11, bố cục v3a 04/11) dựng theo mockup "boong mẫu hạm" anh
 * duyệt: nền gl_bg.webp + các mảnh gl_* cắt từ tấm tách Codex, đặt theo toạ độ đo
 * trên mockup (GL_* bên dưới). Không vẽ tay bằng DrawNode. Tàu tiêu đề = tấm hero
 * (gw_hero_*) + drone thật của trận. Popup điểm danh vẫn dùng GWUi.
 *
 * v3a (04/11): bảng nhiệm vụ DAILY / AWARDS rời sảnh sang màn riêng
 * (GalaxyWingMissions.js) — chủ dự án: "sảnh v2 chật quá ... phần daily/award làm 1
 * gui khác, có button ở sảnh dẫn vào, hoàn thành thì có chấm đỏ ở nút, các nút ở
 * sảnh tách ra cho dễ bấm". Sảnh còn: tàu to đung đưa, bảng 7 chỉ số HAI hàng, PLAY,
 * UPGRADES | MISSIONS (chấm đỏ khi có quà chờ nhận), FREE POWER-UP.
 *
 * File này chứa cả popup điểm danh (GalaxyWingDaily) để cả cụm giữ-chân nằm một chỗ.
 */

/**
 * Bề ngang THÂN TÀU của cụm tàu tiêu đề trên sảnh, tính bằng điểm thiết kế.
 *
 * 100 chứ không phải 78 (+28%). Trần này do CHIỀU CAO quyết định chứ không phải
 * chiều ngang: tấm tàu bậc cao nhất (gw_ship_sss) là 76x87, cao hơn rộng, nên
 * cụm cao xấp xỉ tw * 1.145 — tw 100 ra cụm cao 115 điểm. Khe chứa cụm giờ có
 * 149 điểm (từ đáy dòng BEST/WINS tới mép trên dải trang bị ở y=579 trên máy
 * 889 điểm), tức còn hở 17 điểm mỗi đầu.
 *
 * Không lên nữa dù khe còn chỗ: 100 điểm thiết kế = 180 pixel máy, tức phóng
 * 2.37 lần tấm gốc 76 pixel. Qua mức đó thì mấy đường viền mảnh của tàu bậc
 * cao nhoè ra thành vệt xám, to mà xấu thì thà nhỏ mà nét.
 *
 * Muốn to hơn nữa thì phải đổi ART sang tấm độ phân giải cao hơn, không phải
 * chỉnh mỗi số này.
 */
var GW_TITLE_SHIP_TW = 100;

/**
 * BỐ CỤC SẢNH THEO MOCKUP v4 (gw-reskin-art/v8/lobby_v4.png, 04/11 sáng). So với v3a: trời
 * rộng hơn, logo hạ xuống DƯỚI hàng back / ví (không nằm kẹp giữa hai nút), cả cảnh boong
 * lùi xuống, bảng chỉ số đổi chỗ (nhánh nhiều cấp HULL / RAPID / RECHARGE sang hàng 3 ô
 * rộng), cụm nút gọn lại, dòng NEXT RUN hạ thấp cách nút quà.
 *
 * Mọi con số dưới đây là PIXEL trên tấm mockup 1024x1536 (gốc trên-trái, y đi
 * xuống), đo thẳng trên ảnh bằng matchTemplate (v8/match_l3.py) — muốn dời một món
 * thì so lại với mockup chứ đừng ước bằng mắt trên máy. _gx/_gy trong
 * GalaxyWingLobby đổi sang điểm thiết kế.
 *   GL_BOX   hộp [x, y, w, h] của từng mảnh (mảnh co theo bề ngang hộp)
 *   GL_T     chữ động: [x, y, cao chữ HOA]
 *   GL_PIPS  chấm cấp trong 7 ô của bảng chỉ số (2 hàng)
 */
var GL_DIR = 'res/GalaxyWing/';
var GL_K = 500 / 1024;   // 1 px mockup = GL_K điểm thiết kế (mockup rộng đúng 500 điểm)

// Font (GL_FONT_NUM / GL_FONT_TXT / GL_CAP) và gwFmtNum nằm ở GalaxyWingDefs.js.

var GL_BOX = {
    back:       [18, 11, 95, 95],
    // gl_snd_on / gl_snd_off.webp — cùng bộ nút tròn với back (Codex 04/11). Đứng TRÁI ví, cùng tâm dọc với ví
    // (anh 04/11: "cho nút sound ở sảnh sang bên cạnh slot coin, tránh bấm nhầm" — cạnh back thì bấm nhầm thoát)
    snd:        [681, 8, 95, 95],
    wallet:     [792, 13, 222, 85],
    logo:       [225, 244, 563, 188],
    bestline:   [282, 460, 455, 14],
    stats:      [2, 818, 1021, 252],      // gl_stats.webp: khung 2 hàng + 7 ô (icon, tên in sẵn), chấm vẽ riêng
    play:       [141, 1068, 743, 171],
    upgrades:   [39, 1216, 468, 129],     // gl_upgrades2.webp (mảnh gồm lề đệm 6)
    missions:   [518, 1219, 467, 129],    // gl_missions.webp
    dot:        [910, 1226, 42, 42],      // gx_dot.webp — chấm đỏ góc trên-phải nút MISSIONS
    power:      [198, 1336, 614, 92],
    dash_l:     [130, 1462.5, 62, 11],
    dash_r:     [832, 1462.5, 62, 11]
};

// tàu tiêu đề: tâm + bề ngang thân tàu trên mockup
var GL_SHIP = { x: 512, y: 615, w: 320 };

// mốc các cụm cho _gy: tâm + mép dưới bảng chỉ số (đi theo nền), tâm khoảng từ mép
// dưới bảng tới đáy mockup (cụm nút canh giữa khoảng đó)
var GL_GRP = { stats: 944, statsBot: 1070, mid: 1303 };

// Cụm nút (mép trên PLAY .. đáy dòng NEXT RUN, px mockup). Màn dài hơn mockup thì khoảng
// dưới bảng chỉ số cao hơn hẳn cụm nút (anh 04/11: "dãy button thừa hơi nhiều diện tích"):
// cụm phóng tới GL_MID_MAX lần (khoảng trống còn lại ≈ 45% cụm); phần trời dư đã dồn lên trên logo.
var GL_MID_SPAN = [1068, 1475];
var GL_MID_MAX = 1.04;   // hàng UPGRADES | MISSIONS rộng 946 px mockup: 1.04 là kịch bề ngang 500 điểm

// Màn dài hơn mockup (anh 04/11 chiều: "phần bầu trời lại hơi nhiều, chỉnh cho bớt lại 1 chút và đặt logo lên cao
// hơn, các button có thêm không gian để giãn cách ra"):
//  • GL_SKY_CUT phần chiều cao dư (so với 750) bị cắt khỏi TRỜI: nền + logo + cảnh boong nhích lên, nền phóng thêm
//    cho vẫn kín đáy màn (_lift, _gsyL);
//  • cụm nút giãn KHOẢNG CÁCH giữa các nút (tâm) tới GL_MID_SPREAD lần, sao cho cụm chiếm ~GL_MID_FILL khoảng dưới
//    bảng chỉ số; cỡ nút vẫn tối đa GL_MID_MAX (hàng UPGRADES | MISSIONS đã kịch bề ngang).
var GL_SKY_CUT = 0.2;
// Logo + BEST (anh 04/11 tối: "Logo đẩy cao hơn, giờ đang thấp"): neo theo MÉP TRÊN ở đúng chỗ mockup, màn dài hơn
// 750 thì nhích lên thêm GL_LOGO_RISE điểm mỗi điểm dư (20:9: ~29 điểm) — vẫn dưới hàng back / sound / ví.
var GL_LOGO_RISE = 0.08;
var GL_MID_SPREAD = 1.4, GL_MID_FILL = 0.8;

var GL_T = {
    wallet:   [937, 55, 26],
    coinIcon: [836, 55],                 // xu trong ví = đích bầy xu bay về
    // BEST line: [tâm x cả dòng, y, cao chữ, cao số, khe chữ->số, khe số->WINS]
    best:     [508, 441, 17.5, 23.5, 14, 44],
    caption:  [512, 1463, 20]
};

// Chấm cấp trong 7 ô (thứ tự GL_PIPS_ORDER: 4 ô hàng trên, 3 ô hàng dưới).
// Mockup vẽ 5 chấm mỗi ô, canh TRÁI dưới tên: cells = [tâm chấm đầu, tâm chấm cuối xa
// nhất còn lọt ô]. Nhánh nhiều cấp hơn 5 (HULL 8, RAPID 6) khép khoảng chấm cho lọt
// tới chấm cuối, chấm co theo; nhánh ít cấp giữ đúng bước mockup.
var GL_PIPS = [
    { y: 908.5,  pitch: 22.5, d: 18.5, cells: [[144.5, 240], [398, 482], [634.5, 722], [878, 966]] },
    { y: 1010.5, pitch: 25.5, d: 20,   cells: [[185, 322], [507, 645], [832, 966]] }
];
// thứ tự ô trên bảng v4 (khác GWProfile.UP_ORDER): CANNON DRONE LIVES MAGNET / HULL RAPID RECHARGE
var GL_PIPS_ORDER = ['gun', 'drone', 'lives', 'magnet', 'hp', 'fire', 'ult'];

// vệt sáng lướt nút PLAY: độ mờ (0..255), cao vệt / cao nút, thời gian lướt, nghỉ giữa hai lượt
var GL_SHINE = { op: 110, h: 1.3, t: 0.9, wait: 2.8 };

// dòng chú thích dưới nút quà (v3a): chữ Russo nghiêng như mockup, 2 cách sau dấu hai
// chấm và giữa các món, 1 cách giữa "+1" và tên món
var GL_CAPTION_BOOST = 'NEXT RUN:  +1 GUN  +1 DRONE  +1 SHIELD';

// Cheat cho anh test (03/11, như Skewer Sort / Monster Catch / Dragon Castle): CHỈ hiện ở
// gói test. Chuỗi gói lấy từ NativeUtils.getPackageNameJS nướng cứng trong JS, nên bản app
// khác dùng chung phần game CDN không bao giờ thấy nút. Khác GW_CHEAT (Defs) — cờ dev sửa
// tay trong code, cái này là nút bấm trên máy.
var GW_CHEAT_PKGS = ['com.app.test', 'com.app.test.portrait'];
var GW_CHEAT_COINS = 10000;
function gwCheatOn() {
    var pkg = typeof NativeUtils !== 'undefined' && NativeUtils.getPackageNameJS ? NativeUtils.getPackageNameJS() : '';
    return GW_CHEAT_PKGS.indexOf(pkg) >= 0;
}
// Nút CHEAT dưới nút back (px mockup) + bảng cheat GWPop (cùng hệ toạ độ GW_POP).
var GL_CHEAT_BTN = [16, 112, 100, 44];
// 5 nút (05/11 thêm FULL BOOSTERS / UNLOCK ALL STAGES / RESET ALL DATA): nút thấp hơn, cách nhau 145, khung kéo dài.
var GW_POP_CHEAT = { frame: [300, 1370], lamps: [835], title: [400, 60], sub: [476, 24],
                     btnX: 512, btnY0: 590, btnDy: 145, btnW: 660, btnH: 125, btnTxt: 34 };


var GalaxyWingLobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        // _H0 là chiều cao THẬT của màn, _H là chiều cao CÒN DÙNG ĐƯỢC.
        //
        // Banner là một View của Android nằm đè lên mặt GL, cocos không hề biết
        // nó tồn tại. Sảnh này dựng mọi thứ từ mốc `H` đi xuống (ví coin, nút
        // back, tên game đều ở H-34..H-98), nên banner neo TRÊN là nó nằm đúng
        // lên đầu cả cụm ấy. Cách chừa chỗ rẻ nhất — và không phải sửa một dòng
        // toạ độ nào trong _buildUI — là hạ chính `_H` xuống: cả sảnh tự tụt.
        // Xem onEnter.
        this._H0 = size.height;
        this._H = size.height;
        this._bannerH = 0;
        // Tai thỏ / Dynamic Island (iOS dọc, điểm thiết kế; Android = 0): cụm 'top' (back / sound / ví / CHEAT) và
        // 'logo' (logo + BEST) đo từ H - _st. Nền + cảnh boong ('scene') + cụm nút ('mid') giữ nguyên, phủ kín H.
        this._st = gwSafeTop();
        this._scene = scene;
        this._hit = [];          // {x,y,w,h,act,arg}
        this._uiFont = GW_FONT;  // popup thoát dùng chung (Popups.js) đọc font này

        GWProfile.ensureMissions();

        // nền tối phòng khi ảnh chưa nạp xong
        var base = new cc.DrawNode();
        // Nền phủ CẢ màn (_H0), không co theo _H: dải bị banner chiếm vẫn phải có
        // nền, vì banner nạp chậm vài giây và trước lúc nó hiện thì chỗ đó là một
        // vệt trống nhìn thấy rõ.
        base.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H0), cc.color(6, 10, 26));
        this.addChild(base, -60);

        // chrome (khung/nút = sprite), text, và icon nằm trên các lớp riêng để
        // _buildUI dọn sạch rồi dựng lại được.
        this._uiChrome = new cc.Node(); this.addChild(this._uiChrome, 5);
        this._uiTxt    = new cc.Node(); this.addChild(this._uiTxt, 6);

        // Số coin ĐANG HIỆN trên ví. Tách khỏi GWProfile.coins() vì lúc nhận
        // thưởng, con số phải đứng yên cho tới khi bầy xu bay tới nơi rồi mới
        // nhảy — nhận xong số đổi ngay thì cú bay hoá ra thừa, mắt đã đọc số
        // mới trước khi xu kịp rời nút.
        this._coinShown = GWProfile.coins();
        this._bands = [];

        var self = this;
        // Cần cả art game (tàu tiêu đề, nền) lẫn art UI (khung/nút) nạp xong.
        GWAssets.preload(function () {
            GWUi.preload(function () {
                // Nền sảnh là TẤM boong mẫu hạm vẽ theo mockup (gl_bg.webp, dựng
                // trong _glSetup), không còn dải sao cuộn GWBackground của bàn chơi.
                self._buildUI();
                if (GWProfile.dailyStatus().canClaim) {
                    // Đợi sảnh trượt vào xong mới bật popup. Bật cùng lúc thì hai
                    // hiệu ứng chồng lên nhau: popup nảy ra che mất cụm đang bay,
                    // và người chơi chưa kịp nhìn thấy sảnh đã bị hộp thoại đè.
                    self.scheduleOnce(function () {
                        self.addChild(new GalaxyWingDaily(function () { self._buildUI(); }), 200);
                    }, 0.62);
                }
            });
        });

        GalaxyWingSoundEngine.init();
        this._initTouch();
        this.scheduleUpdate();
        return true;
    },

    update: function (dt) {
        if (this._bg) this._bg.update(dt);
        if (this._coinRoll) this._tickCoinRoll(dt);
    },

    /**
     * SẢNH KHÔNG CÓ BANNER — chủ dự án chỉ yêu cầu banner "khi ở trong in game",
     * nên chỗ bật nó là GalaxyWingGameLayer.onEnter, không phải đây.
     *
     * Phải GỌI HẲN hideBanner chứ không phải chỉ "không gọi attachBanner": banner
     * là một View của Android sống ngoài cocos, ván vừa thoát (hay game trước)
     * bật lên thì nó còn nguyên trên màn khi sang đây. detachBanner chỉ gỡ
     * listener chiều cao, nó KHÔNG ẩn View.
     *
     * _bannerH giữ nguyên 0 nên _H == _H0, cả sảnh dùng trọn chiều cao màn.
     */
    onEnter: function () {
        this._super();
        MyGameAds.getInstance().hideBanner();
        // nhạc sảnh (bản đồ / nâng cấp / nhiệm vụ là lớp phủ trên sảnh: cùng bài); từ ván về thì nhạc trận hạ dần
        GalaxyWingSoundEngine.music('lobby');
    },

    // ── dựng lại chrome (gọi lúc mở và sau khi coin/nhiệm vụ đổi) ────────
    //
    // RESKIN 03/11 — sảnh dựng theo mockup 6 "boong mẫu hạm" anh duyệt
    // (gw-reskin-art/lobby/ref_l6.png, 1024x1536). Mọi toạ độ trong GL_* là PIXEL
    // MOCKUP, đổi sang điểm thiết kế bằng _gx/_gy (xem _glSetup). Mảnh = tấm Codex
    // nền trong suốt cắt bằng lobby/cut.py; chữ động (coin, BEST, nhiệm vụ, tiến
    // độ) vẽ bằng font, chữ cố định (logo, PLAY, tab, tên 7 chỉ số...) nằm sẵn
    // trong ảnh.
    _buildUI: function () {
        var W = this._W;
        this._uiChrome.removeAllChildren();
        this._uiTxt.removeAllChildren();
        this._hit = [];
        this._bands = [];
        if (this._shipSwap) { this._shipSwap.removeFromParent(); this._shipSwap = null; }
        this._shipSwapped = false;

        this._coinRoll = null;
        if (!this._coinPending) this._coinShown = GWProfile.coins();

        this._glSetup();

        // ví + nút back
        this._band(0, -70);
        this._glGroup('top');
        // bản một game trên iOS không được rời game: không vẽ nút back, không vùng chạm (phím back cứng giữ nguyên) (anh 11/12)
        var canLeave = !(typeof GameUtils !== 'undefined' && typeof GameUtils.canLeaveGame === 'function' && !GameUtils.canLeaveGame());
        if (canLeave) {
            this._glPut('back', GL_BOX.back);
            this._glHit(GL_BOX.back, 'back');
        }
        // bật / tắt CẢ nhạc lẫn tiếng (anh 04/11): hai tấm chồng nhau, đổi bằng ẩn / hiện
        this._sndPic = [this._glPut('snd_on.webp', GL_BOX.snd), this._glPut('snd_off.webp', GL_BOX.snd)];
        this._showSnd();
        this._glHit(GL_BOX.snd, 'snd');
        if (gwCheatOn()) this._buildCheatButton();
        var wl = this._glPut('wallet', GL_BOX.wallet);
        this._coinLbl = this._glText(gwFmtNum(this._coinShown), GL_T.wallet, GL_FONT_NUM,
            cc.color(255, 226, 140), 0.5);
        this._coinTarget = cc.p(this._gx(GL_T.coinIcon[0]), this._gy(GL_T.coinIcon[1]));
        this._wallet = [
            { n: wl,            x: wl.getPositionX(),            y: wl.getPositionY() },
            { n: this._coinLbl, x: this._coinLbl.getPositionX(), y: this._coinLbl.getPositionY() }
        ];

        // logo + BEST / WINS: đi theo NỀN (giữa bầu trời, trên đường chân trời) — màn dài
        // hơn mockup thì khoảng trời giữa hàng back / ví và logo rộng thêm, logo không bao
        // giờ kẹp giữa hai nút như v3a
        this._band(0, -110);
        this._glGroup('logo', GL_BOX.logo[1] + GL_BOX.logo[3] / 2);
        this._glPut('logo', GL_BOX.logo, Math.min(this._gsy, 1.12));
        this._glPut('bestline', GL_BOX.bestline);
        this._glBestLine();

        // tàu tiêu đề đậu trên đường phóng (đi cùng nền nên phóng theo chiều dọc màn)
        this._glGroup('scene', GL_SHIP.y);
        var tw = GL_SHIP.w * GL_K * Math.min(this._gsyL, 1.25);
        this._shipTw = tw;
        this._shipPos = cc.p(this._gx(GL_SHIP.x), this._gy(GL_SHIP.y));
        this._shipGroup = this._buildTitleShip(this._shipPos.x, this._shipPos.y, tw, false);
        this._chromeAdd(this._shipGroup);

        // bảng 7 chỉ số hai hàng (đi theo nền: ngồi ngay dưới gờ đường phóng)
        this._band(-W, 0);
        this._glGroup('scene', GL_GRP.stats);
        this._glPut('stats.webp', GL_BOX.stats);
        this._glPips();

        // PLAY / UPGRADES | MISSIONS / FREE POWER-UP
        this._band(W, 0);
        this._glGroup('mid');
        var playBtn = this._glButton('play', GL_BOX.play, 'play');
        this._pulsePlay(playBtn);
        this._playShine(playBtn);
        this._glButton('upgrades2.webp', GL_BOX.upgrades, 'equip');
        this._glButton('missions.webp', GL_BOX.missions, 'missions');
        // chấm đỏ: còn nhiệm vụ hôm nay / mốc thành tựu đủ mà chưa nhận (đi theo tâm nút MISSIONS)
        if (GalaxyWingMissions.claimable() > 0) {
            this._glGroup('mid', GL_BOX.missions[1] + GL_BOX.missions[3] / 2);
            this._glDot(GL_BOX.dot);
            this._glGroup('mid');
        }
        this._buildBoostButton();

        this._band(0, 0);   // đóng băng cuối: từ đây addChild lại về thẳng lớp gốc
        this._playIntro();
    },

    /**
     * Mở một BĂNG mới: mọi thứ dựng sau lời gọi này rơi vào một cặp node con
     * (một trên lớp chrome, một trên lớp chữ) để cả cụm cùng trượt vào màn.
     *
     * Cặp chứ không phải một node: chrome và chữ nằm ở hai độ sâu khác nhau
     * (5 và 6) để chữ luôn đè lên khung. Gom hết vào một node là mất thứ tự đó,
     * nhãn nút sẽ chui xuống dưới tấm nút.
     *
     * (dx,dy) là chỗ băng ĐỨNG LÚC ĐẦU, tính tương đối so với chỗ đứng thật.
     * Toạ độ bên trong băng vẫn là toạ độ màn hình như cũ, nên các hàm dựng
     * không phải đổi một con số nào.
     */
    _band: function (dx, dy) {
        this._bandChrome = new cc.Node();
        this._bandTxt    = new cc.Node();
        this._uiChrome.addChild(this._bandChrome);
        this._uiTxt.addChild(this._bandTxt);
        this._bands.push({ chrome: this._bandChrome, txt: this._bandTxt, dx: dx, dy: dy });
    },

    _chromeAdd: function (n) { (this._bandChrome || this._uiChrome).addChild(n); },
    _txtAdd:    function (n) { (this._bandTxt    || this._uiTxt).addChild(n); },

    /**
     * Thả các băng vào màn, lệch nhau một nhịp ngắn cho ra hiệu ứng xếp lớp.
     *
     * CHỈ chạy lần đầu vào sảnh. `_buildUI` còn được gọi lại sau mỗi lần nhận
     * thưởng hay đổi tab — cho nó chạy lại là mỗi lần bấm CLAIM cả sảnh lại bay
     * một vòng, vừa chóng mặt vừa che mất chỗ vừa bấm.
     *
     * Chỉ dời chỗ, không mờ dần: mấy băng này có DrawNode (dãy chấm cấp, thanh
     * tiến độ) mà opacity của DrawNode không truyền xuống được ổn định trên JSB —
     * fade sẽ thành ra khung mờ dần còn thanh bar thì hiện nguyên.
     */
    _playIntro: function () {
        if (this._introDone) return;
        this._introDone = true;

        var self = this;
        var last = 0;
        for (var i = 0; i < this._bands.length; i++) {
            var b = this._bands[i];
            if (!b.dx && !b.dy) continue;
            var delay = i * 0.07;
            last = Math.max(last, delay + 0.34);
            b.chrome.setPosition(b.dx, b.dy);
            b.txt.setPosition(b.dx, b.dy);
            var move = function (node) {
                node.runAction(cc.sequence(
                    cc.delayTime(delay),
                    cc.moveTo(0.34, 0, 0).easing(cc.easeBackOut())
                ));
            };
            move(b.chrome);
            move(b.txt);
        }

        // Khoá chạm trong lúc bay: ô bấm (`_hit`) ghi theo toạ độ CHỖ ĐỨNG THẬT
        // chứ không chạy theo băng, nên giữa chừng nút còn ở lưng chừng màn mà ô
        // bấm đã nằm sẵn chỗ cuối - bấm vào khoảng không cũng ăn.
        this._introBusy = true;
        this.scheduleOnce(function () { self._introBusy = false; }, last);
    },

    /**
     * Quy đổi mockup -> màn. Mockup 2:3 (500 x 750 điểm) còn màn 9:16 / 20:9 cao
     * hơn: nền phủ kín theo chiều cao (co H/1536, thừa hai mép bên thì cắt), mọi
     * mảnh đặt theo TÂM đã giãn dọc cùng tỉ lệ đó nên vẫn nằm đúng chỗ trên nền
     * (dải chỉ số ngồi trên gờ máy phóng, nút trên vách thép), còn CỠ mảnh giữ
     * nguyên như mockup — không phình theo màn dài. Màn thấp hơn mockup (máy
     * tính bảng 4:3) thì co cả cỡ lẫn khoảng cách.
     */
    _glSetup: function () {
        this._gsy = this._H / 750;
        this._gsu = Math.min(1, this._gsy);
        this._lift = Math.max(0, this._H - 750) * GL_SKY_CUT;
        this._gsyL = (this._H + this._lift) / 750;
        var k = GL_K, sb = this._glSb();
        var ch = (GL_MID_SPAN[1] - GL_MID_SPAN[0]) * k * this._gsu;
        this._gms = Math.max(1, Math.min(GL_MID_MAX, sb / (ch * 1.45)));
        this._gmy = Math.max(this._gms, Math.min(GL_MID_SPREAD, sb * GL_MID_FILL / ch));
        if (!this._glBg) {
            var bg = new cc.Sprite(GL_DIR + 'gl_bg.webp');
            var cs = bg.getContentSize();
            if (cs.width > 0) {
                bg.setScale(Math.max(this._W / cs.width, (this._H + this._lift) / cs.height));
                bg.setAnchorPoint(cc.p(0.5, 1));
                bg.setPosition(this._W * 0.5, this._H + this._lift);
            }
            this.addChild(bg, -50);
            this._glBg = bg;
        }
    },

    _gx: function (xm) { return this._W * 0.5 + (xm - 512) * this._gs(); },

    /** px mockup -> điểm của cụm đang dựng (cụm nút 'mid' phóng thêm _gms trên màn dài). */
    _gs: function () {
        return GL_K * this._gsu * (this._gm && this._gm.mode === 'mid' ? this._gms : 1);
    },

    /**
     * y mockup -> y màn, theo CỤM đang dựng (_glGroup). Trong một cụm khoảng
     * cách giữ đúng mockup (co _gsu như cỡ mảnh), chỉ chỗ đứng của cả cụm đổi
     * theo màn — giãn đều mọi toạ độ theo chiều cao thì trên máy 20:9 các hàng
     * nhiệm vụ toác xa nhau còn khung bảng thì không dài ra.
     *   'top'    neo mép trên (ví, back, logo, BEST)
     *   'scene'  điểm neo a đi theo NỀN (nền phủ theo chiều cao, co _gsy):
     *            tàu đậu trên đường phóng, dải chỉ số ngồi trên gờ boong
     *   'mid'    cụm nút: canh giữa khoảng từ mép dưới bảng chỉ số tới đáy màn
     *   'bottom' neo mép dưới
     * Màn đúng tỉ lệ mockup (2:3) thì bốn kiểu ra cùng một kết quả = mockup.
     */
    _glGroup: function (mode, a) { this._gm = { mode: mode, a: a }; },

    /** Khoảng từ mép dưới bảng chỉ số tới đáy màn (điểm) — chỗ của cụm nút 'mid'. */
    _glSb: function () {
        var G = GL_GRP, k = GL_K;
        return this._H + this._lift - G.stats * k * this._gsyL - (G.statsBot - G.stats) * k * this._gsu;
    },

    /**
     * 'mid': tâm từng mảnh giãn _gmy (khoảng cách giữa các nút), cỡ mảnh co _gms. Mảnh con gắn vào một nút (chấm
     * đỏ của MISSIONS) thì _glGroup('mid', tâm nút): giãn theo tâm nút, lệch so với nút co _gms như cỡ nút.
     */
    _gy: function (ym) {
        var k = GL_K, su = this._gsu, g = this._gm || { mode: 'top' };
        if (g.mode === 'bottom') return (1536 - ym) * k * su;
        if (g.mode === 'scene') return this._H + this._lift - g.a * k * this._gsyL - (ym - g.a) * k * su;
        if (g.mode === 'logo') {
            return this._H - this._st - (g.a * k * su - Math.max(0, this._H - 750) * GL_LOGO_RISE) - (ym - g.a) * k * su;
        }
        if (g.mode === 'mid') {
            var c = g.a === undefined ? ym : g.a;
            var y = this._glSb() / 2 - (c - GL_GRP.mid) * k * su * this._gmy;
            return y - (ym - c) * k * su * this._gms;
        }
        return this._H - this._st - ym * k * su;
    },

    /** 'play' -> res/GalaxyWing/gl_play.png; 'stats.webp' -> gl_stats.webp (mảnh v3a là WebP). */
    _glFile: function (name) {
        return GL_DIR + 'gl_' + name + (name.indexOf('.') < 0 ? '.png' : '');
    },

    /** Chấm đỏ báo quà (gx_dot của màn nhiệm vụ) đập nhẹ — node bọc giữ tỉ lệ co của sprite. */
    _glDot: function (box) {
        var hold = new cc.Node();
        hold.setPosition(this._gx(box[0] + box[2] / 2), this._gy(box[1] + box[3] / 2));
        var sp = new cc.Sprite(GL_DIR + 'gx_dot.webp');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(box[2] * this._gs() / cs.width);
        hold.addChild(sp);
        this._chromeAdd(hold);
        hold.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.35, 1.18).easing(cc.easeSineOut()),
            cc.scaleTo(0.35, 1.0).easing(cc.easeSineIn()),
            cc.delayTime(0.9))));
        return hold;
    },

    /**
     * Mảnh gl_<name> đặt vào hộp [x, y, w, h] của mockup, co theo bề ngang hộp
     * (fit = true: co cho LỌT hộp cả hai chiều, giữ tỉ lệ — icon cao/thấp khác nhau).
     */
    _glPut: function (name, box, mul, fit) {
        var sp = new cc.Sprite(this._glFile(name));
        var cs = sp.getContentSize();
        if (cs.width > 0) {
            var k = box[2] / cs.width;
            if (fit) k = Math.min(k, box[3] / cs.height);
            sp.setScale(k * this._gs() * (mul || 1));
        }
        sp.setPosition(this._gx(box[0] + box[2] / 2), this._gy(box[1] + box[3] / 2));
        this._chromeAdd(sp);
        return sp;
    },

    /** Như _glPut nhưng kéo đúng cả hai chiều hộp — chỉ dùng cho tấm TRƠN (chip, nút không chữ). */
    _glPutBox: function (name, box) {
        var sp = new cc.Sprite(this._glFile(name));
        var cs = sp.getContentSize();
        if (cs.width > 0) {
            sp.setScaleX(box[2] * this._gs() / cs.width);
            sp.setScaleY(box[3] * this._gs() / cs.height);
        }
        sp.setPosition(this._gx(box[0] + box[2] / 2), this._gy(box[1] + box[3] / 2));
        this._chromeAdd(sp);
        return sp;
    },

    _glHit: function (box, act, arg) {
        var w = box[2] * this._gs(), h = box[3] * this._gs();
        var cx = this._gx(box[0] + box[2] / 2), cy = this._gy(box[1] + box[3] / 2);
        this._hit.push({ x: cx - w / 2, y: cy - h / 2, w: w, h: h, act: act, arg: arg });
    },

    /** Nút = mảnh trong một node giữ (để _pulsePlay phóng cả cụm), kèm vùng chạm. */
    _glButton: function (name, box, act, arg) {
        var holder = new cc.Node();
        holder.setPosition(this._gx(box[0] + box[2] / 2), this._gy(box[1] + box[3] / 2));
        var sp = new cc.Sprite(this._glFile(name));
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(box[2] * this._gs() / cs.width);
        holder.addChild(sp);
        this._chromeAdd(holder);
        if (act) this._glHit(box, act, arg);
        return { sp: sp, holder: holder, lbl: null };
    },

    /**
     * Chữ theo cỡ CHỮ HOA đo trên mockup: spec = [x, y, cao chữ hoa px mockup].
     * Cỡ font = cao chữ hoa / tỉ lệ chữ hoa của chính font đó (GL_CAP).
     */
    _glText: function (str, spec, font, color, anchorX, outline) {
        var size = Math.max(6, Math.round(spec[2] * this._gs() / GL_CAP[font] * 10) / 10);
        var t = new ccui.Text(str, font, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(this._gx(spec[0]), this._gy(spec[1]));
        if (color) t.setColor(color);
        if (outline && t.enableOutline) t.enableOutline(cc.color(16, 20, 30, 255), 1);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -1));
        this._txtAdd(t);
        return t;
    },

    /** "BEST 48,920    WINS 37": bốn mẩu chữ hai cỡ, dàn theo bề ngang thật, canh giữa. */
    _glBestLine: function () {
        var y = GL_T.best[1];
        var parts = [
            ['BEST', GL_T.best[2], cc.color(232, 236, 245), 0],
            [gwFmtNum(GWProfile.best()), GL_T.best[3], cc.color(255, 204, 64), GL_T.best[4]],
            ['WINS', GL_T.best[2], cc.color(232, 236, 245), GL_T.best[5]],
            ['' + GWProfile.wins(), GL_T.best[3], cc.color(255, 204, 64), GL_T.best[4]]
        ];
        var nodes = [], total = 0;
        for (var i = 0; i < parts.length; i++) {
            var t = this._glText(parts[i][0], [0, y, parts[i][1]], GL_FONT_NUM, parts[i][2], 0);
            total += parts[i][3] * this._gs() + t.getContentSize().width;
            nodes.push(t);
        }
        var x = this._gx(GL_T.best[0]) - total / 2;
        for (var j = 0; j < nodes.length; j++) {
            x += parts[j][3] * this._gs();
            nodes[j].setPositionX(x);
            x += nodes[j].getContentSize().width;
        }
    },

    /**
     * Chấm cấp trong 7 ô của bảng chỉ số (GL_PIPS: 4 ô hàng trên, 3 ô hàng dưới).
     * Số chấm = trần cấp của nhánh (HULL 8, DRONE 2...), đọc từ GWProfile chứ không
     * chốt cứng. Chấm đầu đứng đúng chỗ mockup (canh trái dưới tên); nhánh nhiều cấp
     * thì khép khoảng chấm cho lọt tới chấm cuối xa nhất của ô, chấm co theo.
     */
    _glPips: function () {
        var order = GL_PIPS_ORDER, n = 0;
        for (var r = 0; r < GL_PIPS.length; r++) {
            var row = GL_PIPS[r];
            for (var c = 0; c < row.cells.length && n < order.length; c++, n++) {
                var key = order[n], cell = row.cells[c];
                var lv = GWProfile.upLevel(key), max = GWProfile.upMax(key);
                var pitch = Math.min(row.pitch, (cell[1] - cell[0]) / Math.max(1, max - 1));
                var d = Math.min(row.d, pitch * 0.84);
                for (var k = 0; k < max; k++) {
                    var sp = new cc.Sprite(GL_DIR + (k < lv ? 'gl_pip_on.png' : 'gl_pip_off.png'));
                    var cs = sp.getContentSize();
                    if (cs.width > 0) sp.setScale(d * this._gs() / cs.width);
                    sp.setPosition(this._gx(cell[0] + k * pitch), this._gy(row.y));
                    this._chromeAdd(sp);
                }
            }
        }
    },

    /**
     * Nút đổi quảng cáo lấy quà vào ván. Ba trạng thái, mỗi trạng thái một tấm
     * (vàng = bấm được, xám = quảng cáo chưa sẵn, xanh = đã nhận, chờ ván sau)
     * và một dòng chú thích nghiêng giữa hai vạch cam như mockup.
     */
    _buildBoostButton: function () {
        var name, act = null, cap, col;
        if (GWProfile.hasLaunchBoost()) {
            name = 'power_ready';
            cap = GL_CAPTION_BOOST;
            col = cc.color(150, 232, 168);
        } else if (MyGameAds.getInstance().isRewardedForRewardReady()) {
            name = 'power'; act = 'boost';
            cap = GL_CAPTION_BOOST;
            col = cc.color(236, 238, 246);
        } else {
            name = 'power_off';
            cap = 'AD NOT READY - TRY AGAIN SOON';
            col = cc.color(150, 158, 182);
        }
        this._glButton(name, GL_BOX.power, act);
        this._boostPos = cc.p(this._gx(512), this._gy(GL_BOX.power[1] + GL_BOX.power[3] / 2));
        this._glPut('dash_l', GL_BOX.dash_l);
        this._glPut('dash_r', GL_BOX.dash_r);
        var t = this._glText(cap, GL_T.caption, GL_FONT_NUM, col, 0.5);
        if (t.setSkewX) t.setSkewX(10);
    },

    // ── hiệu ứng nút ────────────────────────────────────────────────────

    /**
     * Vệt sáng lướt qua nút PLAY (anh 04/11: "effect ánh sáng nhẹ lướt qua nút play, nhẹ
     * nhàng tinh tế"). Vệt = gl_shine.webp (Codex: dải sáng trắng xiên, mép mờ) blend cộng,
     * mờ GL_SHINE.op; cắt theo đúng hình nút bằng ClippingNode lấy CHÍNH tấm nút làm khuôn
     * (alphaThreshold: chỉ phần nút đặc mới cho sáng lọt qua). Nằm trong node bọc của nút
     * nên phồng / nảy cùng nút. Lướt trái -> phải rồi nghỉ, lặp mãi.
     */
    _playShine: function (btn) {
        if (!btn || !btn.sp || typeof cc.ClippingNode !== 'function') return;
        var k = btn.sp.getScale(), cs = btn.sp.getContentSize();
        var bw = cs.width * k, bh = cs.height * k;
        var stencil = new cc.Sprite(this._glFile('play'));
        stencil.setScale(k);
        var clip = new cc.ClippingNode(stencil);
        clip.setAlphaThreshold(0.5);
        btn.holder.addChild(clip, 1);
        var sh = new cc.Sprite(GL_DIR + 'gl_shine.webp');
        var ss = sh.getContentSize();
        if (!(ss.height > 0)) return;
        sh.setScale(bh * GL_SHINE.h / ss.height);
        sh.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sh.setOpacity(GL_SHINE.op);
        var x0 = bw * 0.5 + ss.width * sh.getScale() * 0.6;
        sh.setPosition(-x0, 0);
        clip.addChild(sh);
        sh.runAction(cc.repeatForever(cc.sequence(
            cc.delayTime(GL_SHINE.wait),
            cc.moveTo(GL_SHINE.t, cc.p(x0, 0)).easing(cc.easeSineInOut()),
            cc.place(cc.p(-x0, 0)))));
    },

    /**
     * Cho nút PLAY thở, thỉnh thoảng nảy một cái — để mắt biết bấm vào đâu.
     *
     * Sảnh có bốn nút xếp dọc cùng một cột, cùng cỡ chữ, khác mỗi màu tấm nền.
     * Đứng im cả bốn thì người mở game lần đầu phải ĐỌC hết mới biết cái nào là
     * cái vào chơi. Cái nào động đậy thì mắt bám vào cái đó trước khi kịp đọc.
     *
     * Thở không thôi thì chưa đủ: nền sảnh vốn đã trôi sao lấp lánh, một nhịp
     * phồng xẹp đều đều bị lọc mất cùng với nền. Nảy không thôi cũng hỏng — nút
     * đứng chết ba giây rồi giật một cái trông như lỗi vẽ. Nên trộn: hai nhịp
     * thở, nghỉ, một cú nảy, nghỉ dài.
     *
     * Chữ chạy action RIÊNG chứ không làm con của tấm nút, vì nhãn sống ở lớp
     * _uiTxt còn tấm nút ở lớp _uiChrome (hai lớp tách nhau để _buildUI dọn
     * được). Hai action cùng nội dung, cùng khởi động một khung hình, và cả hai
     * node đều lấy tâm tại (cx,cy) nên nhìn ra vẫn là một khối liền.
     */
    _pulsePlay: function (btn) {
        if (!btn) return;
        var mk = function () {
            return cc.repeatForever(cc.sequence(
                cc.scaleTo(0.80, 1.05).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.00).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.05).easing(cc.easeSineInOut()),
                cc.scaleTo(0.80, 1.00).easing(cc.easeSineInOut()),
                cc.delayTime(0.45),
                cc.scaleTo(0.09, 1.13).easing(cc.easeOut(2)),
                cc.scaleTo(0.26, 1.00).easing(cc.easeBackOut()),
                cc.delayTime(1.10)
            ));
        };
        // Mỗi node một thực thể action riêng: dùng chung một object action cho
        // hai node thì cocos chỉ chạy cho node chạy sau, node kia đứng im.
        if (btn.holder) btn.holder.runAction(mk());
        if (btn.lbl)    btn.lbl.runAction(mk());
    },

    /** Trả về chỉ số ô bấm trúng, hoặc -1. */
    _pickHit: function (loc) {
        for (var i = 0; i < this._hit.length; i++) {
            var b = this._hit[i];
            if (loc.x < b.x || loc.x > b.x + b.w) continue;
            if (loc.y < b.y || loc.y > b.y + b.h) continue;
            return i;
        }
        return -1;
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (self._introBusy) return false;
                var idx = self._pickHit(touch.getLocation());
                if (idx >= 0) {
                    var b = self._hit[idx];
                    self._onButton(b.act, b.arg, b);
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Back cứng ở sảnh: bật đúng popup "EXIT GAME?" một lần. stopPropagation
        // chặn listener menu cố-định còn sót (fixed priority 1) khỏi bật popup thứ hai.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                // Đang có lớp phủ (UPGRADES / MISSIONS / điểm danh) mở đè lên sảnh: back
                // nghĩa là LÙI MỘT BƯỚC về sảnh, không phải thoát game. Lớp phủ
                // có listener riêng và bình thường nó nuốt phím trước; đây là
                // lưới hứng cho trường hợp nó không nhận được (thứ tự listener
                // scene-graph khác nhau giữa các bản engine). Không có lưới này
                // thì back trong màn UPGRADES bật popup thoát, bấm YES là văng
                // hẳn ra menu game — đúng lỗi đã gặp.
                if (self._closeOverlay()) return;
                self._showLeave();
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /**
     * Đóng lớp phủ trên cùng nếu có. Trả về true nếu đã đóng được một lớp.
     *
     * Nhận diện bằng z-order (>=200, mốc dùng lúc addChild) — không dùng
     * instanceof để khỏi phải liệt kê từng lớp mỗi lần thêm màn phủ mới. Lớp nào
     * khai `_close` thì đóng (UPGRADES); lớp không khai thì chỉ NUỐT phím
     * (điểm danh — cố ý bắt người chơi bấm CLAIM mới cho đi). Cả hai đường đều
     * trả true: hễ còn lớp phủ thì back không bao giờ được bật popup thoát.
     */
    _closeOverlay: function () {
        var kids = this.getChildren();
        for (var i = kids.length - 1; i >= 0; i--) {
            var k = kids[i];
            if (!k || k.getLocalZOrder() < 200) continue;
            if (typeof k._close === 'function') k._close();
            return true;
        }
        return false;
    },

    /**
     * Popup LEAVE GAME? riêng của Galaxy Wing (mockup pop_1), thay _showExitPopup dùng
     * chung của Popups.js (10 game khác vẫn dùng bản đó). Cùng hành vi: z200,
     * director.pause(); YES = về danh sách game (không thoát app, không mất tiến độ);
     * NO hoặc chạm ra ngoài khung = đóng. Back cứng lúc popup mở = NO: root khai _close
     * nên _closeOverlay đóng nó thay vì chỉ nuốt phím.
     *
     * Không nảy vào: director pause ngay khi mở nên action đứng im.
     */
    _showLeave: function () {
        if (this._leavePop) return;
        var self = this, L = GW_POP.leave;
        var pop = GWPop.open(this, 200, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 175 });
        this._leavePop = pop;
        cc.director.pause();
        GalaxyWingSoundEngine.musicHold(true);

        pop.put('t_leave', 512, L.title[0], L.title[1], 0, 2);
        pop.text('BACK TO THE GAME LIST', L.sub[0], L.sub[1], L.sub[2],
                 { skew: 10, outline: GWPop.INK_BLUE() });
        var yes = pop.button({ plate: 'redh', x: L.yes[0], y: L.yes[1], w: L.yes[2],
            hitW: L.yes[3], hitH: L.yes[4], act: 'yes',
            label: 'YES', cap: L.btnTxt, color: GWPop.GOLD_DEEP(), outline: GWPop.INK_RED() });
        var no = pop.button({ plate: 'blue', x: L.no[0], y: L.no[1], w: L.no[2],
            hitW: L.no[3], hitH: L.no[4], act: 'no',
            label: 'NO', cap: L.btnTxt, outline: GWPop.INK_BLUE() });

        function close() {
            if (self._leavePop !== pop) return;
            self._leavePop = null;
            pop.close();
            cc.director.resume();
            GalaxyWingSoundEngine.musicHold(false);
        }
        pop.root._close = close;

        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                if (event && event.stopPropagation) event.stopPropagation();
                var p = touch.getLocation(), h = pop.hit(p);
                if (h === yes) {
                    // resume trước khi chuyển scene: scene mới dựng lúc director còn
                    // pause là đứng hình.
                    cc.director.resume();
                    GameUtils.backToMainScene();
                } else if (h === no || !pop.inside(p)) {
                    close();
                }
                return true;
            }
        });
        cc.eventManager.addListener(lis, pop.root);
    },

    _onButton: function (act, arg, hit) {
        GalaxyWingSoundEngine.playClick();
        switch (act) {
            case 'play':
                // PLAY không vào thẳng màn 1 nữa mà mở BẢN ĐỒ để chọn màn. Cùng
                // lối phủ như màn trang bị: một cc.Layer chồng lên sảnh ở z 210,
                // đóng lại thì sảnh tự vẽ lại (số sao có thể vừa đổi).
                var lo = this;
                this.addChild(new GalaxyWingMap(
                    function (stage) { lo._scene.startGame(stage); },
                    function () { lo._buildUI(); }), 210);
                break;
            case 'equip':
                var self = this;
                // Tàu tiêu đề "bay sang" màn nâng cấp (GalaxyWingEquip, `from`): giấu tàu
                // của sảnh trong lúc đó, đóng màn xong _buildUI dựng lại nó đúng chỗ cũ.
                var from = null;
                if (this._shipGroup && this._shipPos) {
                    from = { x: this._shipPos.x, y: this._shipPos.y,
                             tw: this._shipTw * GWAssets.heroScale(this._shipGroup.gwTier || 0) };
                    this._shipGroup.setVisible(false);
                }
                this.addChild(new GalaxyWingEquip(function () { self._buildUI(); }, from), 210);
                break;
            case 'missions':
                // Màn NHIỆM VỤ riêng (GalaxyWingMissions) phủ lên sảnh như UPGRADES;
                // đóng lại thì dựng lại sảnh (ví + chấm đỏ nút MISSIONS có thể vừa đổi).
                var me = this;
                this.addChild(new GalaxyWingMissions(function () { me._buildUI(); }), 210);
                break;
            case 'boost':
                this._buyBoost();
                break;
            case 'back':
                this._showLeave();
                break;
            case 'snd':
                var on = !this._sndOn();
                GalaxyWingSoundEngine.setOn('sfx', on);
                GalaxyWingSoundEngine.setOn('music', on);
                this._showSnd();
                if (on) {
                    GalaxyWingSoundEngine.playClick();
                    GalaxyWingSoundEngine.music('lobby');
                }
                break;
            case 'cheat':
                this._showCheat();
                break;
        }
    },

    _sndOn: function () { return GalaxyWingSoundEngine.isOn('sfx') || GalaxyWingSoundEngine.isOn('music'); },

    _showSnd: function () {
        if (!this._sndPic) return;
        var on = this._sndOn();
        this._sndPic[0].setVisible(on);
        this._sndPic[1].setVisible(!on);
    },

    /** Nút CHEAT nhỏ dưới nút back — chỉ gói test (gwCheatOn). Tấm nút trơn kéo theo hộp. */
    _buildCheatButton: function () {
        var b = GL_CHEAT_BTN;
        var sp = new cc.Sprite(GWPop.file('b_blue'));
        var cs = sp.getContentSize();
        if (cs.width > 0) {
            sp.setScaleX(b[2] * this._gs() / cs.width);
            sp.setScaleY(b[3] * this._gs() / cs.height);
        }
        sp.setPosition(this._gx(b[0] + b[2] / 2), this._gy(b[1] + b[3] / 2));
        this._chromeAdd(sp);
        this._glText('CHEAT', [b[0] + b[2] / 2, b[1] + b[3] / 2, 15], GL_FONT_NUM,
                     cc.color(255, 226, 92), 0.5, true);
        this._glHit(b, 'cheat');
    },

    /**
     * Bảng cheat (GWPop, như popup LEAVE): +GW_CHEAT_COINS xu bay về ví, và hoàn thành
     * mọi nhiệm vụ (DAILY + mốc đang làm của AWARDS) để thử luồng CLAIM. Chạm ra ngoài
     * khung hoặc back cứng = đóng. Không pause director: xu phải bay được.
     */
    _showCheat: function () {
        if (this._cheatPop) return;
        var self = this, L = GW_POP_CHEAT;
        var pop = GWPop.open(this, 200, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 175 });
        this._cheatPop = pop;
        pop.text('CHEAT', 512, L.title[0], L.title[1], { skew: 10, color: GWPop.GOLD(), outline: GWPop.INK_BLUE() });
        pop.text('TEST BUILD ONLY', 512, L.sub[0], L.sub[1], { skew: 10, outline: GWPop.INK_BLUE() });
        var row = 0;
        function btn(plate, act, label, ink) {
            var y = L.btnY0 + L.btnDy * (row++);
            return pop.button({ plate: plate, x: L.btnX, y: y, w: L.btnW, h: L.btnH, hitH: L.btnH, act: act,
                label: label, cap: L.btnTxt, outline: ink, maxW: L.btnW * 0.68 });
        }
        var coins = btn('green', 'coins', '+' + gwFmtNum(GW_CHEAT_COINS) + ' COINS', GWPop.INK_GREEN());
        var done = btn('blue', 'done', 'COMPLETE MISSIONS', GWPop.INK_BLUE());
        // anh 05/11: "Thêm cheat full booster và reset. Cheat mở all map"
        var boost = btn('green', 'boost', 'FULL BOOSTERS', GWPop.INK_GREEN());
        var unlock = btn('blue', 'unlock', 'UNLOCK ALL STAGES', GWPop.INK_BLUE());
        var reset = btn('red', 'reset', 'RESET ALL DATA', GWPop.INK_RED());

        function close() {
            if (self._cheatPop !== pop) return;
            self._cheatPop = null;
            pop.close();
        }
        pop.root._close = close;
        pop.popIn(0.62, 0.30);

        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                if (event && event.stopPropagation) event.stopPropagation();
                var p = touch.getLocation(), h = pop.hit(p);
                if (h === coins) {
                    GWProfile.addCoins(GW_CHEAT_COINS);
                    GalaxyWingSoundEngine.playCoin();
                    close();
                    self._flyCoins(h.x + h.w / 2, h.y + h.h / 2, 10);
                    self._buildUI();
                } else if (h === done) {
                    GWProfile.cheatCompleteMissions();
                    GalaxyWingSoundEngine.playCoin();
                    close();
                    self._buildUI();
                } else if (h === boost || h === unlock || h === reset) {
                    if (h === boost) GWProfile.cheatMaxUpgrades();
                    else if (h === unlock) GWProfile.cheatUnlockAll();
                    else GWProfile.cheatReset();
                    GalaxyWingSoundEngine.playClaim();
                    close();
                    self._coinShown = GWProfile.coins();
                    self._buildUI();
                    // RESET = như máy mới cài: bật luôn DAILY ngày 1 như lần mở đầu (thử lại luồng chơi lần đầu)
                    if (h === reset && GWProfile.dailyStatus().canClaim) {
                        self.addChild(new GalaxyWingDaily(function () { self._buildUI(); }), 200);
                    }
                } else if (!pop.inside(p)) {
                    close();
                }
                return true;
            }
        });
        cc.eventManager.addListener(lis, pop.root);
    },

    /**
     * Xem rewarded ad để nạp quà vào ván. Nhận thưởng -> bật cờ boost bền
     * (GWProfile); đóng ads -> vẽ lại sảnh và BÁO cho biết vừa được gì.
     *
     * Dựng lại ở khung hình SAU chứ không ngay trong callback của SDK quảng cáo.
     * Lúc callback chạy, activity quảng cáo còn đang tháo và context GL chưa
     * chắc đã trả về; ccui.Text dựng đúng lúc đó có lần ra một nhãn trống — đúng
     * hiện tượng "xem quảng cáo xong thỉnh thoảng mất text". Lùi một nhịp là
     * dựng trên context đã ổn định.
     */
    _buyBoost: function () {
        var self = this;
        MyGameAds.getInstance().showRewardedForReward(
            function () {
                GWProfile.grantLaunchBoost();
                GalaxyWingSoundEngine.playClaim();
                Analytics.logEvent('gw_boost_armed', 'count');
                self._boostToast = true;
            },
            function () {
                self.scheduleOnce(function () {
                    // Lần dựng này vẽ tàu ở bậc CHƯA boost: món quà còn phải bay
                    // lên tới nơi rồi tàu mới đổi (_upgradeTitleShip). Dựng sẵn
                    // tàu mới rồi mới cho quà bay tới là kể chuyện ngược — người
                    // chơi thấy kết quả trước cả nguyên nhân.
                    self._holdShipTier = !!self._boostToast;
                    self._buildUI();
                    self._holdShipTier = false;
                    if (self._boostToast) {
                        self._boostToast = false;
                        self._showBoostGrant();
                    }
                }, 0);
            });
    },

    /**
     * Khoe ba món vừa đổi được bằng quảng cáo: ba VẬT PHẨM THẬT nảy ra giữa
     * sảnh, đứng lại cho đọc, rồi bay về nút BOOST.
     *
     * Trước đây chỗ này chỉ có một dòng chữ trôi qua. Người chơi ngồi hết ba
     * mươi giây quảng cáo, quay lại thấy đúng một dòng chữ mờ dần ở giữa màn —
     * phản hồi mỏng hơn phần thưởng, và anh cũng báo là "xem xong không thấy
     * gì". Ba món hiện đúng hình vật phẩm rơi trong ván, nên lát vào ván nhìn
     * thấy chúng là nhận ra ngay.
     *
     * Bay LÊN TÀU TIÊU ĐỀ, và tàu đổi hình ngay lúc món đầu tiên chạm tới. Bản
     * trước bay về nút BOOST — đúng chỗ vừa đổi chữ sang POWER-UP READY, nhưng
     * hoá ra là chọn sai: quà bay vào một cái NÚT thì không nói được nó biến
     * thành cái gì, người chơi vẫn phải tự suy. Bay lên tàu rồi tàu lột xác
     * ngay tại chỗ thì câu chuyện tự khép: đây là đồ, đây là chỗ nó đi vào,
     * đây là kết quả.
     */
    _showBoostGrant: function () {
        var self = this, L = GW_POP.armed;
        var toX = this._shipPos ? this._shipPos.x : this._W / 2;
        var toY = this._shipPos ? this._shipPos.y : this._H - 96;
        var hold = 0.9;

        // Màn lọc tối phủ cả sảnh trong lúc khoe đồ. Sảnh đầy nút màu và bảng
        // nhiệm vụ, ba món đặt lên đó bị chìm nghỉm; hạ sáng nền xuống là mắt bám
        // ngay vào bảng thưởng.
        var veil = new cc.LayerColor(cc.color(4, 8, 22, 0), this._W, this._H);
        this.addChild(veil, 305);
        veil.runAction(cc.sequence(
            cc.fadeTo(0.18, 170),
            cc.delayTime(hold + 0.9),
            cc.fadeTo(0.30, 0),
            cc.removeSelf()
        ));

        // Bảng POWER-UP ARMED theo mockup pop_1 (GWPop, GW_POP.armed): tiêu đề, dòng "FOR
        // NEXT RUN" (quà dùng cho VÁN SAU chứ không phải ngay bây giờ) và ba ô. Bảng vào/ra
        // bằng PHÓNG chứ không bằng mờ: phóng thì chắc chắn chạy trên mọi con của card.
        var pop = GWPop.open(this, 306, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 0 });
        var card = pop.card;
        pop.put('t_armed', 512, L.title[0], L.title[1], 0, 2);
        pop.text('FOR NEXT RUN', L.sub[0], L.sub[1], L.sub[2], { skew: 10, outline: GWPop.INK_BLUE() });
        pop.put('line_c', L.lines[0][0], L.lines[0][1], L.lines[2], 0, 2);
        pop.put('line_c', L.lines[1][0], L.lines[1][1], L.lines[2], 0, 2).setFlippedX(true);
        var labels = ['+1 GUN', '+1 DRONE', '+1 SHIELD'];
        for (var j = 0; j < L.slots.length; j++) {
            pop.put('slot', L.slots[j][0], L.slots[j][1], L.slot, 0, 1);
            pop.text(labels[j], L.icons[j][1], L.lblY, L.lblCap,
                     { skew: 10, color: cc.color(255, 236, 160), outline: GWPop.INK_BLUE() });
        }
        card.setScale(0.6);
        card.runAction(cc.sequence(
            cc.scaleTo(0.18, 1.0).easing(cc.easeBackOut()),
            cc.delayTime(hold + 0.9),
            cc.scaleTo(0.22, 0.6).easing(cc.easeBackIn()),
            cc.callFunc(function () { pop.close(); })
        ));

        // Ba món nằm NGOÀI card (thẳng trên sảnh, toạ độ màn) vì chúng còn phải bay
        // khỏi bảng lên TÀU TIÊU ĐỀ; tàu đổi hình ngay lúc món đầu tiên chạm tới, câu
        // chuyện tự khép: đây là đồ, đây là chỗ nó đi vào, đây là kết quả.
        for (var i = 0; i < L.icons.length; i++) {
            (function (ic, i) {
                // Sprite nằm trong một node BỌC, hiệu ứng phóng chạy trên node bọc:
                // cc.scaleTo đặt tỉ lệ TUYỆT ĐỐI, gọi thẳng lên sprite là mất tỉ lệ co.
                var holder = new cc.Node();
                holder.setPosition(pop.sx(ic[1]), pop.sy(ic[2]));
                holder.setScale(0);
                pop.put(ic[0], 0, 0, ic[3], 0, 1, holder);
                self.addChild(holder, 310);

                var appear = i * 0.13;
                holder.runAction(cc.sequence(
                    cc.delayTime(appear),
                    cc.scaleTo(0.22, 1.25).easing(cc.easeBackOut()),
                    cc.scaleTo(0.10, 1.0),
                    cc.delayTime(hold),
                    cc.spawn(cc.moveTo(0.45, cc.p(toX, toY)).easing(cc.easeIn(2)),
                             cc.scaleTo(0.45, 0.35)),
                    // Tàu lột xác đúng lúc món đầu tiên CHẠM TỚI, không phải lúc bấm
                    // nút. Ba món cùng bay nên hàm tự chặn gọi lại lần hai.
                    cc.callFunc(function () { self._upgradeTitleShip(); }),
                    cc.removeSelf()
                ));
            })(L.icons[i], i);
        }
    },

    /**
     * Đội hình tàu mà người chơi sẽ CẤT CÁNH với, tính đúng như GameLayer tính.
     *
     * Sảnh trước đây chỉ khoe mỗi thân tàu, mà thân tàu là một nửa sức mạnh: hai
     * con drone kèm hai bên bắn thêm hai làn đạn. Ai mua drone ở màn UPGRADES
     * xong quay ra sảnh thấy y hệt lúc chưa mua thì không tin là đã mua được.
     *
     * Luật nhân quà boost phải TRÙNG _applyLaunchBoost + _gainDrone bên
     * GameLayer, nếu không thì cái sảnh khoe một đằng vào trận ra một nẻo:
     *   - thân tàu lên một bậc (chặn ở GW_MAX_TIER),
     *   - còn chỗ trống thì THÊM một drone cấp 1,
     *   - hết chỗ thì NÂNG CẤP con yếu nhất (chặn ở GW_MAX_DRONE_LV).
     *
     * `changed` là chỉ số con drone vừa đổi (thêm mới hoặc lên cấp), để chỗ gọi
     * biết phải nhấn nháy con nào — đây chính là thứ người chơi kêu không thấy.
     * Không có gì đổi thì -1.
     */
    _titleShipState: function (forceBoost) {
        var tier = GWProfile.startTier();
        var lv = [];
        var n = Math.min(GW_MAX_DRONES, GWProfile.startDrones());
        for (var i = 0; i < n; i++) lv.push(1);   // drone mua sẵn luôn là cấp 1

        var changed = -1;
        if (forceBoost || (GWProfile.hasLaunchBoost() && !this._holdShipTier)) {
            tier = Math.min(GW_MAX_TIER, tier + 1);
            if (lv.length < GW_MAX_DRONES) {
                lv.push(1);
                changed = lv.length - 1;
            } else if (lv.length > 0) {
                var weak = 0;
                for (var j = 1; j < lv.length; j++) if (lv[j] < lv[weak]) weak = j;
                if (lv[weak] < GW_MAX_DRONE_LV) { lv[weak]++; changed = weak; }
            }
        }
        return { tier: tier, drones: lv, changed: changed };
    },

    /**
     * Dựng CỤM tàu tiêu đề (thân + drone) làm một node, tâm cụm ở (cx, cy).
     *
     * Gói cả cụm vào một node để mọi hiệu ứng — trượt băng lúc vào sảnh, cú nảy
     * lúc lên đời — tác động lên toàn đội hình một lượt, và để đổi đội hình chỉ
     * là dựng cụm mới rồi bỏ cụm cũ, khỏi phải gỡ từng mảnh.
     *
     * Mỗi sprite bọc trong một node riêng: cc.scaleTo đặt tỉ lệ TUYỆT ĐỐI, mà
     * sprite do GWAssets.make trả về đã mang sẵn tỉ lệ co từ tw — nhấn nháy
     * thẳng lên nó là ảnh bung về cỡ gốc (drone gốc 200+ điểm).
     *
     * try/catch từng món: thiếu một tấm ảnh thì mất đúng món đó, sảnh vẫn dựng
     * xong. Cụm này nằm ngay dưới tên game nên hỏng cả cụm là sảnh trông như lỗi.
     */
    _buildTitleShip: function (cx, cy, tw, forceBoost) {
        var g = new cc.Node();
        g.setPosition(cx, cy);

        var st = this._titleShipState(forceBoost);
        try {
            // Thân tàu sảnh to gần gấp đôi trong trận (mockup: 370/1024 bề ngang
            // màn), nên dùng tấm "hero" cắt riêng ở độ phân giải 5x (gw_hero_<role>,
            // khung 0 của cùng tờ Codex) thay cho tấm 3x của trận — tấm 3x phóng tới
            // cỡ này là nhoè viền. Tấm tĩnh nên cho nhấp nhô nhẹ như đang lơ lửng
            // chờ phóng; bọc trong node riêng để cú nảy lên đời không giẫm lên.
            var role = GWAssets.shipRole(st.tier);
            var ship = new cc.Sprite(GL_DIR + 'gw_hero_' + role + '.webp');
            var cs = ship.getContentSize();
            if (!(cs.width > 0)) throw new Error('no hero');
            ship.setScale(tw * GWAssets.heroScale(st.tier) / cs.width);
            // ĐUNG ĐƯA (chủ dự án 04/11: "giữ tàu bay to, có action đung đưa"): ba nhịp
            // lệch chu kỳ nhau trên ba node lồng — nghiêng thân ±2.4°, trôi ngang ±5,
            // nhấp nhô ±5. Chu kỳ 3.6 / 4.4 / 2.8 giây không là bội của nhau nên không
            // bao giờ trùng đỉnh, mắt không bắt ra vòng lặp. Mỗi action một node riêng:
            // rotateTo/moveBy chung một node thì nhịp nọ đè nhịp kia.
            var sway = new cc.Node(), drift = new cc.Node(), bob = new cc.Node();
            sway.addChild(ship);
            GWAssets.heroLights(sway, role, ship.getScale());
            bob.addChild(sway);
            drift.addChild(bob);
            sway.setRotation(-2.4);
            sway.runAction(cc.repeatForever(cc.sequence(
                cc.rotateTo(1.8, 2.4).easing(cc.easeSineInOut()),
                cc.rotateTo(1.8, -2.4).easing(cc.easeSineInOut()))));
            drift.setPositionX(-5);
            drift.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(2.2, 10, 0).easing(cc.easeSineInOut()),
                cc.moveBy(2.2, -10, 0).easing(cc.easeSineInOut()))));
            bob.runAction(cc.repeatForever(cc.sequence(
                cc.moveBy(1.4, 0, 5).easing(cc.easeSineInOut()),
                cc.moveBy(1.4, 0, -5).easing(cc.easeSineInOut()))));
            g.addChild(drift, 2);
        } catch (ex) {
            try {
                var ship2 = GWAssets.make(GWAssets.shipRole(st.tier), { tw: tw });
                ship2.setPosition(0, 0);
                g.addChild(ship2, 2);
            } catch (ex1) { /* thiếu ảnh thân tàu thì tên game vẫn còn */ }
        }

        // Drone kèm hai bên, hơi lùi về sau — đúng thế đứng trong trận
        // (GW_DRONE_OFFSET/GW_DRONE_HALF), và con đầu tiên ở BÊN TRÁI như
        // _addDroneSprite (side = idx % 2 === 0 ? -1 : 1). Khoảng cách + cỡ đo
        // trên mockup sảnh: drone cách tâm 0,75 thân tàu, rộng 0,38 thân tàu.
        var dx = tw * 0.75, dw = Math.round(tw * 0.38);
        g.gwDrones = [];
        for (var i = 0; i < st.drones.length; i++) {
            try {
                var holder = new cc.Node();
                holder.setPosition((i % 2 === 0 ? -1 : 1) * dx, -tw * 0.04);
                var d = GWAssets.make(GWAssets.droneRole(st.drones[i]), { tw: dw });
                d.setPosition(0, 0);
                // drone nhấp nhô riêng, lệch nhịp tàu và lệch nhau (node con: holder còn
                // nhận cú nhấn nháy lúc lên cấp)
                var dbob = new cc.Node();
                dbob.addChild(d);
                dbob.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(1.1 + i * 0.25, 0, 4).easing(cc.easeSineInOut()),
                    cc.moveBy(1.1 + i * 0.25, 0, -4).easing(cc.easeSineInOut()))));
                holder.addChild(dbob);
                g.addChild(holder, 1);
                g.gwDrones.push(holder);
            } catch (ex2) { g.gwDrones.push(null); }
        }
        g.gwChanged = st.changed;
        g.gwTier = st.tier;
        return g;
    },

    /**
     * Đổi cụm tàu tiêu đề sang đội hình vừa đổi được bằng quảng cáo, kèm cú nảy.
     *
     * Dựng lại CẢ CỤM chứ không chỉ thay mỗi thân tàu như bản cũ: quà boost gồm
     * một bậc thân tàu VÀ một con drone, mà bản cũ chỉ đổi thân — người chơi
     * thấy máy bay đổi hình còn drone thì không, tưởng mất quà. Con drone vừa
     * được thêm/lên cấp còn ăn thêm một cú nhấn nháy riêng sau khi cụm hạ cánh,
     * vì nó nhỏ và nằm ngoài rìa, lẫn vào cú nảy chung thì mắt không bắt kịp.
     *
     * Cụm mới thả THẲNG lên layer chứ không vào băng chrome: nó chỉ sống tới lần
     * _buildUI kế tiếp — lần đó cờ boost đã bật nên cụm dựng lại đúng đội hình
     * này — và _buildUI có một dòng gỡ riêng cho nó.
     */
    _upgradeTitleShip: function () {
        // Ba món cùng bay tới nên hàm này bị gọi ba lần; chỉ đổi một lần.
        if (this._shipSwapped || !this._shipPos) return;
        this._shipSwapped = true;

        var g = this._buildTitleShip(this._shipPos.x, this._shipPos.y,
                                     this._shipTw || GW_TITLE_SHIP_TW, true);
        this.addChild(g, 312);
        this._shipSwap = g;

        // Cụm cũ ẩn đi chứ không gỡ: nó là con của chrome, _buildUI sẽ dọn.
        if (this._shipGroup) this._shipGroup.setVisible(false);

        g.setScale(0.55);
        g.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.30).easing(cc.easeBackOut()),
            cc.scaleTo(0.14, 1.0)));

        // HẠ ĐỘ SÂU sau khi khoe xong. z 312 ở trên là để cụm tàu nổi lên trên
        // màn lọc tối (z 305) và tấm thẻ khoe quà (306) - nếu không thì cú lột
        // xác diễn ra sau tấm màn, người chơi không thấy gì.
        //
        // Nhưng cụm này SỐNG TỚI TẬN lần _buildUI kế tiếp, mà mở màn UPGRADES
        // không gọi _buildUI (nó chỉ chồng một lớp phủ z 210 lên sảnh). Để
        // nguyên 312 thì con tàu ngồi đè lên chính màn UPGRADES - đúng lỗi anh
        // thấy: vừa xem xong quảng cáo, vào nâng cấp là thấy tàu nằm trên bảng.
        //
        // 1.0 giây là mốc an toàn: màn lọc tối tan hết ở khoảng 0.61 giây sau
        // lúc này, cú nảy của drone xong ở 0.68. Hạ xuống 7 - trên hai lớp sảnh
        // (chrome 5, chữ 6) nên tàu vẫn hiện đủ, mà dưới xa mọi lớp phủ.
        g.runAction(cc.sequence(cc.delayTime(1.0), cc.callFunc(function () {
            g.setLocalZOrder(7);
        })));

        var dn = (g.gwChanged >= 0 && g.gwDrones) ? g.gwDrones[g.gwChanged] : null;
        if (dn) {
            var self = this;
            dn.setScale(0);
            dn.runAction(cc.sequence(
                // chờ hết cú nảy của cả cụm (0.30) rồi mới bung, để hai chuyển
                // động không chồng lên nhau thành một mớ rung
                cc.delayTime(0.34),
                cc.scaleTo(0.20, 1.45).easing(cc.easeBackOut()),
                cc.scaleTo(0.14, 1.0),
                cc.callFunc(function () {
                    try {
                        // toạ độ tia sáng tính trong hệ của LAYER, mà dn nằm
                        // trong cụm — cộng tâm cụm vào chỗ đứng của nó
                        GWAssets.burst('flash', self,
                            self._shipPos.x + dn.getPositionX(),
                            self._shipPos.y + dn.getPositionY(),
                            { scale: 0.9, z: 313 });
                    } catch (e) { /* không có ảnh flash thì thôi */ }
                })
            ));
        }

        try { GWAssets.burst('flash', this, this._shipPos.x, this._shipPos.y,
                             { scale: 1.6, z: 311 }); } catch (ex2) { /* không có ảnh flash thì thôi */ }
        GalaxyWingSoundEngine.playTierUp();
    },

    /**
     * Bầy xu BUNG RA tại (fromX,fromY), đứng lại một nhịp rồi mới bay về ô ví
     * (góc trên phải), mỗi xu kéo theo hai bản mờ chậm pha -> thành vệt đuôi mờ.
     * Vẽ thẳng lên layer sảnh ở z cao nên _buildUI (chỉ dọn _uiChrome/_uiTxt)
     * không xoá mất giữa chừng.
     *
     * Nhịp ĐỨNG LẠI (GW_COIN_HOLD) là phần thêm sau: bản cũ xu vọt đi ngay từ
     * khung hình đầu, mà lúc đó mắt còn đang ở chỗ ngón tay vừa bấm và popup
     * vừa đóng — nhìn lên chỉ kịp thấy vệt sáng đã ở góc màn. Cho chúng bung ra,
     * nảy một cái, đứng nửa giây thì mắt bắt kịp "mình vừa nhặt được cái này"
     * trước khi đường bay bắt đầu. Đúng nhịp mà game gacha nào cũng dùng.
     */
    _flyCoins: function (fromX, fromY, count) {
        var self = this;
        // xu trong ví (_buildUI ghi lại theo mockup)
        var toX = this._coinTarget ? this._coinTarget.x : this._W - 130;
        var toY = this._coinTarget ? this._coinTarget.y : this._H - this._st - 33;
        count = Math.max(1, Math.min(10, count || 6));
        var dur = 0.55;
        var hold = 0.55;      // đứng lại bao lâu trước khi bay
        var pop  = 0.18;      // bung ra + nảy
        // Con số trên ví đợi xu HẠ CÁNH mới nhảy. Trước đây _buildUI đọc thẳng
        // GWProfile.coins() nên số đã cộng xong ngay lúc bấm CLAIM: bầy xu bay
        // về một ô đã hiện sẵn con số mới, mắt không nối được hai việc với nhau.
        this._coinPending = true;
        this.scheduleOnce(function () { self._coinLand(); },
            (count - 1) * 0.05 + hold + dur * 0.72);
        for (var i = 0; i < count; i++) {
            (function (i) {
                var delay = i * 0.05;
                // Chỗ bung ra toả theo hình tròn chứ không rắc ngẫu nhiên trong
                // một ô chữ nhật: toả tròn thì nhìn ra "nổ tung ra từ chỗ vừa
                // bấm", rắc trong ô thì ra "một vốc xu bị đổ".
                var ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
                var rad = 26 + Math.random() * 16;
                var sx = fromX + Math.cos(ang) * rad;
                var sy = fromY + Math.sin(ang) * rad * 0.6;
                // xu chính rõ + hai bản mờ trễ pha = đuôi mờ phía sau
                var ghosts = [
                    { op: 255, lag: 0.0 },
                    { op: 120, lag: 0.06 },
                    { op: 55,  lag: 0.12 }
                ];
                for (var g = 0; g < ghosts.length; g++) {
                    (function (gh, isMain) {
                        var c;
                        try { c = GWUi.coin(16); } catch (e) { return; }
                        c.setPosition(sx, sy);
                        self.addChild(c, 300);

                        // Chỉ xu CHÍNH hiện trong lúc đứng chờ. Hai bản mờ mà
                        // cũng hiện thì suốt nửa giây đứng yên chúng nằm chồng
                        // đúng lên xu chính, thành ra một cục xu dày cộm sáng
                        // hơn hẳn — đuôi mờ chỉ có nghĩa khi đang di chuyển.
                        var pre;
                        if (isMain) {
                            // GWUi.coin dùng setScale để co ảnh về 16px, nên tỉ
                            // lệ gốc KHÁC 1 — phải nhân vào, không được gán
                            // thẳng cc.scaleTo(…, 1.15) như node thường.
                            var s0 = c.getScale();
                            c.setScale(s0 * 0.2);
                            c.setOpacity(gh.op);
                            pre = cc.sequence(
                                cc.delayTime(delay),
                                cc.scaleTo(pop * 0.6, s0 * 1.25).easing(cc.easeOut(2)),
                                cc.scaleTo(pop * 0.4, s0).easing(cc.easeBackOut()),
                                cc.delayTime(hold - pop)
                            );
                        } else {
                            c.setOpacity(0);
                            pre = cc.sequence(
                                cc.delayTime(delay + hold + gh.lag),
                                cc.callFunc(function () { c.setOpacity(gh.op); })
                            );
                        }

                        c.runAction(cc.sequence(
                            pre,
                            cc.spawn(
                                // Vòng cung: xu vọt lên rồi mới quặt vào ví.
                                // Đường thẳng nhìn ra như bị hút, đường cong
                                // nhìn ra như được ném — nhẹ hơn, đỡ máy móc.
                                cc.bezierTo(dur, [
                                    cc.p(sx + (toX - sx) * 0.25, sy + 90),
                                    cc.p(sx + (toX - sx) * 0.75, toY + 60),
                                    cc.p(toX, toY)
                                ]),
                                cc.sequence(cc.delayTime(dur * 0.6),
                                    cc.fadeOut(dur * 0.4))
                            ),
                            cc.removeSelf()
                        ));
                    })(ghosts[g], g === 0);
                }
            })(i);
        }
    },

    /**
     * Xu đã tới ví: giật ô ví một cái rồi cho con số BÒ lên số mới.
     *
     * Trước đây chỗ này chỉ gán thẳng chuỗi số rồi nảy nhãn. Nảy nhãn báo được
     * "có gì đó vừa đổi" nhưng không báo được ĐỔI BAO NHIÊU — mắt đọc số cũ ở
     * khung hình này, số mới ở khung hình sau, còn phần thưởng thì phải tự trừ
     * trong đầu. Số bò lên thì chính quãng bò là phần thưởng, đọc ra ngay.
     */
    _coinLand: function () {
        this._coinPending = false;
        this._shakeWallet();
        this._rollCoinTo(GWProfile.coins());
    },

    /**
     * Giật ô ví. Ba mảnh (pill, xu, số) giật CÙNG một đường nên nhìn ra là cả ô
     * bị nện chứ không phải ba thứ rung rời rạc.
     *
     * Dịch bằng moveBy chứ không moveTo, và tổng các bước đúng bằng không nên
     * kết thúc là về đúng chỗ cũ; _wallet còn giữ chỗ đứng gốc để kéo về khi
     * cú giật này chen ngang một cú giật trước còn dở.
     */
    _shakeWallet: function () {
        var parts = this._wallet;
        if (!parts || !parts.length) return;
        var steps = [
            [0, 6], [-5, -9], [6, 7], [-4, -5], [3, 1]
        ];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            if (!p.n || !p.n.getParent()) continue;
            p.n.stopAllActions();
            p.n.setPosition(p.x, p.y);
            var seq = [];
            for (var s = 0; s < steps.length; s++) {
                seq.push(cc.moveBy(s === 0 ? 0.04 : 0.05, cc.p(steps[s][0], steps[s][1])));
            }
            p.n.runAction(cc.sequence(seq));
        }
    },

    /**
     * Cho con số trên ví bò từ chỗ đang hiện tới `target`.
     *
     * Thời lượng bám theo lượng chênh nhưng chặn trong 0.35..0.9 giây: nhận 20
     * xu mà bò đúng bằng thời gian nhận 2000 xu thì món nhỏ lê thê, còn bò theo
     * đúng tỉ lệ thì món to mất mấy giây — người chơi đã bấm sang màn khác, chỗ
     * chạy số diễn cho ghế trống.
     *
     * Bò bằng `update` của sảnh (đã scheduleUpdate sẵn cho nền) chứ không bằng
     * cc.ActionInterval: nhãn là ccui.Text, giá trị cần đổi là CHUỖI, không có
     * action nào nội suy chuỗi được.
     */
    _rollCoinTo: function (target) {
        this._coinShown = Math.round(this._coinShown);
        if (!this._coinLbl || target === this._coinShown) {
            this._coinShown = target;
            this._coinRoll = null;
            if (this._coinLbl) this._coinLbl.setString(gwFmtNum(target));
            return;
        }
        var diff = Math.abs(target - this._coinShown);
        this._coinRoll = {
            from: this._coinShown,
            to: target,
            t: 0,
            dur: Math.max(0.35, Math.min(0.9, 0.30 + diff * 0.004))
        };
    },

    /** Một nhịp của cú bò số; gọi từ update. */
    _tickCoinRoll: function (dt) {
        var r = this._coinRoll;
        if (!r) return;
        // Nhãn bị dựng lại (đổi tab, mua đồ) thì bỏ cú bò: _buildUI đã in số
        // thật lên rồi, bò tiếp là kéo ngược con số về chỗ cũ.
        if (!this._coinLbl || !this._coinLbl.getParent()) { this._coinRoll = null; return; }
        r.t += dt;
        var k = Math.min(1, r.t / r.dur);
        // easeOut bậc hai: chạy vọt lúc đầu rồi thắng dần về đích. Chạy đều thì
        // đoạn cuối trông như treo máy, mắt chờ mãi mới thấy nó dừng.
        k = 1 - (1 - k) * (1 - k);
        this._coinShown = Math.round(r.from + (r.to - r.from) * k);
        this._coinLbl.setString(gwFmtNum(this._coinShown));
        if (r.t >= r.dur) {
            this._coinShown = r.to;
            this._coinLbl.setString(gwFmtNum(r.to));
            this._coinRoll = null;
            // Cái nảy chốt hạ, đặt Ở CUỐI cú bò chứ không ở đầu: nó là dấu chấm
            // câu "xong, đây là số của anh", để ở đầu thì nó nảy trong lúc số
            // còn đang chạy, hai chuyển động chồng nhau thành nhiễu.
            this._coinLbl.stopAllActions();
            this._coinLbl.setScale(1);
            this._coinLbl.runAction(cc.sequence(
                cc.scaleTo(0.09, 1.30),
                cc.scaleTo(0.15, 1.0).easing(cc.easeBackOut())
            ));
        }
    }
});


/**
 * GalaxyWingDaily — popup điểm danh hàng ngày (mockup pop_1, GWPop + GW_POP.daily).
 *
 * Lưới 6 ô ngày (3x2) + ô ngày 7 có rương; ô hôm nay khung vàng sáng, ngày đã nhận có
 * dấu tích. Hai nút: CLAIM nhận thường, hoặc x2 xem quảng cáo nhân đôi (chỉ hiện khi có
 * rewarded sẵn; không có thì CLAIM đứng giữa). onDone gọi lại để Lobby vẽ lại ví coin.
 */
var GalaxyWingDaily = cc.Layer.extend({

    ctor: function (onDone) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._onDone = onDone || function () {};
        this._claimed = false;
        this._pop = null;

        var self = this;
        GWUi.preload(function () { self._build(); });
        this._initTouch();
        return true;
    },

    _build: function () {
        if (this._pop) this._pop.close();
        var L = GW_POP.daily;
        var pop = GWPop.open(this, 1, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 200 });
        this._pop = pop;
        var INK = GWPop.INK_BLUE(), GOLD = GWPop.GOLD();

        var st = GWProfile.dailyStatus();
        var rewards = GWProfile.dailyRewards();
        pop.put('t_daily', 512, L.title[0], L.title[1], 0, 2);

        // "DAY n" trắng + "STREAK n" vàng thành MỘT khối canh giữa, hai vạch cam hai bên.
        var dl = pop.text('DAY ' + st.day, 512, L.head[0], L.head[1], { ax: 0, skew: 10, outline: INK });
        var sl = pop.text('STREAK ' + st.streak, 512, L.head[0], L.head[1],
                          { ax: 0, skew: 10, color: GOLD, outline: INK });
        var w1 = dl.getContentSize().width, w2 = sl.getContentSize().width, gap = L.head[2] * pop.k;
        dl.setPositionX(-(w1 + gap + w2) / 2);
        sl.setPositionX(-(w1 + gap + w2) / 2 + w1 + gap);
        pop.put('line_o', L.lines[0][0], L.lines[0][1], L.lines[2], 0, 2);
        pop.put('line_o', L.lines[1][0], L.lines[1][1], L.lines[2], 0, 2).setFlippedX(true);

        // 6 ô ngày. Nhớ chỗ xu của ĐÚNG ô hôm nay: nhận xong bầy xu xuất phát từ đây bay
        // lên ví. Bay từ nút CLAIM thì không nói được là nhận của ngày nào.
        for (var i = 0; i < 6; i++) {
            var cx = L.colX[i % 3], cy = L.rowY[Math.floor(i / 3)];
            var isToday = (i + 1 === st.day);
            pop.put(isToday ? 'card_on' : 'card', cx, cy, isToday ? L.cardOn : L.card, 0, 1);
            pop.text('DAY ' + (i + 1), cx, cy + L.dayDy, L.dayCap, { outline: INK });
            pop.put('pile', cx, cy + L.pileDy, L.pile, 0, 2);
            pop.text('' + rewards[i], cx, cy + L.amtDy, L.amtCap, { skew: 10, color: GOLD, outline: INK });
            if (i + 1 < st.day) pop.put('check', cx + L.check[0], cy + L.check[1], L.check[2], 0, 3);
            if (isToday) this._todayCoin = cc.p(pop.sx(cx), pop.sy(cy + L.pileDy));
        }
        // ô ngày 7: rương bên trái (vẽ sẵn trong tấm), nhãn + xu + số bên phải
        pop.put('card7', L.card7[0], L.card7[1], L.card7[2], 0, 1);
        pop.text('DAY 7', L.day7[0], L.day7[1], L.day7[2], { outline: INK });
        pop.put('pile7', L.pile7[0], L.pile7[1], L.pile7[2], 0, 2);
        pop.text('' + rewards[6], L.amt7[0], L.amt7[1], L.amt7[2], { skew: 10, color: GOLD, outline: INK });
        if (st.day === 7) this._todayCoin = cc.p(pop.sx(L.pile7[0]), pop.sy(L.pile7[1]));

        // nút nhận. Bỏ chữ "AD" khỏi nút x2: icon cuộn phim đã nói đúng chuyện đó rồi.
        var reward = st.reward, c = L.claim, x = L.x2, t = L.btnTxt;
        var canAd = MyGameAds.getInstance().isRewardedForRewardReady();
        pop.button({ plate: 'green', x: canAd ? c[0] : 512, y: c[1], w: c[2],
            hitW: c[3], hitH: c[4], act: 'claim1',
            label: 'CLAIM +' + reward, cap: t[0], outline: GWPop.INK_GREEN(), maxW: 360 });
        if (canAd) {
            pop.button({ plate: 'red', x: x[0], y: x[1], w: x[2], hitW: x[3], hitH: x[4], act: 'claim2',
                label: 'x2 +' + (reward * 2), cap: t[0], color: GOLD, outline: GWPop.INK_RED(),
                icon: 'film', iw: t[1], gap: t[2], shift: t[3], maxW: 250 });
        }

        this._popIn();
    },

    /** Popup nảy vào màn thay vì hiện đứng sẵn (card của GWPop đứng giữa màn). */
    _popIn: function () {
        if (this._poppedIn) return;
        this._poppedIn = true;

        var self = this;
        this._popBusy = true;
        this.scheduleOnce(function () { self._popBusy = false; }, 0.32);
        this._pop.popIn(0.62, 0.30);
    },

    _initTouch: function () {
        var self = this;
        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                // Chặn cứng thay vì trông vào swallowTouches: _finish() gỡ chính
                // listener này ngay giữa lúc nó đang chạy, mà cocos chỉ nuốt chạm
                // khi listener còn _isRegistered. Thiếu dòng này thì cú bấm CLAIM
                // đóng popup xong còn bấm xuyên trúng nút của Sảnh nằm ngay dưới.
                if (event && event.stopPropagation) event.stopPropagation();
                if (self._claimed) return true;
                // Khoá chạm trong lúc popup còn đang nảy vào: ô bấm ghi theo chỗ
                // đứng CUỐI, mà khung thì còn đang phóng dở - bấm lúc này là trúng
                // nút ở chỗ mắt chưa thấy nó.
                if (self._popBusy) return true;
                var h = self._pop ? self._pop.hit(touch.getLocation()) : null;
                if (h) self._onButton(h.act);
                return true;   // nuốt chạm ngoài nút: bắt buộc bấm một trong hai
            }
        });
        cc.eventManager.addListener(this._listener, this);

        // Back cứng khi popup điểm danh đang mở: NUỐT, không cho lọt xuống bật
        // popup "EXIT GAME?". Người chơi buộc bấm CLAIM để đóng.
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    _onButton: function (act) {
        var self = this;
        if (act === 'claim1') {
            var got = GWProfile.claimDaily(false);
            GalaxyWingSoundEngine.playClaim();
            Analytics.logEvent('gw_daily_claim', 'count');
            this._finish(got);
            return;
        }
        // claim2: xem ads nhân đôi. Chốt tiêu điểm danh chỉ khi có thưởng thật.
        this._claimed = true;
        var settled = false;
        var rewarded = false;
        // Thân hàm đi qua CasualAds.afterAd: _finish gỡ popup rồi cho xu bay về
        // ví, mà chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể
        // chưa về. Xem chú thích dài ở CasualAds.afterAd (#535) — cùng một bệnh
        // với chỗ _buyBoost đã vá bằng scheduleOnce ở trên.
        var settle = function () {
            if (settled) return;
            settled = true;
            CasualAds.afterAd(function () {
                if (rewarded) {
                    var got = GWProfile.claimDaily(true);
                    GalaxyWingSoundEngine.playClaim();
                    Analytics.logEvent('gw_daily_claim_x2', 'count');
                    self._finish(got);
                } else {
                    self._claimed = false;
                }
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) { this._claimed = false; }
    },

    _finish: function (got) {
        this._claimed = true;
        if (this._listener) { cc.eventManager.removeListener(this._listener); this._listener = null; }
        if (this._keyListener) { cc.eventManager.removeListener(this._keyListener); this._keyListener = null; }

        // Lấy sảnh TRƯỚC khi tự gỡ mình ra: sau removeFromParent thì getParent()
        // trả null, không còn chỗ nào thả bầy xu.
        var lobby = this.getParent();
        var from = this._todayCoin;
        this.removeFromParent();

        // Thả xu TRƯỚC _onDone: _onDone dựng lại sảnh, mà _flyCoins mới là chỗ
        // hạ cờ giữ số coin đứng yên. Gọi ngược lại là ví nhảy số ngay lúc bầy
        // xu còn chưa rời ô ngày hôm nay.
        if (lobby && from && got > 0 && lobby._flyCoins) {
            lobby._flyCoins(from.x, from.y, Math.min(10, 4 + Math.round(got / 40)));
        }
        this._onDone();
    }
});
