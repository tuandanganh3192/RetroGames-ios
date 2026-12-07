/**
 * AnimalGameLayer.js
 * Core game layer for Animal Link game.
 * Part 1: constants, state, ctor, BFS pathfinder, all game logic.
 * Part 2 (same file, appended): update loop, rendering, HUD, popup.
 */

// ── CONSTANTS ────────────────────────────────────────────────────────────────
var AN_HUD_H    = 40;                         // HUD bar height in px
var AN_BOARD_W  = 800;                        // screen width
var AN_BOARD_H  = 500 - AN_HUD_H;            // board area height = 460

// WAITAD: đang hiện popup hỏi hồi sinh (hoặc đang chờ quảng cáo qua màn đóng).
// Phải là trạng thái riêng để update ngừng đếm ngược đồng hồ trong lúc đó.
var AN_STATE = { PLAYING: 'playing', WIN: 'win', LOSE: 'lose', WAITAD: 'waitad' };

// Số giây tặng thêm khi hồi sinh. Đủ để dọn nốt vài cặp cuối, không đủ để coi
// như phát lại từ đầu.
var AN_REVIVE_TIME = 30;

// Hạt nổ ra sau mỗi cặp khớp
var AN_PARTICLE_COUNT      = 8;     // hạt mỗi ô bị xoá
// Banner xáo bàn — hiện lên để người chơi không nghĩ game đang lỗi
var AN_SHUFFLE_BANNER_TIME = 1.5;   // giây
// Khoá localStorage thống kê sự nghiệp
var AN_LS_GAMES            = 'an_games';
var AN_LS_BEST             = 'an_best';
var AN_LS_PAIRS            = 'an_pairs';

