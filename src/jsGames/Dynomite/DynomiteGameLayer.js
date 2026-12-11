/**
 * Dynomite-style Egg Shooter – DynomiteGameLayer.js  (v2)
 * Cocos2d-JS 3.x JSB (Win32 simulator)
 *
 * Kiến trúc giữ nguyên từ v1 (hex grid, BFS match, hanging-removal).
 * v2 thêm 7 tính năng giữ chân người chơi — xem mô tả chi tiết ở đầu mỗi phần.
 *
 * Coordinate convention:
 *   Canvas coords  = top-left origin, y DOWN  (dùng cho toàn bộ logic game)
 *   Cocos cc.p     = bottom-left origin, y UP  (convert qua _fc/_fr/_cy)
 *
 * Grid layout:
 *   col 0..DYN_COLS-1, row 0..N-1  (row 0 = hàng trên cùng màn hình)
 *   odd rows offset x by +DYN_RADIUS (hex stagger)
 *   x = col * DYN_DIAM + DYN_RADIUS + (odd ? DYN_RADIUS : 0) + DYN_GRID_OX
 *   y = row * DYN_ROW_H  + DYN_RADIUS + DYN_GRID_OY           (canvas y, xuống)
 */

// ---------------------------------------------------------------------------
// Level configuration
// ---------------------------------------------------------------------------
var DYN_LEVELS = [
    { rows: 4, colors: 3, dropInterval: 30 }, // 1
    { rows: 5, colors: 3, dropInterval: 25 }, // 2
    { rows: 5, colors: 4, dropInterval: 22 }, // 3
    { rows: 6, colors: 4, dropInterval: 20 }, // 4
    { rows: 6, colors: 4, dropInterval: 18 }, // 5
    { rows: 7, colors: 5, dropInterval: 16 }, // 6
    { rows: 7, colors: 5, dropInterval: 14 }, // 7
    { rows: 8, colors: 5, dropInterval: 12 }, // 8
    { rows: 8, colors: 6, dropInterval: 10 }, // 9
    { rows: 9, colors: 6, dropInterval:  8 }  // 10
];

// ---------------------------------------------------------------------------
// Constants — đặt hết ở đây, không để số ma thuật trong thân hàm
// ---------------------------------------------------------------------------
var DYN_W = 800, DYN_H = 500;
var DYN_RADIUS = 16;
var DYN_DIAM   = DYN_RADIUS * 2;
var DYN_COLS   = 24;
var DYN_ROW_H  = Math.round(DYN_DIAM * 0.866); // ~27 px vertical spacing hex
var DYN_GRID_OX = 4;                             // lề trái cho grid
var DYN_GRID_OY = 40;                            // lề trên (dưới HUD)

// Ngưỡng game-over: nếu tâm bất kỳ quả nào vượt y này thì thua
var DYN_DANGER_Y = 420;                          // canvas coords

// Cannon
var DYN_CANNON_X     = DYN_W / 2;
var DYN_CANNON_Y     = DYN_H - 30;              // canvas y (gần đáy màn hình)
var DYN_BALL_SPEED   = 8;                        // px/frame
var DYN_CANNON_MIN   = 10;                       // độ giới hạn trái/phải
var DYN_CANNON_MAX   = 170;

// Màu trứng — 6 màu cơ bản
var DYN_COLORS = [
    { main: [220,  50,  50], hi: [255, 130, 130] }, // 0 đỏ
    { main: [ 50, 100, 220], hi: [130, 160, 255] }, // 1 xanh dương
    { main: [ 40, 180,  60], hi: [120, 230, 130] }, // 2 xanh lá
    { main: [230, 200,  30], hi: [255, 240, 130] }, // 3 vàng
    { main: [160,  50, 200], hi: [210, 130, 255] }, // 4 tím
    { main: [230, 120,  20], hi: [255, 190, 100] }  // 5 cam
];

// Quả cầu vồng: sentinel ngoài phạm vi DYN_COLORS
var DYN_RAINBOW        = 6;
// Sau level 3 mới cho cầu vồng xuất hiện — cần đủ màu để rainbow có ý nghĩa
var DYN_RAINBOW_MIN_LV = 3;
var DYN_RAINBOW_CHANCE = 0.07; // 7% mỗi lần rút quả kế tiếp

var DYN_BG_TOP    = [18,  24,  45];
var DYN_BG_BTM    = [10,  15,  30];

// Pop animation (frame = số frame ở 60 fps)
var DYN_POP_FRAMES  = 22;
var DYN_FALL_FRAMES = 30;

// Burst particles khi trứng nổ
// — cần đủ nhiều để khoảnh khắc "rơi cả mảng" đọc được,
//   không đến mức lấp đầy màn hình
var DYN_BURST_PER_EGG  = 5;
var DYN_BURST_FRAMES   = 26;
var DYN_BURST_SPEED_LO = 2.0;
var DYN_BURST_SPEED_HI = 4.5;
var DYN_BURST_RADIUS   = 4;   // px bán kính ban đầu của hạt

// Popup điểm nổi lên
var DYN_POPUP_FRAMES = 52;    // frame tồn tại
var DYN_POPUP_RISE   = 65;    // px nổi lên theo chiều Cocos (y-up)
var DYN_POPUP_POOL   = 6;     // số nhãn dùng chung (pool)

// Combo — không reset theo thời gian, reset khi phát không tạo match
var DYN_COMBO_MAX = 5;        // nhân tối đa x5

// Cảnh báo hạ trần: khi phần còn lại < ngưỡng này
// — 13% thường tương ứng khoảng 2-3 phát bắn, đủ để phản ứng
var DYN_WARN_FRAC = 0.13;

// Swap cooldown: chờ N frame sau mỗi lần đổi trứng
var DYN_SWAP_CD = 45;

// Khoảng cách tính là "chạm gần nòng" để kích hoạt swap bằng touch
var DYN_SWAP_TAP_DIST = DYN_DIAM * 2.2;

// localStorage keys
var DYN_LS_BEST    = 'dyn_best';
var DYN_LS_GAMES   = 'dyn_games';
var DYN_LS_BIGGEST = 'dyn_big';

// Celebrate fireworks
var DYN_FW_INTERVAL = 40;  // frame giữa hai pháo hoa

