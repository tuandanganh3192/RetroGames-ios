/**
 * TetrisGameLayer.js
 * Tetris nâng cao cho Cocos2d-JS 3.x JSB (Win32 / Android / iOS)
 *
 * Renderer  : cc.DrawNode (NO canvas 2D, NO Sprite ảnh ngoài)
 * Input     : cc.EventListener.KEYBOARD + cc.EventListener.TOUCH_ALL_AT_ONCE
 * Game loop : scheduleUpdate()
 * Text      : ccui.Text
 * Coords    : bottom-left origin, Y-up. _posLabel chuyển từ canvas-y (top-down)
 *             sang Cocos-y (bottom-up).
 *
 * ─── Tại sao người chơi bỏ game sau 2 phút ──────────────────────────────────
 *
 *  1. KHÔNG CÓ T-SPIN. Người chơi giỏi luôn tìm T-spin slot — nếu game không
 *     nhận T-spin thì kỹ thuật cao cấp nhất của Tetris trở thành vô dụng, và họ
 *     không còn lý do ở lại.
 *
 *  2. KHÔNG CÓ PHẢN HỒI. Xoá bốn hàng (Tetris) cảm giác y hệt xoá một hàng —
 *     không có "TETRIS!" trên màn, không có hạt nổ, không có âm đặc biệt. Thiếu
 *     phản hồi cảm xúc thì não không tiết dopamine.
 *
 *  3. KHÔNG CÓ MỤC TIÊU ĐỂ ĐUỔI. Không lưu điểm cao nhất → không có vòng lặp
 *     "thêm một ván nữa để phá kỷ lục".
 *
 *  4. SỐ LIỆU PANEL BỊ THIẾU NHÃN. Panel trái hiển thị ba con số nhưng không có
 *     "SCORE" / "LINES" / "LEVEL" → lần đầu người chơi không biết số nào là gì.
 *
 * Bản này khắc phục tất cả bốn điểm trên.
 */

// ─────────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────────
var T_COLS         = 10;
var T_ROWS         = 20;
var T_CELL         = 22;   // pixel/ô
var T_BORDER       = 1;    // khoảng cách giữa các ô (px)

// Interval rơi tự nhiên mỗi level (ms). Index 0 không dùng, level 1..15.
var T_DROP_INTERVALS = [
    0,
    800, 720, 630, 530, 430,
    340, 260, 190, 130,  90,
     70,  55,  45,  37,  30
];
var T_MAX_LEVEL       = 15;
var T_LINES_PER_LEVEL = 10;

// Điểm xoá hàng bình thường (nhân với level hiện tại)
// Nguồn: Tetris Guideline 2009 — giữ nguyên để người chơi quen nhận ra con số.
var T_LINE_SCORES = [0, 100, 300, 500, 800];

// Điểm xoá hàng kèm T-spin (nhân với level)
// T-spin 1/2/3 hàng = 800/1200/1600 × level, xứng đáng hơn nhiều so với single/double/triple
// vì T-spin đòi hỏi kỹ thuật xoay vào khe hẹp có chủ đích.
var T_TSPIN_SCORES = [0, 800, 1200, 1600];

// T-spin không xoá hàng vẫn tặng điểm — phần thưởng cho kỹ năng định vị
var T_TSPIN_ZERO_SCORE = 400;

// Back-to-Back: chuỗi Tetris/T-spin liên tiếp thưởng thêm 50% điểm line.
// B2B bị phá khi xoá 1/2/3 hàng không phải T-spin.
var T_BTB_BONUS = 0.5;

// DAS (Delayed Auto Shift) — giữ phím trái/phải
var T_DAS_DELAY  = 10;  // frame trước khi lặp bắt đầu
var T_DAS_REPEAT = 3;   // frame giữa hai lần lặp

// Lock delay: số frame mảnh được phép ngồi trên bề mặt trước khi khoá
var T_LOCK_DELAY       = 30;
var T_CLEAR_ANIM_TICKS = 20;  // frame chớp hàng vừa xoá
var T_LEVEL_UP_TICKS   = 90;  // frame hiện banner "LEVEL UP!"
var T_CLEAR_TYPE_TICKS = 100; // frame hiện "TETRIS!" / "T-SPIN DOUBLE!" v.v.

// Popup điểm nổi (float up and fade)
var T_POPUP_LIFE   = 1.2;  // giây
var T_POPUP_SPEED  = 38;   // px/giây
var T_POPUP_COUNT  = 6;    // số slot trong pool

// Particles (hạt nổ khi xoá hàng)
var T_PART_SPD    = 3.0;   // tốc độ ban đầu tối đa (px/frame)
var T_PART_LIFE   = 45;    // frame sống
var T_PART_BASE   = 4;     // hạt/hàng cho single/double/triple
var T_PART_SPEC   = 7;     // hạt/hàng cho Tetris và T-spin
var T_PART_GRAV   = 0.07;  // trọng lực (vy -= grav mỗi frame)
var T_PART_DRAG   = 0.96;  // cản không khí (vx *= drag mỗi frame)
var T_PART_RADIUS = 2.8;   // bán kính vẽ (px)

// localStorage
var T_LS_BEST = 'tetris_best_score';

// Vị trí panel trái — offset tính từ this._bY (toạ độ canvas, y xuống từ trên)
// Mỗi section ~66px để panel không bị chật.
var T_PNL_W         = 88;
var T_PNL_SCR_TITLE = 6;
var T_PNL_SCR_VAL   = 28;
var T_PNL_SEP1      = 62;
var T_PNL_LNS_TITLE = 68;
var T_PNL_LNS_VAL   = 90;
var T_PNL_SEP2      = 124;
var T_PNL_LVL_TITLE = 130;
var T_PNL_LVL_VAL   = 152;
var T_PNL_SEP3      = 186;
var T_PNL_HLD_TITLE = 192;
var T_PNL_HLD_PREV  = 214;  // preview hold bắt đầu tại đây
var T_PNL_SEP4      = 298;
var T_PNL_BST_TITLE = 304;
var T_PNL_BST_VAL   = 326;

// Màu chớp dùng chung cho banner (level-up và clear-type)
var T_FLASH_COLORS = [
    cc.color(255, 230,   0),
    cc.color(255, 100,   0),
    cc.color(  0, 255, 180),
    cc.color(  0, 180, 255),
    cc.color(255,   0, 200),
    cc.color(255, 255, 255)
];

// Màu theo loại clear — dùng khi khởi tạo _clearTypeColor
var T_COLOR_TETRIS   = cc.color(100, 220, 255);   // xanh dương sáng
var T_COLOR_TSPIN    = cc.color(200, 120, 255);   // tím
var T_COLOR_TRIPLE   = cc.color( 80, 255, 130);   // xanh lá
var T_COLOR_DOUBLE   = cc.color(255, 200,  80);   // vàng
var T_COLOR_SINGLE   = cc.color(200, 200, 200);   // xám
var T_COLOR_BTB      = cc.color(255, 200,   0);   // vàng cam