// ── GAME LAYER ────────────────────────────────────────────────────────────────
var AnimalGameLayer = cc.Layer.extend({

    // State fields (all set/reset in _initLevel)
    _dn:          null,   // cc.DrawNode
    _state:       null,   // AN_STATE value
    // true = layer sắp/đã bị bỏ. Callback quảng cáo về muộn phải bỏ qua, xem
    // _replayFromOverlay.
    _leaving:     false,
    _levelIndex:  0,      // 0-based level index into ANIMAL_LEVELS
    _grid:        null,   // 2D array [row][col] = animalTypeId or -1 (empty)
    _active:      null,   // 2D array [row][col] = true if cell is part of board shape
    _cols:        0,
    _rows:        0,
    _cs:          0,      // cell size (px)
    _offX:        0,      // board left edge X
    _offY:        0,      // board bottom edge Y (Cocos Y-up)
    _selected:    null,   // {row, col} or null — currently selected tile
    _score:       0,
    _timeLeft:    0,      // seconds remaining (float)
    _hintsLeft:   0,
    _comboStep:   0,      // consecutive matches
    _comboTimer:  0,      // seconds since last match
    _gameOver:    false,
    _path:        null,   // waypoints array for current path animation or null
    _pathTimer:   0,      // path animation timer
    _hintCells:   null,   // [{row,col},{row,col}] hint highlight pair or null
    _hintTimer:   0,      // hint flash timer
    _totalPairs:  0,      // total pairs at level start (for max score calc)
    _pairsLeft:   0,      // remaining pairs

    // HUD label nodes (built once in _buildHUD, updated via setString)
    _lblLevel:    null,
    _lblTimer:    null,
    _lblScore:    null,
    _lblHints:    null,

    // Popup label/button nodes (built once in _buildHUD, shown/hidden in _showResult/_hidePopup)
    _popupOverlay:   null,  // DrawNode for popup bg (separate from _dn)
    _lblPopupTitle:  null,
    _lblPopupScore:  null,
    _lblPopupBonus:  null,
    _lblPopupStars:  null,  // rating ASCII ("EXCELLENT!" / "GOOD!" / dst.) — không dùng Unicode
    _lblCareer:      null,  // thống kê sự nghiệp BEST / GAMES trong popup
    _popupBtns:      null,  // Array of {node: ccui.Text, action: function}

    // Extra UI
    _lblShuffle:         null,  // banner "SHUFFLE!" hiện giữa bàn khi bàn tự xáo

    // Kích thước cửa sổ — _addBackButton(this) đọc _H
    _W:                  0,
    _H:                  0,

    // Số sao tính lúc win/lose, dùng trực tiếp trong _drawStars thay vì parse Unicode từ label
    _stars:              0,

    // Đếm ngược hiện banner xáo bàn
    _shuffleBannerTimer: 0,

    // Hạt nổ sau mỗi cặp khớp
    _particles:          null,

    // Thống kê sự nghiệp đọc từ localStorage
    _career:             null,

    ctor: function() {
        this._super();

        // Kích thước thực của màn hình — _addBackButton(this) đọc this._H
        var ws = cc.director.getWinSize();
        this._W = ws.width;
        this._H = ws.height;

        // Tải thống kê sự nghiệp từ localStorage trước _buildHUD
        this._loadCareer();

        // DrawNode cho bàn cờ
        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 0);

        // DrawNode riêng cho popup — trên bàn cờ
        this._popupOverlay = new cc.DrawNode();
        this._popupOverlay.setVisible(false);
        this.addChild(this._popupOverlay, 10);

        this._popupBtns = [];
        this._particles = [];

        this._buildHUD();
        this._levelIndex = 0;
        this._initLevel(this._levelIndex);
        // Nút < BACK chuẩn dự án: đặt SAU _buildHUD để DrawNode của nó nằm trên HUD
        _addBackButton(this);
        this.scheduleUpdate();

        var self = this;

        // Touch listener (TOUCH_ALL_AT_ONCE — matches project pattern)
        var touchListener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function(touches) {
                if (!touches || touches.length === 0) return true;
                var touch = touches[0];
                if (self._gameOver) {
                    self._handlePopupTouch(touch);
                    return true;
                }
                var loc = touch.getLocation();
                self._onTouch(loc.x, loc.y);
                return true;
            }
        });
        cc.eventManager.addListener(touchListener, this);

        var keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function(keyCode) { self._onKey(keyCode); }
        });
        cc.eventManager.addListener(keyListener, this);
    },

    onExit: function() {
        // Chốt bắt-hết cho callback quảng cáo của _replayFromOverlay: game này rời màn
        // qua nút "< BACK" dùng chung (_showExitPopup, nằm ngoài file này) nên không có
        // một hàm thoát riêng để cắm cờ. Đặt ở đây là an toàn: quảng cáo toàn màn là
        // View của Android nằm ngoài cocos, nó KHÔNG làm node rời sân khấu, nên onExit
        // chỉ chạy khi cảnh thật sự bị bỏ.
        this._leaving = true;

        this._super();
        cc.eventManager.removeListeners(cc.EventListener.TOUCH_ALL_AT_ONCE);
        cc.eventManager.removeListeners(cc.EventListener.KEYBOARD);
    },

    // ── HUD BUILD (called ONCE in ctor) ─────────────────────────────────────
    _buildHUD: function() {
        var fontSize = 20;
        var y = AN_BOARD_H + AN_HUD_H / 2;  // tâm dọc của thanh HUD

        // Nút < BACK do _addBackButton(this) tạo sau _buildHUD — không tạo lại ở đây

        this._lblLevel = new ccui.Text('LEVEL 1', res.FONT_GAME, fontSize);
        this._lblLevel.setAnchorPoint(cc.p(0, 0.5));
        this._lblLevel.setPosition(100, y);
        this.addChild(this._lblLevel, 5);

        this._lblTimer = new ccui.Text('TIME: 02:00', res.FONT_GAME, fontSize);
        this._lblTimer.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblTimer.setPosition(AN_BOARD_W / 2, y);
        this.addChild(this._lblTimer, 5);

        this._lblScore = new ccui.Text('SCORE: 0', res.FONT_GAME, fontSize);
        this._lblScore.setAnchorPoint(cc.p(1, 0.5));
        this._lblScore.setPosition(AN_BOARD_W - 140, y);
        this.addChild(this._lblScore, 5);

        this._lblHints = new ccui.Text('HINT x3', res.FONT_GAME, fontSize);
        this._lblHints.setAnchorPoint(cc.p(1, 0.5));
        this._lblHints.setPosition(AN_BOARD_W - 10, y);
        this.addChild(this._lblHints, 5);

        // Popup labels (hidden until _showResult called)
        this._lblPopupTitle = new ccui.Text('', res.FONT_GAME, 48);
        this._lblPopupTitle.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblPopupTitle.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 + 80);
        this._lblPopupTitle.setVisible(false);
        this.addChild(this._lblPopupTitle, 15);

        this._lblPopupScore = new ccui.Text('', res.FONT_GAME, 26);
        this._lblPopupScore.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblPopupScore.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 + 10);
        this._lblPopupScore.setVisible(false);
        this.addChild(this._lblPopupScore, 15);

        this._lblPopupBonus = new ccui.Text('', res.FONT_GAME, 22);
        this._lblPopupBonus.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblPopupBonus.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 - 20);
        this._lblPopupBonus.setVisible(false);
        this.addChild(this._lblPopupBonus, 15);

        // Rating text: "EXCELLENT!" / "GOOD!" / "CLEAR!" / "TRY AGAIN"
        // Dùng ASCII thuần — font_8bit.ttf không chứa ký tự Unicode ★☆
        this._lblPopupStars = new ccui.Text('', res.FONT_GAME, 24);
        this._lblPopupStars.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblPopupStars.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 - 50);
        this._lblPopupStars.setVisible(false);
        this.addChild(this._lblPopupStars, 15);

        // Thống kê sự nghiệp: "BEST: XXXX  GAMES: X"
        this._lblCareer = new ccui.Text('', res.FONT_GAME, 16);
        this._lblCareer.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblCareer.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 - 75);
        this._lblCareer.setColor(cc.color(180, 200, 255));
        this._lblCareer.setVisible(false);
        this.addChild(this._lblCareer, 15);

        // Banner "SHUFFLE!" — zOrder 12 (trên bàn, dưới popup) để luôn đọc được
        this._lblShuffle = new ccui.Text('SHUFFLE!', res.FONT_GAME, 34);
        this._lblShuffle.setAnchorPoint(cc.p(0.5, 0.5));
        this._lblShuffle.setPosition(AN_BOARD_W / 2, AN_BOARD_H / 2 + 20);
        this._lblShuffle.setColor(cc.color(255, 200, 50));
        this._lblShuffle.setVisible(false);
        this.addChild(this._lblShuffle, 12);
    },

    // ── HUD UPDATE (called every frame) ─────────────────────────────────────
    _updateHUD: function() {
        var cfg = ANIMAL_LEVELS[this._levelIndex];
        this._lblLevel.setString('LEVEL ' + (this._levelIndex + 1));
        this._lblScore.setString('SCORE: ' + this._score);
        this._lblHints.setString('HINT x' + this._hintsLeft);

        var t = Math.max(0, Math.ceil(this._timeLeft));
        var mm = Math.floor(t / 60);
        var ss = t % 60;
        var timeStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
        this._lblTimer.setString('TIME: ' + timeStr);

        // Timer color: red when <= 10 seconds
        if (this._timeLeft <= 10) {
            this._lblTimer.setColor(cc.color(255, 50, 50));
        } else {
            this._lblTimer.setColor(cc.color(255, 255, 255));
        }
    },

    // ── INIT LEVEL ──────────────────────────────────────────────────────────
    _initLevel: function(levelIndex) {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        var cfg = ANIMAL_LEVELS[levelIndex];
        this._levelIndex  = levelIndex;
        this._cols        = cfg.cols;
        this._rows        = cfg.rows;
        this._timeLeft    = cfg.timeLimit;
        this._hintsLeft   = cfg.hints;
        this._score       = 0;
        this._comboStep   = 0;
        this._comboTimer  = 0;
        this._selected    = null;
        this._path        = null;
        this._pathTimer   = 0;
        this._hintCells   = null;
        this._hintTimer   = 0;
        this._gameOver    = false;
        this._state       = AN_STATE.PLAYING;
        this._hidePopup();

        // Cell size: fit board in 760×420, min 8px
        this._cs = Math.max(8, Math.min(50, Math.floor(760 / cfg.cols), Math.floor(420 / cfg.rows)));

        // Board offset (centered in 800×460 board area)
        this._offX = Math.floor((AN_BOARD_W - this._cs * cfg.cols) / 2);
        this._offY = Math.floor((AN_BOARD_H - this._cs * cfg.rows) / 2);

        // Get active cells for this shape
        var activeCells = ANIMAL_BOARD_SHAPES.getActiveCells(cfg.shape, cfg.cols, cfg.rows);

        // Build _active and _grid arrays
        this._active = [];
        this._grid   = [];
        for (var r = 0; r < cfg.rows; r++) {
            this._active[r] = [];
            this._grid[r]   = [];
            for (var c = 0; c < cfg.cols; c++) {
                this._active[r][c] = false;
                this._grid[r][c]   = -1;
            }
        }
        for (var i = 0; i < activeCells.length; i++) {
            var cell = activeCells[i];
            this._active[cell.row][cell.col] = true;
        }

        // Place tiles: fill activeCells with pairs
        var n = activeCells.length;  // guaranteed even
        var types = cfg.animalTypes;
        var ids = [];
        var pairsNeeded = n / 2;
        for (var p = 0; p < pairsNeeded; p++) {
            var typeId = p % types;
            ids.push(typeId);
            ids.push(typeId);
        }
        // Fisher-Yates shuffle
        for (var s = ids.length - 1; s > 0; s--) {
            var j2 = Math.floor(Math.random() * (s + 1));
            var tmp = ids[s]; ids[s] = ids[j2]; ids[j2] = tmp;
        }
        for (var k = 0; k < activeCells.length; k++) {
            this._grid[activeCells[k].row][activeCells[k].col] = ids[k];
        }

        this._totalPairs = pairsNeeded;
        this._pairsLeft  = pairsNeeded;

        // Reset các trường mới — career KHÔNG reset (sự nghiệp xuyên màn)
        this._stars              = 0;
        this._shuffleBannerTimer = 0;
        this._particles          = [];
        if (this._lblShuffle) this._lblShuffle.setVisible(false);
    },

    // ── CELL COORDINATE HELPERS ─────────────────────────────────────────────
    // Returns Cocos Y-up center X of cell (col)
    _cellCX: function(col) {
        return this._offX + col * this._cs + this._cs / 2;
    },
    // Returns Cocos Y-up center Y of cell (row)  — row 0 = bottom of board
    _cellCY: function(row) {
        return this._offY + row * this._cs + this._cs / 2;
    },
    _isActive: function(r, c) {
        if (r < 0 || r >= this._rows || c < 0 || c >= this._cols) return false;
        return this._active[r][c];
    },
    // For BFS: a cell is empty/traversable if it's not an active tile with an animal,
    // OR if it's in the border corridor (row -1, row ROWS, col -1, col COLS)
    _isEmptyForPath: function(r, c) {
        // Border corridor: always passable
        if (r < 0 || r >= this._rows || c < 0 || c >= this._cols) {
            // Allow exactly 1 cell outside bounds on each side
            return (r >= -1 && r <= this._rows && c >= -1 && c <= this._cols);
        }
        // Inside grid: empty if inactive OR grid value is -1
        if (!this._active[r][c]) return true;
        return this._grid[r][c] === -1;
    },

    // ── BFS PATHFINDER ──────────────────────────────────────────────────────
    // Returns array of {row,col} waypoints (including both endpoints) or null
    _bfsPath: function(r1, c1, r2, c2) {
        // State: {row, col, dir, bends, prev}
        // dir: -1=none, 0=up, 1=down, 2=left, 3=right
        // bends: 0,1,2 (max 2)
        var DIRS = [[-1,0,0],[1,0,1],[0,-1,2],[0,1,3]]; // [dr, dc, dirId]

        var queue = [];
        var visited = {};  // key: "row,col,dir,bends"

        queue.push({ r: r1, c: c1, dir: -1, bends: 0, path: [{row:r1,col:c1}] });

        while (queue.length > 0) {
            var cur = queue.shift();

            for (var d = 0; d < DIRS.length; d++) {
                var dr = DIRS[d][0], dc = DIRS[d][1], newDir = DIRS[d][2];
                var nr = cur.r + dr, nc = cur.c + dc;

                // Check bounds (include 1-cell border corridor)
                if (nr < -1 || nr > this._rows || nc < -1 || nc > this._cols) continue;

                // Count bends
                var newBends = cur.bends;
                if (cur.dir !== -1 && newDir !== cur.dir) {
                    newBends++;
                }
                if (newBends > 2) continue;

                // Check if this is the target
                if (nr === r2 && nc === c2) {
                    var finalPath = cur.path.slice();
                    finalPath.push({row: nr, col: nc});
                    return finalPath;
                }

                // Must be traversable (empty or border corridor), skip source cell
                if (nr === r1 && nc === c1) continue;
                if (!this._isEmptyForPath(nr, nc)) continue;

                var key = nr + ',' + nc + ',' + newDir + ',' + newBends;
                if (visited[key]) continue;
                visited[key] = true;

                var newPath = cur.path.slice();
                newPath.push({row: nr, col: nc});
                queue.push({ r: nr, c: nc, dir: newDir, bends: newBends, path: newPath });
            }
        }
        return null;
    },

    // ── SOLVABILITY CHECK ───────────────────────────────────────────────────
    _checkSolvable: function() {
        // Collect all non-empty active cells
        var cells = [];
        for (var r = 0; r < this._rows; r++) {
            for (var c = 0; c < this._cols; c++) {
                if (this._active[r][c] && this._grid[r][c] !== -1) {
                    cells.push({row:r, col:c, type: this._grid[r][c]});
                }
            }
        }
        // Find any matching pair with a valid path
        for (var i = 0; i < cells.length; i++) {
            for (var j = i + 1; j < cells.length; j++) {
                if (cells[i].type === cells[j].type) {
                    var path = this._bfsPath(cells[i].row, cells[i].col, cells[j].row, cells[j].col);
                    if (path) return true;
                }
            }
        }
        return false;
    },

    // ── FIND HINT PAIR ──────────────────────────────────────────────────────
    _findHintPair: function() {
        var cells = [];
        for (var r = 0; r < this._rows; r++) {
            for (var c = 0; c < this._cols; c++) {
                if (this._active[r][c] && this._grid[r][c] !== -1) {
                    cells.push({row:r, col:c, type: this._grid[r][c]});
                }
            }
        }
        for (var i = 0; i < cells.length; i++) {
            for (var j = i + 1; j < cells.length; j++) {
                if (cells[i].type === cells[j].type) {
                    var path = this._bfsPath(cells[i].row, cells[i].col, cells[j].row, cells[j].col);
                    if (path) return [cells[i], cells[j]];
                }
            }
        }
        return null;
    },

    // ── HINT ────────────────────────────────────────────────────────────────
    _doHint: function() {
        if (this._hintsLeft <= 0 || this._state !== AN_STATE.PLAYING) return;
        var pair = this._findHintPair();
        if (!pair) return;
        this._hintsLeft--;
        this._hintCells = pair;
        this._hintTimer = 1.2;  // flash for 1.2 seconds
        AnimalSoundEngine.playHint();
    },

    // ── SHUFFLE ─────────────────────────────────────────────────────────────
    _doShuffle: function() {
        // Collect all non-empty active cells
        var cells = [];
        var types = [];
        for (var r = 0; r < this._rows; r++) {
            for (var c = 0; c < this._cols; c++) {
                if (this._active[r][c] && this._grid[r][c] !== -1) {
                    cells.push({row:r, col:c});
                    types.push(this._grid[r][c]);
                    this._grid[r][c] = -1;  // clear first
                }
            }
        }
        // Shuffle types
        for (var s = types.length - 1; s > 0; s--) {
            var jj = Math.floor(Math.random() * (s + 1));
            var tt = types[s]; types[s] = types[jj]; types[jj] = tt;
        }
        // Re-place
        for (var k = 0; k < cells.length; k++) {
            this._grid[cells[k].row][cells[k].col] = types[k];
        }
        AnimalSoundEngine.playShuffle();
        // Hiện banner nhìn thấy được: người chơi không biết BFS đang chạy bên dưới,
        // thấy bàn cờ đột nhiên đổi xong bảo im lặng thì sẽ tưởng game lỗi
        this._shuffleBannerTimer = AN_SHUFFLE_BANNER_TIME;
        if (this._lblShuffle) this._lblShuffle.setVisible(true);
    },

    // ── TRY MATCH ───────────────────────────────────────────────────────────
    _tryMatch: function(r1, c1, r2, c2) {
        if (this._grid[r1][c1] !== this._grid[r2][c2]) {
            AnimalSoundEngine.playInvalid();
            this._selected = null;
            return;
        }
        var path = this._bfsPath(r1, c1, r2, c2);
        if (!path) {
            AnimalSoundEngine.playInvalid();
            this._selected = null;
            return;
        }

        // Valid match
        AnimalSoundEngine.playMatch();
        this._selected = null;
        this._hintCells = null;

        // Show path animation
        this._path = path;
        this._pathTimer = 0.4;

        // Combo
        this._comboStep++;
        this._comboTimer = 2.0;
        var multiplier = Math.min(4, Math.pow(1.5, this._comboStep - 1));
        var gained = Math.round(100 * multiplier);
        this._score += gained;

        // Show combo text if multiplier > 1
        if (this._comboStep > 1) {
            var cx = (this._cellCX(c1) + this._cellCX(c2)) / 2;
            var cy = (this._cellCY(r1) + this._cellCY(r2)) / 2;
            this._spawnComboText('x' + multiplier.toFixed(1), cx, cy);
        }

        // Remove tiles
        this._grid[r1][c1] = -1;
        this._grid[r2][c2] = -1;
        this._pairsLeft--;

        // Hạt nổ ra từ hai ô vừa biến mất — juice nhỏ nhưng đủ để người chơi
        // cảm nhận được phản hồi ngay cả khi đường nối đã tắt
        this._spawnParticles(this._cellCX(c1), this._cellCY(r1));
        this._spawnParticles(this._cellCX(c2), this._cellCY(r2));

        // Check win
        if (this._pairsLeft === 0) {
            AnimalSoundEngine.playClear();
            var timeBonus = Math.floor(this._timeLeft * 10);
            this._score += timeBonus;
            var self2 = this;
            // Short delay before showing win popup
            this.scheduleOnce(function() { self2._winRound(); }, 0.5);
            return;
        }

        // Check solvable
        if (!this._checkSolvable()) {
            this._doShuffle();
        }
    },

    // ── TILE SELECTION / TOUCH ──────────────────────────────────────────────
    _onTileSelect: function(r, c) {
        if (this._state !== AN_STATE.PLAYING) return;
        if (!this._isActive(r, c) || this._grid[r][c] === -1) return;

        if (!this._selected) {
            this._selected = {row: r, col: c};
        } else if (this._selected.row === r && this._selected.col === c) {
            // Deselect same tile
            this._selected = null;
        } else {
            // Attempt match
            var r1 = this._selected.row, c1 = this._selected.col;
            this._tryMatch(r1, c1, r, c);
        }
    },

    _onTouch: function(x, y) {
        // Nút < BACK được xử lý bởi TOUCH_ONE_BY_ONE listener của _addBackButton(this)
        // — nó swallow touch trước khi TOUCH_ALL_AT_ONCE này nhận được
        // Check hint button (top-right area of HUD)
        var hintBtnX = AN_BOARD_W - 60, hintBtnY = AN_BOARD_H + AN_HUD_H / 2;
        if (Math.abs(x - hintBtnX) < 50 && Math.abs(y - hintBtnY) < 20) {
            this._doHint();
            return;
        }
        // Convert touch to grid cell
        var col = Math.floor((x - this._offX) / this._cs);
        var row = Math.floor((y - this._offY) / this._cs);
        if (row >= 0 && row < this._rows && col >= 0 && col < this._cols) {
            this._onTileSelect(row, col);
        }
    },

    _handlePopupTouch: function(touch) {
        // WAITAD = đã bấm RETRY/NEXT và đang chờ quảng cáo chèn bật lên (hoặc đang chờ
        // trả lời hồi sinh). Nuốt hết chạm ở đây, không thì cú chạm thứ hai trong nhịp
        // chờ đó lại xin thêm một quảng cáo nữa và dựng thêm một màn nữa.
        if (this._state === AN_STATE.WAITAD) return;
        if (!this._popupBtns || this._popupBtns.length === 0) return;
        var loc = touch.getLocation();
        for (var i = 0; i < this._popupBtns.length; i++) {
            var btn = this._popupBtns[i];
            var bx = btn.node.getPositionX(), by = btn.node.getPositionY();
            if (Math.abs(loc.x - bx) < 80 && Math.abs(loc.y - by) < 25) {
                btn.action();
                return;
            }
        }
    },

    // ── KEYBOARD ────────────────────────────────────────────────────────────
    _onKey: function(key) {
        if (key === cc.KEY.h || key === cc.KEY.H) {
            this._doHint();
        }
        // Arrow keys: TODO cursor movement (optional)
    },

    // ── HẾT VÁN / HỒI SINH ──────────────────────────────────────────────────

    /**
     * Qua màn. KHÔNG còn quảng cáo ở đây (#442).
     *
     * Trước đây chỗ này gọi CasualAds.roundEnded rồi mới _showResult, tức người chơi
     * vừa dọn sạch bàn cờ là ăn ngay quảng cáo toàn màn, còn bảng CLEAR! với số điểm
     * và số sao thì mãi sau mới thấy — mất trắng khoảnh khắc duy nhất họ đang chờ.
     *
     * Tệ hơn cái khó chịu: van giãn cách bên Java (minAdIntervalSeconds = 60) đóng
     * dấu mốc thời gian ngay lần chiếu đầu. Cú chiếu lúc thắng màn ăn luôn suất của
     * cú bấm NEXT/RETRY ngay sau đó — tức chỗ mình CỐ Ý đặt quảng cáo (nhịp chuyển
     * màn, người chơi đang chủ động rời bảng điểm) thì lần nào cũng bị chặn.
     *
     * Cú chiếu đã dời sang _replayFromOverlay, chỗ người chơi bấm nút đi tiếp.
     */
    _winRound: function() {
        this._showResult(true);
    },

    /**
     * Hết giờ. Mời xem quảng cáo có thưởng để được cộng thêm giờ.
     *
     * Tự dựng popup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng hai việc
     * "mời hồi sinh" và "chiếu quảng cáo chèn hết ván" vào một cửa — bấm NO là quảng
     * cáo chèn bật lên ngay, đè lên bảng TIME UP và ăn mất van 60 giây của cú bấm
     * RETRY (xem chú thích _winRound). Bỏ việc sau mà giữ việc trước thì chỉ còn
     * đường gọi thẳng _showRevivePopup. Phần đếm suất + canh giờ vẫn để
     * CasualAds._playRevive lo, KHÔNG chép sang đây.
     *
     * canRevive() hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
     * bấm WATCH sẽ chẳng có gì chiếu.
     */
    _askRevive: function() {
        var self = this;
        this._state = AN_STATE.WAITAD;

        var onRevive = function() { self._revive(); };
        var onEnd    = function() { self._showResult(false); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function() { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Bấm RETRY / NEXT trên bảng kết quả: xin một quảng cáo chèn TRƯỚC, màn mới chỉ
     * dựng trong callback. Đây là cú chạm CHỦ ĐỘNG rời bảng điểm — chỗ duy nhất trong
     * ván mà cắt ngang không cướp mất thứ người chơi đang xem.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded giữ nhịp chung cho cả
     * bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự tách khỏi nhịp
     * đó, sau muốn giãn ra phải đi sửa từng game một.
     *
     * Đổi state sang WAITAD NGAY dòng đầu: quảng cáo mất một nhịp mới bật lên, trong
     * nhịp đó người chơi kịp bấm thêm mấy cái nữa thành mấy lần xin quảng cáo chồng
     * nhau và mấy màn mới dựng đè lên nhau. _handlePopupTouch nuốt mọi cú chạm khi
     * đang ở WAITAD, nên bảng kết quả cứ đứng yên chờ.
     *
     * Hai chốt sau quảng cáo: người chơi có thể bấm BACK thoát ra trong lúc quảng cáo
     * đang che màn; lúc callback về thì layer này đã chết và _initLevel sẽ dựng lại
     * bàn cờ của một cảnh không còn được vẽ nữa.
     */
    _replayFromOverlay: function(levelIndex) {
        if (this._state === AN_STATE.WAITAD) return;
        this._state = AN_STATE.WAITAD;

        var self = this;
        CasualAds.roundEnded(function() {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._initLevel(levelIndex);
        });
    },

    // Hồi sinh = tặng thêm giờ, giữ nguyên bàn cờ và điểm đang có.
    _revive: function() {
        this._timeLeft = AN_REVIVE_TIME;
        this._state    = AN_STATE.PLAYING;
        this._gameOver = false;
    },

    // ── SHOW/HIDE POPUP ─────────────────────────────────────────────────────
    _showResult: function(win) {
        this._state    = win ? AN_STATE.WIN : AN_STATE.LOSE;
        this._gameOver = true;
        this._popupBtns = [];

        var cfg   = ANIMAL_LEVELS[this._levelIndex];
        var maxScore = this._totalPairs * 100 * 4 + Math.floor(cfg.timeLimit * 10);
        var stars = this._getStars(this._score, maxScore, win);

        if (win) {
            this._lblPopupTitle.setString('CLEAR!');
            this._lblPopupTitle.setColor(cc.color(80, 255, 80));
            var timeBonus = Math.floor(this._timeLeft * 10);
            this._lblPopupScore.setString('SCORE: ' + this._score);
            this._lblPopupBonus.setString('TIME BONUS: +' + timeBonus);
            // Lưu số sao vào _stars để _drawStars và _getStarsFromPopup dùng
            // Không dùng ký tự ★☆ vì font_8bit.ttf không có → hiện ô vuông
            this._stars = stars;
            var ratingStr = stars === 3 ? 'EXCELLENT!' : stars === 2 ? 'GOOD!' : 'CLEAR!';
            this._lblPopupStars.setString(ratingStr);
            this._lblPopupStars.setColor(stars === 3 ? cc.color(255, 220, 50) :
                                          stars === 2 ? cc.color(180, 255, 180) :
                                                        cc.color(200, 200, 200));
            AnimalSoundEngine.playWin();
        } else {
            this._lblPopupTitle.setString('TIME UP!');
            this._lblPopupTitle.setColor(cc.color(255, 60, 60));
            this._lblPopupScore.setString('SCORE: ' + this._score);
            this._lblPopupBonus.setString('');
            this._stars = 0;
            this._lblPopupStars.setString('TRY AGAIN');
            this._lblPopupStars.setColor(cc.color(160, 160, 160));
            AnimalSoundEngine.playLose();
        }

        this._lblPopupTitle.setVisible(true);
        this._lblPopupScore.setVisible(true);
        this._lblPopupBonus.setVisible(true);
        this._lblPopupStars.setVisible(true);
        this._popupOverlay.setVisible(true);

        // Cập nhật thống kê sự nghiệp — chạy một lần mỗi game (win hoặc lose)
        this._career.games++;
        // Số cặp thực sự khớp được trong ván này
        var pairsCleared = this._totalPairs - this._pairsLeft;
        this._career.totalPairs += pairsCleared;
        if (this._score > this._career.bestScore) {
            this._career.bestScore = this._score;
        }
        this._saveCareer();
        this._lblCareer.setString(
            'BEST: ' + this._career.bestScore + '  GAMES: ' + this._career.games
        );
        this._lblCareer.setVisible(true);

        // Create buttons
        var self = this;
        var btnY = AN_BOARD_H / 2 - 90;

        var retryBtn = new ccui.Text('RETRY', res.FONT_GAME, 22);
        retryBtn.setAnchorPoint(cc.p(0.5, 0.5));
        retryBtn.setPosition(win ? AN_BOARD_W/2 - 90 : AN_BOARD_W/2 - 70, btnY);
        this.addChild(retryBtn, 15);
        // KHÔNG _cleanupPopupBtns() rồi _initLevel() thẳng nữa (#442): cú chạm này đi
        // qua cửa quảng cáo chèn, xem _replayFromOverlay. Cũng đừng dọn nút sớm — bảng
        // kết quả phải đứng nguyên trong lúc chờ quảng cáo; _initLevel gọi _hidePopup
        // nên nút vẫn được dọn, chỉ là dọn ở đúng lúc màn mới dựng.
        this._popupBtns.push({ node: retryBtn, action: function() {
            self._replayFromOverlay(self._levelIndex);
        }});

        if (win && this._levelIndex < ANIMAL_LEVELS.length - 1) {
            var nextBtn = new ccui.Text('NEXT', res.FONT_GAME, 22);
            nextBtn.setAnchorPoint(cc.p(0.5, 0.5));
            nextBtn.setPosition(AN_BOARD_W/2 + 90, btnY);
            this.addChild(nextBtn, 15);
            // NEXT là chỗ đón cú quảng cáo đã dời khỏi _winRound: người chơi đã xem
            // xong điểm và sao, giờ mới chủ động sang màn kế.
            this._popupBtns.push({ node: nextBtn, action: function() {
                self._replayFromOverlay(self._levelIndex + 1);
            }});
        } else {
            var menuBtn = new ccui.Text('MENU', res.FONT_GAME, 22);
            menuBtn.setAnchorPoint(cc.p(0.5, 0.5));
            menuBtn.setPosition(win ? AN_BOARD_W/2 + 90 : AN_BOARD_W/2 + 70, btnY);
            this.addChild(menuBtn, 15);
            this._popupBtns.push({ node: menuBtn, action: function() {
                // Cờ cho callback quảng cáo của _replayFromOverlay biết layer sắp chết.
                self._leaving = true;
                GameUtils.backToMainScene();
            }});
        }
    },

    _hidePopup: function() {
        if (this._lblPopupTitle)  this._lblPopupTitle.setVisible(false);
        if (this._lblPopupScore)  this._lblPopupScore.setVisible(false);
        if (this._lblPopupBonus)  this._lblPopupBonus.setVisible(false);
        if (this._lblPopupStars)  this._lblPopupStars.setVisible(false);
        if (this._lblCareer)      this._lblCareer.setVisible(false);
        if (this._popupOverlay)   this._popupOverlay.setVisible(false);
        this._cleanupPopupBtns();
    },

    _cleanupPopupBtns: function() {
        if (this._popupBtns) {
            for (var i = 0; i < this._popupBtns.length; i++) {
                if (this._popupBtns[i].node && this._popupBtns[i].node.getParent()) {
                    this._popupBtns[i].node.removeFromParent();
                }
            }
        }
        this._popupBtns = [];
    },

    // ── SCORING ─────────────────────────────────────────────────────────────
    _getStars: function(score, maxScore, win) {
        if (!win) return 0;
        if (score >= 0.80 * maxScore) return 3;
        if (score >= 0.50 * maxScore) return 2;
        return 1;
    },

    // ── COMBO TEXT (spawned once per event, NOT per frame) ──────────────────
    _spawnComboText: function(text, cx, cy) {
        var lbl = new ccui.Text(text, res.FONT_GAME, 28);
        lbl.setAnchorPoint(cc.p(0.5, 0.5));
        lbl.setPosition(cx, cy);
        lbl.setColor(cc.color(255, 220, 50));
        this.addChild(lbl, 20);
        lbl.runAction(cc.sequence(
            cc.spawn(
                cc.moveBy(0.8, cc.p(0, 40)),
                cc.fadeOut(0.8)
            ),
            cc.removeSelf()
        ));
    },

    // ── UPDATE LOOP ──────────────────────────────────────────────────────────
    update: function(dt) {
        if (this._state === AN_STATE.PLAYING) {
            // Timer countdown
            var prevCeil = Math.ceil(this._timeLeft);
            this._timeLeft -= dt;
            var newCeil = Math.ceil(this._timeLeft);

            // Tick sound for last 10 seconds
            if (this._timeLeft > 0 && this._timeLeft <= 10 && newCeil < prevCeil) {
                AnimalSoundEngine.playTick();
            }

            if (this._timeLeft <= 0) {
                this._timeLeft = 0;
                this._askRevive();
            }

            // Combo timeout
            if (this._comboStep > 0) {
                this._comboTimer -= dt;
                if (this._comboTimer <= 0) {
                    this._comboStep = 0;
                }
            }

            // Path animation countdown
            if (this._pathTimer > 0) {
                this._pathTimer -= dt;
                if (this._pathTimer <= 0) {
                    this._path = null;
                }
            }

            // Hint flash countdown
            if (this._hintTimer > 0) {
                this._hintTimer -= dt;
                if (this._hintTimer <= 0) {
                    this._hintCells = null;
                }
            }

            // Update hạt match
            if (this._particles.length > 0) {
                this._updateParticles(dt);
            }

            // Banner xáo bàn countdown — đếm xuống để tự ẩn sau AN_SHUFFLE_BANNER_TIME
            if (this._shuffleBannerTimer > 0) {
                this._shuffleBannerTimer -= dt;
                if (this._shuffleBannerTimer <= 0) {
                    this._shuffleBannerTimer = 0;
                    if (this._lblShuffle) this._lblShuffle.setVisible(false);
                }
            }
        }

        this._dn.clear();
        this._updateHUD();
        this._redraw();
    },

    // ── MAIN REDRAW ──────────────────────────────────────────────────────────
    _redraw: function() {
        // HUD background bar
        this._fr(0, AN_BOARD_H, AN_BOARD_W, AN_HUD_H, cc.color(20, 20, 40, 230));

        // Timer progress bar (6px strip at bottom of HUD, just above board)
        this._drawTimerBar();

        // Board background
        this._fr(0, 0, AN_BOARD_W, AN_BOARD_H, cc.color(15, 15, 30, 255));

        // Draw all tiles
        this._drawBoard();

        // Draw connection path animation
        if (this._path && this._pathTimer > 0) {
            this._drawPath(this._path, this._pathTimer / 0.4);
        }

        // Hạt nổ sau khi khớp — vẽ trước popup để popup luôn nằm trên cùng
        if (this._particles && this._particles.length > 0) {
            this._drawParticles();
        }

        // Draw popup overlay background if game over
        if (this._gameOver) {
            this._drawPopup();
        }
    },

    // ── TIMER PROGRESS BAR ───────────────────────────────────────────────────
    _drawTimerBar: function() {
        var cfg = ANIMAL_LEVELS[this._levelIndex];
        var pct = cfg.timeLimit > 0 ? Math.max(0, Math.min(1, this._timeLeft / cfg.timeLimit)) : 0;
        var barH = 6;
        var barY = AN_BOARD_H;  // sits at bottom edge of HUD, just above board
        // Dark track
        this._fr(0, barY, AN_BOARD_W, barH, cc.color(30, 30, 50, 255));
        // Colored fill: green → yellow → red
        var r, g;
        if (pct > 0.5) {
            r = Math.floor((1.0 - pct) * 2 * 255);
            g = 210;
        } else {
            r = 255;
            g = Math.floor(pct * 2 * 210);
        }
        var barW = Math.floor(AN_BOARD_W * pct);
        if (barW > 0) {
            this._fr(0, barY, barW, barH, cc.color(r, g, 0, 240));
        }
    },

    // ── COORD HELPERS (canvas y-down → Cocos y-up) ───────────────────────────
    // These operate in Cocos coords directly (since _dn is already Cocos Y-up)
    // x, y = bottom-left corner in Cocos coords, w/h = dimensions
    _fr: function(x, y, w, h, color) {
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + w, y + h), color);
    },
    _fc: function(cx, cy, r, color) {
        this._dn.drawSolidCircle(cc.p(cx, cy), r, 0, 20, color);
    },
    _seg: function(x1, y1, x2, y2, lw, color) {
        this._dn.drawSegment(cc.p(x1, y1), cc.p(x2, y2), lw, color);
    },
    _poly: function(pts, color) {
        var verts = [];
        for (var i = 0; i < pts.length; i++) verts.push(cc.p(pts[i][0], pts[i][1]));
        this._dn.drawPoly(verts, color, 0, color);
    },

    // ── DRAW BOARD ───────────────────────────────────────────────────────────
    _drawBoard: function() {
        for (var r = 0; r < this._rows; r++) {
            for (var c = 0; c < this._cols; c++) {
                if (!this._active[r][c]) continue;
                if (this._grid[r][c] === -1) {
                    // Empty active cell: draw faint outline
                    var ex = this._cellCX(c), ey = this._cellCY(r);
                    var cs2 = this._cs / 2;
                    this._fr(ex - cs2, ey - cs2, this._cs, this._cs, cc.color(30, 30, 50, 60));
                    continue;
                }
                this._drawTile(r, c);
            }
        }
    },

    // ── DRAW TILE ────────────────────────────────────────────────────────────
    _drawTile: function(r, c) {
        var typeId   = this._grid[r][c];
        var cx       = this._cellCX(c);
        var cy       = this._cellCY(r);
        var cs       = this._cs;

        // Is this tile selected?
        var isSelected = this._selected && this._selected.row === r && this._selected.col === c;

        // Is this tile part of a hint pair?
        var isHint = false;
        if (this._hintCells && this._hintTimer > 0) {
            isHint = (this._hintCells[0].row === r && this._hintCells[0].col === c) ||
                     (this._hintCells[1].row === r && this._hintCells[1].col === c);
        }

        // Hint: override selected to flash yellow
        var drawSelected = isSelected || isHint;

        // Call the animal draw function (draws bg + animal into _dn)
        // Pass -cy because draw helpers use canvas y-down (H=0 convention: cocos_y = -canvas_y)
        ANIMAL_DEFS[typeId].draw(this._dn, cx, -cy, cs, drawSelected);
    },

    // ── DRAW PATH ────────────────────────────────────────────────────────────
    _drawPath: function(waypoints, alpha) {
        if (!waypoints || waypoints.length < 2) return;
        var a = Math.max(0, Math.min(255, Math.floor(alpha * 255)));
        var color = cc.color(255, 240, 50, a);
        for (var i = 0; i < waypoints.length - 1; i++) {
            var x1 = this._cellCX(waypoints[i].col),     y1 = this._cellCY(waypoints[i].row);
            var x2 = this._cellCX(waypoints[i+1].col),   y2 = this._cellCY(waypoints[i+1].row);
            this._seg(x1, y1, x2, y2, 3, color);
        }
        // Draw dots at waypoints
        for (var j = 0; j < waypoints.length; j++) {
            var wx = this._cellCX(waypoints[j].col), wy = this._cellCY(waypoints[j].row);
            this._fc(wx, wy, 5, color);
        }
    },

    // ── DRAW POPUP OVERLAY ───────────────────────────────────────────────────
    _drawPopup: function() {
        // Semi-transparent dark overlay drawn into _popupOverlay DrawNode
        this._popupOverlay.clear();
        // Full screen dim
        this._popupOverlay.drawSolidRect(cc.p(0, 0), cc.p(AN_BOARD_W, AN_BOARD_H), cc.color(0, 0, 0, 160));
        // Popup box
        var bx1 = AN_BOARD_W / 2 - 200, by1 = AN_BOARD_H / 2 - 120;
        var bx2 = AN_BOARD_W / 2 + 200, by2 = AN_BOARD_H / 2 + 120;
        this._popupOverlay.drawSolidRect(cc.p(bx1, by1), cc.p(bx2, by2), cc.color(20, 20, 50, 230));
        // Popup box border
        this._popupOverlay.drawRect(cc.p(bx1, by1), cc.p(bx2, by2), cc.color(120, 120, 200, 255));

        // Draw star rating (bottom of popup, above buttons)
        var stars = this._getStarsFromPopup();
        this._drawStars(stars, AN_BOARD_W / 2, AN_BOARD_H / 2 - 55);

        // Draw button backgrounds
        var btnY = AN_BOARD_H / 2 - 90;
        if (this._popupBtns) {
            for (var i = 0; i < this._popupBtns.length; i++) {
                var btn = this._popupBtns[i];
                var bx = btn.node.getPositionX(), by = btn.node.getPositionY();
                this._popupOverlay.drawSolidRect(cc.p(bx - 70, by - 22), cc.p(bx + 70, by + 22), cc.color(50, 50, 100, 200));
                this._popupOverlay.drawRect(cc.p(bx - 70, by - 22), cc.p(bx + 70, by + 22), cc.color(150, 150, 220, 255));
            }
        }
    },

    // Trả về số sao đã lưu — loại bỏ việc parse ký tự Unicode ★ (charCode 9733) từ label
    // vì font_8bit.ttf không có ký tự đó, và ngay cả khi có thì parseString là cách tệ
    // để truyền dữ liệu trong nội bộ class
    _getStarsFromPopup: function() {
        return this._stars || 0;
    },

    // ── DRAW STARS ──────────────────────────────────────────────────────────
    _drawStars: function(count, cx, cy) {
        var spacing = 40;
        var startX = cx - spacing;
        for (var i = 0; i < 3; i++) {
            this._drawStar(startX + i * spacing, cy, 14, i < count);
        }
    },

    _drawStar: function(cx, cy, r, filled) {
        // 5-pointed star using drawPoly
        var pts = [];
        for (var i = 0; i < 10; i++) {
            var angle = Math.PI / 2 + i * Math.PI / 5;
            var rad   = (i % 2 === 0) ? r : r * 0.4;
            pts.push([cx + Math.cos(angle) * rad, cy + Math.sin(angle) * rad]);
        }
        var color = filled ? cc.color(255, 220, 30, 255) : cc.color(80, 80, 80, 200);
        this._poly(pts, color);
    },

    // ── CAREER STATS (localStorage) ─────────────────────────────────────────
    _loadCareer: function() {
        var ls = cc.sys.localStorage;
        this._career = {
            games:      parseInt(ls.getItem(AN_LS_GAMES) || '0', 10) || 0,
            bestScore:  parseInt(ls.getItem(AN_LS_BEST)  || '0', 10) || 0,
            totalPairs: parseInt(ls.getItem(AN_LS_PAIRS) || '0', 10) || 0
        };
    },

    _saveCareer: function() {
        // try/catch vì private-mode browser hay storage quota đầy có thể throw
        try {
            var ls = cc.sys.localStorage;
            ls.setItem(AN_LS_GAMES, String(this._career.games));
            ls.setItem(AN_LS_BEST,  String(this._career.bestScore));
            ls.setItem(AN_LS_PAIRS, String(this._career.totalPairs));
        } catch (e) {
            cc.log('AnimalGameLayer: localStorage write failed: ' + e);
        }
    },

    // ── PARTICLES (hạt nổ sau khi khớp cặp) ────────────────────────────────
    _spawnParticles: function(cx, cy) {
        // Bắn AN_PARTICLE_COUNT hạt từ tâm ô vừa biến mất.
        // Offset pha ngẫu nhiên mỗi lần để mỗi vụ nổ trông khác nhau.
        var phaseOffset = Math.random() * Math.PI * 2;
        for (var i = 0; i < AN_PARTICLE_COUNT; i++) {
            var angle = phaseOffset + (i / AN_PARTICLE_COUNT) * Math.PI * 2;
            var speed = 55 + Math.random() * 90;   // 55–145 px/s
            var life  = 0.40 + Math.random() * 0.25; // 0.40–0.65 s
            this._particles.push({
                x:       cx,
                y:       cy,
                vx:      Math.cos(angle) * speed,
                vy:      Math.sin(angle) * speed,
                life:    life,
                maxLife: life,
                r:       2.5 + Math.random() * 2.5  // 2.5–5 px
            });
        }
    },

    _updateParticles: function(dt) {
        // Duyệt ngược để splice không bỏ sót phần tử khi xoá giữa chừng
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.x    += p.vx * dt;
            p.y    += p.vy * dt;
            p.vy   -= 100 * dt;  // trọng lực nhẹ kéo hạt cong xuống
            p.life -= dt;
            if (p.life <= 0) {
                this._particles.splice(i, 1);
            }
        }
    },

    _drawParticles: function() {
        for (var i = 0; i < this._particles.length; i++) {
            var p    = this._particles[i];
            var frac = p.life / p.maxLife;          // 1 khi mới, 0 khi chết
            var alpha = Math.max(0, Math.floor(frac * 240));
            // Màu chuyển từ vàng sáng → đỏ nhạt theo thời gian (frac giảm)
            var gg = Math.floor(50 + frac * 170);   // xanh lá: 220 → 50
            this._fc(p.x, p.y, p.r * frac + 1.0, cc.color(255, gg, 30, alpha));
        }
    }

});
