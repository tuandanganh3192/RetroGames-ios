/**
 * Sky Shooter — SkyShooterGameLayer.js (v2)
 * Vertical scrolling shooter. State machine:
 *   selectShip → playing → bossIntro → bossFight → bossClear → [next stage / victory]
 *   any state → gameOver
 *
 * Đào sâu so với v1:
 *  • 5 cấp vũ khí chính: fan 1→2→3→3+flanks→5 viên
 *  • Đội hình địch có bài bản: row / wedge / pincer / diamond / arrowhead
 *  • Hệ combo/nhân điểm x1-x5, vỡ combo khi player bị bắn
 *  • Vũ khí bom màn hình (secondary 'bomb'): xoá sạch kẻ địch, flash + rung màn
 *  • Juice: hạt nổ cc.DrawNode, flash overlay qua _fxDn, popup điểm ccui.Text pool
 *  • Nền nebula tiến hoá từ stage 4 trở đi
 *  • Nhấp nháy trắng trên boss khi trúng đạn
 *  • Career stats lưu localStorage
 *  • SkyShooterSoundEngine gắn tất cả sự kiện
 *
 * Lý do _dn và _fxDn tách nhau: _dn rung khi player bị bắn (setPosition offset),
 * nhưng flash overlay phải luôn che đúng toàn màn hình bất kể rung — nên _fxDn
 * không bao giờ bị dời. Không dời layer vì _addBackButton dùng toạ độ tuyệt đối.
 */

// ── Hằng số hiện có (giữ nguyên) ────────────────────────────────────

var SS_SHIP_COLORS = [
    { name: 'Blue',   r:50,  g:150, b:255, hp:100, speed:220, fireRate:18 },
    { name: 'Red',    r:230, g:50,  b:50,  hp:130, speed:170, fireRate:22 },
    { name: 'Yellow', r:255, g:210, b:0,   hp:80,  speed:280, fireRate:14 }
];

var SS_WAVE_COUNTS = [3, 3, 4, 4, 5, 5, 6, 6, 7, 7];

var SS_STAGE_THEMES = [
    null,
    'alien','alien','alien',
    'robot','robot','robot','robot',
    'hybrid','hybrid','hybrid'
];

var SS_ENEMY_DEFS = {
    grunt:         { hp:20,  speed:70,  score:100, shootRate:120, w:24, h:24 },
    shooter:       { hp:30,  speed:50,  score:150, shootRate:60,  w:28, h:24 },
    kamikaze:      { hp:15,  speed:160, score:80,  shootRate:0,   w:20, h:20 },
    drone:         { hp:25,  speed:75,  score:120, shootRate:110, w:26, h:24 },
    tankDrone:     { hp:55,  speed:45,  score:200, shootRate:55,  w:30, h:28 },
    gunship:       { hp:40,  speed:55,  score:180, shootRate:50,  w:32, h:28 },
    hybridGrunt:   { hp:35,  speed:90,  score:150, shootRate:100, w:26, h:24 },
    hybridShooter: { hp:50,  speed:60,  score:220, shootRate:45,  w:30, h:26 },
    cyberKamikaze: { hp:20,  speed:180, score:130, shootRate:0,   w:22, h:22 }
};

var SS_THEME_ENEMIES = {
    alien:  ['grunt','shooter','kamikaze'],
    robot:  ['drone','tankDrone','gunship'],
    hybrid: ['hybridGrunt','hybridShooter','cyberKamikaze']
};

var SS_BOSS_DEFS = [
    null,
    { name:'ALIEN QUEEN',      hp:300,  speed:50,  score:2000,  w:60,  h:50, color:[180,0,220],  pattern:'spread'     },
    { name:'TENTACLE BEAST',   hp:450,  speed:55,  score:3000,  w:64,  h:56, color:[120,0,160],  pattern:'minions'    },
    { name:'SPIDER MOTHERSHIP',hp:600,  speed:70,  score:4000,  w:72,  h:60, color:[100,0,140],  pattern:'charge'     },
    { name:'MECH GUARDIAN',    hp:800,  speed:80,  score:5000,  w:68,  h:60, color:[20,80,160],  pattern:'zigzag'     },
    { name:'LASER TOWER',      hp:900,  speed:0,   score:6000,  w:60,  h:80, color:[0,150,200],  pattern:'laserSweep' },
    { name:'BATTLE CARRIER',   hp:1100, speed:60,  score:7000,  w:90,  h:60, color:[10,60,130],  pattern:'dronesWave' },
    { name:'SIEGE FORTRESS',   hp:1300, speed:45,  score:8000,  w:80,  h:70, color:[20,50,100],  pattern:'heavyShot'  },
    { name:'CYBER HYDRA',      hp:1600, speed:55,  score:10000, w:100, h:70, color:[80,0,120],   pattern:'hydra'      },
    { name:'OMEGA HIVEMIND',   hp:2000, speed:100, score:12000, w:80,  h:80, color:[60,0,100],   pattern:'teleport'   },
    { name:'FINAL OVERLORD',   hp:3000, speed:80,  score:20000, w:100, h:90, color:[40,0,80],    pattern:'overlord'   }
];

var SS_STARS = (function () {
    var arr = [];
    for (var i = 0; i < 60; i++) {
        arr.push({
            x:      Math.random(),
            y:      Math.random(),
            speed:  0.3 + Math.random() * 0.9,
            r:      0.5 + Math.random() * 1.5,
            bright: 100 + Math.floor(Math.random() * 155)
        });
    }
    return arr;
}());

// ── Hằng số mới ──────────────────────────────────────────────────────

// Vũ khí: tối đa 5 cấp (v1 dừng ở 3)
var SS_MAX_WEAPON_LV = 5;

// Ngưỡng số kill liên tiếp không bị bắn → nhân điểm x2, x3, x4, x5
var SS_COMBO_THRESHOLDS = [5, 10, 20, 30];
var SS_COMBO_MULTS      = [2,  3,  4,  5];

// Đội hình địch xoay vòng theo chỉ số wave (0-indexed)
var SS_WAVE_FORMATIONS = [
    'row', 'wedge', 'row', 'pincer', 'wedge',
    'diamond', 'row', 'arrowhead', 'pincer', 'diamond'
];

// Sát thương bom lên boss
var SS_BOMB_BOSS_DMG = 200;

// localStorage key lưu career
var SS_CAREER_KEY = 'ss_career';

// Pool nhãn popup điểm (ccui.Text tái dùng, không tạo/hủy mỗi lần giết địch)
var SS_POPUP_POOL = 10;

// ── Module-level helper: xây đội hình địch ──────────────────────────
/**
 * Tính {x, yOff} cho count kẻ địch theo kiểu đội hình.
 * yOff > 0 nghĩa là spawn thêm bấy nhiêu pixel phía trên màn hình,
 * tạo hiệu ứng "vào sân trễ hơn" khi kẻ địch rơi xuống — đội hình mới nhìn
 * thấy được dù tất cả đều di chuyển thẳng xuống.
 */
function _ssBuildFormation(type, count, W) {
    var margin  = 30;
    var avail   = W - 2 * margin;
    var spacing = avail / (count + 1);
    var result  = [];
    var i, dist, half, lsp, rsp, t, spread;

    if (type === 'wedge') {
        // Đỉnh mũi tên vào trước (ít yOff), hai cánh vào sau
        for (i = 0; i < count; i++) {
            dist = Math.abs(i - (count - 1) / 2);
            result.push({ x: margin + spacing * (i + 1), yOff: Math.round(dist) * 28 });
        }
    } else if (type === 'pincer') {
        // Hai nhóm từ hai bên, hội tụ vào giữa
        half = Math.ceil(count / 2);
        lsp  = (W * 0.38) / (half + 1);
        rsp  = (W * 0.38) / (count - half + 1);
        for (i = 0; i < half; i++) {
            result.push({ x: lsp * (i + 1), yOff: i * 18 });
        }
        for (i = 0; i < count - half; i++) {
            result.push({ x: W - rsp * (i + 1), yOff: i * 18 });
        }
    } else if (type === 'diamond') {
        // Rộng ở giữa (sin peak), hẹp ở hai đầu
        for (i = 0; i < count; i++) {
            t      = i / (count - 1 || 1);
            spread = Math.sin(t * Math.PI) * avail * 0.38;
            dist   = Math.abs(i - (count - 1) / 2);
            result.push({
                x:    W / 2 - avail * 0.19 + spread,
                yOff: Math.round(dist) * 22
            });
        }
    } else if (type === 'arrowhead') {
        // Ngược wedge: hai cánh vào trước, đỉnh vào sau
        var maxD = (count - 1) / 2;
        for (i = 0; i < count; i++) {
            dist = Math.abs(i - maxD);
            result.push({ x: margin + spacing * (i + 1), yOff: Math.round(maxD - dist) * 28 });
        }
    } else {
        // 'row': hàng ngang, tất cả vào cùng lúc — dễ thở nhất
        for (i = 0; i < count; i++) {
            result.push({ x: margin + spacing * (i + 1), yOff: 0 });
        }
    }
    return result;
}