// Tetromino definitions (SRS spawn orientations)
// Mỗi shape = array [col, row] offset tính từ pivot (px, py)
var T_PIECES = {
    I: {
        color: cc.color(0, 240, 240),
        shapes: [
            [[0,1],[1,1],[2,1],[3,1]],
            [[2,0],[2,1],[2,2],[2,3]],
            [[0,2],[1,2],[2,2],[3,2]],
            [[1,0],[1,1],[1,2],[1,3]]
        ]
    },
    O: {
        color: cc.color(240, 240, 0),
        shapes: [
            [[1,0],[2,0],[1,1],[2,1]],
            [[1,0],[2,0],[1,1],[2,1]],
            [[1,0],[2,0],[1,1],[2,1]],
            [[1,0],[2,0],[1,1],[2,1]]
        ]
    },
    T: {
        color: cc.color(160, 0, 240),
        shapes: [
            [[1,0],[0,1],[1,1],[2,1]],
            [[1,0],[1,1],[2,1],[1,2]],
            [[0,1],[1,1],[2,1],[1,2]],
            [[1,0],[0,1],[1,1],[1,2]]
        ]
    },
    S: {
        color: cc.color(0, 240, 0),
        shapes: [
            [[1,0],[2,0],[0,1],[1,1]],
            [[1,0],[1,1],[2,1],[2,2]],
            [[1,1],[2,1],[0,2],[1,2]],
            [[0,0],[0,1],[1,1],[1,2]]
        ]
    },
    Z: {
        color: cc.color(240, 0, 0),
        shapes: [
            [[0,0],[1,0],[1,1],[2,1]],
            [[2,0],[1,1],[2,1],[1,2]],
            [[0,1],[1,1],[1,2],[2,2]],
            [[1,0],[0,1],[1,1],[0,2]]
        ]
    },
    J: {
        color: cc.color(0, 0, 240),
        shapes: [
            [[0,0],[0,1],[1,1],[2,1]],
            [[1,0],[2,0],[1,1],[1,2]],
            [[0,1],[1,1],[2,1],[2,2]],
            [[1,0],[1,1],[0,2],[1,2]]
        ]
    },
    L: {
        color: cc.color(240, 160, 0),
        shapes: [
            [[2,0],[0,1],[1,1],[2,1]],
            [[1,0],[1,1],[1,2],[2,2]],
            [[0,1],[1,1],[2,1],[0,2]],
            [[0,0],[1,0],[1,1],[1,2]]
        ]
    }
};

var T_PIECE_KEYS = ['I','O','T','S','Z','J','L'];