// ---------------------------------------------------------------------------
// DynomiteGameLayer
// ---------------------------------------------------------------------------
var DynomiteGameLayer = cc.Layer.extend({

    // -----------------------------------------------------------------------
    // ctor / init
    // -----------------------------------------------------------------------
    ctor: function () {
        this._super();
        this.init();
    },

    init: function () {
        this._super();
        var size = cc.director.getWinSize();
        this._W = size.width  || DYN_W;
        this._H = size.height || DYN_H;

        DynomiteSound.init();

        // Lớp vẽ chính
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 0);

        // ── HUD labels (z=10) ──
        this._lblLevel = new ccui.Text('LEVEL: 1', res.FONT_GAME, 18);
        this._lblLevel.setAnchorPoint(cc.p(0, 1));
        this._lblLevel.setPosition(cc.p(8, this._H - 8));
        this._lblLevel.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblLevel, 10);

        this._lblScore = new ccui.Text('SCORE: 0', res.FONT_GAME, 18);
        this._lblScore.setAnchorPoint(cc.p(0.5, 1));
        this._lblScore.setPosition(cc.p(this._W / 2, this._H - 8));
        this._lblScore.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblScore, 10);

        // Điểm cao nhất từ trước (hiện ngay dưới score để người chơi thấy mốc cần phá)
        this._lblBest = new ccui.Text('BEST: 0', res.FONT_GAME, 13);
        this._lblBest.setAnchorPoint(cc.p(0.5, 1));
        this._lblBest.setPosition(cc.p(this._W / 2, this._H - 28));
        this._lblBest.setColor(cc.color(200, 200, 140));
        this.addChild(this._lblBest, 10);

        // Eggs = số trứng còn trong lưới (mục tiêu giảm về 0)
        this._lblEggs = new ccui.Text('EGGS: 0', res.FONT_GAME, 18);
        this._lblEggs.setAnchorPoint(cc.p(1, 1));
        this._lblEggs.setPosition(cc.p(this._W - 8, this._H - 8));
        this._lblEggs.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblEggs, 10);

        // Nhãn NEXT
        this._lblNext = new ccui.Text('NEXT', res.FONT_GAME, 12);
        this._lblNext.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblNext.setPosition(cc.p(DYN_CANNON_X + 65, this._H - DYN_CANNON_Y + 16));
        this._lblNext.setColor(cc.color(180, 180, 180));
        this.addChild(this._lblNext, 10);

        // Nhãn SWAP — làm mờ khi còn cooldown
        this._lblSwap = new ccui.Text('[S] SWAP', res.FONT_GAME, 12);
        this._lblSwap.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSwap.setPosition(cc.p(DYN_CANNON_X - 68, this._H - DYN_CANNON_Y + 16));
        this._lblSwap.setColor(cc.color(140, 255, 140));
        this._lblSwap.setVisible(false);
        this.addChild(this._lblSwap, 10);

        // Combo counter — chỉ hiện khi combo >= 2
        this._lblCombo = new ccui.Text('', res.FONT_GAME, 20);
        this._lblCombo.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblCombo.setPosition(cc.p(this._W / 2, this._H - DYN_CANNON_Y + 50));
        this._lblCombo.setColor(cc.color(255, 200, 50));
        this._lblCombo.setVisible(false);
        this.addChild(this._lblCombo, 15);

        // Cảnh báo hạ trần
        this._lblWarning = new ccui.Text('! DROP SOON !', res.FONT_GAME, 14);
        this._lblWarning.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblWarning.setPosition(cc.p(this._W / 2, this._H - DYN_GRID_OY / 2));
        this._lblWarning.setColor(cc.color(255, 60, 60));
        this._lblWarning.setVisible(false);
        this.addChild(this._lblWarning, 12);

        // Overlay game over / levelclear / victory (z=20)
        this._lblOverlay = new ccui.Text('', res.FONT_GAME, 32);
        this._lblOverlay.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblOverlay.setPosition(cc.p(this._W / 2, this._H / 2));
        this._lblOverlay.setColor(cc.color(255, 255, 100));
        this.addChild(this._lblOverlay, 20);

        this._lblSub = new ccui.Text('', res.FONT_GAME, 16);
        this._lblSub.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblSub.setPosition(cc.p(this._W / 2, this._H / 2 - 50));
        this._lblSub.setColor(cc.color(200, 220, 255));
        this.addChild(this._lblSub, 20);

        // Pool nhãn popup điểm nổi (DYN_POPUP_POOL node, tái dùng vòng tròn)
        // Dùng pool thay vì tạo/xoá động để tránh GC giật trong lúc chơi.
        this._popupPool = [];
        this._nextPopup = 0;
        for (var pi = 0; pi < DYN_POPUP_POOL; pi++) {
            var pn = new ccui.Text('', res.FONT_GAME, 16);
            pn.setAnchorPoint(cc.p(0.5, 0.5));
            pn.setPosition(cc.p(-200, -200));
            pn.setVisible(false);
            this.addChild(pn, 16);
            this._popupPool.push({ node: pn, active: false, frame: 0, startY: 0 });
        }

        // ── Game state ──
        this._level        = 0;
        this._score        = 0;
        this._animTick     = 0;
        this._gameState    = 'menu';

        // Đang chờ quảng cáo chèn của cú chạm chơi lại bật lên. Xem _replayFromOverlay.
        this._waitReplayAd = false;
        // true = layer sắp/đã bị bỏ; callback quảng cáo về muộn phải bỏ qua.
        this._leaving      = false;

        this._grid     = [];
        this._popList  = [];   // trứng đang nổ: {x, y, color, frame}
        this._particles = [];  // hạt burst: {x, y, vx, vy, colorIdx, life, maxLife}

        // Cannon
        this._cannonAngle  = 90;
        this._currentBall  = 0;
        this._nextBall     = 0;
        this._flying       = null;
        this._shootCooldown = 0;
        this._swapCooldown  = 0;
        this._shootVariant  = 0; // xoay vòng biến thể tiếng bắn

        // Combo — reset khi phát không tạo match (không theo thời gian)
        this._combo = 0;

        // Theo dõi cụm lớn nhất trong ván hiện tại
        this._biggestCluster = 0;

        // Drop timer
        this._dropTimer = 0;

        // Danger warning
        this._warnActive  = false;
        this._warnPlayed  = false; // phòng tiếng cảnh báo bật liên tục

        // Career stats — đọc từ localStorage
        this._bestScore      = 0;
        this._totalGames     = 0;
        this._careerBiggest  = 0;
        this._loadCareer();

        // Victory fireworks
        this._celebTick = 0;
        this._fireworks = [];

        // Level-clear timer
        this._levelClearTimer    = 0;
        this._levelClearDuration = 150;

        // Input state
        this._touchX = DYN_CANNON_X;
        this._touchY = DYN_CANNON_Y - 50;
        this._keyLeft  = false;
        this._keyRight = false;

        this._setupInput();
        this.scheduleUpdate();
        this._showMenu();
        _addBackButton(this);
        return true;
    },

    /**
     * Cắm cờ cho callback quảng cáo của _replayFromOverlay biết layer này đã chết.
     *
     * Đặt ở onExit chứ không ở một hàm thoát riêng: game này rời màn qua nút "< BACK"
     * dùng chung (_showExitPopup, nằm ngoài file này) nên không có chỗ nào khác để cắm.
     * An toàn vì quảng cáo toàn màn là View của Android nằm ngoài cocos — nó KHÔNG làm
     * node rời sân khấu, nên onExit chỉ chạy khi cảnh thật sự bị bỏ.
     */
    onExit: function () {
        this._leaving = true;
        this._super();
    },

    // -----------------------------------------------------------------------
    // Career stats — localStorage
    // -----------------------------------------------------------------------
    _readInt: function (key, fallback) {
        var raw = cc.sys.localStorage.getItem(key);
        var n = raw ? parseInt(raw, 10) : fallback;
        return isNaN(n) ? fallback : n;
    },

    _loadCareer: function () {
        this._bestScore     = this._readInt(DYN_LS_BEST,    0);
        this._totalGames    = this._readInt(DYN_LS_GAMES,   0);
        this._careerBiggest = this._readInt(DYN_LS_BIGGEST, 0);
        this._lblBest.setString('BEST: ' + this._bestScore);
    },

    _saveCareer: function () {
        try {
            cc.sys.localStorage.setItem(DYN_LS_BEST,    String(this._bestScore));
            cc.sys.localStorage.setItem(DYN_LS_GAMES,   String(this._totalGames));
            cc.sys.localStorage.setItem(DYN_LS_BIGGEST, String(this._careerBiggest));
        } catch (e) {}
    },

    // -----------------------------------------------------------------------
    // Input
    // -----------------------------------------------------------------------
    _setupInput: function () {
        var self = this;

        var touchListener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                if (self._gameState === 'menu' || self._gameState === 'gameover' ||
                    self._gameState === 'victory') {
                    self._handleMenuTap();
                    return true;
                }
                if (self._gameState !== 'playing') return true;
                var loc = touches[0].getLocation();
                self._touchX = loc.x;
                self._touchY = self._H - loc.y;
                self._updateCannonAngle(self._touchX, self._touchY);
                return true;
            },
            onTouchesMoved: function (touches) {
                if (self._gameState !== 'playing') return;
                var loc = touches[0].getLocation();
                // Không cập nhật sudut jika sedang mendekati cannon (area swap)
                var cx = loc.x, cy = self._H - loc.y;
                var dx = cx - DYN_CANNON_X, dy = cy - DYN_CANNON_Y;
                if (dx * dx + dy * dy < DYN_SWAP_TAP_DIST * DYN_SWAP_TAP_DIST) return;
                self._touchX = cx;
                self._touchY = cy;
                self._updateCannonAngle(cx, cy);
            },
            onTouchesEnded: function (touches) {
                if (self._gameState !== 'playing') return;
                var loc = touches[0].getLocation();
                var cx = loc.x, cy = self._H - loc.y;
                var dx = cx - DYN_CANNON_X, dy = cy - DYN_CANNON_Y;
                // Chạm gần nòng (trong DYN_SWAP_TAP_DIST) = swap, không phải bắn
                if (dx * dx + dy * dy < DYN_SWAP_TAP_DIST * DYN_SWAP_TAP_DIST) {
                    self._swap();
                } else {
                    self._touchX = cx;
                    self._touchY = cy;
                    self._updateCannonAngle(cx, cy);
                    self._shoot();
                }
            }
        });
        cc.eventManager.addListener(touchListener, this);

        var keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (keyCode) {
                if (keyCode === 37) self._keyLeft  = true;
                if (keyCode === 39) self._keyRight = true;
                if (keyCode === 32 && self._gameState === 'playing') self._shoot();
                // S key (keyCode 83) = swap
                if (keyCode === 83 && self._gameState === 'playing') self._swap();
                if (keyCode === 13) {
                    if (self._gameState === 'menu' || self._gameState === 'gameover' ||
                        self._gameState === 'victory') {
                        self._handleMenuTap();
                    }
                }
            },
            onKeyReleased: function (keyCode) {
                if (keyCode === 37) self._keyLeft  = false;
                if (keyCode === 39) self._keyRight = false;
            }
        });
        cc.eventManager.addListener(keyListener, this);
    },

    // -----------------------------------------------------------------------
    // Menu / state transitions
    // -----------------------------------------------------------------------
    _showMenu: function () {
        this._gameState = 'menu';
        this._lblOverlay.setString('DINO EGG SHOOTER');
        this._lblSub.setString('Tap or press Enter to start');
        this._lblSub.setColor(cc.color(200, 220, 255));
        this._lblSwap.setVisible(false);
        this._lblCombo.setVisible(false);
        this._lblWarning.setVisible(false);
    },

    /**
     * Cú chạm (hoặc Enter) trên một trong ba bảng đứng yên: menu mở game, GAME OVER,
     * và YOU WIN.
     *
     * Từ GAME OVER / YOU WIN thì đây là chỗ ĐÓN cú quảng cáo chèn đã dời khỏi
     * _gameOver (#442) — xem _replayFromOverlay. Từ 'menu' thì KHÔNG: đó là lần mở
     * game đầu tiên, chưa có ván nào kết thúc để mà tính, và quảng cáo lúc mở game đã
     * có chỗ riêng ở GuiGameMenu.showOpenAdThen rồi.
     */
    _handleMenuTap: function () {
        if (this._waitReplayAd) return;

        if (this._gameState === 'gameover' || this._gameState === 'victory') {
            this._replayFromOverlay();
            return;
        }
        this._startGame();
    },

    /**
     * Chạm để chơi lại từ bảng GAME OVER / YOU WIN: xin một quảng cáo chèn TRƯỚC, ván
     * mới chỉ dựng trong callback. Đây là cú chạm CHỦ ĐỘNG rời bảng điểm — nhịp duy
     * nhất trong ván mà chen ngang không cướp mất thứ người chơi đang xem.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded giữ nhịp chung cho cả
     * bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự tách khỏi nhịp
     * đó, sau muốn giãn ra phải đi sửa từng game một.
     *
     * Dùng CỜ RIÊNG _waitReplayAd chứ không thêm một giá trị _gameState nữa, khác mẫu
     * của Two Cars/Stack. Lý do: cả _drawAll lẫn _drawOverlayBg vẽ tấm nền đen của
     * bảng kết thúc theo _gameState, và hai bảng GAME OVER / YOU WIN có kích thước nền
     * khác nhau. Đổi state là tấm nền đó biến mất trong lúc chờ quảng cáo (chữ thì vẫn
     * còn vì là node ccui.Text), mà muốn giữ thì phải nhớ lại "vừa nãy đang ở bảng
     * nào" ở ba chỗ. Cờ riêng giữ nguyên đường vẽ, và nó cũng đủ chặn cú chạm thứ hai
     * — quảng cáo mất một nhịp mới bật lên, trong nhịp đó người chơi kịp chạm thêm mấy
     * cái nữa thành mấy lần xin quảng cáo chồng nhau và mấy ván mới dựng đè lên nhau.
     *
     * Hai chốt sau quảng cáo: người chơi có thể bấm BACK ra ngoài trong lúc quảng cáo
     * đang che màn; lúc callback về thì layer này đã chết và _startGame() sẽ gieo lại
     * cả lưới trứng cho một cảnh không còn được vẽ nữa.
     */
    _replayFromOverlay: function () {
        if (this._waitReplayAd) return;
        this._waitReplayAd = true;

        var self = this;
        CasualAds.roundEnded(function () {
            self._waitReplayAd = false;
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._startGame();
        });
    },

    _startGame: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._level          = 0;
        this._score          = 0;
        this._celebTick      = 0;
        this._fireworks      = [];
        this._popList        = [];
        this._particles      = [];
        this._flying         = null;
        this._dropTimer      = 0;
        this._combo          = 0;
        this._warnActive     = false;
        this._warnPlayed     = false;
        this._biggestCluster = 0;
        this._lblOverlay.setString('');
        this._lblSub.setString('');
        this._lblCombo.setVisible(false);
        this._lblWarning.setVisible(false);
        this._lblSwap.setVisible(true);
        // Ẩn các popup còn đang hoạt động từ ván trước
        for (var i = 0; i < this._popupPool.length; i++) {
            this._popupPool[i].active = false;
            this._popupPool[i].node.setVisible(false);
        }
        this._buildLevel();
        this._gameState = 'playing';
    },

    _startNextLevel: function () {
        this._level++;
        if (this._level >= DYN_LEVELS.length) {
            this._gameState  = 'victory';
            this._celebTick  = 0;
            this._fireworks  = [];
            this._lblOverlay.setString('YOU WIN!');
            this._lblOverlay.setColor(cc.color(255, 255, 100));
            // Ghi career trước khi hiện victory
            this._finalizeCareer();
            this._lblSub.setString(
                'All 10 levels cleared!\n' +
                'Score: ' + this._score + '  Best: ' + this._bestScore + '\n' +
                'Tap to replay'
            );
            this._lblSub.setColor(cc.color(200, 255, 200));
            this._lblSwap.setVisible(false);
            this._lblCombo.setVisible(false);
            this._lblWarning.setVisible(false);
            DynomiteSound.play('victory');
            return;
        }
        this._popList   = [];
        this._particles = [];
        this._flying    = null;
        this._dropTimer = 0;
        this._combo     = 0;
        this._warnActive  = false;
        this._warnPlayed  = false;
        this._lblOverlay.setString('');
        this._lblSub.setString('');
        this._buildLevel();
        this._gameState = 'playing';
    },

    // -----------------------------------------------------------------------
    // Level building
    // -----------------------------------------------------------------------
    _buildLevel: function () {
        var cfg = DYN_LEVELS[this._level];
        this._grid = [];
        for (var row = 0; row < cfg.rows; row++) {
            this._grid[row] = [];
            // Tính so le GẮN VÀO HÀNG, không suy từ chỉ số mảng. Xem _rowOdd.
            this._grid[row].odd = (row % 2 === 1);
            for (var col = 0; col < DYN_COLS; col++) {
                // Hàng lẻ: cột cuối bị offset ra ngoài màn hình → bỏ trống
                if (this._grid[row].odd && col === DYN_COLS - 1) {
                    this._grid[row][col] = null;
                } else {
                    this._grid[row][col] = { color: Math.floor(Math.random() * cfg.colors) };
                }
            }
        }
        this._currentBall   = this._pickNextBall();
        this._nextBall      = this._pickNextBall();
        this._dropTimer     = 0;
        this._shootCooldown = 0;
        this._swapCooldown  = 0;
    },

    // Rút ngẫu nhiên màu kế tiếp — đôi khi ra quả cầu vồng ở level cao
    _pickNextBall: function () {
        var cfg = DYN_LEVELS[this._level];
        if (this._level >= DYN_RAINBOW_MIN_LV && Math.random() < DYN_RAINBOW_CHANCE) {
            return DYN_RAINBOW;
        }
        return Math.floor(Math.random() * cfg.colors);
    },

    // -----------------------------------------------------------------------
    // SWAP — đổi quả hiện tại với quả kế tiếp
    // Tính năng kinh điển Puzzle Bobble: mỗi tình huống đều có một đáp án và
    // một đáp án tốt hơn; swap là cái bản lề giữa hai cái đó.
    // -----------------------------------------------------------------------
    _swap: function () {
        if (this._gameState !== 'playing') return;
        if (this._swapCooldown > 0) return;
        if (this._flying) return; // đã bắn rồi, không đổi được

        var tmp = this._currentBall;
        this._currentBall = this._nextBall;
        this._nextBall = tmp;

        this._swapCooldown = DYN_SWAP_CD;
        DynomiteSound.play('swap');
    },

    // -----------------------------------------------------------------------
    // Grid helpers
    // -----------------------------------------------------------------------
    // Hàng nào so le nửa ô. KHÔNG suy từ row % 2: _dropNewRow dùng unshift nên mọi
    // hàng cũ tụt xuống một bậc và đảo chỉ số chẵn/lẻ. Nếu tính so le theo chỉ số thì
    // một hàng đang chẵn (dùng đủ DYN_COLS cột) sẽ hoá lẻ, mà hàng lẻ thì cột cuối bị
    // bỏ qua ở vẽ, ở dò hàng xóm và ở va chạm — quả nằm đó thành quả ma: không thấy,
    // không bắn trúng, nhưng _checkDanger vẫn quét đủ DYN_COLS nên vẫn xử thua.
    // Vì vậy so le được gắn vào chính hàng và theo hàng đó suốt đời.
    _rowOdd: function (row) {
        var g = this._grid;
        if (row >= 0 && row < g.length && g[row]) return !!g[row].odd;
        // Hàng chưa tồn tại (đang dò chỗ bám dưới đáy): nối tiếp so le của hàng cuối
        var last = g.length - 1;
        if (last < 0 || !g[last]) return (row % 2 === 1);
        return (((row - last) % 2) === 0) ? !!g[last].odd : !g[last].odd;
    },

    _cellXY: function (row, col) {
        var x = col * DYN_DIAM + DYN_RADIUS + DYN_GRID_OX;
        if (this._rowOdd(row)) x += DYN_RADIUS;
        var y = row * DYN_ROW_H + DYN_RADIUS + DYN_GRID_OY;
        return { x: x, y: y };
    },

    _snapToGrid: function (px, py) {
        var bestRow = Math.round((py - DYN_RADIUS - DYN_GRID_OY) / DYN_ROW_H);
        var bestDist = Infinity, bestR = -1, bestC = -1;
        for (var dr = -2; dr <= 2; dr++) {
            var row = bestRow + dr;
            if (row < 0) continue;
            for (var col = 0; col < DYN_COLS; col++) {
                if (this._rowOdd(row) && col === DYN_COLS - 1) continue;
                var pos = this._cellXY(row, col);
                var dx = px - pos.x, dy = py - pos.y;
                var dist = dx * dx + dy * dy;
                if (dist < bestDist) { bestDist = dist; bestR = row; bestC = col; }
            }
        }
        if (bestR < 0) return null;
        return { row: bestR, col: bestC };
    },

    _ensureRow: function (row) {
        while (this._grid.length <= row) {
            var nr = this._grid.length;
            this._grid[nr] = [];
            // Nối tiếp so le của hàng ngay trên, không lấy nr % 2
            this._grid[nr].odd = (nr > 0 && this._grid[nr - 1])
                ? !this._grid[nr - 1].odd
                : (nr % 2 === 1);
            for (var col = 0; col < DYN_COLS; col++) this._grid[nr][col] = null;
        }
    },

    _countBalls: function () {
        var cnt = 0;
        for (var r = 0; r < this._grid.length; r++) {
            if (!this._grid[r]) continue;
            for (var c = 0; c < DYN_COLS; c++) {
                if (this._grid[r][c]) cnt++;
            }
        }
        return cnt;
    },

    // -----------------------------------------------------------------------
    // Cannon
    // -----------------------------------------------------------------------
    _updateCannonAngle: function (tx, ty) {
        var dx = tx - DYN_CANNON_X;
        var dy = ty - DYN_CANNON_Y;
        var angle = Math.atan2(-dy, dx) * 180 / Math.PI;
        if (angle < DYN_CANNON_MIN) angle = DYN_CANNON_MIN;
        if (angle > DYN_CANNON_MAX) angle = DYN_CANNON_MAX;
        this._cannonAngle = angle;
    },

    _shoot: function () {
        if (this._gameState !== 'playing') return;
        if (this._flying) return;
        if (this._shootCooldown > 0) return;
        if (this._popList.length > 0 || this._particles.length > 0) return;

        var rad = this._cannonAngle * Math.PI / 180;
        this._flying = {
            x: DYN_CANNON_X,
            y: DYN_CANNON_Y,
            vx:  DYN_BALL_SPEED * Math.cos(rad),
            vy: -DYN_BALL_SPEED * Math.sin(rad), // canvas y inverted
            color: this._currentBall
        };

        this._currentBall = this._nextBall;
        this._nextBall    = this._pickNextBall();
        this._shootCooldown = 5;

        // Xoay qua 3 biến thể tiếng bắn để không nhàm
        DynomiteSound.play('shoot' + (this._shootVariant % 3));
        this._shootVariant++;
    },

    // -----------------------------------------------------------------------
    // Flying ball physics
    // -----------------------------------------------------------------------
    _updateFlying: function () {
        if (!this._flying) return;
        var b = this._flying;
        b.x += b.vx;
        b.y += b.vy;

        if (b.x - DYN_RADIUS < 0) {
            b.x = DYN_RADIUS; b.vx = Math.abs(b.vx);
            DynomiteSound.play('bounce');
        }
        if (b.x + DYN_RADIUS > this._W) {
            b.x = this._W - DYN_RADIUS; b.vx = -Math.abs(b.vx);
            DynomiteSound.play('bounce');
        }

        if (b.y - DYN_RADIUS <= DYN_GRID_OY) {
            this._attachBall(b.x, DYN_GRID_OY + DYN_RADIUS, b.color);
            return;
        }

        if (this._checkGridCollision(b.x, b.y)) {
            this._attachBall(b.x, b.y, b.color);
            return;
        }

        // Safety net: quả rơi quá thấp (không chạm lưới) — gắn vào cột gần nhất
        if (b.y > DYN_DANGER_Y + DYN_DIAM) {
            var col = Math.round((b.x - DYN_RADIUS - DYN_GRID_OX) / DYN_DIAM);
            col = Math.max(0, Math.min(DYN_COLS - 1, col));
            var tp = this._cellXY(0, col);
            this._attachBall(tp.x, tp.y, b.color);
        }
    },

    _checkGridCollision: function (bx, by) {
        var thresh = (DYN_DIAM * 0.9) * (DYN_DIAM * 0.9);
        for (var r = 0; r < this._grid.length; r++) {
            if (!this._grid[r]) continue;
            for (var c = 0; c < DYN_COLS; c++) {
                if (!this._grid[r][c]) continue;
                var pos = this._cellXY(r, c);
                var dx = bx - pos.x, dy = by - pos.y;
                if (dx * dx + dy * dy < thresh) return { row: r, col: c };
            }
        }
        return null;
    },

    _attachBall: function (px, py, color) {
        this._flying = null;
        DynomiteSound.play('attach');

        var snap = this._snapToGrid(px, py) || { row: 0, col: 0 };
        this._ensureRow(snap.row);

        if (this._grid[snap.row][snap.col]) {
            snap = this._findNearestFree(snap.row, snap.col, px, py);
            if (!snap) return;
            this._ensureRow(snap.row);
        }

        // Quả cầu vồng: tự chọn màu cho cụm lớn nhất trong vùng lân cận
        if (color === DYN_RAINBOW) {
            color = this._bestColorForRainbow(snap.row, snap.col);
            DynomiteSound.play('rainbow');
        }

        this._grid[snap.row][snap.col] = { color: color };

        var matched = this._findMatches(snap.row, snap.col, color);
        if (matched.length >= 3) {
            // Combo tăng trước khi tính điểm để popup hiện đúng số nhân
            this._combo++;
            var mult = Math.min(this._combo, DYN_COMBO_MAX);

            // Phát âm thanh combo nếu đang chuỗi
            if (this._combo >= DYN_COMBO_MAX) {
                DynomiteSound.play('combo_max');
            } else if (this._combo >= 3) {
                DynomiteSound.play('combo3');
            } else if (this._combo >= 2) {
                DynomiteSound.play('combo2');
            }

            var matchPts = matched.length * 10 * mult;
            this._score += matchPts;
            if (matched.length > this._biggestCluster) {
                this._biggestCluster = matched.length;
            }
            this._spawnPopup(matched, matchPts, this._combo);
            this._killBalls(matched);

            // Phát tiếng nổ theo kích thước cụm
            DynomiteSound.play(
                matched.length >= 10 ? 'pop_huge' :
                matched.length >=  6 ? 'pop_big'  : 'pop3'
            );

            var hanging = this._findHanging();
            if (hanging.length > 0) {
                // Bonus trứng lơ lửng — cùng hệ số nhân combo trong phát này
                var hangPts = hanging.length * 15 * mult;
                this._score += hangPts;
                this._spawnPopup(hanging, hangPts, 0); // 0 = không hiện "x" combo
                this._killBalls(hanging);
            }

            this._lblScore.setString('SCORE: ' + this._score);
        } else {
            // Không có match → combo bị phá
            this._combo = 0;
        }

        if (this._countBalls() === 0) {
            this._onLevelClear();
            return;
        }
        this._checkDanger();
    },

    _findNearestFree: function (row, col, px, py) {
        for (var dr = 0; dr <= 3; dr++) {
            for (var r2 = row - dr; r2 <= row + dr; r2++) {
                if (r2 < 0) continue;
                this._ensureRow(r2);
                for (var c2 = 0; c2 < DYN_COLS; c2++) {
                    if (this._rowOdd(r2) && c2 === DYN_COLS - 1) continue;
                    if (!this._grid[r2][c2]) return { row: r2, col: c2 };
                }
            }
        }
        return null;
    },

    // -----------------------------------------------------------------------
    // Rainbow ball — chọn màu tạo cụm lớn nhất trong vùng lân cận
    // Cách làm: thử từng màu của hàng xóm, đặt tạm ô này thành màu đó,
    // chạy BFS, ghi nhận kích thước. Vì JS single-thread, việc tạm thay đổi
    // rồi khôi phục là an toàn.
    // -----------------------------------------------------------------------
    _bestColorForRainbow: function (row, col) {
        var neighbors = this._getNeighbors(row, col);
        var colorSize = {}; // colorIdx → group size

        for (var i = 0; i < neighbors.length; i++) {
            var n = neighbors[i];
            if (!this._grid[n.row] || !this._grid[n.row][n.col]) continue;
            var c = this._grid[n.row][n.col].color;
            if (c === DYN_RAINBOW) continue; // không lấy rainbow khác làm tham chiếu
            if (colorSize[c] !== undefined) continue;

            // Tạm đặt ô này thành màu c
            this._grid[row][col] = { color: c };
            var grp = this._findMatches(row, col, c);
            this._grid[row][col] = null; // phục hồi trạng thái rỗng
            colorSize[c] = grp.length;
        }

        var best = -1, bestSz = 0;
        for (var key in colorSize) {
            if (!colorSize.hasOwnProperty(key)) continue;
            var sz = colorSize[key];
            if (sz > bestSz) { bestSz = sz; best = parseInt(key, 10); }
        }

        if (best < 0) {
            // Không có hàng xóm — chọn ngẫu nhiên trong palette level hiện tại
            return Math.floor(Math.random() * DYN_LEVELS[this._level].colors);
        }
        return best;
    },

    // -----------------------------------------------------------------------
    // Match detection (flood fill BFS)
    // -----------------------------------------------------------------------
    _getNeighbors: function (row, col) {
        var nb = [];
        var odd = this._rowOdd(row);

        if (col > 0)          nb.push({ row: row, col: col - 1 });
        if (col < DYN_COLS-1) nb.push({ row: row, col: col + 1 });

        if (row > 0) {
            if (odd) {
                nb.push({ row: row-1, col: col });
                if (col+1 < DYN_COLS) nb.push({ row: row-1, col: col+1 });
            } else {
                if (col > 0) nb.push({ row: row-1, col: col-1 });
                nb.push({ row: row-1, col: col });
            }
        }

        if (odd) {
            nb.push({ row: row+1, col: col });
            if (col+1 < DYN_COLS) nb.push({ row: row+1, col: col+1 });
        } else {
            if (col > 0) nb.push({ row: row+1, col: col-1 });
            nb.push({ row: row+1, col: col });
        }

        return nb;
    },

    _findMatches: function (startRow, startCol, color) {
        var visited = {}, queue = [{ row: startRow, col: startCol }], result = [];
        visited[startRow + ',' + startCol] = true;
        while (queue.length > 0) {
            var cur = queue.shift();
            result.push(cur);
            var nb = this._getNeighbors(cur.row, cur.col);
            for (var i = 0; i < nb.length; i++) {
                var n = nb[i];
                var key = n.row + ',' + n.col;
                if (visited[key]) continue;
                visited[key] = true;
                if (!this._grid[n.row] || !this._grid[n.row][n.col]) continue;
                if (this._grid[n.row][n.col].color === color) queue.push(n);
            }
        }
        return result;
    },

    _findHanging: function () {
        var connected = {}, queue = [];
        for (var c = 0; c < DYN_COLS; c++) {
            if (this._grid[0] && this._grid[0][c]) {
                var k = '0,' + c;
                if (!connected[k]) { connected[k] = true; queue.push({ row: 0, col: c }); }
            }
        }
        while (queue.length > 0) {
            var cur = queue.shift();
            var nb = this._getNeighbors(cur.row, cur.col);
            for (var i = 0; i < nb.length; i++) {
                var n = nb[i];
                var nk = n.row + ',' + n.col;
                if (connected[nk]) continue;
                if (!this._grid[n.row] || !this._grid[n.row][n.col]) continue;
                connected[nk] = true;
                queue.push(n);
            }
        }
        var hanging = [];
        for (var r = 0; r < this._grid.length; r++) {
            if (!this._grid[r]) continue;
            for (var col = 0; col < DYN_COLS; col++) {
                if (this._grid[r][col] && !connected[r + ',' + col]) {
                    hanging.push({ row: r, col: col });
                }
            }
        }
        return hanging;
    },

    // -----------------------------------------------------------------------
    // Loại bỏ trứng khỏi lưới — đọc màu trước khi xoá để spawn đúng màu hạt
    // -----------------------------------------------------------------------
    _killBalls: function (cells) {
        for (var i = 0; i < cells.length; i++) {
            var rc = cells[i];
            if (!this._grid[rc.row] || !this._grid[rc.row][rc.col]) continue;
            var color = this._grid[rc.row][rc.col].color;
            var pos   = this._cellXY(rc.row, rc.col);
            this._popList.push({ x: pos.x, y: pos.y, color: color, frame: 0 });
            this._spawnBurstAt(pos.x, pos.y, color);
            this._grid[rc.row][rc.col] = null;
        }
    },

    _updatePops: function () {
        for (var i = this._popList.length - 1; i >= 0; i--) {
            this._popList[i].frame++;
            if (this._popList[i].frame >= DYN_POP_FRAMES) this._popList.splice(i, 1);
        }
    },

    // -----------------------------------------------------------------------
    // Burst particles — hạt vỡ tứ phía khi trứng nổ
    // Khoảnh khắc "một phát rơi cả mảng" phải nhìn thấy được: grid đơn giản
    // mất ô không truyền cảm giác gì — particles làm cho cú đó trở thành kỷ niệm.
    // -----------------------------------------------------------------------
    _spawnBurstAt: function (cx, cy, colorIdx) {
        if (!this._particles) return;
        for (var k = 0; k < DYN_BURST_PER_EGG; k++) {
            var angle = (k / DYN_BURST_PER_EGG) * Math.PI * 2 + Math.random() * 0.8;
            var speed = DYN_BURST_SPEED_LO + Math.random() * (DYN_BURST_SPEED_HI - DYN_BURST_SPEED_LO);
            this._particles.push({
                x: cx, y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed, // canvas y-down → sin(π/2) = down
                colorIdx: colorIdx % DYN_COLORS.length,
                life: DYN_BURST_FRAMES,
                maxLife: DYN_BURST_FRAMES
            });
        }
    },

    _updateParticles: function () {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.x  += p.vx;
            p.y  += p.vy;
            p.vy += 0.14; // gravity (canvas y-down, tăng = xuống)
            p.life--;
            if (p.life <= 0) this._particles.splice(i, 1);
        }
    },

    // -----------------------------------------------------------------------
    // Floating score popups — "+30 x3!" nổi lên tại tâm cụm
    // Không có popup thì người chơi không biết họ vừa kiếm bao nhiêu điểm.
    // Dùng pool tái sử dụng để tránh GC giật.
    // -----------------------------------------------------------------------
    _spawnPopup: function (cells, pts, combo) {
        if (!this._popupPool || this._popupPool.length === 0) return;

        // Tâm cụm trong canvas coords
        var sumX = 0, sumY = 0;
        for (var i = 0; i < cells.length; i++) {
            var pos = this._cellXY(cells[i].row, cells[i].col);
            sumX += pos.x; sumY += pos.y;
        }
        var cx = sumX / cells.length;
        var cy = sumY / cells.length;

        var txt = '+' + pts;
        if (combo >= 2) txt += ' x' + Math.min(combo, DYN_COMBO_MAX);
        if (combo >= DYN_COMBO_MAX) txt += '!';

        var slot = this._popupPool[this._nextPopup];
        this._nextPopup = (this._nextPopup + 1) % DYN_POPUP_POOL;

        slot.node.setString(txt);
        var col = combo >= DYN_COMBO_MAX ? cc.color(255,  80, 255) :
                  combo >= 3             ? cc.color(255, 160,  30) :
                  combo >= 2             ? cc.color(255, 220,  50) :
                                          cc.color(200, 255, 200);
        slot.node.setColor(col);
        // Cocos y-up: chuyển canvas cy → Cocos y
        slot.startY = this._H - cy;
        slot.node.setPositionX(cx);
        slot.node.setPositionY(slot.startY);
        slot.node.setOpacity(255);
        slot.node.setVisible(true);
        slot.frame  = 0;
        slot.active = true;
    },

    _updatePopups: function () {
        for (var i = 0; i < this._popupPool.length; i++) {
            var slot = this._popupPool[i];
            if (!slot.active) continue;
            slot.frame++;
            var t = slot.frame / DYN_POPUP_FRAMES;
            // Nổi lên theo Cocos y (tăng = lên)
            slot.node.setPositionY(slot.startY + t * DYN_POPUP_RISE);
            // Fade out ở 60% cuối vòng đời
            var alpha = t < 0.4 ? 255 : Math.round(255 * (1 - (t - 0.4) / 0.6));
            slot.node.setOpacity(Math.max(0, alpha));
            if (slot.frame >= DYN_POPUP_FRAMES) {
                slot.node.setVisible(false);
                slot.active = false;
            }
        }
    },

    // -----------------------------------------------------------------------
    // Row drop
    // -----------------------------------------------------------------------
    _dropNewRow: function () {
        DynomiteSound.play('drop_row');
        var cfg = DYN_LEVELS[this._level];
        var newRow = [];
        // Hàng mới chèn lên trên cùng nên phải so le NGƯỢC với hàng đang đứng đầu.
        // Các hàng cũ giữ nguyên so le của chúng, nên lưới không bị lệch nửa ô sau
        // mỗi lần hạ trần và không quả nào rơi vào cột không tồn tại.
        newRow.odd = (this._grid.length > 0 && this._grid[0]) ? !this._grid[0].odd : false;
        for (var col = 0; col < DYN_COLS; col++) {
            // Hàng lẻ không có cột cuối: nó nằm ngoài mép phải
            newRow[col] = (newRow.odd && col === DYN_COLS - 1)
                ? null
                : { color: Math.floor(Math.random() * cfg.colors) };
        }
        this._grid.unshift(newRow);

        // Reset cảnh báo sau mỗi lần hạ trần
        this._warnActive = false;
        this._warnPlayed = false;

        this._checkDanger();
    },

    // -----------------------------------------------------------------------
    // Danger check
    // -----------------------------------------------------------------------
    _checkDanger: function () {
        for (var r = 0; r < this._grid.length; r++) {
            if (!this._grid[r]) continue;
            for (var c = 0; c < DYN_COLS; c++) {
                if (!this._grid[r][c]) continue;
                if (this._cellXY(r, c).y > DYN_DANGER_Y) {
                    this._gameOver();
                    return;
                }
            }
        }
    },

    // -----------------------------------------------------------------------
    // Level clear / game over / victory
    // -----------------------------------------------------------------------
    _onLevelClear: function () {
        this._gameState = 'levelclear';
        DynomiteSound.play('levelup');
        this._lblOverlay.setString('LEVEL ' + (this._level + 1) + ' CLEAR!');
        this._lblOverlay.setColor(cc.color(255, 255, 100));
        this._lblSub.setString('Next level loading...');
        this._lblSub.setColor(cc.color(200, 220, 255));
        this._lblCombo.setVisible(false);
        this._lblWarning.setVisible(false);
        this._levelClearTimer    = 0;
        this._levelClearDuration = 150;
    },

    /**
     * Trứng tràn qua vạch đỏ. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * 'waitad' không khớp nhánh nào: mọi thứ trong game này đều rào bằng
     * `_gameState === 'playing'`, còn cú chạm chơi lại chỉ nhận menu/gameover/victory.
     *
     * KHÔNG còn quảng cáo chèn ở đây (#442).
     *
     * Trước đây chỗ này gọi CasualAds.gameOver, mà nhánh "bỏ qua" của nó đi thẳng vào
     * roundEnded: bấm NO trên popup hồi sinh là quảng cáo toàn màn bật lên NGAY, cắt
     * ngang đúng lúc người chơi đang chờ đọc điểm và kỷ lục.
     *
     * Tệ hơn cái khó chịu: van giãn cách bên Java (minAdIntervalSeconds = 60) đóng dấu
     * mốc thời gian ngay lần chiếu đầu. Cú chiếu lúc vừa chết ăn luôn suất của cú chạm
     * "Tap or Enter to retry" ngay sau đó — tức chỗ mình CỐ Ý đặt quảng cáo thì lần
     * nào cũng bị chặn. Cả ván giờ chỉ còn MỘT cú chiếu, ở _replayFromOverlay.
     *
     * Tự dựng popup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng hai việc
     * "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà giữ việc
     * trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. Phần đếm suất + canh
     * giờ vẫn để CasualAds._playRevive lo, KHÔNG chép sang đây.
     *
     * canRevive() hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup, bấm
     * WATCH sẽ chẳng có gì chiếu.
     */
    _gameOver: function () {
        if (this._gameState === 'gameover' || this._gameState === 'waitad') return;

        var self = this;
        this._gameState = 'waitad';
        this._flying    = null;

        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._endGame(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: cắt bỏ các hàng đã tràn qua vạch, cộng thêm một hàng nữa lấy chỗ thở.
     * Dừng đúng ở vạch thì quả bắn hụt đầu tiên đã chạm vạch lại ngay, mà suất hồi
     * sinh thì đã tiêu.
     */
    _revive: function () {
        while (this._grid.length > 0 &&
               this._cellXY(this._grid.length - 1, 0).y > DYN_DANGER_Y - DYN_ROW_H) {
            this._grid.pop();
        }

        this._popList    = [];
        this._particles  = [];
        this._dropTimer  = 0;
        this._combo      = 0;
        this._warnActive = false;
        this._warnPlayed = false;
        this._lblWarning.setVisible(false);
        this._lblOverlay.setString('');
        this._lblSub.setString('');
        this._lblSwap.setVisible(true);
        this._gameState  = 'playing';
    },

    _endGame: function () {
        this._gameState = 'gameover';
        DynomiteSound.play('gameover');
        this._lblOverlay.setString('GAME OVER');
        this._lblOverlay.setColor(cc.color(255, 80, 80));
        this._lblCombo.setVisible(false);
        this._lblWarning.setVisible(false);
        this._lblSwap.setVisible(false);

        // Ghi lại old best TRƯỚC khi _finalizeCareer cập nhật — để so sánh đúng
        var prevBest = this._bestScore;
        this._finalizeCareer();

        var isNewBest = this._score > prevBest && this._score > 0;
        var sub = 'Score: ' + this._score;
        if (isNewBest) sub += '  ** NEW BEST! **';
        sub += '\nBest: ' + this._bestScore + '   Games: ' + this._totalGames;
        sub += '\nBiggest pop: ' + this._biggestCluster + ' eggs';
        sub += '\nTap or Enter to retry';
        this._lblSub.setString(sub);
        this._lblSub.setColor(isNewBest ? cc.color(255, 220, 50) : cc.color(200, 220, 255));
    },

    // Ghi career sau khi ván kết thúc (dù thắng hay thua)
    _finalizeCareer: function () {
        this._totalGames++;
        if (this._score > this._bestScore) this._bestScore = this._score;
        if (this._biggestCluster > this._careerBiggest) {
            this._careerBiggest = this._biggestCluster;
        }
        this._saveCareer();
    },

    // -----------------------------------------------------------------------
    // Aim preview (trajectory dots, wall bounces)
    // -----------------------------------------------------------------------
    _calcAimDots: function () {
        var dots = [];
        var rad = this._cannonAngle * Math.PI / 180;
        var vx = Math.cos(rad) * 20, vy = -Math.sin(rad) * 20;
        var x = DYN_CANNON_X, y = DYN_CANNON_Y;
        for (var i = 0; i < 30; i++) {
            x += vx; y += vy;
            if (x - DYN_RADIUS < 0)       { x = DYN_RADIUS;        vx =  Math.abs(vx); }
            if (x + DYN_RADIUS > this._W)  { x = this._W - DYN_RADIUS; vx = -Math.abs(vx); }
            dots.push({ x: x, y: y });
            if (y <= DYN_GRID_OY + DYN_RADIUS) break;
            if (this._checkGridCollision(x, y)) break;
        }
        return dots;
    },

    // -----------------------------------------------------------------------
    // Update (game loop)
    // -----------------------------------------------------------------------
    update: function (dt) {
        this._animTick++;
        if (this._shootCooldown > 0) this._shootCooldown--;
        if (this._swapCooldown  > 0) this._swapCooldown--;

        if (this._gameState === 'playing') {
            // Keyboard cannon rotation
            if (this._keyLeft)  this._cannonAngle = Math.min(DYN_CANNON_MAX, this._cannonAngle + 2);
            if (this._keyRight) this._cannonAngle = Math.max(DYN_CANNON_MIN, this._cannonAngle - 2);

            this._updateFlying();
            this._updatePops();
            this._updateParticles();
            this._updatePopups();

            // Drop timer — chuyển dropInterval (giây) sang frame ở 60fps
            var cfg = DYN_LEVELS[this._level];
            var totalFrames = cfg.dropInterval * 60;
            this._dropTimer++;

            // Cảnh báo khi sắp hạ trần: DYN_WARN_FRAC cuối cùng của chu kỳ
            var remaining = totalFrames - this._dropTimer;
            var warnThresh = totalFrames * DYN_WARN_FRAC;
            if (remaining <= warnThresh && !this._warnActive) {
                this._warnActive = true;
            }
            // Phát tiếng cảnh báo một lần duy nhất khi vào vùng nguy hiểm
            if (this._warnActive && !this._warnPlayed) {
                DynomiteSound.play('warning');
                this._warnPlayed = true;
            }

            if (this._dropTimer >= totalFrames) {
                this._dropTimer = 0;
                if (this._popList.length === 0 && this._particles.length === 0) {
                    this._dropNewRow();
                } else {
                    // Đợi animation xong rồi mới drop để không nhầm lẫn
                    this._dropTimer = totalFrames - 10;
                }
            }

            this._lblEggs.setString('EGGS: ' + this._countBalls());
        }

        if (this._gameState === 'levelclear') {
            this._levelClearTimer++;
            if (this._levelClearTimer >= this._levelClearDuration) this._startNextLevel();
        }

        if (this._gameState === 'victory') {
            this._celebTick++;
            this._updateFireworks();
            if (this._celebTick % DYN_FW_INTERVAL === 0) this._spawnFirework();
        }

        this._dn.clear();
        this._drawAll();
        this._updateHUD();
    },

    // -----------------------------------------------------------------------
    // HUD update (labels — không dùng DrawNode)
    // -----------------------------------------------------------------------
    _updateHUD: function () {
        this._lblLevel.setString('LEVEL: ' + (this._level + 1));
        this._lblScore.setString('SCORE: ' + this._score);
        this._lblBest.setString('BEST: ' + this._bestScore);

        // Swap indicator: xanh = sẵn sàng, xám = cooldown
        if (this._gameState === 'playing') {
            this._lblSwap.setVisible(true);
            this._lblSwap.setColor(
                this._swapCooldown > 0
                    ? cc.color(80, 80, 80)
                    : cc.color(140, 255, 140)
            );
        } else {
            this._lblSwap.setVisible(false);
        }

        // Combo counter — chỉ hiện khi >= 2 và đang chơi
        if (this._combo >= 2 && this._gameState === 'playing') {
            var mult = Math.min(this._combo, DYN_COMBO_MAX);
            var comboStr = 'COMBO x' + mult;
            if (mult >= DYN_COMBO_MAX) comboStr += '!!!';
            else if (mult >= 3) comboStr += '!';
            this._lblCombo.setString(comboStr);
            var comboColors = [
                null, null,
                cc.color(255, 220,  50),  // x2 vàng
                cc.color(255, 160,  30),  // x3 cam
                cc.color(255,  80,  80),  // x4 đỏ
                cc.color(200,  80, 255)   // x5 tím
            ];
            this._lblCombo.setColor(comboColors[mult] || comboColors[2]);
            // Pulse nhanh khi đang ở max combo để gây phấn khích
            var visible = mult >= DYN_COMBO_MAX
                ? (this._animTick % 12 < 8)
                : true;
            this._lblCombo.setVisible(visible);
        } else {
            this._lblCombo.setVisible(false);
        }

        // Warning label — nhấp nháy nhanh để thu hút chú ý
        if (this._warnActive && this._gameState === 'playing') {
            this._lblWarning.setVisible(this._animTick % 18 < 10);
        } else {
            this._lblWarning.setVisible(false);
        }

        // Victory: label overlay đổi màu xoay vòng
        if (this._gameState === 'victory') {
            var vColors = [
                cc.color(255, 80,  80),  cc.color(255, 200, 50),
                cc.color( 80, 255, 80),  cc.color( 80, 200, 255),
                cc.color(200, 80,  255), cc.color(255, 150, 50)
            ];
            this._lblOverlay.setColor(vColors[Math.floor(this._celebTick / 8) % 6]);
        }
    },

    // -----------------------------------------------------------------------
    // Fireworks (victory)
    // -----------------------------------------------------------------------
    _spawnFirework: function () {
        this._fireworks.push({
            x: 80 + Math.random() * (this._W - 160),
            y: 60 + Math.random() * 200,
            particles: this._makeFireworkParticles()
        });
    },

    _makeFireworkParticles: function () {
        var parts = [];
        var ci = Math.floor(Math.random() * DYN_COLORS.length);
        for (var i = 0; i < 18; i++) {
            var angle = (i / 18) * Math.PI * 2;
            var speed = 2 + Math.random() * 3;
            parts.push({
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                x: 0, y: 0,
                life: 40 + Math.floor(Math.random() * 20),
                maxLife: 60,
                colorIdx: ci
            });
        }
        return parts;
    },

    _updateFireworks: function () {
        for (var fi = this._fireworks.length - 1; fi >= 0; fi--) {
            var fw = this._fireworks[fi];
            var allDead = true;
            for (var pi = fw.particles.length - 1; pi >= 0; pi--) {
                var p = fw.particles[pi];
                p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life--;
                if (p.life > 0) allDead = false;
                else fw.particles.splice(pi, 1);
            }
            if (allDead) this._fireworks.splice(fi, 1);
        }
    },

    // -----------------------------------------------------------------------
    // Draw helpers
    // _cy: canvas-y → Cocos-y  (h = chiều cao rect, để bottom-left đúng chỗ)
    // _fc: filled circle ở canvas coords
    // _fr: filled rect ở canvas coords
    // _ca: [r,g,b] / [r,g,b,a] → cc.color
    // -----------------------------------------------------------------------
    _cy: function (canvasY, h) { return this._H - canvasY - (h || 0); },

    _fc: function (cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, this._H - cy), r, 0, 20, color);
    },

    _fr: function (x, y, w, h, color) {
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x, cy), cc.p(x + w, cy + h), color);
    },

    _ca: function (arr) {
        var a = arr.length >= 4 ? arr[3] : 255;
        return cc.color(arr[0], arr[1], arr[2], a);
    },

    // -----------------------------------------------------------------------
    // Draw everything
    // -----------------------------------------------------------------------
    _drawAll: function () {
        this._drawBackground();
        this._drawDangerLine();
        this._drawGrid();
        this._drawPops();
        this._drawParticles();
        this._drawFlying();
        if (this._gameState === 'playing' || this._gameState === 'levelclear') {
            this._drawCannon();
            this._drawDropTimer();
        }
        if (this._gameState === 'victory') {
            this._drawFireworksVisual();
        }
        if (this._gameState === 'menu'       || this._gameState === 'gameover' ||
            this._gameState === 'levelclear' || this._gameState === 'victory') {
            this._drawOverlayBg();
        }
    },

    _drawBackground: function () {
        var mid = this._H / 2;
        this._fr(0, 0,   this._W, mid, this._ca(DYN_BG_TOP));
        this._fr(0, mid, this._W, mid, this._ca(DYN_BG_BTM));

        // Sao cố định (hash vị trí để không cần mảng per-object)
        var stars = [
            {x:50,y:60},{x:120,y:40},{x:200,y:90},{x:310,y:30},{x:420,y:70},
            {x:530,y:45},{x:640,y:80},{x:720,y:35},{x:760,y:100},{x:80,y:130},
            {x:180,y:155},{x:350,y:120},{x:480,y:140},{x:600,y:110},{x:700,y:150}
        ];
        var sc = cc.color(255, 255, 255, 180);
        for (var i = 0; i < stars.length; i++) {
            if ((this._animTick + i * 17) % 60 < 30) {
                this._fc(stars[i].x, stars[i].y, 1.5, sc);
            }
        }
    },

    _drawDangerLine: function () {
        // Gạch đứt đỏ tại DYN_DANGER_Y
        var dashW = 12, gapW = 8;
        // Khi cảnh báo đang hoạt động: nhấp nháy đỏ mạnh hơn
        var alpha = this._warnActive
            ? Math.round(180 + 75 * Math.abs(Math.sin(this._animTick * 0.2)))
            : 200;
        var color = cc.color(220, 40, 40, alpha);
        for (var x = 0; x < this._W; x += dashW + gapW) {
            this._fr(x, DYN_DANGER_Y - 1, dashW, 2, color);
        }

        // Viền đỏ mờ trên phần field khi đang cảnh báo
        if (this._warnActive && this._gameState === 'playing') {
            var pulse = Math.round(30 + 25 * Math.abs(Math.sin(this._animTick * 0.2)));
            var warnC = cc.color(180, 0, 0, pulse);
            this._fr(0, DYN_DANGER_Y - 8, this._W, 8, warnC);
        }
    },

    _drawGrid: function () {
        for (var r = 0; r < this._grid.length; r++) {
            if (!this._grid[r]) continue;
            for (var c = 0; c < DYN_COLS; c++) {
                var cell = this._grid[r][c];
                if (!cell) continue;
                var pos = this._cellXY(r, c);
                this._drawBall(pos.x, pos.y, DYN_RADIUS, cell.color, 255);
            }
        }
    },

    // Vẽ một quả trứng.
    // colorIdx === DYN_RAINBOW: xoay màu theo animTick + hào quang trắng để
    // phân biệt trực quan với trứng thường.
    _drawBall: function (cx, cy, r, colorIdx, alpha) {
        var isRainbow = (colorIdx === DYN_RAINBOW);
        var effIdx = isRainbow
            ? Math.floor(this._animTick / 5) % DYN_COLORS.length
            : colorIdx;

        if (isRainbow) {
            // Vòng hào quang nhấp nháy để nhận dạng rainbow từ xa
            var haloA = Math.round(90 + 70 * Math.abs(Math.sin(this._animTick * 0.25)));
            this._fc(cx, cy, r + 4, cc.color(255, 255, 255, haloA));
        }

        var col   = DYN_COLORS[effIdx];
        var mainC = cc.color(col.main[0], col.main[1], col.main[2], alpha);
        var hiC   = cc.color(col.hi[0],   col.hi[1],   col.hi[2],   Math.round(alpha * 0.8));
        var darkC = cc.color(
            Math.max(0, col.main[0] - 40),
            Math.max(0, col.main[1] - 40),
            Math.max(0, col.main[2] - 40), alpha
        );

        this._fc(cx + 2, cy + 2, r,              cc.color(0, 0, 0, Math.round(alpha * 0.3)));
        this._fc(cx,     cy,     r,              mainC);
        this._fc(cx + 3, cy + 3, Math.floor(r * 0.7), darkC);
        this._fc(cx - Math.floor(r * 0.3), cy - Math.floor(r * 0.3), Math.floor(r * 0.4), hiC);
    },

    _drawPops: function () {
        for (var i = 0; i < this._popList.length; i++) {
            var p = this._popList[i];
            var t = p.frame / DYN_POP_FRAMES;
            var r = Math.round(DYN_RADIUS * (1 + t * 0.8));
            var a = Math.round(255 * (1 - t));
            this._drawBall(p.x, p.y, r, p.color, a);
        }
    },

    // Vẽ hạt burst sau khi trứng nổ.
    // Pha sáng (life > 70%) dùng màu hi để flash, sau đó fade về main.
    _drawParticles: function () {
        for (var i = 0; i < this._particles.length; i++) {
            var p = this._particles[i];
            var t  = 1 - p.life / p.maxLife; // 0=mới sinh, 1=sắp chết
            var a  = Math.round(255 * (1 - t));
            if (a <= 0) continue;
            var r  = Math.max(1.5, DYN_BURST_RADIUS * (1 - t * 0.55));
            var col = DYN_COLORS[p.colorIdx];
            var rgb = (p.life > p.maxLife * 0.7) ? col.hi : col.main;
            this._fc(p.x, p.y, r, cc.color(rgb[0], rgb[1], rgb[2], a));
        }
    },

    _drawFlying: function () {
        if (!this._flying) return;
        var b = this._flying;
        this._drawBall(b.x, b.y, DYN_RADIUS, b.color, 255);
    },

    _drawCannon: function () {
        var bx = DYN_CANNON_X, by = DYN_CANNON_Y;

        // Đường ngắm có chấm (dashed) và phản xạ tường
        if (this._gameState === 'playing' && !this._flying) {
            var dots = this._calcAimDots();
            var dc = cc.color(255, 255, 255, 100);
            for (var di = 0; di < dots.length; di++) {
                if (di % 2 === 0) this._fc(dots[di].x, dots[di].y, 2.5, dc);
            }
        }

        // Đế cannon
        this._fr(bx - 22, by - 10, 44, 20, cc.color(100, 110, 130));

        // Nòng (chuỗi vòng tròn theo hướng góc)
        var rad = this._cannonAngle * Math.PI / 180;
        var barrelLen = 38;
        var steps = 8;
        for (var s = 0; s < steps; s++) {
            var frac = (s + 0.5) / steps;
            var mx = bx + Math.cos(rad) * barrelLen * frac;
            var my = by - Math.sin(rad) * barrelLen * frac;
            this._fc(mx, my, 5, cc.color(140, 160, 190));
        }
        // Đầu nòng
        var tx = bx + Math.cos(rad) * barrelLen;
        var ty = by - Math.sin(rad) * barrelLen;
        this._fc(tx, ty, 6, cc.color(100, 120, 160));

        // Quả hiện tại nằm trong cannon
        this._drawBall(bx, by, DYN_RADIUS, this._currentBall, 255);

        // Quả kế tiếp — nhỏ hơn, hơi mờ
        var nx = bx + 65, ny = by - 5;
        this._drawBall(nx, ny, DYN_RADIUS - 4, this._nextBall, 200);
    },

    // Thanh đếm thời gian trước lần hạ trần kế tiếp.
    // Khi cảnh báo: nhấp nháy đỏ dữ dội để không thể bỏ qua.
    _drawDropTimer: function () {
        var cfg = DYN_LEVELS[this._level];
        var total = cfg.dropInterval * 60;
        var progress = this._dropTimer / total;
        var barW = 150, barH = 6;
        var bx = this._W - barW - 10, by = this._H - 15; // Cocos coords

        // Nền
        this._fr(bx, by, barW, barH, cc.color(40, 40, 60));

        var fillW = Math.round(barW * progress);
        var r2, g2;
        if (this._warnActive) {
            var pulse = 0.5 + 0.5 * Math.sin(this._animTick * 0.35);
            r2 = Math.round(180 + 75 * pulse);
            g2 = 20;
        } else {
            r2 = Math.round(progress * 220);
            g2 = Math.round((1 - progress) * 180);
        }
        if (fillW > 0) this._fr(bx, by, fillW, barH, cc.color(r2, g2, 30));
    },

    _drawFireworksVisual: function () {
        for (var fi = 0; fi < this._fireworks.length; fi++) {
            var fw = this._fireworks[fi];
            for (var pi = 0; pi < fw.particles.length; pi++) {
                var p = fw.particles[pi];
                var a = Math.round((p.life / 60) * 255);
                if (a <= 0) continue;
                var col = DYN_COLORS[p.colorIdx];
                this._fc(fw.x + p.x, fw.y + p.y, 3,
                    cc.color(col.main[0], col.main[1], col.main[2], a));
            }
        }
    },

    _drawOverlayBg: function () {
        if (this._gameState === 'gameover' || this._gameState === 'victory') {
            // Nền overlay rộng hơn để chứa multi-line sub text career stats
            this._fr(this._W / 2 - 240, this._H / 2 - 80, 480, 150,
                cc.color(0, 0, 0, 170));
        }
        if (this._gameState === 'levelclear') {
            this._fr(this._W / 2 - 180, this._H / 2 - 40, 360, 70,
                cc.color(0, 0, 0, 150));
        }
    }
});
