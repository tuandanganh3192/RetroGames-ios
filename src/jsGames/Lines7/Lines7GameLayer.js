/**
 * Lines7GameLayer.js — vòng chơi của 7x7.
 *
 * Luật lấy nguyên từ bản gốc (xem đầu Lines7Defs.js để biết dẫn nguồn từng dòng).
 * File này chỉ lo: vẽ, chạm, hoạt ảnh, HUD, booster, quảng cáo, lưu điểm.
 *
 * ══ BỘ MINIMAL MATTE (Lines7_dev, anh duyệt bộ mockup v3 ngày 02/11) ══
 *
 * 1. QUÂN CỜ LÀ VIÊN BÓNG NHÁM CÓ KHỐI (kiểu Lines 98 hiện đại), không còn ô vuông phẳng.
 *    Mọi hình là SPRITE trong atlas Codex vẽ (Lines7Assets.js) — không còn DrawNode nào, và
 *    không có gì vẽ lại mỗi khung: mỗi ô giữ một node bóng, chỉ dựng lại khi màu / trạng thái
 *    chọn của ô đó đổi (_syncBalls). Mỗi khung chỉ đổi toạ độ / cỡ / độ mờ của vài sprite.
 *
 * 2. BỐ CỤC TỰ CO GIÃN THEO BANNER (l7Layout). Banner hiện / ẩn / đổi cỡ thì tính lại: HUD
 *    và hàng nút dựng lại (_buildChrome), bàn cờ TRƯỢT về chỗ mới.
 *
 * 3. HIỆU ỨNG "WOW" bằng action: chọn bóng = nảy + quầng vàng; kéo đường = chấm sáng chạy
 *    + vòng đích; lăn = vệt chấm; ăn hàng = bóng phồng vỡ + mảnh + sóng + vệt sáng dọc hàng
 *    + "+40" / "COMBO x2!" (+ rung bàn khi ăn lớn); thả bóng = nảy bung + lấp lánh; lên cấp =
 *    thẻ LEVEL UP + chùm tia + mưa bóng; hết ván = popup riêng (BOARD IS FULL / NEW BEST / GAME
 *    OVER), không còn popup dùng chung.
 *
 * 4. Booster KHÔNG cho điểm.
 *    RECOLOR và REMOVE có thể vô tình tạo ra hàng 4. Hàng đó vẫn nổ (để bàn cờ
 *    không có hàng 4 nằm chình ình), nhưng KHÔNG cộng điểm, KHÔNG tăng combo,
 *    KHÔNG tăng số lần ăn. Nếu cho điểm thì 15 kim cương đổi được điểm, và cái duy
 *    nhất người chơi đem ra so với nhau là điểm.
 */

// Nhịp trượt của quân cờ: mỗi ô 0,045 s. Bản gốc chạy animation theo cả đường đi
// nên đường dài đi lâu hơn, giữ nguyên cảm giác đó. Trần 0,42 s vì đường vòng vèo
// qua nửa bàn có thể dài 20 ô — chờ ngần ấy là mất nhịp.
var L7_STEP_T   = 0.045;
var L7_MOVE_MAX = 0.42;

var L7_CLEAR_T  = 0.32;   // bóng ăn được phồng lên rồi vỡ
// 04/11 (anh: "popup new level hiện quá nhanh"): thẻ LEVEL UP chờ hiệu ứng ăn hàng (vỡ 0,32 s + chữ "+40" bay ~0,9 s)
// xong rồi mới bật, cộng một nhịp nghỉ để mắt kịp đọc điểm.
var L7_LEVELUP_DELAY = 0.95;
var L7_SPAWN_T  = 0.24;   // bóng mới nảy bung ra