// SRS wall kick tables
var T_KICKS_JLSTZ = [
    [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
    [[0,0],[1,0],[1,-1],[0,2],[1,2]],
    [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
    [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]]
];
var T_KICKS_I = [
    [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
    [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
    [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
    [[0,0],[1,0],[-2,0],[1,-2],[-2,1]]
];

// ─────────────────────────────────────────────────────────────
//  GAME LAYER
// ─────────────────────────────────────────────────────────────
var TetrisGameLayer = cc.Layer.extend({

    // ── màn hình ──
    _W: 0, _H: 0,

    // ── renderer ──
    _dn: null,

    // ── labels panel trái (section headers tĩnh) ──
    _lblScrTitle:  null,
    _lblLnsTitle:  null,
    _lblLvlTitle:  null,
    _lblHoldTitle: null,
    _lblBstTitle:  null,

    // ── labels panel trái (giá trị động) ──
    _lblScore:   null,
    _lblLines:   null,
    _lblLevel:   null,
    _lblBestVal: null,

    // ── label panel phải ──
    _lblNextTitle: null,

    // ── overlay labels ──
    _lblLevelUp:    null,
    _lblClearType:  null,   // "TETRIS!" / "T-SPIN DOUBLE!" / "B2B TETRIS!" v.v.
    _lblGameOver:   null,
    _lblFinalScore: null,
    _lblRestart:    null,

    // ── popup pool (điểm nổi) — theo mẫu Game2048 ──
    _popups:    null,   // [{node: ccui.Text, life: float, x, y}]
    _popupNext: 0,

    // ── particles ──
    _particles: null,  // [{x,y,vx,vy,tick,cr,cg,cb}]

    // ── board layout ──
    _bX: 0, _bY: 0,

    // ── game state ──
    _board:     null,
    _gameState: '',

    // ── current piece ──
    _piece:      null,
    _pieceColor: null,

    // ── hold ──
    _holdKey:    null,
    _holdLocked: false,

    // ── bag / next queue ──
    _bag:      null,
    _nextKeys: null,

    // ── timing ──
    _animTick:    0,
    _dropAccum:   0,
    _dropInterval: 800,

    // ── scoring ──
    _score:     0,
    _lines:     0,
    _level:     1,
    _combo:     0,
    _btbActive: false,    // back-to-back chain đang hoạt động
    _bestScore: 0,        // điểm cao nhất từ localStorage

    // ── T-spin detection ──
    // Chỉ đánh dấu true khi _rotatePiece thành công.
    // Reset bất cứ khi nào người chơi di chuyển ngang hoặc hard drop.
    // Gravity không reset cờ này (quy tắc Guideline).
    _lastWasRotation: false,

    // ── level-up / clear-type banners ──
    _levelUpTick:    0,
    _clearTypeTick:  0,
    _clearTypeColor: null,  // màu cơ sở của banner clear-type

    // ── lock delay ──
    _lockTick: 0,

    // ── DAS ──
    _dasDir:   0,
    _dasTick:  0,
    _softDrop: false,

    // Người chơi đã rời layer này. Xem onExit và callback ở _restartFromGameOver.
    _leaving: false,

    // ── touch ──
    _activeTouches: null,
    _touchActions:  null,

    // ── line clear animation ──
    _clearAnim: null,  // {rows, tick, maxTick, tspin}

    // ─────────────────────────────────────────────────────────
    ctor: function () { this._super(); this.init(); },

    init: function () {
        this._super();
        this._W = cc.director.getWinSize().width;
        this._H = cc.director.getWinSize().height;

        var boardW = T_COLS * T_CELL;
        var boardH = T_ROWS * T_CELL;
        // Board hơi lệch trái để nhường chỗ cho panel phải
        this._bX = Math.floor((this._W - boardW) / 2) - 40;
        this._bY = Math.floor((this._H - boardH) / 2);

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);

        var bg = new cc.LayerColor(cc.color(18, 18, 30, 255), this._W, this._H);
        this.addChild(bg, 0);

        this._createLabels();

        var self = this;
        var kl = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed:  function (key) { self._onKeyDown(key); },
            onKeyReleased: function (key) { self._onKeyUp(key);   }
        });
        cc.eventManager.addListener(kl, this);

        this._activeTouches = {};
        this._touchActions  = {};
        var tl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan:     function (ts) { self._touchBegan(ts);  },
            onTouchesMoved:     function (ts) { self._touchMoved(ts);  },
            onTouchesEnded:     function (ts) { self._touchEnded(ts);  },
            onTouchesCancelled: function (ts) { self._touchEnded(ts);  }
        });
        cc.eventManager.addListener(tl, this);

        TetrisSound.init();
        this._initGame();
        this.scheduleUpdate();
        _addBackButton(this);
        return true;
    },

    /**
     * Cắm cờ cho callback quảng cáo của _restartFromGameOver biết layer đã chết.
     *
     * Các game casual khác cắm cờ này ở đầu hàm thoát về sảnh của chúng
     * (TwoCars._toLobby chẳng hạn). Tetris KHÔNG có sảnh riêng: nút "< BACK" gọi
     * _addBackButton mà không truyền onBack, nên nó đi qua _showExitPopup rồi ra
     * thẳng danh sách game — trong file này không có hàm thoát nào để cắm vào.
     * onExit là chỗ duy nhất chắc chắn chạy cho MỌI đường rời layer.
     */
    onExit: function () {
        this._leaving = true;
        this._super();
    },

    // ─────────────────────────────────────────────────────────
    //  LABEL CREATION
    // ─────────────────────────────────────────────────────────
    _createLabels: function () {
        var W  = this._W;
        var H  = this._H;
        var bY = this._bY;

        // Panel trái: center x
        var panelLeft = this._bX - T_PNL_W - 10;   // left edge canvas x
        var panelCX   = panelLeft + T_PNL_W / 2;   // center canvas x

        // ── Section header labels (tĩnh — không thay đổi) ──
        var dimC = cc.color(180, 180, 200);
        this._lblScrTitle  = this._makeLabel('SCORE', 13, dimC);
        this._lblLnsTitle  = this._makeLabel('LINES', 13, dimC);
        this._lblLvlTitle  = this._makeLabel('LEVEL', 13, dimC);
        this._lblHoldTitle = this._makeLabel('HOLD',  13, dimC);
        this._lblBstTitle  = this._makeLabel('BEST',  13, dimC);

        this._posLabel(this._lblScrTitle,  panelCX, bY + T_PNL_SCR_TITLE);
        this._posLabel(this._lblLnsTitle,  panelCX, bY + T_PNL_LNS_TITLE);
        this._posLabel(this._lblLvlTitle,  panelCX, bY + T_PNL_LVL_TITLE);
        this._posLabel(this._lblHoldTitle, panelCX, bY + T_PNL_HLD_TITLE);
        this._posLabel(this._lblBstTitle,  panelCX, bY + T_PNL_BST_TITLE);

        // ── Value labels (động) ──
        this._lblScore   = this._makeLabel('0', 20, cc.color(255, 255, 100));
        this._lblLines   = this._makeLabel('0', 20, cc.color(180, 255, 180));
        this._lblLevel   = this._makeLabel('1', 20, cc.color(255, 180,  80));
        this._lblBestVal = this._makeLabel('0', 18, cc.color(255, 220, 100));

        this._posLabel(this._lblScore,   panelCX, bY + T_PNL_SCR_VAL);
        this._posLabel(this._lblLines,   panelCX, bY + T_PNL_LNS_VAL);
        this._posLabel(this._lblLevel,   panelCX, bY + T_PNL_LVL_VAL);
        this._posLabel(this._lblBestVal, panelCX, bY + T_PNL_BST_VAL);

        // ── Panel phải: NEXT ──
        var nextCX = this._bX + T_COLS * T_CELL + 10 + 45;
        this._lblNextTitle = this._makeLabel('NEXT', 13, dimC);
        this._posLabel(this._lblNextTitle, nextCX, bY + 6);

        // ── Center-board overlay: LEVEL UP! ──
        // Vị trí ở phần trên board để không che CLEAR TYPE ở giữa
        var boardCX = this._bX + T_COLS * T_CELL / 2;
        this._lblLevelUp = this._makeLabel('LEVEL UP!', 30, cc.color(255, 230, 0));
        this._posLabel(this._lblLevelUp, boardCX, bY + T_ROWS * T_CELL / 2 - 40);
        this._lblLevelUp.setVisible(false);

        // ── Center-board overlay: clear type ("TETRIS!", "T-SPIN DOUBLE!" v.v.) ──
        // Ở giữa board — chỗ người chơi đang nhìn nhất
        this._lblClearType = this._makeLabel('', 24, cc.color(255, 230, 80));
        this._posLabel(this._lblClearType, boardCX, bY + T_ROWS * T_CELL / 2 + 20);
        this._lblClearType.setVisible(false);
        this._clearTypeColor = cc.color(255, 230, 80);

        // ── Game over overlay ──
        this._lblGameOver = this._makeLabel('GAME OVER', 42, cc.color(255, 60, 60));
        this._posLabel(this._lblGameOver, W / 2, H / 2 - bY - 20);
        this._lblGameOver.setVisible(false);

        this._lblFinalScore = this._makeLabel('', 22, cc.color(255, 255, 255));
        this._posLabel(this._lblFinalScore, W / 2, H / 2 - bY + 30);
        this._lblFinalScore.setVisible(false);

        this._lblRestart = this._makeLabel('Tap or ENTER to Restart', 17, cc.color(200, 200, 255));
        this._posLabel(this._lblRestart, W / 2, H / 2 - bY + 70);
        this._lblRestart.setVisible(false);

        // ── Popup pool (floating score text) ──
        // Pool kích thước cố định để tránh tạo/hủy node động trong update loop.
        // Dùng vòng tròn: _popupNext trỏ slot tiếp theo (có thể ghi đè nếu pool đầy).
        this._popups    = [];
        this._popupNext = 0;
        for (var i = 0; i < T_POPUP_COUNT; i++) {
            var pl = new ccui.Text('', res.FONT_GAME, 20);
            pl.setAnchorPoint(cc.p(0.5, 0.5));
            pl.setVisible(false);
            this.addChild(pl, 12);
            this._popups.push({ node: pl, life: 0, x: 0, y: 0 });
        }
    },

    _makeLabel: function (text, size, color) {
        var lbl = new ccui.Text(text, res.FONT_GAME, size);
        lbl.setColor(color);
        lbl.setAnchorPoint(cc.p(0.5, 0.5));
        this.addChild(lbl, 10);
        return lbl;
    },

    // Đặt label theo toạ độ canvas (top-left, y xuống từ trên)
    _posLabel: function (lbl, cx, canvasY) {
        lbl.setPosition(cx, this._H - canvasY);
    },

    // ─────────────────────────────────────────────────────────
    //  COORDINATE HELPERS (canvas-style: top-left, y-down)
    // ─────────────────────────────────────────────────────────
    // Chuyển canvas y (top-down) sang Cocos y (bottom-up)
    _cy: function (canvasY, h) {
        return this._H - canvasY - (h || 0);
    },

    // Filled rect tại vị trí canvas
    _fr: function (x, y, w, h, color) {
        this._dn.drawSolidRect(
            cc.p(x,     this._cy(y, h)),
            cc.p(x + w, this._cy(y, h) + h),
            color
        );
    },

    // Stroke rect (4 edges) tại vị trí canvas
    _sr: function (x, y, w, h, color, lw) {
        var t = lw || 1;
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x,         cy + h - t), cc.p(x + w,     cy + h),     color);
        this._dn.drawSolidRect(cc.p(x,         cy),         cc.p(x + w,     cy + t),     color);
        this._dn.drawSolidRect(cc.p(x,         cy),         cc.p(x + t,     cy + h),     color);
        this._dn.drawSolidRect(cc.p(x + w - t, cy),         cc.p(x + w,     cy + h),     color);
    },

    // ─────────────────────────────────────────────────────────
    //  GAME INITIALISATION
    // ─────────────────────────────────────────────────────────
    _initGame: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._board = [];
        for (var r = 0; r < T_ROWS; r++) {
            this._board[r] = [];
            for (var c = 0; c < T_COLS; c++)
                this._board[r][c] = null;
        }

        this._score        = 0;
        this._lines        = 0;
        this._level        = 1;
        this._combo        = 0;
        this._btbActive    = false;
        this._dropAccum    = 0;
        this._dropInterval = T_DROP_INTERVALS[1];
        this._animTick     = 0;
        this._lockTick     = 0;
        this._levelUpTick  = 0;
        this._clearTypeTick = 0;
        this._clearAnim    = null;
        this._holdKey      = null;
        this._holdLocked   = false;
        this._dasDir       = 0;
        this._dasTick      = 0;
        this._softDrop     = false;
        this._lastWasRotation = false;
        this._particles    = [];
        this._activeTouches = {};
        this._touchActions  = {};

        // Đọc best score từ localStorage (lần đầu vào game)
        this._loadBest();

        this._bag      = [];
        this._nextKeys = [];
        this._nextKeys.push(this._drawPiece());
        this._nextKeys.push(this._drawPiece());
        this._nextKeys.push(this._drawPiece());

        this._gameState = 'playing';
        this._spawnPiece();

        this._lblGameOver.setVisible(false);
        this._lblFinalScore.setVisible(false);
        this._lblRestart.setVisible(false);
        this._lblLevelUp.setVisible(false);
        this._lblClearType.setVisible(false);

        this._updateUI();
    },

    // ─────────────────────────────────────────────────────────
    //  BEST SCORE (localStorage)
    // ─────────────────────────────────────────────────────────
    _loadBest: function () {
        try {
            var v = cc.sys.localStorage.getItem(T_LS_BEST);
            this._bestScore = v ? parseInt(v, 10) || 0 : 0;
        } catch (e) {
            this._bestScore = 0;
        }
        this._lblBestVal.setString('' + this._bestScore);
    },

    // ─────────────────────────────────────────────────────────
    //  BAG / PIECE GENERATION  (7-bag randomizer)
    // ─────────────────────────────────────────────────────────
    _drawPiece: function () {
        if (this._bag.length === 0) this._refillBag();
        return this._bag.pop();
    },

    _refillBag: function () {
        // Fisher-Yates shuffle trên bản sao của T_PIECE_KEYS
        var keys = T_PIECE_KEYS.slice();
        for (var i = keys.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = keys[i]; keys[i] = keys[j]; keys[j] = tmp;
        }
        this._bag = keys;
    },

    // ─────────────────────────────────────────────────────────
    //  SPAWN
    // ─────────────────────────────────────────────────────────
    _spawnPiece: function () {
        var key = this._nextKeys.shift();
        this._nextKeys.push(this._drawPiece());

        this._piece = { key: key, rot: 0, x: 3, y: 0 };
        this._pieceColor  = T_PIECES[key].color;
        this._holdLocked  = false;
        this._lockTick    = 0;
        this._lastWasRotation = false;  // mảnh mới = reset T-spin tracker

        if (!this._canPlace(this._piece.x, this._piece.y, this._piece.rot, key))
            this._triggerGameOver();
    },

    // ─────────────────────────────────────────────────────────
    //  COLLISION
    // ─────────────────────────────────────────────────────────
    _getCells: function (px, py, rot, key) {
        var shape = T_PIECES[key].shapes[rot];
        var cells = [];
        for (var i = 0; i < shape.length; i++)
            cells.push({ c: px + shape[i][0], r: py + shape[i][1] });
        return cells;
    },

    _canPlace: function (px, py, rot, key) {
        var cells = this._getCells(px, py, rot, key);
        for (var i = 0; i < cells.length; i++) {
            var c = cells[i].c, r = cells[i].r;
            if (c < 0 || c >= T_COLS)  return false;
            if (r >= T_ROWS)           return false;
            if (r < 0)                 continue;  // trên sân = ok
            if (this._board[r][c])     return false;
        }
        return true;
    },

    // ─────────────────────────────────────────────────────────
    //  T-SPIN DETECTION
    //
    //  Quy tắc 3 góc (3-corner rule): T-spin được công nhận khi mảnh T vừa
    //  xoay xong và ít nhất 3 trong 4 góc của hộp 3×3 xung quanh mảnh bị
    //  chiếm (bởi ô trên bảng hoặc biên sân).
    //
    //  Lý do dùng 3-corner thay vì các biến thể phức tạp hơn: đủ chính xác để
    //  thưởng đúng những cú xoay có chủ đích vào khe hẹp, đơn giản để test,
    //  và không cần phân biệt "T-spin mini" (loại bỏ phức tạp không cần thiết).
    // ─────────────────────────────────────────────────────────
    _isTSpin: function () {
        if (!this._piece || this._piece.key !== 'T') return false;
        if (!this._lastWasRotation)                  return false;

        var px = this._piece.x;
        var py = this._piece.y;

        // Bốn góc của hộp 3×3. Mảnh T luôn vừa trong hộp này ở mọi góc xoay.
        var corners = [
            { c: px,     r: py     },   // TL
            { c: px + 2, r: py     },   // TR
            { c: px,     r: py + 2 },   // BL
            { c: px + 2, r: py + 2 }    // BR
        ];

        var filled = 0;
        for (var i = 0; i < 4; i++) {
            var c = corners[i].c, r = corners[i].r;
            if (c < 0 || c >= T_COLS || r < 0 || r >= T_ROWS)
                filled++;
            else if (this._board[r] && this._board[r][c])
                filled++;
        }

        return filled >= 3;
    },

    // ─────────────────────────────────────────────────────────
    //  ROTATION (SRS với wall kicks)
    // ─────────────────────────────────────────────────────────
    _rotatePiece: function (dir) {
        if (!this._piece || this._gameState !== 'playing') return;
        var p       = this._piece;
        var newRot  = (p.rot + dir + 4) % 4;
        var key     = p.key;
        var kicks   = (key === 'I') ? T_KICKS_I : T_KICKS_JLSTZ;
        var kickIdx = (dir === 1) ? p.rot : newRot;
        var table   = kicks[kickIdx % 4];

        for (var k = 0; k < table.length; k++) {
            var dx = table[k][0];
            var dy = table[k][1];
            if (dir === -1) { dx = -dx; dy = -dy; }
            if (this._canPlace(p.x + dx, p.y - dy, newRot, key)) {
                p.x  += dx;
                p.y  -= dy;
                p.rot = newRot;
                this._lockTick = 0;
                this._lastWasRotation = true;   // T-spin cần biết hành động cuối
                TetrisSound.rotate();
                return;
            }
        }
        // Tất cả kick đều thất bại — xoay bị chặn
    },

    // ─────────────────────────────────────────────────────────
    //  MOVEMENT
    // ─────────────────────────────────────────────────────────
    _movePiece: function (dx) {
        if (!this._piece || this._gameState !== 'playing') return;
        if (this._canPlace(this._piece.x + dx, this._piece.y, this._piece.rot, this._piece.key)) {
            this._piece.x += dx;
            this._lockTick = 0;
            this._lastWasRotation = false;  // di chuyển ngang phá T-spin
            TetrisSound.move();
        }
    },

    _softDropStep: function () {
        if (!this._piece) return;
        if (this._canPlace(this._piece.x, this._piece.y + 1, this._piece.rot, this._piece.key)) {
            this._piece.y++;
            this._score++;
            this._lockTick = 0;
            // Soft drop không reset _lastWasRotation (quy tắc Guideline)
        }
    },

    _hardDrop: function () {
        if (!this._piece || this._gameState !== 'playing') return;
        var dropped = 0;
        while (this._canPlace(this._piece.x, this._piece.y + 1, this._piece.rot, this._piece.key)) {
            this._piece.y++;
            dropped++;
        }
        this._score += dropped * 2;
        this._lastWasRotation = false;  // hard drop phá T-spin
        TetrisSound.drop();
        this._lockPiece();
    },

    // ─────────────────────────────────────────────────────────
    //  GHOST PIECE
    // ─────────────────────────────────────────────────────────
    _getGhostY: function () {
        if (!this._piece) return 0;
        var p  = this._piece;
        var gy = p.y;
        while (this._canPlace(p.x, gy + 1, p.rot, p.key)) gy++;
        return gy;
    },

    // ─────────────────────────────────────────────────────────
    //  HOLD
    // ─────────────────────────────────────────────────────────
    _holdPiece: function () {
        if (!this._piece || this._holdLocked || this._gameState !== 'playing') return;
        var key = this._piece.key;
        if (this._holdKey === null) {
            this._holdKey = key;
            this._spawnPiece();
        } else {
            var tmp           = this._holdKey;
            this._holdKey     = key;
            this._piece       = { key: tmp, rot: 0, x: 3, y: 0 };
            this._pieceColor  = T_PIECES[tmp].color;
            this._lockTick    = 0;
        }
        this._holdLocked     = true;
        this._lastWasRotation = false;
        TetrisSound.hold();
    },

    // ─────────────────────────────────────────────────────────
    //  LOCK PIECE
    // ─────────────────────────────────────────────────────────
    _lockPiece: function () {
        if (!this._piece) return;
        var p     = this._piece;
        var cells = this._getCells(p.x, p.y, p.rot, p.key);

        for (var i = 0; i < cells.length; i++) {
            var c = cells[i].c, r = cells[i].r;
            if (r >= 0 && r < T_ROWS && c >= 0 && c < T_COLS)
                this._board[r][c] = T_PIECES[p.key].color;
        }

        // Phát hiện T-spin TRƯỚC khi xoá tham chiếu mảnh
        var tspin = this._isTSpin();

        this._piece = null;

        var fullRows = [];
        for (var rr = 0; rr < T_ROWS; rr++) {
            var full = true;
            for (var cc2 = 0; cc2 < T_COLS; cc2++) {
                if (!this._board[rr][cc2]) { full = false; break; }
            }
            if (full) fullRows.push(rr);
        }

        if (fullRows.length > 0) {
            // Lưu cờ tspin vào clearAnim để _clearLines lấy sau khi animation xong
            this._clearAnim = { rows: fullRows, tick: 0, maxTick: T_CLEAR_ANIM_TICKS, tspin: tspin };
        } else {
            // T-spin không xoá hàng — vẫn tặng điểm bonus
            if (tspin) {
                var noLineScore = T_TSPIN_ZERO_SCORE * this._level;
                this._score += noLineScore;
                this._popup(
                    this._bX + T_COLS * T_CELL - 10,
                    this._H - (this._bY + p.y * T_CELL),
                    'T-SPIN +' + noLineScore,
                    T_COLOR_TSPIN
                );
                TetrisSound.tspin();
            }
            this._combo = 0;
            this._lastWasRotation = false;
            this._updateUI();
            this._spawnPiece();
        }
    },

    // ─────────────────────────────────────────────────────────
    //  CLEAR LINES
    // ─────────────────────────────────────────────────────────
    _clearLines: function (rows, tspin) {
        var count = rows.length;

        // Spawn particles TRƯỚC KHI xoá hàng — để đọc màu ô từ board
        this._spawnParticles(rows, tspin || count === 4);

        // Xoá hàng đầy (descending để index không bị lệch)
        rows.sort(function (a, b) { return b - a; });
        for (var i = 0; i < rows.length; i++) {
            this._board.splice(rows[i], 1);
            var emptyRow = [];
            for (var c = 0; c < T_COLS; c++) emptyRow[c] = null;
            this._board.unshift(emptyRow);
        }

        // ── Tính điểm ──
        var lineScore;
        var isSpecial = false;  // Tetris hoặc T-spin = đủ điều kiện B2B

        if (tspin) {
            lineScore = T_TSPIN_SCORES[count] || 0;
            isSpecial = count > 0;
        } else {
            lineScore = T_LINE_SCORES[count] || 0;
            isSpecial = count === 4;  // Tetris
        }

        // B2B bonus: +50% điểm line nếu chuỗi special chưa bị phá
        var btbBonus = 0;
        if (isSpecial && this._btbActive && count > 0) {
            btbBonus = Math.floor(lineScore * T_BTB_BONUS);
        }

        // Combo bonus
        this._combo++;
        var comboBonus = (this._combo > 1) ? 50 * (this._combo - 1) * this._level : 0;

        var earned = (lineScore + btbBonus) * this._level + comboBonus;
        this._score += earned;
        this._lines += count;

        // Cập nhật trạng thái B2B
        if (isSpecial) {
            this._btbActive = true;
        } else if (count > 0) {
            // single/double/triple (không T-spin) phá chuỗi B2B
            this._btbActive = false;
        }
        // count=0 không xảy ra ở đây (lockPiece đã xử lý riêng)

        // ── Xác định chuỗi text clear-type ──
        var typeStr   = '';
        var typeColor = T_COLOR_SINGLE;

        if (tspin) {
            var tnames = ['T-SPIN', 'T-SPIN SINGLE', 'T-SPIN DOUBLE', 'T-SPIN TRIPLE'];
            typeStr   = tnames[Math.min(count, 3)] || 'T-SPIN';
            typeColor = T_COLOR_TSPIN;
        } else {
            var cnames = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS!'];
            typeStr   = cnames[Math.min(count, 4)] || '';
            if      (count === 4) typeColor = T_COLOR_TETRIS;
            else if (count === 3) typeColor = T_COLOR_TRIPLE;
            else if (count === 2) typeColor = T_COLOR_DOUBLE;
        }

        // B2B tiền tố — ghi rõ để người chơi biết chuỗi đang hoạt động
        if (btbBonus > 0 && typeStr) {
            typeStr   = 'B2B ' + typeStr;
            typeColor = T_COLOR_BTB;
        }

        if (typeStr) {
            this._clearTypeStr   = typeStr;
            this._clearTypeColor = typeColor;
            this._clearTypeTick  = T_CLEAR_TYPE_TICKS;
            this._lblClearType.setString(typeStr);
            this._lblClearType.setColor(typeColor);
            this._lblClearType.setOpacity(255);
            this._lblClearType.setVisible(true);
        }

        // ── Popup điểm nổi ──
        if (earned > 0) {
            var popText = '+' + earned;
            if (this._combo > 1) popText += '  x' + this._combo;
            var row0   = rows[rows.length - 1];  // hàng trên cùng (đã sort desc, nên index cuối)
            var popX   = this._bX + T_COLS * T_CELL + 5;  // bên phải board
            var popY   = this._H - (this._bY + row0 * T_CELL);
            this._popup(popX, popY, popText, typeColor);
        }

        // ── Âm thanh ──
        if (tspin)          TetrisSound.tspin();
        else if (count >= 4) TetrisSound.clear4();
        else if (count === 3) TetrisSound.clear3();
        else if (count === 2) TetrisSound.clear2();
        else                  TetrisSound.clear1();

        // ── Lên level ──
        var newLevel = Math.min(Math.floor(this._lines / T_LINES_PER_LEVEL) + 1, T_MAX_LEVEL);
        if (newLevel > this._level) {
            this._level        = newLevel;
            this._dropInterval = T_DROP_INTERVALS[this._level];
            this._levelUpTick  = T_LEVEL_UP_TICKS;
            TetrisSound.levelup();
        }

        this._updateUI();
        this._spawnPiece();
    },

    // ─────────────────────────────────────────────────────────
    //  GAME OVER
    // ─────────────────────────────────────────────────────────
    /**
     * Chồng gạch chạm nóc. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * KHÔNG còn quảng cáo chèn ở nhịp này. Trước đây chỗ này gọi CasualAds.gameOver,
     * mà nhánh "không hồi sinh" của nó rơi thẳng vào roundEnded — nên vừa chạm nóc,
     * hoặc vừa bấm GIVE UP trên popup, là quảng cáo bật lên NGAY, che mất bảng điểm
     * cuối ván đúng lúc người chơi đang chờ xem mình được bao nhiêu điểm, bao nhiêu
     * hàng. Tệ hơn cái khó chịu đó: van giãn cách bên Java (minAdIntervalSeconds,
     * đang là 60) đóng dấu mốc thời gian ngay cú chiếu ĐẦU TIÊN, nên cú ở giây vừa
     * thua ăn luôn suất của cú chạm chơi lại — tức chỗ mình CỐ Ý đặt quảng cáo, nhịp
     * chuyển tự nhiên và là chỗ duy nhất người chơi đang chờ sẵn, thì lần nào cũng bị
     * chặn. Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _restartFromGameOver.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào cùng một cửa, bỏ việc
     * sau mà giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trong của nó. KHÔNG
     * chép phần đếm suất hồi sinh và canh giờ chờ quảng cáo sang đây; vẫn để
     * CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất của ván này, hoặc kho rewarded đang trống,
     * thì đừng bày popup ra — bấm WATCH sẽ không có gì chiếu.
     *
     * 'waitrevive' không khớp nhánh nào: mọi thao tác đều rào bằng
     * `_gameState !== 'playing'`, còn cú chạm chơi lại chỉ nhận 'gameover'. Tên cũ của
     * state này là 'waitad', đổi vì từ nay nhánh từ chối hồi sinh không chiếu quảng
     * cáo nào nữa, để 'waitad' thì sáu tháng sau đọc lại là hiểu ngược.
     */
    _triggerGameOver: function () {
        var self = this;
        this._gameState = 'waitrevive';
        this._piece     = null;

        var onEnd = function () { self._endGame(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () {
                    CasualAds._playRevive(function () { self._revive(); }, onEnd);
                },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: xoá sạch NỬA TRÊN bàn cờ, giữ nguyên điểm và số hàng.
     *
     * Xoá từ trên xuống chứ không phải từ dưới lên: cái giết người chơi là chồng
     * gạch cao chạm chỗ sinh khối, mà chỗ sinh khối nằm ở đỉnh. Dọn mấy hàng đáy
     * thì đỉnh vẫn kín, khối mới vẫn không có chỗ ra.
     */
    _revive: function () {
        var half = Math.floor(T_ROWS / 2);
        for (var r = 0; r < half; r++) {
            for (var c = 0; c < T_COLS; c++) this._board[r][c] = null;
        }

        this._gameState  = 'playing';
        this._holdLocked = false;
        this._spawnPiece();
    },

    _endGame: function () {
        this._gameState = 'gameover';
        TetrisSound.gameover();

        this._lblGameOver.setVisible(true);
        this._lblFinalScore.setString('Score: ' + this._score + '   Lines: ' + this._lines);
        this._lblFinalScore.setVisible(true);
        this._lblRestart.setVisible(true);
    },

    _restart: function () {
        this._initGame();
    },

    /**
     * Cú chạm (hoặc Enter) chủ động để chơi lại ở bảng kết thúc: xin một quảng cáo
     * chèn TRƯỚC, ván mới dựng trong callback. Đây là cú chiếu DUY NHẤT của cả ván —
     * lý do vì sao nó nằm ở đây chứ không ở giây vừa thua thì xem _triggerGameOver.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * ROUNDS_PER_AD dùng chung cho cả bộ game casual. Gọi thẳng showThen là Tetris tự
     * tách ra khỏi nhịp đó, và lần sau muốn chỉnh mật độ quảng cáo phải đi sửa từng
     * game một thay vì sửa một con số ở CasualAds.
     *
     * Đổi state NGAY dòng đầu: quảng cáo chèn mất một hai nhịp mới phủ được màn hình,
     * trong quãng đó người chơi còn chạm thêm được mấy nhát nữa. 'waitretry' không
     * khớp nhánh nào trong _touchBegan/_onKeyDown nên bảng kết thúc đứng yên; không
     * đổi state thì mỗi nhát chạm là một lần xin quảng cáo chồng lên nhau.
     *
     * Phải là state RIÊNG chứ không dùng lại 'waitrevive': vòng draw vẫn phải vẽ lớp
     * phủ tối của bảng kết thúc suốt quãng chờ này (không thì bàn cờ sáng bật trở lại
     * một hai khung hình rồi mới bị quảng cáo che), còn lúc popup hồi sinh đang mở thì
     * KHÔNG được vẽ — popup đã có lớp phủ riêng, chồng thêm là tối gấp đôi.
     *
     * Hai chốt trong callback: quảng cáo đóng muộn, mà trong quãng nó che màn thì
     * người chơi vẫn có thể đã rời khỏi game. Dựng lại ván trên một layer đã chết là
     * dựng HUD cho một cảnh không còn được vẽ nữa.
     */
    _restartFromGameOver: function () {
        if (this._gameState !== 'gameover') return;
        this._gameState = 'waitretry';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._restart();
        });
    },

    // ─────────────────────────────────────────────────────────
    //  UPDATE UI
    // ─────────────────────────────────────────────────────────
    _updateUI: function () {
        this._lblScore.setString('' + this._score);
        this._lblLines.setString('' + this._lines);
        this._lblLevel.setString('' + this._level);

        // Best score được cập nhật theo thời gian thực (không đợi game over)
        if (this._score > this._bestScore) {
            this._bestScore = this._score;
            this._lblBestVal.setString('' + this._bestScore);
            try {
                cc.sys.localStorage.setItem(T_LS_BEST, '' + this._bestScore);
            } catch (e) {}
        }
    },

    // ─────────────────────────────────────────────────────────
    //  POPUP (điểm nổi — pattern từ Game2048)
    // ─────────────────────────────────────────────────────────
    _popup: function (x, y, text, color) {
        var p = this._popups[this._popupNext];
        this._popupNext = (this._popupNext + 1) % this._popups.length;
        p.x = x; p.y = y; p.life = 1.0;
        p.node.setString(text);
        p.node.setColor(color || cc.color(255, 255, 255));
        p.node.setPosition(x, y);
        p.node.setOpacity(255);
        p.node.setVisible(true);
    },

    _updatePopups: function (dt) {
        for (var i = 0; i < this._popups.length; i++) {
            var p = this._popups[i];
            if (p.life <= 0) continue;
            p.life -= dt / T_POPUP_LIFE;
            if (p.life <= 0) { p.node.setVisible(false); continue; }
            p.y += T_POPUP_SPEED * dt;
            p.node.setPositionY(p.y);
            p.node.setOpacity(Math.floor(255 * Math.min(1, p.life * 1.5)));
        }
    },

    // ─────────────────────────────────────────────────────────
    //  PARTICLES
    // ─────────────────────────────────────────────────────────
    // Gọi TRƯỚC KHI xoá hàng để đọc được màu ô từ board
    _spawnParticles: function (rows, isSpecial) {
        var perRow = isSpecial ? T_PART_SPEC : T_PART_BASE;
        for (var ri = 0; ri < rows.length; ri++) {
            var row   = rows[ri];
            var rowCY = this._H - (this._bY + row * T_CELL + T_CELL / 2);

            for (var j = 0; j < perRow; j++) {
                // Chọn ô ngẫu nhiên trong hàng để lấy màu
                var col       = Math.floor(Math.random() * T_COLS);
                var cellColor = (this._board[row] && this._board[row][col])
                    ? this._board[row][col]
                    : cc.color(220, 220, 255);

                var angle = Math.random() * Math.PI * 2;
                var spd   = (0.4 + Math.random() * 0.6) * T_PART_SPD;

                this._particles.push({
                    x:   this._bX + col * T_CELL + T_CELL / 2,
                    y:   rowCY,
                    vx:  Math.cos(angle) * spd,
                    vy:  Math.sin(angle) * spd + 0.8,  // bias lên trên một chút
                    tick: 0,
                    cr:  cellColor.r,
                    cg:  cellColor.g,
                    cb:  cellColor.b
                });
            }
        }
    },

    // Update + draw particles trong cùng một lần để tránh lặp mảng hai lần
    _updateAndDrawParticles: function () {
        if (!this._particles || !this._particles.length) return;
        var alive = [];
        for (var i = 0; i < this._particles.length; i++) {
            var p = this._particles[i];
            p.tick++;
            if (p.tick >= T_PART_LIFE) continue;

            p.x  += p.vx;
            p.y  += p.vy;
            p.vy -= T_PART_GRAV;
            p.vx *= T_PART_DRAG;

            var frac   = 1 - p.tick / T_PART_LIFE;
            var alpha  = Math.floor(255 * frac);
            var radius = T_PART_RADIUS * Math.max(0.3, frac);

            this._dn.drawDot(
                cc.p(p.x, p.y),
                radius,
                cc.color(p.cr, p.cg, p.cb, alpha)
            );
            alive.push(p);
        }
        this._particles = alive;
    },

    // ─────────────────────────────────────────────────────────
    //  MAIN UPDATE
    // ─────────────────────────────────────────────────────────
    update: function (dt) {
        this._animTick++;
        this._dn.clear();

        // ── Clear animation (chớp hàng vừa xoá) ──
        if (this._clearAnim) {
            this._clearAnim.tick++;
            if (this._clearAnim.tick >= this._clearAnim.maxTick) {
                var rows   = this._clearAnim.rows;
                var tspin2 = this._clearAnim.tspin;
                this._clearAnim = null;
                this._clearLines(rows, tspin2);
            }
            this._drawBackground();
            this._drawBoard(true);
            this._drawPanels();
            return;
        }

        if (this._gameState === 'playing') {
            this._processAutoRepeat();
            this._processGravity(dt);
        }

        // ── Draw ──
        this._drawBackground();
        this._drawBoard(false);
        if (this._gameState === 'playing') {
            this._drawGhost();
            this._drawCurrentPiece();
        }
        this._drawPanels();
        this._drawTouchButtons();

        // ── Juice — particles & popups ──
        this._updateAndDrawParticles();
        this._updatePopups(dt);

        // 'waitretry' vẽ y như 'gameover': người chơi đã chạm chơi lại và đang chờ
        // quảng cáo bật lên, bỏ lớp phủ ra là bàn cờ sáng bật trở lại vài khung hình
        // rồi mới bị quảng cáo che — nhìn như game giật một cái.
        if (this._gameState === 'gameover' || this._gameState === 'waitretry')
            this._drawGameOverOverlay();

        // ── Level-up banner ──
        if (this._levelUpTick > 0) {
            this._levelUpTick--;
            this._lblLevelUp.setVisible(true);
            var luColor = T_FLASH_COLORS[Math.floor(this._animTick / 8) % T_FLASH_COLORS.length];
            this._lblLevelUp.setColor(luColor);
            var luAlpha = this._levelUpTick < 30 ? Math.floor(255 * this._levelUpTick / 30) : 255;
            this._lblLevelUp.setOpacity(luAlpha);
        } else {
            this._lblLevelUp.setVisible(false);
        }

        // ── Clear-type label ("TETRIS!", "T-SPIN DOUBLE!" v.v.) ──
        if (this._clearTypeTick > 0) {
            this._clearTypeTick--;
            this._lblClearType.setVisible(true);
            // Pulse: nhấp nháy giữa màu loại và trắng theo nhịp 12 frame
            var cFrac = (this._animTick % 12) / 12;
            var cPulse = cFrac < 0.5 ? cFrac * 2 : (1 - cFrac) * 2;
            var bc = this._clearTypeColor;
            this._lblClearType.setColor(cc.color(
                Math.floor(bc.r + (255 - bc.r) * cPulse),
                Math.floor(bc.g + (255 - bc.g) * cPulse),
                Math.floor(bc.b + (255 - bc.b) * cPulse)
            ));
            // Fade out trong 30 frame cuối
            var ctAlpha = this._clearTypeTick < 30
                ? Math.floor(255 * this._clearTypeTick / 30)
                : 255;
            this._lblClearType.setOpacity(ctAlpha);
        } else {
            this._lblClearType.setVisible(false);
        }
    },

    // ─────────────────────────────────────────────────────────
    //  GRAVITY
    // ─────────────────────────────────────────────────────────
    _processGravity: function (dt) {
        if (!this._piece) return;

        var interval = this._softDrop
            ? Math.min(this._dropInterval, 50)
            : this._dropInterval;

        this._dropAccum += dt * 1000;

        while (this._dropAccum >= interval) {
            this._dropAccum -= interval;
            if (this._canPlace(this._piece.x, this._piece.y + 1, this._piece.rot, this._piece.key)) {
                this._piece.y++;
                if (this._softDrop) this._score++;
                this._lockTick = 0;
            } else {
                this._lockTick++;
                if (this._lockTick >= T_LOCK_DELAY) {
                    this._lockTick = 0;
                    this._lockPiece();
                    return;
                }
            }
        }
    },

    // ─────────────────────────────────────────────────────────
    //  DAS (Delayed Auto Shift)
    // ─────────────────────────────────────────────────────────
    _processAutoRepeat: function () {
        if (this._dasDir === 0) return;
        this._dasTick++;
        if (this._dasTick === T_DAS_DELAY) {
            this._movePiece(this._dasDir);
        } else if (this._dasTick > T_DAS_DELAY) {
            if ((this._dasTick - T_DAS_DELAY) % T_DAS_REPEAT === 0)
                this._movePiece(this._dasDir);
        }
    },

    // ─────────────────────────────────────────────────────────
    //  KEYBOARD
    // ─────────────────────────────────────────────────────────
    _onKeyDown: function (key) {
        if (this._gameState === 'gameover') {
            // Không gọi thẳng _restart nữa: ván mới phải dựng SAU quảng cáo chèn.
            if (key === 13) this._restartFromGameOver();
            return;
        }
        if (this._gameState !== 'playing') return;
        switch (key) {
            case 37: this._movePiece(-1); this._dasDir = -1; this._dasTick = 0; break; // Left
            case 39: this._movePiece(1);  this._dasDir =  1; this._dasTick = 0; break; // Right
            case 38: this._rotatePiece(1);  break;   // Up = rotate CW
            case 40: this._softDrop = true; break;   // Down = soft drop
            case 32: this._hardDrop();      break;   // Space = hard drop
            case 67: this._holdPiece();     break;   // C = hold
            case 90: this._rotatePiece(-1); break;   // Z = rotate CCW
            case 88: this._rotatePiece(1);  break;   // X = rotate CW (alt)
        }
    },

    _onKeyUp: function (key) {
        if (key === 37 || key === 39) { this._dasDir = 0; this._dasTick = 0; }
        if (key === 40) this._softDrop = false;
    },

    // ─────────────────────────────────────────────────────────
    //  TOUCH BUTTONS
    // ─────────────────────────────────────────────────────────
    _getBtnRects: function () {
        var W = this._W;
        return {
            left:   { x: 20,      y: 380, w: 80, h: 80 },
            down:   { x: 116,     y: 380, w: 80, h: 80 },
            right:  { x: 212,     y: 380, w: 80, h: 80 },
            rotate: { x: W - 110, y: 330, w: 80, h: 80 },
            drop:   { x: W - 110, y: 420, w: 80, h: 55 },
            hold:   { x: W - 110, y: 460, w: 80, h: 35 }
        };
    },

    _hitBtn: function (tx, ty, rect) {
        var cocosY = this._cy(rect.y, rect.h);
        return tx >= rect.x && tx <= rect.x + rect.w &&
               ty >= cocosY && ty <= cocosY + rect.h;
    },

    _touchBegan: function (touches) {
        var btns = this._getBtnRects();
        for (var i = 0; i < touches.length; i++) {
            var t  = touches[i];
            var tx = t.getLocationX();
            var ty = t.getLocationY();
            var id = t.getID();

            // Chạm bất kỳ đâu ở bảng kết thúc = chơi lại, nhưng qua quảng cáo trước.
            if (this._gameState === 'gameover') { this._restartFromGameOver(); return; }

            var action = null;
            if      (this._hitBtn(tx, ty, btns.left))   action = 'left';
            else if (this._hitBtn(tx, ty, btns.right))  action = 'right';
            else if (this._hitBtn(tx, ty, btns.down))   action = 'down';
            else if (this._hitBtn(tx, ty, btns.rotate)) action = 'rotate';
            else if (this._hitBtn(tx, ty, btns.drop))   action = 'drop';
            else if (this._hitBtn(tx, ty, btns.hold))   action = 'hold';

            if (action) {
                this._touchActions[id]   = action;
                this._activeTouches[id]  = { x: tx, y: ty };
                this._executeTouchAction(action);
            }
        }
    },

    _touchMoved: function (touches) {
        for (var i = 0; i < touches.length; i++) {
            var id = touches[i].getID();
            if (this._activeTouches[id]) {
                this._activeTouches[id].x = touches[i].getLocationX();
                this._activeTouches[id].y = touches[i].getLocationY();
            }
        }
    },

    _touchEnded: function (touches) {
        for (var i = 0; i < touches.length; i++) {
            var id     = touches[i].getID();
            var action = this._touchActions[id];
            if (action === 'down')                       this._softDrop = false;
            if (action === 'left' || action === 'right') { this._dasDir = 0; this._dasTick = 0; }
            delete this._touchActions[id];
            delete this._activeTouches[id];
        }
    },

    _executeTouchAction: function (action) {
        if (this._gameState !== 'playing') return;
        switch (action) {
            case 'left':   this._movePiece(-1); this._dasDir = -1; this._dasTick = 0; break;
            case 'right':  this._movePiece(1);  this._dasDir =  1; this._dasTick = 0; break;
            case 'down':   this._softDrop = true; break;
            case 'rotate': this._rotatePiece(1); break;
            case 'drop':   this._hardDrop();      break;
            case 'hold':   this._holdPiece();     break;
        }
    },

    // ─────────────────────────────────────────────────────────
    //  RENDERING
    // ─────────────────────────────────────────────────────────
    _drawBackground: function () {
        var bx = this._bX - 3;
        var by = this._bY - 3;
        var bw = T_COLS * T_CELL + 6;
        var bh = T_ROWS * T_CELL + 6;
        this._fr(bx, by, bw, bh, cc.color(8, 8, 20, 255));
        this._sr(bx, by, bw, bh, cc.color(80, 80, 120, 255), 2);
    },

    _drawBoard: function (clearAnim) {
        var clearRows = clearAnim && this._clearAnim ? this._clearAnim.rows : null;
        // Board flash: Tetris = trắng bật tắt theo frame. Bật mỗi 3 frame.
        var flashOn   = clearRows && (Math.floor(this._animTick / 3) % 2 === 0);

        for (var r = 0; r < T_ROWS; r++) {
            for (var c = 0; c < T_COLS; c++) {
                var cellColor = this._board[r][c];
                var cx = this._bX + c * T_CELL;
                var cy = this._bY + r * T_CELL;

                if (cellColor) {
                    var isClearing = clearRows && clearRows.indexOf(r) >= 0;
                    var drawColor  = isClearing
                        ? (flashOn ? cc.color(255, 255, 255, 255) : cellColor)
                        : cellColor;
                    this._drawCell(cx, cy, drawColor);
                } else {
                    this._fr(cx + T_BORDER, cy + T_BORDER,
                             T_CELL - T_BORDER * 2, T_CELL - T_BORDER * 2,
                             cc.color(22, 22, 35, 255));
                }
            }
        }
    },

    _drawCell: function (cx, cy, color) {
        var pad = T_BORDER;
        var sz  = T_CELL - pad * 2;
        this._fr(cx + pad, cy + pad, sz, sz, color);
        // Highlight cạnh trên
        var hr = Math.min(255, color.r + 70);
        var hg = Math.min(255, color.g + 70);
        var hb = Math.min(255, color.b + 70);
        this._fr(cx + pad, cy + pad, sz, 3, cc.color(hr, hg, hb, 255));
        // Shadow cạnh dưới
        var sr2 = Math.max(0, color.r - 60);
        var sg2 = Math.max(0, color.g - 60);
        var sb2 = Math.max(0, color.b - 60);
        this._fr(cx + pad, cy + pad + sz - 3, sz, 3, cc.color(sr2, sg2, sb2, 255));
    },

    _drawGhost: function () {
        if (!this._piece) return;
        var p  = this._piece;
        var gy = this._getGhostY();
        if (gy === p.y) return;

        var cells = this._getCells(p.x, gy, p.rot, p.key);
        var gc    = cc.color(120, 120, 140, 180);
        for (var i = 0; i < cells.length; i++) {
            var c = cells[i].c, r = cells[i].r;
            if (r < 0 || r >= T_ROWS) continue;
            var cx = this._bX + c * T_CELL;
            var cy = this._bY + r * T_CELL;
            this._sr(cx + T_BORDER, cy + T_BORDER,
                     T_CELL - T_BORDER * 2, T_CELL - T_BORDER * 2,
                     gc, 2);
        }
    },

    _drawCurrentPiece: function () {
        if (!this._piece) return;
        var p     = this._piece;
        var cells = this._getCells(p.x, p.y, p.rot, p.key);
        for (var i = 0; i < cells.length; i++) {
            var c = cells[i].c, r = cells[i].r;
            if (r < 0) continue;
            this._drawCell(this._bX + c * T_CELL, this._bY + r * T_CELL, this._pieceColor);
        }
    },

    // ── Side panels ──
    _drawPanels: function () {
        this._drawScorePanel();
        this._drawHoldPanel();
        this._drawNextPanel();
    },

    // Panel trái: SCORE / LINES / LEVEL / HOLD / BEST
    _drawScorePanel: function () {
        var px  = this._bX - T_PNL_W - 10;
        var py  = this._bY;
        var pw  = T_PNL_W;
        var ph  = T_ROWS * T_CELL;
        var pcx = px + pw / 2;

        // Nền panel
        this._fr(px, py, pw, ph, cc.color(12, 12, 25, 220));
        this._sr(px, py, pw, ph, cc.color(60, 60, 100, 255), 1);

        // Đường kẻ phân cách giữa các section
        // Màu của đường khớp với section bên dưới để người đọc liên kết chúng trực quan
        this._fr(pcx - 28, py + T_PNL_SEP1, 56, 2, cc.color(180, 255, 180, 200));
        this._fr(pcx - 28, py + T_PNL_SEP2, 56, 2, cc.color(255, 180,  80, 200));
        this._fr(pcx - 28, py + T_PNL_SEP3, 56, 2, cc.color(200, 200, 200, 200));
        this._fr(pcx - 28, py + T_PNL_SEP4, 56, 2, cc.color(255, 220, 100, 200));
    },

    _drawHoldPanel: function () {
        if (!this._holdKey) return;
        // Preview bắt đầu tại T_PNL_HLD_PREV offset từ _bY
        var ox    = this._bX - T_PNL_W - 10 + 8;
        var oy    = this._bY + T_PNL_HLD_PREV;
        var key   = this._holdKey;
        var shape = T_PIECES[key].shapes[0];
        // Dimmed khi hold đã dùng trong lượt này (không thể hold lại)
        var color = this._holdLocked
            ? cc.color(60, 60, 70, 180)
            : T_PIECES[key].color;
        var cz = T_CELL - 3;
        for (var i = 0; i < shape.length; i++) {
            this._drawCell(ox + shape[i][0] * cz, oy + shape[i][1] * cz, color);
        }
    },

    _drawNextPanel: function () {
        if (!this._nextKeys || !this._nextKeys.length) return;

        var px = this._bX + T_COLS * T_CELL + 10;
        var py = this._bY;
        var pw = 90;
        var ph = T_ROWS * T_CELL;

        this._fr(px, py, pw, ph, cc.color(12, 12, 25, 220));
        this._sr(px, py, pw, ph, cc.color(60, 60, 100, 255), 1);

        for (var n = 0; n < Math.min(3, this._nextKeys.length); n++) {
            var key   = this._nextKeys[n];
            var shape = T_PIECES[key].shapes[0];
            var color = T_PIECES[key].color;
            var pieceY = py + 32 + n * 72;
            var ox = px + 12;
            var cz = T_CELL - 3;
            for (var i = 0; i < shape.length; i++) {
                this._drawCell(ox + shape[i][0] * cz, pieceY + shape[i][1] * cz, color);
            }
        }
    },

    // ── Touch buttons ──
    _drawTouchButtons: function () {
        var btns = this._getBtnRects();
        var activeActions = {};
        for (var id in this._touchActions) activeActions[this._touchActions[id]] = true;

        this._drawButton(btns.left,   activeActions['left'],   'arrow-left');
        this._drawButton(btns.down,   activeActions['down'],   'arrow-down');
        this._drawButton(btns.right,  activeActions['right'],  'arrow-right');
        this._drawButton(btns.rotate, activeActions['rotate'], 'arrow-up');
        this._drawButton(btns.drop,   activeActions['drop'],   'drop');
        this._drawButton(btns.hold,   activeActions['hold'],   'hold');
    },

    _drawButton: function (rect, active, icon) {
        var x = rect.x, y = rect.y, w = rect.w, h = rect.h;
        var bg  = active ? cc.color(80, 120, 200, 220) : cc.color(30, 30, 60, 180);
        var bdr = active ? cc.color(150, 200, 255, 255) : cc.color(70, 70, 120, 255);
        var ic  = active ? cc.color(255, 255, 255, 255) : cc.color(160, 180, 220, 255);

        this._fr(x, y, w, h, bg);
        this._sr(x, y, w, h, bdr, 2);

        var mx = x + w / 2;
        var my = y + h / 2;

        if (icon === 'arrow-left') {
            this._fr(mx - 14, my - 2, 18, 4, ic);
            this._fr(mx - 18, my - 6,  6, 12, ic);
            this._fr(mx - 22, my - 2,  4,  4, ic);
        } else if (icon === 'arrow-right') {
            this._fr(mx -  4, my - 2, 18,  4, ic);
            this._fr(mx + 12, my - 6,  6, 12, ic);
            this._fr(mx + 18, my - 2,  4,  4, ic);
        } else if (icon === 'arrow-down') {
            this._fr(mx -  2, my - 14, 4, 18, ic);
            this._fr(mx -  8, my +  4, 16, 6, ic);
            this._fr(mx -  2, my + 10, 4,  4, ic);
        } else if (icon === 'arrow-up') {
            this._fr(mx -  2, my -  4, 4, 18, ic);
            this._fr(mx -  8, my - 12, 16, 6, ic);
            this._fr(mx -  2, my - 18, 4,  4, ic);
        } else if (icon === 'drop') {
            this._fr(mx -  8, my -  4, 16, 5, ic);
            this._fr(mx -  2, my - 10,  4, 6, ic);
            this._fr(mx -  8, my +  4, 16, 5, ic);
        } else if (icon === 'hold') {
            this._fr(mx -  8, my -  8, 4, 16, ic);
            this._fr(mx +  4, my -  8, 4, 16, ic);
            this._fr(mx -  4, my -  2, 8,  4, ic);
        }
    },

    _drawGameOverOverlay: function () {
        var bx = this._bX - 3;
        var by = this._bY - 3;
        var bw = T_COLS * T_CELL + 6;
        var bh = T_ROWS * T_CELL + 6;
        this._fr(bx, by, bw, bh, cc.color(0, 0, 0, 170));
    }
});
