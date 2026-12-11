/**
 * MatchThreeGameLayer.js
 * Match-3 (Bejeweled / Candy Crush style) — Cocos2d-JS JSB
 *
 * Resolution : 800 x 500  (bottom-left origin, Y-up)
 * Board      : 8 x 8 grid, cell 44px
 * Gem types  : 0=Red(circle)  1=Blue(square)  2=Green(diamond)
 *              3=Yellow(tri)  4=Purple(hex)   5=Orange(cross)
 * Special    : 6=Striped-H  7=Striped-V  8=Bomb  9=Rainbow
 *
 * All rendering via cc.DrawNode (_dn).
 * All text via cc.LabelTTF (z=10).
 * Animation via _animTick counter (no Date.now).
 */

// ── CONSTANTS ────────────────────────────────────────────────────────────────
var M3_COLS      = 8;
var M3_ROWS      = 8;
var M3_CELL      = 44;           // px per cell
var M3_GEM_R     = 18;           // gem radius / half-size
var M3_BOARD_X   = 108;          // left edge of board (canvas coords)
var M3_BOARD_Y   = 36;           // top edge of board  (canvas coords, y-down)
var M3_GEM_TYPES = 6;            // normal gem type count

// Score per match length  (index = matched count, capped at 8)
var M3_SCORE_TABLE = [0, 0, 0, 50, 120, 250, 400, 600, 900];

// Số nước tặng thêm khi hồi sinh. Phải đủ để lật được ván đang thua: màn khó
// nhất chỉ cho 21 nước, tặng 1-2 nước thì xem quảng cáo xong vẫn thua ngay.
var M3_REVIVE_MOVES = 5;

// Level config: [scoreTarget, moveLimit]
var M3_LEVELS = [
    null,               // index 0 unused
    [500,  30],         // level 1
    [1000, 29],
    [1500, 28],
    [2000, 27],
    [2500, 26],
    [3000, 25],
    [3500, 24],
    [4000, 23],
    [4500, 22],
    [5000, 20]          // level 10
];

// Hệ thống gợi ý và floater
var M3_HINT_DELAY   = 300;       // frames không làm gì trước khi gợi ý xuất hiện (~5s @ 60fps)
var M3_FLOATER_POOL = 6;         // số label popup điểm tiền-cấp-phát
var M3_FLOATER_LIFE = 70;        // frames một floater tồn tại

// Bảng màu nền theo cụm 3 level — tạo cảm giác hành trình, người chơi
// chưa thấy "Magma Temple" bao giờ sẽ muốn chơi lại để tới đó.
// Mỗi theme gồm: bg=nền, hud=thanh trên, sur=viền bảng, panel=bên phải,
// c0/c1=ô chẵn/lẻ trong bảng.
var M3_THEMES = [
    // Space (level 1-3) — xanh đen lạnh, mặc định ban đầu
    { bg:[18,22,38], hud:[30,35,55], sur:[40,48,72], panel:[25,30,50],
      c0:[50,58,90], c1:[44,52,80] },
    // Crystal Cave (level 4-6) — tím pha xanh ngọc
    { bg:[20,18,42], hud:[35,25,58], sur:[52,35,82], panel:[28,20,52],
      c0:[62,45,98], c1:[56,40,88] },
    // Magma Temple (level 7-9) — đỏ ấm, ánh lửa
    { bg:[38,18,18], hud:[55,26,20], sur:[70,38,28], panel:[48,22,18],
      c0:[88,50,38], c1:[78,44,32] },
    // Final Realm (level 10) — đen vàng cổ điển
    { bg:[15,15,15], hud:[25,22,14], sur:[44,40,24], panel:[20,18,12],
      c0:[58,54,28], c1:[52,48,22] }
];

// Gem base colors  [r,g,b]
var M3_COLORS = [
    [220,  60,  60],    // 0 Red
    [ 60, 120, 220],    // 1 Blue
    [ 60, 190,  80],    // 2 Green
    [230, 200,  40],    // 3 Yellow
    [160,  60, 220],    // 4 Purple
    [230, 130,  40],    // 5 Orange
    [255, 255, 255],    // 6 Striped-H  (white tint, drawn with H lines)
    [255, 255, 255],    // 7 Striped-V
    [200, 200,  80],    // 8 Bomb
    [255, 200, 255]     // 9 Rainbow
];

