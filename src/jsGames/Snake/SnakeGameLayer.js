/**
 * SnakeGameLayer.js
 * Full Snake (Rắn Săn Mồi) implementation for Cocos2d-JS 3.x JSB
 *
 * Renderer  : cc.DrawNode (NO canvas 2D API)
 * Input     : cc.EventListener.KEYBOARD + cc.EventListener.TOUCH_ALL_AT_ONCE
 * Game loop : scheduleUpdate()
 * Text      : ccui.Text
 * Coords    : bottom-left origin, Y-up
 *
 * ─── Ba tầng chơi chồng lên nhau ────────────────────────────────────────────
 *
 *  1. CHUỖI COMBO. Ăn mồi kế tiếp trong vòng SN_COMBO_WINDOW bước thì chuỗi tăng,
 *     điểm nhân theo chuỗi (tối đa x5). Đếm bằng SỐ BƯỚC chứ không bằng giây: ở
 *     level cao rắn đi nhanh hơn nên nếu tính bằng giây thì cửa sổ tự co lại và
 *     combo thành ra bất khả thi. Tính bằng bước thì ngân sách quãng đường luôn
 *     như nhau, người chơi giỏi đi đường ngắn được thưởng ở mọi level.
 *
 *  2. BỐN LOẠI VẬT PHẨM. Bản cũ chỉ có một quả vàng cộng điểm — nhặt hay không
 *     nhặt đều không phải quyết định gì. Bốn loại thì mỗi lần hiện ra là một câu
 *     hỏi: SHRINK cắt đuôi (cứu khi bị dồn), GHOST xuyên thân, SLOW ghìm tốc độ,
 *     GOLD chỉ cộng điểm. Rắn càng dài thì SHRINK càng đáng đi vòng để lấy.
 *
 *  3. CHƯỚNG NGẠI VẬT. Từ level SN_OBSTACLE_FROM_LVL sân bắt đầu có tường. Mỗi
 *     lần lên level sinh lại, nên level không chỉ là "nhanh hơn" mà là sân khác.
 */

// ─────────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────────
var SN_CELL         = 20;     // grid cell px
var SN_PANEL_W      = 190;    // right info panel width
var SN_HUD_H        = 50;     // top HUD height
var SN_MARGIN       = 8;      // margin around field

var SN_SCORE_FOOD   = 10;
var SN_SCORE_GOLD   = 50;
var SN_FOOD_PER_LVL = 8;      // mồi ăn được cho mỗi level
var SN_MAX_LVL      = 10;

// Move interval per level (seconds). Lower = faster.
var SN_INTERVALS = [0, 0.18,0.16,0.14,0.12,0.10,0.09,0.08,0.07,0.06,0.05];

// Combo
var SN_COMBO_WINDOW = 26;     // số bước tối đa giữa hai lần ăn để giữ chuỗi
var SN_COMBO_MAX    = 5;      // trần hệ số nhân

// Vật phẩm
var SN_PU_SPAWN     = 12.0;   // giây giữa hai lần sinh vật phẩm
var SN_PU_LIFE      = 8.0;    // giây vật phẩm tồn tại
var SN_GHOST_TIME   = 6.0;    // giây xuyên thân
var SN_SLOW_TIME    = 6.0;    // giây đi chậm
var SN_SLOW_FACTOR  = 2.0;    // nhân vào chu kỳ di chuyển

var SN_PU_GOLD   = "GOLD";
var SN_PU_SHRINK = "SHRINK";
var SN_PU_GHOST  = "GHOST";
var SN_PU_SLOW   = "SLOW";
// Bảng quay: GOLD hay gặp nhất vì nó là loại "an toàn", ba loại còn lại đổi cục
// diện nên hiếm hơn.
var SN_PU_TABLE  = [SN_PU_GOLD, SN_PU_GOLD, SN_PU_SHRINK, SN_PU_GHOST, SN_PU_SLOW];

// Chướng ngại vật
var SN_OBSTACLE_FROM_LVL = 3;
var SN_OBSTACLE_MAX      = 14;   // trần số ô tường, đừng để sân kín quá

// Colors
var SN_C_BG       = cc.color( 15,  20,  30);
var SN_C_FIELD    = cc.color( 20,  28,  40);
var SN_C_BORDER   = cc.color( 60, 140,  60);
var SN_C_GRID     = cc.color( 30,  38,  52);
var SN_C_HEAD     = cc.color(  0, 180,   0);
var SN_C_BODY     = cc.color(  0, 220,  80);
var SN_C_EYE      = cc.color(255, 255, 255);
var SN_C_FOOD     = cc.color(220,  40,  40);
var SN_C_FOOD_HL  = cc.color(255, 100, 100);
var SN_C_PANEL    = cc.color( 18,  24,  38);
var SN_C_PNL_BDR  = cc.color( 50, 100, 160);
var SN_C_TXT_LT   = cc.color(220, 240, 255);
var SN_C_TXT_DIM  = cc.color(120, 150, 190);
var SN_C_GOLD     = cc.color(255, 200,   0);
var SN_C_WALL     = cc.color(110,  80, 150);
var SN_C_WALL_HL  = cc.color(160, 130, 200);
var SN_C_GHOST    = cc.color(150, 220, 255);
var SN_C_SLOW     = cc.color(120, 200, 255);
var SN_C_SHRINK   = cc.color(255, 130, 210);
var SN_C_COMBO    = cc.color(255, 160,  40);

// Màu vẽ theo loại vật phẩm — tra một chỗ, dùng cả khi vẽ lẫn khi bắn hạt.
var SN_PU_COLORS = {};
SN_PU_COLORS[SN_PU_GOLD]   = SN_C_GOLD;
SN_PU_COLORS[SN_PU_SHRINK] = SN_C_SHRINK;
SN_PU_COLORS[SN_PU_GHOST]  = SN_C_GHOST;
SN_PU_COLORS[SN_PU_SLOW]   = SN_C_SLOW;

var SN_PU_LABELS = {};
SN_PU_LABELS[SN_PU_GOLD]   = "GOLD +50";
SN_PU_LABELS[SN_PU_SHRINK] = "SHRINK";
SN_PU_LABELS[SN_PU_GHOST]  = "GHOST";
SN_PU_LABELS[SN_PU_SLOW]   = "SLOW-MO";

var SN_POPUP_POOL = 8;        // số nhãn điểm bay lên dùng lại được

