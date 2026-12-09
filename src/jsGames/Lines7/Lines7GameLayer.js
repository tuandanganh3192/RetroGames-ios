/**
 * Lines7GameLayer.js — vòng chơi của 7x7.
 *
 * Luật lấy nguyên từ bản gốc (xem đầu Lines7Defs.js để biết dẫn nguồn từng dòng).
 * File này chỉ lo: vẽ, chạm, hoạt ảnh, HUD, booster, quảng cáo, lưu điểm.
 *
 * ══ BA QUYẾT ĐỊNH KIẾN TRÚC ĐÁNG NÓI ══
 *
 * 1. QUÂN CỜ LÀ Ô VUÔNG PHẲNG, KHÔNG PHẢI VIÊN BÓNG.
 *    Bản trước vẽ mỗi quân bằng SÁU vòng tròn chồng nhau để giả một gradient dọc
 *    (bản gốc build 117 là Compose linearGradient, JSB không có thứ tương đương).
 *    Ảnh chụp máy thật của chủ dự án cho thấy bản đang phát hành vẽ khác hẳn: ô
 *    vuông ĐẶC, MỘT MÀU, TRÀN TRỌN Ô, không viền, không bo góc — tách nhau bằng
 *    đúng một nét kẻ mảnh. Nên _drawBall và L7_SHADE_STEPS đã bị xoá hẳn, thay
 *    bằng _drawTile: một lệnh drawSolidRect. Rẻ hơn sáu lần, và đúng hơn.
 *
 * 2. BA DrawNode, một tĩnh một động một PHỦ TRÊN.
 *    `_boardDn` chỉ vẽ lại khi `_boardDirty` (95% thời gian bàn cờ đứng yên chờ
 *    người ta nghĩ). `_fxDn` chạy mỗi khung và chưa bao giờ quá 30 lệnh vẽ.
 *    `_gridDn` là cái mới: nét kẻ ô phải nằm ĐÈ LÊN quân cờ chứ không chìm dưới —
 *    trong ảnh, nét giữa hai ô trống thì TỐI HƠN nền ô, còn nét giữa hai quân tím
 *    thì SÁNG HƠN quân. Chỉ một nét màu cố định phủ lên trên mới giải thích được
 *    cả hai. Nên nó phải là một node riêng ở z cao hơn _boardDn và _fxDn.
 *
 * 3. Booster KHÔNG cho điểm.
 *    RECOLOR và REMOVE có thể vô tình tạo ra hàng 4. Hàng đó vẫn nổ (để bàn cờ
 *    không có hàng 4 nằm chình ình), nhưng KHÔNG cộng điểm, KHÔNG tăng combo,
 *    KHÔNG tăng số lần ăn. Nếu cho điểm thì 15 coin đổi được điểm, và cái duy nhất
 *    người chơi đem ra so với nhau là điểm.
 */

// Nhịp trượt của quân cờ: mỗi ô 0,045 s. Bản gốc chạy animation theo cả đường đi
// nên đường dài đi lâu hơn, giữ nguyên cảm giác đó. Trần 0,42 s vì đường vòng vèo
// qua nửa bàn có thể dài 20 ô — chờ ngần ấy là mất nhịp.
var L7_STEP_T   = 0.045;
var L7_MOVE_MAX = 0.42;

var L7_CLEAR_T  = 0.24;   // quân ăn được co lại rồi biến mất
var L7_SPAWN_T  = 0.18;   // quân mới nở ra

// Nhịp thở của ô ĐANG CHỌN. Bản trước cho viên bóng NHÚN LÊN XUỐNG; với ô vuông
// lấp đầy ô thì nhún là lộ ra nền phía dưới, trông như ô bị long ra. Nên đổi sang
// nhấp nháy độ đậm của khung viền trắng bên trong — phản hồi vẫn thấy rõ khi ngón
// tay còn che nửa bàn cờ, mà hình khối thì đứng yên đúng tinh thần phẳng.
var L7_SEL_HZ   = 2.2;

