/**
 * Contra Clone - Cocos2d-JS JSB Port
 * ContraGameLayer.js - Main game layer (đào sâu)
 * Renderer: cc.DrawNode (JSB / Win32 simulator compatible)
 * NO canvas API, NO ctx, NO document, NO requestAnimationFrame
 *
 * Chẩn đoán bản cũ: 1) hoàn toàn im lặng, 2) chỉ có một loại súng,
 * 3) địch chỉ đi thẳng hoặc đứng bắn, 4) chết là quay đầu màn — không checkpoint,
 * 5) boss không có pha đánh, 6) không juice nào sau khi giết địch.
 *
 * Sửa: 5 loại vũ khí thay nhau, 2 kiểu địch mới (jumper/sniper),
 * boss 3 pha, checkpoint mỗi 1/3 màn, chuỗi giết thưởng điểm,
 * popup điểm nổi, flash màn hình, lưu bestScore localStorage.
 */

// =========================================================
//  STAGE CONFIGURATION
// =========================================================
// Enemy types:
//   0=soldier (patrol + shoot)
//   1=gunner  (stationary, shoots aimed)
//   2=turret  (stationary, shoots fast)
//   3=jumper  (patrol + periodic leap toward player)
//   4=sniper  (stationary, slow but very long range)
// Weapon crates generated automatically in _buildLevel.
// Checkpoints at 1/3 and 2/3 of worldWidth.

var CONTRA_STAGES = (function () {

    var s1 = {
        name: "JUNGLE I",
        skyTopC:  cc.color(60,  140, 80),
        skyBotC:  cc.color(90,  180, 100),
        groundC:  cc.color(40,  100, 40),
        dirtC:    cc.color(60,  40,  20),
        platC:    cc.color(50,  110, 50),
        platTopC: cc.color(80,  160, 70),
        platforms: [
            [300,  80,  160, 20], [600,  120, 128, 20], [900,  80,  192, 20],
            [1200, 160, 128, 20], [1500, 100, 160, 20], [1800, 140, 128, 20],
            [2100, 80,  192, 20], [2500, 120, 128, 20], [2800, 80,  160, 20],
            [3100, 160, 128, 20], [3400, 100, 192, 20], [3700, 120, 128, 20]
        ],
        enemies: [
            [400,  0,   0], [700,  0,   0], [1000, 0,   1],
            [1300, 0,   0], [1600, 0,   0], [1900, 0,   1],
            [2200, 0,   0], [2600, 0,   0], [2900, 0,   1],
            [3200, 0,   0], [3500, 0,   0], [3800, 0,   2],
            [600,  120, 1], [1200, 160, 2], [2100, 80,  2],
            [3100, 160, 2]
        ],
        worldWidth: 4200
    };

    var s2 = {
        name: "JUNGLE II",
        skyTopC:  cc.color(10,  15,  30),
        skyBotC:  cc.color(20,  30,  50),
        groundC:  cc.color(30,  60,  30),
        dirtC:    cc.color(40,  30,  15),
        platC:    cc.color(35,  70,  35),
        platTopC: cc.color(55,  100, 55),
        platforms: [
            [250,  80,  128, 20], [550,  150, 160, 20], [850,  80,  128, 20],
            [1150, 200, 160, 20], [1450, 100, 128, 20], [1750, 160, 192, 20],
            [2050, 80,  128, 20], [2350, 200, 160, 20], [2700, 100, 128, 20],
            [3000, 160, 192, 20], [3350, 80,  128, 20], [3650, 140, 160, 20]
        ],
        enemies: [
            [350,  0,   0], [650,  0,   1], [950,  0,   0],
            [1250, 0,   1], [1550, 0,   0], [1850, 0,   1],
            [2150, 0,   0], [2450, 0,   1], [2750, 0,   0],
            [3050, 0,   1], [3400, 0,   0], [3700, 0,   1],
            [550,  150, 2], [1150, 200, 2], [2350, 200, 2],
            [3000, 160, 2]
        ],
        worldWidth: 4300
    };

    var s3 = {
        name: "WATERFALL",
        skyTopC:  cc.color(30,  80,  140),
        skyBotC:  cc.color(60,  120, 180),
        groundC:  cc.color(50,  100, 60),
        dirtC:    cc.color(40,  60,  80),
        platC:    cc.color(55,  90,  130),
        platTopC: cc.color(90,  140, 180),
        platforms: [
            [200,  60,  96,  20], [400,  130, 96,  20], [600,  60,  96,  20],
            [800,  190, 96,  20], [1000, 60,  128, 20], [1200, 140, 96,  20],
            [1400, 220, 96,  20], [1600, 80,  128, 20], [1850, 160, 96,  20],
            [2100, 60,  96,  20], [2350, 220, 128, 20], [2600, 100, 96,  20],
            [2850, 180, 96,  20], [3100, 60,  128, 20], [3400, 140, 96,  20],
            [3700, 200, 96,  20]
        ],
        enemies: [
            [300,  0,   0],  [500,  130, 1], [700,  0,   3],
            [900,  190, 2],  [1100, 0,   1], [1300, 140, 0],
            [1500, 220, 2],  [1700, 0,   3], [1950, 160, 0],
            [2200, 0,   0],  [2450, 220, 2], [2700, 100, 1],
            [2950, 180, 2],  [3200, 0,   3], [3500, 140, 1],
            [3800, 200, 2]
        ],
        worldWidth: 4400
    };

    var s4 = {
        name: "BASE I",
        skyTopC:  cc.color(30,  30,  30),
        skyBotC:  cc.color(50,  50,  50),
        groundC:  cc.color(80,  80,  80),
        dirtC:    cc.color(60,  60,  60),
        platC:    cc.color(100, 100, 100),
        platTopC: cc.color(140, 140, 140),
        platforms: [
            [300,  100, 192, 20], [650,  80,  160, 20], [1000, 160, 128, 20],
            [1350, 100, 192, 20], [1700, 80,  160, 20], [2050, 200, 128, 20],
            [2400, 100, 160, 20], [2750, 80,  192, 20], [3100, 160, 128, 20],
            [3450, 100, 160, 20], [3800, 80,  128, 20]
        ],
        enemies: [
            [400,  0,   1],  [700,  0,   1],  [1050, 0,   4],
            [1400, 0,   1],  [1750, 0,   4],  [2100, 0,   1],
            [2450, 0,   1],  [2800, 0,   4],  [3150, 0,   1],
            [3500, 0,   1],  [3850, 0,   2],
            [650,  80,  2],  [1350, 100, 2],  [2400, 100, 2],
            [3100, 160, 2],  [3800, 80,  2]
        ],
        worldWidth: 4500
    };

    var s5 = {
        name: "SNOW FIELD",
        skyTopC:  cc.color(180, 210, 240),
        skyBotC:  cc.color(210, 230, 255),
        groundC:  cc.color(220, 235, 250),
        dirtC:    cc.color(160, 190, 220),
        platC:    cc.color(200, 220, 245),
        platTopC: cc.color(240, 248, 255),
        platforms: [
            [250,  60,  128, 20], [550,  160, 96,  20], [800,  60,  128, 20],
            [1100, 220, 96,  20], [1400, 80,  160, 20], [1700, 160, 128, 20],
            [2000, 60,  96,  20], [2300, 220, 128, 20], [2650, 80,  96,  20],
            [2950, 160, 128, 20], [3300, 60,  96,  20], [3600, 200, 128, 20]
        ],
        enemies: [
            [350,  0,   0],  [650,  160, 3],  [900,  0,   1],
            [1200, 220, 1],  [1500, 0,   3],  [1800, 160, 0],
            [2100, 0,   1],  [2400, 220, 4],  [2750, 0,   3],
            [3050, 160, 0],  [3400, 0,   4],  [3700, 200, 2],
            [550,  160, 2],  [1100, 220, 2],  [2300, 220, 2],
            [2950, 160, 2]
        ],
        worldWidth: 4500
    };

    var s6 = {
        name: "ALIEN FOREST",
        skyTopC:  cc.color(40,  0,   60),
        skyBotC:  cc.color(70,  10,  100),
        groundC:  cc.color(60,  20,  80),
        dirtC:    cc.color(40,  10,  60),
        platC:    cc.color(80,  30,  110),
        platTopC: cc.color(130, 60,  170),
        platforms: [
            [200,  100, 96,  20], [450,  200, 128, 20], [700,  80,  96,  20],
            [950,  240, 128, 20], [1200, 100, 160, 20], [1550, 180, 96,  20],
            [1800, 60,  128, 20], [2100, 240, 96,  20], [2400, 120, 128, 20],
            [2700, 60,  96,  20], [3000, 200, 128, 20], [3350, 80,  96,  20],
            [3650, 160, 128, 20], [3950, 60,  96,  20]
        ],
        enemies: [
            [300,  0,   0],  [500,  200, 3],  [800,  0,   0],
            [1050, 240, 4],  [1300, 0,   1],  [1650, 180, 3],
            [1900, 0,   4],  [2200, 240, 1],  [2500, 0,   3],
            [2800, 0,   1],  [3100, 200, 2],  [3450, 0,   4],
            [3750, 160, 1],  [4050, 0,   2],
            [450,  200, 2],  [950,  240, 2],  [2100, 240, 2]
        ],
        worldWidth: 4600
    };

    var s7 = {
        name: "LAVA BASE",
        skyTopC:  cc.color(100, 20,  0),
        skyBotC:  cc.color(160, 50,  10),
        groundC:  cc.color(120, 40,  10),
        dirtC:    cc.color(80,  20,  5),
        platC:    cc.color(150, 50,  15),
        platTopC: cc.color(200, 80,  20),
        platforms: [
            [250,  80,  96,  20], [500,  180, 128, 20], [800,  80,  96,  20],
            [1100, 240, 96,  20], [1400, 100, 160, 20], [1750, 180, 128, 20],
            [2050, 80,  96,  20], [2350, 260, 128, 20], [2700, 100, 96,  20],
            [3000, 180, 128, 20], [3350, 80,  96,  20], [3650, 240, 128, 20],
            [4000, 100, 96,  20]
        ],
        enemies: [
            [350,  0,   3],  [600,  180, 4],  [900,  0,   1],
            [1200, 240, 1],  [1500, 0,   3],  [1850, 180, 4],
            [2150, 0,   1],  [2450, 260, 3],  [2800, 0,   4],
            [3100, 180, 1],  [3450, 0,   3],  [3750, 240, 2],
            [4100, 0,   2],
            [500,  180, 2],  [1100, 240, 2],  [2350, 260, 2],
            [3650, 240, 2]
        ],
        worldWidth: 4800
    };

    var s8 = {
        name: "FINAL BASE",
        skyTopC:  cc.color(5,   5,   15),
        skyBotC:  cc.color(10,  10,  30),
        groundC:  cc.color(40,  10,  10),
        dirtC:    cc.color(30,  5,   5),
        platC:    cc.color(60,  15,  15),
        platTopC: cc.color(100, 25,  25),
        platforms: [
            [200,  80,  128, 20], [450,  200, 96,  20], [700,  80,  128, 20],
            [1000, 260, 128, 20], [1300, 100, 160, 20], [1650, 200, 128, 20],
            [1950, 80,  96,  20], [2250, 280, 128, 20], [2600, 100, 96,  20],
            [2900, 200, 128, 20], [3250, 80,  128, 20], [3600, 260, 96,  20],
            [3950, 100, 128, 20], [4350, 80,  96,  20]
        ],
        enemies: [
            [300,  0,   1],  [550,  200, 4],  [800,  0,   3],
            [1100, 260, 1],  [1400, 0,   4],  [1750, 200, 1],
            [2050, 0,   3],  [2350, 280, 4],  [2700, 0,   1],
            [3000, 200, 3],  [3350, 0,   4],  [3700, 260, 2],
            [4050, 0,   3],  [4450, 0,   2],
            [450,  200, 2],  [1000, 260, 2],  [2250, 280, 2],
            [3600, 260, 2],  [4350, 80,  2]
        ],
        hasBoss: true,
        worldWidth: 5200
    };

    return [s1, s2, s3, s4, s5, s6, s7, s8];
}());