// ── Layer chính ──────────────────────────────────────────────────────
var SkyShooterGameLayer = cc.Layer.extend({
    ctor: function () { this._super(); this.init(); return true; },

    init: function () {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;

        // _dn: đồ hoạ game chính — CÓ THỂ bị rung (setPosition) khi player bị bắn.
        // _fxDn: overlay (flash) — không bao giờ bị rung, luôn che đúng toàn màn.
        // Tách ra vì nếu dùng chung một DrawNode thì flash bị lệch theo rung.
        this._dn   = new cc.DrawNode();
        this._fxDn = new cc.DrawNode();
        this.addChild(this._dn,   0);
        this.addChild(this._fxDn, 5);

        this._animTick = 0;
        this._state    = 'selectShip';
        this._shipIdx  = 0;

        // Cờ cho callback quảng cáo của _replayRun biết layer này sắp chết.
        // Hiện màn Sky Shooter KHÔNG có nút BACK hay đường về sảnh nào của riêng nó,
        // nên chưa chỗ nào bật cờ lên và _replayRun đang dựa vào isRunning(). Giữ khai
        // báo ở đây để ai thêm đường thoát về sau nhớ đặt `this._leaving = true` ở đầu
        // hàm đó — thiếu một nhịp là quảng cáo đóng xong lại bày HUD của cảnh đã rời.
        this._leaving  = false;
        this._stage    = 1;
        this._score    = 0;

        // Hệ combo
        this._combo        = 0;     // số kill liên tiếp kể từ lần cuối bị bắn
        this._comboDisplay = 0;     // frame countdown hiển thị nhãn x-COMBO

        // Hiệu ứng màn hình
        this._screenFlashAlpha = 0;
        this._flashR = 255; this._flashG = 255; this._flashB = 255;
        this._shakeTick = 0;
        this._shakeAmp  = 0;

        // Hạt nổ (vẽ trong _dn)
        this._particles = [];

        // Career stats từ localStorage
        this._career = this._loadCareer();

        this._initPlayer();
        this._initEnemies();
        this._initBullets();
        this._initDrops();
        this._initBoss();
        this._initHUD();
        this._initInput();

        // Back button đọc this._H và dùng toạ độ tuyệt đối — phải gọi sau khi
        // this._W/_H đã được đặt.
        _addBackButton(this);

        this.scheduleUpdate();
        return true;
    },

    _initPlayer:  function () { this._player = null; },
    _initEnemies: function () { this._enemies = []; this._waves = []; this._waveIdx = 0; },
    _initBullets: function () { this._pBullets = []; this._eBullets = []; this._subAmmo = 0; },
    _initDrops:   function () { this._drops = []; },
    _initBoss:    function () { this._boss = null; },

    // ── HUD ─────────────────────────────────────────────────

    _initHUD: function () {
        var W = this._W, H = this._H;

        // Tất cả nhãn dùng ccui.Text + res.FONT_GAME (font 8-bit, ASCII only).
        // cc.LabelTTF bị thay toàn bộ vì brief yêu cầu thống nhất font.

        this._lblSelectTitle = new ccui.Text('SELECT YOUR SHIP', res.FONT_GAME, 20);
        this._lblSelectTitle.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSelectTitle.setPosition(W/2, H - 40);
        this._lblSelectTitle.setColor(cc.color(255,255,255));
        this.addChild(this._lblSelectTitle, 10);

        this._lblSelectHint = new ccui.Text('< > to choose   SPACE / tap to confirm', res.FONT_GAME, 11);
        this._lblSelectHint.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSelectHint.setPosition(W/2, 28);
        this._lblSelectHint.setColor(cc.color(180,180,180));
        this.addChild(this._lblSelectHint, 10);

        var shipNames = ['BLUE\nHP:100  SPD:***', 'RED\nHP:130  SPD:**', 'YELLOW\nHP:80  SPD:****'];
        this._lblShipNames = [];
        for (var i = 0; i < 3; i++) {
            var lbl = new ccui.Text(shipNames[i], res.FONT_GAME, 11);
            lbl.setAnchorPoint(cc.p(0.5, 0.5));
            lbl.setPosition(W/3 * i + W/6, H * 0.72);
            lbl.setColor(cc.color(200,200,200));
            this.addChild(lbl, 10);
            this._lblShipNames.push(lbl);
        }

        this._lblScore = new ccui.Text('0', res.FONT_GAME, 13);
        this._lblScore.setAnchorPoint(cc.p(1.0, 0.5));
        this._lblScore.setPosition(W - 8, H - 12);
        this._lblScore.setColor(cc.color(255,220,0));
        this._lblScore.setVisible(false);
        this.addChild(this._lblScore, 10);

        this._lblStage = new ccui.Text('STG 1', res.FONT_GAME, 11);
        this._lblStage.setAnchorPoint(cc.p(1.0, 0.5));
        this._lblStage.setPosition(W - 8, H - 26);
        this._lblStage.setColor(cc.color(180,180,180));
        this._lblStage.setVisible(false);
        this.addChild(this._lblStage, 10);

        this._lblWeapon = new ccui.Text('', res.FONT_GAME, 10);
        this._lblWeapon.setAnchorPoint(cc.p(0, 0.5));
        this._lblWeapon.setPosition(8, 20);
        this._lblWeapon.setColor(cc.color(180,100,255));
        this._lblWeapon.setVisible(false);
        this.addChild(this._lblWeapon, 10);

        this._lblSub = new ccui.Text('SUB', res.FONT_GAME, 10);
        this._lblSub.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSub.setPosition(W - 46, H - 26);
        this._lblSub.setColor(cc.color(100,180,255));
        this._lblSub.setVisible(false);
        this.addChild(this._lblSub, 10);

        this._lblBossName = new ccui.Text('', res.FONT_GAME, 12);
        this._lblBossName.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblBossName.setPosition(W/2, H - 28);
        this._lblBossName.setColor(cc.color(255,120,0));
        this._lblBossName.setVisible(false);
        this.addChild(this._lblBossName, 10);

        // Combo multiplier — chỉ xuất hiện khi đang có bội số > x1
        this._lblCombo = new ccui.Text('', res.FONT_GAME, 13);
        this._lblCombo.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblCombo.setPosition(W/2, H - 46);
        this._lblCombo.setColor(cc.color(255,230,0));
        this._lblCombo.setVisible(false);
        this.addChild(this._lblCombo, 10);

        this._lblGameOver = new ccui.Text('GAME OVER', res.FONT_GAME, 34);
        this._lblGameOver.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblGameOver.setPosition(W/2, H/2 + 50);
        this._lblGameOver.setColor(cc.color(255,50,50));
        this._lblGameOver.setVisible(false);
        this.addChild(this._lblGameOver, 15);

        this._lblFinalScore = new ccui.Text('', res.FONT_GAME, 16);
        this._lblFinalScore.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblFinalScore.setPosition(W/2, H/2 + 10);
        this._lblFinalScore.setColor(cc.color(255,220,0));
        this._lblFinalScore.setVisible(false);
        this.addChild(this._lblFinalScore, 15);

        // Career stats: best score + plays + best combo
        this._lblCareer = new ccui.Text('', res.FONT_GAME, 10);
        this._lblCareer.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblCareer.setPosition(W/2, H/2 - 20);
        this._lblCareer.setColor(cc.color(160,160,160));
        this._lblCareer.setVisible(false);
        this.addChild(this._lblCareer, 15);

        this._lblPlayAgain = new ccui.Text('PLAY AGAIN', res.FONT_GAME, 18);
        this._lblPlayAgain.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblPlayAgain.setPosition(W/2, H/2 - 50);
        this._lblPlayAgain.setColor(cc.color(100,255,100));
        this._lblPlayAgain.setVisible(false);
        this.addChild(this._lblPlayAgain, 15);

        this._lblVictory = new ccui.Text('YOU WIN!', res.FONT_GAME, 38);
        this._lblVictory.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblVictory.setPosition(W/2, H/2 + 50);
        this._lblVictory.setColor(cc.color(255,220,0));
        this._lblVictory.setVisible(false);
        this.addChild(this._lblVictory, 15);

        this._lblBossWarning = new ccui.Text('WARNING', res.FONT_GAME, 30);
        this._lblBossWarning.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblBossWarning.setPosition(W/2, H/2);
        this._lblBossWarning.setColor(cc.color(255,50,50));
        this._lblBossWarning.setVisible(false);
        this.addChild(this._lblBossWarning, 15);

        this._buildPopupPool();
    },

    /**
     * Pool popup điểm: dùng lại 10 ccui.Text thay vì tạo mới mỗi lần giết địch.
     * Game nhiều địch có thể sinh hàng trăm popup mỗi ván — tạo/hủy node liên tục
     * sẽ làm GC spike và giật frame.
     */
    _buildPopupPool: function () {
        this._popups    = [];
        this._popupNext = 0;
        for (var i = 0; i < SS_POPUP_POOL; i++) {
            var t = new ccui.Text('', res.FONT_GAME, 13);
            t.setAnchorPoint(cc.p(0.5, 0.5));
            t.setVisible(false);
            this.addChild(t, 18);
            this._popups.push({ node: t, life: 0, x: 0, y: 0 });
        }
    },

    // ── Input ────────────────────────────────────────────────

    _initInput: function () {
        var self = this;
        this._keys = {};
        this._keyPrev = {};
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed:  function (k) { self._keys[k] = true; },
            onKeyReleased: function (k) { self._keys[k] = false; }
        }, this);

        this._touch    = null;
        this._subTapped = false;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                for (var i = 0; i < touches.length; i++) {
                    var p  = touches[i].getLocation();
                    var cx = p.x, cy = self._H - p.y;
                    if (cx > self._W - 90 && cy > self._H - 50) {
                        self._subTapped = true;
                    } else {
                        self._touch = { x: cx, y: cy, id: touches[i].getID() };
                    }
                    if (self._state === 'selectShip' && !(cx > self._W - 90 && cy > self._H - 50)) {
                        if (cx < self._W * 0.33)       self._shipIdx = 0;
                        else if (cx < self._W * 0.66)  self._shipIdx = 1;
                        else                             self._shipIdx = 2;
                        self._startGame();
                    }
                    // KHÔNG _resetGame() thẳng nữa: chạm này là chỗ xin quảng cáo
                    // chèn, ván mới dựng trong callback. Xem _replayRun.
                    if (self._state === 'gameOver' || self._state === 'victory') {
                        self._replayRun();
                    }
                }
            },
            onTouchesMoved: function (touches) {
                for (var i = 0; i < touches.length; i++) {
                    if (self._touch && touches[i].getID() === self._touch.id) {
                        var p = touches[i].getLocation();
                        self._touch.x = p.x;
                        self._touch.y = self._H - p.y;
                    }
                }
            },
            onTouchesEnded: function (touches) {
                for (var i = 0; i < touches.length; i++) {
                    if (self._touch && touches[i].getID() === self._touch.id)
                        self._touch = null;
                }
            }
        }, this);
    },

    _keyDown: function (k) { return !!this._keys[k]; },
    _keyJust: function (k) { return !!this._keys[k] && !this._keyPrev[k]; },
    _snapshotKeys: function () {
        this._keyPrev = {};
        for (var k in this._keys) this._keyPrev[k] = this._keys[k];
    },

    // ── Update loop ──────────────────────────────────────────

    update: function (dt) {
        this._animTick++;

        // Rung màn: xê dịch _dn trước khi vẽ.
        // _fxDn (overlay) KHÔNG rung — flash phải che đúng toàn màn hình.
        if (this._shakeTick > 0) {
            this._shakeTick--;
            var amp = this._shakeAmp * (this._shakeTick + 1) / 8;
            this._dn.setPosition(
                (Math.random() * 2 - 1) * amp,
                (Math.random() * 2 - 1) * amp
            );
        } else {
            this._dn.setPosition(0, 0);
        }

        this._dn.clear();
        this._fxDn.clear();
        this._drawBg();
        this._drawNebula();

        if      (this._state === 'selectShip') this._updateSelectShip();
        else if (this._state === 'playing')    this._updatePlaying(dt);
        else if (this._state === 'bossIntro')  this._updateBossIntro(dt);
        else if (this._state === 'bossFight')  this._updateBossFight(dt);
        else if (this._state === 'bossClear')  this._updateBossClear(dt);
        else if (this._state === 'gameOver')   this._updateGameOver();
        else if (this._state === 'victory')    this._updateVictory();

        // Hạt và popup hiển thị ở mọi trạng thái trừ màn chọn tàu
        if (this._state !== 'selectShip') {
            this._updateParticles(dt);
            this._updatePopups(dt);
        }

        this._updateHUD();
        this._drawScreenFlash();
    },

    // ── Nền ─────────────────────────────────────────────────

    _drawBg: function () {
        this._dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H), cc.color(5, 5, 20));
        var dt = 1/60;
        for (var i = 0; i < SS_STARS.length; i++) {
            var s = SS_STARS[i];
            s.y += s.speed * dt * 0.12;
            if (s.y > 1) s.y -= 1;
            var sx = s.x * this._W;
            var sy = s.y * this._H;
            this._dn.drawSolidCircle(cc.p(sx, this._H - sy), s.r, 0, 6, cc.color(s.bright, s.bright, s.bright, 200));
        }
    },

    /**
     * Vẽ mây nebula mờ ảo từ stage 4 trở đi.
     * Xuất hiện muộn (stage 4) để người chơi không bị phân tâm khi mới bắt đầu.
     * Ba đám mây dịch chuyển rất chậm theo sin, tạo cảm giác không gian sâu.
     */
    _drawNebula: function () {
        if (this._stage < 4) return;
        var theme = SS_STAGE_THEMES[this._stage] || 'hybrid';
        var nr, ng, nb;
        if (theme === 'robot')       { nr = 0;  ng = 25; nb = 70;  }
        else if (theme === 'hybrid') { nr = 35; ng = 0;  nb = 55;  }
        else                          { nr = 55; ng = 0;  nb = 90;  }
        var t = this._animTick * 0.004;
        var blobs = [
            { cx: this._W * 0.22, cy: this._H * 0.62, rad: 95, a: 30 },
            { cx: this._W * 0.72, cy: this._H * 0.32, rad: 72, a: 22 },
            { cx: this._W * 0.5,  cy: this._H * 0.82, rad: 55, a: 18 }
        ];
        for (var i = 0; i < blobs.length; i++) {
            var b    = blobs[i];
            var drift = Math.sin(t + i * 2.1) * 10;
            this._dn.drawSolidCircle(
                cc.p(b.cx + drift, b.cy),
                b.rad, 0, 20,
                cc.color(nr, ng, nb, b.a)
            );
        }
    },

    // ── Ship rendering ───────────────────────────────────────

    _drawShip: function (cx, cy, s, col, alpha) {
        var a  = (alpha === undefined) ? 255 : alpha;
        var c  = cc.color(col.r, col.g, col.b, a);
        var co = cc.color(255, 140, 0, Math.floor(a * 0.8));
        var ry = this._H - cy;
        var pts = [
            cc.p(cx,          ry + s*0.5),
            cc.p(cx - s*0.7,  ry - s*0.4),
            cc.p(cx - s*0.25, ry - s*0.1),
            cc.p(cx,          ry - s*0.3),
            cc.p(cx + s*0.25, ry - s*0.1),
            cc.p(cx + s*0.7,  ry - s*0.4)
        ];
        this._dn.drawTriangle(pts[0], pts[1], pts[2], c);
        this._dn.drawTriangle(pts[0], pts[2], pts[3], c);
        this._dn.drawTriangle(pts[0], pts[3], pts[4], c);
        this._dn.drawTriangle(pts[0], pts[4], pts[5], c);
        this._dn.drawSolidCircle(cc.p(cx, ry + s*0.1), s*0.12, 0, 12, cc.color(180,230,255,a));
        this._dn.drawSolidCircle(cc.p(cx, ry - s*0.3), s*0.08, 0, 10, co);
    },

    // ── State: selectShip ─────────────────────────────────────

    _updateSelectShip: function () {
        if (this._keyJust(37) || this._keyJust(65))
            this._shipIdx = (this._shipIdx + 2) % 3;
        if (this._keyJust(39) || this._keyJust(68))
            this._shipIdx = (this._shipIdx + 1) % 3;
        if (this._keyJust(32))
            this._startGame();

        var W = this._W, H = this._H;
        var ships  = SS_SHIP_COLORS;
        var slotW  = W / 3;
        for (var i = 0; i < 3; i++) {
            var cx  = slotW * i + slotW * 0.5;
            var cy  = H * 0.42;
            var sel = (this._shipIdx === i);
            if (sel) {
                this._dn.drawSolidRect(
                    cc.p(slotW*i + 8, this._cy(H*0.65, 0)),
                    cc.p(slotW*(i+1) - 8, this._cy(H*0.25, 0)),
                    cc.color(ships[i].r, ships[i].g, ships[i].b, 40)
                );
                this._fr(cx - 6, H*0.78, 12, 8, cc.color(255,255,100));
            }
            this._drawShip(cx, cy, 28, ships[i]);
            var barW = slotW * 0.5;
            var barX = cx - barW/2;
            this._fr(barX, H*0.58, barW, 5, cc.color(60,60,60));
            this._fr(barX, H*0.58, barW * (ships[i].hp/130), 5, cc.color(ships[i].r, ships[i].g, ships[i].b, 200));
        }
        this._snapshotKeys();
    },

    // ── Player ───────────────────────────────────────────────

    _updatePlayer: function () {
        var p = this._player;
        if (!p) return;
        var sp = p.speed * (1/60);

        if (this._keyDown(37) || this._keyDown(65)) p.x -= sp;
        if (this._keyDown(39) || this._keyDown(68)) p.x += sp;
        if (this._keyDown(38) || this._keyDown(87)) p.y -= sp;
        if (this._keyDown(40) || this._keyDown(83)) p.y += sp;

        if (this._touch) {
            var dx   = this._touch.x - p.x;
            var dy   = this._touch.y - p.y;
            var dist = Math.sqrt(dx*dx + dy*dy);
            if (dist > 4) {
                var move = Math.min(sp * 2, dist);
                p.x += dx/dist * move;
                p.y += dy/dist * move;
            }
        }

        p.x = Math.max(p.w/2, Math.min(this._W - p.w/2, p.x));
        p.y = Math.max(p.h/2, Math.min(this._H - p.h/2, p.y));

        if (p.invincible > 0) p.invincible--;
    },

    _drawPlayer: function () {
        var p = this._player;
        if (!p) return;
        if (p.invincible > 0 && (this._animTick % 6) < 3) return;
        this._drawShip(p.x, p.y, 22, p.color);
        var ft = this._animTick;
        var fh = 8 + (ft % 6 < 3 ? 4 : 0);
        this._fr(p.x - 4, p.y + 14, 8, fh, cc.color(255, 120 + (ft%8)*10, 0, 200));

        // Vũ khí level: số dot dưới tàu tăng theo cấp (tối đa 5)
        for (var d = 0; d < SS_MAX_WEAPON_LV; d++) {
            var filled = d < p.primaryLv;
            this._fc(p.x - (SS_MAX_WEAPON_LV-1)*7 + d*14, p.y + 22,
                     4, filled ? cc.color(80,200,255) : cc.color(40,40,40));
        }
    },

    // ── Collision ────────────────────────────────────────────

    _aabbHit: function (a, b) {
        return !(a.x + a.w/2 < b.x - b.w/2 ||
                 a.x - a.w/2 > b.x + b.w/2 ||
                 a.y + a.h/2 < b.y - b.h/2 ||
                 a.y - a.h/2 > b.y + b.h/2);
    },

    // ── Bullet spawning ──────────────────────────────────────

    /**
     * Spawn đạn chính theo cấp vũ khí (1-5).
     * lv1: 1 viên trung tâm → lv2: 2 viên → lv3: 3 viên →
     * lv4: 3 viên + 2 bên xiên 20° → lv5: 5-bullet fan rộng 60°.
     * Sát thương mỗi viên tăng nhẹ theo cấp — kẻ địch vẫn mạnh dần theo stage.
     */
    _spawnPrimaryBullet: function () {
        var p   = this._player;
        var lv  = p.primaryLv;
        var dmg = 10 + lv * 2;

        if (lv === 1) {
            this._pBullets.push({ x: p.x, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
        } else if (lv === 2) {
            this._pBullets.push({ x: p.x - 6, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({ x: p.x + 6, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
        } else if (lv === 3) {
            this._pBullets.push({ x: p.x - 10, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({ x: p.x,      y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({ x: p.x + 10, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
        } else if (lv === 4) {
            // 3 viên thẳng + 2 viên bên xiên 20° — vùng phủ rộng hơn mà không mất
            // sức mạnh trung tâm, nên lv4 tốt cho cả địch nhóm lẫn boss
            var rad4 = 20 * Math.PI / 180;
            this._pBullets.push({ x: p.x - 10, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({ x: p.x,      y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({ x: p.x + 10, y: p.y - 10, w: 4, h: 10, vy: -420, dmg: dmg });
            this._pBullets.push({
                x: p.x - 16, y: p.y - 10, w: 4, h: 10,
                vx: -Math.sin(rad4) * 420, vy: -Math.cos(rad4) * 420, dmg: dmg - 2
            });
            this._pBullets.push({
                x: p.x + 16, y: p.y - 10, w: 4, h: 10,
                vx:  Math.sin(rad4) * 420, vy: -Math.cos(rad4) * 420, dmg: dmg - 2
            });
        } else {
            // lv5: fan 5 viên cách nhau 15° — cảm giác "full power"
            var angles5 = [-30, -15, 0, 15, 30];
            for (var i = 0; i < 5; i++) {
                var r5 = angles5[i] * Math.PI / 180;
                this._pBullets.push({
                    x: p.x + angles5[i] * 0.4, y: p.y - 10, w: 4, h: 10,
                    vx: Math.sin(r5) * 420, vy: -Math.cos(r5) * 420, dmg: dmg - 1
                });
            }
        }
    },

    /**
     * Bắn vũ khí phụ. Thêm 'bomb' so với v1:
     * bomb giải phóng toàn màn và tốn 1 ammo (luôn chỉ có 1 viên).
     */
    _fireSecondary: function () {
        var p = this._player;
        if (!p || !p.secondaryType || p.secondaryAmmo <= 0) return;
        p.secondaryAmmo--;
        var t = p.secondaryType;
        if (t === 'bomb') {
            this._fireBomb();
        } else if (t === 'laser') {
            this._pBullets.push({ x: p.x, y: p.y, w: 8, h: this._H, vy: 0, dmg: 5, laser: true, life: 12 });
        } else if (t === 'spread') {
            var angles = [-50,-25,0,25,50];
            for (var i = 0; i < 5; i++) {
                var rad = angles[i] * Math.PI / 180;
                this._pBullets.push({ x: p.x, y: p.y, w: 5, h: 8, vx: Math.sin(rad)*350, vy: -Math.cos(rad)*350, dmg: 14, spread: true });
            }
        } else if (t === 'missile') {
            this._pBullets.push({ x: p.x - 8, y: p.y - 10, w: 5, h: 10, vy: -200, dmg: 30, missile: true, homing: true });
            this._pBullets.push({ x: p.x + 8, y: p.y - 10, w: 5, h: 10, vy: -200, dmg: 30, missile: true, homing: true });
        }
        if (p.secondaryAmmo <= 0) { p.secondaryType = null; }
    },

    /**
     * Bom màn hình: xoá sạch địch và đạn địch, sát thương nặng cho boss.
     * Không cho điểm để tránh farm bom ở wave đông địch — điểm phải đến từ
     * kỹ năng bắn, không từ item. Cũng không tính vào combo vì lý do tương tự.
     * Kích hoạt transition wave/boss thủ công nếu màn vừa được dọn sạch.
     */
    _fireBomb: function () {
        var self = this;
        this._eBullets = [];

        // Nổ từng kẻ địch — không gọi _onKill vì không tính điểm/combo
        for (var i = this._enemies.length - 1; i >= 0; i--) {
            var e = this._enemies[i];
            this._burst(e.x, this._H - e.y, 255, 180, 0, 10, 100);
            this._burst(e.x, this._H - e.y, 255, 255, 200, 5, 140);
            this._enemies.splice(i, 1);
        }

        // Sát thương boss nhưng không giết ngay — boss chết sẽ được xử lý bởi
        // _updateBossFight trên frame tiếp, cách ly gọn với vòng lặp hiện tại
        if (this._boss) {
            this._boss.hp       -= SS_BOMB_BOSS_DMG;
            this._boss._flashTick = 14;
        }

        SkyShooterSoundEngine.playBomb();
        this._screenFlashAlpha = 200;
        this._flashR = 255; this._flashG = 255; this._flashB = 220;
        this._startShake(16, 8);

        // Chuyển wave hoặc bossFight nếu màn đã sạch
        if (this._state === 'playing' && this._enemies.length === 0) {
            if (this._waveIdx < SS_WAVE_COUNTS[this._stage - 1]) {
                this._spawnNextWave();
            } else {
                this._state           = 'bossIntro';
                this._bossIntroTick   = 0;
                this._bossAlarmPlayed = false;
                this._lblBossWarning.setVisible(true);
                this._initStageBoss(this._stage);
            }
        }
    },

    // ── Bullets update ───────────────────────────────────────

    _updateBullets: function () {
        var p  = this._player;
        var dt = 1/60;

        if (p) {
            p.fireTick++;
            if (p.fireTick >= p.fireRate) {
                p.fireTick = 0;
                this._spawnPrimaryBullet();
                SkyShooterSoundEngine.playShoot();  // xoay vòng 5 biến thể
            }
        }

        if (p && (this._keyJust(88) || this._subTapped)) {
            this._subTapped = false;
            this._fireSecondary();
        }

        // Đạn player
        for (var i = this._pBullets.length - 1; i >= 0; i--) {
            var b = this._pBullets[i];

            if (b.laser) {
                b.life--;
                if (b.life <= 0) { this._pBullets.splice(i, 1); continue; }
                if (p) this._fr(b.x - b.w/2, 0, b.w, p.y, cc.color(180, 0, 255, 180));
                continue;
            }

            b.x += (b.vx || 0) * dt;
            b.y += b.vy * dt;

            if (b.y < -20 || b.y > this._H + 20 || b.x < -20 || b.x > this._W + 20) {
                this._pBullets.splice(i, 1); continue;
            }

            if (b.missile) {
                this._fr(b.x - 3, b.y - 5, 6, 10, cc.color(255, 100, 0));
                this._fc(b.x, b.y + 5, 4, cc.color(255, 200, 0, 180));
            } else if (b.spread) {
                this._fr(b.x - 3, b.y - 4, 6, 8, cc.color(255, 180, 0));
            } else {
                this._fr(b.x - b.w/2, b.y, b.w, b.h, cc.color(255, 255, 80));
            }
        }

        // Đạn địch
        for (var j = this._eBullets.length - 1; j >= 0; j--) {
            var eb = this._eBullets[j];
            eb.x += eb.vx * dt;
            eb.y += eb.vy * dt;
            if (eb.y > this._H + 20 || eb.y < -20 || eb.x < -20 || eb.x > this._W + 20) {
                this._eBullets.splice(j, 1); continue;
            }
            this._fr(eb.x - 3, eb.y, 6, 8, cc.color(255, 80, 80));

            if (p && p.invincible === 0 && this._aabbHit(eb, p)) {
                p.hp -= eb.dmg;
                p.invincible = 90;
                this._eBullets.splice(j, 1);
                this._onPlayerHit();
                if (p.hp <= 0) { this._triggerGameOver(); return; }
            }
        }
    },

    // ── States ───────────────────────────────────────────────

    _updatePlaying: function (dt) {
        this._updatePlayer();
        this._updateEnemies();
        this._updateBullets();
        this._updateDrops();
        this._drawPlayer();
        this._snapshotKeys();
    },

    _updateBossIntro: function (dt) {
        // Âm báo boss: chỉ phát một lần khi vừa vào state này
        if (!this._bossAlarmPlayed) {
            this._bossAlarmPlayed = true;
            SkyShooterSoundEngine.playBossAlarm();
        }
        var b = this._boss;
        this._lblBossWarning.setVisible(this._animTick % 20 < 14);
        if (b.y < b.introY) {
            b.y += 120 * (1/60);
        }
        if (b.y >= b.introY && this._bossIntroTick > 90) {
            this._state = 'bossFight';
            this._lblBossWarning.setVisible(false);
            this._lblBossName.setVisible(true);
            this._lblBossName.setString(b.name);
        }
        this._bossIntroTick++;
        this._drawBoss();
        this._drawPlayer();
        this._snapshotKeys();
    },

    _updateBossFight: function (dt) {
        var b = this._boss;

        if (b.phase === 1 && b.hp < b.maxHp * 0.5) {
            b.phase = 2;
            b.speed = Math.floor(b.speed * 1.5);
            // Flash bạo lực khi boss chuyển phase 2 — báo hiệu nguy hiểm tăng
            this._burst(b.x, this._H - b.y, 255, 100, 0, 20, 130);
            this._startShake(10, 6);
        }

        b.tick++;
        this._moveBoss(b, 1/60);
        this._bossFire(b);
        this._checkBossHit(b);
        this._updateBullets();
        this._updatePlayer();
        this._updateDrops();
        this._drawBoss();
        this._drawPlayer();
        this._snapshotKeys();

        if (b.hp <= 0) {
            this._score += b.score;
            this._spawnGuaranteedDrops(b.x, b.y);
            // Nổ lớn khi boss chết: nhiều đợt burst từ vị trí ngẫu nhiên trên thân boss
            for (var k = 0; k < 6; k++) {
                var bex = b.x + (Math.random() - 0.5) * b.w;
                var bey = this._H - b.y + (Math.random() - 0.5) * b.h;
                this._burst(bex, bey, 255, 180, 0, 14, 120);
                this._burst(bex, bey, 255, 255, 100, 6, 160);
            }
            SkyShooterSoundEngine.playExplode();
            SkyShooterSoundEngine.playStageCleared();
            this._startShake(18, 10);
            this._state        = 'bossClear';
            this._bossClearTick = 0;
            this._lblBossWarning.setVisible(false);
            this._lblBossName.setVisible(false);
        }
    },

    _updateBossClear: function (dt) {
        this._bossClearTick++;
        this._updateDrops();
        this._updatePlayer();
        if (this._bossClearTick % 8 === 0 && this._boss) {
            var b  = this._boss;
            var ex = b.x + (Math.random()-0.5)*b.w;
            var ey = this._H - b.y + (Math.random()-0.5)*b.h;
            this._burst(ex, ey, 255, Math.floor(Math.random()*200), 0, 8, 100);
        }
        this._drawPlayer();
        if (this._bossClearTick > 120) {
            this._boss = null;
            if (this._stage >= 10) {
                this._triggerVictory();
            } else {
                this._stage++;
                this._waveIdx  = 0;
                this._enemies  = [];
                this._pBullets = [];
                this._eBullets = [];
                this._spawnNextWave();
                this._lblStage.setString('STG ' + this._stage);
                this._state = 'playing';
            }
        }
        this._snapshotKeys();
    },

    _updateGameOver: function () {
        if (this._keyJust(32)) this._replayRun();
        this._snapshotKeys();
    },

    _updateVictory: function () {
        this._celebTick++;
        if (this._celebTick % 40 === 0) {
            this._fireworks = this._fireworks || [];
            this._fireworks.push({ x: 60 + Math.random()*(this._W-120), y: 60+Math.random()*200, r:0, life:40 });
        }
        var fw = this._fireworks || [];
        for (var i = fw.length-1; i>=0; i--) {
            fw[i].r    += 2;
            fw[i].life--;
            var alpha = Math.floor((fw[i].life/40)*255);
            this._dn.drawSolidCircle(cc.p(fw[i].x, this._H - fw[i].y), fw[i].r, 0, 16, cc.color(255, Math.floor(Math.random()*255), 0, alpha));
            if (fw[i].life <= 0) fw.splice(i,1);
        }
        if (this._keyJust(32)) this._replayRun();
        this._snapshotKeys();
    },

    _updateHUD: function () {
        var p     = this._player;
        var state = this._state;
        if (!p) return;
        var W = this._W, H = this._H;

        if (state === 'playing' || state === 'bossIntro' || state === 'bossFight' || state === 'bossClear') {
            // HP bar góc trên-trái
            this._fr(8, 8, 90, 10, cc.color(60,0,0));
            this._fr(8, 8, 90 * (p.hp / p.maxHp), 10, cc.color(200, 40, 40));

            // Score + Stage
            this._lblScore.setString('' + this._score);
            this._lblStage.setString('STG ' + this._stage);

            // Vũ khí phụ
            if (p.secondaryType) {
                this._lblWeapon.setString(p.secondaryType.toUpperCase() + ' x' + p.secondaryAmmo);
            } else {
                this._lblWeapon.setString('');
            }

            // Boss HP bar trên-giữa
            if ((state === 'bossFight' || state === 'bossClear') && this._boss) {
                var b  = this._boss;
                var bW = W * 0.4;
                var bX = W/2 - bW/2;
                this._fr(bX, 8, bW, 10, cc.color(60,20,0));
                this._fr(bX, 8, bW * Math.max(0, b.hp / b.maxHp), 10, cc.color(255, 120, 0));
            }

            // SUB button
            var subC = (p.secondaryType && p.secondaryAmmo > 0) ? cc.color(0,80,160,200) : cc.color(40,40,40,160);
            this._fr(W - 84, H - 44, 76, 36, subC);

            // Nhãn combo: chỉ hiện khi bội số > x1 và còn trong cửa sổ display
            var mult = this._getComboMult();
            if (mult > 1 && this._comboDisplay > 0) {
                this._lblCombo.setString('x' + mult + ' COMBO  (' + this._combo + ' KILLS)');
                this._lblCombo.setVisible(true);
                this._comboDisplay--;
            } else {
                if (this._comboDisplay > 0) this._comboDisplay--;
                this._lblCombo.setVisible(false);
            }
        } else {
            this._lblCombo.setVisible(false);
        }
    },

    // ── Game lifecycle ────────────────────────────────────────

    _startGame: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        var col = SS_SHIP_COLORS[this._shipIdx];
        this._player = {
            x: this._W / 2, y: this._H * 0.85,
            w: 32, h: 32,
            hp: col.hp, maxHp: col.hp,
            speed: col.speed,
            fireRate: col.fireRate,
            fireTick: 0,
            primaryLv:     1,
            secondaryType: null,
            secondaryAmmo: 0,
            color:         col,
            invincible:    0
        };
        this._stage      = 1;
        this._score      = 0;
        this._waveIdx    = 0;
        this._enemies    = [];
        this._pBullets   = [];
        this._eBullets   = [];
        this._drops      = [];
        this._boss       = null;
        this._combo      = 0;
        this._comboDisplay = 0;
        this._killCount  = 0;
        this._particles  = [];
        this._spawnNextWave();

        this._lblSelectTitle.setVisible(false);
        this._lblSelectHint.setVisible(false);
        for (var i = 0; i < 3; i++) this._lblShipNames[i].setVisible(false);
        this._lblScore.setVisible(true);
        this._lblStage.setVisible(true);
        this._lblWeapon.setVisible(true);
        this._lblSub.setVisible(true);
        this._lblStage.setString('STG ' + this._stage);

        this._state = 'playing';
    },

    // ── Utility helpers ───────────────────────────────────────

    _cy: function (canvasY, h)   { return this._H - canvasY - (h || 0); },
    _cc: function (hex, alpha) {
        var a = (alpha === undefined) ? 255 : Math.round(alpha * 255);
        hex = hex.replace('#','');
        return cc.color(parseInt(hex.substr(0,2),16), parseInt(hex.substr(2,2),16), parseInt(hex.substr(4,2),16), a);
    },

    _fr: function (x, y, w, h, color) {
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x, cy), cc.p(x+w, cy+h), color);
    },

    _fc: function (cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, this._H - cy), r, 0, 20, color);
    },

    // ── Enemy spawning ────────────────────────────────────────

    /**
     * Spawn wave kẻ địch theo đội hình xoay vòng.
     * yOff từ _ssBuildFormation dịch spawn point lên trên màn hình, tạo hiệu ứng
     * kẻ địch "vào sân" có bài bản thay vì xuất hiện ngẫu nhiên.
     */
    _spawnNextWave: function () {
        var stage   = this._stage;
        var theme   = SS_STAGE_THEMES[stage];
        var pool    = SS_THEME_ENEMIES[theme];
        var count   = 4 + stage;
        var formName = SS_WAVE_FORMATIONS[this._waveIdx % SS_WAVE_FORMATIONS.length];
        var positions = _ssBuildFormation(formName, count, this._W);

        for (var i = 0; i < count; i++) {
            var type = pool[Math.floor(Math.random() * pool.length)];
            var def  = SS_ENEMY_DEFS[type];
            var pos  = positions[i];
            this._enemies.push({
                type:      type,
                x:         pos.x,
                y:         -def.h - pos.yOff,   // yOff tạo stagger entry
                w:         def.w,
                h:         def.h,
                hp:        def.hp + stage * 5,
                maxHp:     def.hp + stage * 5,
                speed:     def.speed,
                score:     def.score,
                shootRate: def.shootRate,
                shootTick: Math.floor(Math.random() * def.shootRate),
                dir:       1,
                alive:     true
            });
        }
        this._waveIdx++;
    },

    // ── Enemy update ─────────────────────────────────────────

    _updateEnemies: function () {
        var dt = 1/60;
        var p  = this._player;

        for (var i = this._enemies.length - 1; i >= 0; i--) {
            var e = this._enemies[i];

            // Di chuyển theo loại
            if (e.type === 'kamikaze' || e.type === 'cyberKamikaze') {
                if (p) {
                    var dx = p.x - e.x, dy = p.y - e.y;
                    var d  = Math.sqrt(dx*dx + dy*dy) || 1;
                    e.x += dx/d * e.speed * dt;
                    e.y += dy/d * e.speed * dt;
                } else {
                    e.y += e.speed * dt;
                }
            } else if (e.type === 'shooter' || e.type === 'tankDrone' ||
                       e.type === 'gunship'  || e.type === 'hybridShooter') {
                if (e.y < this._H * 0.25) {
                    e.y += e.speed * 0.5 * dt;
                } else {
                    e.x += e.dir * e.speed * 0.4 * dt;
                    if (e.x < 20 || e.x > this._W - 20) e.dir *= -1;
                }
            } else {
                e.y += e.speed * dt;
            }

            // Bắn về phía player
            if (e.shootRate > 0 && p) {
                e.shootTick++;
                var extraShots = (e.type === 'gunship') ? 3 : 1;
                if (e.shootTick >= e.shootRate) {
                    e.shootTick = 0;
                    this._enemyShoot(e, extraShots);
                }
            }

            // Ra khỏi màn
            if (e.y > this._H + 30) {
                this._enemies.splice(i, 1);
                continue;
            }

            // Trúng đạn player
            for (var j = this._pBullets.length - 1; j >= 0; j--) {
                var b = this._pBullets[j];
                if (b.laser) {
                    if (Math.abs(b.x - e.x) < e.w/2 + 4) {
                        e.hp -= b.dmg;
                        // Hit flash nhỏ — không phải explode vì địch chưa chết
                        if (this._animTick % 4 === 0) {
                            SkyShooterSoundEngine.playHit();
                        }
                    }
                    continue;
                }
                if (b.missile) continue;
                if (this._aabbHit(b, e)) {
                    e.hp -= b.dmg;
                    SkyShooterSoundEngine.playHit();
                    if (!b.spread) this._pBullets.splice(j, 1);
                    break;
                }
            }

            // Tên lửa dẫn đường
            for (var m = this._pBullets.length - 1; m >= 0; m--) {
                var mb = this._pBullets[m];
                if (!mb.missile) continue;
                var mdx = e.x - mb.x, mdy = e.y - mb.y;
                var mdist = Math.sqrt(mdx*mdx + mdy*mdy) || 1;
                mb.vx = (mb.vx || 0) * 0.85 + (mdx/mdist * 220) * 0.15;
                mb.vy = mb.vy * 0.85 + (mdy/mdist * 220) * 0.15;
                mb.x += mb.vx * dt;
                mb.y += mb.vy * dt;
                if (this._aabbHit(mb, e)) {
                    e.hp -= mb.dmg;
                    SkyShooterSoundEngine.playHit();
                    this._pBullets.splice(m, 1);
                    break;
                }
            }

            // Chết?
            if (e.hp <= 0) {
                this._onKill(e);       // combo + score + hiệu ứng + âm thanh
                this._tryDrop(e.x, e.y);
                if (e.type === 'cyberKamikaze') {
                    var def2 = SS_ENEMY_DEFS['hybridGrunt'];
                    for (var s = 0; s < 2; s++) {
                        this._enemies.push({
                            type:'hybridGrunt', x: e.x + (s===0?-12:12), y: e.y,
                            w: def2.w, h: def2.h, hp: def2.hp/2, maxHp: def2.hp/2,
                            speed: def2.speed, score: 0, shootRate: def2.shootRate,
                            shootTick: 0, dir: s===0?-1:1, alive: true
                        });
                    }
                }
                this._enemies.splice(i, 1);
                continue;
            }

            this._drawEnemy(e);

            // Va chạm với player
            if (p && p.invincible === 0 && this._aabbHit(e, p)) {
                p.hp -= 20;
                p.invincible = 90;
                this._onPlayerHit();
                if (p.hp <= 0) { this._triggerGameOver(); return; }
            }
        }

        // Spawn wave tiếp hoặc boss
        if (this._enemies.length === 0) {
            if (this._waveIdx < SS_WAVE_COUNTS[this._stage - 1]) {
                this._spawnNextWave();
            } else if (this._state === 'playing') {
                this._state           = 'bossIntro';
                this._bossIntroTick   = 0;
                this._bossAlarmPlayed = false;
                this._lblBossWarning.setVisible(true);
                this._initStageBoss(this._stage);
            }
        }
    },

    // ── Combo & scoring ───────────────────────────────────────

    /**
     * Gọi khi kẻ địch chết (không phải bằng bom — bom không tính điểm).
     * Tăng combo trước khi tính điểm: kill thứ 5 sẽ nhận x2 ngay trên kill đó.
     */
    _onKill: function (e) {
        this._combo++;
        this._killCount++;
        var mult = this._getComboMult();
        var pts  = e.score * mult;
        this._score += pts;

        // Phát âm đặc biệt khi đạt mốc combo — người chơi nhận ra "chuỗi đã bật"
        for (var i = 0; i < SS_COMBO_THRESHOLDS.length; i++) {
            if (this._combo === SS_COMBO_THRESHOLDS[i]) {
                SkyShooterSoundEngine.playCombo();
                break;
            }
        }
        this._comboDisplay = 90;

        SkyShooterSoundEngine.playExplode();

        // Hạt nổ: địch lớn (hp cao) nổ to hơn
        var cnt   = e.maxHp > 40 ? 12 : 8;
        var spd   = e.maxHp > 40 ? 110 : 85;
        var ey    = this._H - e.y;
        this._burst(e.x, ey, 255, 180, 0, cnt, spd);
        this._burst(e.x, ey, 255, 255, 200, 4, 140);

        // Popup "+N xM" nổi lên ngay vị trí địch chết
        var text = '+' + pts + (mult > 1 ? ' x' + mult : '');
        var popY = ey + 14;
        this._popup(e.x, popY, text, cc.color(255, 230, 60));
    },

    /** Gọi khi player bị bắn trúng: vỡ combo, âm báo, rung màn, flash đỏ. */
    _onPlayerHit: function () {
        SkyShooterSoundEngine.playPlayerHit();
        this._breakCombo();
        this._screenFlashAlpha = 70;
        this._flashR = 255; this._flashG = 40; this._flashB = 40;
        this._startShake(8, 5);
    },

    _getComboMult: function () {
        var c = this._combo;
        for (var i = SS_COMBO_THRESHOLDS.length - 1; i >= 0; i--) {
            if (c >= SS_COMBO_THRESHOLDS[i]) return SS_COMBO_MULTS[i];
        }
        return 1;
    },

    _breakCombo: function () {
        this._combo        = 0;
        this._comboDisplay = 0;
    },

    // ── Enemy shooting ────────────────────────────────────────

    _enemyShoot: function (e, count) {
        var p = this._player;
        if (!p) return;
        var dx = p.x - e.x, dy = p.y - e.y;
        var d  = Math.sqrt(dx*dx + dy*dy) || 1;
        var spd = 180;
        if (count === 1) {
            this._eBullets.push({ x: e.x, y: e.y + e.h/2, w:6, h:8, vx: dx/d*spd, vy: dy/d*spd, dmg: 8 });
        } else {
            var angles = [-20, 0, 20];
            for (var i = 0; i < 3; i++) {
                var rad = angles[i] * Math.PI / 180;
                var cos = Math.cos(rad), sin = Math.sin(rad);
                var bvx = (dx/d*cos - dy/d*sin) * spd;
                var bvy = (dx/d*sin + dy/d*cos) * spd;
                this._eBullets.push({ x: e.x, y: e.y + e.h/2, w:6, h:8, vx: bvx, vy: bvy, dmg: 6 });
            }
        }
    },

    // ── Enemy rendering ───────────────────────────────────────

    _drawEnemy: function (e) {
        var theme = SS_STAGE_THEMES[this._stage] || 'alien';
        if (theme === 'alien') {
            this._fc(e.x, e.y, e.w*0.5, cc.color(120, 0, 180, 220));
            this._fc(e.x - e.w*0.3, e.y - e.h*0.1, e.w*0.15, cc.color(255, 220, 0, 200));
            this._fc(e.x + e.w*0.3, e.y - e.h*0.1, e.w*0.15, cc.color(255, 220, 0, 200));
        } else if (theme === 'robot') {
            this._fr(e.x - e.w/2, e.y - e.h/2, e.w, e.h, cc.color(30, 80, 140, 230));
            this._fr(e.x - e.w*0.35, e.y - e.h*0.3, e.w*0.3, e.h*0.3, cc.color(0, 200, 255, 220));
            this._fr(e.x + e.w*0.05, e.y - e.h*0.3, e.w*0.3, e.h*0.3, cc.color(0, 200, 255, 220));
        } else {
            this._fr(e.x - e.w/2, e.y - e.h/2, e.w, e.h, cc.color(80, 0, 120, 200));
            this._fc(e.x, e.y, e.w*0.35, cc.color(0, 200, 255, 180));
        }
        var hpFrac = e.hp / e.maxHp;
        this._fr(e.x - e.w/2, e.y - e.h/2 - 6, e.w, 3, cc.color(60,0,0));
        this._fr(e.x - e.w/2, e.y - e.h/2 - 6, e.w * hpFrac, 3, cc.color(0, 220, 0));
    },

    // ── Drop system ───────────────────────────────────────────

    /**
     * Tỷ lệ drop: ammoUp 25%, hpSmall 20%, hpLarge 8%, bomb 8%, secondary weapon 12%.
     * Bomb được thêm vào: secondary weapon pool gốc giữ 12%, bomb lấy 8% từ "không có".
     */
    _tryDrop: function (x, y) {
        var r    = Math.random();
        var type = null;
        if      (r < 0.25) type = 'ammoUp';
        else if (r < 0.45) type = 'hpSmall';
        else if (r < 0.53) type = 'hpLarge';
        else if (r < 0.61) type = 'bomb';
        else if (r < 0.73) {
            var subs = ['laser','spread','missile'];
            type = subs[Math.floor(Math.random() * 3)];
        }
        if (type) {
            this._drops.push({ type: type, x: x, y: y, w: 16, h: 16, vy: 60 });
        }
    },

    _spawnGuaranteedDrops: function (x, y) {
        this._drops.push({ type: 'hpLarge', x: x - 16, y: y, w: 16, h: 16, vy: 60 });
        this._drops.push({ type: 'ammoUp',  x: x,      y: y, w: 16, h: 16, vy: 60 });
        this._drops.push({ type: 'bomb',    x: x + 16, y: y, w: 16, h: 16, vy: 60 });
    },

    _updateDrops: function () {
        var dt = 1/60;
        var p  = this._player;
        for (var i = this._drops.length - 1; i >= 0; i--) {
            var d = this._drops[i];
            d.y += d.vy * dt;
            if (d.y > this._H + 20) { this._drops.splice(i, 1); continue; }
            this._drawDrop(d);
            if (p && this._aabbHit(d, p)) {
                this._applyDrop(d);
                this._drops.splice(i, 1);
            }
        }
    },

    _drawDrop: function (d) {
        var colors = {
            ammoUp:  cc.color(255, 140, 0),
            hpSmall: cc.color(0,   200,  80),
            hpLarge: cc.color(255,  50,  50),
            bomb:    cc.color(255, 220,  50),   // vàng sáng, dễ nhận ra là đồ đặc biệt
            laser:   cc.color(160,   0, 255),
            spread:  cc.color(160,   0, 255),
            missile: cc.color(160,   0, 255)
        };
        var c = colors[d.type] || cc.color(200,200,200);
        this._fc(d.x, d.y, 8, c);
        // Bomb có viền trắng nhỏ để phân biệt với ammoUp cùng vàng
        if (d.type === 'bomb') {
            // Bảy tham số, không phải sáu: cc.DrawNode bị jsb_cocos2d.js bọc lại
            // (cc._DrawNode.extend) nên chữ ký là (center, radius, angle, segments,
            // drawLineToCenter, lineWidth, color). Truyền màu vào ô thứ sáu thì nó
            // rơi vào lineWidth, gặp "lineWidth *= 0.5" thành NaN và vòng tròn biến mất.
            this._dn.drawCircle(
                cc.p(d.x, this._H - d.y), 10, 0, 16, false,
                2, cc.color(255,255,255,120)
            );
        }
    },

    _applyDrop: function (d) {
        var p = this._player;
        if (d.type === 'ammoUp') {
            if (p.primaryLv < SS_MAX_WEAPON_LV) {
                p.primaryLv++;
                SkyShooterSoundEngine.playWeaponUp();
                this._popup(p.x, this._H - p.y + 20, 'WEAPON LV ' + p.primaryLv, cc.color(80, 200, 255));
            } else {
                // Đã maxed: cộng 20 HP thay vào — không bỏ pickup vô ích
                p.hp = Math.min(p.maxHp, p.hp + 20);
                SkyShooterSoundEngine.playPowerup();
            }
        } else if (d.type === 'hpSmall') {
            p.hp = Math.min(p.maxHp, p.hp + 20);
            SkyShooterSoundEngine.playPowerup();
        } else if (d.type === 'hpLarge') {
            p.hp = Math.min(p.maxHp, p.hp + 50);
            SkyShooterSoundEngine.playPowerup();
        } else if (d.type === 'bomb') {
            p.secondaryType  = 'bomb';
            p.secondaryAmmo  = 1;
            SkyShooterSoundEngine.playPowerup();
            this._popup(p.x, this._H - p.y + 20, 'BOMB!', cc.color(255, 220, 50));
        } else if (d.type === 'laser' || d.type === 'spread' || d.type === 'missile') {
            var ammoMap = { laser: 5, spread: 4, missile: 3 };
            p.secondaryType = d.type;
            p.secondaryAmmo = ammoMap[d.type];
            SkyShooterSoundEngine.playPowerup();
        }
    },

    // ── Boss init ─────────────────────────────────────────────

    _initStageBoss: function (stage) {
        var def = SS_BOSS_DEFS[stage];
        this._boss = {
            name:         def.name,
            x:            this._W / 2,
            y:            -def.h,
            w:            def.w,
            h:            def.h,
            hp:           def.hp + stage * 50,
            maxHp:        def.hp + stage * 50,
            speed:        def.speed,
            score:        def.score,
            color:        def.color,
            pattern:      def.pattern,
            phase:        1,
            tick:         0,
            dir:          1,
            shootTick:    0,
            introY:       80,
            _flashTick:   0,
            heads: def.pattern === 'hydra' ? [
                {hp:200, alive:true, ox:-35},
                {hp:200, alive:true, ox:0},
                {hp:200, alive:true, ox:35}
            ] : null,
            teleportTick: 0
        };
    },

    // ── Boss movement ─────────────────────────────────────────

    _moveBoss: function (b, dt) {
        var W = this._W;
        var p = b.pattern;
        if (p === 'laserSweep') return;
        if (p === 'teleport' && b.tick % 120 === 0) {
            b.x = 80 + Math.random() * (W - 160);
            b.y = 60 + Math.random() * 80;
            return;
        }
        if (p === 'zigzag') {
            b.x += b.dir * b.speed * dt;
            if (b.x < b.w/2 + 10 || b.x > W - b.w/2 - 10) {
                b.dir *= -1;
                b.y = Math.min(b.y + 15, b.introY + 80);
            }
        } else if (p === 'charge') {
            b.x += b.dir * b.speed * 0.4 * dt;
            if (b.x < b.w/2 + 10 || b.x > W - b.w/2 - 10) b.dir *= -1;
            if (b.tick % 180 === 0 && this._player) {
                b._chargeTarget = { x: this._player.x, y: this._player.y };
                b._charging = true;
            }
            if (b._charging && b._chargeTarget) {
                var cdx = b._chargeTarget.x - b.x, cdy = b._chargeTarget.y - b.y;
                var cd  = Math.sqrt(cdx*cdx + cdy*cdy) || 1;
                b.x += cdx/cd * b.speed * 3 * dt;
                b.y += cdy/cd * b.speed * 3 * dt;
                if (cd < 10) { b._charging = false; b.y = b.introY; }
            }
        } else {
            b.x += b.dir * b.speed * dt;
            if (b.x < b.w/2 + 10 || b.x > W - b.w/2 - 10) {
                b.dir *= -1;
                b.y = Math.min(Math.max(b.introY, b.y + (Math.random() > 0.5 ? 10 : -10)), b.introY + 80);
            }
        }
    },

    // ── Boss firing ───────────────────────────────────────────

    _bossFire: function (b) {
        var rate = b.phase === 2 ? 30 : 50;
        b.shootTick++;
        if (b.shootTick < rate) return;
        b.shootTick = 0;
        var p  = b.pattern;
        var px = this._player ? this._player.x : this._W/2;
        var py = this._player ? this._player.y : this._H/2;

        if (p === 'spread' || p === 'dronesWave' || p === 'overlord') {
            for (var a = -2; a <= 2; a++) {
                var rad = a * 18 * Math.PI / 180;
                this._eBullets.push({ x:b.x, y:b.y+b.h/2, w:7, h:9, vx:Math.sin(rad)*160, vy:Math.cos(rad)*160, dmg:10 });
            }
        } else if (p === 'laserSweep') {
            var sweepAngle = (b.tick * 2) * Math.PI / 180;
            this._eBullets.push({ x:b.x, y:b.y+b.h/2, w:7, h:9, vx:Math.sin(sweepAngle)*200, vy:Math.cos(sweepAngle)*200, dmg:12 });
        } else if (p === 'minions' && b.tick % 180 === 0) {
            var def = SS_ENEMY_DEFS['grunt'];
            this._enemies.push({ type:'grunt', x:b.x, y:b.y+b.h/2, w:def.w, h:def.h, hp:def.hp, maxHp:def.hp, speed:def.speed, score:0, shootRate:def.shootRate, shootTick:0, dir:1 });
        } else if (p === 'hydra') {
            if (b.heads) {
                for (var h = 0; h < b.heads.length; h++) {
                    if (!b.heads[h].alive) continue;
                    var hx  = b.x + b.heads[h].ox;
                    var hdx = px - hx, hdy = py - b.y;
                    var hl  = Math.sqrt(hdx*hdx+hdy*hdy)||1;
                    this._eBullets.push({ x:hx, y:b.y+20, w:7, h:9, vx:hdx/hl*170, vy:hdy/hl*170, dmg:11 });
                }
            }
        } else {
            var dx2 = px - b.x, dy2 = py - b.y;
            var dl2 = Math.sqrt(dx2*dx2 + dy2*dy2) || 1;
            this._eBullets.push({ x:b.x, y:b.y+b.h/2, w:7, h:9, vx:dx2/dl2*180, vy:dy2/dl2*180, dmg:10 });
        }
    },

    // ── Boss hit detection ────────────────────────────────────

    _checkBossHit: function (b) {
        for (var j = this._pBullets.length - 1; j >= 0; j--) {
            var pb = this._pBullets[j];
            if (pb.laser) {
                if (Math.abs(pb.x - b.x) < b.w/2 + 4) {
                    b.hp -= pb.dmg;
                    b._flashTick = 3;
                    // Hạn chế tần suất playHit khi laser liên tục — chỉ mỗi 6 frame
                    if (this._animTick % 6 === 0) SkyShooterSoundEngine.playHit();
                }
                continue;
            }
            if (b.pattern === 'hydra' && b.heads) {
                for (var h = 0; h < b.heads.length; h++) {
                    if (!b.heads[h].alive) continue;
                    var hobj = { x: b.x + b.heads[h].ox, y: b.y, w: 22, h: 22 };
                    if (this._aabbHit(pb, hobj)) {
                        b.heads[h].hp -= pb.dmg;
                        if (b.heads[h].hp <= 0) b.heads[h].alive = false;
                        b.hp -= pb.dmg;
                        b._flashTick = 4;
                        SkyShooterSoundEngine.playHit();
                        if (!pb.spread) this._pBullets.splice(j, 1);
                        break;
                    }
                }
                continue;
            }
            if (pb.missile) continue;
            if (this._aabbHit(pb, b)) {
                b.hp -= pb.dmg;
                b._flashTick = 4;
                SkyShooterSoundEngine.playHit();
                if (!pb.spread) this._pBullets.splice(j, 1);
            }
        }
        for (var m = this._pBullets.length - 1; m >= 0; m--) {
            var mb = this._pBullets[m];
            if (!mb.missile) continue;
            var mdx = b.x - mb.x, mdy = b.y - mb.y;
            var md  = Math.sqrt(mdx*mdx+mdy*mdy)||1;
            mb.vx = (mb.vx||0)*0.8 + (mdx/md*250)*0.2;
            mb.vy = mb.vy*0.8 + (mdy/md*250)*0.2;
            mb.x += mb.vx * (1/60);
            mb.y += mb.vy * (1/60);
            if (this._aabbHit(mb, b)) {
                b.hp -= mb.dmg;
                b._flashTick = 4;
                SkyShooterSoundEngine.playHit();
                this._pBullets.splice(m, 1);
            }
        }
    },

    // ── Boss rendering ────────────────────────────────────────

    /**
     * Flash trắng khi boss trúng đạn: thay màu cơ thể bằng trắng cho _flashTick frame.
     * Giảm dần _flashTick ở đây thay vì nơi khác để giữ logic vẽ và state gần nhau.
     */
    _drawBoss: function () {
        var b = this._boss;
        if (!b) return;
        var flashing = b._flashTick > 0;
        if (flashing) b._flashTick--;
        var col = b.color;
        var cr  = flashing ? 255 : col[0];
        var cg  = flashing ? 255 : col[1];
        var cb  = flashing ? 255 : col[2];
        var c   = cc.color(cr, cg, cb, 230);
        this._fr(b.x - b.w/2, b.y - b.h/2, b.w, b.h, c);
        var pulse = 8 + (this._animTick % 20 < 10 ? 3 : 0);
        this._fc(b.x, b.y, pulse, cc.color(255, 80 + (this._animTick % 30)*4, 0, 220));
        if (b.pattern === 'hydra' && b.heads) {
            for (var h = 0; h < b.heads.length; h++) {
                if (!b.heads[h].alive) continue;
                this._fc(b.x + b.heads[h].ox, b.y - b.h*0.3, 14, cc.color(0, 200, 255, 200));
            }
        }
    },

    // ── Game over / victory / reset ───────────────────────────

    /**
     * Máu về 0. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * 'waitAd' không khớp nhánh nào trong update nên màn hình tự đứng yên; chỉ hạt
     * và popup còn chạy, đúng cái ta muốn thấy sau lúc nổ.
     *
     * Nhớ lại trạng thái cũ để hồi sinh xong quay về đúng đó: chết giữa trận boss mà
     * ép về 'playing' là con boss đứng chết trên màn, không ai bắn ai.
     *
     * KHÔNG còn quảng cáo chèn ở nhánh này nữa. Trước đây chỗ này gọi
     * CasualAds.gameOver, mà nhánh "từ chối hồi sinh" của nó đi thẳng vào
     * roundEnded — nên bấm NO là quảng cáo bật lên NGAY, cắt ngang đúng lúc người
     * chơi đang chờ xem bảng SCORE/BEST COMBO của mình. Tệ hơn: cú chiếu đó đóng
     * dấu mốc thời gian của van giãn cách 60 giây bên Java, nên đến lúc người chơi
     * CHỦ ĐỘNG chạm PLAY AGAIN — chỗ ta cố ý đặt quảng cáo, chỗ họ đang chờ sẵn một
     * nhịp chuyển — thì van kia còn đang đóng và lần nào cũng không có gì chiếu.
     * Cả ván giờ chỉ còn MỘT cú chiếu, nằm ở _replayRun.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * "mời hồi sinh" với "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà giữ
     * việc trước thì chỉ còn đường gọi thẳng vào nhánh sau của nó. Phần đếm suất hồi
     * sinh và canh giờ vẫn để CasualAds._playRevive lo, đừng chép sang đây.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày
     * popup, bấm WATCH sẽ không có gì chiếu.
     */
    _triggerGameOver: function () {
        var self = this;
        this._preAdState = this._state;
        this._state = 'waitAd';

        var onRevive = function () { self._reviveRun(); };
        var onEnd    = function () { self._endRun(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Chạm PLAY AGAIN ở bảng kết thúc (hoặc bảng thắng): xin một quảng cáo chèn
     * TRƯỚC, màn chọn tàu chỉ dựng lại trong callback.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là game này
     * tự tách khỏi nhịp đó, sau muốn chỉnh phải đi sửa từng game một.
     *
     * 'waitReplayAd' là state riêng, KHÔNG dùng lại 'waitAd' ở trên: 'waitAd' nghĩa
     * là "đang treo ván để hỏi hồi sinh" và _reviveRun trả state về _preAdState — hai
     * việc khác nhau, dùng chung một tên là mở đường cho một lần sửa sau này nhầm
     * nhánh. Điểm chung của cả hai: không khớp nhánh nào trong update nên bảng kết
     * thúc đứng yên, và chạm/space lần thứ hai trong lúc chờ không xin thêm một
     * quảng cáo nữa.
     *
     * Guard sau quảng cáo vì callback về muộn: quảng cáo che màn cả chục giây, lúc nó
     * đóng thì layer này có thể đã bị thay bằng cảnh khác. _resetGame() trên layer
     * chết là bày lại nhãn của một cảnh không còn được vẽ.
     */
    _replayRun: function () {
        if (this._state !== 'gameOver' && this._state !== 'victory') return;
        this._state = 'waitReplayAd';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._resetGame();
        });
    },

    /**
     * Sống lại với máu đầy, bất tử một nhịp dài, và màn hình sạch đạn địch.
     */
    _reviveRun: function () {
        var p = this._player;
        if (p) {
            p.hp = p.maxHp;
            p.invincible = 180;
            p.x = this._W / 2;
        }
        this._eBullets = [];
        this._state = this._preAdState;
        this._popup(this._W / 2, this._H / 2, 'REVIVED', cc.color(120, 255, 160));
    },

    _endRun: function () {
        this._saveCareer();
        SkyShooterSoundEngine.playGameOver();
        this._state = 'gameOver';
        var c = this._career;
        this._lblCareer.setString(
            'BEST: ' + c.bestScore + '   PLAYS: ' + c.totalPlays +
            '\nBEST COMBO: ' + c.bestCombo + ' KILLS'
        );
        this._lblCareer.setVisible(true);
        this._lblScore.setVisible(false);
        this._lblStage.setVisible(false);
        this._lblWeapon.setVisible(false);
        this._lblSub.setVisible(false);
        this._lblBossName.setVisible(false);
        this._lblCombo.setVisible(false);
        this._lblGameOver.setVisible(true);
        this._lblFinalScore.setVisible(true);
        this._lblFinalScore.setString('SCORE: ' + this._score);
        this._lblPlayAgain.setVisible(true);
    },

    _triggerVictory: function () {
        this._saveCareer();
        SkyShooterSoundEngine.playVictory();
        this._state = 'victory';
        var c = this._career;
        this._lblCareer.setString(
            'BEST: ' + c.bestScore + '   PLAYS: ' + c.totalPlays +
            '\nBEST COMBO: ' + c.bestCombo + ' KILLS'
        );
        this._lblCareer.setVisible(true);
        this._lblScore.setVisible(false);
        this._lblStage.setVisible(false);
        this._lblWeapon.setVisible(false);
        this._lblSub.setVisible(false);
        this._lblBossName.setVisible(false);
        this._lblCombo.setVisible(false);
        this._lblVictory.setVisible(true);
        this._lblFinalScore.setVisible(true);
        this._lblFinalScore.setString('SCORE: ' + this._score);
        this._lblPlayAgain.setVisible(true);
        this._fireworks = [];
        this._celebTick = 0;
    },

    _resetGame: function () {
        this._lblGameOver.setVisible(false);
        this._lblVictory.setVisible(false);
        this._lblFinalScore.setVisible(false);
        this._lblPlayAgain.setVisible(false);
        this._lblCareer.setVisible(false);
        this._lblCombo.setVisible(false);
        this._lblSelectTitle.setVisible(true);
        this._lblSelectHint.setVisible(true);
        for (var i = 0; i < 3; i++) this._lblShipNames[i].setVisible(true);
        this._lblScore.setVisible(false);
        this._lblStage.setVisible(false);
        this._lblWeapon.setVisible(false);
        this._lblSub.setVisible(false);
        this._lblBossName.setVisible(false);
        this._player    = null;
        this._boss      = null;
        this._enemies   = [];
        this._pBullets  = [];
        this._eBullets  = [];
        this._drops     = [];
        this._fireworks = [];
        this._particles = [];
        this._combo        = 0;
        this._comboDisplay = 0;
        // Ẩn tất cả popup còn active
        for (var j = 0; j < this._popups.length; j++) {
            this._popups[j].life = 0;
            this._popups[j].node.setVisible(false);
        }
        this._state    = 'selectShip';
        this._shipIdx  = 0;
    },

    // ── Particles ─────────────────────────────────────────────

    /**
     * Sinh đợt hạt nổ tại (cx, cy) trong toạ độ Cocos (y từ dưới lên).
     * cr,cg,cb là màu hạt — tách riêng thay vì dùng cc.color để tránh
     * nhầm lẫn giữa .r (red) và r (radius) trong object hạt.
     */
    _burst: function (cx, cy, cr, cg, cb, count, speed) {
        for (var i = 0; i < count; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = speed * (0.4 + Math.random() * 0.8);
            this._particles.push({
                x:   cx,  y:   cy,
                vx:  Math.cos(a) * v,
                vy:  Math.sin(a) * v,
                life: 0.4 + Math.random() * 0.35,
                max:  0.75,
                rad:  1.5 + Math.random() * 2.5,
                cr: cr, cg: cg, cb: cb
            });
        }
    },

    _updateParticles: function (dt) {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.life -= dt;
            if (p.life <= 0) { this._particles.splice(i, 1); continue; }
            p.x  += p.vx * dt;
            p.y  += p.vy * dt;
            p.vy -= 140 * dt;   // trọng lực nhẹ — hạt vẫn bay lên nhưng dần rơi
            var alpha = Math.round(255 * Math.min(1, p.life / p.max * 2));
            this._dn.drawSolidCircle(cc.p(p.x, p.y), p.rad, 0, 8, cc.color(p.cr, p.cg, p.cb, alpha));
        }
    },

    // ── Score popups ──────────────────────────────────────────

    _popup: function (x, y, text, color) {
        var slot     = this._popups[this._popupNext];
        this._popupNext = (this._popupNext + 1) % SS_POPUP_POOL;
        slot.x    = x;
        slot.y    = y;     // Cocos y (từ dưới lên)
        slot.life = 1.0;
        slot.node.setString(text);
        slot.node.setColor(color);
        slot.node.setPosition(x, y);
        slot.node.setOpacity(255);
        slot.node.setVisible(true);
    },

    _updatePopups: function (dt) {
        for (var i = 0; i < this._popups.length; i++) {
            var p = this._popups[i];
            if (p.life <= 0) continue;
            p.life -= dt * 1.3;
            if (p.life <= 0) { p.node.setVisible(false); continue; }
            p.y += dt * 42;   // nổi lên trong toạ độ Cocos (y tăng = lên trên)
            p.node.setPosition(p.x, p.y);
            p.node.setOpacity(Math.round(255 * Math.min(1, p.life * 1.8)));
        }
    },

    // ── Screen effects ────────────────────────────────────────

    _startShake: function (frames, amp) {
        this._shakeTick = frames;
        this._shakeAmp  = amp;
    },

    /**
     * Vẽ overlay flash vào _fxDn (không bị ảnh hưởng bởi rung _dn).
     * Màu mặc định trắng (bom), đỏ khi player bị bắn.
     */
    _drawScreenFlash: function () {
        if (this._screenFlashAlpha > 0) {
            this._fxDn.drawSolidRect(
                cc.p(0, 0), cc.p(this._W, this._H),
                cc.color(this._flashR, this._flashG, this._flashB, this._screenFlashAlpha)
            );
            this._screenFlashAlpha = Math.max(0, this._screenFlashAlpha - 14);
        }
    },

    // ── Career stats ──────────────────────────────────────────

    _loadCareer: function () {
        try {
            var raw  = cc.sys.localStorage.getItem(SS_CAREER_KEY);
            var data = raw ? JSON.parse(raw) : null;
            if (data && typeof data.bestScore === 'number') return data;
        } catch (e) {}
        return { bestScore: 0, totalKills: 0, totalPlays: 0, bestCombo: 0 };
    },

    _saveCareer: function () {
        var c = this._career;
        if (this._score      > c.bestScore) c.bestScore  = this._score;
        if (this._combo      > c.bestCombo) c.bestCombo  = this._combo;
        // Cộng dồn kill và plays
        c.totalKills += (this._killCount || 0);
        c.totalPlays++;
        try {
            cc.sys.localStorage.setItem(SS_CAREER_KEY, JSON.stringify(c));
        } catch (e) {}
    }
});