var Lines7GameLayer = cc.Layer.extend({

    /**
     * @param resume trạng thái ván dở lấy từ L7Profile.loadRun(), hoặc null/undefined
     *               để bắt đầu ván mới. Sảnh quyết định, không phải lớp này.
     */
    ctor: function (resume) {
        this._super();
        this._resumeSt = resume || null;
        return true;
    },

    // ── vòng đời ────────────────────────────────────────────────────

    onEnter: function () {
        this._super();
        Lines7SoundEngine.music(0.5);
        if (this._booted) return;
        this._booted = true;

        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._uiFont = L7_FONT;   // Popups.js đọc cờ này cho popup thoát

        L7Assets.ensure();

        // Banner NEO TRÊN (xem khối "BANNER cho game casual" trong src/Ads/CasualAds.js):
        // mép dưới là hàng năm nút, dải chạm dày nhất màn hình. _bannerH = 0 lúc này là cố
        // ý — quảng cáo về sau 1-3 giây, khung hình đầu phải dựng được ngay; cú gọi lại muộn
        // do CasualAds bắn sang _applyBannerHeight.
        this._bannerH = 0;
        this._st = l7SafeTop();   // tai thỏ / Dynamic Island (đv winSize, chỉ iOS dọc > 0): HUD neo dưới max(banner, _st)
        this._L = l7Layout(this._W, this._H, 0, this._st);

        this._ready = false;
        this._state = 'idle';
        this._clock = 0;

        this._board   = l7NewBoard();
        this._plan    = [];       // lứa quân đã HỨA cho lượt sau — [{i,c}] (#298)

        // Trạng thái ngón tay. Khai báo ở đây để vòng vẽ chạy được ngay từ khung
        // đầu tiên, trước cả khi có cú chạm nào.
        this._pPath    = null;
        this._pTo      = -1;
        this._dragMode = false;
        this._pPathT0  = 0;

        this._ballNodes = [];
        this._ballKey   = [];
        for (var i = 0; i < L7_CELLS; i++) { this._ballNodes.push(null); this._ballKey.push(-1); }

        var bg = L7Assets.quad(this._W, this._H, L7_C_PAGE);
        this.addChild(bg, -10);

        this._buildBoard();

        // Tầng hiệu ứng trên cùng (chữ điểm, thẻ lên cấp, mưa bóng), toạ độ màn hình.
        this._fxTop = new cc.Node();
        this.addChild(this._fxTop, 40);

        Lines7SoundEngine.init();

        this._best   = this._loadInt(L7_BEST_KEY, 0);
        this._career = this._loadCareer();

        this._backRect   = {};
        this._boostRects = [];
        this._buildChrome();
        this._initTip();
        this._initInput();
        // Back về SẢNH của game này, không phải nút back chung (nút chung bật popup
        // "EXIT GAME?" rồi rời hẳn khỏi game).
        this._initBackToLobby();

        this._ready = true;
        this._reset(this._resumeSt);
        this.scheduleUpdate();

        // Gắn CUỐI CÙNG, sau khi mọi node đã có mặt: attachBanner gọi onHeight ngay
        // trong lúc gắn, và cú gọi đó chạy _applyBannerHeight.
        var self = this;
        CasualAds.attachBanner(this, 'Lines7', function (h) {
            self._applyBannerHeight(h);
        });
    },

    onExit: function () {
        // Gỡ TRƯỚC this._super(): sau _super() layer đã rời cây node, mà callback
        // chiều cao còn sống thì nó vẫn gọi vào một layer chết.
        CasualAds.detachBanner(this);

        this.unscheduleUpdate();
        if (this._touchLsn) {
            cc.eventManager.removeListener(this._touchLsn);
            this._touchLsn = null;
        }
        Lines7SoundEngine.stopAll();
        this._super();
    },

    /**
     * Banner vừa hiện / vừa đổi cỡ / vừa biến mất. h đã là ĐƠN VỊ THIẾT KẾ.
     *
     * Chốt `h === this._bannerH`: SDK bắn sự kiện chiều cao lặp lại mỗi lần refresh banner,
     * không chặn thì cứ ngần ấy giây HUD lại dựng lại một lần.
     *
     * Bàn cờ TRƯỢT về chỗ mới (anh dặn "tự động căn chỉnh khi có banner hiện ra"); toạ độ
     * chạm đọc this._L mới ngay, nên trong 0,25 giây trượt cú chạm có thể lệch một chút —
     * chấp nhận được, banner chỉ đổi vài lần một ván.
     */
    _applyBannerHeight: function (h) {
        h = h || 0;
        if (!this._booted) return;
        if (h === this._bannerH) return;
        this._bannerH = h;

        var oldCell = this._L.cell;
        this._L = l7Layout(this._W, this._H, h, this._st);

        if (Math.abs(oldCell - this._L.cell) > 0.01) {
            this._buildBoard();
        } else {
            this._boardNode.stopAllActions();
            this._boardNode.runAction(
                cc.moveTo(0.25, cc.p(this._L.gridX, this._L.gridY)).easing(cc.easeSineOut()));
        }
        this._buildChrome();
        this._boardDirty = true;
        this._hudDirty   = true;
        this._boostDirty = true;
    },

    // ── một ván ─────────────────────────────────────────────────────

    /**
     * @param st ván dở cần dựng lại, hoặc null để phát ván mới.
     *
     * Gộp hai đường vào một hàm chứ không tách _reset/_restore vì phần DỌN SẠCH
     * (bỏ ô đang chọn, bỏ hoạt ảnh dở, bỏ booster đang chờ) giống hệt nhau, và mọi
     * lần tách ra trước đây đều kết thúc bằng việc quên dọn một biến.
     */
    _reset: function (st) {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._sel     = -1;      // ô đang chọn, -1 = chưa chọn
        this._reach   = null;    // mảng bool ô tới được của quân đang chọn
        this._anim    = null;    // quân đang trượt
        this._clearing = [];     // các quân đang vỡ
        this._spawning = [];     // các quân đang nảy ra
        this._boostId = null;    // booster đang chờ chọn mục tiêu
        this._reSrc   = -1;      // quân nguồn của RECOLOR / PHASE
        this._backup  = null;
        this._clearPreview();    // vệt đường đi (#297)
        this._hideTip();         // tooltip booster (#302)
        this._closePopup(true);  // 05/11: PLAY AGAIN -> popup kết ván rút nhanh trong lúc bàn mới nảy ra
        if (this._moveNode) { this._moveNode.removeFromParent(); this._moveNode = null; }

        this._state = 'idle';

        if (st) {
            this._board    = st.board.slice(0);
            this._score    = st.score;
            this._combo    = st.combo;
            this._lines    = st.lines;
            this._moves    = st.moves;
            this._undoFree = st.undoFree;
            this._maxCombo = st.maxCombo || 0;
            this._plan     = this._readPlan(st.preview);

            // Kỷ lục TRƯỚC ván này phải lấy từ bản lưu, không lấy this._best: từ #294
            // điểm cao được ghi xuống đĩa NGAY trong lúc chơi, so với nó thì "NEW BEST"
            // không bao giờ bật được nữa.
            this._bestAtStart = (typeof st.bestBefore === 'number') ? st.bestBefore
                                                                   : this._best;
        } else {
            this._board   = l7NewBoard();
            this._score   = 0;
            this._combo   = 0;
            this._lines   = 0;
            this._moves   = 0;
            this._maxCombo = 0;
            this._undoFree = L7_UNDO_START;
            this._bestAtStart = this._best;

            // j9.i.l(): thả lứa đầu TRƯỚC rồi mới bốc hàng xem trước. Làm ngược lại thì
            // lứa đầu tiên chính là thứ đang hiện ở ô xem trước.
            l7Spawn(this._board, this._rollColors());
            this._rollPlan();

            // "Số ván đã chơi" cộng NGAY LÚC BẮT ĐẦU chứ không lúc kết thúc (#294).
            this._career.games++;
            this._saveCareer();
        }

        // Mốc "đã ghi vào sổ nghề tới đâu". Xem _flushCareer.
        this._cLines = this._lines;
        this._cMoves = this._moves;

        // Bàn mới: mọi ô bóng dựng lại từ đầu và nảy ra một lượt cho có không khí.
        this._popSet = {};
        for (var i = 0; i < L7_CELLS; i++) {
            this._ballKey[i] = -2;
            if (this._board[i] !== L7_EMPTY) this._popSet[i] = true;
        }

        this._boardDirty = true;
        this._hudDirty   = true;
        this._boostDirty = true;
        this._updateHUD();
        this._setHint('');
        this._saveRun();

        Lines7SoundEngine.playStart();
    },

    // ── lứa quân sắp tới ────────────────────────────────────────────
    //
    // #298: lứa sau là một BẢN KẾ HOẠCH `[{i, c}]` — bốc luôn cả ô lẫn màu ngay từ lượt
    // này, rồi đánh dấu sẵn lên bàn cờ (bóng nhỏ mờ). Hàng UP NEXT và các dấu trên bàn
    // nói CÙNG một chuyện.

    /** Bốc màu cho lứa sau, đúng số màu và số quân của cấp hiện tại (#299). */
    _rollColors: function () {
        return l7RandColors(l7SpawnCount(this._lines), l7NumColors(this._lines));
    },

    /**
     * Bốc kế hoạch lứa sau và làm bẩn HUD (hàng UP NEXT đọc từ đây).
     *
     * Trả về mảng RỖNG nếu bàn cờ không còn đủ ô trống. Không coi đó là thua ngay: người
     * chơi vẫn còn cả một lượt để ăn hàng và mở chỗ ra (xem _resolveTurn).
     */
    _rollPlan: function () {
        this._plan = l7PlanSpawn(this._board, this._rollColors());
        this._hudDirty = true;
        this._boardDirty = true;
    },

    /**
     * Đọc trường `preview` của một bản ghi ván dở, chấp nhận CẢ HAI đời dữ liệu (mảng số
     * của đời cũ / mảng {i, c} của đời nay). Không nâng `ver` vì nâng là vứt ván dở của
     * mọi người đang chơi.
     */
    _readPlan: function (raw) {
        if (!raw || !raw.length) return [];
        if (typeof raw[0] === 'number') return l7PlanSpawn(this._board, raw.slice(0));
        var out = [], k;
        for (k = 0; k < raw.length; k++) out.push({ i: raw[k].i, c: raw[k].c });
        return out;
    },

    // ── sổ nghề ─────────────────────────────────────────────────────

    /**
     * Đẩy số dòng / số nước của ván đang chơi vào sổ nghề NGAY, không đợi hết ván
     * (#294). CHỈ CỘNG THÊM, không bao giờ trừ: UNDO kéo _lines tụt lại, mà người chơi
     * ĐÃ THẬT SỰ ăn cái hàng đó rồi.
     */
    _flushCareer: function () {
        var dirty = false;
        var dl = this._lines - this._cLines;
        var dm = this._moves - this._cMoves;
        if (dl > 0) { this._career.lines += dl; this._cLines = this._lines; dirty = true; }
        if (dm > 0) { this._career.moves += dm; this._cMoves = this._moves; dirty = true; }
        if (dirty) this._saveCareer();

        // Kỷ lục cũng chốt ngay. So với _bestAtStart chứ không với _best để biết ván NÀY
        // có phải ván phá kỷ lục không (xem _endGame).
        if (this._score > this._best) {
            this._best = this._score;
            this._saveInt(L7_BEST_KEY, this._best);
        }
    },

    // ════════════════════════════════════════════════════════════════
    // BÀN CỜ
    // ════════════════════════════════════════════════════════════════

    /**
     * Nền bàn cờ: một mảng màu vạch + 49 ô phẳng (đúng mockup: ô trống nhạt, tách nhau bằng
     * vạch mảnh 2 đơn vị), cộng các tầng con. Toạ độ trong _boardNode tính từ góc dưới-trái
     * bàn cờ. Dựng lại khi cạnh ô đổi (máy 4:3 có banner).
     */
    _buildBoard: function () {
        var L = this._L, c = L.cell, i;
        if (this._boardNode) this._boardNode.removeFromParent();

        var bn = new cc.Node();
        bn.setPosition(L.gridX, L.gridY);
        this.addChild(bn, 2);
        this._boardNode = bn;

        bn.addChild(L7Assets.quad(L.grid, L.grid, L7_C_GAP), 0);
        for (i = 0; i < L7_CELLS; i++) {
            var q = L7Assets.quad(c - 2, c - 2, L7_C_CELL);
            q.setPosition(l7X(i) * c + 1, (L7_N - 1 - l7Y(i)) * c + 1);
            bn.addChild(q, 0);
        }

        this._markNode = new cc.Node();    // bóng mờ nhỏ: lứa sau sẽ rơi vào đây
        bn.addChild(this._markNode, 1);

        this._halo = L7Assets.spW('halo', c * 1.12);
        this._halo.setVisible(false);
        bn.addChild(this._halo, 2);

        this._pathNode = new cc.Node();    // chấm đường đi + vòng đích
        bn.addChild(this._pathNode, 3);
        this._pathDots = [];
        this._pathRing = null;

        this._ballLayer = new cc.Node();
        bn.addChild(this._ballLayer, 5);

        this._fxBoard = new cc.Node();     // mảnh vỡ, sóng, vệt sáng (toạ độ bàn cờ)
        bn.addChild(this._fxBoard, 10);

        for (i = 0; i < L7_CELLS; i++) { this._ballNodes[i] = null; this._ballKey[i] = -2; }
        this._moveNode = null;
        this._marksKey = '';
        this._pathKey = '';
        this._boardDirty = true;
    },

    /** Tâm ô i trong toạ độ bàn cờ. */
    _cx: function (i) { return (l7X(i) + 0.5) * this._L.cell; },
    _cy: function (i) { return (L7_N - 0.5 - l7Y(i)) * this._L.cell; },

    /** Đường kính bóng trên bàn: 80 % cạnh ô như mockup. */
    _ballD: function () { return this._L.cell * 0.80; },

    /** Một viên bóng có bóng đổ dưới chân. Gốc node = tâm viên bóng. */
    _makeBall: function (c, d) {
        var n = L7Assets.group();
        var sh = L7Assets.spW('shadow', d * 0.95);
        sh.setPosition(0, -d * 0.42);
        sh.setOpacity(150);
        n.addChild(sh, 0);
        var b = L7Assets.ball(c, d);
        n.addChild(b, 1);
        n._l7Ball = b;
        n._l7Shadow = sh;
        return n;
    },

    /**
     * Đồng bộ node bóng với mảng _board. Ô nào đổi màu hoặc đổi trạng thái chọn mới dựng
     * lại node — dựng mới chứ không setSpriteFrame (setSpriteFrame trên JSB làm mất blend).
     * Quân đang lăn (_anim.to) tạm ẩn khỏi ô đích tới khi lăn xong.
     */
    _syncBalls: function () {
        var D = this._ballD(), i;
        for (i = 0; i < L7_CELLS; i++) {
            var c = this._board[i];
            if (this._anim && i === this._anim.to) c = L7_EMPTY;
            var sel = (c !== L7_EMPTY && i === this._sel) ? 1 : 0;
            var key = (c === L7_EMPTY) ? -1 : c * 2 + sel;
            if (this._ballKey[i] === key) continue;
            this._ballKey[i] = key;
            if (this._ballNodes[i]) { this._ballNodes[i].removeFromParent(); this._ballNodes[i] = null; }
            if (c === L7_EMPTY) continue;

            var n = this._makeBall(c, D);
            n.setPosition(this._cx(i), this._cy(i));
            this._ballLayer.addChild(n, 7 - l7Y(i));
            this._ballNodes[i] = n;

            if (sel) {
                // Bóng đang cầm NẢY tại chỗ, bóng đổ co lại khi bóng lên cao.
                var b = n._l7Ball, sh = n._l7Shadow, s0 = sh.getScale();
                b.runAction(cc.repeatForever(cc.sequence(
                    cc.moveBy(0.22, cc.p(0, D * 0.16)).easing(cc.easeOut(2)),
                    cc.moveBy(0.22, cc.p(0, -D * 0.16)).easing(cc.easeIn(2)))));
                sh.runAction(cc.repeatForever(cc.sequence(
                    cc.scaleTo(0.22, s0 * 0.78), cc.scaleTo(0.22, s0))));
            } else if (this._popSet && this._popSet[i]) {
                this._fxPop(n, i);
            } else if (i === this._landAt) {
                n.runAction(cc.sequence(cc.scaleTo(0.07, 1.14, 0.86), cc.scaleTo(0.09, 0.95, 1.06),
                                        cc.scaleTo(0.07, 1, 1)));
            }
        }
        this._popSet = null;
        this._landAt = -1;
        this._syncMarks();
        this._syncHalo();
        this._boardDirty = false;
    },

    /** Bóng mờ nhỏ ở các ô lứa sau sẽ rơi vào (#298) — dựng lại khi kế hoạch / bàn đổi. */
    _syncMarks: function () {
        var key = '', k, pl;
        if (this._plan && this._state !== 'over' && this._state !== 'waiting') {
            for (k = 0; k < this._plan.length; k++) {
                pl = this._plan[k];
                if (this._board[pl.i] === L7_EMPTY) key += pl.i + ':' + pl.c + ',';
            }
        }
        if (key === this._marksKey) return;
        this._marksKey = key;
        this._markNode.removeAllChildren();
        if (!key) return;
        var d = this._ballD() * 0.34;
        for (k = 0; k < this._plan.length; k++) {
            pl = this._plan[k];
            if (this._board[pl.i] !== L7_EMPTY) continue;
            var m = L7Assets.ball(pl.c, d);
            m.setPosition(this._cx(pl.i), this._cy(pl.i));
            m.setOpacity(120);
            this._markNode.addChild(m);
        }
    },

    /** Quầng vàng của ô đang cầm (hoặc quân nguồn của RECOLOR). Độ sáng nhịp trong _tickFx. */
    _syncHalo: function () {
        var at = -1;
        if (this._sel >= 0 && this._board[this._sel] !== L7_EMPTY) at = this._sel;
        else if (this._state === 'boost' && this._reSrc >= 0) at = this._reSrc;
        if (at < 0) { this._halo.setVisible(false); return; }
        this._halo.setPosition(this._cx(at), this._cy(at));
        this._halo.setVisible(true);
    },

    /**
     * Chấm đường đi + vòng đích (#297), hoặc chấm mọi ô trống khi đang nhắm PHASE. Dựng lại
     * khi đường đổi; nhịp sáng chạy dọc đường làm trong _tickFx (chỉ đổi cỡ / độ mờ).
     */
    _syncPath: function () {
        var key = '', k;
        var phase = (this._boostId === 'phase' && this._reSrc >= 0 &&
                     this._board[this._reSrc] !== L7_EMPTY);
        if (this._pPath && this._pPath.length > 1 && this._sel >= 0) key = 'p' + this._pPath.join(',');
        else if (phase) key = 'f' + this._reSrc + ':' + this._board.join('');
        if (key === this._pathKey) return;
        this._pathKey = key;
        this._pathNode.removeAllChildren();
        this._pathDots = [];
        this._pathRing = null;
        this._pathGlow = null;
        if (!key) return;

        var c = this._L.cell;
        if (key.charAt(0) === 'f') {
            for (k = 0; k < L7_CELLS; k++) {
                if (this._board[k] !== L7_EMPTY) continue;
                var fd = L7Assets.spW('dot', c * 0.20);
                fd.setPosition(this._cx(k), this._cy(k));
                fd.setOpacity(150);
                this._pathNode.addChild(fd);
            }
            return;
        }
        var steps = this._pPath.length - 1;
        for (k = 1; k < steps; k++) {
            var dot = L7Assets.spW('dot', c * 0.30);
            this._pathDotS = dot.getScale();
            dot.setPosition(this._cx(this._pPath[k]), this._cy(this._pPath[k]));
            this._pathNode.addChild(dot, 1);
            this._pathDots.push(dot);
        }
        var to = this._pPath[steps];
        var gl = L7Assets.spW('glow', c * 0.85);
        gl.setColor(cc.color(255, 214, 130));
        gl.setPosition(this._cx(to), this._cy(to));
        gl.setOpacity(110);
        this._pathNode.addChild(gl, 0);
        this._pathGlow = gl;
        var ring = L7Assets.spW('ring', c * 0.56);
        ring.setColor(cc.color(120, 120, 120));
        this._pathRingS = ring.getScale();
        ring.setPosition(this._cx(to), this._cy(to));
        this._pathNode.addChild(ring, 2);
        this._pathRing = ring;
    },

    /** Vị trí quân đang lăn, toạ độ bàn cờ. */
    _animPos: function () {
        var a = this._anim;
        var f = a.t / a.dur;
        if (f > 1) f = 1;
        var seg = a.path.length - 1;
        var g = f * seg;
        var i0 = Math.floor(g);
        if (i0 > seg - 1) i0 = seg - 1;
        if (i0 < 0) i0 = 0;
        var u = g - i0;
        var pA = a.path[i0], pB = a.path[i0 + 1];
        return {
            x: this._cx(pA) + (this._cx(pB) - this._cx(pA)) * u,
            y: this._cy(pA) + (this._cy(pB) - this._cy(pA)) * u
        };
    },

    // ════════════════════════════════════════════════════════════════
    // HUD + HÀNG NÚT (dựng lại mỗi lần bố cục đổi)
    // ════════════════════════════════════════════════════════════════

    /**
     * Toàn bộ phần "khung" quanh bàn cờ: hàng 1 (LEVEL + thanh tiến độ + ví), hàng 2 (ba thẻ
     * SCORE / COMBO / UP NEXT), dòng gợi ý, dải nút đáy. Toạ độ x theo khung xám đã duyệt
     * (l7-reskin-art/ref/mk_ref4.py, màn rộng 500); y theo l7Layout. Cỡ chữ nở theo L.grow
     * (máy dư chỗ thì chữ / nút to hơn thay vì để trống).
     */
    _buildChrome: function () {
        var L = this._L, k = L.k, g = L.grow, W = this._W;
        if (this._chrome) this._chrome.removeFromParent();
        var ch = new cc.Node();
        this.addChild(ch, 5);
        this._chrome = ch;

        // ── hàng 1 ──
        var cy = L.row1Y;
        this._lvlLbl = this._lbl(ch, 'LEVEL 1', 26 * k + g * 0.03, L7_INK, 16 * k, cy, 0);
        this._trackX = 160 * k;
        this._trackW = 190 * k;
        this._trackY = cy + 5 * k;
        this._trackH = 10 * k;
        var tr = L7Assets.slice3H('track', this._trackW, this._trackH);
        tr.setPosition(this._trackX + this._trackW / 2, this._trackY);
        ch.addChild(tr, 1);
        this._trackFill = null;
        this._trackFrac = -1;
        this._subLine = this._lbl(ch, '', 12 * k, L7_C_DIM, 160 * k, cy - 12 * k, 0);

        var wh = Math.min(40 * k, L.row1H - 6 * k);
        var wallet = L7Assets.slice3H('pill', 110 * k, wh);
        wallet.setPosition(429 * k, cy);
        ch.addChild(wallet, 1);
        this._gemIcon = L7Assets.gem(34 * k);
        this._gemScale = this._gemIcon.getScale();
        this._gemIcon.setPosition(396 * k, cy);
        ch.addChild(this._gemIcon, 2);
        this._gemLbl = this._lbl(ch, '0', 20 * k, L7_INK, 474 * k, cy, 1);

        // ── hàng 2: ba thẻ ──
        var top = L.row2Top, h = L.row2H;
        var vs = 34 * k + g * 0.15;
        var cards = [[16, 166, 'SCORE'], [176, 296, 'COMBO'], [306, 484, 'UP NEXT']];
        for (var n = 0; n < 3; n++) {
            var x0 = cards[n][0] * k, x1 = cards[n][1] * k;
            var card = L7Assets.slice9('card', x1 - x0, h, 0.6);
            card.setPosition((x0 + x1) / 2, top - h / 2);
            ch.addChild(card, 1);
            this._lbl(ch, cards[n][2], 14 * k, L7_C_DIM, x0 + 14 * k, top - 20 * k, 0);
        }
        var vy = top - (20 * k + (h - 20 * k) / 2 + 4 * k);
        this._scoreLbl = this._lbl(ch, '0', vs, L7_INK, 30 * k, vy, 0);
        this._comboLbl = this._lbl(ch, '0x', vs, L7_INK, 190 * k, vy, 0);

        var sz = Math.min(34 * k, (h - 41 * k) / 2);
        var gx = 470 * k - (3 * sz + 10 * k);
        this._slots = [];
        for (var s = 0; s < L7_SPAWN_MAX; s++) {
            var sx = gx + (s % 3) * (sz + 5 * k) + sz / 2;
            var sy = top - 34 * k - Math.floor(s / 3) * (sz + 5 * k) - sz / 2;
            var slot = L7Assets.spW('slot', sz);
            slot.setPosition(sx, sy);
            ch.addChild(slot, 2);
            this._slots.push({ x: sx, y: sy, d: sz * 0.78 });
        }
        this._nextNode = new cc.Node();
        ch.addChild(this._nextNode, 3);
        this._nextKey = '';

        // ── dòng gợi ý ──
        this._hintLbl = this._lbl(ch, this._hintTxt || '', 15 * k + g * 0.05, [96, 96, 96], W / 2, L.hintY, 0.5);

        // ── hàng nút đáy: khay trắng bo góc trên (mockup m05), nút back hẹp, bốn nút vật phẩm ──
        var tray = L7Assets.slice9('card', W + 4 * k, L.barH + 30 * k, 0.8);
        tray.setPosition(W / 2, (L.barH - 30 * k) / 2);
        ch.addChild(tray, 0);
        var b = L.btnH, by = L.btnY;
        var backW = Math.max(54 * k, b * 0.67), backH = b * 0.91;
        this._backRect.x = 10 * k;
        this._backRect.y = by + (b - backH) / 2;
        this._backRect.w = backW;
        this._backRect.h = backH;
        var back = L7Assets.slice9('boost', backW, backH, 0.8);
        back.setPosition(10 * k + backW / 2, by + b / 2);
        ch.addChild(back, 1);
        var chev = L7Assets.spW('arrow', Math.min(40 * k, b * 0.34));
        chev.setPosition(10 * k + backW / 2, by + b / 2 + 2 * k);
        ch.addChild(chev, 2);

        var nB = L7_BOOSTERS.length;
        var x0b = 10 * k + backW + 5 * k;
        var bw = (W - 7 * k - x0b - (nB - 1) * 6 * k) / nB;
        var fs = 13 * k + g * 0.05;
        this._boostRects.length = 0;
        this._bBtn = [];
        for (var q = 0; q < nB; q++) {
            var def = L7_BOOSTERS[q];
            var bx = x0b + q * (bw + 6 * k), bcx = bx + bw / 2;
            this._boostRects.push({ x: bx, y: by, w: bw, h: b });

            var halo = L7Assets.slice9('halo', bw + 18 * k, b + 18 * k, 0.7);
            halo.setPosition(bcx, by + b / 2);
            halo.setVisible(false);
            ch.addChild(halo, 1);

            var btn = L7Assets.slice9('boost', bw, b, 0.8);
            btn.setPosition(bcx, by + b / 2);
            ch.addChild(btn, 2);

            var icon = L7Assets.boostIcon(def.id, b * 0.52);
            icon.setPosition(bcx, by + b * 0.70);
            ch.addChild(icon, 3);

            var name = this._lbl(ch, def.name, fs, L7_INK, bcx, by + b * 0.355, 0.5);
            var gem = L7Assets.gem(fs * 1.35);
            ch.addChild(gem, 3);
            var cost = this._lbl(ch, '' + def.cost, fs * 1.08, L7_INK, bcx, by + b * 0.165, 0);
            this._bBtn.push({ halo: halo, icon: icon, name: name, gem: gem, cost: cost, cx: bcx,
                              cy: by + b * 0.165, gw: fs * 1.35 });
        }

        this._hudDirty = true;
        this._boostDirty = true;
        if (this._ready) { this._updateHUD(); this._refreshBoosters(); }
    },

    /** Nhãn chữ neo dọc giữa, `ax` neo ngang (0 trái / 0,5 giữa / 1 phải). */
    _lbl: function (parent, txt, size, rgb, x, y, ax) {
        var t = L7Assets.txt(txt, size, rgb);
        t.setAnchorPoint(cc.p(ax, 0.5));
        t.setPosition(x, y);
        parent.addChild(t, 4);
        return t;
    },

    _updateHUD: function () {
        var pr = l7LevelProgress(this._lines);
        this._lvlLbl.setString('LEVEL ' + l7Level(this._lines));
        this._subLine.setString(pr.left + ' LINES TO NEXT LEVEL');
        this._scoreLbl.setString(l7Fmt(this._score));
        this._comboLbl.setString(this._combo + 'x');
        this._gemLbl.setString(l7Fmt(L7Profile.coins()));
        this._hudDirty = true;
    },

    /** Phần HUD dựng lại theo cờ bẩn: ruột thanh tiến độ + bóng UP NEXT. */
    _redrawHUD: function () {
        var pr = l7LevelProgress(this._lines);
        if (pr.frac !== this._trackFrac) {
            this._trackFrac = pr.frac;
            if (this._trackFill) { this._trackFill.removeFromParent(); this._trackFill = null; }
            var fw = this._trackW * pr.frac;
            if (fw > 0.5) {
                if (fw < this._trackH) fw = this._trackH;
                this._trackFill = L7Assets.slice3H('fill', fw, this._trackH);
                this._trackFill.setPosition(this._trackX + fw / 2, this._trackY);
                this._chrome.addChild(this._trackFill, 2);
            }
        }

        var colors = l7PlanColors(this._plan || []);
        var key = colors.join(',');
        if (key !== this._nextKey) {
            this._nextKey = key;
            this._nextNode.removeAllChildren();
            for (var k = 0; k < colors.length && k < this._slots.length; k++) {
                var s = this._slots[k];
                var b = L7Assets.ball(colors[k], s.d);
                var bs = b.getScale();
                b.setPosition(s.x, s.y);
                this._nextNode.addChild(b);
                b.setScale(0);
                b.runAction(cc.sequence(cc.delayTime(k * 0.04),
                    cc.scaleTo(0.16, bs).easing(cc.easeBackOut())));
            }
        }
        this._hudDirty = false;
    },

    /**
     * Dòng gợi ý dưới bàn. Rỗng = câu mặc định của mockup ("TAP A BALL, THEN AN EMPTY CELL"),
     * đang cầm bóng thì nhắc chạm ô trống.
     */
    _setHint: function (s) {
        if (!s) s = (this._sel >= 0 && this._state === 'idle') ? 'NOW TAP AN EMPTY CELL'
                                                               : 'TAP A BALL, THEN AN EMPTY CELL';
        if (this._hintTxt === s) return;
        this._hintTxt = s;
        if (this._hintLbl) this._hintLbl.setString(s);
    },

    // ── booster ─────────────────────────────────────────────────────

    /**
     * Ba trạng thái nút: bấm được (icon màu, chữ đậm), không đủ kim cương (icon mờ, chữ xám),
     * đang lên nòng (quầng vàng quanh nút, nhịp sáng trong _tickFx). Giá luôn đi kèm icon
     * kim cương; UNDO còn lượt miễn phí thì ghi "FREE xN" xanh lá, không có kim cương.
     */
    _refreshBoosters: function () {
        var coins = L7Profile.coins();
        for (var k = 0; k < L7_BOOSTERS.length; k++) {
            var b = L7_BOOSTERS[k], o = this._bBtn[k];
            var free = (b.id === 'undo' && this._undoFree > 0);
            var can  = free || coins >= b.cost;
            var on   = (this._boostId === b.id);

            o.halo.setVisible(on);
            o.icon.setOpacity(can ? 255 : 105);
            var ink = can ? L7_INK : [165, 165, 165];
            o.name.setColor(cc.color(ink[0], ink[1], ink[2]));
            o.gem.setOpacity(can ? 255 : 120);

            if (free) {
                o.cost.setString('FREE x' + this._undoFree);
                o.cost.setColor(cc.color(L7_C_GREEN[0], L7_C_GREEN[1], L7_C_GREEN[2]));
                o.cost.setAnchorPoint(cc.p(0.5, 0.5));
                o.cost.setPosition(o.cx, o.cy);
                o.gem.setVisible(false);
            } else {
                o.cost.setString('' + b.cost);
                o.cost.setColor(cc.color(ink[0], ink[1], ink[2]));
                // cặp [kim cương][số] canh giữa nút: đo bề ngang số rồi đặt cả cặp
                var w = o.cost.getContentSize().width;
                if (!(w > 0)) w = ('' + b.cost).length * 8;
                var gw = o.gw, gap = 4 * this._L.k;
                var left = o.cx - (gw + gap + w) / 2;
                o.gem.setVisible(true);
                o.gem.setPosition(left + gw / 2, o.cy);
                o.cost.setAnchorPoint(cc.p(0, 0.5));
                o.cost.setPosition(left + gw + gap, o.cy);
            }
        }
        this._boostDirty = false;
    },

    /**
     * TOOLTIP NHẤN GIỮ (#302) — dựng một lần, sau đó chỉ đổi chữ và đổi chỗ. Nhấn giữ không
     * tốn một điểm ảnh nào và là cử chỉ có sẵn trên Android. Bề rộng đóng cứng theo màn hình
     * để hộp không nhảy cỡ khi rê ngón từ nút này sang nút khác.
     */
    _initTip: function () {
        var w = Math.min(this._W - 24, 320), h = 70;
        this._tip = new cc.Node();
        this._tip.setVisible(false);
        this.addChild(this._tip, 80);

        var box = L7Assets.slice9('card_dark', w, h, 0.5);
        box.setPosition(0, h / 2);
        this._tip.addChild(box, 0);

        this._tipW    = w;
        this._tipName = this._tipLabel(16, [255, 255, 255], h - 18);
        this._tipL1   = this._tipLabel(13, [205, 205, 205], h - 39);
        this._tipL2   = this._tipLabel(13, [205, 205, 205], h - 56);
        this._tipShown = false;
        this._holdIdx  = -1;
        this._holdT    = 0;
    },

    _tipLabel: function (size, rgb, y) {
        var t = L7Assets.txt('', size, rgb);
        t.setPosition(0, y);
        this._tip.addChild(t, 1);
        return t;
    },

    /**
     * Bật tooltip cho nút thứ k. ĐẶT LẠI TOÀN BỘ mỗi lần bật, kể cả chỗ đứng: node dùng
     * lại cho cả bốn nút, bẫy kinh điển là nó còn nhớ lần trước.
     */
    _showTip: function (k) {
        var b = L7_BOOSTERS[k], rc = this._boostRects[k];
        if (!b || !rc) return;
        var free = (b.id === 'undo' && this._undoFree > 0);
        this._tipName.setString(b.name + '   ' + (free ? ('FREE x' + this._undoFree)
                                                       : (b.cost + ' GEMS')));
        this._tipL1.setString(b.tip[0]);
        this._tipL2.setString(b.tip[1]);

        var half = this._tipW / 2 + 8;
        var x = rc.x + rc.w / 2;
        if (x < half) x = half;
        if (x > this._W - half) x = this._W - half;

        this._tip.setPosition(x, rc.y + rc.h + 12);
        this._tip.setVisible(true);
        this._tipShown = true;
        // 05/11: hộp bật nhẹ từ đáy (gốc node = mép dưới giữa hộp, ngay trên nút đang giữ)
        this._tip.stopAllActions();
        this._tip.setScale(0.85);
        this._tip.runAction(cc.sequence(cc.scaleTo(0.1, 1.03).easing(cc.easeOut(2)), cc.scaleTo(0.06, 1)));
    },

    /** Tắt tooltip và xoá luôn đồng hồ nhấn giữ. Gọi được cả khi chưa bật. */
    _hideTip: function () {
        if (this._tip) this._tip.setVisible(false);
        this._tipShown = false;
        this._holdIdx  = -1;
        this._holdT    = 0;
    },

    // ── nút về sảnh ─────────────────────────────────────────────────

    /**
     * Phím back cứng phải NUỐT sự kiện: listener của menu (fixed priority 1) vẫn
     * còn sống và sẽ bật popup thoát app nếu để sự kiện chạy tiếp.
     *
     * this._backRect là MỘT object sửa tại chỗ (_buildChrome) — listener giữ tham chiếu
     * tới đúng object này, thay object mới là nút nhận chạm ở chỗ nó không còn đứng nữa.
     */
    _initBackToLobby: function () {
        var self = this;
        var r = this._backRect;

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                if (self._pop || self._popOut) return false;     // popup đang mở / đang rút: nút nằm dưới lớp mờ
                var loc = t.getLocation();
                if (loc.x >= r.x && loc.x <= r.x + r.w && loc.y >= r.y && loc.y <= r.y + r.h) {
                    self._quitToLobby();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);

        var key = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._quitToLobby();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(key, this);
    },

    /**
     * Rời ván. LƯU VÁN DỞ TRƯỚC KHI ĐI — ô "Resume Game" ở sảnh sống bằng đúng cái này.
     * Ba trạng thái 'over' / 'waiting' / 'waitad' đều là "bàn cờ đã chết", không ghi.
     */
    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        this._flushCareer();    // #294 — sảnh phải thấy số mới NGAY khi vừa về tới
        if (this._state !== 'over' && this._state !== 'waiting' &&
            this._state !== 'waitad') this._saveRun();
        L7Assets.hold();
        cc.director.runScene(new Lines7GameScene());
    },

    // ── chạm ────────────────────────────────────────────────────────

    /**
     * swallowTouches để false: nút BACK đăng ký listener riêng trên cùng node và
     * phải còn nhận được chạm của nó.
     *
     * Ba pha vì hai việc đều cần biết ngón tay LÀM GÌ sau khi chạm:
     *   #297 — giữ ngón trên bàn cờ và rê: vẽ đường đi tới ô dưới ngón. Nhả tay mới đi.
     *   #302 — giữ ngón trên nút booster: hiện tooltip. Nhả tay thì KHÔNG kích hoạt.
     */
    _initInput: function () {
        var self = this;
        this._touchLsn = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: false,

            onTouchBegan: function (touch) {
                var l = touch.getLocation();
                var r = self._backRect;
                // Nhả góc nút về sảnh ra cho listener của chính nó.
                if (!self._pop && !self._popOut && r && l.x >= r.x - 4 && l.x <= r.x + r.w + 4 &&
                         l.y >= r.y - 4 && l.y <= r.y + r.h + 4) return false;

                self._tDown  = l;
                self._tMoved = false;
                self._dragMode = false;
                self._hideTip();
                // 05/11: popup đang rút (0,12 s): cả cú chạm này bị nuốt, không lọt xuống bàn cờ / nút
                self._tDead = !!self._popOut;
                if (!self._ready) return true;
                if (self._pop || self._tDead) return true;

                if (self._state === 'idle' || self._state === 'boost') {
                    for (var k = 0; k < self._boostRects.length; k++) {
                        if (self._inRect(self._boostRects[k], l)) {
                            self._holdIdx = k;
                            self._holdT   = 0;
                            return true;
                        }
                    }
                }

                // Đang cầm một quân và ngón đặt lên ô TRỐNG → vào chế độ xem đường.
                if (self._state === 'idle' && self._sel >= 0) {
                    var c = l7CellAt(self._L, l.x, l.y);
                    if (c && self._board[c.i] === L7_EMPTY) {
                        self._dragMode = true;
                        self._previewTo(c.i);
                    }
                }
                return true;
            },

            onTouchMoved: function (touch) {
                var l = touch.getLocation();
                if (self._tDown) {
                    var dx = l.x - self._tDown.x, dy = l.y - self._tDown.y;
                    if (dx * dx + dy * dy > 100) self._tMoved = true;
                }
                if (self._holdIdx >= 0 && !self._inRect(self._boostRects[self._holdIdx], l)) {
                    self._hideTip();
                }
                if (self._dragMode) {
                    var cell = l7CellAt(self._L, l.x, l.y);
                    var to   = cell ? cell.i : -1;
                    if (to !== self._pTo) self._previewTo(to);
                }
                return true;
            },

            onTouchEnded: function (touch) {
                var l = touch.getLocation();
                var hadTip = self._tipShown;
                var hadIdx = self._holdIdx;
                var drag   = self._dragMode;
                var path   = self._pPath;
                var target = self._pTo;
                self._hideTip();
                self._clearPreview();

                if (!self._ready) return;
                if (self._tDead) { self._tDead = false; return; }
                if (self._pop) { self._popTap(l); return; }

                if (hadIdx >= 0) {
                    if (!hadTip && !self._tMoved && self._inRect(self._boostRects[hadIdx], l)) {
                        self._tapBooster(L7_BOOSTERS[hadIdx]);
                    }
                    return;
                }

                if (drag) {
                    if (target >= 0 && path && path.length > 1) {
                        self._startMove(self._sel, target);
                    } else if (self._tMoved) {
                        Lines7SoundEngine.playBlocked();
                        self._setHint('NO PATH');
                    } else {
                        self._onTap(l);
                    }
                    return;
                }

                self._onTap(l);
            },

            onTouchCancelled: function () {
                self._hideTip();
                self._clearPreview();
            }
        });
        cc.eventManager.addListener(this._touchLsn, this);
    },

    // ── xem trước đường đi (#297) ───────────────────────────────────

    /**
     * Tính đường từ quân đang cầm tới ô `i`. Ô không tới được / ô có quân / ngoài bàn đều
     * cho _pPath = null, tức là KHÔNG VẼ GÌ — người chơi đọc sự vắng mặt của vệt đường
     * nhanh hơn đọc một chữ "NO PATH".
     */
    _previewTo: function (i) {
        var had = !!this._pPath;
        this._pTo   = i;
        this._pPath = null;
        if (this._sel >= 0 && i >= 0 && this._board[i] === L7_EMPTY &&
            this._reach && this._reach[i]) {
            this._pPath = l7Path(this._board, this._sel, i);
            // Mốc pha của nhịp sáng chỉ đặt lại khi vệt đường vừa XUẤT HIỆN, không đặt lại
            // mỗi lần đổi ô đích: kéo ngang bàn là năm sáu lần gọi trong nửa giây.
            if (!had) this._pPathT0 = this._clock;
        }
        if (this._pathNode) this._syncPath();
    },

    /** Xoá vệt đường. Gọi ở MỌI chỗ ván đổi trạng thái, không chỉ lúc nhả tay. */
    _clearPreview: function () {
        this._pPath    = null;
        this._pTo      = -1;
        this._dragMode = false;
        this._pPathT0  = 0;
        if (this._pathNode) this._syncPath();
    },

    _inRect: function (r, loc) {
        return !!r && loc.x >= r.x && loc.x <= r.x + r.w && loc.y >= r.y && loc.y <= r.y + r.h;
    },

    _onTap: function (loc) {
        if (!this._ready) return;
        if (this._state !== 'idle' && this._state !== 'boost') return;

        // Nút booster xử ở onTouchEnded (chỉ ở đó mới biết là bấm thật hay giữ đọc tooltip).
        if (this._boostRects) {
            for (var k = 0; k < this._boostRects.length; k++) {
                if (this._inRect(this._boostRects[k], loc)) return;
            }
        }

        var cell = l7CellAt(this._L, loc.x, loc.y);
        if (!cell) {
            // Chạm ra ngoài bàn cờ là cách huỷ, cho cả chọn quân lẫn chế độ booster.
            if (this._state === 'boost') this._cancelBoost();
            else if (this._sel >= 0) this._select(-1);
            return;
        }

        if (this._state === 'boost') { this._boostPick(cell.i); return; }
        this._tapCell(cell.i);
    },

    _tapCell: function (i) {
        var c = this._board[i];

        if (c !== L7_EMPTY) {
            if (i === this._sel) { this._select(-1); Lines7SoundEngine.playDeselect(); }
            else                 { this._select(i);  Lines7SoundEngine.playSelect();   }
            return;
        }

        if (this._sel < 0) return;                    // chưa cầm quân nào

        if (!this._reach || !this._reach[i]) {
            // Bản gốc cũng chỉ báo "không tới được" chứ không đi vòng hộ.
            Lines7SoundEngine.playBlocked();
            this._setHint('NO PATH');
            this._fxDenied(i);
            return;
        }
        this._startMove(this._sel, i);
    },

    _select: function (i) {
        this._sel   = i;
        this._reach = (i >= 0) ? l7Reachable(this._board, i) : null;
        this._clearPreview();
        this._boardDirty = true;
        this._setHint('');
    },

    // ── một nước đi ─────────────────────────────────────────────────

    /**
     * @param direct true = nước đi của booster PHASE: bay THẲNG từ ô này sang ô kia,
     *               không dò đường, không cần đường thông. Vẫn là một NƯỚC ĐI đầy đủ
     *               (tính _moves, kết bằng _resolveTurn(true) nên vẫn thả lứa mới).
     */
    _startMove: function (from, to, direct) {
        var path = direct ? [from, to] : l7Path(this._board, from, to);
        if (!path) { Lines7SoundEngine.playBlocked(); return; }

        // Sao lưu TRƯỚC khi đụng vào bàn cờ, một mức như bản gốc. Trừ nước PHASE: người
        // chơi vừa trả kim cương thật cho nó, undo lùi lại được là coi như được hoàn.
        this._backup = direct ? null : {
            board:   l7Copy(this._board),
            plan:    this._copyPlan(this._plan),
            score:   this._score,
            combo:   this._combo,
            lines:   this._lines,
            undoFree: this._undoFree
        };

        var c = this._board[from];
        this._board[from] = L7_EMPTY;
        this._board[to]   = c;
        this._moves++;
        L7Profile.missionProgress('move', 1);

        var steps = direct ? (Math.abs(l7X(to) - l7X(from)) + Math.abs(l7Y(to) - l7Y(from)))
                           : (path.length - 1);
        var dur = Math.min(L7_MOVE_MAX, steps * L7_STEP_T);
        if (dur < 0.06) dur = 0.06;
        this._anim = { path: path, to: to, c: c, t: 0, dur: dur, ghost: !!direct, trail: 0 };

        // Viên bóng lăn: node riêng chạy theo _animPos mỗi khung (xem _tickFx).
        if (this._moveNode) this._moveNode.removeFromParent();
        this._moveNode = this._makeBall(c, this._ballD());
        this._moveNode.setPosition(this._cx(from), this._cy(from));
        if (direct) this._moveNode.setOpacity(170);    // PHASE: bóng ma xuyên qua
        this._ballLayer.addChild(this._moveNode, 20);

        this._sel   = -1;
        this._reach = null;
        this._clearPreview();
        this._state = 'move';
        this._boardDirty = true;
        this._setHint('');
        Lines7SoundEngine.playMove();
    },

    /** Bản sao SÂU của lứa quân sắp tới (slice chỉ chép tham chiếu object). */
    _copyPlan: function (p) {
        var out = [], k;
        if (!p) return out;
        for (k = 0; k < p.length; k++) out.push({ i: p[k].i, c: p[k].c });
        return out;
    },

    /** Về trạng thái chờ: đổi state, làm mới HUD, ghi ván dở, chốt sổ nghề. */
    _toIdle: function () {
        this._state = 'idle';
        this._updateHUD();
        this._setHint('');
        this._saveRun();
        this._flushCareer();    // #294 — sổ nghề chốt theo LƯỢT, không chờ hết ván
    },

    /**
     * Diễn biến sau khi quân cờ đã yên vị — chép đúng j9.i.k().
     *
     * `postMove` = true nghĩa là vừa xong một NƯỚC ĐI của người chơi (nhánh có thả
     * quân mới); false nghĩa là đang kiểm lại sau khi quân vừa được thả xuống.
     */
    _resolveTurn: function (postMove) {
        var m = l7FindMatches(this._board);

        if (m.length) {
            // Điểm dùng combo TRƯỚC khi tăng — đúng thứ tự của j9.i.s() dòng 488.
            var gain = l7Gain(m.length, this._combo);
            this._score += gain;
            // Kim cương trả ngay, ĐỌC COMBO TRƯỚC KHI TĂNG như điểm.
            this._payLiveCoins(l7LiveCoins(m.length, this._combo));
            Lines7SoundEngine.playClear(this._combo);
            this._combo += 1;
            if (this._combo > this._maxCombo) this._maxCombo = this._combo;
            this._fxScore(m, gain, this._combo);

            var before = Math.floor(this._lines / L7_SPAWN_STEP);
            this._lines += 1;
            if (before !== Math.floor(this._lines / L7_SPAWN_STEP)) {
                this._undoFree += 1;      // j9.i.s(): mỗi mốc 40 lần ăn tặng 1 undo
                this._boostDirty = true;
                this._queueLevelUp(l7Level(this._lines));
            }
            L7Profile.missionProgress('line', 1);
            L7Profile.missionProgress('tile', m.length);
            this._beginClear(m, true);
            return;
        }

        if (postMove) {
            this._combo = 0;                              // j9.i.p(0)

            // Lứa đã hứa rỗng thì bốc lại NGAY: lượt trước bàn chật, lượt này vừa ăn hàng
            // nên bàn đã rộng ra — không bốc lại thì báo thua oan.
            if (!this._plan || !this._plan.length) this._rollPlan();

            var placed = l7ApplyPlan(this._board, this._plan);
            if (!placed.length) { this._gameOver('NO ROOM LEFT'); return; }

            this._rollPlan();       // hứa lứa KẾ TIẾP
            this._beginSpawn(placed, false);
            return;
        }

        if (l7BoardFull(this._board)) { this._gameOver('BOARD IS FULL'); return; }
        this._toIdle();
    },

    /**
     * @param scored true nếu đây là hàng ăn tính điểm; false nếu do booster / hồi sinh dọn.
     *               Cờ này quyết định chuyện gì xảy ra SAU khi tan xong.
     */
    _beginClear: function (list, scored) {
        // Node bóng phải khớp bàn cờ TRƯỚC khi vỡ: quân vừa lăn tới / vừa đổi màu mới có
        // trong _board, chưa có node (hoặc node còn màu cũ).
        this._syncBalls();
        this._clearing = [];
        for (var k = 0; k < list.length; k++) {
            this._clearing.push({ i: list[k], c: this._board[list[k]], t: 0 });
        }
        this._fxClear(list, scored);
        this._clearScored = scored;
        this._state = 'clear';
        this._boardDirty = true;
        this._updateHUD();
    },

    _finishClear: function () {
        for (var k = 0; k < this._clearing.length; k++)
            this._board[this._clearing[k].i] = L7_EMPTY;
        this._clearing = [];
        this._boardDirty = true;

        // j9.i.k(): quét sạch bàn thì thả lứa mới NGAY, không chờ tới lượt sau.
        if (l7BoardEmpty(this._board)) {
            Lines7SoundEngine.playSweep();
            if (!this._plan || !this._plan.length) this._rollPlan();
            var placed = l7ApplyPlan(this._board, this._plan);
            this._rollPlan();
            this._beginSpawn(placed, true);
            return;
        }

        if (this._clearScored) { this._toIdle(); return; }

        // Booster dọn xong: kiểm lại xem có tạo ra hàng mới không, nhưng vẫn không
        // tính điểm (xem chú thích đầu file).
        var m = l7FindMatches(this._board);
        if (m.length) { this._beginClear(m, false); return; }
        this._toIdle();
    },

    /**
     * @param skipCheck true khi lứa này rơi xuống một bàn VỪA BỊ QUÉT SẠCH — bản
     *                  gốc không kiểm hàng ở nhánh đó, giữ nguyên cho khớp.
     */
    _beginSpawn: function (placed, skipCheck) {
        this._spawning = [];
        this._popSet = {};
        for (var k = 0; k < placed.length; k++) {
            this._spawning.push({ i: placed[k].i, t: 0 });
            this._popSet[placed[k].i] = true;
        }
        this._spawnSkip = !!skipCheck;
        this._state = 'spawn';
        this._boardDirty = true;
        Lines7SoundEngine.playSpawn();
    },

    _finishSpawn: function () {
        this._spawning = [];
        this._boardDirty = true;
        if (this._spawnSkip) { this._toIdle(); return; }
        this._resolveTurn(false);
    },

    // ── booster ─────────────────────────────────────────────────────

    _tapBooster: function (b) {
        // Bấm lại đúng nút đang bật = huỷ. Không có nút X riêng nào phải học.
        if (this._boostId === b.id) { this._cancelBoost(); return; }
        if (this._state === 'boost') { this._cancelBoost(); }

        if (b.id === 'undo') { this._doUndo(b); return; }

        if (L7Profile.coins() < b.cost) {
            Lines7SoundEngine.playDenied();
            this._setHint('NOT ENOUGH GEMS');
            return;
        }
        this._boostId = b.id;
        this._reSrc   = -1;
        this._state   = 'boost';
        this._select(-1);
        this._boostDirty = true;
        this._setHint(b.id === 'remove' ? 'TAP A BALL TO REMOVE'
                    : b.id === 'phase'  ? 'TAP THE BALL TO SEND THROUGH'
                                        : 'TAP THE BALL TO CHANGE');
        Lines7SoundEngine.playSelect();
    },

    _cancelBoost: function () {
        this._boostId = null;
        this._reSrc   = -1;
        this._state   = 'idle';
        // PHASE mượn this._sel làm dấu quân đã chọn, huỷ booster phải trả luôn dấu đó.
        this._select(-1);
        this._boostDirty = true;
        this._setHint('');
        Lines7SoundEngine.playDeselect();
    },

    _boostPick: function (i) {
        // PHASE phải xét TRƯỚC cái chặn dưới đây: cú chạm thứ hai của nó rơi vào Ô TRỐNG.
        if (this._boostId === 'phase') { this._phasePick(i); return; }

        if (this._board[i] === L7_EMPTY) { Lines7SoundEngine.playBlocked(); return; }

        if (this._boostId === 'remove') {
            if (!L7Profile.spend(l7BoosterDef('remove').cost)) {
                Lines7SoundEngine.playDenied(); this._cancelBoost(); return;
            }
            this._boostId = null;
            this._boostDirty = true;
            this._setHint('');
            Lines7SoundEngine.playBooster();
            // Không sao lưu undo: người chơi vừa tiêu kim cương thật.
            this._backup = null;
            this._updateHUD();
            this._fxHammer(i);
            this._beginClear([i], false);
            return;
        }

        // RECOLOR: hai chạm. Chạm một chọn ô cần đổi, chạm hai chọn MỘT Ô BẤT KỲ đang có
        // màu muốn lấy — không cần bảng chọn màu.
        if (this._reSrc < 0) {
            this._reSrc = i;
            this._boardDirty = true;
            this._setHint('NOW TAP A BALL OF THE COLOR YOU WANT');
            Lines7SoundEngine.playSelect();
            return;
        }
        if (i === this._reSrc || this._board[i] === this._board[this._reSrc]) {
            Lines7SoundEngine.playBlocked();
            return;
        }
        if (!L7Profile.spend(l7BoosterDef('recolor').cost)) {
            Lines7SoundEngine.playDenied(); this._cancelBoost(); return;
        }
        var src = this._reSrc;
        this._board[src] = this._board[i];
        this._boostId = null;
        this._reSrc   = -1;
        this._boostDirty = true;
        this._boardDirty = true;
        this._landAt = src;
        this._setHint('');
        this._backup = null;
        Lines7SoundEngine.playBooster();
        this._fxPaint(src, this._board[src]);

        var m = l7FindMatches(this._board);
        if (m.length) { this._beginClear(m, false); return; }
        this._toIdle();
    },

    /**
     * PHASE — cho một quân ĐI XUYÊN qua các quân khác tới bất kỳ ô trống nào. Hai chạm như
     * RECOLOR; chạm vào quân KHÁC ở nhịp hai là ĐỔI quân nguồn. Kim cương chỉ trừ ở nhịp
     * cuối, khi đích đã rõ. Mượn this._sel làm dấu cho quân đã chọn.
     */
    _phasePick: function (i) {
        if (this._reSrc < 0) {
            if (this._board[i] === L7_EMPTY) {
                Lines7SoundEngine.playBlocked();
                this._setHint('PICK A BALL FIRST');
                return;
            }
            this._reSrc = i;
            this._select(i);
            this._setHint('NOW TAP ANY EMPTY CELL');
            this._syncPath();
            Lines7SoundEngine.playSelect();
            return;
        }

        if (i === this._reSrc) {                  // bấm lại chính nó = bỏ chọn
            this._reSrc = -1;
            this._select(-1);
            this._setHint('TAP THE BALL TO SEND THROUGH');
            Lines7SoundEngine.playDeselect();
            return;
        }

        if (this._board[i] !== L7_EMPTY) {        // trỏ sang quân khác = đổi nguồn
            this._reSrc = i;
            this._select(i);
            this._setHint('NOW TAP ANY EMPTY CELL');
            this._syncPath();
            Lines7SoundEngine.playSelect();
            return;
        }

        if (!L7Profile.spend(l7BoosterDef('phase').cost)) {
            Lines7SoundEngine.playDenied(); this._cancelBoost(); return;
        }

        var from = this._reSrc;
        this._boostId = null;
        this._reSrc   = -1;
        this._boostDirty = true;
        this._updateHUD();
        Lines7SoundEngine.playBooster();
        this._startMove(from, i, true);
    },

    /** Hoàn tác. Lượt FREE của bản gốc được tiêu trước; hết mới phải trả kim cương. */
    _doUndo: function (b) {
        if (!this._backup) {
            Lines7SoundEngine.playDenied();
            this._setHint('NOTHING TO UNDO');
            return;
        }
        var free = this._undoFree > 0;
        if (!free && !L7Profile.spend(b.cost)) {
            Lines7SoundEngine.playDenied();
            this._setHint('NOT ENOUGH GEMS');
            return;
        }

        var bk = this._backup;
        this._board   = bk.board;
        this._plan    = this._copyPlan(bk.plan);
        this._score   = bk.score;
        this._combo   = bk.combo;
        this._lines   = bk.lines;
        this._undoFree = bk.undoFree;
        if (free) this._undoFree -= 1;

        this._backup   = null;   // bản gốc cũng chỉ giữ MỘT mức
        this._sel      = -1;
        this._reach    = null;
        this._clearing = [];
        this._spawning = [];
        this._clearPreview();

        this._boardDirty = true;
        this._hudDirty   = true;
        this._boostDirty = true;
        this._toIdle();
        Lines7SoundEngine.playUndo();
    },

    /**
     * Trả kim cương ngay giữa ván (#207) và bắn số "+n" dưới ví. Ghi thẳng vào hồ sơ: ví
     * trên HUD và hàng booster đều đọc L7Profile.coins().
     */
    _payLiveCoins: function (n) {
        if (!(n > 0)) return;
        L7Profile.addCoins(n);
        this._updateHUD();
        this._boostDirty = true;

        var x = this._gemLbl.getPositionX(), y = this._gemLbl.getPositionY();
        var t = L7Assets.txt('+' + n, 16, [70, 130, 210], 2, [255, 255, 255]);
        t.setAnchorPoint(cc.p(1, 0.5));
        t.setPosition(x, y - 30);
        this._fxTop.addChild(t);
        t.runAction(cc.sequence(
            cc.moveBy(0.55, cc.p(0, 14)).easing(cc.easeOut(2)),
            cc.scaleTo(0.12, 0),
            cc.removeSelf()
        ));

        var gi = this._gemIcon, s0 = this._gemScale;
        gi.stopAllActions();
        gi.setScale(s0);
        gi.runAction(cc.sequence(cc.scaleTo(0.08, s0 * 1.35), cc.scaleTo(0.14, s0)));
    },

    // ════════════════════════════════════════════════════════════════
    // HIỆU ỨNG
    // ════════════════════════════════════════════════════════════════

    /** Bóng mới nảy bung: phồng ngang, vồng cao, về tròn + lấp lánh. */
    _fxPop: function (n, i) {
        n.setScale(0);
        var dl = (this._state === 'spawn') ? 0 : (i % 7) * 0.02 + l7Y(i) * 0.015;
        n.runAction(cc.sequence(cc.delayTime(dl),
            cc.scaleTo(0.11, 1.2, 0.84).easing(cc.easeOut(2)),
            cc.scaleTo(0.08, 0.9, 1.1),
            cc.scaleTo(0.07, 1, 1)));
        if (this._state !== 'spawn') return;
        var sp = L7Assets.spW('spark', this._L.cell * 0.9);
        var s1 = sp.getScale();
        sp.setPosition(this._cx(i) + this._L.cell * 0.18, this._cy(i) + this._L.cell * 0.2);
        sp.setScale(s1 * 0.1);
        this._fxBoard.addChild(sp);
        sp.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.18, s1).easing(cc.easeOut(2)), cc.rotateBy(0.4, 90)),
            cc.spawn(cc.scaleTo(0.2, 0), cc.fadeOut(0.2)),
            cc.removeSelf()));
    },

    /**
     * Ăn hàng: mỗi viên phồng rồi vỡ (mảnh nhuộm màu bóng bay ra, quầng sáng), hàng ăn điểm
     * có thêm vệt sáng quét dọc hàng + sóng tròn + tia lấp lánh.
     */
    _fxClear: function (list, scored) {
        var c = this._L.cell, k, i;
        var nShard = list.length > 8 ? 3 : 5;
        for (k = 0; k < list.length; k++) {
            i = list[k];
            var col = this._board[i];
            var rgb = L7Assets.ballRGB(col);
            var x = this._cx(i), y = this._cy(i);
            var n = this._ballNodes[i];
            if (n) {
                n.stopAllActions();
                n.runAction(cc.sequence(cc.delayTime(k * 0.015),
                    cc.scaleTo(0.07, 1.24).easing(cc.easeOut(2)),
                    cc.spawn(cc.scaleTo(0.14, 0.2), cc.fadeOut(0.14))));
            }
            var gl = L7Assets.spW('glow', c * 1.3);
            gl.setColor(cc.color(Math.min(255, rgb[0] + 60), Math.min(255, rgb[1] + 60),
                                 Math.min(255, rgb[2] + 60)));
            gl.setPosition(x, y);
            var gs = gl.getScale();
            gl.setScale(gs * 0.3);
            this._fxBoard.addChild(gl, 0);
            gl.runAction(cc.sequence(cc.delayTime(0.06 + k * 0.025),
                cc.spawn(cc.scaleTo(0.2, gs), cc.fadeOut(0.36)), cc.removeSelf()));

            for (var s = 0; s < nShard; s++) {
                var sh = L7Assets.spW('shard' + (1 + (s + k) % 4), c * (0.22 + Math.random() * 0.12));
                sh.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
                sh.setPosition(x, y);
                sh.setRotation(Math.random() * 360);
                this._fxBoard.addChild(sh, 2);
                var a = (s / nShard) * Math.PI * 2 + Math.random() * 0.8;
                var dist = c * (0.7 + Math.random() * 0.6);
                sh.runAction(cc.sequence(cc.delayTime(0.08 + k * 0.025),
                    cc.spawn(cc.moveBy(0.5, cc.p(Math.cos(a) * dist, Math.sin(a) * dist - c * 0.3))
                                 .easing(cc.easeOut(2.2)),
                             cc.rotateBy(0.5, (Math.random() < 0.5 ? -1 : 1) * 260),
                             cc.sequence(cc.delayTime(0.26), cc.fadeOut(0.24))),
                    cc.removeSelf()));
            }
        }
        if (!scored || !list.length) return;

        // Hai đầu hàng = cặp ô xa nhau nhất (hàng chéo, hàng đôi đều đúng).
        var a0 = list[0], a1 = list[0], best = -1, p, q;
        for (p = 0; p < list.length; p++) {
            for (q = p + 1; q < list.length; q++) {
                var dx = this._cx(list[p]) - this._cx(list[q]), dy = this._cy(list[p]) - this._cy(list[q]);
                if (dx * dx + dy * dy > best) { best = dx * dx + dy * dy; a0 = list[p]; a1 = list[q]; }
            }
        }
        var x0 = this._cx(a0), y0 = this._cy(a0), x1 = this._cx(a1), y1 = this._cy(a1);
        var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        var len = Math.sqrt(best) + c * 1.4;
        var ang = -Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
        var rgb0 = L7Assets.ballRGB(this._board[a0]);

        var beam = L7Assets.sp('beam');
        var bsz = L7Assets.size('beam');
        beam.setColor(cc.color(Math.min(255, rgb0[0] + 90), Math.min(255, rgb0[1] + 90),
                               Math.min(255, rgb0[2] + 90)));
        beam.setPosition(mx, my);
        beam.setRotation(ang);
        var bx = len / bsz.w / L7_ART_S, byy = c * 0.9 / bsz.h / L7_ART_S;
        beam.setScale(bx * 0.1, byy);
        this._fxBoard.addChild(beam, 3);
        beam.runAction(cc.sequence(cc.scaleTo(0.12, bx, byy).easing(cc.easeOut(2)),
            cc.spawn(cc.scaleTo(0.3, bx * 1.05, byy * 0.2), cc.fadeOut(0.3)), cc.removeSelf()));

        var wave = L7Assets.spW('wave', c * 1.2);
        var ws = wave.getScale();
        wave.setPosition(mx, my);
        this._fxBoard.addChild(wave, 1);
        wave.runAction(cc.sequence(cc.delayTime(0.05),
            cc.spawn(cc.scaleTo(0.42, ws * (2.2 + list.length * 0.15)).easing(cc.easeOut(2)),
                     cc.fadeOut(0.42)), cc.removeSelf()));

        for (k = 0; k < 3; k++) {
            var tw = L7Assets.spW('spark', c * (0.8 + k * 0.2));
            var ts = tw.getScale();
            var t = (k + 0.5) / 3;
            tw.setPosition(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + c * 0.25);
            tw.setScale(0.05);
            this._fxBoard.addChild(tw, 4);
            tw.runAction(cc.sequence(cc.delayTime(0.1 + k * 0.06),
                cc.spawn(cc.scaleTo(0.16, ts), cc.rotateBy(0.4, 120)),
                cc.spawn(cc.scaleTo(0.2, 0), cc.fadeOut(0.2)), cc.removeSelf()));
        }
    },

    /**
     * "+40" xanh lá viền trắng ngay trên hàng vừa ăn, "COMBO x2!" vàng phía trên khi chuỗi
     * >= 2 (hoặc tên cú ăn lớn: GREAT / SUPER / INSANE). Ăn lớn thì rung bàn.
     * Chữ không fade (ccui.Text không ăn opacity trên JSB): bật lên, trôi nhẹ, co về 0.
     */
    _fxScore: function (cells, gain, combo) {
        var L = this._L, i, sx = 0, sy = 0;
        for (i = 0; i < cells.length; i++) { sx += this._cx(cells[i]); sy += this._cy(cells[i]); }
        sx = sx / cells.length + L.gridX;
        sy = sy / cells.length + L.gridY + L.cell * 0.55;
        var topY = L.gridY + L.grid + L.cell * 0.15;
        if (sy > topY - L.cell * 0.6) sy = topY - L.cell * 0.6;
        if (sx < 110) sx = 110;
        if (sx > this._W - 110) sx = this._W - 110;

        var grp = new cc.Node();
        grp.setPosition(sx, sy);
        this._fxTop.addChild(grp);

        var head = (combo >= 2) ? ('COMBO x' + combo + '!')
                 : (cells.length > L7_MATCH + 1 ? l7ClearName(cells.length) + '!' : '');
        var glow = L7Assets.spW('glow', head ? 260 : 170);
        glow.setColor(cc.color(255, 220, 140));
        glow.setScaleY(glow.getScaleY() * 0.6);
        glow.setOpacity(200);
        glow.setPosition(0, head ? 18 : 0);
        grp.addChild(glow, 0);

        var pts = L7Assets.txt('+' + gain, 44, L7_C_GREEN, 4, [255, 255, 255]);
        grp.addChild(pts, 2);
        if (head) {
            var hd = L7Assets.txt(head, 30, L7_C_GOLD, 3, L7_C_GOLDD);
            hd.setPosition(0, 42);
            grp.addChild(hd, 2);
        }
        grp.setScale(0.4);
        grp.runAction(cc.sequence(
            cc.scaleTo(0.14, 1.12).easing(cc.easeOut(2)),
            cc.scaleTo(0.08, 1),
            cc.moveBy(0.55, cc.p(0, L.cell * 0.35)).easing(cc.easeOut(2)),
            cc.scaleTo(0.14, 0),
            cc.removeSelf()));

        if (cells.length >= 6 || combo >= 3) this._shake(cells.length >= 8 || combo >= 4 ? 7 : 4);
    },

    /** Rung bàn bằng moveTo tuyệt đối (hai MoveBy chồng nhau cộng dồn, xem Lobby). */
    _shake: function (amp) {
        var bn = this._boardNode, L = this._L;
        bn.stopAllActions();
        bn.setPosition(L.gridX, L.gridY);
        var seq = [], k;
        for (k = 0; k < 6; k++) {
            var a = amp * (1 - k / 6);
            seq.push(cc.moveTo(0.035, cc.p(L.gridX + (k % 2 ? -a : a), L.gridY + (k % 3 - 1) * a * 0.5)));
        }
        seq.push(cc.moveTo(0.035, cc.p(L.gridX, L.gridY)));
        bn.runAction(cc.sequence(seq));
    },

    /** Chạm ô không tới được: vòng đích lắc nhẹ tại ô đó. */
    _fxDenied: function (i) {
        var ring = L7Assets.spW('ring', this._L.cell * 0.6);
        ring.setColor(cc.color(235, 110, 100));
        ring.setPosition(this._cx(i), this._cy(i));
        this._fxBoard.addChild(ring, 5);
        var x = this._cx(i), y = this._cy(i), d = this._L.cell * 0.06;
        ring.runAction(cc.sequence(cc.moveTo(0.04, cc.p(x + d, y)), cc.moveTo(0.04, cc.p(x - d, y)),
            cc.moveTo(0.04, cc.p(x + d, y)), cc.moveTo(0.04, cc.p(x, y)),
            cc.fadeOut(0.18), cc.removeSelf()));
    },

    /** REMOVE: búa nện xuống rồi bóng vỡ (vỡ do _fxClear). */
    _fxHammer: function (i) {
        var c = this._L.cell;
        var h = L7Assets.boostIcon('remove', c * 0.9);
        var hs = h.getScale();
        h.setPosition(this._cx(i) + c * 0.45, this._cy(i) + c * 0.55);
        h.setRotation(-40);
        this._fxBoard.addChild(h, 6);
        h.runAction(cc.sequence(cc.rotateTo(0.1, 25), cc.delayTime(0.12),
            cc.spawn(cc.scaleTo(0.18, hs * 0.6), cc.fadeOut(0.18)), cc.removeSelf()));
    },

    /** RECOLOR: cọ quét qua và vòng màu mới loang ra. */
    _fxPaint: function (i, col) {
        var c = this._L.cell, rgb = L7Assets.ballRGB(col);
        var w = L7Assets.spW('wave', c * 0.6);
        var ws = w.getScale();
        w.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        w.setPosition(this._cx(i), this._cy(i));
        this._fxBoard.addChild(w, 4);
        w.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.35, ws * 2.2), cc.fadeOut(0.35)), cc.removeSelf()));
        var br = L7Assets.boostIcon('recolor', c * 0.8);
        br.setPosition(this._cx(i) + c * 0.3, this._cy(i) + c * 0.4);
        this._fxBoard.addChild(br, 6);
        br.runAction(cc.sequence(cc.moveBy(0.2, cc.p(-c * 0.5, -c * 0.2)), cc.fadeOut(0.15), cc.removeSelf()));
    },

    /**
     * Hoãn thẻ LEVEL UP L7_LEVELUP_DELAY giây (hiệu ứng ăn hàng chạy xong trước). Không chặn chạm. Action nằm trên _fxTop
     * nên rời bàn là chết theo; tới giờ mà ván đã chốt / đang mời hồi sinh thì thôi không bật đè lên popup.
     */
    _queueLevelUp: function (level) {
        var self = this;
        this._fxTop.runAction(cc.sequence(cc.delayTime(L7_LEVELUP_DELAY), cc.callFunc(function () {
            if (self._state === 'over' || self._state === 'waiting' || self._state === 'waitad') return;
            self._fxLevelUp(level);
        })));
    },

    /**
     * LÊN CẤP: lớp mờ, quầng vàng + chùm tia nở ra, thẻ "LEVEL UP! / LEVEL 3" bật nảy rồi số cấp đập vào, mưa bóng
     * 5 màu bung quanh thẻ. Không chặn chạm (người chơi vẫn đi tiếp được); tự gỡ sau ~2,5 giây.
     */
    _fxLevelUp: function (level) {
        var L = this._L, cx = this._W / 2, cy = L.gridY + L.grid / 2, k;
        var grp = new cc.Node();
        this._fxTop.addChild(grp, 5);

        var dim = L7Assets.quad(this._W, this._H - L.bannerH, [0, 0, 0], 0);
        grp.addChild(dim, 0);
        dim.runAction(cc.sequence(cc.fadeTo(0.25, 170), cc.delayTime(1.75), cc.fadeTo(0.35, 0)));

        // 03/11 theo mockup m09: thẻ to hơn và thấp hơn tâm bàn; sau thẻ là quầng vàng ấm + tia ngắn
        // (không còn chùm tia dài quay), đốm lấp lánh; bóng to (18-48) bay ra đứng thành vòng elip rộng gần hết màn
        // quanh thẻ, vài quả đè lên mép thẻ, bồng bềnh tới lúc tắt.
        cy -= 30;
        // 04/11: quầng + chùm tia Codex mới (mờ hết trước mép ảnh: xoay không lộ mép cắt)
        var glow = L7Assets.spW('glow', 560);
        glow.setScaleY(glow.getScaleY() * 0.7);
        glow.setPosition(cx, cy);
        glow.setOpacity(0);
        grp.addChild(glow, 1);
        glow.runAction(cc.sequence(cc.delayTime(0.1), cc.fadeTo(0.3, 230), cc.delayTime(1.6), cc.fadeOut(0.35)));
        var rays = L7Assets.spW('rays', 520);
        rays.setPosition(cx, cy);
        var rs = rays.getScale();
        rays.setScale(rs * 0.3);
        rays.setOpacity(0);
        grp.addChild(rays, 1);
        rays.runAction(cc.sequence(cc.delayTime(0.1), cc.spawn(cc.scaleTo(0.35, rs).easing(cc.easeOut(2)), cc.fadeTo(0.35, 190)),
            cc.delayTime(1.5), cc.spawn(cc.scaleTo(0.35, rs * 0.6), cc.fadeOut(0.35))));
        rays.runAction(cc.rotateBy(2.4, 36));
        for (k = 0; k < 14; k++) {
            var tw = L7Assets.spW('spark', 14 + (k % 4) * 6);
            var ta = k / 14 * Math.PI * 2 + 0.2;
            tw.setPosition(cx + Math.cos(ta) * (200 + (k % 3) * 20), cy + Math.sin(ta) * (112 + (k % 2) * 18));
            tw.setColor(cc.color(255, 226, 150));
            var tsc = tw.getScale();
            tw.setScale(0);
            grp.addChild(tw, 2);
            tw.runAction(cc.sequence(cc.delayTime(0.25 + (k % 5) * 0.06), cc.scaleTo(0.2, tsc).easing(cc.easeOut(2)),
                cc.scaleTo(0.35, tsc * 0.4), cc.scaleTo(0.35, tsc), cc.scaleTo(0.35, tsc * 0.5), cc.scaleTo(0.3, tsc),
                cc.delayTime(0.2), cc.scaleTo(0.2, 0)));
        }
        for (k = 0; k < 26; k++) {
            var d = 18 + ((k * 7) % 31);
            var b = L7Assets.ball(k % 5, d);
            var bs = b.getScale();
            b.setPosition(cx, cy);
            grp.addChild(b, (k % 4 === 0) ? 4 : 2);
            var a = k / 26 * Math.PI * 2 + (k % 2) * 0.12;
            var rx = 182 + ((k * 13) % 70), ry = 100 + ((k * 11) % 60);
            b.setScale(0);
            b.runAction(cc.sequence(
                cc.delayTime(0.18),
                cc.spawn(cc.moveTo(0.55, cc.p(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)).easing(cc.easeOut(2.6)),
                         cc.scaleTo(0.3, bs)),
                cc.moveBy(0.6, cc.p(0, 6 + (k % 3) * 3)).easing(cc.easeSineInOut()),
                cc.moveBy(0.6, cc.p(0, -(6 + (k % 3) * 3))).easing(cc.easeSineInOut()),
                cc.delayTime(0.2),
                cc.spawn(cc.fadeOut(0.3), cc.scaleTo(0.3, bs * 0.5))));
        }

        var card = L7Assets.group();
        card.setPosition(cx, cy);
        grp.addChild(card, 3);
        card.addChild(L7Assets.slice9('card', 364, 170, 0.9), 0);
        var t1 = L7Assets.txt('LEVEL UP!', 24, [90, 90, 90]);
        t1.setPosition(0, 38);
        card.addChild(t1, 1);
        var t2 = L7Assets.txt('LEVEL ' + level, 64, L7_INK);
        t2.setPosition(0, -18);
        card.addChild(t2, 1);
        // vào: thẻ bật từ 0 có nảy, số cấp đập vào sau một nhịp (to -> đúng cỡ); ra: thẻ thu về 0
        card.setScale(0);
        card.runAction(cc.sequence(cc.delayTime(0.08), cc.scaleTo(0.2, 1.1).easing(cc.easeOut(2)),
            cc.scaleTo(0.1, 0.97), cc.scaleTo(0.07, 1), cc.delayTime(1.6), cc.scaleTo(0.2, 0).easing(cc.easeIn(2))));
        t2.setScale(0);
        t2.runAction(cc.sequence(cc.delayTime(0.28), cc.callFunc(function () { t2.setScale(1.7); }),
            cc.scaleTo(0.16, 0.94).easing(cc.easeIn(2)), cc.scaleTo(0.1, 1)));

        grp.runAction(cc.sequence(cc.delayTime(2.5), cc.removeSelf()));
        Lines7SoundEngine.playSweep();
    },

    /**
     * Nhịp sáng mỗi khung: quầng ô đang cầm, chấm đường chạy, vòng đích, nút booster đang lên
     * nòng, bóng đang lăn + vệt chấm. Chỉ đổi toạ độ / cỡ / độ mờ — không dựng, không vẽ.
     */
    _tickFx: function (dt) {
        var t = this._clock, k;
        if (this._halo.isVisible()) {
            this._halo.setOpacity(Math.round(215 + 40 * Math.sin(t * Math.PI * 2.4)));
        }
        if (this._pathDots.length) {
            var n = this._pathDots.length, cycle = n + 3;
            var u = ((t - this._pPathT0) / 0.6) * (n + 1);
            u = u - Math.floor(u / cycle) * cycle;
            var base = this._pathDotS;
            for (k = 0; k < n; k++) {
                var dd = u - k;
                var g = (dd >= 0 && dd < 2) ? (1 - dd / 2) : 0;
                this._pathDots[k].setScale(base * (0.9 + 0.6 * g));
                this._pathDots[k].setOpacity(Math.round(200 + 55 * g));
            }
        }
        if (this._pathRing) {
            var rb = this._pathRingS;
            this._pathRing.setScale(rb * (1 + 0.07 * Math.sin(t * Math.PI * 3)));
        }
        if (this._boostId) {
            for (k = 0; k < this._bBtn.length; k++) {
                if (L7_BOOSTERS[k].id === this._boostId)
                    this._bBtn[k].halo.setOpacity(Math.round(170 + 85 * Math.sin(t * Math.PI * 3)));
            }
        }
        if (this._anim && this._moveNode) {
            var p = this._animPos();
            this._moveNode.setPosition(p.x, p.y);
            this._anim.trail -= dt;
            if (this._anim.trail <= 0) {
                this._anim.trail = 0.03;
                var rgb = L7Assets.ballRGB(this._anim.c);
                var dot = L7Assets.spW('dot', this._ballD() * 0.42);
                dot.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
                dot.setPosition(p.x, p.y);
                this._ballLayer.addChild(dot, 19);
                dot.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.32, 0), cc.fadeOut(0.32)), cc.removeSelf()));
            }
        }
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình: JSB KHÔNG bắt hộ ngoại lệ ném ra giữa update, một lỗi
     * là mọi khung hình sau đó mất trắng ("game đứng hình").
     */
    update: function (dt) {
        try {
            this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        if (this._errCount > 1) return;
        var msg = (err && err.message) ? err.message : String(err);
        cc.log('L7_FRAME_ERROR state=' + this._state + ' moves=' + this._moves +
               ' lines=' + this._lines + ' sel=' + this._sel + ' :: ' + msg);
        if (err && err.stack) cc.log('L7_FRAME_ERROR stack :: ' + err.stack);
    },

    _updateFrame: function (dt) {
        if (!this._ready) return;
        // Kẹp trần dt: app vừa quay lại từ nền có thể trả về cả giây.
        if (dt > 0.05) dt = 0.05;
        this._clock += dt;

        var i;

        // Đồng hồ nhấn giữ (#302): 0,35 giây.
        if (this._holdIdx >= 0 && !this._tipShown) {
            this._holdT += dt;
            if (this._holdT >= 0.35) this._showTip(this._holdIdx);
        }

        if (this._state === 'move' && this._anim) {
            this._anim.t += dt;
            if (this._anim.t >= this._anim.dur) {
                this._landAt = this._anim.to;
                this._anim = null;
                if (this._moveNode) { this._moveNode.removeFromParent(); this._moveNode = null; }
                this._boardDirty = true;
                this._resolveTurn(true);
            }
        } else if (this._state === 'clear') {
            var done = true;
            for (i = 0; i < this._clearing.length; i++) {
                this._clearing[i].t += dt;
                if (this._clearing[i].t < L7_CLEAR_T) done = false;
            }
            if (done) this._finishClear();
        } else if (this._state === 'spawn') {
            var d2 = true;
            for (i = 0; i < this._spawning.length; i++) {
                this._spawning[i].t += dt;
                if (this._spawning[i].t < L7_SPAWN_T) d2 = false;
            }
            if (d2) this._finishSpawn();
        }

        if (this._boardDirty) this._syncBalls();
        if (this._hudDirty)   this._redrawHUD();
        if (this._boostDirty) this._refreshBoosters();
        this._tickFx(dt);
    },

    // ════════════════════════════════════════════════════════════════
    // POPUP RIÊNG (BOARD IS FULL / NEW BEST / GAME OVER)
    // ════════════════════════════════════════════════════════════════

    /**
     * Mở popup: lớp mờ đen ~70 % phủ mọi thứ DƯỚI dải banner (banner không bị che), thân popup
     * bật lên từ giữa. Trả về node thân (gốc = tâm thẻ). Nút đăng ký bằng _popBtn.
     * 05/11: lớp mờ hiện dần 0,15 s + khối thân bung 0,55 -> 1,04 -> 1 (L7Fx.popupIn, chạy ở _placePopup khi đã biết cỡ).
     */
    _openPopup: function () {
        this._closePopup();
        var p = new cc.Node();
        this.addChild(p, 90);
        this._pop = p;
        this._popBtns = [];
        var dim = L7Assets.quad(this._W, this._H - this._L.bannerH, [0, 0, 0], 0);
        p.addChild(dim, 0);
        var body = L7Assets.group();
        p.addChild(body, 1);
        this._popDim = dim;
        this._popBody = body;
        return body;
    },

    /**
     * Đặt thân popup: thẻ thấp hơn tâm bàn cờ `drop` đơn vị (như mockup), co lại nếu màn thấp
     * (máy 4:3). `lo` / `hi` = mép dưới / trên của cả cụm so với tâm thẻ.
     */
    _placePopup: function (body, drop, lo, hi) {
        var L = this._L, top = this._H - Math.max(L.bannerH, L.st || 0) - 8, bot = 8;
        var s = Math.min(1, (top - bot) / (hi - lo));
        var y = L.gridY + L.grid / 2 - drop;
        if (y + hi * s > top) y = top - hi * s;
        if (y + lo * s < bot) y = bot - lo * s;
        body.setPosition(this._W / 2, y);
        L7Fx.popupIn(this._popDim, body, s);
        this._popS = s;
        // vùng chạm của nút tính theo toạ độ màn hình (chỗ CUỐI: bấm được ngay trong lúc khối còn đang bung)
        for (var k = 0; k < this._popBtns.length; k++) {
            var b = this._popBtns[k];
            b.r = { x: this._W / 2 + (b.x - b.w / 2) * s, y: y + (b.y - b.h / 2) * s, w: b.w * s, h: b.h * s };
        }
    },

    _popBtn: function (x, y, w, h, fn) {
        this._popBtns.push({ x: x, y: y, w: w, h: h, fn: fn, r: null });
    },

    _popTap: function (l) {
        if (!this._popBtns) return;
        for (var k = 0; k < this._popBtns.length; k++) {
            var b = this._popBtns[k];
            if (b.r && this._inRect(b.r, l)) { b.fn(); return; }
        }
    },

    /**
     * Gỡ popup. `anim` (05/11): rút nhanh 0,12 s (co 0,85 + mờ) rồi mới gỡ; trong lúc rút popup nằm ở _popOut — chạm
     * bị nuốt (_initInput) và không còn nút nào, popup kế tiếp (BOARD IS FULL -> NO THANKS -> GAME OVER) mở ngay được.
     */
    _closePopup: function (anim) {
        var p = this._pop, self = this;
        this._pop = null;
        this._popBtns = [];
        if (!p) return;
        if (!anim) { p.removeFromParent(); return; }
        if (this._popOut) this._popOut.removeFromParent();
        this._popOut = p;
        L7Fx.popupOut(p, this._popDim, this._popBody, this._popS || 1, function () {
            if (self._popOut === p) self._popOut = null;
        });
    },

    /**
     * Nút mảnh 1:1 mockup (04/11, thay khung 3 lát phẳng): thân rộng `w` (0 = cỡ gốc = cỡ mockup), icon trắng cao `ich`
     * tâm ở x `icx` (lật ngang nếu `flip`), chữ cỡ `size` tâm ở x `tx` — toạ độ so với tâm thân nút. Icon + chữ là CON
     * của cụm nút nên nảy / thở cùng nhau. Trả cụm (gốc = tâm thân).
     */
    _artBtn: function (body, frame, x, y, w, icon, ich, icx, label, size, rgb, tx, flip) {
        var g = L7Assets.group();
        g.setPosition(x, y);
        body.addChild(g, 3);
        g.addChild(L7Assets.art(frame, w || 0), 0);
        if (icon) {
            var ic = L7Assets.spH(icon, ich);
            ic.setPosition(icx, 0);
            if (flip) ic.setFlippedX(true);
            g.addChild(ic, 1);
        }
        var t = L7Assets.txt(label, size, rgb || [255, 255, 255]);
        t.setPosition(tx || 0, 0);
        g.addChild(t, 1);
        return g;
    },

    /** Viên thuốc xám nhạt + chữ (LINES 31 / MOVES 142 / BEST 1,240). */
    _pill: function (body, x, y, w, h, rgbFill) {
        var p = L7Assets.slice3H('pill', w, h);
        var f = rgbFill || [236, 236, 236];
        p.setColor(cc.color(f[0], f[1], f[2]));
        p.setPosition(x, y);
        body.addChild(p, 2);
        return p;
    },

    /**
     * 05/11: viên thuốc + chữ (+ icon) là MỘT cụm tâm (x, y) trong thân popup để nảy lên cùng nhau (khung 3 lát chỉ co
     * giãn qua node cha). Trả cụm; con thêm vào theo toạ độ so với tâm viên.
     */
    _pillGrp: function (body, x, y, w, h, rgbFill) {
        var g = L7Assets.group();
        g.setPosition(x, y);
        body.addChild(g, 4);
        this._pill(g, 0, 0, w, h, rgbFill);
        return g;
    },

    /** 05/11: vài sao vàng lấp lánh lệch nhịp quanh hình chính của popup ([x, y, cỡ] so với tâm thẻ). */
    _popTwinkles: function (body, list, d0) {
        for (var k = 0; k < list.length; k++) {
            var tw = L7Assets.spW('spark', list[k][2]);
            tw.setColor(cc.color(255, 226, 150));
            tw.setPosition(list[k][0], list[k][1]);
            body.addChild(tw, 6);
            L7Fx.twinkle(tw, d0 + k * 0.29, 0.25 + (k % 3) * 0.4);
        }
    },

    /** 05/11: bồng bềnh lên xuống quanh chỗ đứng (moveBy cộng dồn — không giẫm hoạt cảnh vào bằng scale). */
    _bob: function (n, d, amp, per) {
        L7Fx.loop(n, d, function () {
            return cc.sequence(cc.moveBy(per, cc.p(0, amp)).easing(cc.easeSineInOut()),
                               cc.moveBy(per, cc.p(0, -amp)).easing(cc.easeSineInOut()));
        });
    },

    /**
     * BOARD IS FULL — mời xem quảng cáo hồi sinh (dọn 12 bóng). Bàn cờ 7x7 chật kín bóng bung
     * ra khỏi mép trên thẻ, nút WATCH xanh bóng to có quầng thở, NO THANKS là dòng chữ nhỏ.
     * 05/11: KHÔNG pause director (WATCH gọi CasualAds — setTimeout chạy bằng scheduler). Vào: quầng + tia hiện dần, khay
     * rơi xuống nảy, tiêu đề / dòng phụ / WATCH / NO THANKS nảy lên lần lượt; rồi WATCH thở + vệt sáng lướt, sao lấp lánh.
     */
    _popRevive: function (onWatch, onNo) {
        var self = this, F = L7_FX;
        var body = this._openPopup();
        var H2 = 235;

        // 04/11 (anh: "ko có ánh sáng vàng phía sau, ánh sáng quay nhìn rõ cắt lỗi"): quầng cũ chạm mép ảnh (alpha 26 ở
        // cả 4 mép -> lộ khung vuông), chùm tia cũ dính vệt của mảnh bên cạnh. Nay quầng + chùm tia Codex mờ hết TRƯỚC mép:
        // quầng vàng = tấm tách thẳng từ m10 (Codex: chỉ lớp sáng sau khay + viền vàng ôm mép thẻ, ruột thẻ rỗng), lưu
        // mật độ 0,35 (quầng mềm) nên phóng lại 1 / 0,3516; tâm đo trên m10 so với tâm thẻ. Thở nhẹ độ sáng.
        var glow = L7Assets.sp('glow10');
        glow.setScale(glow.getScale() / 0.3516);
        glow.setPosition(-0.4, 104.4);
        body.addChild(glow, 0);
        L7Fx.fadeIn(glow, 0.05, 0.3);
        L7Fx.glowPulse(glow, 0.4, 205, 255, 0.9);

        var rays = L7Assets.spW('rays', 470);
        rays.setPosition(0, H2 + 30);
        rays.setOpacity(150);
        body.addChild(rays, 1);
        L7Fx.fadeIn(rays, 0.1, 0.35);
        rays.runAction(cc.repeatForever(cc.rotateBy(14, 360)));

        // chồng ảnh m10 (04/11): mép trên thẻ cao hơn 4, mép dưới đúng (cả cụm đã hạ 3,3 ở _placePopup)
        var card = L7Assets.slice9('card', 430, H2 * 2 + 4);
        card.setPosition(0, 2);
        body.addChild(card, 2);

        // 04/11: khay + 36 bóng + 5 bóng bật ra + tia ngắn TÁCH THẲNG từ m10 (Codex nền trong suốt, trùng mockup từng
        // điểm ảnh), cỡ gốc = cỡ mockup; tâm đo trên m10 so với tâm thẻ (thẻ ở y +2)
        var hero = L7Assets.sp('full');
        hero.setPosition(4.6, 246.9);
        body.addChild(hero, 5);
        L7Fx.breathe(hero, 0.75, 1.03, 0.7);
        L7Fx.pop(hero, 0.08, 0.6, 1.04, 0.2, 0.12);
        L7Fx.slide(hero, 0.08, 0, 34, 0.4, true);

        var t = L7Assets.txt('BOARD IS FULL!', 47, L7_INK);
        t.setPosition(0, 46);
        body.addChild(t, 4);
        var s1 = L7Assets.txt('WATCH A VIDEO TO CLEAR', 20, [112, 112, 112]);
        s1.setPosition(0, 0);
        body.addChild(s1, 4);
        var s2 = L7Assets.txt('12 BALLS AND KEEP PLAYING', 20, [112, 112, 112]);
        s2.setPosition(0, -28);
        body.addChild(s2, 4);

        // 04/11 (anh: "btn watch ko giống mockup"): mảnh 1:1 m10 (xanh bóng + vành vàng xanh sáng) cỡ gốc; icon cuộn phim
        // cao 42 + chữ 36 (bề ngang khớp m10) đo trên m10; cả cụm thở nhẹ (thay quầng xanh nhấp nháy cũ — vành sáng đã
        // có trong mảnh).
        var wb = this._artBtn(body, 'bt_watch', 0, -112, 0, 'i_video', 42, -76.3, 'WATCH', 36, null, 39.8);
        var ws = L7Assets.bodySize('bt_watch');
        L7Fx.breathe(wb, 0.7, 1.03, 0.7);
        L7Fx.shine(wb, ws.w, ws.h, 2, 1.1);

        var no = L7Assets.txt('NO THANKS', 20, [125, 125, 125]);
        no.setPosition(0, -194.2);
        body.addChild(no, 4);

        var d = F.itemAt + 0.04;
        L7Fx.popItem(t, d); d += F.itemGap;
        L7Fx.popItem(s1, d); d += F.itemGap * 0.7;
        L7Fx.popItem(s2, d); d += F.itemGap;
        L7Fx.popItem(wb, d); d += F.itemGap;
        L7Fx.popItem(no, d);
        this._popTwinkles(body, [[-176, 322, 30], [186, 300, 25], [-140, 430, 20], [154, 420, 22]], 0.5);

        this._popBtn(0, -112, 342, 96, function () { self._closePopup(true); onWatch(); });
        this._popBtn(0, -192, 220, 44, function () { self._closePopup(true); onNo(); });
        this._placePopup(body, 73.3, -H2, H2 + 19 + 140);
    },

    /**
     * Bảng kết ván. NEW BEST: chùm tia vàng + cúp + dải ruy băng "NEW BEST!" + mưa bóng / kim
     * cương quanh cúp; điểm thường: huy hiệu tròn "GAME OVER" có bóng tựa quanh + viên BEST.
     * 05/11: vào lần lượt — cúp bật / huy hiệu rơi xuống, ruy băng dập vào, điểm đếm lên rồi nảy, các viên nảy lên, kim
     * cương thưởng nảy + "+N" đếm lên + sao lấp lánh, PLAY AGAIN / MENU; sau đó PLAY AGAIN thở + vệt sáng lướt.
     */
    _popResult: function (isBest, earned) {
        var self = this, F = L7_FX;
        var body = this._openPopup();
        var H2 = isBest ? 235 : 275;
        var k, top = H2, d = F.itemAt;

        if (isBest) {
            // 04/11: tia + quầng Codex mới (đã vàng sẵn, không nhuộm thêm); m11a tia mảnh chỉ toả ~140 quanh cúp
            var rays = L7Assets.spW('rays', 400);
            rays.setPosition(0, top + 84);
            rays.setOpacity(215);
            body.addChild(rays, 0);
            L7Fx.fadeIn(rays, 0.08, 0.35);
            rays.runAction(cc.repeatForever(cc.rotateBy(12, 360)));
            var gl = L7Assets.spW('glow', 420);
            gl.setPosition(0, top + 80);
            body.addChild(gl, 0);
            L7Fx.fadeIn(gl, 0.05, 0.3);
            L7Fx.glowPulse(gl, 0.5, 190, 255, 0.9);
        }
        // chồng ảnh m11b (04/11): thẻ kết ván thường thấp hơn mockup 7 px -> cao thêm 5,4, tâm hạ 0,9
        var card = L7Assets.slice9('card', 420, H2 * 2 + (isBest ? 0 : 5.4));
        card.setPosition(0, isBest ? 0 : -0.9);
        body.addChild(card, 1);

        if (isBest) {
            var tro = L7Assets.spH('trophy2', 198);
            tro.setPosition(0, top + 78);
            body.addChild(tro, 3);
            var ts = tro.getScale();
            L7Fx.breathe(tro, 0.75, 1.025, 0.9);
            tro.setScale(0);
            tro.runAction(cc.sequence(cc.delayTime(0.12), cc.scaleTo(0.22, ts * 1.1).easing(cc.easeOut(2)),
                                      cc.scaleTo(0.1, ts)));
            var rib = L7Assets.spW('newbest', 300);
            rib.setPosition(0, top + 13);
            body.addChild(rib, 4);
            // ruy băng DẬP vào sau cúp một nhịp (to -> đúng cỡ, như số cấp ở LEVEL UP)
            var rs = rib.getScaleX();
            rib.setVisible(false);
            rib.runAction(cc.sequence(cc.delayTime(0.3),
                cc.callFunc(function () { rib.setVisible(true); rib.setScale(rs * 1.6); }),
                cc.scaleTo(0.15, rs * 0.95).easing(cc.easeIn(2)), cc.scaleTo(0.1, rs)));
            // mưa bóng + kim cương quanh cúp (chỗ đứng đo từ mockup m11a, lệch so với top + 100)
            var conf = [[0, -157, -8, 66], [1, -174, -78, 56], [1, -208, -43, 16], [2, 152, 30, 50],
                        [3, 168, -46, 60], [4, 179, -109, 42], [0, 215, -24, 16]];
            for (k = 0; k < conf.length; k++) {
                var cb = L7Assets.ball(conf[k][0], conf[k][3]);
                this._flyIn(body, cb, conf[k][1], top + 100 + conf[k][2], k);
            }
            var gems = [[-136, 46, 26], [-103, -35, 32], [114, -13, 34], [217, -73, 28], [-226, -111, 18]];
            for (k = 0; k < gems.length; k++) {
                var gm = L7Assets.gem(gems[k][2]);
                this._flyIn(body, gm, gems[k][0], top + 100 + gems[k][1], k + 8);
            }
            this._popTwinkles(body, [[-70, top + 170, 30], [82, top + 188, 23], [-112, top + 118, 19]], 0.6);
            d = 0.36;
        } else {
            var bdg = L7Assets.spW('gameover', 172);
            bdg.setPosition(0, top + 22);
            body.addChild(bdg, 4);
            // huy hiệu rơi xuống nảy + bung từ nhỏ
            L7Fx.pop(bdg, 0.06, 0.5, 1.05, 0.2, 0.12);
            L7Fx.slide(bdg, 0.06, 0, 40, 0.38, true);
            // [màu, x, y so với tâm huy hiệu, cỡ, z]: đỏ / tím nấp sau huy hiệu, vàng / xanh đè trước (m11b)
            var around = [[0, -106, 5, 65, 3], [3, -87, -49, 54, 5], [4, 105, 0, 43, 3], [1, 87, -49, 60, 5]];
            for (k = 0; k < around.length; k++) {
                var ab = L7Assets.ball(around[k][0], around[k][3]);
                ab.setPosition(around[k][1], top + 22 + around[k][2]);
                body.addChild(ab, around[k][4]);
                L7Fx.popItem(ab, 0.2 + k * 0.05);
                this._bob(ab, 0.8 + k * 0.17, 4 + (k % 2) * 2, 1 + (k % 3) * 0.2);
            }
            d = 0.3;
        }

        var why = L7Assets.txt(this._overWhy || 'GAME OVER', isBest ? 20 : 21, [135, 135, 135]);
        why.setPosition(0, top - (isBest ? 50 : 89));
        body.addChild(why, 4);
        L7Fx.popItem(why, d); d += F.itemGap;

        var y = top - (isBest ? 120 : 149);
        if (isBest) {
            var sg = L7Assets.spW('glow', 300);
            sg.setScaleY(sg.getScaleY() * 0.45);
            sg.setPosition(0, y);
            sg.setOpacity(150);
            body.addChild(sg, 3);
            L7Fx.fadeIn(sg, d, 0.3);
            L7Fx.glowPulse(sg, d + 0.9, 220, 150, 0.8);
        }
        var sc = L7Assets.txt(l7Fmt(this._score), isBest ? 84 : 64, L7_INK);   // m11b "860" cao 56 px -> 64
        sc.setPosition(0, y);
        body.addChild(sc, 4);
        // điểm nảy lên, đếm từ 0 (0,6 s) rồi nảy nhẹ một cái lúc chốt số
        L7Fx.popItem(sc, d);
        if (this._score > 0) {
            L7Fx.count(sc, 0, this._score, d + 0.04, l7Fmt, 0.6, 20);
            sc.runAction(cc.sequence(cc.delayTime(d + 0.7), cc.scaleTo(0.08, 1.1).easing(cc.easeOut(2)),
                                     cc.scaleTo(0.14, 1).easing(cc.easeSineInOut())));
        }
        d += F.itemGap;

        if (!isBest) {
            y = top - 208;
            var bp = this._pillGrp(body, 0, y, 214, 40);
            var cr = L7Assets.spW('i_crown', 28);
            cr.setPosition(-70, 1);
            bp.addChild(cr, 4);
            var bt = L7Assets.txt('BEST ' + l7Fmt(this._best), 20, [70, 70, 70]);
            bt.setPosition(14, 0);
            bp.addChild(bt, 4);
            L7Fx.popItem(bp, d); d += F.itemGap;
        }

        y = top - (isBest ? 195 : 263);
        // m11a hai viên vừa chữ; m11b hai viên bằng nhau, rộng gần hết thẻ
        var px1 = isBest ? -72 : -87, px2 = isBest ? 74 : 90;
        var p1 = this._pillGrp(body, px1, y, isBest ? 134 : 166, isBest ? 36 : 42);
        var p2 = this._pillGrp(body, px2, y, isBest ? 150 : 166, isBest ? 36 : 42);
        var l1 = L7Assets.txt('LINES ' + this._lines, 17, [90, 90, 90]);
        p1.addChild(l1, 4);
        var l2 = L7Assets.txt('MOVES ' + this._moves, 17, [90, 90, 90]);
        p2.addChild(l2, 4);
        L7Fx.popItem(p1, d);
        L7Fx.popItem(p2, d + F.itemGap * 0.6);
        d += F.itemGap * 1.6;

        y = top - (isBest ? 250 : 328);
        var rp = this._pillGrp(body, 0, y, 190, 56, [240, 240, 240]);
        var gi = L7Assets.gem(isBest ? 48 : 54);           // m11a kim cương ~42 px, m11b ~48 px (khung 691)
        gi.setPosition(-46, 0);
        rp.addChild(gi, 4);
        var et = L7Assets.txt('+' + earned, 30, L7_INK);
        et.setPosition(37, 0);
        rp.addChild(et, 4);
        L7Fx.popItem(rp, d);
        // kim cương thưởng nảy thêm một nhịp khi viên vừa bung xong, "+N" đếm lên
        var gs = gi.getScaleX();
        gi.runAction(cc.sequence(cc.delayTime(d + 0.26), cc.scaleTo(0.1, gs * 1.3).easing(cc.easeOut(2)),
                                 cc.scaleTo(0.16, gs).easing(cc.easeSineInOut())));
        if (earned > 0) L7Fx.count(et, 0, earned, d + 0.1, function (v) { return '+' + v; }, 0.45, 15);
        var tw = L7Assets.spW('spark', 40);
        tw.setPosition(-22, y + 12);
        body.addChild(tw, 5);
        L7Fx.twinkle(tw, d + 0.3, 0.5);
        d += F.itemGap;

        // 04/11 (anh: "popup game over 2 button ko giống mockup"): mảnh 1:1 m11b (xanh có dải sáng nhẹ trên, xám phẳng, bóng
        // mờ dưới) thay khung 3 lát; chữ / icon đo trên m11b (PLAY AGAIN 28, icon 40,5 ↻) và m11a (chữ 31, icon 45,6 ↺ =
        // lật ngang, thân hẹp 348,8 / 347,3). Cỡ chữ chọn theo bề ngang dòng mockup (nét mockup rộng / hẹp hơn Inter vài %).
        var ya = top - (isBest ? 332 : 409), ym = top - (isBest ? 412 : 492), pa, mn;
        if (isBest) {
            pa = this._artBtn(body, 'bt_pa', 0, ya, 348.8, 'i_replay', 45.6, -102.4, 'PLAY AGAIN', 31, null, 31.5, true);
            mn = this._artBtn(body, 'bt_menu', 0, ym, 347.3, null, 0, 0, 'MENU', 22, L7_INK, 0);
        } else {
            pa = this._artBtn(body, 'bt_pa', 0, ya, 0, 'i_replay', 40.5, -91.9, 'PLAY AGAIN', 28, null, 35.5);
            mn = this._artBtn(body, 'bt_menu', 0, ym, 0, null, 0, 0, 'MENU', 22, L7_INK, 0);
        }
        L7Fx.breathe(pa, d + 0.5, 1.04);
        L7Fx.shine(pa, 340, 70, 2, d + 1.0);
        L7Fx.popItem(pa, d); d += F.itemGap;
        L7Fx.popItem(mn, d);
        this._popBtn(0, ya, 352, 76, function () { self._againFromOverlay(); });
        this._popBtn(0, ym, 350, 64, function () { self._quitToLobby(); });

        // chồng ảnh 04/11: cả cụm hạ 3,6 (NEW BEST) / 4,3 (thường) cho trùng m11a / m11b
        this._placePopup(body, isBest ? 51.6 : 29.3, -H2, top + (isBest ? 200 : 110));
    },

    /** Bóng / kim cương bay từ giữa ra chỗ đứng rồi bồng bềnh tại chỗ. */
    _flyIn: function (body, node, x, y, k) {
        node.setPosition(0, y - 40);
        var s = node.getScale();
        node.setScale(0);
        body.addChild(node, 2 + (k % 3));
        node.runAction(cc.sequence(cc.delayTime(0.1 + k * 0.03),
            cc.spawn(cc.moveTo(0.4, cc.p(x, y)).easing(cc.easeOut(2.5)), cc.scaleTo(0.3, s))));
        node.runAction(cc.repeatForever(cc.sequence(
            cc.moveBy(0.9 + (k % 3) * 0.2, cc.p(0, 5)).easing(cc.easeSineInOut()),
            cc.moveBy(0.9 + (k % 3) * 0.2, cc.p(0, -5)).easing(cc.easeSineInOut()))));
    },

    // ── kết thúc ────────────────────────────────────────────────────

    /**
     * Hết ván. Mời xem quảng cáo hồi sinh trước khi chốt.
     *
     * 'waiting' không khớp nhánh nào trong update lẫn trong xử lý chạm bàn cờ, nên màn hình
     * tự đứng yên trong lúc popup còn đó.
     *
     * KHÔNG có quảng cáo chèn ở đây: van giãn cách bên Java đóng dấu ngay lần chiếu đầu, chiếu
     * lúc vừa chết là ăn mất suất của cú PLAY AGAIN vài giây sau. Cả ván chỉ một cú chiếu, nằm
     * ở _againFromOverlay. canRevive() hỏi TRƯỚC khi bày popup: hết suất hoặc kho rewarded
     * trống thì bấm WATCH sẽ không có gì chiếu.
     */
    _gameOver: function (why) {
        var self = this;
        this._state  = 'waiting';
        this._overWhy = why;
        this._sel = -1;
        this._boardDirty = true;
        Lines7SoundEngine.playGameOver();

        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._endGame(); };

        if (CasualAds.canRevive()) {
            this._popRevive(function () { CasualAds._playRevive(onRevive, onEnd); }, onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: xoá 12 quân ngẫu nhiên. Mô phỏng cho thấy 67/80 ván chết vì HẾT CHỖ THẢ —
     * thứ người chơi cần là chỗ trống, bất kể ở đâu.
     */
    _revive: function () {
        var balls = [], i;
        for (i = 0; i < L7_CELLS; i++) if (this._board[i] !== L7_EMPTY) balls.push(i);
        var n = Math.min(12, balls.length);
        var take = [];
        for (i = 0; i < n; i++) {
            var k = Math.floor(Math.random() * balls.length) % balls.length;
            take.push(balls[k]);
            balls.splice(k, 1);
        }
        this._backup = null;
        this._combo  = 0;
        if (!take.length) { this._toIdle(); return; }
        this._beginClear(take, false);
    },

    _endGame: function () {
        this._state = 'over';

        // So với BEST LÚC VÀO VÁN chứ không với this._best: _flushCareer đã ghi kỷ lục ngay
        // giữa ván, nên tới đây this._best rất có thể CHÍNH LÀ điểm của ván này.
        var isBest = this._score > this._bestAtStart;
        if (isBest) {
            this._best = this._score;
            this._saveInt(L7_BEST_KEY, this._best);
            Lines7SoundEngine.playBest();
        }

        this._flushCareer();

        // Nhiệm vụ "một ván" chốt ở đây: 'combo' và 'score' là thành tích CAO NHẤT trong ván,
        // mà trong ván cả hai còn có thể bị undo kéo tụt xuống.
        L7Profile.missionProgress('play', 1);
        L7Profile.missionProgress('combo', this._maxCombo);
        L7Profile.missionProgress('score', this._score);

        var earned = L7Profile.runCoins(this._score, isBest);
        L7Profile.addCoins(earned);

        // Ván đã chốt thì không còn gì để "resume".
        L7Profile.clearRun();

        this._boardDirty = true;
        this._boostDirty = true;
        this._updateHUD();
        this._popResult(isBest, earned);
    },

    /**
     * PLAY AGAIN: xin một quảng cáo chèn TRƯỚC, ván mới dựng trong callback. Đây là chỗ DUY
     * NHẤT trong ván còn chiếu quảng cáo chèn (cú chạm CHỦ ĐỘNG), qua CasualAds.roundEnded để
     * giữ nhịp chung của bộ game casual. Đổi state sang 'waitad' NGAY để hai cú chạm sốt ruột
     * không thành hai lần xin quảng cáo. Callback về lúc layer đã chết thì thôi.
     */
    _againFromOverlay: function () {
        if (this._state !== 'over') return;
        this._state = 'waitad';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._reset(null);
        });
    },

    // ── lưu trữ ─────────────────────────────────────────────────────

    /**
     * Ghi ván dở. Chỉ ghi khi bàn cờ ĐANG YÊN: ghi giữa lúc 'clear' thì các quân sắp nổ vẫn
     * còn trong board và ván dựng lại có sẵn một hàng 4 không bao giờ nổ.
     */
    _saveRun: function () {
        if (this._state !== 'idle') return;
        L7Profile.saveRun({
            board:    this._board.slice(0),
            // Vẫn mang tên `preview` để bản lưu CŨ và bản mới đi chung một khoá.
            preview:  this._copyPlan(this._plan),
            score:    this._score,
            combo:    this._combo,
            lines:    this._lines,
            moves:    this._moves,
            maxCombo: this._maxCombo,
            undoFree: this._undoFree,
            bestBefore: this._bestAtStart
        });
    },

    _loadInt: function (key, dflt) {
        try {
            var n = parseInt(cc.sys.localStorage.getItem(key), 10);
            return isNaN(n) ? dflt : n;
        } catch (e) { return dflt; }
    },

    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (e) {}
    },

    _loadCareer: function () {
        var c = { games: 0, moves: 0, lines: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(L7_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (e) { /* dữ liệu hỏng thì coi như chơi lần đầu */ }
        return c;
    },

    _saveCareer: function () {
        try {
            cc.sys.localStorage.setItem(L7_CAREER_KEY, JSON.stringify(this._career));
        } catch (e) { /* hết chỗ lưu thì bỏ qua, không được làm sập ván chơi */ }
    }
});