// ── LAYER ────────────────────────────────────────────────────────────────────
var MatchThreeGameLayer = cc.Layer.extend({

    // ── state fields ─────────────────────────────────────────────────────────
    _W: 0, _H: 0,
    _dn: null,

    // board[row][col] = { type, special, fall, fallFrom, fallProg, swapProg, swapDir }
    // type  : 0-9  (9=rainbow, 8=bomb, 6/7=striped)
    // special: false | 'stripeH' | 'stripeV' | 'bomb' | 'rainbow'
    // fall  : true while dropping into place
    // fallFrom: canvas-y origin of fall animation
    // fallProg : 0..1 animation progress
    // swapProg : 0..1 swap animation progress
    // swapDir  : {dr,dc} direction of swap
    _board: null,

    _selected: null,    // {row,col} or null
    _cursor:   null,    // keyboard cursor {row,col}

    _animating: false,  // blocks input during animations
    _animTick:  0,

    // swap animation state
    _swapping:  null,   // {r1,c1,r2,c2,prog} or null

    // falling animation state
    _falling:   false,
    _fallTick:  0,

    // explosion particles [{x,y,vx,vy,r,color,life,maxLife}]
    _particles: null,

    // match flash state: list of {row,col} to flash
    _flashList: null,
    _flashTick: 0,
    _flashPhase: 0,     // 0=none 1=flashing 2=removing

    // cascade depth for scoring
    _cascadeDepth: 0,

    // level / score / moves
    _score:  0,
    _moves:  0,
    _level:  1,
    _target: 500,

    // 'waitad'  = popup hồi sinh đang đứng trên màn, chờ người chơi chọn.
    // 'overad'  = bảng GAME OVER / LEVEL COMPLETE đã hiện, người chơi đã bấm đi
    //             tiếp, đang chờ quảng cáo chèn. Bàn cờ vẫn còn sống nhưng phải
    //             đứng yên — xem _replayFromOverlay.
    _gameState: 'play', // 'play' | 'complete' | 'over' | 'win' | 'waitad' | 'overad'
    _overlayTick: 0,

    // Layer sắp chết (đã rời cảnh). Callback quảng cáo về muộn hơn cú bấm BACK
    // thì mọi thứ nó dựng lại là dựng cho một cảnh không còn ai vẽ.
    _leaving: false,

    // victory fireworks
    _fireworks:  null,
    _celebTick:  0,

    // shuffling overlay
    _shuffling:  false,
    _shuffleTick: 0,

    // popup điểm bay lên khi match (pool tiền-cấp-phát)
    _floaterPool:  null,
    _comboLbl:     null,   // label "CHAIN xN!" xuất hiện khi cascade
    _comboLblLife: 0,

    // hint system — nhấp nháy một nước đi hợp lệ sau khi người chơi đứng yên
    _hintTick:  0,
    _hintPair:  null,      // {r1,c1,r2,c2} hoặc null

    // thống kê sự nghiệp (localStorage) — lý do quay lại giữa các phiên
    _careerBest:   0,
    _careerBestLv: 0,
    _careerGames:  0,

    // nhãn phụ
    _lblShuffle:     null,
    _lblCareerBest:  null,
    _lblCareerLv:    null,
    _lblCareerGames: null,

    // HUD labels
    _lblLevel:  null,
    _lblScore:  null,
    _lblMoves:  null,
    _lblOverlay: null,
    _lblSub:    null,

    // ── render helpers ───────────────────────────────────────────────────────
    _cy: function(canvasY, h)          { return this._H - canvasY - (h || 0); },
    _cc: function(hex, alpha) {
        var a = (alpha === undefined) ? 255 : Math.round(alpha * 255);
        hex = hex.replace('#','');
        return cc.color(parseInt(hex.substr(0,2),16),
                        parseInt(hex.substr(2,2),16),
                        parseInt(hex.substr(4,2),16), a);
    },
    _fr: function(x, y, w, h, color) {
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x, cy), cc.p(x + w, cy + h), color);
    },
    _sr: function(x, y, w, h, color, lw) {
        lw = lw || 1.5;
        var cy = this._cy(y, h);
        this._dn.drawSolidRect(cc.p(x,       cy + h - lw), cc.p(x + w,    cy + h),  color);
        this._dn.drawSolidRect(cc.p(x,       cy),          cc.p(x + w,    cy + lw), color);
        this._dn.drawSolidRect(cc.p(x,       cy),          cc.p(x + lw,   cy + h),  color);
        this._dn.drawSolidRect(cc.p(x + w - lw, cy),       cc.p(x + w,    cy + h),  color);
    },
    _fc: function(cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, this._H - cy), r, 0, 24, color);
    },
    // drawPoly with canvas-coord points (array of [x,y])
    _poly: function(pts, color) {
        var cpts = [];
        for (var i = 0; i < pts.length; i++)
            cpts.push(cc.p(pts[i][0], this._H - pts[i][1]));
        this._dn.drawPoly(cpts, color, 0, color);
    },

    // ── init ─────────────────────────────────────────────────────────────────
    ctor: function () {
        this._super();
        this.init();
    },

    init: function() {
        this._super();
        var size   = cc.director.getWinSize();
        this._W    = size.width;
        this._H    = size.height;

        this._dn   = new cc.DrawNode();
        this.addChild(this._dn, 0);

        this._particles = [];
        this._fireworks = [];
        this._flashList = [];

        this._initHUD();
        this._initInput();
        this._resetGame();

        MatchThreeSound.init();
        this.scheduleUpdate();
        _addBackButton(this);
        return true;
    },

    /**
     * Game này không có sảnh riêng và không có hàm "thoát" nào của chính nó: nút
     * BACK đi qua _showExitPopup rồi GameUtils.backToMainScene, tức cảnh bị đổi từ
     * bên ngoài layer. Nên chỗ duy nhất cắm được cờ _leaving là đây.
     *
     * Cần cờ này vì người chơi bấm BACK được TRONG LÚC quảng cáo chèn đang che màn
     * (họ thấy quảng cáo, không thấy game). Lúc quảng cáo đóng, callback vẫn chạy và
     * sẽ dựng ván mới trên một layer đã rời cảnh.
     */
    onExit: function () {
        this._leaving = true;
        this._super();
    },

    // ── HUD labels ───────────────────────────────────────────────────────────
    _initHUD: function() {
        var self = this;

        // Level label — top-left
        this._lblLevel = new ccui.Text('LEVEL: 1', res.FONT_GAME, 18);
        this._lblLevel.setAnchorPoint(cc.p(0, 0.5));
        this._lblLevel.setPosition(cc.p(10, this._H - 18));
        this._lblLevel.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblLevel, 10);

        // Score label — top-center
        this._lblScore = new ccui.Text('SCORE: 0 / 500', res.FONT_GAME, 18);
        this._lblScore.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblScore.setPosition(cc.p(this._W / 2, this._H - 18));
        this._lblScore.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblScore, 10);

        // Moves label — top-right
        this._lblMoves = new ccui.Text('MOVES: 30', res.FONT_GAME, 18);
        this._lblMoves.setAnchorPoint(cc.p(1, 0.5));
        this._lblMoves.setPosition(cc.p(this._W - 10, this._H - 18));
        this._lblMoves.setColor(cc.color(255, 255, 200));
        this.addChild(this._lblMoves, 10);

        // Overlay label (level complete / game over / win)
        this._lblOverlay = new ccui.Text('', res.FONT_GAME, 36);
        this._lblOverlay.setPosition(cc.p(this._W / 2, this._H / 2 + 30));
        this._lblOverlay.setColor(cc.color(255, 255, 100));
        this._lblOverlay.setVisible(false);
        this.addChild(this._lblOverlay, 20);

        // Sub-label (tap to continue etc.)
        this._lblSub = new ccui.Text('', res.FONT_GAME, 22);
        this._lblSub.setPosition(cc.p(this._W / 2, this._H / 2 - 20));
        this._lblSub.setColor(cc.color(200, 255, 200));
        this._lblSub.setVisible(false);
        this.addChild(this._lblSub, 20);

        // Pool 6 floater label tiền-cấp-phát — tránh tạo/hủy label giữa frame
        // Không dùng closure vì ta chỉ push object reference, không tạo closure
        // trên biến vòng lặp, nên bẫy var-scope không áp dụng ở đây.
        self._floaterPool = [];
        for (var fpi = 0; fpi < M3_FLOATER_POOL; fpi++) {
            var fl = new ccui.Text('+0', res.FONT_GAME, 20);
            fl.setAnchorPoint(cc.p(0.5, 0.5));
            fl.setColor(cc.color(255, 255, 100));
            fl.setVisible(false);
            self.addChild(fl, 15);
            self._floaterPool.push({ label: fl, active: false,
                                     canvasX: 0, canvasY: 0,
                                     life: 0, maxLife: M3_FLOATER_LIFE });
        }

        // Label cascade "CHAIN x2!" — chỉ có 1, dùng lại bằng setString
        self._comboLbl = new ccui.Text('CHAIN x2!', res.FONT_GAME, 28);
        self._comboLbl.setAnchorPoint(cc.p(0.5, 0.5));
        self._comboLbl.setPosition(cc.p(self._W / 2, self._H / 2 + 90));
        self._comboLbl.setVisible(false);
        self.addChild(self._comboLbl, 15);
        self._comboLblLife = 0;

        // Career stats trong right panel
        var pcx = M3_BOARD_X + M3_COLS * M3_CELL + 14 +
                  (self._W - (M3_BOARD_X + M3_COLS * M3_CELL + 14) - 8) / 2;

        self._lblCareerBest = new ccui.Text('BEST: 0', res.FONT_GAME, 14);
        self._lblCareerBest.setAnchorPoint(cc.p(0.5, 0.5));
        self._lblCareerBest.setColor(cc.color(180, 220, 180));
        self.addChild(self._lblCareerBest, 10);

        self._lblCareerLv = new ccui.Text('TOP LV: 0', res.FONT_GAME, 14);
        self._lblCareerLv.setAnchorPoint(cc.p(0.5, 0.5));
        self._lblCareerLv.setColor(cc.color(180, 200, 220));
        self.addChild(self._lblCareerLv, 10);

        self._lblCareerGames = new ccui.Text('GAMES: 0', res.FONT_GAME, 14);
        self._lblCareerGames.setAnchorPoint(cc.p(0.5, 0.5));
        self._lblCareerGames.setColor(cc.color(200, 180, 220));
        self.addChild(self._lblCareerGames, 10);

        // Label "SHUFFLING!" — cần thiết vì progress bar thôi không đủ thông tin
        var boardCX = M3_BOARD_X + M3_COLS * M3_CELL / 2;
        var boardCY = M3_BOARD_Y + M3_ROWS * M3_CELL / 2;
        self._lblShuffle = new ccui.Text('SHUFFLING!', res.FONT_GAME, 24);
        self._lblShuffle.setAnchorPoint(cc.p(0.5, 0.5));
        self._lblShuffle.setPosition(cc.p(boardCX, self._H - boardCY - 20));
        self._lblShuffle.setColor(cc.color(100, 200, 255));
        self._lblShuffle.setVisible(false);
        self.addChild(self._lblShuffle, 18);
    },

    _updateHUD: function() {
        this._lblLevel.setString('LEVEL: ' + this._level);
        this._lblScore.setString('SCORE: ' + this._score + ' / ' + this._target);
        this._lblMoves.setString('MOVES: ' + this._moves);
    },

    // ── input ─────────────────────────────────────────────────────────────────
    _initInput: function() {
        var self = this;

        // Touch input
        var touchListener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function(touches) {
                if (touches.length === 0) return;
                var t  = touches[0];
                var lp = self.convertToNodeSpace(t.getLocation());
                // canvas-y (y-down) from Cocos point
                var cx = lp.x;
                var cy = self._H - lp.y;
                self._handleTap(cx, cy);
            }
        });
        cc.eventManager.addListener(touchListener, this);

        // Keyboard input
        var keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function(keyCode) {
                self._handleKey(keyCode);
            }
        });
        cc.eventManager.addListener(keyListener, this);

        // Init keyboard cursor at center of board
        this._cursor = { row: Math.floor(M3_ROWS / 2), col: Math.floor(M3_COLS / 2) };
    },

    // ── tap/key dispatch ─────────────────────────────────────────────────────
    _handleTap: function(cx, cy) {
        // Overlay states: tap to advance
        if (this._gameState === 'complete') {
            if (this._overlayTick > 40) { this._advanceLevel(); }
            return;
        }
        if (this._gameState === 'over') {
            // KHÔNG _resetGame() thẳng nữa: cú chạm này là chỗ đặt quảng cáo chèn,
            // ván mới dựng trong callback. Xem _replayFromOverlay.
            if (this._overlayTick > 40) { this._replayFromOverlay(); }
            return;
        }
        if (this._gameState === 'win') {
            return; // stay on victory screen
        }
        // Đang chờ quảng cáo (popup hồi sinh, hoặc quảng cáo chèn chưa kịp bật):
        // nuốt cú chạm. Không có nhánh này thì tap rơi xuống phần hit-test bàn cờ
        // ở cuối hàm — bàn cờ vẫn còn nguyên nên người chơi đổi được đá trong lúc
        // bảng kết thúc đang đứng, và cú chạm thứ hai xin thêm một quảng cáo nữa.
        if (this._gameState === 'waitad' || this._gameState === 'overad') return;

        if (this._animating || this._shuffling) return;

        // Hit-test against board cells
        var col = Math.floor((cx - M3_BOARD_X) / M3_CELL);
        var row = Math.floor((cy - M3_BOARD_Y) / M3_CELL);
        if (col < 0 || col >= M3_COLS || row < 0 || row >= M3_ROWS) {
            this._selected = null;
            return;
        }
        this._handleCellSelect(row, col);
    },

    _handleKey: function(keyCode) {
        if (this._gameState === 'complete') {
            if (keyCode === 13 || keyCode === 32) {
                if (this._overlayTick > 40) this._advanceLevel();
            }
            return;
        }
        if (this._gameState === 'over') {
            if (keyCode === 13 || keyCode === 32) {
                if (this._overlayTick > 40) this._replayFromOverlay();
            }
            return;
        }
        if (this._gameState === 'win') return;
        if (this._gameState === 'waitad' || this._gameState === 'overad') return;
        if (this._animating || this._shuffling) return;

        // Move cursor
        if (keyCode === 37) { // Left
            this._cursor.col = Math.max(0, this._cursor.col - 1);
        } else if (keyCode === 39) { // Right
            this._cursor.col = Math.min(M3_COLS - 1, this._cursor.col + 1);
        } else if (keyCode === 38) { // Up
            this._cursor.row = Math.max(0, this._cursor.row - 1);
        } else if (keyCode === 40) { // Down
            this._cursor.row = Math.min(M3_ROWS - 1, this._cursor.row + 1);
        } else if (keyCode === 13 || keyCode === 32) { // Enter / Space = select
            this._handleCellSelect(this._cursor.row, this._cursor.col);
        }
    },

    _handleCellSelect: function(row, col) {
        if (!this._selected) {
            this._selected = { row: row, col: col };
            this._cursor = { row: row, col: col };
            return;
        }

        var dr = row - this._selected.row;
        var dc = col - this._selected.col;

        // Same cell — deselect
        if (dr === 0 && dc === 0) {
            this._selected = null;
            return;
        }

        // Adjacent? (manhattan distance == 1)
        if (Math.abs(dr) + Math.abs(dc) === 1) {
            this._trySwap(this._selected.row, this._selected.col, row, col);
            this._selected = null;
        } else {
            // Re-select the newly tapped cell
            this._selected = { row: row, col: col };
            this._cursor   = { row: row, col: col };
        }
    },

    // ── game reset / level setup ─────────────────────────────────────────────
    _resetGame: function() {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._score        = 0;
        this._level        = 1;
        this._target       = M3_LEVELS[1][0];
        this._moves        = M3_LEVELS[1][1];
        this._gameState    = 'play';
        this._selected     = null;
        this._animating    = false;
        this._animTick     = 0;
        this._swapping     = null;
        this._falling      = false;
        this._fallTick     = 0;
        this._flashList    = [];
        this._flashTick    = 0;
        this._flashPhase   = 0;
        this._particles    = [];
        this._fireworks    = [];
        this._celebTick    = 0;
        this._cascadeDepth = 0;
        this._shuffling    = false;
        this._shuffleTick  = 0;
        this._overlayTick  = 0;
        this._cursor       = { row: Math.floor(M3_ROWS / 2), col: Math.floor(M3_COLS / 2) };

        this._lblOverlay.setVisible(false);
        this._lblSub.setVisible(false);

        // Reset floater pool
        if (this._floaterPool) {
            for (var rfp = 0; rfp < this._floaterPool.length; rfp++) {
                this._floaterPool[rfp].active = false;
                this._floaterPool[rfp].label.setVisible(false);
            }
        }
        if (this._comboLbl) this._comboLbl.setVisible(false);
        this._comboLblLife = 0;
        this._hintTick  = 0;
        this._hintPair  = null;

        // Load career stats (localStorage) mỗi lần reset để phản ánh phiên mới nhất
        this._loadCareer();

        this._buildBoard();
        this._updateHUD();
    },

    // ── hết ván / hồi sinh ───────────────────────────────────────────────────
    /**
     * Hết nước đi. Mời xem quảng cáo có thưởng để hồi sinh, từ chối thì sang bảng
     * GAME OVER.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "từ chối" của nó đi thẳng vào roundEnded — nên bấm NO trên popup hồi
     * sinh là quảng cáo bật lên NGAY, cắt ngang đúng lúc người chơi đang chờ xem
     * mình được bao nhiêu điểm. Tệ hơn cái khó chịu đó: van giãn cách bên Java
     * (minAdIntervalSeconds, đang là 60) đóng dấu mốc thời gian ngay ở lần chiếu
     * ĐẦU TIÊN. Cú chiếu lúc vừa thua ăn luôn suất của cú chạm "Tap to restart" —
     * tức chỗ mình CỐ Ý đặt quảng cáo thì lần nào cũng bị chặn, và người chơi chỉ
     * còn thấy quảng cáo ở đúng cái nhịp tệ nhất.
     *
     * Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _replayFromOverlay. Cùng khuôn với
     * TwoCars, Stack và Block Blast.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
     * giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. KHÔNG chép
     * phần đếm suất hồi sinh + canh giờ sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
     * bấm WATCH sẽ không có gì chiếu.
     *
     * Đổi _gameState NGAY dòng đầu: _processMatches gọi vào đây từ trong mạch xử lý
     * nước đi, để nguyên 'play' là frame sau vẫn còn coi bàn cờ là chơi được.
     */
    _askRevive: function() {
        var self = this;
        this._gameState   = 'waitad';
        this._overlayTick = 0;

        var onRevive = function() { self._revive(); };
        var onEnd    = function() { self._endGame(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function() { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Chạm "Tap to restart" ở bảng GAME OVER: xin một quảng cáo chèn TRƯỚC, ván mới
     * dựng trong callback. Đây là cú chạm CHỦ ĐỘNG — người chơi đã xem xong điểm và
     * đang tự nguyện chuyển nhịp, nên là chỗ duy nhất trong ván chịu được quảng cáo.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là game này tự
     * tách ra khỏi nhịp đó và sau muốn giãn ra phải đi sửa từng game một.
     *
     * Chốt _gameState = 'overad' trước khi gọi: quảng cáo chèn mất một nhịp mới bật
     * lên được, trong khe đó bảng kết thúc vẫn nhận chạm. 'overad' rơi vào nhánh nuốt
     * chạm ở _handleTap nên bảng đứng yên, và cú chạm thứ hai không xin thêm một
     * quảng cáo nữa.
     */
    _replayFromOverlay: function() {
        if (this._gameState !== 'over') return;
        this._gameState = 'overad';

        var self = this;
        CasualAds.roundEnded(function() {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._resetGame();
        });
    },

    _endGame: function() {
        this._gameState   = 'over';
        this._overlayTick = 0;
        this._lblOverlay.setString('GAME OVER');
        this._lblOverlay.setVisible(true);
        this._lblSub.setString('Tap to restart');
        this._lblSub.setVisible(true);
        this._saveCareer(false);
        MatchThreeSound.gameover();
    },

    // Hồi sinh = tặng thêm nước đi, giữ nguyên điểm và bàn cờ đang dở.
    _revive: function() {
        this._moves      = M3_REVIVE_MOVES;
        this._gameState  = 'play';
        this._selected   = null;
        this._lblOverlay.setVisible(false);
        this._lblSub.setVisible(false);
        this._updateHUD();

        // Bàn cờ có thể đã hết nước ăn được ngay lúc thua; không xáo lại thì
        // mấy nước vừa tặng tiêu hết vào những lần đổi chỗ không ăn gì.
        if (!this._hasValidMoves()) {
            this._shuffling   = true;
            this._shuffleTick = 0;
        }
    },

    /**
     * Qua màn cũng là hết một ván, nên cũng đi qua roundEnded để dùng chung nhịp
     * ROUNDS_PER_AD với đường thua ở _replayFromOverlay.
     *
     * Chỗ này VỐN ĐÃ đúng nhịp và đừng ai kéo nó ngược lại: hàm được gọi từ nhánh
     * 'complete' của _handleTap/_handleKey, tức sau khi bảng "LEVEL COMPLETE!" đã
     * hiện và người chơi đã CHỦ ĐỘNG chạm "Tap to continue". Quảng cáo không nổ vào
     * giây vừa qua màn. Nếu có lúc nào định gọi thẳng _advanceLevel ngay tại chỗ
     * _processMatches phát hiện đủ điểm thì đó là kéo cú chiếu về lại đúng cái nhịp
     * mà cả đợt sửa này đang gỡ ra.
     *
     * 'overad' chứ không 'waitad': 'waitad' không khớp nhánh nào ở _handleTap nên tap
     * lọt xuống hit-test bàn cờ, và _drawOverlay cũng ngừng vẽ nên tấm nền mờ + khung
     * biến mất trong lúc chờ.
     */
    _advanceLevel: function() {
        var self = this;
        this._gameState = 'overad';
        CasualAds.roundEnded(function() {
            // Người chơi bấm BACK trong lúc quảng cáo che màn thì layer này đã rời
            // cảnh; _doAdvanceLevel sẽ dựng bàn cờ màn sau cho một cảnh chết.
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._doAdvanceLevel();
        });
    },

    _doAdvanceLevel: function() {
        this._level++;
        if (this._level > 10) {
            this._gameState  = 'win';
            this._celebTick  = 0;
            this._fireworks  = [];
            this._overlayTick = 0;
            this._lblOverlay.setString('YOU WIN!');
            this._lblOverlay.setVisible(true);
            this._lblSub.setString('');
            this._lblSub.setVisible(false);
            this._saveCareer(true);
            MatchThreeSound.victory();
            return;
        }
        this._target       = M3_LEVELS[this._level][0];
        this._moves        = M3_LEVELS[this._level][1];
        this._gameState    = 'play';
        this._selected     = null;
        this._animating    = false;
        this._swapping     = null;
        this._falling      = false;
        this._flashList    = [];
        this._flashPhase   = 0;
        this._particles    = [];
        this._cascadeDepth = 0;
        this._overlayTick  = 0;
        this._lblOverlay.setVisible(false);
        this._lblSub.setVisible(false);

        this._buildBoard();
        this._updateHUD();
    },

    // ── board construction ───────────────────────────────────────────────────
    _buildBoard: function() {
        var board = [];
        for (var r = 0; r < M3_ROWS; r++) {
            board[r] = [];
            for (var c = 0; c < M3_COLS; c++) {
                board[r][c] = this._makeGem(r, c, board);
            }
        }
        this._board = board;
        // Ensure at least one valid move exists
        if (!this._hasValidMoves()) {
            this._shuffleBoard();
        }
    },

    _makeGem: function(row, col, board) {
        // Pick a type that does not create a 3-in-a-row horizontally or vertically
        var forbidden = {};
        if (col >= 2) {
            var t1 = board[row][col-1].type;
            var t2 = board[row][col-2].type;
            if (t1 === t2 && t1 < M3_GEM_TYPES) forbidden[t1] = true;
        }
        if (row >= 2) {
            var t3 = board[row-1][col].type;
            var t4 = board[row-2][col].type;
            if (t3 === t4 && t3 < M3_GEM_TYPES) forbidden[t3] = true;
        }
        var type;
        do {
            type = Math.floor(Math.random() * M3_GEM_TYPES);
        } while (forbidden[type]);

        return { type: type, special: false, fall: false, fallFrom: 0, fallProg: 1, swapProg: 0, swapDir: null };
    },

    _gemAt: function(r, c) {
        if (r < 0 || r >= M3_ROWS || c < 0 || c >= M3_COLS) return null;
        return this._board[r][c];
    },

    // ── swap logic ───────────────────────────────────────────────────────────
    _trySwap: function(r1, c1, r2, c2) {
        // Bất kỳ nước đi nào cũng xóa hint — hint chỉ hiện khi không làm gì
        this._hintTick = 0;
        this._hintPair = null;

        // Perform the swap
        this._doSwap(r1, c1, r2, c2);

        // Find matches
        var matches = this._findAllMatches();

        if (matches.length === 0) {
            // Invalid swap: undo it
            this._doSwap(r1, c1, r2, c2);
            MatchThreeSound.noswap();
            return;
        }

        // Deduct a move
        this._moves--;
        MatchThreeSound.swap();

        // Start swap animation then process matches
        this._animating = true;
        this._swapping  = { r1: r1, c1: c1, r2: r2, c2: c2, prog: 0 };
        this._pendingMatches = matches;
        this._cascadeDepth   = 0;
        this._updateHUD();
    },

    _doSwap: function(r1, c1, r2, c2) {
        var tmp           = this._board[r1][c1];
        this._board[r1][c1] = this._board[r2][c2];
        this._board[r2][c2] = tmp;
    },

    // ── match finding ────────────────────────────────────────────────────────
    // Returns array of match groups, each group is {cells:[{r,c}], len, dir}
    _findAllMatches: function() {
        var marked = [];
        var r, c, len, t, g;

        // Horizontal
        for (r = 0; r < M3_ROWS; r++) {
            c = 0;
            while (c < M3_COLS) {
                t = this._board[r][c].type;
                if (t >= M3_GEM_TYPES) { c++; continue; } // skip specials as anchors
                len = 1;
                while (c + len < M3_COLS && this._board[r][c + len].type === t) len++;
                if (len >= 3) {
                    g = { cells: [], len: len, dir: 'H' };
                    for (var i = 0; i < len; i++) g.cells.push({ r: r, c: c + i });
                    marked.push(g);
                }
                c += len;
            }
        }

        // Vertical
        for (c = 0; c < M3_COLS; c++) {
            r = 0;
            while (r < M3_ROWS) {
                t = this._board[r][c].type;
                if (t >= M3_GEM_TYPES) { r++; continue; }
                len = 1;
                while (r + len < M3_ROWS && this._board[r + len][c].type === t) len++;
                if (len >= 3) {
                    g = { cells: [], len: len, dir: 'V' };
                    for (var j = 0; j < len; j++) g.cells.push({ r: r + j, c: c });
                    marked.push(g);
                }
                r += len;
            }
        }

        // Merge overlapping groups into a combined unique cell set
        return this._mergeMatches(marked);
    },

    _mergeMatches: function(groups) {
        if (groups.length === 0) return [];
        // Build a unique-cell list per merged cluster
        var key   = function(r, c) { return r * M3_COLS + c; };
        var seen  = {};
        var merged = [];

        for (var g = 0; g < groups.length; g++) {
            var grp = groups[g];
            var overlap = false;
            for (var k = 0; k < merged.length; k++) {
                for (var ci = 0; ci < grp.cells.length; ci++) {
                    if (merged[k].keySet[key(grp.cells[ci].r, grp.cells[ci].c)]) {
                        // merge into existing cluster
                        for (var cj = 0; cj < grp.cells.length; cj++) {
                            var kk = key(grp.cells[cj].r, grp.cells[cj].c);
                            if (!merged[k].keySet[kk]) {
                                merged[k].keySet[kk] = true;
                                merged[k].cells.push(grp.cells[cj]);
                            }
                        }
                        if (grp.len > merged[k].len) merged[k].len = grp.len;
                        overlap = true;
                        break;
                    }
                }
                if (overlap) break;
            }
            if (!overlap) {
                var newGrp = { cells: grp.cells.slice(), len: grp.len, dir: grp.dir, keySet: {} };
                for (var ci2 = 0; ci2 < grp.cells.length; ci2++)
                    newGrp.keySet[key(grp.cells[ci2].r, grp.cells[ci2].c)] = true;
                merged.push(newGrp);
            }
        }
        return merged;
    },

    // ── special gem creation ─────────────────────────────────────────────────
    // After a swap, decide if a special gem should be created at the swap target cell
    _determineSpecial: function(matchGroup, swapR, swapC) {
        // Classify by actual horizontal/vertical segment lengths within the group
        var cells = matchGroup.cells;
        var n     = cells.length;

        // Count horizontal and vertical runs for the swapped cell
        var hRun = 1, vRun = 1;
        for (var i = 0; i < cells.length; i++) {
            if (cells[i].r === swapR) hRun++;
            if (cells[i].c === swapC) vRun++;
        }
        // Subtract 1 for the swapped cell itself that was double-counted
        if (swapR !== -1) { hRun--; vRun--; }

        if (n >= 5 && hRun >= 2 && vRun >= 2) return 'rainbow';    // L/T 5+
        if (n >= 5)                             return 'rainbow';    // 5-in-a-line
        if (n === 4 && matchGroup.dir === 'H')  return 'stripeH';
        if (n === 4 && matchGroup.dir === 'V')  return 'stripeV';
        return null;
    },

    // ── match processing ─────────────────────────────────────────────────────
    _processMatches: function(matches) {
        if (matches.length === 0) {
            // No more cascades
            this._animating    = false;
            this._cascadeDepth = 0;

            // Check win condition
            if (this._score >= this._target) {
                this._gameState  = 'complete';
                this._overlayTick = 0;
                this._lblOverlay.setString('LEVEL COMPLETE!');
                this._lblOverlay.setVisible(true);
                this._lblSub.setString('Tap to continue');
                this._lblSub.setVisible(true);
                MatchThreeSound.levelup();
                return;
            }
            // Check game over
            if (this._moves <= 0) {
                this._askRevive();
                return;
            }
            // Check if board is stuck
            if (!this._hasValidMoves()) {
                this._shuffling   = true;
                this._shuffleTick = 0;
            }
            return;
        }

        // Add score
        var addedScore = 0;
        for (var m = 0; m < matches.length; m++) {
            var len   = Math.min(matches[m].cells.length, M3_SCORE_TABLE.length - 1);
            var base  = M3_SCORE_TABLE[len] || 50;
            var mult  = 1 + this._cascadeDepth * 0.5;
            addedScore += Math.floor(base * mult);
        }
        this._score += addedScore;

        // Spawn score floater ở tâm của match group đầu tiên
        if (addedScore > 0 && matches.length > 0) {
            var fc0 = matches[0].cells;
            var fsx = 0, fsy = 0;
            for (var fci = 0; fci < fc0.length; fci++) {
                fsx += M3_BOARD_X + fc0[fci].c * M3_CELL + M3_CELL / 2;
                fsy += M3_BOARD_Y + fc0[fci].r * M3_CELL + M3_CELL / 2;
            }
            fsx /= fc0.length;
            fsy /= fc0.length;
            var floatTxt = '+' + addedScore;
            if (this._cascadeDepth > 0) floatTxt += ' x' + (this._cascadeDepth + 1) + '!';
            this._spawnFloater(fsx, fsy, floatTxt);
        }

        // Cascade indicator — cho người chơi thấy chain đang xảy ra
        if (this._cascadeDepth > 0 && this._comboLbl) {
            var cascColors = [
                cc.color(255, 255, 100),   // depth 1
                cc.color(255, 180,  50),   // depth 2
                cc.color(255, 100,  50)    // depth 3+
            ];
            var cIdx = Math.min(this._cascadeDepth - 1, cascColors.length - 1);
            this._comboLbl.setString('CHAIN x' + (this._cascadeDepth + 1) + '!');
            this._comboLbl.setColor(cascColors[cIdx]);
            this._comboLbl.setVisible(true);
            this._comboLbl.setOpacity(255);
            this._comboLblLife = 90;
        }

        // Play appropriate sound
        var maxLen = 0;
        for (var mi = 0; mi < matches.length; mi++)
            if (matches[mi].cells.length > maxLen) maxLen = matches[mi].cells.length;

        if (this._cascadeDepth > 0) {
            MatchThreeSound.cascade();
        } else if (maxLen >= 5) {
            MatchThreeSound.match5();
        } else if (maxLen === 4) {
            MatchThreeSound.match4();
        } else {
            MatchThreeSound.match3();
        }

        // Start flash phase
        this._flashList  = [];
        for (var mg = 0; mg < matches.length; mg++) {
            for (var ci = 0; ci < matches[mg].cells.length; ci++) {
                this._flashList.push({
                    r: matches[mg].cells[ci].r,
                    c: matches[mg].cells[ci].c
                });
            }
        }
        this._flashTick  = 0;
        this._flashPhase = 1; // flashing

        // Determine which special gems to create (only on first cascade)
        this._specialsToCreate = [];
        if (this._cascadeDepth === 0 && this._swapping) {
            for (var sm = 0; sm < matches.length; sm++) {
                var sp = this._determineSpecial(matches[sm], this._swapping.r1, this._swapping.c1);
                if (sp) {
                    // Place special at the swapped-from cell if it's in this match
                    var targetR = this._swapping.r1, targetC = this._swapping.c1;
                    var inMatch = false;
                    for (var sc = 0; sc < matches[sm].cells.length; sc++) {
                        if (matches[sm].cells[sc].r === targetR && matches[sm].cells[sc].c === targetC) {
                            inMatch = true; break;
                        }
                    }
                    if (!inMatch) {
                        targetR = this._swapping.r2;
                        targetC = this._swapping.c2;
                    }
                    this._specialsToCreate.push({ r: targetR, c: targetC, sp: sp });
                }
            }
        }

        this._pendingRemoveList = this._flashList.slice();
        this._updateHUD();
    },

    // ── special gem activation ────────────────────────────────────────────────
    _activateSpecial: function(r, c) {
        var gem = this._board[r][c];
        if (!gem || !gem.special) return [];
        var cells = [];
        var i;

        if (gem.special === 'stripeH') {
            // Clear whole row
            for (i = 0; i < M3_COLS; i++) cells.push({ r: r, c: i });
        } else if (gem.special === 'stripeV') {
            // Clear whole column
            for (i = 0; i < M3_ROWS; i++) cells.push({ r: i, c: c });
        } else if (gem.special === 'bomb') {
            // 3x3 explosion
            for (var dr = -1; dr <= 1; dr++) {
                for (var dc = -1; dc <= 1; dc++) {
                    var nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < M3_ROWS && nc >= 0 && nc < M3_COLS)
                        cells.push({ r: nr, c: nc });
                }
            }
        } else if (gem.special === 'rainbow') {
            // Clear all gems of the most common adjacent type
            var colorType = this._mostCommonType();
            for (var rr = 0; rr < M3_ROWS; rr++)
                for (var cc2 = 0; cc2 < M3_COLS; cc2++)
                    if (this._board[rr][cc2].type === colorType)
                        cells.push({ r: rr, c: cc2 });
        }
        return cells;
    },

    _mostCommonType: function() {
        var count = new Array(M3_GEM_TYPES).fill(0);
        for (var r = 0; r < M3_ROWS; r++)
            for (var c = 0; c < M3_COLS; c++) {
                var t = this._board[r][c].type;
                if (t < M3_GEM_TYPES) count[t]++;
            }
        var best = 0;
        for (var i = 1; i < M3_GEM_TYPES; i++)
            if (count[i] > count[best]) best = i;
        return best;
    },

    // ── remove matched cells and spawn particles ─────────────────────────────
    _removeMatched: function() {
        var list = this._pendingRemoveList || [];

        // Activate any specials in the list first
        var extraCells = [];
        for (var i = 0; i < list.length; i++) {
            var gem = this._board[list[i].r][list[i].c];
            if (gem && gem.special) {
                var extra = this._activateSpecial(list[i].r, list[i].c);
                for (var e = 0; e < extra.length; e++) {
                    // Avoid duplicates
                    var dup = false;
                    for (var x = 0; x < list.length; x++)
                        if (list[x].r === extra[e].r && list[x].c === extra[e].c) { dup = true; break; }
                    if (!dup) extraCells.push(extra[e]);
                }
            }
        }
        for (var ei = 0; ei < extraCells.length; ei++) list.push(extraCells[ei]);

        // Create specials at marked positions (before removal)
        for (var si = 0; si < (this._specialsToCreate || []).length; si++) {
            var sc = this._specialsToCreate[si];
            // Will be re-set as a special gem after removal
        }

        // Spawn particles and null out cells
        for (var j = 0; j < list.length; j++) {
            var r = list[j].r, c = list[j].c;
            var g = this._board[r][c];
            if (!g) continue;
            var cx = M3_BOARD_X + c * M3_CELL + M3_CELL / 2;
            var cy = M3_BOARD_Y + r * M3_CELL + M3_CELL / 2;
            this._spawnParticles(cx, cy, g.type);
            this._board[r][c] = null;
        }

        // Place special gems (override null at their positions)
        for (var spi = 0; spi < (this._specialsToCreate || []).length; spi++) {
            var sp = this._specialsToCreate[spi];
            var typeMap = { stripeH: 6, stripeV: 7, bomb: 8, rainbow: 9 };
            this._board[sp.r][sp.c] = {
                type: typeMap[sp.sp] !== undefined ? this._board[sp.r] && this._board[sp.r][sp.c] ? this._board[sp.r][sp.c].type : 0 : 0,
                special: sp.sp,
                fall: false, fallFrom: 0, fallProg: 1, swapProg: 0, swapDir: null
            };
            // Set visual type to match special
            if (sp.sp === 'stripeH') this._board[sp.r][sp.c].type = 6;
            else if (sp.sp === 'stripeV') this._board[sp.r][sp.c].type = 7;
            else if (sp.sp === 'bomb')    this._board[sp.r][sp.c].type = 8;
            else if (sp.sp === 'rainbow') this._board[sp.r][sp.c].type = 9;
        }
        this._specialsToCreate = [];
    },

    // ── gravity / fill ───────────────────────────────────────────────────────
    _applyGravity: function() {
        var didFall = false;
        for (var c = 0; c < M3_COLS; c++) {
            // Compact non-null gems downward (increasing row index = visually down)
            var col = [];
            for (var r = 0; r < M3_ROWS; r++)
                if (this._board[r][c]) col.push(this._board[r][c]);

            // Fill from top with new gems
            var newCount = M3_ROWS - col.length;
            for (var n = 0; n < newCount; n++) {
                col.unshift({
                    type: Math.floor(Math.random() * M3_GEM_TYPES),
                    special: false,
                    fall: true,
                    fallFrom: M3_BOARD_Y - (newCount - n) * M3_CELL,
                    fallProg: 0,
                    swapProg: 0, swapDir: null
                });
                didFall = true;
            }

            // Set fall animation for gems that dropped
            for (var r2 = 0; r2 < M3_ROWS; r2++) {
                this._board[r2][c] = col[r2];
                if (col[r2].fall) didFall = true;
            }
        }
        return didFall;
    },

    // ── valid move check ─────────────────────────────────────────────────────
    _hasValidMoves: function() {
        for (var r = 0; r < M3_ROWS; r++) {
            for (var c = 0; c < M3_COLS; c++) {
                // Try swap right
                if (c + 1 < M3_COLS) {
                    this._doSwap(r, c, r, c + 1);
                    var m = this._findAllMatches();
                    this._doSwap(r, c, r, c + 1);
                    if (m.length > 0) return true;
                }
                // Try swap down
                if (r + 1 < M3_ROWS) {
                    this._doSwap(r, c, r + 1, c);
                    var m2 = this._findAllMatches();
                    this._doSwap(r, c, r + 1, c);
                    if (m2.length > 0) return true;
                }
            }
        }
        return false;
    },

    // Số lần xáo tối đa trước khi tự tay dựng một nước đi. Xáo ngẫu nhiên gần như
    // luôn ra nước đi sau một hai lần, nhưng gần như luôn thì vẫn khác với luôn:
    // bàn còn ít màu hoặc dày ô special thì có thể xáo mãi không ra. Bản cũ gọi
    // đệ quy không có trần — đúng cái bàn đó là tràn ngăn xếp và sập game.
    M3_SHUFFLE_TRIES: 24,

    _shuffleBoard: function() {
        for (var attempt = 0; attempt < this.M3_SHUFFLE_TRIES; attempt++) {
            // Fisher-Yates shuffle of all types, keeping specials in place
            var types = [];
            for (var r = 0; r < M3_ROWS; r++)
                for (var c = 0; c < M3_COLS; c++)
                    if (!this._board[r][c].special)
                        types.push(this._board[r][c].type);

            for (var i = types.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1));
                var tmp = types[i]; types[i] = types[j]; types[j] = tmp;
            }

            var idx = 0;
            for (var r2 = 0; r2 < M3_ROWS; r2++)
                for (var c2 = 0; c2 < M3_COLS; c2++)
                    if (!this._board[r2][c2].special)
                        this._board[r2][c2].type = types[idx++];

            if (this._hasValidMoves()) return;
        }

        this._forceValidMove();
    },

    // Lối thoát cuối: đặt tay ba ô để chắc chắn có ít nhất một nước đi.
    // (0,0) và (0,1) cùng màu T, (1,2) cũng màu T — đổi chỗ (0,2) với (1,2) là
    // thành hàng ba. Ghi đè cả ô special nếu cần: mất một viên đặc biệt vẫn hơn
    // là bàn cờ chết đứng.
    _forceValidMove: function() {
        var T = Math.floor(Math.random() * M3_GEM_TYPES);
        var U = (T + 1) % M3_GEM_TYPES;
        var plant = [
            { r: 0, c: 0, t: T }, { r: 0, c: 1, t: T },
            { r: 0, c: 2, t: U }, { r: 1, c: 2, t: T }
        ];
        for (var k = 0; k < plant.length; k++) {
            var p = plant[k];
            if (!this._board[p.r] || !this._board[p.r][p.c]) continue;
            this._board[p.r][p.c].type    = p.t;
            this._board[p.r][p.c].special = false;
        }
        cc.log('MatchThree: xao ' + this.M3_SHUFFLE_TRIES +
               ' lan khong ra nuoc di, da dung tay mot nuoc');
    },

    // ── career stats (localStorage) ──────────────────────────────────────────
    // localStorage có thể throw trong một số runtime; bọc try/catch để an toàn.
    _loadCareer: function() {
        try {
            this._careerBest   = parseInt(localStorage.getItem('m3_bestScore') || '0', 10) || 0;
            this._careerBestLv = parseInt(localStorage.getItem('m3_bestLevel') || '0', 10) || 0;
            this._careerGames  = parseInt(localStorage.getItem('m3_games')     || '0', 10) || 0;
        } catch(e) {
            this._careerBest = this._careerBestLv = this._careerGames = 0;
        }
    },

    _saveCareer: function(won) {
        try {
            if (this._score > this._careerBest) {
                this._careerBest = this._score;
                localStorage.setItem('m3_bestScore', String(this._careerBest));
            }
            if (this._level > this._careerBestLv) {
                this._careerBestLv = this._level;
                localStorage.setItem('m3_bestLevel', String(this._careerBestLv));
            }
            this._careerGames++;
            localStorage.setItem('m3_games', String(this._careerGames));
        } catch(e) {}
    },

    // ── hint system ──────────────────────────────────────────────────────────
    // Trả về nước đi đầu tiên hợp lệ — cùng logic với _hasValidMoves nhưng
    // trả về toạ độ thay vì boolean, để vẽ highlight.
    _findValidMove: function() {
        for (var r = 0; r < M3_ROWS; r++) {
            for (var c = 0; c < M3_COLS; c++) {
                if (c + 1 < M3_COLS) {
                    this._doSwap(r, c, r, c + 1);
                    var m1 = this._findAllMatches();
                    this._doSwap(r, c, r, c + 1);
                    if (m1.length > 0) return { r1: r, c1: c, r2: r, c2: c + 1 };
                }
                if (r + 1 < M3_ROWS) {
                    this._doSwap(r, c, r + 1, c);
                    var m2 = this._findAllMatches();
                    this._doSwap(r, c, r + 1, c);
                    if (m2.length > 0) return { r1: r, c1: c, r2: r + 1, c2: c };
                }
            }
        }
        return null;
    },

    // ── floater score popups ─────────────────────────────────────────────────
    _spawnFloater: function(canvasX, canvasY, text) {
        if (!this._floaterPool) return;
        for (var i = 0; i < this._floaterPool.length; i++) {
            var f = this._floaterPool[i];
            if (f.active) continue;
            f.active   = true;
            f.canvasX  = canvasX;
            f.canvasY  = canvasY;
            f.life     = M3_FLOATER_LIFE;
            f.maxLife  = M3_FLOATER_LIFE;
            f.label.setString(text);
            f.label.setVisible(true);
            f.label.setOpacity(255);
            f.label.setPosition(cc.p(canvasX, this._H - canvasY));
            return;
        }
        // Pool đầy — không spawn (hiếm gặp, bỏ qua an toàn)
    },

    _updateFloaters: function() {
        if (!this._floaterPool) return;
        for (var i = 0; i < this._floaterPool.length; i++) {
            var f = this._floaterPool[i];
            if (!f.active) continue;
            // Tịnh tiến lên: canvas Y giảm = màn hình Y tăng (y-down vs y-up)
            f.canvasY -= 1.2;
            f.life--;
            var alpha = f.life < 20 ? Math.floor(f.life / 20 * 255) : 255;
            f.label.setOpacity(alpha);
            f.label.setPosition(cc.p(f.canvasX, this._H - f.canvasY));
            if (f.life <= 0) {
                f.active = false;
                f.label.setVisible(false);
            }
        }
    },

    // ── cascade label ────────────────────────────────────────────────────────
    _updateComboLbl: function() {
        if (this._comboLblLife <= 0) return;
        this._comboLblLife--;
        if (this._comboLblLife < 30 && this._comboLbl) {
            this._comboLbl.setOpacity(Math.floor(this._comboLblLife / 30 * 255));
        }
        if (this._comboLblLife <= 0 && this._comboLbl) {
            this._comboLbl.setVisible(false);
        }
    },

    // ── hint update ──────────────────────────────────────────────────────────
    _updateHint: function() {
        if (this._gameState !== 'play' || this._animating || this._shuffling) {
            // Xóa hint khi board đang bận; sẽ tính lại khi rảnh
            this._hintTick = 0;
            this._hintPair = null;
            return;
        }
        this._hintTick++;
        // Chỉ tính _findValidMove một lần sau khi chờ đủ để tránh lag
        if (this._hintTick >= M3_HINT_DELAY && !this._hintPair) {
            this._hintPair = this._findValidMove();
        }
    },

    // ── particle spawning ────────────────────────────────────────────────────
    _spawnParticles: function(cx, cy, type) {
        var col = M3_COLORS[Math.min(type, M3_COLORS.length - 1)];
        for (var i = 0; i < 8; i++) {
            var angle = (i / 8) * Math.PI * 2;
            var speed = 60 + Math.random() * 80;
            this._particles.push({
                x:  cx,
                y:  cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                r:  4 + Math.random() * 4,
                color: col,
                life: 30 + Math.floor(Math.random() * 20),
                maxLife: 50
            });
        }
    },

    _updateParticles: function(dt) {
        var i = 0;
        while (i < this._particles.length) {
            var p = this._particles[i];
            p.x   += p.vx * dt;
            p.y   += p.vy * dt;
            p.vy  += 300 * dt; // gravity (canvas-y goes down, so positive = down)
            p.life--;
            if (p.life <= 0) {
                this._particles.splice(i, 1);
            } else {
                i++;
            }
        }
    },

    // ── fireworks (victory) ───────────────────────────────────────────────────
    _spawnFirework: function() {
        var cx  = 50 + Math.random() * (this._W - 100);
        var cy  = 30 + Math.random() * (this._H * 0.65);
        var col = M3_COLORS[Math.floor(Math.random() * M3_GEM_TYPES)];
        for (var i = 0; i < 16; i++) {
            var angle = (i / 16) * Math.PI * 2;
            var speed = 80 + Math.random() * 120;
            this._fireworks.push({
                x: cx, y: cy,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                r: 3 + Math.random() * 3,
                color: col,
                life: 40 + Math.floor(Math.random() * 30),
                maxLife: 70
            });
        }
    },

    _updateFireworks: function(dt) {
        var i = 0;
        while (i < this._fireworks.length) {
            var p = this._fireworks[i];
            p.x   += p.vx * dt;
            p.y   += p.vy * dt;
            p.vy  += 120 * dt;
            p.life--;
            if (p.life <= 0) {
                this._fireworks.splice(i, 1);
            } else {
                i++;
            }
        }
    },

    // ── main update ───────────────────────────────────────────────────────────
    update: function(dt) {
        this._animTick++;
        this._dn.clear();
        this._update(dt);
        this._drawAll();
    },

    _update: function(dt) {
        this._updateParticles(dt);
        this._updateFloaters();
        this._updateComboLbl();
        this._updateHint();

        if (this._gameState === 'win') {
            this._celebTick++;
            if (this._celebTick % 40 === 0) this._spawnFirework();
            this._updateFireworks(dt);
            return;
        }

        // 'overad' đứng chung với hai cái kia: bảng kết thúc đã hiện và đang chờ
        // quảng cáo chèn bật lên, bàn cờ phải tiếp tục đóng băng như lúc chưa bấm.
        if (this._gameState === 'complete' || this._gameState === 'over' ||
            this._gameState === 'overad') {
            this._overlayTick++;
            return;
        }

        // Shuffle animation
        if (this._shuffling) {
            this._shuffleTick++;
            if (this._shuffleTick > 60) {
                this._shuffleBoard();
                this._shuffling   = false;
                this._shuffleTick = 0;
                this._animating   = false;
                if (this._lblShuffle) this._lblShuffle.setVisible(false);
            }
            return;
        }

        if (!this._animating) return;

        // Phase: swap animation
        if (this._swapping && this._swapping.prog < 1) {
            this._swapping.prog += 0.12;
            if (this._swapping.prog >= 1) {
                this._swapping.prog = 1;
                this._swapping = null;
                // Now process the pending matches
                this._flashPhase = 0;
                this._processMatches(this._pendingMatches || []);
            }
            return;
        }

        // Phase: flash animation
        if (this._flashPhase === 1) {
            this._flashTick++;
            if (this._flashTick > 18) {
                this._flashPhase = 2;
                this._removeMatched();
                this._flashList  = [];
                this._flashTick  = 0;
            }
            return;
        }

        // Phase: gravity / fall
        if (this._flashPhase === 2 || this._falling) {
            this._flashPhase = 0;
            this._falling    = true;
            this._fallTick++;

            // Animate fall progress on all falling gems
            var stillFalling = false;
            for (var r = 0; r < M3_ROWS; r++) {
                for (var c = 0; c < M3_COLS; c++) {
                    var g = this._board[r][c];
                    if (g && g.fall) {
                        g.fallProg += 0.12;
                        if (g.fallProg >= 1) { g.fallProg = 1; g.fall = false; }
                        else stillFalling = true;
                    }
                }
            }

            if (!stillFalling) {
                // Apply actual gravity to fill nulls
                if (this._boardHasNulls()) {
                    this._applyGravity();
                } else {
                    this._falling  = false;
                    this._fallTick = 0;
                    this._cascadeDepth++;
                    // Check for cascade matches
                    var cascade = this._findAllMatches();
                    if (cascade.length > 0) {
                        this._processMatches(cascade);
                    } else {
                        this._processMatches([]);
                    }
                }
            }
        }
    },

    _boardHasNulls: function() {
        for (var r = 0; r < M3_ROWS; r++)
            for (var c = 0; c < M3_COLS; c++)
                if (!this._board[r][c]) return true;
        return false;
    },

    // ── drawing ───────────────────────────────────────────────────────────────
    _drawAll: function() {
        this._drawBackground();
        this._drawBoard();
        this._drawParticles();

        if (this._gameState === 'win') {
            this._drawFireworks();
            this._drawVictoryBanner();
        }

        if (this._shuffling) {
            this._drawShuffleOverlay();
        }

        // Kể cả 'overad': bỏ nó ra là tấm nền mờ + khung của bảng kết thúc biến mất
        // ngay khi người chơi vừa chạm, rồi quảng cáo mới che màn — nhấp nháy một
        // nhịp thấy lại bàn cờ, trông như game vừa nhận nhầm cú chạm.
        if (this._gameState === 'complete' || this._gameState === 'over' ||
            this._gameState === 'overad') {
            this._drawOverlay();
        }
    },

    _drawBackground: function() {
        // Theme theo cụm 3 level — mỗi nhóm có bảng màu riêng để tạo cảm giác
        // tiến vào một thế giới mới (Space → Crystal → Magma → Final)
        var themeIdx = Math.min(3, Math.floor((this._level - 1) / 3));
        var T  = M3_THEMES[themeIdx];

        this._fr(0, 0, this._W, this._H,
                 cc.color(T.bg[0],    T.bg[1],    T.bg[2],    255));
        this._fr(0, 0, this._W, 36,
                 cc.color(T.hud[0],   T.hud[1],   T.hud[2],   255));

        var bx = M3_BOARD_X - 4, by = M3_BOARD_Y - 4;
        var bw = M3_COLS * M3_CELL + 8, bh = M3_ROWS * M3_CELL + 8;
        this._fr(bx, by, bw, bh, cc.color(T.sur[0], T.sur[1], T.sur[2], 255));

        var panelX = M3_BOARD_X + M3_COLS * M3_CELL + 10;
        this._fr(panelX, M3_BOARD_Y, this._W - panelX - 4, M3_ROWS * M3_CELL,
                 cc.color(T.panel[0], T.panel[1], T.panel[2], 255));
    },

    _drawBoard: function() {
        for (var r = 0; r < M3_ROWS; r++) {
            for (var c = 0; c < M3_COLS; c++) {
                this._drawCell(r, c);
            }
        }
    },

    _drawCell: function(r, c) {
        var cellX = M3_BOARD_X + c * M3_CELL;
        var cellY = M3_BOARD_Y + r * M3_CELL;

        // Cell background — màu theo theme hiện tại để tạo đồng bộ thế giới
        var themeIdx = Math.min(3, Math.floor((this._level - 1) / 3));
        var TC = M3_THEMES[themeIdx];
        var bgColor = ((r + c) % 2 === 0)
            ? cc.color(TC.c0[0], TC.c0[1], TC.c0[2], 255)
            : cc.color(TC.c1[0], TC.c1[1], TC.c1[2], 255);
        this._fr(cellX, cellY, M3_CELL, M3_CELL, bgColor);

        var gem = this._board[r][c];
        if (!gem) return;

        // Compute actual draw position (for fall / swap animation)
        var drawX = cellX;
        var drawY = cellY;

        if (gem.fall && gem.fallProg < 1) {
            var targetY = cellY;
            var fromY   = gem.fallFrom;
            var prog    = this._easeOut(gem.fallProg);
            drawY = fromY + (targetY - fromY) * prog;
        }

        if (this._swapping) {
            var sw = this._swapping;
            var dx = 0, dy = 0;
            var prog2 = this._easeOut(sw.prog);
            if (r === sw.r1 && c === sw.c1) {
                dx = (sw.c2 - sw.c1) * M3_CELL * prog2;
                dy = (sw.r2 - sw.r1) * M3_CELL * prog2;
            } else if (r === sw.r2 && c === sw.c2) {
                dx = (sw.c1 - sw.c2) * M3_CELL * prog2;
                dy = (sw.r1 - sw.r2) * M3_CELL * prog2;
            }
            drawX += dx;
            drawY += dy;
        }

        // Flash: alternate bright white during flash phase
        var isFlashing = false;
        if (this._flashPhase === 1) {
            for (var fi = 0; fi < this._flashList.length; fi++) {
                if (this._flashList[fi].r === r && this._flashList[fi].c === c) {
                    isFlashing = true; break;
                }
            }
        }

        // Gem colors
        var baseCol = M3_COLORS[Math.min(gem.type, M3_COLORS.length - 1)];
        var gemColor;
        if (isFlashing && this._flashTick % 4 < 2) {
            gemColor = cc.color(255, 255, 255, 255);
        } else {
            gemColor = cc.color(baseCol[0], baseCol[1], baseCol[2], 255);
        }

        var cx = drawX + M3_CELL / 2;
        var cy = drawY + M3_CELL / 2;

        // Draw gem shape
        this._drawGemShape(gem.type, gem.special, cx, cy, gemColor);

        // Selection highlight
        if (this._selected && this._selected.row === r && this._selected.col === c) {
            this._sr(drawX + 2, drawY + 2, M3_CELL - 4, M3_CELL - 4,
                     cc.color(255, 255, 255, 255), 3);
        }

        // Keyboard cursor highlight
        if (this._cursor && this._cursor.row === r && this._cursor.col === c &&
            this._gameState === 'play' && !this._animating) {
            this._sr(drawX + 1, drawY + 1, M3_CELL - 2, M3_CELL - 2,
                     cc.color(200, 200, 255, 180), 2);
        }

        // Hint highlight: nhấp nháy vàng sau khi người chơi đứng yên M3_HINT_DELAY frame
        if (this._hintPair) {
            var hp = this._hintPair;
            var isHint = (hp.r1 === r && hp.c1 === c) || (hp.r2 === r && hp.c2 === c);
            if (isHint) {
                // Biên độ sin 0..1, tần số vừa đủ để thấy nhấp nháy
                var pulse = Math.floor((Math.sin(this._animTick * 0.12) * 0.5 + 0.5) * 200 + 55);
                this._sr(drawX + 2, drawY + 2, M3_CELL - 4, M3_CELL - 4,
                         cc.color(255, 255, 0, pulse), 3);
            }
        }
    },

    _drawGemShape: function(type, special, cx, cy, color) {
        if (special) {
            // Special gems have a distinct base + overlay
            switch (special) {
                case 'stripeH':
                    this._drawStripeH(cx, cy, color); return;
                case 'stripeV':
                    this._drawStripeV(cx, cy, color); return;
                case 'bomb':
                    this._drawBomb(cx, cy, color); return;
                case 'rainbow':
                    this._drawRainbow(cx, cy); return;
            }
        }

        switch (type % M3_GEM_TYPES) {
            case 0: this._drawCircle(cx, cy, color); break;   // Red
            case 1: this._drawSquare(cx, cy, color); break;   // Blue
            case 2: this._drawDiamond(cx, cy, color); break;  // Green
            case 3: this._drawTriangle(cx, cy, color); break; // Yellow
            case 4: this._drawHexagon(cx, cy, color); break;  // Purple
            case 5: this._drawCross(cx, cy, color); break;    // Orange
        }
    },

    // Red: filled circle
    _drawCircle: function(cx, cy, color) {
        this._fc(cx, cy, M3_GEM_R, color);
        // Highlight dot
        this._fc(cx - 5, cy - 5, 5, cc.color(255, 255, 255, 80));
    },

    // Blue: filled square
    _drawSquare: function(cx, cy, color) {
        var h = M3_GEM_R;
        this._fr(cx - h, cy - h, h * 2, h * 2, color);
        // Top-left highlight
        this._fr(cx - h, cy - h, h, 4, cc.color(255, 255, 255, 80));
        this._fr(cx - h, cy - h, 4, h, cc.color(255, 255, 255, 80));
    },

    // Green: diamond (rotated square — drawn as 4-point polygon)
    _drawDiamond: function(cx, cy, color) {
        var r = M3_GEM_R + 2;
        this._poly([
            [cx,     cy - r],
            [cx + r, cy    ],
            [cx,     cy + r],
            [cx - r, cy    ]
        ], color);
        // Inner highlight line
        this._poly([
            [cx,         cy - r * 0.5],
            [cx + r * 0.5, cy       ],
            [cx,         cy - r * 0.1]
        ], cc.color(255, 255, 255, 70));
    },

    // Yellow: upward-pointing triangle
    _drawTriangle: function(cx, cy, color) {
        var r = M3_GEM_R + 2;
        this._poly([
            [cx,          cy - r],
            [cx + r * 0.9, cy + r * 0.75],
            [cx - r * 0.9, cy + r * 0.75]
        ], color);
        // Highlight
        this._poly([
            [cx,          cy - r],
            [cx + r * 0.3, cy - r * 0.3],
            [cx - r * 0.3, cy - r * 0.3]
        ], cc.color(255, 255, 255, 70));
    },

    // Purple: hexagon (6-point polygon)
    _drawHexagon: function(cx, cy, color) {
        var r   = M3_GEM_R;
        var pts = [];
        for (var i = 0; i < 6; i++) {
            var angle = (i / 6) * Math.PI * 2 - Math.PI / 6;
            pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
        }
        this._poly(pts, color);
        // Inner circle highlight
        this._fc(cx - 4, cy - 4, 5, cc.color(255, 255, 255, 70));
    },

    // Orange: cross / plus shape (drawn as 2 overlapping rectangles)
    _drawCross: function(cx, cy, color) {
        var a = M3_GEM_R;
        var b = Math.floor(a * 0.38);
        // Horizontal bar
        this._fr(cx - a, cy - b, a * 2, b * 2, color);
        // Vertical bar
        this._fr(cx - b, cy - a, b * 2, a * 2, color);
        // Center highlight
        this._fr(cx - b + 2, cy - b + 2, (b - 2) * 2, (b - 2) * 2,
                 cc.color(255, 255, 255, 70));
    },

    // Special: striped horizontal (horizontal lines overlay)
    _drawStripeH: function(cx, cy, color) {
        this._drawCircle(cx, cy, color);
        // 3 white horizontal stripes
        var r = M3_GEM_R - 4;
        for (var i = -1; i <= 1; i++) {
            this._fr(cx - r, cy - 2 + i * 7, r * 2, 3, cc.color(255, 255, 255, 200));
        }
    },

    // Special: striped vertical
    _drawStripeV: function(cx, cy, color) {
        this._drawCircle(cx, cy, color);
        var r = M3_GEM_R - 4;
        for (var i = -1; i <= 1; i++) {
            this._fr(cx - 2 + i * 7, cy - r, 3, r * 2, cc.color(255, 255, 255, 200));
        }
    },

    // Special: bomb (dark circle with star shape)
    _drawBomb: function(cx, cy, color) {
        this._fc(cx, cy, M3_GEM_R, cc.color(40, 40, 40, 255));
        // Fuse spark
        this._fc(cx + M3_GEM_R - 5, cy - M3_GEM_R + 5, 4, cc.color(255, 200, 50, 255));
        // 4-point star
        var r = M3_GEM_R - 5;
        for (var i = 0; i < 4; i++) {
            var a = (i / 4) * Math.PI * 2;
            this._fr(
                cx + Math.cos(a) * r - 3,
                cy + Math.sin(a) * r - 3,
                6, 6, cc.color(255, 160, 0, 220));
        }
    },

    // Special: rainbow (cycling colors — use animTick for color shift)
    _drawRainbow: function(cx, cy) {
        var tick = this._animTick;
        // Draw 6 colored arcs approximated as circles at offsets
        for (var i = 0; i < 6; i++) {
            var angle = ((i / 6) + tick * 0.008) * Math.PI * 2;
            var r     = M3_GEM_R - 6;
            var col   = M3_COLORS[i];
            this._fc(
                cx + Math.cos(angle) * r,
                cy + Math.sin(angle) * r,
                6,
                cc.color(col[0], col[1], col[2], 230)
            );
        }
        this._fc(cx, cy, 6, cc.color(255, 255, 255, 200));
    },

    // ── particle drawing ─────────────────────────────────────────────────────
    _drawParticles: function() {
        for (var i = 0; i < this._particles.length; i++) {
            var p = this._particles[i];
            var alpha = Math.floor((p.life / p.maxLife) * 255);
            var col   = cc.color(p.color[0], p.color[1], p.color[2], alpha);
            this._fc(p.x, p.y, p.r, col);
        }
    },

    // ── firework drawing ─────────────────────────────────────────────────────
    _drawFireworks: function() {
        for (var i = 0; i < this._fireworks.length; i++) {
            var p    = this._fireworks[i];
            var alpha = Math.floor((p.life / p.maxLife) * 255);
            var col   = cc.color(p.color[0], p.color[1], p.color[2], alpha);
            this._fc(p.x, p.y, p.r, col);
        }
    },

    // ── victory banner ───────────────────────────────────────────────────────
    _drawVictoryBanner: function() {
        // Semi-transparent dark overlay
        this._fr(0, 0, this._W, this._H, cc.color(0, 0, 0, 140));
        // Trophy shape (rects only)
        var tx = this._W / 2, ty = this._H / 2 + 80;
        // Cup body
        this._fr(tx - 30, ty - 40, 60, 40, cc.color(255, 215, 0, 230));
        // Cup handles
        this._fr(tx - 40, ty - 35, 10, 25, cc.color(255, 215, 0, 200));
        this._fr(tx + 30, ty - 35, 10, 25, cc.color(255, 215, 0, 200));
        // Cup stem
        this._fr(tx - 8, ty, 16, 15, cc.color(255, 215, 0, 230));
        // Cup base
        this._fr(tx - 22, ty + 15, 44, 8, cc.color(255, 215, 0, 230));

        // Update label color cycling
        var colors = [
            cc.color(255, 100, 100),
            cc.color(255, 200, 50),
            cc.color(100, 255, 100),
            cc.color(100, 200, 255),
            cc.color(200, 100, 255),
            cc.color(255, 150, 100)
        ];
        var ci = Math.floor(this._celebTick / 8) % colors.length;
        this._lblOverlay.setColor(colors[ci]);
    },

    // ── overlay (complete / over) ────────────────────────────────────────────
    _drawOverlay: function() {
        var alpha = Math.min(180, this._overlayTick * 4);
        this._fr(0, 0, this._W, this._H, cc.color(0, 0, 0, alpha));

        if (this._overlayTick > 40) {
            // Panel
            var pw = 360, ph = 140;
            var px = (this._W - pw) / 2, py = (this._H - ph) / 2;
            this._fr(px, py, pw, ph, cc.color(30, 35, 60, 230));
            this._sr(px, py, pw, ph, cc.color(100, 120, 200, 255), 2);
        }
    },

    // ── shuffle overlay ──────────────────────────────────────────────────────
    _drawShuffleOverlay: function() {
        if (this._shuffleTick < 15) {
            if (this._lblShuffle) this._lblShuffle.setVisible(false);
            return;
        }
        var alpha = Math.min(160, (this._shuffleTick - 15) * 10);
        this._fr(M3_BOARD_X, M3_BOARD_Y, M3_COLS * M3_CELL, M3_ROWS * M3_CELL,
                 cc.color(0, 0, 0, alpha));
        // Progress bar — hiển thị dưới label "SHUFFLING!"
        var prog = this._shuffleTick / 60;
        var bw   = M3_COLS * M3_CELL * 0.6;
        var bx   = M3_BOARD_X + (M3_COLS * M3_CELL - bw) / 2;
        var by   = M3_BOARD_Y + M3_ROWS * M3_CELL / 2 + 10;
        this._fr(bx, by, bw, 14, cc.color(40, 40, 60, 255));
        this._fr(bx, by, bw * prog, 14, cc.color(100, 180, 255, 255));
        // Label "SHUFFLING!" nhấp nháy để người chơi biết game không bị treo
        if (this._lblShuffle) {
            this._lblShuffle.setVisible(true);
            var pulse = Math.floor((Math.sin(this._animTick * 0.15) * 0.5 + 0.5) * 100 + 155);
            this._lblShuffle.setOpacity(pulse);
        }
    },

    // ── HUD side-panel info ───────────────────────────────────────────────────
    // Right-panel level progress bar drawn via DrawNode
    _drawSidePanel: function() {
        var panelX = M3_BOARD_X + M3_COLS * M3_CELL + 14;
        var panelW = this._W - panelX - 8;
        var py     = M3_BOARD_Y + 10;

        // Score progress bar
        var pct = Math.min(1, this._score / this._target);
        this._fr(panelX, py, panelW, 14, cc.color(30, 35, 55, 255));
        this._fr(panelX, py, Math.floor(panelW * pct), 14, cc.color(80, 200, 120, 255));
        this._sr(panelX, py, panelW, 14, cc.color(80, 100, 150, 255), 1);

        // Level pips (2 baris × 5 pip)
        for (var i = 0; i < 10; i++) {
            var pipX = panelX + (i % 5) * (panelW / 5 + 1);
            var pipY = py + 22 + Math.floor(i / 5) * 14;
            var pip  = cc.color(
                i < this._level ? 80  : 35,
                i < this._level ? 180 : 45,
                i < this._level ? 100 : 55,
                255
            );
            this._fr(pipX, pipY, Math.floor(panelW / 5) - 2, 10, pip);
        }

        // Divider + career stats
        var divY  = py + 54;
        this._fr(panelX, divY, panelW, 1, cc.color(60, 80, 120, 180));

        var pcx = panelX + panelW / 2;
        // Cập nhật string và vị trí mỗi frame — đơn giản hơn caching
        if (this._lblCareerBest) {
            this._lblCareerBest.setString('BEST: ' + this._careerBest);
            this._lblCareerBest.setPosition(cc.p(pcx, this._H - (divY + 14)));
        }
        if (this._lblCareerLv) {
            this._lblCareerLv.setString('TOP LV: ' + this._careerBestLv);
            this._lblCareerLv.setPosition(cc.p(pcx, this._H - (divY + 28)));
        }
        if (this._lblCareerGames) {
            this._lblCareerGames.setString('GAMES: ' + this._careerGames);
            this._lblCareerGames.setPosition(cc.p(pcx, this._H - (divY + 42)));
        }
    },

    // Override _drawAll to include side panel
    // (called from update -> _drawAll)

    // ── ease helper ──────────────────────────────────────────────────────────
    _easeOut: function(t) {
        return 1 - (1 - t) * (1 - t);
    }

});

// Patch _drawAll to include side panel after background draw
MatchThreeGameLayer = MatchThreeGameLayer.extend({
    _drawAll: function() {
        this._drawBackground();
        this._drawSidePanel();
        this._drawBoard();
        this._drawParticles();

        if (this._gameState === 'win') {
            this._drawFireworks();
            this._drawVictoryBanner();
        }

        if (this._shuffling) {
            this._drawShuffleOverlay();
        }

        // Kể cả 'overad': bỏ nó ra là tấm nền mờ + khung của bảng kết thúc biến mất
        // ngay khi người chơi vừa chạm, rồi quảng cáo mới che màn — nhấp nháy một
        // nhịp thấy lại bàn cờ, trông như game vừa nhận nhầm cú chạm.
        if (this._gameState === 'complete' || this._gameState === 'over' ||
            this._gameState === 'overad') {
            this._drawOverlay();
        }
    }
});