// =========================================================
//  MAIN GAME LAYER
// =========================================================
var ContraGameLayer = cc.Layer.extend({

    // ── PHYSICS ──────────────────────────────────────────────
    CT_GRAVITY:          0.5,
    CT_MAX_FALL:         12,
    CT_JUMP_FORCE:       -13,
    CT_PLAYER_SPEED:     5,
    CT_BULLET_SPEED:     10,
    CT_BULLET_SPEED_LAS: 14,   // laser bay nhanh hon
    CT_BULLET_SPEED_FB:  5,    // fireball lambat
    CT_BULLET_SPEED_RAP: 14,   // rapid ban rat nhanh
    CT_EBULLET_SPEED:    4,
    CT_EBULLET_SPEED_SN: 6,    // sniper bullet faster
    CT_MAX_PLAYER_BULS:  6,
    CT_GROUND_TILE:      24,

    // ── WEAPON CONSTANTS ─────────────────────────────────────
    CT_WPN_GUN:       'GUN',
    CT_WPN_SPREAD:    'SPREAD',
    CT_WPN_LASER:     'LASER',
    CT_WPN_FIREBALL:  'FIREBALL',
    CT_WPN_RAPID:     'RAPID',
    CT_WPN_DURATION:  1800,   // 30 detik @ 60fps
    CT_CD_GUN:        10,
    CT_CD_SPREAD:     18,
    CT_CD_LASER:      12,
    CT_CD_FIREBALL:   24,
    CT_CD_RAPID:      5,

    // ── KILL STREAK ──────────────────────────────────────────
    CT_STREAK_WINDOW: 180,   // 3 detik
    CT_STREAK_THRESH: 3,     // butuh 3 kill
    CT_STREAK_BONUS:  500,

    // ── SCORE POPUPS ─────────────────────────────────────────
    CT_POPUP_POOL:    8,
    CT_POPUP_LIFE:    50,

    // ── BOSS ─────────────────────────────────────────────────
    CT_BOSS_PH2_FRAC: 0.60,  // nguong mau vao pha 2
    CT_BOSS_PH3_FRAC: 0.30,  // nguong mau vao pha 3
    CT_BOSS_SPAWN_CD: 150,   // fase 3: spawn mini-soldier tiap N tick

    // ── MISC ─────────────────────────────────────────────────
    CT_DROP_CHANCE:   30,    // % roi thung sung khi dich chet
    CT_FLASH_DUR:     8,     // frame durasi screen flash
    CT_SNIPER_RANGE:  700,   // sniper ban xa hon gunner
    CT_JUMPER_CD:     110,   // tick antar lompatan jumper

    // ── STATE ────────────────────────────────────────────────
    _gameState:       'playing',
    _score:           0,
    _lives:           3,
    _stage:           0,
    _stageTransTimer: 0,
    _animTick:        0,

    // ── OBJECTS ──────────────────────────────────────────────
    _player:          null,
    _platforms:       null,
    _enemies:         null,
    _pBullets:        null,
    _eBullets:        null,
    _particles:       null,
    _boss:            null,
    _weaponItems:     null,   // weapon crate pickup
    _groundSolid:     null,
    _exit:            null,

    // ── CHECKPOINTS ──────────────────────────────────────────
    _checkpoints:     null,   // [{x, triggered}]
    _checkpointX:     0,      // world X last reached checkpoint (0=start)

    // ── KILL STREAK ──────────────────────────────────────────
    _killStreak:      0,
    _killStreakTimer: 0,

    // ── SCORE POPUPS ─────────────────────────────────────────
    _popupPool:       null,   // [{lbl, life, vy, wx, wy}]

    // ── WEAPON ───────────────────────────────────────────────
    _weapon:          'GUN',
    _weaponTimer:     0,      // so frame con lai truoc khi ve lai GUN

    // ── BEST SCORE ───────────────────────────────────────────
    _bestScore:       0,

    // ── SCREEN FLASH ─────────────────────────────────────────
    _screenFlash:     0,

    // ── INPUT ────────────────────────────────────────────────
    _btnUp:    false, _btnDown:  false,
    _btnLeft:  false, _btnRight: false,
    _btnA:     false, _btnB:     false,
    _activeTouches: null,
    _BTNS:     null,
    _keys:     null,

    // ── CHƠI LẠI ─────────────────────────────────────────────
    // Đang chờ quảng cáo của cú "TAP TO PLAY AGAIN" (xem _replayFromOverlay).
    //
    // Cờ RIÊNG, cố tình KHÔNG mượn _gameState. Mượn state thì bảng GAME OVER biến
    // mất ngay lúc chạm, còn quảng cáo thì mất một nhịp mới trùm lên màn — người
    // chơi nhìn thấy một khoảng trống có ván cũ đứng im rồi mới tới quảng cáo.
    _replayWait:  false,
    // Layer đã rời cảnh chưa (đặt ở onExit). Callback quảng cáo về muộn hơn cú bấm
    // BACK thì phải im, xem _replayFromOverlay.
    _leaving:     false,

    // ── DIMENSIONS ───────────────────────────────────────────
    _W: 0, _H: 0, _GROUND_Y: 0,

    // ── CAMERA ───────────────────────────────────────────────
    _cameraX: 0,

    // ── JSB NODES ────────────────────────────────────────────
    _dn:           null,
    _lblScore:     null,
    _lblLives:     null,
    _lblStage:     null,
    _lblWeapon:    null,   // sung dang cam + thoi gian con lai
    _overlayBg:    null,
    _lblTitle:     null,
    _lblSub:       null,
    _lblFinalScore: null,
    _lblTapAgain:  null,   // dòng mời chơi lại, chỉ hiện ở bảng thua / phá đảo

    // =========================================================
    //  CTOR / INIT
    // =========================================================
    ctor: function () {
        this._super();
        this.init();
    },

    init: function () {
        this._super();

        var size      = cc.winSize;
        this._W       = size.width;
        this._H       = size.height;
        this._GROUND_Y = this._H - 130;

        // --- DrawNode ---
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 0);

        // --- HUD bar ---
        var uiBg = new cc.LayerColor(cc.color(0, 0, 0, 180), this._W, 36);
        uiBg.setPosition(0, this._H - 36);
        this.addChild(uiBg, 5);

        this._lblScore = new ccui.Text("SCORE: 0", res.FONT_GAME, 14);
        this._lblScore.setColor(cc.color(255, 215, 0));
        this._lblScore.setAnchorPoint(cc.p(0, 0.5));
        this._lblScore.setPosition(12, this._H - 18);
        this.addChild(this._lblScore, 10);

        this._lblStage = new ccui.Text("STAGE 1/8", res.FONT_GAME, 14);
        this._lblStage.setColor(cc.color(255, 215, 0));
        this._lblStage.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblStage.setPosition(this._W / 2, this._H - 18);
        this.addChild(this._lblStage, 10);

        this._lblLives = new ccui.Text("LIVES: 3", res.FONT_GAME, 14);
        this._lblLives.setColor(cc.color(255, 215, 0));
        this._lblLives.setAnchorPoint(cc.p(1, 0.5));
        this._lblLives.setPosition(this._W - 12, this._H - 18);
        this.addChild(this._lblLives, 10);

        // Label vũ khí hiện tại: nằm ngay dưới HUD bar
        this._lblWeapon = new ccui.Text("GUN", res.FONT_GAME, 12);
        this._lblWeapon.setColor(cc.color(100, 255, 100));
        this._lblWeapon.setAnchorPoint(cc.p(0, 0.5));
        this._lblWeapon.setPosition(12, this._H - 50);
        this.addChild(this._lblWeapon, 10);

        // --- Overlay ---
        this._overlayBg = new cc.LayerColor(cc.color(0, 0, 0, 200), this._W, this._H);
        this._overlayBg.setPosition(0, 0);
        this._overlayBg.setVisible(false);
        this.addChild(this._overlayBg, 15);

        this._lblTitle = new ccui.Text("", res.FONT_GAME, 52);
        this._lblTitle.setColor(cc.color(255, 80, 80));
        this._lblTitle.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblTitle.setPosition(this._W / 2, this._H / 2 + 50);
        this._lblTitle.setVisible(false);
        this.addChild(this._lblTitle, 20);

        this._lblSub = new ccui.Text("", res.FONT_GAME, 20);
        this._lblSub.setColor(cc.color(200, 200, 200));
        this._lblSub.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSub.setPosition(this._W / 2, this._H / 2 - 10);
        this._lblSub.setVisible(false);
        this.addChild(this._lblSub, 20);

        this._lblFinalScore = new ccui.Text("", res.FONT_GAME, 22);
        this._lblFinalScore.setColor(cc.color(255, 215, 0));
        this._lblFinalScore.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblFinalScore.setPosition(this._W / 2, this._H / 2 - 50);
        this._lblFinalScore.setVisible(false);
        this.addChild(this._lblFinalScore, 20);

        // Dòng mời chơi lại. Trước đây bảng GAME OVER của Contra thuần chữ, không
        // nhận chạm, đường ra duy nhất là nút "< BACK" — thua xong là cụt đường.
        // Cả màn hình lúc đó là vùng bấm được (xem _setupTouchInput), nhưng người
        // chơi không đoán ra nếu không có chữ này.
        this._lblTapAgain = new ccui.Text("TAP TO PLAY AGAIN", res.FONT_GAME, 16);
        this._lblTapAgain.setColor(cc.color(255, 255, 255));
        this._lblTapAgain.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblTapAgain.setPosition(this._W / 2, this._H / 2 - 95);
        this._lblTapAgain.setVisible(false);
        this.addChild(this._lblTapAgain, 20);

        // --- Score popup pool ---
        // Pool trước để tránh tạo mới ccui.Text mỗi lần giết địch (đắt)
        this._popupPool = [];
        for (var pi = 0; pi < this.CT_POPUP_POOL; pi++) {
            var plbl = new ccui.Text('', res.FONT_GAME, 15);
            plbl.setAnchorPoint(cc.p(0.5, 0.5));
            plbl.setVisible(false);
            this.addChild(plbl, 25);
            this._popupPool.push({ lbl: plbl, life: 0, vy: 0, wx: 0, wy: 0 });
        }

        // --- Best score từ localStorage ---
        try {
            var saved = cc.sys.localStorage.getItem('contra_best');
            this._bestScore = saved ? parseInt(saved, 10) : 0;
        } catch (e) { this._bestScore = 0; }

        // --- Game state ---
        this._keys          = {};
        this._activeTouches = {};
        this._particles     = [];
        this._pBullets      = [];
        this._eBullets      = [];
        this._gameState     = 'playing';
        this._score         = 0;
        this._lives         = 3;
        this._stage         = 0;
        this._stageTransTimer = 0;
        this._animTick      = 0;
        this._cameraX       = 0;
        this._weapon        = this.CT_WPN_GUN;
        this._weaponTimer   = 0;
        this._killStreak    = 0;
        this._killStreakTimer = 0;
        this._screenFlash   = 0;
        this._checkpointX   = 0;

        this._setupButtons();
        this._player = this._createPlayer();
        this._buildLevel();
        this._setupInput();
        this._setupTouchInput();

        this.scheduleUpdate();
        _addBackButton(this);
        return true;
    },

    // =========================================================
    //  BUTTON LAYOUT
    // =========================================================
    _setupButtons: function () {
        var S  = 40;
        var G  = 4;
        var ctrlY = this._H - 3 * S - 2 * G - 2;
        var dpadCX = 100;
        var SA = 52;
        var GA = 16;
        var ctrlH  = 3 * S + 2 * G;
        var abOffY = Math.floor((ctrlH - SA) / 2);

        this._BTNS = {
            up:    { x: dpadCX - S/2,         y: ctrlY,           w: S,  h: S  },
            down:  { x: dpadCX - S/2,         y: ctrlY + 2*(S+G), w: S,  h: S  },
            left:  { x: dpadCX - S - G - S/2, y: ctrlY + (S+G),   w: S,  h: S  },
            right: { x: dpadCX + G + S/2,      y: ctrlY + (S+G),   w: S,  h: S  },
            A:     { x: this._W - 20 - SA,          y: ctrlY + abOffY, w: SA, h: SA },
            B:     { x: this._W - 20 - 2*SA - GA,   y: ctrlY + abOffY, w: SA, h: SA }
        };

        var bA = this._BTNS.A;
        var bB = this._BTNS.B;

        var lblA = new ccui.Text('A', res.FONT_GAME, 22);
        lblA.setAnchorPoint(cc.p(0.5, 0.5));
        lblA.setPosition(cc.p(bA.x + bA.w / 2, this._H - (bA.y + bA.h / 2)));
        lblA.setColor(cc.color(200, 255, 200));
        this.addChild(lblA, 52);

        var lblB = new ccui.Text('B', res.FONT_GAME, 22);
        lblB.setAnchorPoint(cc.p(0.5, 0.5));
        lblB.setPosition(cc.p(bB.x + bB.w / 2, this._H - (bB.y + bB.h / 2)));
        lblB.setColor(cc.color(255, 200, 200));
        this.addChild(lblB, 52);
    },

    // =========================================================
    //  HELPERS: coordinate conversion
    // =========================================================
    _cy: function (canvasY, h) { return this._H - canvasY - (h || 0); },

    _fr: function (x, y, w, h, color) {
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x, cy), cc.p(x + w, cy + h), color);
    },

    _sr: function (x, y, w, h, color, lw) {
        lw = lw || 1.5;
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x,      cy + h - lw), cc.p(x + w, cy + h),   color);
        this._dn.drawSolidRect(cc.p(x,      cy),          cc.p(x + w, cy + lw),  color);
        this._dn.drawSolidRect(cc.p(x,      cy),          cc.p(x + lw, cy + h),  color);
        this._dn.drawSolidRect(cc.p(x+w-lw, cy),          cc.p(x + w, cy + h),   color);
    },

    _fc: function (cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, this._H - cy), r, 0, 20, color);
    },

    // =========================================================
    //  INPUT
    // =========================================================
    _setupInput: function () {
        var self = this;
        var listener = cc.EventListener.create({
            event:         cc.EventListener.KEYBOARD,
            onKeyPressed:  function (k) { self._keys[k] = true;  },
            onKeyReleased: function (k) { self._keys[k] = false; }
        });
        cc.eventManager.addListener(listener, this);
    },

    _isUp:    function () { return this._keys[38] || this._btnUp;    },
    _isDown:  function () { return this._keys[40] || this._btnDown;  },
    _isLeft:  function () { return this._keys[37] || this._keys[65]  || this._btnLeft;  },
    _isRight: function () { return this._keys[39] || this._keys[68]  || this._btnRight; },
    _isJump:  function () { return this._keys[32] || this._keys[87]  || this._btnA;     },
    _isShoot: function () { return this._keys[90] || this._keys[74]  || this._btnB;     },

    // =========================================================
    //  TOUCH INPUT
    // =========================================================
    _setupTouchInput: function () {
        var self = this;
        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                // Bảng kết thúc (thua hoặc phá đảo) nuốt trọn cú chạm và biến nó
                // thành "chơi lại". Không lọc theo ô nút nào: cả màn hình lúc này
                // là lớp phủ đen, dưới nó không còn gì để bấm, mà bắt người chơi
                // tìm đúng một vùng nhỏ thì lại đúng cái ngõ cụt vừa gỡ.
                //
                // Nút "< BACK" KHÔNG bị cướp mất: nó nghe TOUCH_ONE_BY_ONE có
                // swallowTouches (Popups.js _addBackButton), mà listener kiểu đó
                // được gọi TRƯỚC và cú chạm nó nuốt bị gỡ khỏi danh sách truyền
                // xuống listener TOUCH_ALL_AT_ONCE này. Người chơi vẫn thoát được
                // từ bảng GAME OVER.
                if (self._gameState === 'gameover' || self._gameState === 'win') {
                    self._replayFromOverlay();
                    return;
                }
                // 'waitad' = popup hồi sinh đang mở; _replayWait = đang chờ quảng
                // cáo của cú chơi lại. Cả hai đều là khoảng không, đừng để cú chạm
                // thứ hai xin thêm một quảng cáo nữa.
                if (self._gameState === 'waitad' || self._replayWait) return;

                touches.forEach(function (t) {
                    var loc = t.getLocation();
                    self._onTouchDown(t.getID(), loc.x, self._H - loc.y);
                });
            },
            onTouchesMoved: function (touches) {
                // Chặn y như trên, và ở đây là chặn một thứ khó thấy hơn: ngón tay
                // trượt qua ô nút TRONG LÚC quảng cáo đang che màn sẽ bật cờ nút,
                // còn cú nhả tay thì rơi vào quảng cáo và không bao giờ về tới
                // layer. Ván mới mở ra với một nút bị giữ cứng — lính tự chạy hoặc
                // tự bắn.
                if (self._gameState === 'gameover' || self._gameState === 'win' ||
                    self._gameState === 'waitad'   || self._replayWait) return;

                touches.forEach(function (t) {
                    var loc = t.getLocation();
                    self._onTouchMove(t.getID(), loc.x, self._H - loc.y);
                });
            },
            onTouchesEnded:    function (ts) { ts.forEach(function(t){ self._onTouchUp(t.getID()); }); },
            onTouchesCancelled: function (ts) { ts.forEach(function(t){ self._onTouchUp(t.getID()); }); }
        });
        cc.eventManager.addListener(listener, this);
    },

    _inRect: function (cx, cy, r) {
        return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
    },

    _btnNameAt: function (cx, cy) {
        var b = this._BTNS;
        if (this._inRect(cx, cy, b.up))    return 'up';
        if (this._inRect(cx, cy, b.down))  return 'down';
        if (this._inRect(cx, cy, b.left))  return 'left';
        if (this._inRect(cx, cy, b.right)) return 'right';
        if (this._inRect(cx, cy, b.A))     return 'A';
        if (this._inRect(cx, cy, b.B))     return 'B';
        return null;
    },

    _applyBtnState: function (name, val) {
        if (name === 'up')    this._btnUp    = val;
        if (name === 'down')  this._btnDown  = val;
        if (name === 'left')  this._btnLeft  = val;
        if (name === 'right') this._btnRight = val;
        if (name === 'A')     this._btnA     = val;
        if (name === 'B')     this._btnB     = val;
    },

    _onTouchDown: function (id, cx, cy) {
        var name = this._btnNameAt(cx, cy);
        if (!name) return;
        if (this._activeTouches[id]) this._releaseTouchName(id, this._activeTouches[id]);
        this._activeTouches[id] = name;
        this._applyBtnState(name, true);
    },

    _onTouchMove: function (id, cx, cy) {
        var newName = this._btnNameAt(cx, cy);
        var oldName = this._activeTouches[id];
        if (newName === oldName) return;
        if (oldName) this._releaseTouchName(id, oldName);
        if (newName) { this._activeTouches[id] = newName; this._applyBtnState(newName, true); }
        else          delete this._activeTouches[id];
    },

    _releaseTouchName: function (id, name) {
        delete this._activeTouches[id];
        var held = false;
        for (var tid in this._activeTouches) {
            if (this._activeTouches[tid] === name) { held = true; break; }
        }
        if (!held) this._applyBtnState(name, false);
    },

    _onTouchUp: function (id) {
        var name = this._activeTouches[id];
        if (name) this._releaseTouchName(id, name);
    },

    // =========================================================
    //  PLAYER
    // =========================================================
    _createPlayer: function () {
        return {
            x: 80, y: this._GROUND_Y - 38,
            w: 24, h: 36,
            vx: 0, vy: 0,
            onGround: false,
            dead: false, deadTimer: 0,
            facing: 1,
            aimDir: 'right',
            crouching: false,
            jumpHeld: false,
            invincible: 0,
            shootCooldown: 0,
            respawnTimer: 0
        };
    },

    // =========================================================
    //  LEVEL BUILD
    // =========================================================
    _buildLevel: function () {
        var GROUND_Y  = this._GROUND_Y;
        var cfg       = CONTRA_STAGES[this._stage];
        var self      = this;
        var ww        = cfg.worldWidth;

        this._platforms   = [];
        this._enemies     = [];
        this._weaponItems = [];

        this._groundSolid = { x: 0, y: GROUND_Y, w: ww, h: 100 };

        cfg.platforms.forEach(function (d) {
            self._platforms.push({
                x: d[0], y: GROUND_Y - d[1] - d[3],
                w: d[2], h: d[3],
                color: cfg.platC, topColor: cfg.platTopC
            });
        });

        cfg.enemies.forEach(function (d) {
            var ey   = GROUND_Y - d[1] - 34;
            var type = d[2];
            self._enemies.push({
                x: d[0], y: ey,
                w: 28, h: 32,
                vx: (type === 0 || type === 3) ? -1.5 : 0,
                vy: 0,
                type: type,
                dead: false, deadTimer: 0,
                onGround: false,
                shootTimer: Math.floor(Math.random() * 60),
                animFrame: 0, animTimer: 0,
                facing: -1,
                // jumpTimer danh cho jumper (type 3)
                jumpTimer: Math.floor(Math.random() * self.CT_JUMPER_CD),
                shootCooldown: (type === 0) ? 80 : (type === 1) ? 90 :
                               (type === 2) ? 60 : (type === 3) ? 100 : 120
            });
        });

        // Boss (stage 8)
        this._boss = null;
        if (cfg.hasBoss) {
            var bossMaxHp = 24;
            this._boss = {
                x: ww - 350,
                y: GROUND_Y - 82,
                w: 80, h: 80,
                hp: bossMaxHp, maxHp: bossMaxHp,
                vx: -1, vy: 0,
                dead: false, deadTimer: 0,
                onGround: false,
                shootTimer: 0,
                animFrame: 0,
                phase: 1,          // 1/2/3 — berubah sesuai HP
                spawnTimer: 0      // pha 3: de them linh nho
            };
        }

        // Checkpoint: tu dong dat o 1/3 va 2/3 chieu dai man
        // Hoi sinh o checkpoint gan nhat da cham, khong bat lam lai tu dau man
        this._checkpoints = [
            { x: Math.floor(ww / 3),     triggered: false },
            { x: Math.floor(ww * 2 / 3), triggered: false }
        ];
        this._checkpointX = 0;   // sang man moi thi xoa

        // Stage exit flag
        this._exit = { x: ww - 150, y: 0, w: 30, h: GROUND_Y, triggered: false };

        // Thung sung: ba thung o 1/4, 1/2, 3/4 chieu dai man
        // Loai thung xoay vong theo so thu tu man, moi man mot bo sung khac nhau
        // de nguoi choi thu nhieu loi danh chu khong bam mai mot khau
        var crateTypes = [
            this.CT_WPN_SPREAD, this.CT_WPN_LASER,
            this.CT_WPN_FIREBALL, this.CT_WPN_RAPID
        ];
        var cratePositions = [0.25, 0.50, 0.75];
        for (var ci = 0; ci < cratePositions.length; ci++) {
            var cx = Math.floor(ww * cratePositions[ci]);
            var ctype = crateTypes[(this._stage + ci) % crateTypes.length];
            this._weaponItems.push({
                x: cx, y: GROUND_Y - 24,
                w: 24, h: 24,
                type: ctype,
                collected: false
            });
        }

        // HUD update
        this._lblStage.setString("STAGE " + (this._stage + 1) + "/8");
        this._lblLives.setString("LIVES: " + this._lives);
        this._updateWeaponLabel();
    },

    _updateWeaponLabel: function () {
        var str = this._weapon;
        if (this._weapon !== this.CT_WPN_GUN && this._weaponTimer > 0) {
            str += ' ' + Math.ceil(this._weaponTimer / 60) + 's';
        }
        this._lblWeapon.setString(str);
        // Mau chu theo loai sung, liec mot cai la biet dang cam gi
        var c = cc.color(100, 255, 100);
        if (this._weapon === this.CT_WPN_LASER)    c = cc.color(100, 200, 255);
        if (this._weapon === this.CT_WPN_SPREAD)   c = cc.color(255, 180, 60);
        if (this._weapon === this.CT_WPN_FIREBALL) c = cc.color(255, 80,  40);
        if (this._weapon === this.CT_WPN_RAPID)    c = cc.color(220, 220, 255);
        this._lblWeapon.setColor(c);
    },

    // =========================================================
    //  COLLISION
    // =========================================================
    _rectOverlap: function (a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x &&
               a.y < b.y + b.h && a.y + a.h > b.y;
    },

    _resolveAABB: function (entity, tile) {
        var ox = Math.min(entity.x + entity.w, tile.x + tile.w) - Math.max(entity.x, tile.x);
        var oy = Math.min(entity.y + entity.h, tile.y + tile.h) - Math.max(entity.y, tile.y);
        if (ox <= 0 || oy <= 0) return null;
        if (ox < oy) {
            return entity.x < tile.x
                ? { side: 'right', overlap: ox }
                : { side: 'left',  overlap: ox };
        } else {
            return entity.y < tile.y
                ? { side: 'bottom', overlap: oy }
                : { side: 'top',    overlap: oy };
        }
    },

    _getSolidTiles: function () {
        var tiles = [this._groundSolid];
        this._platforms.forEach(function (p) { tiles.push(p); });
        return tiles;
    },

    _applyGravity: function (entity) {
        entity.vy += this.CT_GRAVITY;
        if (entity.vy > this.CT_MAX_FALL) entity.vy = this.CT_MAX_FALL;
    },

    _moveEntity: function (entity) {
        var solids = this._getSolidTiles();
        var i, tile, res;

        entity.x += entity.vx;
        for (i = 0; i < solids.length; i++) {
            tile = solids[i];
            if (this._rectOverlap(entity, tile)) {
                res = this._resolveAABB(entity, tile);
                if (res && (res.side === 'left' || res.side === 'right')) {
                    if (res.side === 'right') entity.x -= res.overlap;
                    else                      entity.x += res.overlap;
                    entity.vx = 0;
                }
            }
        }

        entity.y += entity.vy;
        entity.onGround = false;
        for (i = 0; i < solids.length; i++) {
            tile = solids[i];
            if (this._rectOverlap(entity, tile)) {
                res = this._resolveAABB(entity, tile);
                if (res && (res.side === 'top' || res.side === 'bottom')) {
                    if (res.side === 'bottom') {
                        entity.y -= res.overlap;
                        if (entity.vy > 0) { entity.vy = 0; entity.onGround = true; }
                    } else {
                        entity.y += res.overlap;
                        if (entity.vy < 0) entity.vy = 1;
                    }
                }
            }
        }
    },

    // =========================================================
    //  HOI SINH / HET MANG
    // =========================================================

    /**
     * Hoi sinh o checkpoint gan nhat, khong ve dau man.
     * Day moi la ly do co checkpoint: khong co no thi chet o cuoi man 8 la lam lai
     * nam phut, nguoi choi bo game.
     */
    _respawnAtCheckpoint: function () {
        this._player = this._createPlayer();
        if (this._checkpointX > 0) {
            this._player.x = this._checkpointX + 20;
            this._cameraX  = Math.max(0, this._checkpointX - this._W * 0.35);
        } else {
            this._cameraX = 0;
        }
        this._player.invincible = 120;
        this._pBullets = [];
        // Chet thi mat sung, cai gia phai tra cho mot lan so xuat
        this._weapon      = this.CT_WPN_GUN;
        this._weaponTimer = 0;
        this._updateWeaponLabel();
    },

    /**
     * Het mang cuoi. Moi xem quang cao hoi sinh truoc khi chot van.
     *
     * 'waitad' khong khop nhanh nao trong update nen man hinh tu dung yen trong luc
     * popup con do.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "bỏ qua" của nó đi thẳng vào roundEnded — bấm NO trên popup hồi sinh là
     * quảng cáo bật lên NGAY, cắt ngang đúng giây người chơi vừa chết và đang đọc
     * điểm với kỷ lục của mình. Đó là chỗ chiếu tệ nhất trong cả ván, và cả repo đang
     * dời quảng cáo ra khỏi khoảnh khắc đó.
     *
     * Chỗ chiếu duy nhất của cả ván giờ nằm ở _replayFromOverlay — cú tap chủ động
     * "TAP TO PLAY AGAIN" trên chính bảng GAME OVER này. Không đặt được hai chỗ:
     * van tần suất bên Java (minAdIntervalSeconds = 60) đóng dấu mốc ở lần chiếu
     * đầu rồi khoá mọi lần xin trong 60 giây sau đó, mà hai chỗ này chỉ cách nhau
     * vài giây, nên chỗ sau sẽ không bao giờ chạy.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
     * giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. KHÔNG chép
     * phần đếm suất hồi sinh sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
     * bấm WATCH sẽ không có gì chiếu.
     */
    _askRevive: function () {
        var self = this;
        this._gameState = 'waitad';

        var onRevive = function () {
            self._lives = 1;
            self._lblLives.setString("LIVES: " + self._lives);
            self._gameState = 'playing';
            self._respawnAtCheckpoint();
        };
        var onEnd = function () {
            self._checkBestScore();
            self._gameState = 'gameover';
            self._showOverlay("GAME OVER",
                "BEST: " + self._bestScore,
                "SCORE: " + self._score, true);
        };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    // =========================================================
    //  UPDATE PLAYER
    // =========================================================
    _updatePlayer: function () {
        var p = this._player;

        if (p.dead) {
            p.deadTimer++;
            if (p.respawnTimer === 0) {
                p.vy += this.CT_GRAVITY;
                p.y  += p.vy;
            }
            if (p.y > this._H + 50 && p.respawnTimer === 0) p.respawnTimer = 1;
            if (p.respawnTimer > 0) {
                p.respawnTimer++;
                if (p.respawnTimer >= 90) {
                    this._lives--;
                    this._lblLives.setString("LIVES: " + this._lives);
                    if (this._lives <= 0) this._askRevive();
                    else                  this._respawnAtCheckpoint();
                }
            }
            return;
        }

        if (p.invincible > 0) p.invincible--;

        var left  = this._isLeft();
        var right = this._isRight();
        var up    = this._isUp();
        var down  = this._isDown();
        var jump  = this._isJump();
        var shoot = this._isShoot();

        p.crouching = (down && p.onGround);
        p.h = p.crouching ? 24 : 36;

        if (!p.crouching) {
            if (left)       { p.vx = -this.CT_PLAYER_SPEED; p.facing = -1; }
            else if (right) { p.vx =  this.CT_PLAYER_SPEED; p.facing =  1; }
            else { p.vx *= 0.7; if (Math.abs(p.vx) < 0.2) p.vx = 0; }
        } else {
            p.vx *= 0.5; if (Math.abs(p.vx) < 0.2) p.vx = 0;
        }

        if (up && left)       p.aimDir = 'upleft';
        else if (up && right) p.aimDir = 'upright';
        else if (up)          p.aimDir = 'up';
        else if (p.facing > 0) p.aimDir = 'right';
        else                   p.aimDir = 'left';

        if (jump && p.onGround && !p.jumpHeld) {
            p.vy = this.CT_JUMP_FORCE;
            p.onGround = false;
            p.jumpHeld = true;
            ContraSoundEngine.playJump();
        }
        if (!jump) p.jumpHeld = false;

        this._applyGravity(p);
        this._moveEntity(p);
        p.x = Math.max(this._cameraX, p.x);

        // Cooldown tembak
        if (p.shootCooldown > 0) p.shootCooldown--;
        if (shoot && p.shootCooldown <= 0 && this._pBullets.length < this.CT_MAX_PLAYER_BULS) {
            this._spawnPlayerBullet(p);
            p.shootCooldown = this._shootCooldownFor(this._weapon);
        }

        // Dem lui thoi gian giu sung, het gio thi ve lai GUN
        if (this._weapon !== this.CT_WPN_GUN && this._weaponTimer > 0) {
            this._weaponTimer--;
            if (this._weaponTimer <= 0) {
                this._weapon = this.CT_WPN_GUN;
            }
            // Update label setiap detik (60 frame)
            if (this._weaponTimer % 60 === 0) this._updateWeaponLabel();
        }

        // Camera follow (scroll right only)
        var targetCam = p.x - this._W * 0.35;
        if (targetCam > this._cameraX) this._cameraX = targetCam;
        var maxCam = CONTRA_STAGES[this._stage].worldWidth - this._W;
        if (this._cameraX > maxCam) this._cameraX = maxCam;
        if (this._cameraX < 0)      this._cameraX = 0;

        if (p.y > this._H + 50 && !p.dead) { p.dead = true; p.vy = -8; }

        var bossAlive = this._boss && !this._boss.dead;
        if (!this._exit.triggered && p.x + p.w >= this._exit.x && !bossAlive) {
            this._exit.triggered = true;
            this._onStageClear();
        }
    },

    _shootCooldownFor: function (wpn) {
        if (wpn === this.CT_WPN_SPREAD)   return this.CT_CD_SPREAD;
        if (wpn === this.CT_WPN_LASER)    return this.CT_CD_LASER;
        if (wpn === this.CT_WPN_FIREBALL) return this.CT_CD_FIREBALL;
        if (wpn === this.CT_WPN_RAPID)    return this.CT_CD_RAPID;
        return this.CT_CD_GUN;
    },

    // =========================================================
    //  UPDATE CHECKPOINTS
    // =========================================================
    _updateCheckpoints: function () {
        var p = this._player;
        if (!p || p.dead) return;
        for (var i = 0; i < this._checkpoints.length; i++) {
            var cp = this._checkpoints[i];
            if (!cp.triggered && p.x + p.w >= cp.x) {
                cp.triggered   = true;
                this._checkpointX = cp.x;
                ContraSoundEngine.playCheckpoint();
                this._spawnScorePopup(cp.x, p.y - 20, 'CHECKPOINT!');
            }
        }
    },

    // =========================================================
    //  UPDATE WEAPON ITEMS
    // =========================================================
    _updateWeaponItems: function () {
        var p = this._player;
        if (!p || p.dead) return;
        for (var i = this._weaponItems.length - 1; i >= 0; i--) {
            var wi = this._weaponItems[i];
            if (wi.collected) continue;
            if (wi.falling) {
                this._applyGravity(wi);
                this._moveEntity(wi);
                if (wi.onGround) wi.falling = false;
                // Rơi qua hố thì bỏ hẳn, để khỏi rơi mãi ngoài màn hình
                if (wi.y > this._H + 50) { this._weaponItems.splice(i, 1); continue; }
            }
            if (this._rectOverlap(p, wi)) {
                wi.collected   = true;
                this._weapon      = wi.type;
                this._weaponTimer = this.CT_WPN_DURATION;
                this._updateWeaponLabel();
                ContraSoundEngine.playPickup();
                this._spawnScorePopup(wi.x + 12, wi.y - 10, wi.type + '!');
                this._screenFlash = Math.floor(this.CT_FLASH_DUR / 2);
            }
        }
    },

    // =========================================================
    //  SPAWN BULLETS
    // =========================================================
    _spawnPlayerBullet: function (p) {
        var cx  = p.x + p.w / 2;
        var cy  = p.y + p.h / 2;
        var dir = p.aimDir;
        var wpn = this._weapon;

        // Toc do dan tuy theo sung
        var spd = (wpn === this.CT_WPN_LASER)    ? this.CT_BULLET_SPEED_LAS :
                  (wpn === this.CT_WPN_FIREBALL)  ? this.CT_BULLET_SPEED_FB  :
                  (wpn === this.CT_WPN_RAPID)     ? this.CT_BULLET_SPEED_RAP :
                                                    this.CT_BULLET_SPEED;

        var vx = 0, vy = 0;
        var d45 = spd * 0.707;
        if (dir === 'right')   { vx =  spd; vy = 0; }
        else if (dir === 'left')    { vx = -spd; vy = 0; }
        else if (dir === 'up')      { vx = 0;    vy = -spd; }
        else if (dir === 'upright') { vx =  d45; vy = -d45; }
        else if (dir === 'upleft')  { vx = -d45; vy = -d45; }

        if (wpn === this.CT_WPN_SPREAD) {
            // Ba vien: giua, chech len 15 do, chech xuong 15 do
            // Angle 15° = sin/cos ~0.259/0.966
            var fx = (p.facing > 0) ? 1 : -1;
            this._pBullets.push({ x: cx, y: cy,
                vx: spd * fx * 0.966, vy: -spd * 0.259,
                w: 7, h: 4, life: 80, wpn: wpn, penetrating: false, bounces: 0 });
            this._pBullets.push({ x: cx, y: cy,
                vx: spd * fx,         vy: 0,
                w: 7, h: 4, life: 80, wpn: wpn, penetrating: false, bounces: 0 });
            this._pBullets.push({ x: cx, y: cy,
                vx: spd * fx * 0.966, vy:  spd * 0.259,
                w: 7, h: 4, life: 80, wpn: wpn, penetrating: false, bounces: 0 });
            ContraSoundEngine.playSpread();
            return;
        }

        var bSize   = (wpn === this.CT_WPN_FIREBALL) ? 12 : 8;
        var bLife   = (wpn === this.CT_WPN_FIREBALL) ? 120 : 80;
        var bPen    = (wpn === this.CT_WPN_LASER);
        var bBounce = (wpn === this.CT_WPN_FIREBALL) ? 1 : 0;

        this._pBullets.push({
            x: cx, y: cy, vx: vx, vy: vy,
            w: bSize, h: bSize, life: bLife,
            wpn: wpn, penetrating: bPen, bounces: bBounce
        });

        // Tieng no theo tung loai sung
        if (wpn === this.CT_WPN_LASER)    ContraSoundEngine.playLaser();
        else if (wpn === this.CT_WPN_FIREBALL) ContraSoundEngine.playFireball();
        else if (wpn === this.CT_WPN_RAPID)    ContraSoundEngine.playRapid();
        else                                    ContraSoundEngine.playShoot();
    },

    _spawnEnemyBullet: function (enemy, fast) {
        var p    = this._player;
        var ex   = enemy.x + enemy.w / 2;
        var ey   = enemy.y + enemy.h / 2;
        var dx   = (p.x + p.w / 2) - ex;
        var dy   = (p.y + p.h / 2) - ey;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) return;
        var spd = fast ? this.CT_EBULLET_SPEED_SN : this.CT_EBULLET_SPEED;
        this._eBullets.push({
            x: ex, y: ey,
            vx: (dx / dist) * spd,
            vy: (dy / dist) * spd,
            w: 6, h: 6, life: 130
        });
    },

    // =========================================================
    //  UPDATE BULLETS
    // =========================================================
    _updateBullets: function () {
        var cfg = CONTRA_STAGES[this._stage];
        var i, b;

        // Peluru player
        for (i = this._pBullets.length - 1; i >= 0; i--) {
            b = this._pBullets[i];
            b.x += b.vx;
            b.y += b.vy;
            b.life--;

            if (b.life <= 0 || b.x < 0 || b.x > cfg.worldWidth ||
                    b.y < 0 || b.y > this._H) {
                this._pBullets.splice(i, 1);
                continue;
            }

            // Va cham voi buc
            var hitPlat = false;
            for (var j = 0; j < this._platforms.length; j++) {
                if (this._rectOverlap(b, this._platforms[j])) {
                    hitPlat = true;
                    // Fireball nay len mot lan khi cham mat buc
                    if (b.bounces > 0 && b.vy > 0) {
                        b.vy = -b.vy * 0.7;
                        b.bounces--;
                        hitPlat = false;
                    }
                    break;
                }
            }
            if (hitPlat) {
                this._spawnParticles(b.x, b.y, cc.color(255, 200, 50), 3);
                this._pBullets.splice(i, 1);
                continue;
            }

            // Va cham voi dich
            var hitEnemy = false;
            for (var k = 0; k < this._enemies.length; k++) {
                var e = this._enemies[k];
                if (!e.dead && this._rectOverlap(b, e)) {
                    this._onEnemyKilled(e);
                    ContraSoundEngine.playEnemyDie();
                    hitEnemy = true;
                    // Laser xuyen qua, trung dich van khong bien mat
                    if (!b.penetrating) break;
                }
            }
            if (hitEnemy && !b.penetrating) {
                this._pBullets.splice(i, 1);
                continue;
            }

            // Va cham voi boss
            if (this._boss && !this._boss.dead && this._rectOverlap(b, this._boss)) {
                this._boss.hp--;
                this._score += 200;
                this._lblScore.setString("SCORE: " + this._score);
                this._spawnParticles(b.x, b.y, cc.color(255, 50, 50), 5);
                ContraSoundEngine.playBossHit();
                this._checkBossPhase();
                if (this._boss.hp <= 0) {
                    this._boss.dead = true;
                    this._boss.deadTimer = 0;
                    this._score += 5000;
                    this._lblScore.setString("SCORE: " + this._score);
                    this._spawnParticles(
                        this._boss.x + 40, this._boss.y + 40,
                        cc.color(255, 50, 50), 20);
                    ContraSoundEngine.playBossDie();
                    this._screenFlash = this.CT_FLASH_DUR;
                }
                this._pBullets.splice(i, 1);
                continue;
            }
        }

        // Dan cua dich
        for (i = this._eBullets.length - 1; i >= 0; i--) {
            b = this._eBullets[i];
            b.x += b.vx;
            b.y += b.vy;
            b.life--;

            if (b.life <= 0 || b.x < 0 || b.x > cfg.worldWidth ||
                    b.y < 0 || b.y > this._H) {
                this._eBullets.splice(i, 1);
                continue;
            }
            var p = this._player;
            if (!p.dead && p.invincible <= 0 && this._rectOverlap(b, p)) {
                this._killPlayer();
                this._eBullets.splice(i, 1);
            }
        }
    },

    // =========================================================
    //  ENEMY KILLED (helper bersama)
    // =========================================================
    _onEnemyKilled: function (e) {
        e.dead = true;
        e.deadTimer = 0;
        this._score += 100;
        this._lblScore.setString("SCORE: " + this._score);
        this._spawnParticles(e.x + e.w/2, e.y, cc.color(255, 100, 0), 5);
        this._spawnScorePopup(e.x + e.w/2, e.y - 10, '+100');

        // Chuoi ha guc: dem mang, du nhanh thi thuong diem
        this._killStreak++;
        this._killStreakTimer = this.CT_STREAK_WINDOW;
        if (this._killStreak >= this.CT_STREAK_THRESH) {
            this._killStreak = 0;
            this._score += this.CT_STREAK_BONUS;
            this._lblScore.setString("SCORE: " + this._score);
            ContraSoundEngine.playKillStreak();
            this._spawnScorePopup(e.x + e.w/2, e.y - 30, 'STREAK +' + this.CT_STREAK_BONUS);
            this._screenFlash = Math.floor(this.CT_FLASH_DUR / 2);
        }

        // 30% co hoi dich chet lam roi mot thung sung
        if (Math.random() * 100 < this.CT_DROP_CHANCE) {
            var dropTypes = [
                this.CT_WPN_SPREAD, this.CT_WPN_LASER,
                this.CT_WPN_FIREBALL, this.CT_WPN_RAPID
            ];
            var dtype = dropTypes[Math.floor(Math.random() * dropTypes.length)];
            // Rơi xuống chứ không đứng lơ lửng chỗ địch chết. Địch có loại nhảy và
            // loại đứng trên bục cao, chết ở đâu là thùng nằm ở đó — treo giữa
            // không trung, người chơi nhìn thấy mà không tài nào chạm tới.
            this._weaponItems.push({
                x: e.x, y: e.y,
                w: 24, h: 24,
                vx: 0, vy: 0,
                onGround: false,
                falling: true,
                type: dtype,
                collected: false
            });
        }
    },

    // =========================================================
    //  UPDATE ENEMIES
    // =========================================================
    _updateEnemies: function () {
        var GROUND_Y = this._GROUND_Y;
        var p = this._player;
        var worldWidth = CONTRA_STAGES[this._stage].worldWidth;

        for (var i = 0; i < this._enemies.length; i++) {
            var e = this._enemies[i];
            if (e.dead) { e.deadTimer++; continue; }

            if (e.type === 0) {
                // Soldier: patroli + tembak
                this._applyGravity(e);
                this._moveEntity(e);
                if (e.x <= 0 || e.x + e.w >= worldWidth) e.vx *= -1;
                if (e.vx === 0 && e.onGround) { e.facing *= -1; e.vx = e.facing * 1.5; }
                e.facing = (e.vx > 0) ? 1 : -1;
                e.animTimer++;
                if (e.animTimer >= 10) { e.animFrame = 1 - e.animFrame; e.animTimer = 0; }
                e.shootTimer++;
                if (e.shootTimer >= e.shootCooldown) {
                    e.shootTimer = 0;
                    var dxS = Math.abs((p.x + p.w/2) - (e.x + e.w/2));
                    if (dxS < 400 && !p.dead) this._spawnEnemyBullet(e, false);
                }

            } else if (e.type === 1) {
                // Gunner: dung yen, ngam vao nguoi choi
                if (!e.onGround) { this._applyGravity(e); this._moveEntity(e); }
                e.facing = (p.x > e.x) ? 1 : -1;
                e.shootTimer++;
                var dxG = Math.abs((p.x + p.w/2) - (e.x + e.w/2));
                if (e.shootTimer >= e.shootCooldown && dxG < 500 && !p.dead) {
                    e.shootTimer = 0;
                    this._spawnEnemyBullet(e, false);
                }

            } else if (e.type === 2) {
                // Turret: ban rat day
                e.facing = (p.x > e.x) ? 1 : -1;
                e.shootTimer++;
                if (e.shootTimer >= e.shootCooldown && !p.dead) {
                    e.shootTimer = 0;
                    this._spawnEnemyBullet(e, false);
                }

            } else if (e.type === 3) {
                // Jumper: giong linh thuong nhung thinh thoang nhay ve phia nguoi choi.
                // Nho no ma dung tren buc khong con la cho tru an tuyet doi
                // berdiri diam di ketinggian.
                this._applyGravity(e);
                this._moveEntity(e);
                if (e.x <= 0 || e.x + e.w >= worldWidth) e.vx *= -1;
                if (e.vx === 0 && e.onGround) { e.facing *= -1; e.vx = e.facing * 1.5; }
                e.facing = (e.vx > 0) ? 1 : -1;
                e.animTimer++;
                if (e.animTimer >= 8) { e.animFrame = 1 - e.animFrame; e.animTimer = 0; }

                // Cu mot luc lai nhay ve phia nguoi choi
                e.jumpTimer++;
                if (e.jumpTimer >= this.CT_JUMPER_CD && e.onGround) {
                    e.jumpTimer = 0;
                    var dxJ = (p.x + p.w/2) - (e.x + e.w/2);
                    e.vy = -11;
                    e.vx = (dxJ > 0 ? 1 : -1) * 3.5;
                    e.facing = (dxJ > 0) ? 1 : -1;
                }

                e.shootTimer++;
                if (e.shootTimer >= e.shootCooldown) {
                    e.shootTimer = 0;
                    var dxJ2 = Math.abs((p.x + p.w/2) - (e.x + e.w/2));
                    if (dxJ2 < 350 && !p.dead) this._spawnEnemyBullet(e, false);
                }

            } else if (e.type === 4) {
                // Sniper: dung yen, tam xa, dan bay nhanh.
                // Ban tu xa nen dung giua khoang trong la khong con an toan,
                // buoc nguoi choi phai biet nup sau buc.
                if (!e.onGround) { this._applyGravity(e); this._moveEntity(e); }
                e.facing = (p.x > e.x) ? 1 : -1;
                e.shootTimer++;
                var dxSn = Math.abs((p.x + p.w/2) - (e.x + e.w/2));
                if (e.shootTimer >= e.shootCooldown && dxSn < this.CT_SNIPER_RANGE && !p.dead) {
                    e.shootTimer = 0;
                    this._spawnEnemyBullet(e, true);  // dan nhanh
                }
            }

            // Cham vao nguoi choi la chet
            if (!p.dead && p.invincible <= 0 && this._rectOverlap(e, p)) {
                this._killPlayer();
            }
        }

        // Don nhung con da chay xong hoat canh chet
        for (var k = this._enemies.length - 1; k >= 0; k--) {
            if (this._enemies[k].dead && this._enemies[k].deadTimer > 30) {
                this._enemies.splice(k, 1);
            }
        }
    },

    // =========================================================
    //  UPDATE BOSS
    // =========================================================
    _updateBoss: function () {
        if (!this._boss) return;
        var boss = this._boss;
        var p    = this._player;

        if (boss.dead) {
            boss.deadTimer++;
            if (boss.deadTimer === 80) this._onStageClear();
            return;
        }

        this._applyGravity(boss);
        this._moveEntity(boss);

        var dx = (p.x + p.w/2) - (boss.x + boss.w/2);

        // Moi pha boss doi ca toc do lan loi danh
        // Pha 2: nhanh hon, biet nhay
        // Pha 3: rat nhanh, de them linh
        var moveSpd = (boss.phase === 3) ? 5.5 :
                      (boss.phase === 2) ? 4.0 : 2.5;
        boss.vx = (dx > 0 ? 1 : -1) * moveSpd;

        // Tu pha 2: boss thinh thoang nhay len de voi toi nguoi choi dung tren buc
        if (boss.phase >= 2 && boss.onGround && Math.abs(dx) > 120) {
            var dyBoss = (p.y + p.h/2) - (boss.y + boss.h/2);
            // Nguoi choi dung cao hon thi boss nhay
            if (dyBoss < -40 && (this._animTick % 90 === 0)) {
                boss.vy = -13;
            }
        }

        // Pola tembak tergantung fase
        boss.shootTimer++;
        var shootThresh = (boss.phase === 3) ? 22 : (boss.phase === 2) ? 35 : 50;
        if (boss.shootTimer >= shootThresh) {
            boss.shootTimer = 0;
            var bx  = boss.x + boss.w / 2;
            var by  = boss.y + boss.h / 2;
            var spd = this.CT_EBULLET_SPEED;
            var ways = (boss.phase === 3) ? 7 : (boss.phase === 2) ? 5 : 3;
            // Chia goc deu nhau: N vien trai deu tu -angMax den +angMax
            var angMax = Math.PI * 0.55;
            for (var wi = 0; wi < ways; wi++) {
                var ang = -angMax + (2 * angMax * wi) / (ways - 1);
                this._eBullets.push({
                    x: bx, y: by,
                    vx: Math.sin(ang) * spd,
                    vy: -Math.cos(ang) * spd,
                    w: 8, h: 8, life: 130
                });
            }
        }

        // Pha 3: cu mot luc lai de mot linh nho
        if (boss.phase === 3) {
            boss.spawnTimer++;
            if (boss.spawnTimer >= this.CT_BOSS_SPAWN_CD) {
                boss.spawnTimer = 0;
                // Spawn di kiri dan kanan boss
                var spawnY = this._GROUND_Y - 34;
                this._enemies.push({
                    x: boss.x - 40, y: spawnY,
                    w: 28, h: 32, vx: -1.5, vy: 0,
                    type: 0, dead: false, deadTimer: 0,
                    onGround: false, facing: -1,
                    shootTimer: 30, animFrame: 0, animTimer: 0,
                    jumpTimer: 0, shootCooldown: 80
                });
            }
        }

        if (!p.dead && p.invincible <= 0 && this._rectOverlap(boss, p)) {
            this._killPlayer();
        }
    },

    // Periksa apakah HP boss menyebabkan transisi fase
    _checkBossPhase: function () {
        var boss = this._boss;
        if (!boss || boss.dead) return;
        var hpFrac = boss.hp / boss.maxHp;
        var newPhase = (hpFrac <= this.CT_BOSS_PH3_FRAC) ? 3 :
                       (hpFrac <= this.CT_BOSS_PH2_FRAC) ? 2 : 1;
        if (newPhase > boss.phase) {
            boss.phase = newPhase;
            ContraSoundEngine.playBossPhase();
            this._screenFlash = this.CT_FLASH_DUR;
            var msg = (newPhase === 3) ? 'RAGE!' : 'PHASE 2!';
            this._spawnScorePopup(boss.x + boss.w/2, boss.y - 20, msg);
        }
    },

    // =========================================================
    //  KILL PLAYER
    // =========================================================
    _killPlayer: function () {
        var p = this._player;
        if (p.dead || p.invincible > 0) return;
        p.dead = true;
        p.deadTimer = 0;
        p.respawnTimer = 0;
        p.vy = -10;
        ContraSoundEngine.playPlayerDie();
        this._screenFlash = this.CT_FLASH_DUR;
    },

    // =========================================================
    //  STAGE CLEAR
    // =========================================================
    _onStageClear: function () {
        if (this._gameState !== 'playing') return;
        this._gameState = 'stageclear';
        this._stageTransTimer = 180;
        this._score += 1000;
        this._lblScore.setString("SCORE: " + this._score);
        ContraSoundEngine.playStageClear();
        this._checkBestScore();

        if (this._stage >= 7) {
            this._gameState = 'win';
            this._showOverlay("YOU WIN!", "BEST: " + this._bestScore,
                "FINAL SCORE: " + this._score, true);
        } else {
            this._showOverlay("STAGE CLEAR",
                "STAGE " + (this._stage + 1) + " COMPLETE", "", false);
        }
    },

    _checkBestScore: function () {
        if (this._score > this._bestScore) {
            this._bestScore = this._score;
            try { cc.sys.localStorage.setItem('contra_best', String(this._bestScore)); } catch (e) {}
        }
    },

    // =========================================================
    //  UPDATE KILL STREAK
    // =========================================================
    _updateKillStreak: function () {
        // Het gio ma khong ha them mang nao thi chuoi dut
        if (this._killStreakTimer > 0) {
            this._killStreakTimer--;
            if (this._killStreakTimer <= 0) this._killStreak = 0;
        }
    },

    // =========================================================
    //  SCORE POPUPS
    // =========================================================
    _spawnScorePopup: function (worldX, worldY, str) {
        // Cari slot bebas di pool
        for (var i = 0; i < this._popupPool.length; i++) {
            var slot = this._popupPool[i];
            if (slot.life <= 0) {
                slot.life = this.CT_POPUP_LIFE;
                slot.vy   = -1.2;
                slot.wx   = worldX;
                slot.wy   = worldY;
                slot.lbl.setString(str);
                slot.lbl.setVisible(true);
                slot.lbl.setColor(cc.color(255, 240, 80));
                slot.lbl.setOpacity(255);
                var sx = worldX - this._cameraX;
                var sy = this._H - worldY;   // konversi canvas Y -> Cocos Y
                slot.lbl.setPosition(cc.p(sx, sy));
                return;
            }
        }
        // Het cho trong thi bo qua, khong phai loi nghiem trong
    },

    _updateScorePopups: function () {
        for (var i = 0; i < this._popupPool.length; i++) {
            var slot = this._popupPool[i];
            if (slot.life <= 0) continue;
            slot.life--;
            slot.wy += slot.vy;   // naik perlahan (canvas Y, vy negatif)
            var alpha = Math.floor((slot.life / this.CT_POPUP_LIFE) * 255);
            slot.lbl.setOpacity(alpha);
            var sx = slot.wx - this._cameraX;
            var sy = this._H - slot.wy;
            slot.lbl.setPosition(cc.p(sx, sy));
            if (slot.life <= 0) slot.lbl.setVisible(false);
        }
    },

    // =========================================================
    //  OVERLAY
    // =========================================================
    /**
     * `canReplay` = bảng này có mời chơi lại không.
     *
     * Chỉ bảng KẾT THÚC (thua / phá đảo) mới có. Bảng "STAGE CLEAR" thì không: nó
     * chỉ đứng 180 khung rồi tự tắt để vào màn sau, mời chơi lại ở đó là mời người
     * chơi vứt cả tiến trình vừa đánh được.
     */
    _showOverlay: function (title, sub, score, canReplay) {
        this._overlayBg.setVisible(true);
        this._lblTitle.setString(title);   this._lblTitle.setVisible(true);
        this._lblSub.setString(sub);       this._lblSub.setVisible(true);
        this._lblFinalScore.setString(score);
        this._lblFinalScore.setVisible(score !== "");
        this._lblTapAgain.setVisible(!!canReplay);
    },

    _hideOverlay: function () {
        this._overlayBg.setVisible(false);
        this._lblTitle.setVisible(false);
        this._lblSub.setVisible(false);
        this._lblFinalScore.setVisible(false);
        this._lblTapAgain.setVisible(false);
    },

    // =========================================================
    //  CHƠI LẠI
    // =========================================================
    /**
     * Chạm "TAP TO PLAY AGAIN" ở bảng kết thúc: xin một quảng cáo chèn TRƯỚC, ván
     * mới dựng trong callback.
     *
     * Đây là chỗ chiếu DUY NHẤT của cả ván Contra, và nó cố tình nằm ở cú tap chủ
     * động chứ không ở giây vừa chết — xem chú thích dài trong _askRevive.
     *
     * VÌ SAO DỰNG SCENE MỚI, KHÔNG VIẾT HÀM RESET
     * Contra là game có trạng thái nặng nhất trong nhóm: mạng, màn đang đánh,
     * danh sách quân địch, boss với ba pha, camera, hai kho đạn, checkpoint, vũ
     * khí đang cầm với đồng hồ đếm ngược, chuỗi giết, pool popup điểm. Viết tay
     * hàm dọn tất cả những thứ đó thì SÓT một mảng là chuyện gần như chắc chắn, và
     * cái sót ra mặt dưới dạng lỗi ma giữa trận (đạn của ván cũ bay ngang, boss
     * vào thẳng pha 3, người chơi hồi sinh ở checkpoint của màn khác). Dựng một
     * ContraGameScene mới tinh thì không có gì để sót: ctor của layer khởi tạo lại
     * toàn bộ, còn scene cũ được cocos dọn theo. Đổi lại tốn một nhịp dựng level,
     * mà nhịp đó nằm ngay sau khi quảng cáo đóng nên không ai thấy.
     *
     * showThen chứ không roundEnded, cùng khuôn với nút chơi lại của 2048 và
     * Minesweeper. Hôm nay hai đường như nhau (ROUNDS_PER_AD = 1); nếu sau này con
     * số đó lên 2-3 thì cân nhắc lại, vì bấm chơi lại sau khi thua ĐÚNG là một ván
     * đã kết thúc.
     *
     * Hai lớp chốt:
     *   1. _replayWait chặn bấm chồng. showThen mất một nhịp mới bật được quảng cáo
     *      lên; không có cờ này thì mấy cú chạm sốt ruột thành mấy lần xin quảng
     *      cáo, và cái sau gọi runScene lên một cảnh vừa dựng xong.
     *      Cờ này phải RIÊNG, không được mượn _gameState: _gameState đang điều
     *      khiển đường vẽ của lớp phủ, đổi nó là bảng GAME OVER tắt ngay lúc chạm,
     *      trước khi quảng cáo kịp trùm lên.
     *   2. _leaving + isRunning() trong callback. Người chơi bấm BACK ra danh sách
     *      game trong lúc quảng cáo che màn (hoặc Android dựng lại màn) thì lúc
     *      callback về, layer này đã rời cây node — runScene lúc đó là chuyển cảnh
     *      lần thứ hai, đè lên cảnh danh sách game vừa vào.
     *
     * Cờ KHÔNG hạ ở hai nhánh chết: layer đó không còn được dùng nữa, hạ cờ chỉ mở
     * đường cho một cú chạm muộn lọt vào.
     */
    _replayFromOverlay: function () {
        if (this._replayWait) return;
        if (this._gameState !== 'gameover' && this._gameState !== 'win') return;
        this._replayWait = true;

        var self = this;
        CasualAds.showThen('contra_restart', function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;

            // Trả lại suất hồi sinh: mỗi ván một lần. Phải gọi ở đây vì ván mới là
            // một scene khác, không đi qua chỗ nào khác để đặt lại.
            CasualAds.runStarted();
            cc.director.runScene(new ContraGameScene());
        });
    },

    // =========================================================
    //  LIFECYCLE
    // =========================================================
    onExit: function () {
        // Đóng cửa cho callback quảng cáo còn treo ở ngoài. Game này không có sảnh
        // riêng — nút BACK đi qua _showExitPopup rồi GameUtils.backToMainScene, tức
        // đường ra duy nhất kết thúc ở đây. Đặt cờ TRƯỚC this._super(): sau nó layer
        // đã rời cảnh.
        this._leaving = true;
        this._super();
    },

    // =========================================================
    //  PARTICLES
    // =========================================================
    _spawnParticles: function (x, y, color, count) {
        for (var i = 0; i < count; i++) {
            this._particles.push({
                x: x, y: y,
                vx: (Math.random() - 0.5) * 6,
                vy: -Math.random() * 5 - 2,
                life: 30 + Math.floor(Math.random() * 20),
                color: color, r: 4
            });
        }
    },

    _updateParticles: function () {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var pt = this._particles[i];
            pt.x  += pt.vx;
            pt.y  += pt.vy;
            pt.vy += 0.3;
            pt.life--;
            if (pt.life <= 0) this._particles.splice(i, 1);
        }
    },

    // =========================================================
    //  MAIN UPDATE
    // =========================================================
    update: function (dt) {
        this._animTick++;

        if (this._gameState === 'playing') {
            this._updatePlayer();
            this._updateCheckpoints();
            this._updateWeaponItems();
            this._updateEnemies();
            this._updateBoss();
            this._updateBullets();
            this._updateParticles();
            this._updateKillStreak();
            this._updateScorePopups();
            if (this._screenFlash > 0) this._screenFlash--;
        } else if (this._gameState === 'stageclear') {
            this._stageTransTimer--;
            if (this._stageTransTimer <= 0) {
                this._hideOverlay();
                this._stage++;
                this._gameState    = 'playing';
                this._player       = this._createPlayer();
                this._player.invincible = 60;
                this._pBullets     = [];
                this._eBullets     = [];
                this._particles    = [];
                this._cameraX      = 0;
                this._weapon       = this.CT_WPN_GUN;
                this._weaponTimer  = 0;
                this._killStreak   = 0;
                this._killStreakTimer = 0;
                this._buildLevel();
            }
        }

        this._draw();
    },

    // =========================================================
    //  DRAW
    // =========================================================
    _draw: function () {
        this._dn.clear();

        var cfg      = CONTRA_STAGES[this._stage];
        var W        = this._W;
        var H        = this._H;
        var cam      = this._cameraX;
        var GROUND_Y = this._GROUND_Y;

        // ---- Background ----
        this._fr(0, 0, W, H, cfg.skyBotC);
        this._fr(0, 0, W, Math.floor(H * 0.6), cc.color(
            Math.floor((cfg.skyTopC.r + cfg.skyBotC.r) / 2),
            Math.floor((cfg.skyTopC.g + cfg.skyBotC.g) / 2),
            Math.floor((cfg.skyTopC.b + cfg.skyBotC.b) / 2)
        ));
        this._fr(0, 0, W, Math.floor(H * 0.3), cfg.skyTopC);

        // ---- Mountains (parallax 0.2) ----
        var mtC = cc.color(
            Math.floor(cfg.skyTopC.r * 0.7),
            Math.floor(cfg.skyTopC.g * 0.7),
            Math.floor(cfg.skyTopC.b * 0.75)
        );
        var mtParallax = (cam * 0.2) % 220;
        for (var mi = -1; mi < Math.ceil(W / 220) + 1; mi++) {
            var mtX    = mi * 220 - mtParallax;
            var mtBase = GROUND_Y + 10;
            var mtH    = 90;
            var mtW    = 110;
            var mtCocosBase = H - mtBase;
            var mtCocosTop  = H - (mtBase - mtH);
            this._dn.drawPoly([
                cc.p(mtX,          mtCocosBase),
                cc.p(mtX + mtW/2,  mtCocosTop),
                cc.p(mtX + mtW,    mtCocosBase)
            ], mtC, 0, mtC);
            var mt2X = mtX + 130;
            this._dn.drawPoly([
                cc.p(mt2X,          mtCocosBase),
                cc.p(mt2X + 40,     H - (mtBase - 60)),
                cc.p(mt2X + 80,     mtCocosBase)
            ], mtC, 0, mtC);
        }

        // ---- Trees (parallax 0.35) ----
        var treeP  = (cam * 0.35) % 180;
        var trunkC = cc.color(
            Math.floor(cfg.groundC.r * 0.5),
            Math.floor(cfg.groundC.g * 0.4),
            Math.floor(cfg.groundC.b * 0.3)
        );
        var foliageC = cc.color(
            Math.floor(cfg.groundC.r * 0.8),
            Math.min(255, Math.floor(cfg.groundC.g * 1.1)),
            Math.floor(cfg.groundC.b * 0.6)
        );
        for (var ti = -1; ti < Math.ceil(W / 180) + 1; ti++) {
            var tX = ti * 180 - treeP;
            this._fr(tX + 7, GROUND_Y - 28, 6, 28, trunkC);
            this._fc(tX + 10, GROUND_Y - 42, 16, foliageC);
            var bX = tX + 50;
            this._fr(bX + 5, GROUND_Y - 14, 4, 14, trunkC);
            this._fc(bX + 7, GROUND_Y - 23, 10, foliageC);
        }

        // ---- Clouds (parallax 0.1) ----
        var cloudC = cc.color(255, 255, 255, 160);
        var cloudP = (cam * 0.1) % 300;
        var cloudDefs = [
            { offX: 0,   y: 40, r1: 18, r2: 13, r3: 15, dx: 20 },
            { offX: 300, y: 60, r1: 14, r2: 10, r3: 12, dx: 16 },
            { offX: 130, y: 28, r1: 20, r2: 14, r3: 16, dx: 22 },
            { offX: 210, y: 50, r1: 12, r2:  9, r3: 11, dx: 14 }
        ];
        for (var ci = 0; ci < cloudDefs.length; ci++) {
            var cd = cloudDefs[ci];
            for (var cj = -1; cj < Math.ceil(W / 300) + 1; cj++) {
                var cX = cj * 300 + cd.offX - cloudP;
                this._fc(cX,            cd.y,     cd.r1, cloudC);
                this._fc(cX + cd.dx,    cd.y - 8, cd.r2, cloudC);
                this._fc(cX + cd.dx*2,  cd.y,     cd.r3, cloudC);
            }
        }

        // ---- Ground ----
        this._fr(0, GROUND_Y,      W, 12, cfg.groundC);
        this._fr(0, GROUND_Y + 12, W, H - GROUND_Y - 12, cfg.dirtC);
        var grassLineC = cc.color(
            Math.max(0, cfg.groundC.r - 20),
            Math.max(0, cfg.groundC.g - 20),
            Math.max(0, cfg.groundC.b - 10)
        );
        this._fr(0, GROUND_Y + 4, W, 2, grassLineC);
        this._fr(0, GROUND_Y + 9, W, 1, grassLineC);

        // ---- Platforms ----
        for (var pi = 0; pi < this._platforms.length; pi++) {
            var plt = this._platforms[pi];
            var px  = plt.x - cam;
            if (px + plt.w < 0 || px > W) continue;
            this._fr(px, plt.y, plt.w, plt.h, plt.color);
            this._fr(px, plt.y, plt.w, 4, plt.topColor);
        }

        // ---- Checkpoints ----
        for (var cpIdx = 0; cpIdx < this._checkpoints.length; cpIdx++) {
            this._drawCheckpoint(this._checkpoints[cpIdx], cam);
        }

        // ---- Weapon items ----
        for (var wii = 0; wii < this._weaponItems.length; wii++) {
            if (!this._weaponItems[wii].collected) {
                this._drawWeaponItem(this._weaponItems[wii], cam);
            }
        }

        // ---- Exit flag ----
        var exitX = this._exit.x - cam;
        if (exitX > -10 && exitX < W + 10) {
            this._fr(exitX, GROUND_Y - 200, 4, 200, cc.color(200, 200, 200));
            var flagColor = (Math.floor(this._animTick / 10) % 2 === 0)
                ? cc.color(255, 50, 50)
                : cc.color(255, 200, 50);
            this._fr(exitX + 4, GROUND_Y - 200, 30, 20, flagColor);
        }

        // ---- Thanh mau boss (co vach bao pha) ----
        if (this._boss && !this._boss.dead) {
            var bossBarW = 200;
            var bossBarX = (W - bossBarW) / 2;
            this._fr(bossBarX, 44, bossBarW, 10, cc.color(60, 0, 0));
            var hpRatio = this._boss.hp / this._boss.maxHp;
            var barColor = (this._boss.phase === 3) ? cc.color(255, 80, 0) :
                           (this._boss.phase === 2) ? cc.color(255, 160, 0) :
                                                      cc.color(255, 30, 30);
            this._fr(bossBarX, 44, Math.floor(bossBarW * hpRatio), 10, barColor);
            // Tanda fase: garis putus di 60% dan 30%
            var ph2X = bossBarX + Math.floor(bossBarW * this.CT_BOSS_PH2_FRAC);
            var ph3X = bossBarX + Math.floor(bossBarW * this.CT_BOSS_PH3_FRAC);
            this._fr(ph2X - 1, 44, 2, 10, cc.color(255, 255, 0, 180));
            this._fr(ph3X - 1, 44, 2, 10, cc.color(255, 255, 0, 180));
        }

        // ---- Particles ----
        for (var parti = 0; parti < this._particles.length; parti++) {
            var pt = this._particles[parti];
            var palpha = Math.floor((pt.life / 50) * 255);
            this._fc(pt.x - cam, pt.y, pt.r,
                cc.color(pt.color.r, pt.color.g, pt.color.b, palpha));
        }

        // ---- Enemy bullets ----
        var eBulletColor = cc.color(255, 100, 50);
        for (var ebi = 0; ebi < this._eBullets.length; ebi++) {
            var eb = this._eBullets[ebi];
            this._fc(eb.x - cam, eb.y, 4, eBulletColor);
        }

        // ---- Player bullets ----
        for (var pbi = 0; pbi < this._pBullets.length; pbi++) {
            var pb = this._pBullets[pbi];
            this._drawPlayerBullet(pb, cam);
        }

        // ---- Enemies ----
        for (var ei = 0; ei < this._enemies.length; ei++) {
            var ee = this._enemies[ei];
            if (ee.dead) continue;
            var exs = ee.x - cam;
            if (exs + ee.w < 0 || exs > W) continue;
            this._drawEnemy(ee, exs);
        }

        // ---- Boss ----
        if (this._boss && !this._boss.dead) {
            this._drawBoss(this._boss.x - cam);
        }

        // ---- Player ----
        this._drawPlayer();

        // ---- Controls ----
        this._drawControls();

        // ---- Screen flash (streak/pickup/phase) ----
        // Chi duoc rung DrawNode, khong duoc rung ca layer, vi
        // _addBackButton do cham theo toa do tuyet doi cua layer.
        if (this._screenFlash > 0) {
            var fa = Math.floor((this._screenFlash / this.CT_FLASH_DUR) * 100);
            this._fr(0, 0, W, H, cc.color(255, 255, 255, fa));
        }
    },

    // =========================================================
    //  DRAW PLAYER BULLET
    // =========================================================
    _drawPlayerBullet: function (pb, cam) {
        var sx = pb.x - cam;
        var sy = pb.y;
        if (pb.wpn === this.CT_WPN_LASER) {
            // Laser: vach dai mau cyan
            var ldir = pb.vx > 0 ? 1 : (pb.vx < 0 ? -1 : 0);
            this._fr(sx - ldir * 10, sy - 2, 24, 4, cc.color(100, 220, 255));
        } else if (pb.wpn === this.CT_WPN_FIREBALL) {
            // Fireball: qua cau do to, nhap nhay
            var fbColor = (this._animTick % 4 < 2)
                ? cc.color(255, 80, 40) : cc.color(255, 160, 60);
            this._fc(sx, sy, 8, fbColor);
        } else if (pb.wpn === this.CT_WPN_RAPID) {
            // Rapid: vien nho mau trang
            this._fc(sx, sy, 3, cc.color(220, 220, 255));
        } else if (pb.wpn === this.CT_WPN_SPREAD) {
            // Spread: vien mau cam
            this._fc(sx, sy, 4, cc.color(255, 160, 40));
        } else {
            // GUN default
            this._fc(sx, sy, 4, cc.color(255, 255, 100));
        }
    },

    // =========================================================
    //  DRAW PLAYER
    // =========================================================
    _drawPlayer: function () {
        var p = this._player;

        if (p.dead) {
            if (p.respawnTimer > 0) return;
            var cam = this._cameraX;
            var px  = p.x - cam;
            var py  = p.y;
            var flash = Math.floor(p.deadTimer / 3) % 2 === 0;
            var dBody = flash ? cc.color(255, 80, 80) : cc.color(200, 50, 50);
            var dHelm = flash ? cc.color(255, 50, 50) : cc.color(150, 20, 20);
            var dSkin = cc.color(220, 180, 140);
            var dir   = (p.facing >= 0) ? 1 : -1;
            this._fr(px, py + 12, 28, 12, dBody);
            this._fr(px + (dir > 0 ? 22 : -6), py + 6, 12, 12, dSkin);
            this._fr(px + (dir > 0 ? 21 : -7), py + 6, 14,  6, dHelm);
            this._fr(px + 2,  py + 22, 8, 10, dBody);
            this._fr(px + 14, py + 20, 8, 10, dBody);
            return;
        }

        if (p.invincible > 0 && Math.floor(this._animTick / 4) % 2 === 1) return;

        var cam = this._cameraX;
        var px  = p.x - cam;
        var py  = p.crouching ? p.y + 12 : p.y;

        var bodyColor   = cc.color(40, 160, 40);
        var helmetColor = cc.color(30, 100, 30);
        var skinColor   = cc.color(220, 180, 140);
        var gunColor    = cc.color(80, 80, 80);

        // Mau nong sung doi theo sung dang cam, de nguoi choi thay ngay
        if (this._weapon === this.CT_WPN_LASER)    gunColor = cc.color(60, 160, 220);
        if (this._weapon === this.CT_WPN_SPREAD)   gunColor = cc.color(200, 130, 40);
        if (this._weapon === this.CT_WPN_FIREBALL) gunColor = cc.color(200, 60, 20);
        if (this._weapon === this.CT_WPN_RAPID)    gunColor = cc.color(160, 160, 200);

        if (!p.crouching) {
            this._fr(px + 4,  py + 26, 8,  10, bodyColor);
            this._fr(px + 12, py + 26, 8,  10, bodyColor);
            this._fr(px + 2,  py + 12, 20, 16, bodyColor);
            this._fr(px + 4,  py,      16, 14, skinColor);
            this._fr(px + 2,  py,      20,  7, helmetColor);
        } else {
            this._fr(px + 2, py + 4, 20, 14, bodyColor);
            this._fr(px + 4, py,     16,  8, skinColor);
            this._fr(px + 2, py,     20,  5, helmetColor);
        }

        var aimDir = p.aimDir;
        if (aimDir === 'right')        this._fr(px + 20, py + 14, 14, 4, gunColor);
        else if (aimDir === 'left')    this._fr(px - 10, py + 14, 14, 4, gunColor);
        else if (aimDir === 'up')      this._fr(px + 10, py - 10,  4, 14, gunColor);
        else if (aimDir === 'upright') this._fr(px + 16, py + 4,  10,  3, gunColor);
        else if (aimDir === 'upleft')  this._fr(px - 2,  py + 4,  10,  3, gunColor);
    },

    // =========================================================
    //  DRAW WEAPON ITEM
    // =========================================================
    _drawWeaponItem: function (wi, cam) {
        var wx = wi.x - cam;
        if (wx + wi.w < 0 || wx > this._W) return;
        // Thung nhap nhay cho de thay tu xa
        var pulse = Math.floor(this._animTick / 8) % 2 === 0;
        var boxColor;
        if (wi.type === this.CT_WPN_SPREAD)   boxColor = cc.color(pulse ? 255 : 200, 130, 40);
        else if (wi.type === this.CT_WPN_LASER)    boxColor = cc.color(40, pulse ? 200 : 150, 255);
        else if (wi.type === this.CT_WPN_FIREBALL) boxColor = cc.color(pulse ? 255 : 200, 60, 20);
        else                                       boxColor = cc.color(180, 180, pulse ? 255 : 200);
        this._fr(wx, wi.y, wi.w, wi.h, boxColor);
        this._sr(wx, wi.y, wi.w, wi.h, cc.color(255, 255, 255, 180), 2);
        // Chu cai dau cua ten sung nam giua thung
        // (khong dung ccui.Text o day vi thung nam trong toa do the gioi
        //  va DrawNode thi khong ve duoc chu.
        //  Chi rieng mau thung cung du de phan biet loai sung.)
    },

    // =========================================================
    //  DRAW CHECKPOINT
    // =========================================================
    _drawCheckpoint: function (cp, cam) {
        var cpX = cp.x - cam;
        if (cpX < -10 || cpX > this._W + 10) return;
        var GROUND_Y = this._GROUND_Y;
        // Tiang
        var poleColor = cp.triggered
            ? cc.color(100, 220, 100) : cc.color(180, 180, 180);
        this._fr(cpX, GROUND_Y - 80, 3, 80, poleColor);
        // Bendera kecil
        var flagC = cp.triggered
            ? cc.color(40, 200, 40)
            : cc.color(200, 200, 50, 180);
        this._fr(cpX + 3, GROUND_Y - 80, 18, 12, flagC);
        // Vong tron xanh khi da kich hoat
        if (cp.triggered) {
            this._fc(cpX + 1, GROUND_Y - 84, 5, cc.color(40, 255, 40, 200));
        }
    },

    // =========================================================
    //  DRAW ENEMY
    // =========================================================
    _drawEnemy: function (e, ex) {
        var ey = e.y;

        if (e.type === 0) {
            var sColor = cc.color(180, 30, 30);
            var sHelm  = cc.color(120, 15, 15);
            var sSkin  = cc.color(200, 160, 120);
            this._fr(ex + 4,  ey + 22, 8,  10, sColor);
            this._fr(ex + 12, ey + 22, 8,  10, sColor);
            this._fr(ex + 2,  ey + 10, 20, 14, sColor);
            this._fr(ex + 4,  ey,      16, 12, sSkin);
            this._fr(ex + 2,  ey,      20,  6, sHelm);
            if (e.facing > 0) this._fr(ex + 20, ey + 12, 10, 3, cc.color(60,60,60));
            else               this._fr(ex -  6, ey + 12, 10, 3, cc.color(60,60,60));

        } else if (e.type === 1) {
            var gColor = cc.color(30, 60, 180);
            var gHelm  = cc.color(20, 40, 130);
            var gSkin  = cc.color(200, 160, 120);
            this._fr(ex + 4,  ey + 22, 8,  10, gColor);
            this._fr(ex + 12, ey + 22, 8,  10, gColor);
            this._fr(ex + 2,  ey + 10, 20, 14, gColor);
            this._fr(ex + 4,  ey,      16, 12, gSkin);
            this._fr(ex + 2,  ey,       20,  6, gHelm);
            if (e.facing > 0) this._fr(ex + 20, ey + 12, 14, 4, cc.color(60,60,60));
            else               this._fr(ex - 10, ey + 12, 14, 4, cc.color(60,60,60));

        } else if (e.type === 2) {
            var tBase   = cc.color(80, 80, 90);
            var tBarrel = cc.color(50, 50, 60);
            var tFlash  = cc.color(200, 200, 210);
            this._fr(ex, ey + 14, 28, 18, tBase);
            this._fr(ex + 6, ey + 4, 16, 14, tBase);
            var dpts = [
                cc.p(ex + 6,  this._H - ey - 4),
                cc.p(ex + 22, this._H - ey - 4),
                cc.p(ex + 24, this._H - ey - 8),
                cc.p(ex + 14, this._H - ey - 14),
                cc.p(ex + 4,  this._H - ey - 8)
            ];
            this._dn.drawPoly(dpts, tFlash, 0, tFlash);
            if (e.facing > 0) this._fr(ex + 24, ey + 12, 14, 6, tBarrel);
            else               this._fr(ex - 10, ey + 12, 14, 6, tBarrel);

        } else if (e.type === 3) {
            // Jumper: xanh sang hon, dang chuan bi nhay
            var jColor = cc.color(40, 180, 60);
            var jHelm  = cc.color(20, 120, 40);
            var jSkin  = cc.color(200, 160, 120);
            // Dang chan mot chut khi dang o tren khong
            var legOff = e.onGround ? 0 : 4;
            this._fr(ex + 2,  ey + 22 - legOff, 10, 10, jColor);
            this._fr(ex + 14, ey + 22 + legOff, 10, 10, jColor);
            this._fr(ex + 2,  ey + 10, 20, 14, jColor);
            this._fr(ex + 4,  ey,      16, 12, jSkin);
            this._fr(ex + 2,  ey,      20,  6, jHelm);
            if (e.facing > 0) this._fr(ex + 20, ey + 12, 10, 3, cc.color(40,80,40));
            else               this._fr(ex -  6, ey + 12, 10, 3, cc.color(40,80,40));

        } else if (e.type === 4) {
            // Sniper: xam dam, nong sung dai nhin ra ngay
            var snColor = cc.color(60, 60, 70);
            var snHelm  = cc.color(40, 40, 50);
            var snSkin  = cc.color(200, 160, 120);
            var snBarrel = cc.color(30, 30, 40);
            this._fr(ex + 4,  ey + 22, 8,  10, snColor);
            this._fr(ex + 12, ey + 22, 8,  10, snColor);
            this._fr(ex + 2,  ey + 10, 20, 14, snColor);
            this._fr(ex + 4,  ey,      16, 12, snSkin);
            this._fr(ex + 2,  ey,      20,  6, snHelm);
            // Nong dai 18px, nhin la phan biet duoc voi cac loai khac
            if (e.facing > 0) this._fr(ex + 20, ey + 11, 18, 4, snBarrel);
            else               this._fr(ex - 14, ey + 11, 18, 4, snBarrel);
            // Titik merah kecil di kepala (laser sight)
            this._fc(ex + (e.facing > 0 ? 22 : 4), ey + 5, 2, cc.color(255, 50, 50));
        }
    },

    // =========================================================
    //  DRAW BOSS
    // =========================================================
    _drawBoss: function (bx) {
        var boss   = this._boss;
        var by     = boss.y;
        var lowHp  = boss.hp < boss.maxHp * this.CT_BOSS_PH3_FRAC;
        var midHp  = boss.hp < boss.maxHp * this.CT_BOSS_PH2_FRAC;
        var flash  = lowHp && Math.floor(this._animTick / 3) % 2 === 0;

        // Doi mau theo pha de nguoi choi thay boss dang nguy hiem dan len
        var bColor = flash           ? cc.color(255, 120, 0) :
                     boss.phase >= 3 ? cc.color(200, 60, 0)  :
                     boss.phase >= 2 ? cc.color(180, 20, 0)  :
                                       cc.color(150, 0,   0);
        var bDark  = cc.color(80, 0, 0);
        var bEye   = (boss.phase >= 2) ? cc.color(255, 160, 0) : cc.color(255, 255, 0);

        this._fr(bx,      by + 20, 80, 60, bColor);
        this._fr(bx + 10, by,      60, 24, bColor);
        this._fc(bx + 24, by + 10, 7, bEye);
        this._fc(bx + 52, by + 10, 7, bEye);
        this._fr(bx - 14, by + 24, 22, 30, bDark);
        this._fr(bx + 72, by + 24, 22, 30, bDark);
        this._fr(bx + 8,  by + 68, 20, 14, bDark);
        this._fr(bx + 52, by + 68, 20, 14, bDark);

        // Pha 3: lua bung quanh boss
        if (boss.phase >= 3 && this._animTick % 4 === 0) {
            this._spawnParticles(
                boss.x + Math.random() * 80,
                boss.y + Math.random() * 80,
                cc.color(255, Math.floor(Math.random() * 100), 0), 1
            );
        }
    },

    // =========================================================
    //  DRAW TOUCH CONTROLS
    // =========================================================
    _drawControls: function () {
        var b      = this._BTNS;
        var btnBg  = cc.color(255, 255, 255, 40);
        var btnAct = cc.color(255, 255, 255, 100);
        var txtC   = cc.color(255, 255, 255, 200);
        var names  = ['up','down','left','right','A','B'];
        var active = {
            up: this._btnUp, down: this._btnDown,
            left: this._btnLeft, right: this._btnRight,
            A: this._btnA, B: this._btnB
        };

        for (var ni = 0; ni < names.length; ni++) {
            var nm  = names[ni];
            var r   = b[nm];
            var bg  = active[nm] ? btnAct : btnBg;
            this._fr(r.x, r.y, r.w, r.h, bg);
            this._sr(r.x, r.y, r.w, r.h, cc.color(255,255,255,120), 2);
            var cx = r.x + r.w / 2;
            var cy = r.y + r.h / 2;

            if (nm === 'up') {
                this._dn.drawPoly([
                    cc.p(cx,    this._H - cy + 16),
                    cc.p(cx-14, this._H - cy - 10),
                    cc.p(cx+14, this._H - cy - 10)
                ], txtC, 0, txtC);
            } else if (nm === 'down') {
                this._dn.drawPoly([
                    cc.p(cx,    this._H - cy - 16),
                    cc.p(cx-14, this._H - cy + 10),
                    cc.p(cx+14, this._H - cy + 10)
                ], txtC, 0, txtC);
            } else if (nm === 'left') {
                this._dn.drawPoly([
                    cc.p(cx - 16, this._H - cy),
                    cc.p(cx + 10, this._H - cy + 14),
                    cc.p(cx + 10, this._H - cy - 14)
                ], txtC, 0, txtC);
            } else if (nm === 'right') {
                this._dn.drawPoly([
                    cc.p(cx + 16, this._H - cy),
                    cc.p(cx - 10, this._H - cy + 14),
                    cc.p(cx - 10, this._H - cy - 14)
                ], txtC, 0, txtC);
            } else if (nm === 'A') {
                this._fc(cx, cy, 16, active[nm]
                    ? cc.color(80, 200, 80, 180) : cc.color(40, 120, 40, 100));
                this._sr(r.x+2, r.y+2, r.w-4, r.h-4, cc.color(100,255,100,150), 2);
            } else if (nm === 'B') {
                this._fc(cx, cy, 16, active[nm]
                    ? cc.color(200, 80, 80, 180) : cc.color(120, 40, 40, 100));
                this._sr(r.x+2, r.y+2, r.w-4, r.h-4, cc.color(255,100,100,150), 2);
            }
        }
    }
});