// ─────────────────────────────────────────────────────────────
//  Layer
// ─────────────────────────────────────────────────────────────
var SnakeGameLayer = cc.Layer.extend({

    _dn: null,
    _W: 800, _H: 500,
    _cols: 0, _rows: 0,
    _fx: 0, _fy: 0,   // field bottom-left pixel

    // snake: array of {col, row}, index 0 = head
    _snake: null,
    _dir:   null,
    _nextDir: null,

    _food:      null,
    _powerUp:   null,   // {col,row,kind}
    _obstacles: null,   // [{col,row}]
    _obstacleKeys: null,// map "c,r" -> true, tra cứu O(1) trong vòng lặp va chạm

    _moveTick:  0,
    _puTimer:   0,
    _puLife:    0,
    _animTick:  0,

    _ghostTime: 0,
    _slowTime:  0,

    // combo
    _chain:      0,
    _movesSince: 0,

    _state:  "playing",
    _score:  0,
    _best:   0,
    _level:  1,

    // thống kê một ván
    _foodEaten:  0,
    _bestChain:  0,
    _elapsed:    0,
    _newBest:    false,

    // thống kê nhiều ván, còn lại sau khi tắt app
    _career: null,

    // hiệu ứng
    _particles: null,
    _popups:    null,   // pool ccui.Text
    _popupNext: 0,
    _shake:     0,
    _flash:     0,      // nháy sáng khi lên level

    // labels
    _lblScore:  null,
    _lblBest:   null,
    _lblLevel:  null,
    _lblCombo:  null,
    _lblPower:  null,
    _lblBuff:   null,
    _lblStatus: null,
    _lblHint:   null,
    _lblMenu:   null,
    _lblStats:  null,
    _lblCareer: null,

    _touchX: 0, _touchY: 0,

    // Đã rời game hay chưa. Chỉ callback quảng cáo đọc, để không dựng ván mới trên
    // một layer đã chết — xem _retryFromGameOver.
    _leaving: false,

    // ── init ───────────────────────────────────────────────
    init: function () {
        this._super();
        var ws = cc.director.getWinSize();
        this._W = ws.width; this._H = ws.height;

        // Grid dimensions
        var fw = this._W - SN_PANEL_W - SN_MARGIN * 2;
        var fh = this._H - SN_HUD_H   - SN_MARGIN * 2;
        this._cols = Math.floor(fw / SN_CELL);
        this._rows = Math.floor(fh / SN_CELL);
        this._fx = SN_MARGIN;
        this._fy = SN_MARGIN;

        this._best   = this._readInt("sn_best", 0);
        this._career = {
            games: this._readInt("sn_games", 0),
            food:  this._readInt("sn_food",  0),
            chain: this._readInt("sn_chain", 0)
        };

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 0);

        this._particles = [];

        this._buildLabels();
        this._buildPopupPool();
        this._setupInput();
        SnakeSound.init();
        _addBackButton(this);
        this._startGame();
        this.scheduleUpdate();
        return true;
    },

    _readInt: function (key, fallback) {
        var raw = cc.sys.localStorage.getItem(key);
        var n = raw ? parseInt(raw, 10) : fallback;
        return isNaN(n) ? fallback : n;
    },

    // ── Labels ─────────────────────────────────────────────
    _buildLabels: function () {
        var px = this._W - SN_PANEL_W / 2;  // panel center X
        var H  = this._H;

        var title = new ccui.Text("SNAKE", res.FONT_GAME, 20);
        title.setColor(SN_C_GOLD); title.setPosition(px, H - 26);
        this.addChild(title, 10);

        var st = new ccui.Text("SCORE", res.FONT_GAME, 11);
        st.setColor(SN_C_TXT_DIM); st.setPosition(px, H - 60);
        this.addChild(st, 10);
        this._lblScore = new ccui.Text("0", res.FONT_GAME, 26);
        this._lblScore.setColor(SN_C_TXT_LT); this._lblScore.setPosition(px, H - 86);
        this.addChild(this._lblScore, 10);

        var bt = new ccui.Text("BEST", res.FONT_GAME, 11);
        bt.setColor(SN_C_TXT_DIM); bt.setPosition(px, H - 118);
        this.addChild(bt, 10);
        this._lblBest = new ccui.Text("0", res.FONT_GAME, 18);
        this._lblBest.setColor(SN_C_GOLD); this._lblBest.setPosition(px, H - 140);
        this.addChild(this._lblBest, 10);

        var lt = new ccui.Text("LEVEL", res.FONT_GAME, 11);
        lt.setColor(SN_C_TXT_DIM); lt.setPosition(px, H - 172);
        this.addChild(lt, 10);
        this._lblLevel = new ccui.Text("1", res.FONT_GAME, 24);
        this._lblLevel.setColor(cc.color(100,200,255)); this._lblLevel.setPosition(px, H - 196);
        this.addChild(this._lblLevel, 10);

        // Chuỗi combo — chữ to, đổi màu, là thứ mắt phải bắt được ngay
        this._lblCombo = new ccui.Text("", res.FONT_GAME, 22);
        this._lblCombo.setColor(SN_C_COMBO); this._lblCombo.setPosition(px, H - 234);
        this.addChild(this._lblCombo, 10);

        this._lblPower = new ccui.Text("", res.FONT_GAME, 12);
        this._lblPower.setColor(SN_C_GOLD); this._lblPower.setPosition(px, H - 272);
        this.addChild(this._lblPower, 10);

        this._lblBuff = new ccui.Text("", res.FONT_GAME, 12);
        this._lblBuff.setColor(SN_C_GHOST); this._lblBuff.setPosition(px, H - 310);
        this.addChild(this._lblBuff, 10);

        this._lblCareer = new ccui.Text("", res.FONT_GAME, 10);
        this._lblCareer.setColor(SN_C_TXT_DIM); this._lblCareer.setPosition(px, 118);
        this.addChild(this._lblCareer, 10);

        var ctrl = new ccui.Text("Arrows/WASD\nSwipe to move", res.FONT_GAME, 11);
        ctrl.setColor(SN_C_TXT_DIM); ctrl.setPosition(px, 48);
        this.addChild(ctrl, 10);

        // Overlay labels (centered over field)
        var fcx = this._fx + this._cols * SN_CELL / 2;
        var fcy = this._fy + this._rows * SN_CELL / 2;

        this._lblStatus = new ccui.Text("", res.FONT_GAME, 32);
        this._lblStatus.setColor(cc.color(255,80,80));
        this._lblStatus.setPosition(fcx, fcy + 92);
        this.addChild(this._lblStatus, 20);

        this._lblStats = new ccui.Text("", res.FONT_GAME, 14);
        this._lblStats.setColor(SN_C_TXT_LT);
        this._lblStats.setPosition(fcx, fcy + 20);
        this.addChild(this._lblStats, 20);

        this._lblHint = new ccui.Text("", res.FONT_GAME, 16);
        this._lblHint.setColor(SN_C_TXT_LT);
        this._lblHint.setPosition(fcx, fcy - 58);
        this.addChild(this._lblHint, 20);

        this._lblMenu = new ccui.Text("", res.FONT_GAME, 12);
        this._lblMenu.setColor(SN_C_TXT_DIM);
        this._lblMenu.setPosition(fcx, fcy - 84);
        this.addChild(this._lblMenu, 20);
    },

    /**
     * cc.DrawNode không vẽ được chữ, mà nhãn "+30 x3" bay lên là thứ dạy người
     * chơi hệ combo nhanh hơn mọi dòng hướng dẫn. Dựng sẵn một rổ ccui.Text rồi
     * dùng lại: tạo/huỷ node mỗi lần ăn thì mỗi ván sinh ra hàng trăm node.
     */
    _buildPopupPool: function () {
        this._popups = [];
        for (var i = 0; i < SN_POPUP_POOL; i++) {
            var t = new ccui.Text("", res.FONT_GAME, 16);
            t.setVisible(false);
            this.addChild(t, 15);
            this._popups.push({node: t, life: 0, x: 0, y: 0});
        }
        this._popupNext = 0;
    },

    _popup: function (x, y, text, color) {
        var p = this._popups[this._popupNext];
        this._popupNext = (this._popupNext + 1) % SN_POPUP_POOL;
        p.x = x; p.y = y; p.life = 1.0;
        p.node.setString(text);
        p.node.setColor(color);
        p.node.setPosition(x, y);
        p.node.setOpacity(255);
        p.node.setVisible(true);
    },

    _updatePopups: function (dt) {
        for (var i = 0; i < this._popups.length; i++) {
            var p = this._popups[i];
            if (p.life <= 0) continue;
            p.life -= dt * 1.4;
            if (p.life <= 0) { p.node.setVisible(false); continue; }
            p.y += dt * 46;
            p.node.setPosition(p.x, p.y);
            p.node.setOpacity(Math.round(255 * Math.min(1, p.life * 1.6)));
        }
    },

    // ── Hạt ────────────────────────────────────────────────
    _burst: function (cx, cy, color, count, speed) {
        for (var i = 0; i < count; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = speed * (0.4 + Math.random() * 0.8);
            this._particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 0.45 + Math.random() * 0.35,
                max:  0.8,
                r:    1.5 + Math.random() * 2.5,
                c:    color
            });
        }
    },

    _updateParticles: function (dt) {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.life -= dt;
            if (p.life <= 0) { this._particles.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 220 * dt;      // hạt rơi xuống, trông có trọng lượng
            p.vx *= 0.98;
        }
    },

    // ── Start / Restart ────────────────────────────────────
    _startGame: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._state     = "playing";
        this._score     = 0;
        this._level     = 1;
        this._moveTick  = 0;
        this._animTick  = 0;
        this._puTimer   = SN_PU_SPAWN;
        this._puLife    = 0;
        this._powerUp   = null;
        this._ghostTime = 0;
        this._slowTime  = 0;
        this._chain      = 0;
        this._movesSince = SN_COMBO_WINDOW + 1;
        this._foodEaten = 0;
        this._bestChain = 0;
        this._elapsed   = 0;
        this._newBest   = false;
        this._shake     = 0;
        this._flash     = 0;
        this._particles.length = 0;

        // Snake starts at center, 3 segments, heading right
        var mc = Math.floor(this._cols / 2);
        var mr = Math.floor(this._rows / 2);
        this._snake = [
            {col: mc,   row: mr},
            {col: mc-1, row: mr},
            {col: mc-2, row: mr}
        ];
        this._dir     = {dc:1, dr:0};
        this._nextDir = {dc:1, dr:0};

        this._buildObstacles();
        this._food = this._randPos();
        this._lblStatus.setString("");
        this._lblStats.setString("");
        this._lblHint.setString("");
        this._lblMenu.setString("");
        this._updateHUD();
    },

    // ── Chướng ngại vật ────────────────────────────────────
    /**
     * Sinh tường theo level. Ba ràng buộc, thiếu cái nào cũng thành trò mèo:
     *   - không đè lên rắn,
     *   - chừa trống cả HÀNG rắn đang đi và hàng ngay trên/dưới, để lúc vừa lên
     *     level không có bức tường mọc ngay trước mũi,
     *   - không sát mép sân, vì tường dính mép tạo ngõ cụt không thoát được.
     */
    _buildObstacles: function () {
        this._obstacles = [];
        this._obstacleKeys = {};
        if (this._level < SN_OBSTACLE_FROM_LVL) return;

        var want = Math.min((this._level - SN_OBSTACLE_FROM_LVL + 1) * 3, SN_OBSTACLE_MAX);
        var headRow = this._snake[0].row;
        var guard = 0;

        while (this._obstacles.length < want && guard++ < 400) {
            var horizontal = Math.random() < 0.5;
            var len = 2 + Math.floor(Math.random() * 2);   // 2 hoặc 3 ô
            var c0 = 2 + Math.floor(Math.random() * Math.max(1, this._cols - 4 - (horizontal ? len : 0)));
            var r0 = 2 + Math.floor(Math.random() * Math.max(1, this._rows - 4 - (horizontal ? 0 : len)));

            var cells = [];
            var ok = true;
            for (var i = 0; i < len; i++) {
                var c = horizontal ? c0 + i : c0;
                var r = horizontal ? r0     : r0 + i;
                if (c < 1 || c >= this._cols - 1 || r < 1 || r >= this._rows - 1) { ok = false; break; }
                if (Math.abs(r - headRow) <= 1) { ok = false; break; }
                if (this._onSnake(c, r) || this._obstacleKeys[c + "," + r]) { ok = false; break; }
                cells.push({col: c, row: r});
            }
            if (!ok) continue;

            for (var k = 0; k < cells.length; k++) {
                this._obstacles.push(cells[k]);
                this._obstacleKeys[cells[k].col + "," + cells[k].row] = true;
            }
        }
    },

    _isObstacle: function (c, r) {
        return !!this._obstacleKeys[c + "," + r];
    },

    // ── Helpers ────────────────────────────────────────────
    _randPos: function () {
        for (var t = 0; t < 300; t++) {
            var c = Math.floor(Math.random() * this._cols);
            var r = Math.floor(Math.random() * this._rows);
            if (!this._onSnake(c,r) &&
                !this._isObstacle(c,r) &&
                !(this._food    && this._food.col    === c && this._food.row    === r) &&
                !(this._powerUp && this._powerUp.col === c && this._powerUp.row === r))
                return {col:c, row:r};
        }
        return {col:0, row:0};
    },

    _onSnake: function (c, r) {
        for (var i = 0; i < this._snake.length; i++) {
            if (this._snake[i].col === c && this._snake[i].row === r) return true;
        }
        return false;
    },

    _multiplier: function () {
        return Math.max(1, Math.min(this._chain, SN_COMBO_MAX));
    },

    _updateHUD: function () {
        this._lblScore.setString("" + this._score);
        this._lblBest.setString("" + this._best);
        this._lblLevel.setString("" + this._level);

        if (this._chain >= 2 && this._state === "playing") {
            var left = SN_COMBO_WINDOW - this._movesSince;
            this._lblCombo.setString("COMBO x" + this._multiplier() + "\n" + Math.max(0, left) + " steps");
        } else {
            this._lblCombo.setString("");
        }

        if (this._powerUp) {
            this._lblPower.setString(SN_PU_LABELS[this._powerUp.kind]
                + "\n" + Math.ceil(this._puLife) + "s");
            this._lblPower.setColor(SN_PU_COLORS[this._powerUp.kind]);
        } else {
            this._lblPower.setString("");
        }

        var buff = "";
        if (this._ghostTime > 0) buff += "GHOST " + Math.ceil(this._ghostTime) + "s";
        if (this._slowTime  > 0) buff += (buff ? "\n" : "") + "SLOW " + Math.ceil(this._slowTime) + "s";
        this._lblBuff.setString(buff);
        this._lblBuff.setColor(this._ghostTime > 0 ? SN_C_GHOST : SN_C_SLOW);

        this._lblCareer.setString(
            "GAMES " + this._career.games +
            "\nFOOD " + this._career.food +
            "\nTOP CHAIN x" + Math.min(this._career.chain, SN_COMBO_MAX));
    },

    // ── Input ──────────────────────────────────────────────
    _setupInput: function () {
        var self = this;
        var kb = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            // Phím back cứng của Android chỉ nảy ở onKeyReleased. Bắt ở
            // onKeyPressed là bắt hụt — bấm back không có gì xảy ra. Phím mũi tên
            // với WASD thì ngược lại, phải ở onKeyPressed mới giữ được cảm giác
            // đổi hướng tức thì, nên tách làm hai tay bắt.
            onKeyReleased: function (key) {
                if (key === cc.KEY.escape) {
                    // Cờ cho callback quảng cáo của _retryFromGameOver biết layer này
                    // sắp chết: rời game trong lúc quảng cáo đang che màn thì lúc
                    // callback về, _startGame() sẽ dựng lại sân của một cảnh không còn
                    // được vẽ nữa.
                    self._leaving = true;
                    cc.director.popScene();
                }
            },
            onKeyPressed: function (key) {
                if (self._state === "gameover") {
                    // KHÔNG _startGame() thẳng nữa: xin quảng cáo chèn trước, ván mới
                    // dựng trong callback. Xem _retryFromGameOver.
                    if (key === 13 || key === 32) { self._retryFromGameOver(); return; }
                }
                // Prevent 180-degree turn
                if ((key === cc.KEY.up    || key === 87) && self._dir.dr !== -1) self._nextDir = {dc:0, dr:1};
                if ((key === cc.KEY.down  || key === 83) && self._dir.dr !==  1) self._nextDir = {dc:0, dr:-1};
                if ((key === cc.KEY.left  || key === 65) && self._dir.dc !==  1) self._nextDir = {dc:-1, dr:0};
                if ((key === cc.KEY.right || key === 68) && self._dir.dc !== -1) self._nextDir = {dc:1, dr:0};
            }
        });
        cc.eventManager.addListener(kb, this);

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (t) {
                var loc = t[0].getLocation();
                self._touchX = loc.x; self._touchY = loc.y;
            },
            onTouchesEnded: function (t) {
                var loc = t[0].getLocation();
                var dx = loc.x - self._touchX, dy = loc.y - self._touchY;
                // Quảng cáo chèn nằm ở ĐÂY, cú chạm chủ động để chơi lại — không phải
                // ở giây vừa thua. Xem _retryFromGameOver.
                if (self._state === "gameover") { self._retryFromGameOver(); return; }
                if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
                if (Math.abs(dx) > Math.abs(dy)) {
                    if (dx > 0 && self._dir.dc !== -1) self._nextDir = {dc:1,  dr:0};
                    if (dx < 0 && self._dir.dc !==  1) self._nextDir = {dc:-1, dr:0};
                } else {
                    if (dy > 0 && self._dir.dr !== -1) self._nextDir = {dc:0, dr:1};
                    if (dy < 0 && self._dir.dr !==  1) self._nextDir = {dc:0, dr:-1};
                }
            }
        });
        cc.eventManager.addListener(touch, this);
    },

    // ── Update ─────────────────────────────────────────────
    update: function (dt) {
        this._animTick++;

        if (this._state === "playing") {
            this._elapsed += dt;

            if (this._ghostTime > 0) this._ghostTime = Math.max(0, this._ghostTime - dt);
            if (this._slowTime  > 0) this._slowTime  = Math.max(0, this._slowTime  - dt);

            // Vòng đời vật phẩm
            if (this._powerUp) {
                this._puLife -= dt;
                if (this._puLife <= 0) {
                    this._powerUp = null;
                    this._puTimer = SN_PU_SPAWN;
                }
            } else {
                this._puTimer -= dt;
                if (this._puTimer <= 0) this._spawnPowerUp();
            }

            // Move tick
            this._moveTick += dt;
            var interval = SN_INTERVALS[Math.min(this._level, SN_MAX_LVL)];
            if (this._slowTime > 0) interval *= SN_SLOW_FACTOR;
            if (this._moveTick >= interval) {
                this._moveTick -= interval;
                this._stepSnake();
            }

            this._updateHUD();
        }

        if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 3.2);
        if (this._flash > 0) this._flash = Math.max(0, this._flash - dt * 2.0);
        this._updateParticles(dt);
        this._updatePopups(dt);

        // Rung chỉ khung hình sân, không rung cả layer: nút BACK bắt chạm theo toạ
        // độ tuyệt đối cố định, layer mà nhúc nhích là vùng chạm lệch khỏi hình vẽ.
        if (this._shake > 0) {
            var amp = this._shake * 7;
            this._dn.setPosition((Math.random()*2-1) * amp, (Math.random()*2-1) * amp);
        } else if (this._dn.getPositionX() !== 0 || this._dn.getPositionY() !== 0) {
            this._dn.setPosition(0, 0);
        }

        this._drawAll();
    },

    _spawnPowerUp: function () {
        var pos  = this._randPos();
        var kind = SN_PU_TABLE[Math.floor(Math.random() * SN_PU_TABLE.length)];
        this._powerUp = {col: pos.col, row: pos.row, kind: kind};
        this._puLife  = SN_PU_LIFE;
    },

    // ── Step snake one cell ─────────────────────────────────
    _stepSnake: function () {
        this._dir = this._nextDir;
        var head   = this._snake[0];
        var nc     = head.col + this._dir.dc;
        var nr     = head.row + this._dir.dr;

        // Wall collision
        if (nc < 0 || nc >= this._cols || nr < 0 || nr >= this._rows) {
            this._gameOver("HIT THE WALL"); return;
        }
        // Chướng ngại vật — GHOST không cứu được, nó chỉ cho xuyên thân mình
        if (this._isObstacle(nc, nr)) {
            this._gameOver("HIT A BLOCK"); return;
        }
        // Self collision (all except last tail segment)
        if (this._ghostTime <= 0) {
            for (var i = 0; i < this._snake.length - 1; i++) {
                if (this._snake[i].col === nc && this._snake[i].row === nr) {
                    this._gameOver("BIT YOURSELF"); return;
                }
            }
        }

        this._movesSince++;

        var ateFood = this._food && nc === this._food.col && nr === this._food.row;
        var atePU   = this._powerUp && nc === this._powerUp.col && nr === this._powerUp.row;

        this._snake.unshift({col: nc, row: nr});

        var px = this._fx + nc * SN_CELL + SN_CELL/2;
        var py = this._fy + nr * SN_CELL + SN_CELL/2;

        if (ateFood) {
            this._eatFood(px, py);
        } else if (atePU) {
            this._takePowerUp(px, py);
            this._snake.pop();          // vật phẩm không làm rắn dài ra
        } else {
            this._snake.pop();
        }

        if (this._score > this._best) {
            if (!this._newBest && this._best > 0) {
                this._newBest = true;
                SnakeSound.newbest();
                this._popup(px, py + 24, "NEW BEST!", SN_C_GOLD);
            }
            this._best = this._score;
            cc.sys.localStorage.setItem("sn_best", "" + this._best);
        }
    },

    _eatFood: function (px, py) {
        // Chuỗi sống nếu lần ăn này nằm trong cửa sổ bước, ngược lại bắt đầu lại từ 1
        this._chain = (this._movesSince <= SN_COMBO_WINDOW) ? this._chain + 1 : 1;
        this._movesSince = 0;
        if (this._chain > this._bestChain) this._bestChain = this._chain;

        var mult = this._multiplier();
        var gain = SN_SCORE_FOOD * mult;
        this._score     += gain;
        this._foodEaten += 1;

        SnakeSound.eat(this._chain);
        this._burst(px, py, SN_C_FOOD, 8 + mult * 2, 90);
        this._popup(px, py + 12,
            mult > 1 ? ("+" + gain + "  x" + mult) : ("+" + gain),
            mult > 1 ? SN_C_COMBO : SN_C_TXT_LT);

        this._food = this._randPos();
        this._checkLevel();
    },

    _takePowerUp: function (px, py) {
        var kind  = this._powerUp.kind;
        var color = SN_PU_COLORS[kind];

        if (kind === SN_PU_GOLD) {
            var gain = SN_SCORE_GOLD * this._multiplier();
            this._score += gain;
            SnakeSound.special();
            this._popup(px, py + 12, "+" + gain, SN_C_GOLD);

        } else if (kind === SN_PU_SHRINK) {
            // Cắt một phần ba đuôi, luôn chừa lại 3 đốt để rắn còn là con rắn
            var keep = Math.max(3, Math.ceil(this._snake.length * 2 / 3));
            var cut  = this._snake.length - keep;
            if (cut > 0) this._snake.splice(keep, cut);
            SnakeSound.shrink();
            this._popup(px, py + 12, "-" + cut + " LEN", SN_C_SHRINK);

        } else if (kind === SN_PU_GHOST) {
            this._ghostTime = SN_GHOST_TIME;
            SnakeSound.ghost();
            this._popup(px, py + 12, "GHOST!", SN_C_GHOST);

        } else {
            this._slowTime = SN_SLOW_TIME;
            SnakeSound.slow();
            this._popup(px, py + 12, "SLOW-MO", SN_C_SLOW);
        }

        this._burst(px, py, color, 16, 120);
        this._shake   = Math.max(this._shake, 0.35);
        this._powerUp = null;
        this._puLife  = 0;
        this._puTimer = SN_PU_SPAWN;
    },

    /**
     * Level tính theo SỐ MỒI ĂN ĐƯỢC, không theo điểm. Combo làm điểm phồng lên
     * rất nhanh; nếu lấy điểm chia mốc thì người chơi giỏi bị đẩy lên level 10
     * sau chưa đầy một phút và game hết đường đi lên.
     */
    _checkLevel: function () {
        var nl = Math.min(1 + Math.floor(this._foodEaten / SN_FOOD_PER_LVL), SN_MAX_LVL);
        if (nl > this._level) {
            this._level = nl;
            SnakeSound.levelup();
            this._flash = 1.0;
            this._buildObstacles();
            var fcx = this._fx + this._cols * SN_CELL / 2;
            var fcy = this._fy + this._rows * SN_CELL / 2;
            this._popup(fcx, fcy, "LEVEL " + this._level, cc.color(100,200,255));
        }
    },

    /**
     * Rắn vừa đâm. Chơi hiệu ứng chết rồi chỉ mời hồi sinh; bảng kết thúc để dành
     * cho _endGame.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "không hồi sinh" của nó đi thẳng vào roundEnded — nên bấm NO trên popup,
     * hoặc hết suất hồi sinh, là quảng cáo bật lên NGAY giây vừa thua, cắt ngang đúng
     * lúc người chơi đang chờ đọc mình được bao nhiêu điểm.
     *
     * Tệ hơn cái khó chịu đó: van giãn cách bên Java (minAdIntervalSeconds = 60) đóng
     * dấu mốc thời gian ngay từ lần chiếu ĐẦU. Cú chiếu lúc chết vì vậy ăn luôn suất
     * của cú chạm chơi lại — tức chỗ CỐ Ý đặt quảng cáo (_retryFromGameOver, nhịp
     * chuyển ván mà người chơi đang chờ sẵn) thì lần nào cũng bị chặn. Cả ván giờ chỉ
     * còn MỘT cú chiếu và nó nằm ở đó.
     *
     * Gọi thẳng _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép
     * cứng "mời hồi sinh" với "chiếu quảng cáo hết ván" vào chung một cửa, bỏ việc sau
     * mà giữ việc trước thì chỉ còn đường này. Phần đếm suất hồi sinh và canh giờ chờ
     * quảng cáo vẫn để CasualAds._playRevive lo, không chép sang đây.
     *
     * canRevive() phải hỏi TRƯỚC khi bày popup: hết suất hoặc kho rewarded trống thì
     * bấm WATCH sẽ không có gì chiếu.
     *
     * "dying" là trạng thái chờ lúc popup đứng trên màn: update chỉ chạy khi "playing"
     * và cú chạm chỉ chơi lại khi "gameover", nên màn hình tự đứng yên. Tên cũ của nó
     * là "waitad", đổi đi vì ở đây không còn quảng cáo chèn nào để chờ nữa — cái tên
     * đó chuyển sang đúng chỗ chờ quảng cáo thật.
     */
    _gameOver: function (reason) {
        var self = this;
        this._state = "dying";
        SnakeSound.crash();
        SnakeSound.die();
        this._shake = 1.0;

        var hd = this._snake[0];
        this._burst(this._fx + hd.col*SN_CELL + SN_CELL/2,
                    this._fy + hd.row*SN_CELL + SN_CELL/2,
                    SN_C_HEAD, 26, 170);

        var onEnd = function () { self._endGame(reason); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(function () { self._revive(); }, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: giữ điểm và level, nhưng rắn về lại ba đốt ở giữa sân, hướng sang
     * phải như lúc mới vào. Không thể để rắn dài nguyên chỗ cũ — đầu nó đang nằm
     * ngay trên thứ vừa giết nó, sống lại là chết lại tức thì.
     *
     * Dựng lại tường vì _buildObstacles có ràng buộc "không đè lên rắn": rắn đổi
     * chỗ thì bộ tường cũ không còn hợp lệ nữa.
     */
    _revive: function () {
        var mc = Math.floor(this._cols / 2);
        var mr = Math.floor(this._rows / 2);
        this._snake = [
            {col: mc,   row: mr},
            {col: mc-1, row: mr},
            {col: mc-2, row: mr}
        ];
        this._dir     = {dc:1, dr:0};
        this._nextDir = {dc:1, dr:0};

        this._buildObstacles();
        this._food = this._randPos();

        this._chain      = 0;
        this._movesSince = SN_COMBO_WINDOW + 1;
        this._moveTick   = 0;
        this._shake      = 0;
        this._ghostTime  = SN_GHOST_TIME;   // vài giây miễn nhiễm cho kịp định thần
        this._state      = "playing";
        this._updateHUD();
    },

    _endGame: function (reason) {
        this._state = "gameover";

        if (this._score > this._best) {
            this._best = this._score;
            cc.sys.localStorage.setItem("sn_best", "" + this._best);
        }

        // Thống kê sự nghiệp: cộng dồn và ghi lại ngay, đừng đợi lúc thoát scene
        this._career.games += 1;
        this._career.food  += this._foodEaten;
        if (this._bestChain > this._career.chain) this._career.chain = this._bestChain;
        cc.sys.localStorage.setItem("sn_games", "" + this._career.games);
        cc.sys.localStorage.setItem("sn_food",  "" + this._career.food);
        cc.sys.localStorage.setItem("sn_chain", "" + this._career.chain);

        this._lblStatus.setString(this._newBest ? "NEW BEST!" : "GAME OVER");
        this._lblStatus.setColor(this._newBest ? SN_C_GOLD : cc.color(255,80,80));

        this._lblStats.setString(
            reason +
            "\nSCORE " + this._score + "   LENGTH " + this._snake.length +
            "\nFOOD " + this._foodEaten + "   BEST CHAIN x" + Math.min(this._bestChain, SN_COMBO_MAX) +
            "\nTIME " + Math.floor(this._elapsed) + "s");

        this._lblHint.setString("Tap or ENTER to restart");
        this._lblMenu.setString("ESC: Return to menu");
        this._updateHUD();
    },

    /**
     * Chạm màn hình (hoặc ENTER/SPACE) ở bảng kết thúc: xin quảng cáo chèn TRƯỚC, ván
     * mới dựng trong callback. Đây là cú chiếu DUY NHẤT của cả ván — xem _gameOver để
     * biết vì sao nó không được đặt ở giây vừa thua nữa.
     *
     * Đi qua CasualAds.roundEnded chứ không gọi thẳng showThen: roundEnded giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là game này tự
     * tách khỏi nhịp đó và sau muốn chỉnh phải đi sửa từng game một.
     *
     * Đổi state sang "waitad" NGAY dòng đầu: quảng cáo mất một nhịp mới bật lên, mà
     * trong nhịp đó bảng kết thúc vẫn đứng đó nhận chạm. Không khoá thì mấy cú chạm
     * tiếp theo thành mấy lần xin quảng cáo chồng nhau. "waitad" không khớp nhánh nào
     * trong _setupInput nên nó nuốt chạm sẵn; swipe hay phím lạc trong lúc chờ cũng vô
     * hại vì _startGame đặt lại _dir/_nextDir.
     *
     * roundEnded đi tiếp vào showThen, nơi giữ luật "gọi next đúng MỘT lần" kể cả khi
     * kho trống, chiếu hỏng hay callback đóng không bao giờ tới (có đồng hồ canh 15
     * giây) — nên không cần nhánh dự phòng ở đây, màn hình không thể treo vì no-fill.
     *
     * Hai chốt trong callback: quảng cáo chạy vài chục giây, trong lúc đó người chơi
     * có thể đã rời game. _startGame() dựng lại cả sân và HUD nên tuyệt đối không được
     * chạy trên xác layer. _leaving bắt đường ESC; isRunning() bắt đường nút "< BACK"
     * (nút đó đi qua _showExitPopup dùng chung bên Popups.js, không có chỗ cho game
     * này cắm cờ vào).
     */
    _retryFromGameOver: function () {
        if (this._state !== "gameover") return;
        this._state = "waitad";

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._startGame();
        });
    },

    // ── Drawing ────────────────────────────────────────────
    _cellPx: function (col, row) {
        return { x: this._fx + col * SN_CELL, y: this._fy + row * SN_CELL };
    },

    _fr: function (x,y,w,h,col) {
        this._dn.drawPoly(
            [cc.p(x,y), cc.p(x+w,y), cc.p(x+w,y+h), cc.p(x,y+h)],
            col, 0, cc.color(0,0,0,0)
        );
    },

    _drawAll: function () {
        this._dn.clear();

        // BG
        this._fr(0, 0, this._W, this._H, SN_C_BG);

        // Right panel
        var px = this._W - SN_PANEL_W;
        this._fr(px, 0, SN_PANEL_W, this._H, SN_C_PANEL);
        this._fr(px, 0, 2, this._H, SN_C_PNL_BDR);

        // Top HUD bar
        this._fr(0, this._H - SN_HUD_H, px, SN_HUD_H, cc.color(10,14,22));

        // Field
        var fw = this._cols * SN_CELL, fh = this._rows * SN_CELL;
        this._fr(this._fx, this._fy, fw, fh, SN_C_FIELD);

        // Grid
        var c, r;
        for (c = 0; c <= this._cols; c++) {
            this._fr(this._fx + c*SN_CELL, this._fy, 1, fh, SN_C_GRID);
        }
        for (r = 0; r <= this._rows; r++) {
            this._fr(this._fx, this._fy + r*SN_CELL, fw, 1, SN_C_GRID);
        }

        // Nháy sáng cả sân khi vừa lên level
        if (this._flash > 0) {
            this._fr(this._fx, this._fy, fw, fh,
                cc.color(120, 200, 255, Math.round(70 * this._flash)));
        }

        // Field border — sáng lên theo chuỗi combo, viền là thứ nằm trong tầm
        // mắt ngoại vi nên hợp để báo trạng thái mà không bắt liếc sang panel
        var bc = SN_C_BORDER;
        if (this._chain >= 2 && this._state === "playing") {
            var glow = 0.4 + 0.6 * Math.abs(Math.sin(this._animTick * 0.14));
            var m = this._multiplier() / SN_COMBO_MAX;
            bc = cc.color(
                Math.round(60  + 195 * m * glow),
                Math.round(140 + 20  * m * glow),
                Math.round(60  + 20  * m * glow));
        }
        var bx = this._fx - 3, by = this._fy - 3, bw = fw + 6, bh = fh + 6;
        this._fr(bx, by,      bw, 3, bc);
        this._fr(bx, by+bh-3, bw, 3, bc);
        this._fr(bx, by,      3,  bh, bc);
        this._fr(bx+bw-3, by, 3,  bh, bc);

        // Chướng ngại vật — khối đá có mặt sáng ở trên cho ra khối 3D giả
        for (var o = 0; o < this._obstacles.length; o++) {
            var ob = this._obstacles[o];
            var op = this._cellPx(ob.col, ob.row);
            this._fr(op.x+1, op.y+1, SN_CELL-2, SN_CELL-2, SN_C_WALL);
            this._fr(op.x+1, op.y+SN_CELL-5, SN_CELL-2, 4, SN_C_WALL_HL);
        }

        // Food
        if (this._food) {
            var fp = this._cellPx(this._food.col, this._food.row);
            var pulse = Math.abs(Math.sin(this._animTick * 0.08)) * 2;
            var fr = SN_CELL / 2 - 2 + pulse;
            this._dn.drawDot(cc.p(fp.x + SN_CELL/2, fp.y + SN_CELL/2), fr, SN_C_FOOD);
            this._dn.drawDot(cc.p(fp.x + SN_CELL/2 - fr*0.25, fp.y + SN_CELL/2 + fr*0.25), fr*0.3, SN_C_FOOD_HL);
        }

        // Vật phẩm
        if (this._powerUp) this._drawPowerUp();

        // Snake body (tail to neck)
        var GAP = 1;
        var ghost = this._ghostTime > 0;
        // Lúc GHOST sắp hết thì thân nhấp nháy — cảnh báo trước khi mất mạng oan
        var ghostDim = ghost && (this._ghostTime > 1.5 || Math.floor(this._animTick / 5) % 2 === 0);
        for (var i = this._snake.length - 1; i >= 1; i--) {
            var seg = this._snake[i];
            var sp2 = this._cellPx(seg.col, seg.row);
            var fade = 1 - (i / this._snake.length) * 0.55;
            var col;
            if (ghost) {
                col = ghostDim
                    ? cc.color(Math.round(150*fade), Math.round(220*fade), 255, 150)
                    : cc.color(0, Math.round(220*fade), Math.round(80*fade));
            } else {
                col = cc.color(0, Math.round(220 * fade), Math.round(80 * fade));
            }
            this._fr(sp2.x+GAP, sp2.y+GAP, SN_CELL-GAP*2, SN_CELL-GAP*2, col);
        }

        // Snake head
        if (this._snake.length > 0) {
            var hd  = this._snake[0];
            var hp  = this._cellPx(hd.col, hd.row);
            var hcol = ghost ? SN_C_GHOST : SN_C_HEAD;
            this._fr(hp.x+GAP, hp.y+GAP, SN_CELL-GAP*2, SN_CELL-GAP*2, hcol);

            // Quầng sáng quanh đầu khi đang giữ chuỗi
            if (this._chain >= 3 && this._state === "playing") {
                var gr = SN_CELL * (0.65 + 0.12 * Math.abs(Math.sin(this._animTick * 0.16)));
                this._dn.drawDot(cc.p(hp.x + SN_CELL/2, hp.y + SN_CELL/2), gr,
                    cc.color(SN_C_COMBO.r, SN_C_COMBO.g, SN_C_COMBO.b, 55));
            }

            // Eyes
            var cx = hp.x + SN_CELL/2, cy = hp.y + SN_CELL/2;
            var eo = 4, er = 2.5;
            var ex1, ey1, ex2, ey2;
            if      (this._dir.dc ===  1) { ex1=cx+eo; ey1=cy+eo; ex2=cx+eo; ey2=cy-eo; }
            else if (this._dir.dc === -1) { ex1=cx-eo; ey1=cy+eo; ex2=cx-eo; ey2=cy-eo; }
            else if (this._dir.dr ===  1) { ex1=cx-eo; ey1=cy+eo; ex2=cx+eo; ey2=cy+eo; }
            else                          { ex1=cx-eo; ey1=cy-eo; ex2=cx+eo; ey2=cy-eo; }
            this._dn.drawDot(cc.p(ex1,ey1), er, SN_C_EYE);
            this._dn.drawDot(cc.p(ex2,ey2), er, SN_C_EYE);
        }

        // Hạt — vẽ sau rắn để bụi nổ nằm trên
        for (var pi = 0; pi < this._particles.length; pi++) {
            var pt = this._particles[pi];
            var a  = Math.max(0, Math.min(1, pt.life / pt.max));
            this._dn.drawDot(cc.p(pt.x, pt.y), pt.r * a,
                cc.color(pt.c.r, pt.c.g, pt.c.b, Math.round(255 * a)));
        }

        // Game over overlay.
        //
        // Vẽ cho CẢ "waitad", không chỉ "gameover": bốn nhãn kết thúc (_lblStatus,
        // _lblStats, _lblHint, _lblMenu) là node thường, đặt chữ một lần trong
        // _endGame rồi cứ nằm đó — không cái nào tắt theo state. Chỉ có lớp phủ tối
        // và cái khung này là vẽ lại mỗi khung theo state. Bỏ "waitad" ra là lúc
        // người chơi chạm chơi lại, khung biến mất ngay còn chữ vẫn còn, thành mấy
        // dòng chữ lơ lửng trên sân trống suốt nhịp chờ quảng cáo bật lên.
        if (this._state === "gameover" || this._state === "waitad") {
            this._fr(this._fx, this._fy, fw, fh, cc.color(0,0,0,180));
            var bxw = 380, bxh = 240;
            var bxx = this._fx + fw/2 - bxw/2;
            var bxy = this._fy + fh/2 - bxh/2 + 20;
            var boxBorder = this._newBest ? SN_C_GOLD : SN_C_BORDER;
            this._fr(bxx, bxy, bxw, bxh, cc.color(20,28,50,230));
            this._fr(bxx, bxy, bxw, 2, boxBorder);
            this._fr(bxx, bxy+bxh-2, bxw, 2, boxBorder);
            this._fr(bxx, bxy, 2, bxh, boxBorder);
            this._fr(bxx+bxw-2, bxy, 2, bxh, boxBorder);
        }
    },

    /** Mỗi loại vật phẩm một hình riêng: phân biệt được bằng dáng, không chỉ bằng màu. */
    _drawPowerUp: function () {
        var ratio = this._puLife / SN_PU_LIFE;
        // Sắp hết giờ thì nhấp nháy
        if (ratio <= 0.3 && Math.floor(this._animTick / 8) % 2 !== 0) return;

        var sp = this._cellPx(this._powerUp.col, this._powerUp.row);
        var cx = sp.x + SN_CELL/2, cy = sp.y + SN_CELL/2;
        var kind = this._powerUp.kind;
        var col  = SN_PU_COLORS[kind];
        var pulse = Math.abs(Math.sin(this._animTick * 0.12)) * 2;
        var rad = SN_CELL/2 - 1 + pulse;

        if (kind === SN_PU_GOLD) {
            // Ngôi sao: lõi tròn + bốn cánh
            this._dn.drawDot(cc.p(cx, cy), rad, col);
            var hl = cc.color(255, 230, 100);
            this._dn.drawDot(cc.p(cx+rad*0.6, cy), rad*0.45, hl);
            this._dn.drawDot(cc.p(cx-rad*0.6, cy), rad*0.45, hl);
            this._dn.drawDot(cc.p(cx, cy+rad*0.6), rad*0.45, hl);
            this._dn.drawDot(cc.p(cx, cy-rad*0.6), rad*0.45, hl);
            this._dn.drawDot(cc.p(cx, cy),         rad*0.35, hl);

        } else if (kind === SN_PU_SHRINK) {
            // Hai mũi tên chụm vào giữa
            this._dn.drawDot(cc.p(cx, cy), rad*0.5, col);
            this._dn.drawSegment(cc.p(cx-rad, cy+rad*0.7), cc.p(cx-rad*0.2, cy), 2, col);
            this._dn.drawSegment(cc.p(cx-rad, cy-rad*0.7), cc.p(cx-rad*0.2, cy), 2, col);
            this._dn.drawSegment(cc.p(cx+rad, cy+rad*0.7), cc.p(cx+rad*0.2, cy), 2, col);
            this._dn.drawSegment(cc.p(cx+rad, cy-rad*0.7), cc.p(cx+rad*0.2, cy), 2, col);

        } else if (kind === SN_PU_GHOST) {
            // Vòng rỗng — nhìn xuyên qua được, đúng nghĩa
            this._dn.drawDot(cc.p(cx, cy), rad, cc.color(col.r, col.g, col.b, 90));
            this._dn.drawDot(cc.p(cx, cy), rad*0.55, SN_C_FIELD);
            this._dn.drawDot(cc.p(cx-rad*0.3, cy+rad*0.2), rad*0.16, col);
            this._dn.drawDot(cc.p(cx+rad*0.3, cy+rad*0.2), rad*0.16, col);

        } else {
            // Mặt đồng hồ
            this._dn.drawDot(cc.p(cx, cy), rad, cc.color(col.r, col.g, col.b, 200));
            this._dn.drawDot(cc.p(cx, cy), rad*0.72, SN_C_FIELD);
            this._dn.drawSegment(cc.p(cx, cy), cc.p(cx, cy + rad*0.55), 2, col);
            this._dn.drawSegment(cc.p(cx, cy), cc.p(cx + rad*0.4, cy), 2, col);
        }
    }
});

SnakeGameLayer.create = function () {
    var l = new SnakeGameLayer();
    if (l && l.init()) return l;
    return null;
};