// Booster đang chờ chọn mục tiêu. Hổ phách Metro — một trong năm màu quân cờ, nên
// nó nổi trên cả skin sáng lẫn skin SLATE nền đen mà không phải chọn màu theo skin.
//
// (Từng có L7_BTN_DARK = #3A3A3A cho cả hàng nút đáy màn. Bỏ vì trên một màn hình
// gần trắng nó là mảng tối duy nhất của cả game: mắt rơi vào hàng nút trước khi kịp
// nhìn bàn cờ. Nay hàng nút lấy màu theo skin, xem _redrawBoosters.)
var L7_BTN_ARMED = [240, 163,  10];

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
        if (this._booted) return;
        this._booted = true;

        var size = cc.director.getWinSize();
        this._W = size.width;
        this._H = size.height;
        this._uiFont = L7_FONT;   // Popups.js đọc cờ này cho popup thoát/hồi sinh

        /**
         * BANNER NEO TRÊN (#330) — chiều cao phải BIẾT TRƯỚC khi tính bố cục.
         *
         * Đọc kỹ khối "BANNER cho game casual" trong src/Ads/CasualAds.js: banner
         * của game casual neo TRÊN, và với 7x7 thì lý do còn nặng hơn game khác —
         * mép dưới là hàng bốn nút booster cộng nút về sảnh, tức là dải chạm dày
         * nhất màn hình. Banner ở đó thì mỗi lần bấm hụt RECOLOR là một cú click
         * quảng cáo do nhầm.
         *
         * Bố cục thì KHÔNG cần công thức mới, và đó là chỗ may: l7Layout neo khối
         * HUD theo ĐỈNH (hudTop = H - L7_EDGE) còn hàng booster theo một hằng số
         * đáy (boostY = L7_EDGE, không phụ thuộc H). Nên "chừa chỗ cho banner" chỉ
         * là gọi lại l7Layout với chiều cao NHỎ ĐI đúng bấy nhiêu: cả khối HUD tụt
         * xuống, bàn cờ tự co theo, hàng booster đứng nguyên. Không có một con số
         * bù trừ tay nào.
         *
         * _bannerH = 0 lúc này là cố ý: quảng cáo thường về sau 1-3 giây, nên khung
         * hình đầu tiên phải dựng được bằng bố cục đầy đủ chứ không phải đứng chờ.
         * Cú gọi lại muộn do CasualAds bắn sang _applyBannerHeight.
         */
        this._bannerH = 0;

        // Mọi mốc toạ độ tính từ (W, H) THẬT. Không có số 800 nào trong file này.
        this._L = l7Layout(this._W, this._H - this._bannerH);
        this._theme = L7Profile.theme();

        // Popup dùng chung (CONTINUE? / LEAVE GAME?) mang tông neon tối của Galaxy
        // Wing nếu không ai bảo gì; l7PopupTheme dịch skin đang chọn sang bộ khoá của
        // Popups.js. Sảnh gọi đúng hàm này để hai chỗ không lệch nhau.
        this._popupTheme = l7PopupTheme(this._theme);

        this._ready = false;
        this._state = 'idle';
        this._clock = 0;

        this._board   = l7NewBoard();
        this._plan    = [];       // lứa quân đã HỨA cho lượt sau — [{i,c}] (#298)
        this._parts   = [];

        // Trạng thái ngón tay. Khai báo ở đây để _redrawFx chạy được ngay từ khung
        // đầu tiên, trước cả khi có cú chạm nào.
        this._pPath    = null;
        this._pTo      = -1;
        this._dragMode = false;
        this._pPathT0  = 0;       // mốc pha của sóng chạy dọc vệt đường (#326)

        this._boardDn = new cc.DrawNode();
        this.addChild(this._boardDn, 2);

        this._fxDn = new cc.DrawNode();
        this.addChild(this._fxDn, 3);

        // Nét kẻ ô: phải nằm TRÊN cả quân cờ lẫn hiệu ứng. Xem chú thích đầu file.
        this._gridDn = new cc.DrawNode();
        this.addChild(this._gridDn, 4);

        this._hudDn = new cc.DrawNode();
        this.addChild(this._hudDn, 5);

        this._boostDn = new cc.DrawNode();
        this.addChild(this._boostDn, 5);

        Lines7SoundEngine.init();

        this._best   = this._loadInt(L7_BEST_KEY, 0);
        this._career = this._loadCareer();

        this._drawBg();
        this._drawGrid();
        this._initHUD();
        this._initBoosters();
        this._initInput();
        // Back về SẢNH của game này, không phải nút back chung (nút chung bật popup
        // "EXIT GAME?" rồi rời hẳn khỏi game). Đọc this._L nên phải gọi sau l7Layout.
        this._initBackToLobby();

        this._ready = true;
        this._reset(this._resumeSt);
        this.scheduleUpdate();

        // Gắn CUỐI CÙNG, sau khi mọi node đã có mặt: attachBanner gọi onHeight ngay
        // trong lúc gắn (xem CasualAds), và cú gọi đó chạy _applyBannerHeight —
        // hàm này đụng vào _hudDn, _bgDn, các nhãn... gắn sớm là gọi vào chỗ chưa
        // dựng xong.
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
     * Quảng cáo banner vừa hiện / vừa đổi cỡ / vừa biến mất. CasualAds gọi hàm này
     * MỘT LẦN ngay lúc gắn (h thường là 0) và gọi lại mỗi lần chiều cao đổi.
     *
     * h đã là ĐƠN VỊ THIẾT KẾ, không phải pixel — MyGameAds.getBannerHeight() chia
     * sẵn cho cc.view.getScaleY(). Đừng chia lần nữa.
     *
     * Chốt chặn `h === this._bannerH` không phải để tiết kiệm: dựng lại bố cục giữa
     * ván là xoá và vẽ lại toàn bộ nền, nét kẻ và cả chục nhãn. SDK quảng cáo bắn
     * sự kiện chiều cao lặp lại mỗi lần refresh banner (mặc định 30-60 giây), và
     * không chặn thì cứ ngần ấy giây người chơi lại thấy màn hình chớp một cái.
     *
     * Không đụng gì tới hàng booster: boostY là hằng số đáy, nó không xê dịch. Chỉ
     * cỡ chữ trong đó mới có thể đổi, và chỉ trên máy tỉ lệ ngắn hơn ~1.72 (máy
     * bảng 4:3) — xem _placeBoosters.
     */
    _applyBannerHeight: function (h) {
        h = h || 0;
        if (!this._booted) return;
        if (h === this._bannerH) return;
        this._bannerH = h;

        this._L = l7Layout(this._W, this._H - this._bannerH);

        this._drawBg();
        this._drawGrid();
        this._placeHUD();
        this._placeBoosters();

        // Ba lớp còn lại vẽ theo cờ bẩn, bật hết lên để chúng đọc _L mới ở khung
        // hình tới. _redrawFx thì khung nào cũng vẽ nên khỏi cần đánh dấu.
        this._boardDirty = true;
        this._hudDirty   = true;
        this._boostDirty = true;

        // Lớp phủ kết thúc ván KHÔNG phải dựng lại: hai nút PLAY AGAIN / MENU neo
        // theo this._H * 0.34, tức mép DƯỚI màn hình, nên banner ở trên không đẩy
        // chúng đi đâu cả. Hai dòng chữ to thì có xê dịch, và _placeHUD ở trên đã
        // dời chúng rồi.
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
        this._path    = null;
        this._anim    = null;    // quân đang trượt
        this._clearing = [];     // các quân đang co lại
        this._spawning = [];     // các quân đang nở ra
        this._parts   = [];
        this._boostId = null;    // booster đang chờ chọn mục tiêu
        this._reSrc   = -1;      // quân nguồn của RECOLOR
        this._backup  = null;
        this._clearPreview();    // vệt đường đi (#297) — xem chú thích ở đó
        this._hideTip();         // tooltip booster (#302)

        this._state = 'idle';
        this._setOverlay(false);

        if (st) {
            this._board    = st.board.slice(0);
            this._score    = st.score;
            this._combo    = st.combo;
            this._lines    = st.lines;
            this._moves    = st.moves;
            this._undoFree = st.undoFree;
            this._maxCombo = st.maxCombo || 0;
            this._plan     = this._readPlan(st.preview);

            // Kỷ lục TRƯỚC ván này phải lấy từ bản lưu, không lấy this._best.
            // Từ #294, điểm cao được ghi xuống đĩa NGAY trong lúc chơi, nên khi mở
            // lại ván dở thì this._best đã bao gồm chính điểm của ván đang dở —
            // so với nó thì "NEW BEST" không bao giờ bật được nữa. Bản lưu cũ chưa
            // có trường này thì đành rơi về this._best (mất đúng một lần khoe kỷ
            // lục cho ván đang dở dang lúc cập nhật, không đáng đổi dữ liệu cũ).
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

            // j9.i.l(): thả lứa đầu TRƯỚC rồi mới bốc hàng xem trước. Thứ tự này
            // quan trọng — làm ngược lại thì lứa đầu tiên chính là thứ đang hiện ở
            // ô xem trước, và người chơi thấy "xem trước" nói dối ngay từ giây đầu.
            l7Spawn(this._board, this._rollColors());
            this._rollPlan();

            // "Số ván đã chơi" cộng NGAY LÚC BẮT ĐẦU chứ không lúc kết thúc (#294).
            // Bản trước cộng ở _endGame, nên ai bỏ dở giữa chừng — phần lớn các ván
            // — không bao giờ được đếm, và trang SCORE báo ít hơn thực tế rất nhiều.
            this._career.games++;
            this._saveCareer();
        }

        // Mốc "đã ghi vào sổ nghề tới đâu". Xem _flushCareer.
        this._cLines = this._lines;
        this._cMoves = this._moves;

        this._boardDirty = true;
        this._hudDirty   = true;
        this._boostDirty = true;
        this._updateHUD();
        this._saveRun();

        Lines7SoundEngine.playStart();
    },

    // ── lứa quân sắp tới ────────────────────────────────────────────
    //
    // #298: lứa sau không còn là một NHÚM MÀU chờ rơi xuống chỗ nào tuỳ số ngẫu
    // nhiên lúc đó, mà là một BẢN KẾ HOẠCH `[{i, c}]` — bốc luôn cả ô lẫn màu ngay
    // từ lượt này, rồi đánh dấu sẵn lên bàn cờ. Nhờ vậy hàng UP NEXT và các dấu
    // trên bàn nói CÙNG một chuyện, và người chơi tính được nước tiếp theo thay vì
    // đoán mò.
    //
    // Bản kế hoạch vẫn lưu vào đúng trường `preview` của bản ghi ván dở, xem
    // _readPlan để biết vì sao không đặt tên trường mới.

    /** Bốc màu cho lứa sau, đúng số màu và số quân của cấp hiện tại (#299). */
    _rollColors: function () {
        return l7RandColors(l7SpawnCount(this._lines), l7NumColors(this._lines));
    },

    /**
     * Bốc kế hoạch lứa sau và làm bẩn HUD (hàng UP NEXT đọc từ đây).
     *
     * Trả về mảng RỖNG nếu bàn cờ không còn đủ ô trống để đặt hết lứa. Không coi đó
     * là thua ngay tại đây: người chơi vẫn còn cả một lượt để ăn hàng và mở chỗ ra.
     * Chỗ xử lý là _resolveTurn — nó bốc lại kế hoạch nếu kế hoạch đang rỗng, rồi
     * mới kết luận. Kết luận thua ở đây thì ai đang ở thế chật cũng chết oan một lượt.
     */
    _rollPlan: function () {
        this._plan = l7PlanSpawn(this._board, this._rollColors());
        this._hudDirty = true;
    },

    /**
     * Đọc trường `preview` của một bản ghi ván dở, chấp nhận CẢ HAI đời dữ liệu.
     *
     * Đời cũ ghi một mảng SỐ (chỉ số màu), đời nay ghi mảng {i, c}. Không đổi tên
     * trường và không nâng `ver` của bản ghi, vì nâng ver là VỨT toàn bộ ván dở của
     * mọi người đang chơi — cái giá quá đắt cho một thay đổi mà chuyển đổi được:
     * gặp mảng số thì bốc chỗ cho chúng ngay bây giờ, giữ nguyên đúng những màu đã
     * hứa với người chơi ở lượt trước.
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
     * (#294). Gọi ở mọi lần bàn cờ về trạng thái chờ, nên app bị giết giữa chừng
     * thì cùng lắm mất đúng lượt đang dang dở.
     *
     * CHỈ CỘNG THÊM, không bao giờ trừ: _cLines/_cMoves nhớ "đã ghi tới đâu" và
     * chênh lệch âm bị bỏ qua. Cần thế vì UNDO kéo _lines và _score tụt lại — mà
     * người chơi thì ĐÃ THẬT SỰ ăn cái hàng đó rồi, sổ nghề đếm việc đã làm trong
     * đời chứ không phải trạng thái ván hiện tại. Không có cái chốt này thì bấm
     * undo qua lại là in ra số dòng vô hạn.
     */
    _flushCareer: function () {
        var dirty = false;
        var dl = this._lines - this._cLines;
        var dm = this._moves - this._cMoves;
        if (dl > 0) { this._career.lines += dl; this._cLines = this._lines; dirty = true; }
        if (dm > 0) { this._career.moves += dm; this._cMoves = this._moves; dirty = true; }
        if (dirty) this._saveCareer();

        // Kỷ lục cũng chốt ngay: người chơi phá kỷ lục ở nước thứ 200 rồi tắt app
        // thì con số đó phải còn đó. So với _bestAtStart chứ không với _best để biết
        // ván NÀY có phải ván phá kỷ lục không (xem _endGame).
        if (this._score > this._best) {
            this._best = this._score;
            this._saveInt(L7_BEST_KEY, this._best);
        }
    },

    // ── nền ─────────────────────────────────────────────────────────

    /**
     * Nền trang + mảng nền bàn cờ. Tĩnh trong suốt ván, nhưng KHÔNG còn là "vẽ đúng
     * một lần": banner về muộn thì bàn cờ đổi chỗ và chỗ này phải vẽ lại (#330).
     *
     * Vì thế node được CẤT vào this._bgDn và mở đầu bằng clear(). Bản trước dựng
     * một cc.DrawNode cục bộ rồi thả tay — gọi lại lần hai là đẻ thêm một node nền
     * nữa nằm chồng, và cái cũ vẫn vẽ bàn cờ ở vị trí cũ.
     *
     * Vẫn tô nền kín [0, H] chứ không phải [0, H - bannerH]: banner là view Android
     * nằm TRÊN mặt GL, nếu nó thấp hơn phần đã chừa (hoặc chưa kịp hiện) thì phần
     * dôi ra phải là màu nền skin chứ không phải một dải đen.
     *
     * Khác hẳn bản trước: không còn khay bo góc, không còn 49 ô bo góc riêng lẻ.
     * Ảnh chụp máy thật cho thấy bàn cờ là MỘT MẢNG MÀU LIỀN tràn sát hai mép màn
     * hình, và ô được phân định hoàn toàn bằng nét kẻ chứ không bằng khe hở. Vẽ 49
     * ô riêng ở đây vừa thừa vừa để lộ đường ghép giữa các ô khi tỉ lệ màn hình
     * làm cạnh ô ra số lẻ.
     */
    _drawBg: function () {
        var L = this._L, th = this._theme;
        var dn = this._bgDn;
        if (!dn) {
            dn = this._bgDn = new cc.DrawNode();
            this.addChild(dn, -20);
        }
        dn.clear();

        dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H),
                         cc.color(th.bg[0], th.bg[1], th.bg[2]));

        dn.drawSolidRect(cc.p(L.gridX, L.gridY), cc.p(L.gridX + L.grid, L.gridY + L.grid),
                         cc.color(th.cell[0], th.cell[1], th.cell[2]));
    },

    /**
     * Nét kẻ ô. Tĩnh, nhưng phải là node RIÊNG vì nó nằm trên quân cờ.
     *
     * Chỉ kẻ SÁU đường trong mỗi chiều (giữa các ô) cộng hai đường mép trên/dưới.
     * Hai đường mép trái/phải bị bỏ có chủ ý: bàn cờ tràn sát mép màn hình nên
     * chúng chỉ hiện ra được một nửa và trông như lỗi cắt hình.
     */
    _drawGrid: function () {
        var L = this._L, th = this._theme, dn = this._gridDn;
        var col = cc.color(th.line[0], th.line[1], th.line[2]);
        var w = L.line, k, p;

        // clear() thêm vào ở #330: banner về muộn là bàn cờ dời chỗ, không xoá thì
        // lưới cũ nằm lại và người chơi thấy hai bộ nét kẻ lệch nhau.
        dn.clear();

        for (k = 1; k < L7_N; k++) {
            p = L.gridX + k * L.cell;
            dn.drawSolidRect(cc.p(p - w / 2, L.gridY), cc.p(p + w / 2, L.gridY + L.grid), col);
            p = L.gridY + k * L.cell;
            dn.drawSolidRect(cc.p(L.gridX, p - w / 2), cc.p(L.gridX + L.grid, p + w / 2), col);
        }
        dn.drawSolidRect(cc.p(L.gridX, L.gridY - w), cc.p(L.gridX + L.grid, L.gridY), col);
        dn.drawSolidRect(cc.p(L.gridX, L.gridY + L.grid), cc.p(L.gridX + L.grid, L.gridY + L.grid + w), col);
    },

    /**
     * Một quân cờ: ô vuông ĐẶC, PHẲNG, một màu.
     *
     * `size` là CẠNH chứ không phải nửa cạnh — chỗ gọi luôn nghĩ theo "quân này to
     * bằng bao nhiêu phần của ô", và nửa cạnh là thứ đã gây một lỗi lệch nửa ô ở
     * game khác trong repo.
     *
     * Không dùng setOpacity (JSB không tin được trên DrawNode) — độ mờ nằm thẳng
     * trong màu truyền vào.
     */
    _drawTile: function (dn, cx, cy, size, rgb, alpha) {
        var a = (alpha === undefined) ? 255 : alpha;
        if (size < 0.5 || a <= 0) return;
        var h = size / 2;
        dn.drawSolidRect(cc.p(cx - h, cy - h), cc.p(cx + h, cy + h),
                         cc.color(rgb[0], rgb[1], rgb[2], a));
    },

    /** Khung viền RỖNG, dùng cho ô xem trước còn trống và cho ô đang chọn. */
    _strokeRect: function (dn, x, y, w, h, col, bw) {
        dn.drawPoly([cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
                    cc.color(0, 0, 0, 0), bw, col);
    },

    // ── vẽ bàn cờ ───────────────────────────────────────────────────

    /**
     * Vẽ lại toàn bộ quân trên bàn. CHỈ gọi khi _boardDirty.
     *
     * Bỏ qua ô đang chọn, ô đang trượt và ô đang co lại: những quân đó do _fxDn vẽ
     * mỗi khung. Vẽ cả hai chỗ thì quân đang nhấp nháy sẽ để lại một bản sao đứng
     * yên ngay dưới nó.
     */
    _redrawBoard: function () {
        var L = this._L, dn = this._boardDn;
        dn.clear();
        for (var i = 0; i < L7_CELLS; i++) {
            var c = this._board[i];
            if (c === L7_EMPTY) continue;
            if (i === this._sel) continue;
            if (this._anim && i === this._anim.to) continue;
            if (this._isClearing(i)) continue;
            var sp = this._spawnAlpha(i);
            this._drawTile(dn, l7CellCX(L, l7X(i)), l7CellCY(L, l7Y(i)),
                           L.cell * sp.scale, L7_TILE[c], sp.alpha);
        }
        this._boardDirty = false;
    },

    _isClearing: function (i) {
        for (var k = 0; k < this._clearing.length; k++)
            if (this._clearing[k].i === i) return true;
        return false;
    },

    /** Quân đang nở ra thì trả về tỉ lệ/độ mờ của nó, không thì trả về 1/255. */
    _spawnAlpha: function (i) {
        for (var k = 0; k < this._spawning.length; k++) {
            if (this._spawning[k].i !== i) continue;
            var t = this._spawning[k].t / L7_SPAWN_T;
            if (t > 1) t = 1;
            // Nở từ 0 lên đúng 1, KHÔNG vọt quá cỡ như bản trước. Viên bóng phình
            // quá rồi lún về thì trông có sức nặng; ô vuông phình quá là nó tràn
            // sang ô bên cạnh và đè lên quân đang nằm đó.
            return { scale: t, alpha: Math.round(255 * Math.min(1, t * 2)) };
        }
        return { scale: 1, alpha: 255 };
    },

    /** Lớp động: ô đang chọn, vệt đường đi, quân đang trượt, quân đang tan, hạt. */
    _redrawFx: function () {
        var L = this._L, dn = this._fxDn, th = this._theme, i, k;
        dn.clear();

        // ── Dấu chỗ lứa sau sẽ mọc (#298, cỡ theo #318) ────────────────
        //
        // Ô VUÔNG ĐẶC, cỡ L7_MARK_SPAWN — to nhất và đục nhất trong hai loại dấu
        // nhỏ. Trước đây là khung rỗng để khác hình với vệt đường; khung rỗng cỡ
        // nhỏ trên điện thoại đọc ra gần y hệt ô đặc, nên nay cả hai cùng là ô đặc
        // và tách nhau bằng CỠ + ĐỘ MỜ. Bảng số và lý do chọn: L7_MARK_* trong
        // Lines7Defs.js.
        //
        // Vẽ ĐẦU TIÊN nên vệt đường đè lên được. Cố ý theo thứ tự đó: hai dấu chồng
        // nhau khi ngón tay kéo tới đúng ô đã hẹn, mà dấu A vừa to vừa đục sẽ nuốt
        // trọn dấu B nếu vẽ sau. Ngược lại B nhỏ và mờ nằm trên A thì thấy được cả
        // hai — ô to vẫn nguyên hình, chấm nhỏ nổi lên giữa nó.
        //
        // Bỏ qua ô đã bị chiếm: người chơi có quyền đi vào đúng ô đã hẹn, và lúc đó
        // l7ApplyPlan sẽ dời quân đó sang chỗ khác (giữ nguyên MÀU đã hứa). Vẫn vẽ
        // dấu ở ô đã có quân thì thành lời hứa sai.
        if (this._plan && this._state !== 'over') {
            for (i = 0; i < this._plan.length; i++) {
                var pl = this._plan[i];
                if (this._board[pl.i] !== L7_EMPTY) continue;
                this._drawTile(dn,
                    l7CellCX(L, l7X(pl.i)), l7CellCY(L, l7Y(pl.i)),
                    L.cell * L7_MARK_SPAWN.size, L7_TILE[pl.c], L7_MARK_SPAWN.alpha);
            }
        }

        // ── Vệt đường đi khi ngón tay đang trỏ một ô trống (#297) ───────
        //
        // Chuỗi ô vuông nhỏ và mờ, đúng màu quân đang cầm, chạy theo đúng đường mà
        // quân sẽ bò. Chỉ hiện lúc ngón tay còn CHẠM — nhả ra là đi luôn, nên nó
        // không bao giờ đọng lại trên bàn.
        //
        // Cái này THAY cho vệt "các ô tới được" của bản trước (#296): vệt cũ rắc
        // dấu lên toàn bộ vùng tới được, thường là 30-40 ô, tức gần như cả bàn cờ
        // sáng lên cùng lúc và chẳng nói được gì. Đường đi thật thì trả lời đúng câu
        // người chơi đang hỏi — "đi ô này thì nó bò qua đâu".
        //
        // Ô ĐÍCH vẽ TO HƠN các ô giữa đường: khi ngón tay còn che nửa bàn cờ thì
        // điểm cuối là thứ duy nhất cần nhìn thấy, mà nó lại đang nằm ngay dưới
        // ngón tay. To hơn thì nó thò ra khỏi mép ngón. Nhưng vẫn phải NHỎ HƠN HẲN
        // dấu lứa sau ở trên (#318) — trước đây ô đích là 0.44 so với 0.40 của dấu
        // kia, tức to hơn cả nó, và đó là chỗ hai loại dấu lẫn vào nhau nặng nhất.
        //
        // ── SÓNG CHẠY (#326) ───────────────────────────────────────────
        //
        // Chuỗi dấu tĩnh nói được "đường đi qua đây" nhưng không nói được ĐI VỀ
        // PHÍA NÀO. Trên bàn 7x7 đường hay vòng chữ chi, nhìn một chuỗi chấm đứng
        // im rất dễ đọc ngược đầu — tưởng quân bò từ ngón tay về ô đang chọn.
        //
        // Cách đo: quy hết về ĐƠN VỊ Ô chứ không phải giây. `u` là vị trí đầu sóng
        // tính bằng ô, chạy từ 0 tới hết đường rồi nghỉ `gap` ô nữa mới quay lại 0.
        // Nhờ vậy L7_PATH_RUN.period giữ đúng nghĩa "một lượt chạy hết đường, dài
        // mấy ô cũng thế": đường 3 ô và đường 20 ô cùng mất 0.62 s, chỉ khác tốc độ.
        // Nếu để tốc độ cố định theo ô/giây thì đường dài mất 4 s một lượt, người
        // chơi nhả tay trước khi sóng chạy xong và coi như không có hiệu ứng.
        //
        // KHÔNG lấy modulo cho `d`: sóng chỉ chạy một chiều rồi TẮT HẲN trong quãng
        // nghỉ. Cho nó vòng lại là hai đầu đường cùng sáng, tức là lại mất hướng —
        // đúng cái đang phải chữa.
        //
        // Trần cứng: size/alpha dưới đây là ĐÍCH NỘI SUY (lerp), không phải hệ số
        // nhân. Ô sáng nhất chỉ tiến tới đúng cỡ ô đích (L7_PATH_RUN.size, buộc
        // bằng L7_MARK_PATH_END.size) và alpha 215 — cả hai vẫn dưới dấu lứa sau
        // (0.24 / 235). Riêng Ô ĐÍCH đã đứng sẵn ở trần cỡ nên nó KHÔNG nở thêm
        // một chút nào, chỉ đậm lên; nó nằm ngay dưới ngón tay, phình ra ở đó là
        // thứ duy nhất trong hiệu ứng này có thể đọc thành "ô này đặc biệt to".
        if (this._pPath && this._pPath.length > 1 && this._sel >= 0 &&
            this._board[this._sel] !== L7_EMPTY) {
            var pc    = L7_TILE[this._board[this._sel]];
            var steps = this._pPath.length - 1;              // số ô có vẽ dấu
            var cycle = steps + L7_PATH_RUN.gap;
            var u     = ((this._clock - this._pPathT0) / L7_PATH_RUN.period) * steps;
            u = u - Math.floor(u / cycle) * cycle;           // % cycle, an toàn với số âm

            for (i = 1; i <= steps; i++) {
                var m = (i === steps) ? L7_MARK_PATH_END : L7_MARK_PATH;

                // g = độ sáng của ô này trong vệt sóng: 1 ở đúng đầu sóng, tắt dần
                // về phía sau, 0 khi sóng chưa tới hoặc đã đi qua.
                var d = u - (i - 1);
                var g = (d >= 0 && d < L7_PATH_RUN.tail) ? (1 - d / L7_PATH_RUN.tail) : 0;

                this._drawTile(dn,
                    l7CellCX(L, l7X(this._pPath[i])), l7CellCY(L, l7Y(this._pPath[i])),
                    L.cell * (m.size + (L7_PATH_RUN.size - m.size) * g),
                    pc,
                    Math.round(m.alpha + (L7_PATH_RUN.alpha - m.alpha) * g));
            }
        }

        // PHASE đã cầm quân: chấm dấu MỌI ô trống. Cùng kiểu vệt với ô tới được ở
        // trên, chỉ khác là không lọc theo đường đi — mà đó chính là điều booster này
        // bán. Thấy cả bàn sáng lên một lượt là hiểu ngay "đi đâu cũng được", nhanh
        // hơn đọc dòng chữ gợi ý.
        if (this._boostId === 'phase' && this._reSrc >= 0 &&
            this._board[this._reSrc] !== L7_EMPTY) {
            var pm = L7_TILE[this._board[this._reSrc]];
            for (i = 0; i < L7_CELLS; i++) {
                if (this._board[i] !== L7_EMPTY) continue;
                this._drawTile(dn, l7CellCX(L, l7X(i)), l7CellCY(L, l7Y(i)),
                               L.cell * L7_MARK_PHASE.size, pm, L7_MARK_PHASE.alpha);
            }
        }

        // Ô đang chọn: màu ĐẬM của chính nó cộng một khung trắng lùi vào trong,
        // độ đậm khung nhấp nháy. Không nhún, không phóng to — xem L7_SEL_HZ.
        if (this._sel >= 0 && this._board[this._sel] !== L7_EMPTY) {
            var c  = this._board[this._sel];
            var cx = l7CellCX(L, l7X(this._sel));
            var cy = l7CellCY(L, l7Y(this._sel));
            this._drawTile(dn, cx, cy, L.cell, L7_TILE_DARK[c], 255);
            var pulse = 150 + Math.round(105 * Math.abs(Math.sin(this._clock * Math.PI * L7_SEL_HZ)));
            var inset = L.cell * 0.16;
            this._strokeRect(dn, cx - L.cell / 2 + inset, cy - L.cell / 2 + inset,
                             L.cell - 2 * inset, L.cell - 2 * inset,
                             cc.color(255, 255, 255, pulse), 2.5);
        }

        // Quân đang trượt theo đường đi
        if (this._anim) {
            var a = this._anim;
            var p = this._animPos();
            this._drawTile(dn, p.x, p.y, L.cell * 0.86, L7_TILE_DARK[a.c], 255);
        }

        // Quân đang tan: co lại và nhạt đi.
        for (k = 0; k < this._clearing.length; k++) {
            var cl = this._clearing[k];
            var t  = cl.t / L7_CLEAR_T;
            if (t > 1) t = 1;
            this._drawTile(dn, l7CellCX(L, l7X(cl.i)), l7CellCY(L, l7Y(cl.i)),
                           L.cell * (1 - t), L7_TILE[cl.c], Math.round(255 * (1 - t)));
        }

        // Hạt — cũng là ô vuông. Chấm tròn ở đây là đúng một chỗ duy nhất trong màn
        // hình có hình tròn, và mắt bắt ngay ra chỗ lạc điệu đó.
        for (k = 0; k < this._parts.length; k++) {
            var pt = this._parts[k];
            this._drawTile(dn, pt.x, pt.y, pt.r * 2 * pt.life, pt.col,
                           Math.round(230 * pt.life));
        }

        // Chế độ booster: viền nhắc người chơi đang phải chọn mục tiêu
        if (this._state === 'boost') {
            if (this._reSrc >= 0) {
                this._strokeRect(dn,
                    l7CellCX(L, l7X(this._reSrc)) - L.cell / 2,
                    l7CellCY(L, l7Y(this._reSrc)) - L.cell / 2,
                    L.cell, L.cell,
                    cc.color(L7_BTN_ARMED[0], L7_BTN_ARMED[1], L7_BTN_ARMED[2], 240), 3);
            }
            var bp = 120 + Math.round(90 * Math.abs(Math.sin(this._clock * Math.PI * 2)));
            this._strokeRect(dn, L.gridX, L.gridY, L.grid, L.grid,
                             cc.color(L7_BTN_ARMED[0], L7_BTN_ARMED[1], L7_BTN_ARMED[2], bp), 3);
        }
    },

    /** Vị trí hiện tại của quân đang trượt, nội suy tuyến tính giữa hai ô liền kề. */
    _animPos: function () {
        var L = this._L, a = this._anim;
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
            x: l7CellCX(L, l7X(pA)) + (l7CellCX(L, l7X(pB)) - l7CellCX(L, l7X(pA))) * u,
            y: l7CellCY(L, l7Y(pA)) + (l7CellCY(L, l7Y(pB)) - l7CellCY(L, l7Y(pA))) * u
        };
    },

    // ── HUD ─────────────────────────────────────────────────────────

    /**
     * Khối chỉ số trên đỉnh màn hình, dựng theo IMG_0138 / IMG_0140.
     *
     * Bố cục HAI CỘT trong cùng một dải: trái là SCORE/COMBO, phải là UP NEXT cùng
     * lưới xem trước. Mọi mốc dọc đã tính sẵn trong l7Layout — file này không tự
     * cộng trừ toạ độ, vì đó đúng là chỗ mọi lần chỉnh bố cục trước đây đi lệch.
     *
     * Nhãn neo TRÁI (anchor 0, 0.5) chứ không canh giữa: trong ảnh cả bốn nhãn đều
     * thẳng hàng theo mép trái, và canh giữa thì con số dài ngắn khác nhau sẽ nhảy
     * qua nhảy lại mỗi lần ăn điểm.
     */
    _initHUD: function () {
        var L = this._L, th = this._theme;
        var ink = cc.color(th.ink[0], th.ink[1], th.ink[2]);
        var dim = cc.color(th.hud[0], th.hud[1], th.hud[2]);

        this._lvlLbl  = this._label('LEVEL 1', L.fLvl, ink, 0, 0, 0);
        this._subLine = this._label('', L.fLab, dim, 0, 0, 0);

        // Hai nhãn tiêu đề này TRƯỚC ĐÂY không được cất vào đâu cả — chúng đứng im
        // suốt ván nên không ai cần tham chiếu. Từ #330 thì cần: banner về muộn là
        // cả khối HUD tụt xuống, mà không cầm được nhãn thì không dời được nó.
        this._scoreCap = this._label('SCORE', L.fLab, dim, 0, 0, 0);
        this._scoreLbl = this._label('0', L.fBig, ink, 0, 0, 0);

        this._comboCap = this._label('COMBO', L.fLab, dim, 0, 0, 0);
        this._comboLbl = this._label('0x', L.fBig, ink, 0, 0, 0);

        this._nextCap  = this._label('UP NEXT', L.fLab, dim, 0, 0, 0);

        // Ví coin: góc phải của dòng phụ. Trong ảnh chỗ này bỏ trống, nhưng bản này
        // có ví nên nó phải hiện ở đâu đó — và đây là ô trống duy nhất trong khối
        // HUD không phải xén của thứ gì đang có.
        //
        // Chừa 26 đơn vị bên phải cho ĐỒNG XU. Bản trước chỉ có chuỗi "40c" trần,
        // nên ví trong ván và ví ở sảnh — vốn là một — lại đọc ra hai loại tiền
        // khác nhau.
        this._coinLbl = this._label('0', L.fLab, dim, 0, 0, 1);

        // Đồng xu dựng MỘT LẦN ở đây, không vẽ lại mỗi khung: nó là cc.Node có
        // sprite bên trong (xem L7Assets.makeCoin) nên không thuộc về DrawNode nào,
        // và nó đứng yên suốt ván. z 50 = cùng tầng với chữ HUD.
        this._coinIcon = L7Assets.makeCoin(20);
        this.addChild(this._coinIcon, 50);

        // Dòng nhắc việc, nằm trong khe giữa bàn cờ và hàng booster.
        this._hintLbl = this._label('', L.fLab,
                                    cc.color(L7_BTN_ARMED[0], L7_BTN_ARMED[1], L7_BTN_ARMED[2]),
                                    0, 0, 0.5);

        // ── lớp phủ kết thúc ván ──
        this._overDn = new cc.DrawNode();
        this.addChild(this._overDn, 68);

        this._bigLbl = this._label('', Math.max(30, L.fBig * 1.25), ink, 0, 0, 0.5);
        this._bigLbl.setLocalZOrder(70);

        this._subLbl = this._label('', L.fLab * 1.1, dim, 0, 0, 0.5);
        this._subLbl.setAnchorPoint(cc.p(0.5, 1));
        this._subLbl.setTextHorizontalAlignment(cc.TEXT_ALIGNMENT_CENTER);
        this._subLbl.setLocalZOrder(70);

        this._againLbl = this._label('', L.fLab * 1.2, cc.color(255, 255, 255), this._W / 2, 0, 0.5);
        this._againLbl.setLocalZOrder(71);
        this._menuLbl  = this._label('', L.fLab * 1.2, cc.color(255, 255, 255), this._W / 2, 0, 0.5);
        this._menuLbl.setLocalZOrder(71);

        this._placeHUD();
    },

    /**
     * ĐẶT CHỖ cho mọi nhãn HUD. Tách khỏi _initHUD ở #330 vì banner neo trên về
     * muộn 1-3 giây: lúc đó cả khối HUD phải tụt xuống đúng bằng chiều cao banner,
     * mà dựng lại nhãn thì mất chuỗi đang hiện (điểm, combo, dòng nhắc) và đẻ thêm
     * node chồng lên node cũ.
     *
     * Chia đôi theo đúng lằn ranh "tạo một lần / đặt nhiều lần": ở trên chỉ new và
     * addChild, ở đây chỉ setPosition và setFontSize. Không có dòng nào làm cả hai.
     *
     * Có setFontSize vì cỡ chữ trong l7Layout co theo cạnh ô, mà cạnh ô CÓ THỂ đổi
     * khi chiều cao khả dụng giảm — cụ thể là trên máy tỉ lệ ngắn hơn ~1.72 (máy
     * bảng 4:3, 16:10), nơi ô bị chặn bởi chiều CAO chứ không phải chiều ngang.
     * Trên điện thoại 16:9 trở lên thì ô luôn bị chặn bởi chiều ngang nên cỡ chữ
     * không đổi và mấy dòng này chỉ đặt lại đúng giá trị cũ.
     */
    _placeHUD: function () {
        var L = this._L;

        this._lvlLbl.setFontSize(Math.round(L.fLvl));
        this._lvlLbl.setPosition(cc.p(L.padX, L.lvlY + 15));

        this._subLine.setFontSize(Math.round(L.fLab));
        this._subLine.setPosition(cc.p(L.padX, L.subY + 11));

        this._scoreCap.setFontSize(Math.round(L.fLab));
        this._scoreCap.setPosition(cc.p(L.padX, L.labA));
        this._scoreLbl.setFontSize(Math.round(L.fBig));
        this._scoreLbl.setPosition(cc.p(L.padX, L.valA));

        this._comboCap.setFontSize(Math.round(L.fLab));
        this._comboCap.setPosition(cc.p(L.padX, L.labB));
        this._comboLbl.setFontSize(Math.round(L.fBig));
        this._comboLbl.setPosition(cc.p(L.padX, L.valB));

        this._nextCap.setFontSize(Math.round(L.fLab));
        this._nextCap.setPosition(cc.p(L.pvX, L.labA));

        this._coinLbl.setFontSize(Math.round(L.fLab));
        this._coinLbl.setPosition(cc.p(this._W - L.padX - 26, L.subY + 11));
        this._coinIcon.setPosition(this._W - L.padX - 10, L.subY + 11);

        // Dòng nhắc việc nằm trong khe giữa MÉP TRÊN hàng booster và MÉP DƯỚI bàn
        // cờ. Đặt ở 0.58 khe chứ không phải chính giữa: hàng booster là một dải nền
        // đặc còn bàn cờ là lưới thưa, nên cái nằm đúng giữa hình học vẫn bị dải đặc
        // bên dưới kéo mắt xuống và đọc ra là "dán sát booster".
        var hintBot = L.boostY + L7_BOOST_H;
        this._hintLbl.setFontSize(Math.round(L.fLab));
        this._hintLbl.setPosition(cc.p(this._W / 2,
                                       hintBot + (L.gridY - hintBot) * 0.58));

        // Hai dòng chữ to của màn kết thúc: neo theo L.H (chiều cao CÒN LẠI sau khi
        // trừ banner) chứ không theo this._H, để chúng vẫn nằm giữa phần màn hình mà
        // người chơi thật sự nhìn thấy.
        this._bigLbl.setFontSize(Math.round(Math.max(30, L.fBig * 1.25)));
        this._bigLbl.setPosition(cc.p(this._W / 2, L.H * 0.60));
        this._subLbl.setFontSize(Math.round(L.fLab * 1.1));
        this._subLbl.setPosition(cc.p(this._W / 2, L.H * 0.60 - 34));

        this._againLbl.setFontSize(Math.round(L.fLab * 1.2));
        this._menuLbl.setFontSize(Math.round(L.fLab * 1.2));
    },

    /**
     * Một nhãn chữ. `ax` là anchor ngang: 0 = neo trái, 0.5 = giữa, 1 = neo phải.
     *
     * Đặt thẳng bằng setPosition chứ không qua UIUtils.setOpticalCenter, vì
     * setOpticalCenter chỉ canh được theo TÂM ngang. Ở đây phần lớn nhãn neo trái.
     * An toàn vì L7_FONT_LIFT đã về 0 cùng lúc đổi sang font_helve — font này có
     * metric bình thường, tâm hộp dòng trùng tâm nét chữ, không phải bù gì.
     */
    _label: function (txt, size, col, x, y, ax) {
        var t = new ccui.Text(txt, L7_FONT, Math.round(size));
        t.setAnchorPoint(cc.p(ax, 0.5));
        t.setPosition(cc.p(x, y));
        t.setColor(col);
        this.addChild(t, 50);
        return t;
    },

    /**
     * Cố ý KHÔNG gọi mỗi khung.
     *
     * setString trên ccui.Text dựng lại texture chữ. Game này thì khung hình rẻ,
     * nhưng gọi mỗi khung nghĩa là dựng lại năm texture 60 lần mỗi giây suốt cả lúc
     * người chơi đang ngồi nghĩ — tốn pin cho đúng một hình ảnh không đổi.
     */
    _updateHUD: function () {
        var pr = l7LevelProgress(this._lines);
        this._lvlLbl.setString('LEVEL ' + l7Level(this._lines));
        this._subLine.setString(pr.left + ' LINES TO NEXT LEVEL');
        this._scoreLbl.setString('' + this._score);
        this._comboLbl.setString(this._combo + 'x');
        this._coinLbl.setString('' + L7Profile.coins());
        this._hudDirty = true;
    },

    /**
     * Phần VẼ của HUD: thanh tiến độ cấp và lưới xem trước.
     *
     * THANH TIẾN ĐỘ nằm SAU chữ "LEVEL n" chứ không nằm dưới nó — đó là chi tiết
     * đắt nhất của ảnh mẫu và cũng là thứ bản trước không có. Nó lấp từ mép trái
     * màn hình sang phải theo tỉ lệ số lần ăn trên 40 (L7_SPAWN_STEP), và mép phải
     * của phần đã lấp kéo dài XUỐNG qua cả dòng phụ thành một vạch dọc — trong ảnh
     * vạch đó chính là thứ ngăn "37" khỏi dính vào thanh xanh.
     *
     * Màu chữ LEVEL lấy theo th.ink chứ không ghim đen: skin SLATE có nền đen, chữ
     * đen ở đó là mất chữ. Đen-trên-xanh-lá (skin sáng) đúng ảnh; trắng-trên-xanh-lá
     * (skin tối) đọc kém hơn một chút nhưng vẫn rõ, và đó là cái giá của việc cho
     * đổi skin.
     */
    _redrawHUD: function () {
        var L = this._L, th = this._theme, dn = this._hudDn;
        dn.clear();

        var pr = l7LevelProgress(this._lines);
        var fill = this._W * pr.frac;
        if (fill < 0) fill = 0;
        if (fill > this._W) fill = this._W;

        // Rãnh chạy hết bề ngang: cho mắt biết thanh này dài tới đâu. Dùng màu ô
        // trống nên trên skin sáng nó gần như chìm vào nền, đúng như trong ảnh.
        dn.drawSolidRect(cc.p(0, L.lvlY), cc.p(this._W, L.hudTop),
                         cc.color(th.cell[0], th.cell[1], th.cell[2]));
        var lime = cc.color(L7_TILE[2][0], L7_TILE[2][1], L7_TILE[2][2]);
        dn.drawSolidRect(cc.p(0, L.lvlY), cc.p(fill, L.hudTop), lime);
        dn.drawSolidRect(cc.p(fill, L.subY), cc.p(fill + 2, L.hudTop), lime);

        // (Ví coin: đồng xu là sprite, dựng một lần trong _initHUD. Ở đây không vẽ
        // gì cho nó — nhưng nó nằm ở z 50, TRÊN rãnh thanh tiến độ này, nên rãnh
        // vẽ lại bao nhiêu lần cũng không xoá mất nó.)

        // ── Lưới xem trước 3x2 ──
        // Sáu CHỖ cố định = L7_SPAWN_MAX. Số ô tô màu = l7SpawnCount(lines), tức
        // người chơi đọc được luôn "lượt sau rơi mấy quân" mà không cần con số nào.
        //
        // Màu lấy từ BẢN KẾ HOẠCH (#298), nên từng ô ở đây ứng với đúng một khung
        // rỗng đang nằm trên bàn cờ. Trước đây hai chỗ bốc số ngẫu nhiên riêng nên
        // "xem trước" chỉ đúng về màu chứ không đúng về chỗ.
        var colors = l7PlanColors(this._plan || []);
        var n = colors.length, k, r, cidx, cx, cy;
        var lineCol = cc.color(th.line[0], th.line[1], th.line[2]);
        for (k = 0; k < L7_SPAWN_MAX; k++) {
            r  = (k < 3) ? 0 : 1;
            cx = L.pvX + (k % 3) * L.cell + L.cell / 2;
            cy = L.pvTop - r * L.cell - L.cell / 2;
            if (k < n) {
                cidx = colors[k];
                this._drawTile(dn, cx, cy, L.cell, L7_TILE[cidx], 255);
            }
            // CHỖ TRỐNG CHỈ CÓ KHUNG, KHÔNG TÔ NỀN. Bản trước tô th.cell nên ba chỗ
            // trống của LEVEL 1 gộp thành một mảng xám đặc nằm cạnh ba ô màu — người
            // xem đọc ra "cái bảng này hỏng" chứ không đọc ra "chỗ này chưa dùng
            // đến". Ảnh máy gốc cũng chỉ có khung rỗng trên nền trắng.
            this._strokeRect(dn, cx - L.cell / 2, cy - L.cell / 2, L.cell, L.cell, lineCol, L.line);
        }

        this._hudDirty = false;
    },

    _setHint: function (s) {
        if (this._hintTxt === s) return;
        this._hintTxt = s;
        this._hintLbl.setString(s);
    },

    /**
     * Lớp phủ kết thúc ván. Tấm nền là màu nền skin ở alpha 240 chứ không phải một
     * lớp đen mờ: game tông sáng mà phủ đen lên là đổi tông ngay giữa lúc người
     * chơi đang xem kết quả, và ảnh chụp cũng không có lớp tối nào.
     */
    _setOverlay: function (show) {
        var L = this._L, th = this._theme;
        this._overDn.clear();
        if (!show) {
            this._bigLbl.setString('');
            this._subLbl.setString('');
            this._againLbl.setString('');
            this._menuLbl.setString('');
            this._againRect = null;
            this._menuRect  = null;
            return;
        }
        this._overDn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H),
                                   cc.color(th.bg[0], th.bg[1], th.bg[2], 240));

        var bw = 200, bh = 48, bx = this._W / 2 - bw / 2;
        var by1 = this._H * 0.34, by2 = by1 - bh - 14;

        this._againRect = { x: bx, y: by1, w: bw, h: bh };
        this._menuRect  = { x: bx, y: by2, w: bw, h: bh };

        this._overDn.drawSolidRect(cc.p(bx, by1), cc.p(bx + bw, by1 + bh),
                                   cc.color(L7_TILE[0][0], L7_TILE[0][1], L7_TILE[0][2]));
        // MENU là nút phụ nên nó phải LẶNG đi, không phải đổi sang một màu khác:
        // ô th.line chữ mực, đúng cặp "đỏ chính / xám phụ" mà sảnh đang dùng cho
        // START NEW GAME và các dòng bên dưới nó.
        this._overDn.drawSolidRect(cc.p(bx, by2), cc.p(bx + bw, by2 + bh),
                                   cc.color(th.line[0], th.line[1], th.line[2]));

        this._againLbl.setString('PLAY AGAIN');
        this._againLbl.setPosition(cc.p(this._W / 2, by1 + bh / 2));
        this._menuLbl.setColor(cc.color(th.ink[0], th.ink[1], th.ink[2]));
        this._menuLbl.setString('MENU');
        this._menuLbl.setPosition(cc.p(this._W / 2, by2 + bh / 2));
    },

    // ── booster ─────────────────────────────────────────────────────

    /**
     * Hàng đáy: nút VỀ SẢNH hình vuông bên trái, các nút booster chia đều phần còn
     * lại. Cao L7_BOOST_H — dưới ngưỡng đó là vùng chạm nhỏ hơn đầu ngón tay người
     * lớn trên máy 5 inch.
     *
     * Bề ngang nút chia theo L7_BOOSTERS.length nên thêm booster là tự co: bốn nút
     * còn ~98 đơn vị thiết kế mỗi cái, đủ cho chữ dài nhất ("RECOLOR", 7 ký tự ở cỡ
     * ~15) và vẫn trên ngưỡng ngón tay. Cái thứ năm thì hết chỗ.
     *
     * Nút về sảnh nằm ở ĐÁY chứ không ở đỉnh như bản trước, vì đỉnh màn hình nay là
     * thanh LEVEL tràn hết bề ngang — nhét thêm một nút vào đó là phá đúng chi tiết
     * đặc trưng nhất của ảnh mẫu. Đáy vừa còn chỗ, vừa gần ngón cái hơn.
     */
    _initBoosters: function () {
        var L = this._L, th = this._theme;
        var n = L7_BOOSTERS.length;

        this._boostRects = [];
        this._boostLbl   = [];
        this._boostCost  = [];
        this._boostCoin  = [];
        this._costCX     = [];
        this._iconR      = 10;

        // Mũi tên back viết bằng MỰC chứ không viết trắng: nền nút nay là th.line
        // (216) chứ không còn là than chì, chữ trắng trên đó gần như biến mất.
        this._backLbl = this._label('<', Math.round(L.fLab * 1.5),
                                    cc.color(th.ink[0], th.ink[1], th.ink[2]),
                                    0, 0, 0.5);

        for (var k = 0; k < n; k++) {
            this._boostLbl.push(this._label(L7_BOOSTERS[k].name, Math.round(L.fLab * 0.88),
                                            cc.color(255, 255, 255), 0, 0, 0.5));
            this._boostCost.push(this._label('', Math.round(L.fLab * 0.88),
                                             cc.color(255, 255, 255), 0, 0, 0.5));

            // Đồng xu của hàng giá: sprite nên phải là node riêng, dựng một lần và
            // chỉ bật/tắt. UNDO lúc còn lượt miễn phí thì không có giá — lúc đó xu
            // phải TẮT, không thì nó đứng cạnh chữ "FREE x2" và nói ngược lại.
            var cn = L7Assets.makeCoin(16);
            this.addChild(cn, 50);
            this._boostCoin.push(cn);

            // Icon UNDO là SPRITE (ảnh gốc), ba icon kia là nét vẽ. Nét vẽ thì
            // _redrawBoosters vẽ lại được sau mỗi dn.clear(), còn sprite thì KHÔNG
            // được dựng trong đó: mỗi lần vẽ lại sẽ đẻ thêm một sprite chồng lên,
            // vài chục lượt là hàng trăm node. Nên dựng đúng một lần ở đây, sau này
            // chỉ đổi màu.
            if (L7_BOOSTERS[k].id === 'undo') {
                this._undoSp = L7Assets.makeIcon('undoLight', this._iconR * 2.1,
                                                 [255, 255, 255]);
                if (this._undoSp) this.addChild(this._undoSp, 50);
            }
        }

        this._placeBoosters();
        this._initTip();
    },

    /**
     * ĐẶT CHỖ hàng đáy. Tách khỏi _initBoosters cùng lý do và cùng lằn ranh với
     * _placeHUD (xem #330 ở đó).
     *
     * Hàng này gần như KHÔNG nhúc nhích khi banner hiện: L.boostY = L7_EDGE là hằng
     * số, không phụ thuộc chiều cao màn. Thứ duy nhất trôi được là CỠ CHỮ, vì nó
     * suy ra từ cạnh ô — và cạnh ô chỉ đổi trên máy tỉ lệ dưới ~1.72 (máy bảng).
     * Vẫn đặt lại đủ cả toạ độ chứ không chỉ cỡ chữ: một hàm đặt chỗ mà chỉ đặt
     * một nửa là thứ chắc chắn sẽ sai sau lần chỉnh bố cục kế tiếp.
     */
    _placeBoosters: function () {
        var L = this._L;
        var n = L7_BOOSTERS.length;
        var edge = 12, gap = 8;
        var backW = L7_BOOST_H;   // vuông

        // SỬA TẠI CHỖ, không thay object mới: _initBackToLobby giữ THAM CHIẾU tới
        // đúng object này trong closure của listener chạm (var r = this._backRect).
        // Gán một object khác vào đây là listener còn ôm hình chữ nhật cũ, và nút
        // về sảnh nhận chạm ở chỗ nó không còn đứng nữa.
        if (!this._backRect) this._backRect = {};
        this._backRect.x = edge;
        this._backRect.y = L.boostY;
        this._backRect.w = backW;
        this._backRect.h = L7_BOOST_H;

        var avail = this._W - 2 * edge - backW - gap;
        var bw = (avail - (n - 1) * gap) / n;
        var x0 = edge + backW + gap;

        this._backLbl.setFontSize(Math.round(L.fLab * 1.5));
        this._backLbl.setPosition(cc.p(edge + backW / 2, L.boostY + L7_BOOST_H / 2));

        // Ba tầng trong một nút cao 62 (L7_BOOST_H đã nới từ 52 lên đúng vì tầng
        // icon này): ICON trên, TÊN giữa, GIÁ dưới. Icon một mình thì đẹp nhưng bốn
        // hình học lạ không có chữ là bắt người chơi đoán; chữ một mình thì phải đọc
        // mới biết. Cả hai thì mắt nhận ra icon từ lần thứ hai trở đi.
        this._iconY = L.boostY + L7_BOOST_H - 17;
        this._costY = L.boostY + 11;

        this._boostRects.length = 0;
        this._costCX.length     = 0;

        for (var k = 0; k < n; k++) {
            var bx = x0 + k * (bw + gap);
            var cx = bx + bw / 2;

            this._boostRects.push({ x: bx, y: L.boostY, w: bw, h: L7_BOOST_H });
            this._costCX.push(cx);

            this._boostLbl[k].setFontSize(Math.round(L.fLab * 0.88));
            this._boostLbl[k].setPosition(cc.p(cx, L.boostY + 28));
            this._boostCost[k].setFontSize(Math.round(L.fLab * 0.88));
            this._boostCost[k].setPosition(cc.p(cx, this._costY));
            this._boostCoin[k].setPosition(cx - 12, this._costY);

            if (L7_BOOSTERS[k].id === 'undo' && this._undoSp)
                this._undoSp.setPosition(cx, this._iconY);
        }
    },

    /**
     * TOOLTIP NHẤN GIỮ (#302) — dựng một lần, sau đó chỉ đổi chữ và đổi chỗ.
     *
     * Vì sao nhấn giữ chứ không phải một nút "?" riêng: bốn nút đã chiếm hết bề
     * ngang màn, nhét thêm dấu hỏi vào mỗi nút là bốn vùng chạm bé xíu nằm sát bốn
     * vùng chạm thật. Nhấn giữ không tốn một điểm ảnh nào và là cử chỉ có sẵn trên
     * Android.
     *
     * Bề rộng ĐÓNG CỨNG theo màn hình thay vì đo bề ngang chữ: hai dòng tip nào cũng
     * chỉ hơn ba mươi ký tự (xem tip trong L7_BOOSTERS), và một hộp cố định thì
     * không nhảy kích cỡ khi người chơi rê ngón tay từ nút này sang nút khác.
     *
     * Nền hộp là than chì đặc chứ không theo skin: nó đè lên bàn cờ đang chơi, phải
     * đọc ra ngay là "một tấm dán tạm ở trên", không phải một phần của bàn cờ.
     */
    _initTip: function () {
        var L = this._L;
        var w = Math.min(this._W - 24, 320), h = 62;

        this._tip = new cc.Node();
        this._tip.setVisible(false);
        this.addChild(this._tip, 80);

        var dn = new cc.DrawNode();
        dn.drawSolidRect(cc.p(-w / 2, 0), cc.p(w / 2, h), cc.color(38, 38, 38, 245));
        // Vạch hổ phách mép dưới, cùng màu nút đang lên nòng: buộc hộp này về đúng
        // cái nút mà ngón tay đang đè.
        dn.drawSolidRect(cc.p(-w / 2, 0), cc.p(w / 2, 3),
                         cc.color(L7_BTN_ARMED[0], L7_BTN_ARMED[1], L7_BTN_ARMED[2]));
        this._tip.addChild(dn, 0);

        this._tipW    = w;
        this._tipName = this._tipLabel(L.fLab * 1.0, cc.color(255, 255, 255), h - 15);
        this._tipL1   = this._tipLabel(L.fLab * 0.85, cc.color(198, 198, 198), h - 33);
        this._tipL2   = this._tipLabel(L.fLab * 0.85, cc.color(198, 198, 198), h - 49);
        this._tipShown = false;
        this._holdIdx  = -1;
        this._holdT    = 0;
    },

    /** Nhãn con của tooltip. Neo giữa, toạ độ CỤC BỘ trong this._tip. */
    _tipLabel: function (size, col, y) {
        var t = new ccui.Text('', L7_FONT, Math.round(size));
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(cc.p(0, y));
        t.setColor(col);
        this._tip.addChild(t, 1);
        return t;
    },

    /**
     * Bật tooltip cho nút thứ k.
     *
     * ĐẶT LẠI TOÀN BỘ mỗi lần bật, kể cả chỗ đứng: đây là một node DÙNG LẠI cho cả
     * bốn nút, và mọi thứ phụ thuộc trạng thái phải được ghi lại từ đầu — bẫy kinh
     * điển của node dùng lại là nó còn nhớ lần trước.
     */
    _showTip: function (k) {
        var b = L7_BOOSTERS[k], rc = this._boostRects[k];
        if (!b || !rc) return;
        // Tiêu đề tooltip phải nói ĐÚNG cái giá người chơi sắp trả NGAY BÂY GIỜ.
        // Nút UNDO đang hiện "FREE x1" mà tooltip lại ghi 45 thì người đọc tưởng
        // giữ nút xong là mất 45 xu, đúng thứ tooltip sinh ra để trấn an.
        var free = (b.id === 'undo' && this._undoFree > 0);
        this._tipName.setString(b.name + '   ' + (free ? ('FREE x' + this._undoFree)
                                                       : ('' + b.cost)));
        this._tipL1.setString(b.tip[0]);
        this._tipL2.setString(b.tip[1]);

        // Kẹp trong màn: nút ngoài cùng bên phải mà thả hộp đúng tâm nút thì một
        // phần ba hộp nằm ngoài màn hình.
        var half = this._tipW / 2 + 8;
        var x = rc.x + rc.w / 2;
        if (x < half) x = half;
        if (x > this._W - half) x = this._W - half;

        this._tip.setPosition(x, rc.y + rc.h + 10);
        this._tip.setVisible(true);
        this._tipShown = true;
    },

    /** Tắt tooltip và xoá luôn đồng hồ nhấn giữ. Gọi được cả khi chưa bật. */
    _hideTip: function () {
        if (this._tip) this._tip.setVisible(false);
        this._tipShown = false;
        this._holdIdx  = -1;
        this._holdT    = 0;
    },

    /**
     * Thanh chân trang + hàng nút booster.
     *
     * Bản trước cả hàng này là một dải than chì #3A3A3A nằm trên một màn hình gần
     * trắng — mảng tối DUY NHẤT của cả game, nên mắt rơi vào đó trước cả bàn cờ, và
     * nó không giống bất cứ thứ gì ở sảnh. Nay hàng nút mặc đúng bộ đồ của sảnh:
     * một dải nền th.cell có vạch th.line ở mép trên (y hệt thanh điều hướng
     * DAILY/THEMES/SCORE), nút bấm được là ô XANH phẳng chữ trắng, nút không đủ tiền
     * là ô th.line chữ xám — đúng cặp trạng thái mà trang BOARD THEMES đang dùng.
     *
     * Cả bốn booster dùng CHUNG một màu xanh chứ không mỗi cái một màu: năm màu kia
     * là màu QUÂN CỜ, mang nghĩa trong ván. Sơn nút REMOVE màu đỏ là dạy người chơi
     * rằng đỏ nghĩa là "xoá", trong khi ngay trên bàn cờ đỏ chỉ là một màu bi.
     */
    _redrawBoosters: function () {
        var dn = this._boostDn, th = this._theme, L = this._L;
        dn.clear();
        var coins = L7Profile.coins();

        var top = L.boostY + L7_BOOST_H + 12;
        dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, top),
                         cc.color(th.cell[0], th.cell[1], th.cell[2]));
        dn.drawSolidRect(cc.p(0, top - 2), cc.p(this._W, top),
                         cc.color(th.line[0], th.line[1], th.line[2]));

        var rb = this._backRect;
        dn.drawSolidRect(cc.p(rb.x, rb.y), cc.p(rb.x + rb.w, rb.y + rb.h),
                         cc.color(th.line[0], th.line[1], th.line[2]));

        for (var k = 0; k < L7_BOOSTERS.length; k++) {
            var b = L7_BOOSTERS[k], rc = this._boostRects[k];
            var free = (b.id === 'undo' && this._undoFree > 0);
            var can  = free || coins >= b.cost;
            var on   = (this._boostId === b.id);

            // Ba trạng thái, ba màu. Nút không bấm được phải NHÌN ra là không bấm
            // được trước khi ngón tay chạm vào — bấm rồi mới nghe tiếng "không" là
            // đã tiêu mất một nhịp của người chơi.
            var fill = on  ? L7_BTN_ARMED
                     : can ? L7_TILE[1]
                           : th.line;
            dn.drawSolidRect(cc.p(rc.x, rc.y), cc.p(rc.x + rc.w, rc.y + rc.h),
                             cc.color(fill[0], fill[1], fill[2]));

            var rgb = can ? [255, 255, 255] : th.hud;
            var txt = cc.color(rgb[0], rgb[1], rgb[2]);
            this._boostLbl[k].setColor(txt);
            this._boostCost[k].setColor(txt);
            this._boostCost[k].setString(free ? ('FREE x' + this._undoFree) : ('' + b.cost));

            // Icon mặc đúng màu chữ của nút, nên nó tự tương phản ở cả ba trạng thái
            // mà không cần bảng màu riêng. Xem drawBoosterIcon trong Lines7Assets.js.
            if (b.id === 'undo') {
                if (this._undoSp) this._undoSp.setColor(txt);
            } else {
                L7Assets.drawBoosterIcon(dn, null, b.id,
                                         this._costCX[k], this._iconY, this._iconR, rgb);
            }

            // Giá đi kèm ĐỒNG XU (#301): con số "30" trần không nói được nó là 30
            // coin hay 30 điểm. Xu là node có sẵn nên ở đây chỉ bật/tắt và dịch chỗ.
            //
            // UNDO còn lượt miễn phí thì chữ dài ("FREE x2") và KHÔNG có giá — tắt
            // xu, trả chữ về canh giữa nút. Đây đúng là cái bẫy node dùng lại: neo
            // và toạ độ X phải ghi lại ở CẢ HAI nhánh, không thì lần sau hết lượt
            // miễn phí chữ vẫn còn nằm lệch theo kiểu của lần trước.
            var cx = this._costCX[k];
            if (free) {
                this._boostCoin[k].setVisible(false);
                this._boostCost[k].setAnchorPoint(cc.p(0.5, 0.5));
                this._boostCost[k].setPositionX(cx);
            } else {
                this._boostCoin[k].setVisible(true);
                this._boostCost[k].setAnchorPoint(cc.p(0, 0.5));
                this._boostCost[k].setPositionX(cx - 1);
            }
        }
        this._boostDirty = false;
    },

    // ── nút về sảnh ─────────────────────────────────────────────────

    /**
     * Phím back cứng phải NUỐT sự kiện: listener của menu (fixed priority 1) vẫn
     * còn sống và sẽ bật popup thoát app nếu để sự kiện chạy tiếp.
     *
     * Vùng chạm của nút đã dựng trong _initBoosters (this._backRect) nên hàm này
     * chỉ còn lo hai listener. Phải gọi SAU _initBoosters.
     */
    _initBackToLobby: function () {
        var self = this;
        var r = this._backRect;

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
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
     * Rời ván. LƯU VÁN DỞ TRƯỚC KHI ĐI — ô "Resume Game" ở sảnh sống bằng đúng cái
     * này. Chỉ lưu khi ván chưa kết thúc: thua rồi mà vẫn còn "resume" thì người
     * chơi bấm vào lại rơi thẳng vào một bàn cờ đã chết.
     */
    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        this._flushCareer();    // #294 — sảnh phải thấy số mới NGAY khi vừa về tới
        // Ba trạng thái KHÔNG được ghi ván dở, vì cả ba đều là "bàn cờ đã chết":
        // 'over' đã chốt điểm, 'waiting' đang mời hồi sinh, 'waitad' đang chờ quảng
        // cáo của cú AGAIN. Ghi bất kỳ cái nào là ô Resume Game ở sảnh mời người chơi
        // vào lại một bàn không còn nước đi.
        if (this._state !== 'over' && this._state !== 'waiting' &&
            this._state !== 'waitad') this._saveRun();
        cc.director.runScene(new Lines7GameScene());
    },

    // ── chạm ────────────────────────────────────────────────────────

    /**
     * swallowTouches để false: nút BACK đăng ký listener riêng trên cùng node và
     * phải còn nhận được chạm của nó.
     *
     * Bản trước chỉ có onTouchBegan và xử mọi thứ ngay lúc ngón tay chạm xuống. Nay
     * phải tách đủ BA pha vì hai việc mới đều cần biết ngón tay LÀM GÌ sau khi chạm:
     *
     *   #297 — giữ ngón trên bàn cờ và rê: vẽ đường đi tới ô dưới ngón, rê sang ô
     *          khác thì vẽ lại. Nhả tay mới thật sự đi.
     *   #302 — giữ ngón trên nút booster: hiện tooltip. Nhả tay thì tắt tooltip và
     *          KHÔNG kích hoạt booster.
     *
     * Cái thứ hai là lý do có cờ `hadTip`: nếu nhả tay vẫn chạy _tapBooster thì người
     * chơi giữ nút UNDO để đọc hướng dẫn sẽ bị trừ 45 coin đúng lúc buông tay ra —
     * hình phạt cho việc muốn tìm hiểu.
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
                if (r && l.x >= r.x - 4 && l.x <= r.x + r.w + 4 &&
                         l.y >= r.y - 4 && l.y <= r.y + r.h + 4) return false;

                self._tDown  = l;
                self._tMoved = false;
                self._dragMode = false;
                self._hideTip();
                if (!self._ready) return true;

                // Ngón đặt lên một nút booster → khởi động đồng hồ nhấn giữ.
                // _updateFrame là chỗ đếm, xem ở đó.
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
                    // Ngưỡng 10: ngón tay người không bao giờ đứng yên tuyệt đối, và
                    // một cú chạm bình thường vẫn trượt vài điểm ảnh.
                    if (dx * dx + dy * dy > 100) self._tMoved = true;
                }
                // Rê ra khỏi nút thì bỏ ý định nhấn giữ (và tắt tooltip nếu đã hiện).
                if (self._holdIdx >= 0 && !self._inRect(self._boostRects[self._holdIdx], l)) {
                    self._hideTip();
                }
                if (self._dragMode) {
                    var cell = l7CellAt(self._L, l.x, l.y);
                    var to   = cell ? cell.i : -1;
                    // Chỉ tính lại đường khi ĐỔI Ô: BFS mỗi khung hình rê tay là phí,
                    // và _redrawFx chỉ cần vẽ lại khi vệt đường thật sự khác đi.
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

                if (hadIdx >= 0) {
                    // Giữ để đọc tooltip thì thôi, không kích hoạt. Rê ngón ra khỏi
                    // nút rồi mới nhả cũng không kích hoạt — đúng nếp bấm của Android.
                    if (!hadTip && !self._tMoved && self._inRect(self._boostRects[hadIdx], l)) {
                        self._tapBooster(L7_BOOSTERS[hadIdx]);
                    }
                    return;
                }

                if (drag) {
                    if (target >= 0 && path && path.length > 1) {
                        self._startMove(self._sel, target);
                    } else if (self._tMoved) {
                        // Rê tới một ô không tới được rồi nhả: đã thấy "không có
                        // đường" bằng mắt (chẳng vẽ gì cả) nên chỉ cần một tiếng.
                        Lines7SoundEngine.playBlocked();
                        self._setHint('NO PATH');
                    } else {
                        // Chạm dứt khoát, không rê: để _onTap xử như cũ, vì nó còn lo
                        // cả tiếng động lẫn việc bỏ chọn.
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
     * Tính đường từ quân đang cầm tới ô `i` và giữ lại để _redrawFx vẽ.
     *
     * KHÔNG vẽ ở đây: vệt đường phải nằm chung một lớp với mọi hiệu ứng khác
     * (_fxDn) và lớp đó xoá sạch mỗi khung hình. Ghi vào _pPath rồi để vòng vẽ lo
     * là cách duy nhất để vệt đường không bị hiệu ứng khác xoá mất giữa chừng.
     *
     * Ô không tới được / ô có quân / ngoài bàn đều cho _pPath = null, tức là KHÔNG
     * VẼ GÌ — đúng yêu cầu "không có đường thì không vẽ". Người chơi đọc sự vắng
     * mặt của vệt đường nhanh hơn đọc một chữ "NO PATH".
     */
    _previewTo: function (i) {
        var had = !!this._pPath;

        this._pTo   = i;
        this._pPath = null;
        if (this._sel < 0 || i < 0) return;
        if (this._board[i] !== L7_EMPTY) return;
        if (!this._reach || !this._reach[i]) return;
        this._pPath = l7Path(this._board, this._sel, i);

        // Mốc pha của sóng chạy (#326). Chỉ đặt lại khi vệt đường vừa XUẤT HIỆN từ
        // chỗ không có gì, KHÔNG đặt lại mỗi lần đổi ô đích.
        //
        // Hàm này được gọi lại mỗi lần ngón tay sang một ô mới. Kéo ngang bàn cờ là
        // năm sáu lần gọi trong nửa giây; đặt lại mốc mỗi lần thì sóng cứ nhảy về
        // đầu và không bao giờ chạy hết một lượt — mắt đọc ra rung chứ không đọc ra
        // chạy. Để mốc nguyên thì cả cử chỉ kéo là MỘT dòng sóng liên tục, đường
        // dài ra ngắn lại thì sóng tự co giãn theo (u tính theo số ô hiện tại).
        if (!had) this._pPathT0 = this._clock;
    },

    /**
     * Xoá vệt đường. Gọi ở MỌI chỗ ván đổi trạng thái (nhả tay, chọn quân khác,
     * _reset, undo…) chứ không chỉ lúc nhả tay: _pPath là một dãy CHỈ SỐ Ô, để sót
     * lại sau khi bàn cờ đã đổi là vẽ một con đường đi xuyên qua quân cờ.
     */
    _clearPreview: function () {
        this._pPath    = null;
        this._pTo      = -1;
        this._dragMode = false;
        this._pPathT0  = 0;   // vệt sau bắt đầu lại từ đầu sóng, xem _previewTo
    },

    _inRect: function (r, loc) {
        return !!r && loc.x >= r.x && loc.x <= r.x + r.w && loc.y >= r.y && loc.y <= r.y + r.h;
    },

    _onTap: function (loc) {
        if (!this._ready) return;

        if (this._state === 'over') {
            // Hai nút rõ ràng thay cho "chạm đâu cũng chơi lại" của bản trước: sau
            // khi thua, người chơi thường muốn về sảnh xem coin/nhiệm vụ, mà bản
            // trước không có đường nào ngoài phím back cứng.
            if (this._inRect(this._menuRect, loc))  { this._quitToLobby(); return; }
            // AGAIN không dựng ván mới thẳng nữa: cú chạm này phải đi qua cửa quảng
            // cáo chèn. Xem _againFromOverlay.
            if (this._inRect(this._againRect, loc)) { this._againFromOverlay(); return; }
            return;
        }
        if (this._state !== 'idle' && this._state !== 'boost') return;

        // Nút booster KHÔNG xử ở đây nữa: onTouchEnded lo, vì chỉ ở đó mới biết cú
        // chạm này là bấm thật hay là giữ để đọc tooltip (#302). Còn lọt xuống đây
        // thì bỏ qua cho chắc — bấm hai lần một nút là mua hai lần.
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
            return;
        }
        this._startMove(this._sel, i);
    },

    _select: function (i) {
        this._sel   = i;
        this._reach = (i >= 0) ? l7Reachable(this._board, i) : null;
        this._clearPreview();   // vệt đường thuộc về quân CŨ, đổi quân là phải bỏ
        this._boardDirty = true;
        this._setHint('');
    },

    // ── một nước đi ─────────────────────────────────────────────────

    /**
     * @param direct true = nước đi của booster PHASE: bay THẲNG từ ô này sang ô kia,
     *               không dò đường, không cần đường thông.
     *
     * Nước PHASE vẫn là một NƯỚC ĐI đầy đủ — vẫn tính vào _moves, vẫn kết bằng
     * _resolveTurn(true) nên vẫn thả lứa quân mới. Nếu nó không tiêu một lượt thì 25
     * coin mua được quyền dồn cả bàn về một chỗ mà bàn không hề đông thêm, và ván
     * chẳng bao giờ kết thúc nữa.
     */
    _startMove: function (from, to, direct) {
        var path = direct ? [from, to] : l7Path(this._board, from, to);
        if (!path) { Lines7SoundEngine.playBlocked(); return; }

        // Sao lưu TRƯỚC khi đụng vào bàn cờ. Bản gốc cũng lưu đúng sáu thứ này
        // (j9/g.java: backup_cells / backup_colors / backup_score / backup_combo /
        // backup_lines) và chỉ giữ MỘT mức — undo lùi được đúng một nước.
        //
        // Trừ nước PHASE: người chơi vừa trả coin thật cho nó, undo lùi lại được thì
        // coin coi như được hoàn — đúng lỗ hổng mà REMOVE và RECOLOR đã bịt.
        // Lứa quân sắp tới lưu SÂU (chép từng ô một) chứ không slice: slice của một
        // mảng object chỉ chép tham chiếu, l7ApplyPlan sửa vào phần tử là bản sao
        // lưu ở đây cũng bị sửa theo, và undo sẽ trả về đúng cái nó vừa làm hỏng.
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

        // Đường PHASE chỉ có hai mốc nên tính theo số ô THỰC SỰ vượt qua, không thì
        // cú bay ngang cả bàn cờ xong trong 0,06 giây — mắt không kịp thấy nó đi đâu.
        var steps = direct ? (Math.abs(l7X(to) - l7X(from)) + Math.abs(l7Y(to) - l7Y(from)))
                           : (path.length - 1);
        var dur = Math.min(L7_MOVE_MAX, steps * L7_STEP_T);
        if (dur < 0.06) dur = 0.06;
        this._anim = { path: path, to: to, c: c, t: 0, dur: dur };

        this._sel   = -1;
        this._reach = null;
        this._clearPreview();
        this._state = 'move';
        this._boardDirty = true;
        this._setHint('');
        Lines7SoundEngine.playMove();
    },

    /** Bản sao SÂU của lứa quân sắp tới. Xem chú thích trong _startMove. */
    _copyPlan: function (p) {
        var out = [], k;
        if (!p) return out;
        for (k = 0; k < p.length; k++) out.push({ i: p[k].i, c: p[k].c });
        return out;
    },

    /**
     * Về trạng thái chờ. Gom ba việc luôn phải đi cùng nhau — đổi state, làm mới
     * HUD, ghi ván dở. Trước đây ba dòng đó nằm rải ở bốn chỗ và mỗi lần thêm việc
     * mới là quên đúng một chỗ.
     */
    _toIdle: function () {
        this._state = 'idle';
        this._updateHUD();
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
            this._flyScore(m, l7ClearName(m.length), gain);
            // Coin trả ngay, ĐỌC COMBO TRƯỚC KHI TĂNG như điểm — cú thứ hai của
            // một chuỗi mới được tính là nối chuỗi (xem l7LiveCoins).
            this._payLiveCoins(l7LiveCoins(m.length, this._combo));
            Lines7SoundEngine.playClear(this._combo);
            this._combo += 1;
            if (this._combo > this._maxCombo) this._maxCombo = this._combo;

            var before = Math.floor(this._lines / L7_SPAWN_STEP);
            this._lines += 1;
            if (before !== Math.floor(this._lines / L7_SPAWN_STEP)) {
                this._undoFree += 1;      // j9.i.s(): mỗi mốc 40 lần ăn tặng 1 undo
                this._boostDirty = true;
            }
            L7Profile.missionProgress('line', 1);
            L7Profile.missionProgress('tile', m.length);
            this._beginClear(m, true);
            return;
        }

        if (postMove) {
            this._combo = 0;                              // j9.i.p(0)

            // Lứa đã hứa từ lượt trước rỗng thì bốc lại NGAY tại đây. Chuyện này xảy
            // ra khi lượt trước bàn chật tới mức không đặt nổi chỗ, nhưng lượt này
            // người chơi vừa ăn được một hàng nên bàn đã rộng ra — không bốc lại thì
            // game báo thua trong khi bàn còn đầy chỗ trống.
            if (!this._plan || !this._plan.length) this._rollPlan();

            var placed = l7ApplyPlan(this._board, this._plan);
            if (!placed.length) { this._gameOver('NO ROOM LEFT'); return; }

            this._rollPlan();       // hứa lứa KẾ TIẾP, để _redrawFx cắm dấu lên bàn
            this._beginSpawn(placed, false);
            return;
        }

        if (l7BoardFull(this._board)) { this._gameOver('BOARD IS FULL'); return; }
        this._toIdle();
    },

    /**
     * @param scored true nếu đây là hàng ăn tính điểm; false nếu do booster dọn.
     *               Cờ này quyết định chuyện gì xảy ra SAU khi tan xong.
     */
    _beginClear: function (list, scored) {
        this._clearing = [];
        for (var k = 0; k < list.length; k++) {
            var i = list[k];
            this._clearing.push({ i: i, c: this._board[i], t: 0 });
            this._burst(l7CellCX(this._L, l7X(i)), l7CellCY(this._L, l7Y(i)),
                        L7_TILE[this._board[i]]);
        }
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
        // Cực hiếm nhưng nó có nhánh riêng trong mã gốc nên phải có ở đây.
        if (l7BoardEmpty(this._board)) {
            Lines7SoundEngine.playSweep();
            // Bàn trống trơn nên mọi ô đã hứa đều còn trống — l7ApplyPlan giữ nguyên
            // được cả vị trí lẫn màu, lời hứa của lượt trước vẫn đúng từng ô.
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
        for (var k = 0; k < placed.length; k++)
            this._spawning.push({ i: placed[k].i, t: 0 });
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
            this._setHint('NOT ENOUGH COINS');
            return;
        }
        this._boostId = b.id;
        this._reSrc   = -1;
        this._state   = 'boost';
        this._select(-1);
        this._boostDirty = true;
        this._setHint(b.id === 'remove' ? 'TAP A TILE TO REMOVE'
                    : b.id === 'phase'  ? 'TAP THE TILE TO SEND THROUGH'
                                        : 'TAP THE TILE TO CHANGE');
        Lines7SoundEngine.playSelect();
    },

    _cancelBoost: function () {
        this._boostId = null;
        this._reSrc   = -1;
        this._state   = 'idle';
        // PHASE mượn this._sel để làm dấu quân đã chọn (xem _phasePick), nên huỷ
        // booster phải trả luôn cái dấu đó — không thì quân vẫn nhấp nháy khung
        // trắng trong khi game đã về trạng thái chờ.
        this._select(-1);
        this._boostDirty = true;
        this._setHint('');
        Lines7SoundEngine.playDeselect();
    },

    _boostPick: function (i) {
        // PHASE phải xét TRƯỚC cái chặn dưới đây: nó là booster duy nhất mà cú chạm
        // thứ hai rơi vào một Ô TRỐNG.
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
            // Không sao lưu undo ở đây: undo lùi được một NƯỚC ĐI, và người chơi
            // vừa tiêu coin thật. Lùi lại được thì coin coi như hoàn — thành lỗ hổng.
            this._backup = null;
            this._beginClear([i], false);
            return;
        }

        // RECOLOR: hai chạm. Chạm một chọn ô cần đổi, chạm hai chọn MỘT Ô BẤT KỲ
        // ĐANG CÓ MÀU MUỐN LẤY. Không cần bảng chọn màu, và người chơi luôn trỏ vào
        // đúng thứ họ đang nhìn — cái hàng ba ô đang muốn nối dài.
        if (this._reSrc < 0) {
            this._reSrc = i;
            this._setHint('NOW TAP A TILE OF THE COLOR YOU WANT');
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
        this._board[this._reSrc] = this._board[i];
        this._boostId = null;
        this._reSrc   = -1;
        this._boostDirty = true;
        this._boardDirty = true;
        this._setHint('');
        this._backup = null;
        Lines7SoundEngine.playBooster();

        var m = l7FindMatches(this._board);
        if (m.length) { this._beginClear(m, false); return; }
        this._toIdle();
    },

    /**
     * PHASE — cho một quân ĐI XUYÊN qua các quân khác tới bất kỳ ô trống nào.
     *
     * Hai chạm, giống RECOLOR nên không phải học thêm nhịp mới: chạm một chọn quân,
     * chạm hai chọn ô trống muốn tới. Khác RECOLOR ở chỗ chạm hai rơi vào ô TRỐNG,
     * nên nhánh này phải nằm trên cái chặn "ô trống = chạm hụt" của _boostPick.
     *
     * Chạm vào một quân KHÁC ở nhịp hai là ĐỔI quân nguồn chứ không phải chạm hỏng:
     * người chơi thường bấm nhầm quân sát bên, và bắt họ huỷ booster rồi bấm lại là
     * một vòng thừa. Coin chỉ trừ ở đúng nhịp cuối, khi đích đã rõ.
     *
     * Mượn this._sel làm dấu cho quân đã chọn thay vì vẽ riêng: khung trắng nhấp nháy
     * của ô đang chọn vẫn vẽ trong trạng thái 'boost' (xem _redrawFx), còn vệt ô tới
     * được thì không — đúng thứ cần, vì PHASE tới được TẤT CẢ ô trống chứ không phải
     * một nhúm ô.
     */
    _phasePick: function (i) {
        if (this._reSrc < 0) {
            if (this._board[i] === L7_EMPTY) {
                Lines7SoundEngine.playBlocked();
                this._setHint('PICK A TILE FIRST');
                return;
            }
            this._reSrc = i;
            this._select(i);
            this._setHint('NOW TAP ANY EMPTY CELL');
            Lines7SoundEngine.playSelect();
            return;
        }

        if (i === this._reSrc) {                  // bấm lại chính nó = bỏ chọn
            this._reSrc = -1;
            this._select(-1);
            this._setHint('TAP THE TILE TO SEND THROUGH');
            Lines7SoundEngine.playDeselect();
            return;
        }

        if (this._board[i] !== L7_EMPTY) {        // trỏ sang quân khác = đổi nguồn
            this._reSrc = i;
            this._select(i);
            this._setHint('NOW TAP ANY EMPTY CELL');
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
        Lines7SoundEngine.playBooster();
        // _startMove tự lo _sel, _state và _setHint. `true` = bay thẳng, bỏ dò đường.
        this._startMove(from, i, true);
    },

    /**
     * Hoàn tác. Lượt FREE của bản gốc được tiêu trước; hết mới phải trả coin.
     *
     * Giữ nguyên phần phát không là cố ý: đó là một cơ chế có sẵn trong game gốc,
     * biến nó thành hàng bán là lấy đi thứ người chơi vốn được cho.
     */
    _doUndo: function (b) {
        if (!this._backup) {
            Lines7SoundEngine.playDenied();
            this._setHint('NOTHING TO UNDO');
            return;
        }
        var free = this._undoFree > 0;
        if (!free && !L7Profile.spend(b.cost)) {
            Lines7SoundEngine.playDenied();
            this._setHint('NOT ENOUGH COINS');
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
        this._setHint('');
        this._toIdle();
        Lines7SoundEngine.playUndo();
    },

    // ── điểm bay (#300) ─────────────────────────────────────────────

    /**
     * Tên cú ăn + số điểm, hiện NGAY CẠNH chỗ vừa nổ rồi trôi nhẹ lên và tan.
     *
     * Bản trước cho chữ bay hết nửa màn hình lên ô SCORE. Ý đồ là nối "chỗ xảy ra
     * chuyện" với "chỗ ghi công", nhưng thực tế nó kéo mắt rời khỏi bàn cờ đúng lúc
     * người chơi đang nhìn xem mấy quân vừa nổ để lại khoảng trống nào — mà đó mới
     * là thông tin cần cho nước đi tiếp theo. Combo thì ba bốn chữ cùng bay chéo lên
     * một điểm, thành một búi chữ. Chủ dự án bảo bỏ.
     *
     * Giờ chữ đứng đúng chỗ nó thuộc về: nhích lên chưa tới một ô rồi tan tại chỗ.
     * Đủ để đọc "+40", không đủ để bắt ai nhìn theo.
     *
     * #206 — chủ dự án bảo chữ khó đọc và trôi quá nhanh. Hai thứ đổi:
     *   1. To hơn (1,35 -> 1,7 lần cỡ nhãn) và bung ra từ 60% để mắt bắt được chỗ.
     *   2. Chậm gấp đôi: giữ nguyên màu 0,62 giây rồi mới tan trong 0,48 giây, tổng
     *      1,1 giây thay vì 0,55. Chữ giữ được lâu hơn mà vẫn tan xong trước khi lứa
     *      quân mới rơi xuống, nên combo vẫn không chồng chữ lên nhau.
     *
     * "Tan" làm bằng ĐỔI MÀU về nền bàn cờ chứ không phải fadeOut: setOpacity trên
     * ccui.Text không ăn trong JSB (xem chú thích đầu file), còn setColor thì chạy
     * thật.
     *
     * Node dựng mới mỗi lần rồi tự gỡ: một node dùng lại sẽ bị cú ăn thứ hai của
     * cùng một chuỗi combo cướp mất giữa chừng, mà combo là lúc nhiều chữ nhất —
     * đúng lúc cần nhìn rõ nhất.
     */
    _flyScore: function (cells, name, gain) {
        if (!cells || !cells.length) return;
        var L = this._L, th = this._theme, i, sx = 0, sy = 0;
        for (i = 0; i < cells.length; i++) {
            sx += l7CellCX(L, l7X(cells[i]));
            sy += l7CellCY(L, l7Y(cells[i]));
        }
        sx /= cells.length;
        sy /= cells.length;

        var txt = name + ' +' + gain, size = Math.round(L.fLab * 1.7);

        // #358 — chữ mang MÀU CỦA Ô VỪA ĂN, viền là chính màu đó bóp tối.
        // Trước đây chữ luôn vàng hổ phách với bóng đen lệch chéo; chủ dự án bảo
        // viền đen xấu. Đọc được màu ngay tại đây vì _flyScore chạy TRƯỚC
        // _beginClear — bàn cờ chưa bị dọn nên this._board[cells[i]] vẫn còn màu.
        var ci   = this._domColor(cells);
        var base = (ci >= 0 && L7_TILE[ci]) ? L7_TILE[ci] : L7_BTN_ARMED;

        var HOLD = 0.62, FADE = 0.48;   // giữ nguyên màu rồi tan, tổng 1,10 s
        // Viền = màu chữ nhân 0,60. Chủ dự án chốt "đậm hơn màu text 1 chút thôi"
        // (#433): 0,42 của bản trước là để bốn bản sao lệch nhau còn ra được nét,
        // với viền thật thì nó thành gần như viền đen — đúng cái bị bảo xấu.
        var EDGE = 0.60;

        var t = new ccui.Text(txt, L7_FONT, size);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(cc.p(sx, sy));
        t.setColor(cc.color(base[0], base[1], base[2]));
        this.addChild(t, 60);

        /**
         * #433 — VIỀN THẬT của Label, không còn bốn bản sao lệch bốn phía.
         *
         * Bản trước vẽ viền bằng 4 nhãn lệch 2px vì tin rằng JSB không có viền.
         * Sai một nửa: cc.LabelTTF.enableStroke thì đúng là lệnh rỗng trên Android
         * (nó đi qua đường vẽ chữ của hệ điều hành), nhưng ccui.Text có
         * enableOutline — viền chạy trong shader của Label, có sẵn cả bản Android.
         * Popups.js và PocketSort đã dùng đường này từ lâu.
         *
         * MÀU VIỀN LÀ MỘT MỨC XÁM, không phải màu bóp tối tính sẵn. Vì shader viền
         * (ccShader_Label_outline.frag) trả về `v_fragmentColor * u_effectColor`,
         * tức màu node NHÂN màu viền. Node đang mang màu chữ, nên đưa xám 0,60 vào
         * là ra đúng "màu chữ nhân 0,60" — cùng tông, đậm hơn một chút, và tự bám
         * theo màu chữ mà không phải khai bảng màu viền riêng.
         *
         * Dày size/10 (2-3px ở cỡ 17-27): đủ tách chữ khỏi quân cùng màu vừa nổ,
         * chưa đến mức nét viền ăn vào khe giữa các nét chữ.
         */
        var ow   = Math.max(2, Math.round(size / 10));
        var edge = function (mul) {
            var g = Math.round(255 * mul);
            return cc.color(g, g, g, 255);
        };
        var hasEdge = !!t.enableOutline;
        if (hasEdge) t.enableOutline(edge(EDGE), ow);

        // Kẹp trong bề ngang bàn cờ: hàng nổ sát mép thì tâm chữ nằm ngoài màn.
        // getContentSize có thể trả 0 ngay sau khi dựng nhãn — khi đó ước lượng
        // theo số ký tự, thà kẹp hơi rộng còn hơn không kẹp gì.
        var w = t.getContentSize().width;
        if (!(w > 0)) w = txt.length * size * 0.62;
        var half = w / 2;
        var minX = L.gridX + 4 + half, maxX = L.gridX + L.grid - 4 - half;
        if (minX < maxX) t.setPositionX(Math.max(minX, Math.min(maxX, sx)));

        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.spawn(
                cc.sequence(cc.scaleTo(0.10, 1.12), cc.scaleTo(0.08, 1)),
                cc.moveBy(0.18, cc.p(0, L.cell * 0.12))),
            cc.moveBy(0.92, cc.p(0, L.cell * 0.62)).easing(cc.easeOut(2)),
            cc.removeSelf()
        ));

        // Tan = đổi màu về nền bàn cờ. Một nhãn nên chỉ một cú tint, không phải
        // năm cú như hồi còn bản sao.
        t.runAction(cc.sequence(cc.delayTime(HOLD),
                                cc.tintTo(FADE, th.cell[0], th.cell[1], th.cell[2])));

        // Viền phải tan CÙNG ruột chữ, mà nó không tự tan: viền là màu node nhân
        // 0,60, nên lúc ruột chữ đã bằng nền thì viền vẫn còn 0,60 lần nền — trên
        // ba skin sáng (nền ô 218-232) đó là một cái vành xám đậm nằm lại giữa bàn
        // cờ. Kéo hệ số 0,60 -> 1,00 trong đúng khoảng tan thì viền trùng ruột chữ
        // đúng lúc cả hai bằng nền.
        //
        // KHÔNG hạ alpha của viền để làm việc này: nhãn trộn theo kiểu
        // premultiplied mà shader không nhân rgb với alpha, hạ alpha là viền
        // chuyển thành cộng sáng — càng mờ càng chói. Đúng cái bẫy làm fadeOut
        // không dùng được ở đây.
        //
        // enableOutline gọi lại với CÙNG bề dày thì chỉ đặt lại màu, không dựng
        // lại atlas font, nên chạy mỗi khung hình 0,48 giây là được.
        if (hasEdge) {
            var el = 0;
            t.schedule(function (dt) {
                el += dt;
                if (el <= HOLD) return;
                var f = (el - HOLD) / FADE;
                if (f > 1) f = 1;
                t.enableOutline(edge(EDGE + (1 - EDGE) * f), ow);
            }, 0);
        }
    },

    /**
     * Màu chiếm đa số trong nhóm ô vừa nổ (#358).
     *
     * Lấy đa số chứ không lấy cells[0]: một cú combo nổ hai hàng khác màu cùng
     * lúc, mà thứ tự trong mảng là thứ tự quét bàn cờ — lấy phần tử đầu thì màu
     * chữ nhảy theo hướng quét, cùng một thế cờ mà lần đỏ lần xanh.
     *
     * Phải gọi TRƯỚC _beginClear, lúc bàn cờ chưa bị dọn. Trả -1 nếu không đọc
     * được ô nào (người gọi tự lùi về màu vàng cũ).
     */
    _domColor: function (cells) {
        var cnt = {}, best = -1, bestN = 0, i, c;
        for (i = 0; i < cells.length; i++) {
            c = this._board[cells[i]];
            if (c === L7_EMPTY || c === undefined || c === null || c < 0) continue;
            cnt[c] = (cnt[c] || 0) + 1;
            if (cnt[c] > bestN) { bestN = cnt[c]; best = c; }
        }
        return best;
    },

    /**
     * Trả coin ngay giữa ván (#207) và bắn số "+n" lên cạnh ví.
     *
     * Ghi thẳng vào hồ sơ chứ không cộng dồn trong RAM rồi trả một cục cuối ván: ví
     * trên HUD đọc L7Profile.coins(), và hàng booster cũng đọc ví để biết nút nào
     * bấm được. Giữ tiền trong biến thì người chơi ăn xong hàng vẫn thấy ví cũ và
     * nút booster vẫn xám — đúng cái mà việc trả coin trong ván sinh ra để chữa.
     */
    _payLiveCoins: function (n) {
        if (!(n > 0)) return;
        L7Profile.addCoins(n);
        this._updateHUD();
        this._boostDirty = true;      // ví đổi -> nút booster có thể vừa bật sáng

        var x = this._coinLbl.getPositionX(), y = this._coinLbl.getPositionY();
        var t = new ccui.Text('+' + n, L7_FONT, Math.round(this._L.fLab * 1.05));
        t.setAnchorPoint(cc.p(1, 0.5));
        // Bay lên DƯỚI số ví chứ không chạm vào nó: đo trên máy thì đường bay cũ
        // (từ -20 lên -2) kết thúc đúng chỗ con số, "+1" đè lên "1" thành một cục.
        t.setPosition(cc.p(x, y - 36));
        t.setColor(cc.color(L7_BTN_ARMED[0], L7_BTN_ARMED[1], L7_BTN_ARMED[2]));
        this.addChild(t, 60);
        t.runAction(cc.sequence(
            cc.moveBy(0.55, cc.p(0, 14)).easing(cc.easeOut(2)),
            cc.removeSelf()
        ));

        this._coinIcon.stopAllActions();
        this._coinIcon.setScale(1);
        this._coinIcon.runAction(cc.sequence(cc.scaleTo(0.08, 1.3),
                                             cc.scaleTo(0.12, 1)));
    },

    // ── hạt ─────────────────────────────────────────────────────────

    _burst: function (x, y, col) {
        // Trần: một cú ăn hàng 7 quân gọi hàm này bảy lần liền. Hạt chỉ là trang trí.
        if (this._parts.length > 120) return;
        for (var i = 0; i < 7; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 55 + Math.random() * 110;
            this._parts.push({
                x: x, y: y,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 1, r: 1.8 + Math.random() * 2.2,
                col: col
            });
        }
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    /**
     * Lưới an toàn cho cả khung hình.
     *
     * JSB KHÔNG bắt hộ ngoại lệ ném ra giữa update: một lỗi là mọi khung hình sau
     * đó mất trắng, và trên máy nó hiện ra đúng như "game đứng hình" chứ không có
     * dòng báo lỗi nào. Cùng khuôn với GalaxyWing/BrickQuest.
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
        // In MỘT LẦN: lỗi giữa update gần như luôn lặp lại ở mọi khung sau, in hết
        // thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên.
        if (this._errCount > 1) return;
        var msg = (err && err.message) ? err.message : String(err);
        cc.log('L7_FRAME_ERROR state=' + this._state + ' moves=' + this._moves +
               ' lines=' + this._lines + ' sel=' + this._sel + ' :: ' + msg);
        if (err && err.stack) cc.log('L7_FRAME_ERROR stack :: ' + err.stack);
    },

    _updateFrame: function (dt) {
        if (!this._ready) return;
        // Kẹp trần dt: app vừa quay lại từ nền có thể trả về cả giây, và một giây
        // đẩy mọi hoạt ảnh nhảy thẳng tới đích trong đúng một khung.
        if (dt > 0.05) dt = 0.05;
        this._clock += dt;

        var i;

        // Đồng hồ nhấn giữ (#302). Đếm ở đây chứ không dùng scheduleOnce vì ngón tay
        // nhả ra bất cứ lúc nào, mà một scheduleOnce đã đặt thì không huỷ gọn được —
        // biến đếm thì chỉ việc gán lại về -1 là xong (xem _hideTip).
        //
        // 0,35 giây: đủ dài để một cú bấm dứt khoát không vô tình bung tooltip, đủ
        // ngắn để người đang phân vân "cái nút này làm gì" không phải chờ.
        if (this._holdIdx >= 0 && !this._tipShown) {
            this._holdT += dt;
            if (this._holdT >= 0.35) this._showTip(this._holdIdx);
        }

        if (this._state === 'move' && this._anim) {
            this._anim.t += dt;
            if (this._anim.t >= this._anim.dur) {
                this._anim = null;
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
            this._boardDirty = true;   // quân đang nở nằm trong lớp TĨNH, phải vẽ lại
            if (d2) this._finishSpawn();
        }

        // Hạt
        for (i = this._parts.length - 1; i >= 0; i--) {
            var p = this._parts[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 260 * dt;
            p.life -= dt * 2.1;
            if (p.life <= 0) this._parts.splice(i, 1);
        }

        if (this._boardDirty) this._redrawBoard();
        if (this._hudDirty)   this._redrawHUD();
        if (this._boostDirty) this._redrawBoosters();
        this._redrawFx();
    },

    // ── kết thúc ────────────────────────────────────────────────────

    /**
     * Hết ván. Mời xem quảng cáo hồi sinh trước khi chốt.
     *
     * 'waiting' không khớp nhánh nào trong update lẫn trong xử lý chạm, nên màn hình
     * tự đứng yên trong lúc popup còn đó. (Tên cũ của trạng thái này là 'waitad';
     * đổi vì giờ có HAI quãng chờ quảng cáo khác nhau trong một ván, xem
     * _againFromOverlay.)
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "không hồi sinh" của nó — bấm NO, hết suất, hay kho rewarded trống — đi
     * thẳng vào roundEnded. Nghĩa là quảng cáo bật lên ngay giây người chơi vừa thua,
     * trước cả khi bảng điểm kịp vẽ.
     *
     * Tệ hơn cái khó chịu đó: van giãn cách bên Java (minAdIntervalSeconds, đang là
     * 60) đóng dấu mốc thời gian ngay lần chiếu ĐẦU. Nên cú chiếu lúc vừa chết ăn
     * luôn suất của cú tap AGAIN diễn ra vài giây sau — tức đúng chỗ mình CỐ Ý đặt
     * quảng cáo thì lần nào cũng bị chặn. Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm
     * ở _againFromOverlay.
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: hàm đó ghép cứng
     * "mời hồi sinh" với "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà giữ
     * việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. KHÔNG chép phần
     * đếm suất + canh giờ sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC khi bày popup: hết suất hoặc kho rewarded trống thì
     * bấm WATCH sẽ không có gì chiếu.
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
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: xoá 12 quân ngẫu nhiên.
     *
     * Không xoá theo màu hay theo vùng: mô phỏng cho thấy 67/80 ván chết vì HẾT CHỖ
     * THẢ, tức thứ người chơi cần là chỗ trống, bất kể ở đâu. 12 quân là hơn hai
     * lứa thả ở mức khó nhất (6 quân/lượt), đủ để chơi tiếp một quãng thật chứ
     * không phải thoi thóp thêm hai nước rồi lại thua — mà suất hồi sinh thì đã
     * tiêu mất rồi.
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

        // So với BEST LÚC VÀO VÁN chứ không với this._best: từ #294, _flushCareer đã
        // ghi kỷ lục ngay giữa ván, nên tới đây this._best rất có thể CHÍNH LÀ điểm
        // của ván này và phép so sánh cũ luôn cho false — không ván nào còn "NEW BEST"
        // nữa, kể cả ván thật sự phá kỷ lục.
        var isBest = this._score > this._bestAtStart;
        if (isBest) {
            this._best = this._score;
            this._saveInt(L7_BEST_KEY, this._best);
            Lines7SoundEngine.playBest();
        }

        // games++ đã tính ở _reset (một ván bắt đầu là đã đá vào sổ nghề, kể cả khi
        // người chơi bỏ dở); ở đây chỉ chốt nốt phần lines/moves còn dư.
        this._flushCareer();

        // Nhiệm vụ "một ván" chốt ở đây chứ không chốt dần trong ván: 'combo' và
        // 'score' là thành tích CAO NHẤT trong ván, mà trong ván cả hai còn có thể
        // bị undo kéo tụt xuống.
        L7Profile.missionProgress('play', 1);
        L7Profile.missionProgress('combo', this._maxCombo);
        L7Profile.missionProgress('score', this._score);

        var earned = L7Profile.runCoins(this._score, isBest);
        L7Profile.addCoins(earned);

        // Ván đã chốt thì không còn gì để "resume". Xoá trước khi vẽ lớp phủ để dù
        // người chơi giết app ngay lúc này, sảnh cũng không mời họ vào lại bàn chết.
        L7Profile.clearRun();

        this._bigLbl.setString((isBest ? 'NEW BEST  ' : '') + this._score);
        this._subLbl.setString(
            (this._overWhy || 'GAME OVER') + '\n' +
            'LINES ' + this._lines + '   MOVES ' + this._moves + '\n' +
            '+' + earned + ' COINS'
        );
        this._setOverlay(true);
        this._boostDirty = true;
        this._updateHUD();
    },

    /**
     * Chạm nút AGAIN ở lớp phủ kết ván: xin một quảng cáo chèn TRƯỚC, ván mới dựng
     * trong callback.
     *
     * Đây là chỗ DUY NHẤT trong ván còn chiếu quảng cáo chèn, và nó nằm ở đây vì đây
     * là cú chạm CHỦ ĐỘNG: người chơi đã xem xong điểm, đã quyết chơi tiếp, và đang
     * chờ một nhịp chuyển màn — chèn vào đó đỡ khó chịu hơn hẳn so với giây vừa thua.
     * Lý do vì sao KHÔNG được để thêm một cú chiếu nào ở _gameOver nữa thì viết ở đó
     * (van 60 giây bên Java đóng dấu theo lần chiếu đầu).
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp
     * chung cho cả bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự
     * tách khỏi nhịp đó, và hôm nào muốn giãn tần suất ra thì phải đi sửa từng game
     * thay vì một con số bên CasualAds.
     *
     * Đổi state sang 'waitad' NGAY dòng đầu: quảng cáo chèn mất một nhịp mới bật lên,
     * mà lớp phủ vẫn còn đó nhận chạm — không chốt state thì hai cú chạm sốt ruột
     * thành hai lần xin quảng cáo chồng nhau. 'waitad' không khớp nhánh nào trong
     * _onTap nên lớp phủ tự đứng yên.
     *
     * Hai chốt trong callback: người chơi bấm được phím back về sảnh trong lúc quảng
     * cáo đang che màn, và lúc callback về thì layer này đã chết. _reset() trên layer
     * chết là dựng lại bàn cờ của một cảnh không còn được vẽ nữa.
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
     * Ghi ván dở. Gọi ở mỗi lần bàn cờ về trạng thái chờ, và một lần nữa lúc rời
     * màn hình.
     *
     * Chỉ ghi khi bàn cờ ĐANG YÊN. Ghi giữa lúc quân còn đang trượt thì mảng board
     * đã đổi (nước đi ghi vào board ngay lúc bắt đầu trượt) nhưng hoạt ảnh chưa
     * xong — dựng lại từ đó vẫn ĐÚNG luật, chỉ là mất một cú trượt; nhưng ghi giữa
     * lúc đang 'clear' thì các quân sắp nổ vẫn còn trong board và ván dựng lại sẽ
     * có sẵn một hàng 4 nằm chình ình, không bao giờ nổ.
     */
    _saveRun: function () {
        if (this._state !== 'idle') return;
        L7Profile.saveRun({
            board:    this._board.slice(0),
            // Vẫn mang tên `preview` để bản lưu CŨ (mảng số) và bản mới (mảng {i,c})
            // đi chung một khoá — _readPlan đọc được cả hai. Đổi tên khoá hoặc nâng
            // `ver` thì mọi ván đang dở của người chơi hiện tại bị vứt đi.
            preview:  this._copyPlan(this._plan),
            score:    this._score,
            combo:    this._combo,
            lines:    this._lines,
            moves:    this._moves,
            maxCombo: this._maxCombo,
            undoFree: this._undoFree,
            // Mốc kỷ lục lúc vào ván — xem chú thích isBest trong _endGame.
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
