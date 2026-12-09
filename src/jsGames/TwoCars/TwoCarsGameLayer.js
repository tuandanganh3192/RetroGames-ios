/**
 * TwoCars — TwoCarsGameLayer.js
 *
 * Hai chiếc xe, bốn làn. Chạm nửa trái màn thì xe trái đổi làn, nửa phải thì xe
 * phải. Vòng tròn PHẢI ăn, ô vuông PHẢI né — sai một trong hai là thua ngay.
 *
 * Cái khó của game không nằm ở phản xạ mà ở chỗ phải chia đôi sự chú ý: một mắt
 * canh bên trái, một mắt canh bên phải, và hai bên sinh vật thể độc lập nhau.
 * Mọi quyết định thiết kế dưới đây đều xoay quanh việc bảo vệ điều đó.
 *
 * Bốn điều đáng ghi lại:
 *
 * 1. Màn chơi QUAY DỌC (500x800 FIXED_WIDTH, xem GUIs.runJSGameScene). Bản gốc là
 *    game dọc; ép vào khung ngang thì quãng đường vật thể rơi chỉ còn hơn nửa, mà
 *    quãng đó CHÍNH LÀ thời gian phản ứng. Hệ quả: bề ngang ghim cứng 500, chiều
 *    cao đổi theo tỉ lệ máy (20:9 ra ~1111). Đừng ai viết số 800 vào file này.
 *
 * 2. Khoảng cách giữa hai hàng cùng một bên đo bằng GIÂY chứ không bằng pixel
 *    (TC_ROW_GAP_T). Tốc độ tăng dần suốt ván; đo bằng pixel thì quỹ thời gian
 *    đổi làn co lại theo, tới cấp 15 là game không thể chơi chứ không phải khó.
 *
 * 3. Một hàng KHÔNG BAO GIỜ có hai vòng tròn, cũng không bao giờ có hai ô vuông.
 *    Cả hai thế đó đều không có lời giải — xe chỉ ở được một làn. Sinh ngẫu nhiên
 *    thuần thì vài giây là ra một thế như vậy và người chơi thua oan.
 *
 * 4. Chết vì đâm ô vuông và chết vì để lọt vòng tròn là HAI tiếng khác nhau, và
 *    bảng kết thúc nói rõ lý do. Hai lỗi này sửa ngược nhau (một cái phải tránh,
 *    một cái phải lao vào), người chơi đoán nhầm là tập sai suốt.
 */

var TwoCarsGameLayer = cc.Layer.extend({

    ctor: function () { this._super(); this.init(); return true; },

    init: function () {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._uiFont = TC_FONT;  // back + popup hồi sinh dùng chung (Popups.js)

        // Chiều cao dải banner ở mép trên, đơn vị thiết kế. Phải có sẵn trước
        // _initHUD vì HUD đặt vị trí theo nó ngay từ khung hình đầu.
        this._bannerH = 0;

        // Bốn tâm làn, trái sang phải. Bốn làn chia đều hết bề ngang, không lề,
        // không khe giữa — đường phân giới trái/phải là vạch giữa chứ không phải
        // một khoảng trống.
        this._laneW = this._W / 4;
        this._laneX = [];
        for (var i = 0; i < 4; i++) this._laneX.push(this._laneW * (i + 0.5));
        this._carY = this._H * TC_CAR_Y_FRAC;

        this._bgDn = new cc.DrawNode();
        this.addChild(this._bgDn, -20);

        // playDn bị rung lúc chết nên phải là node riêng, không dùng chung với HUD.
        this._playDn = new cc.DrawNode();
        this.addChild(this._playDn, 0);

        this._fxDn = new cc.DrawNode();
        this.addChild(this._fxDn, 5);

        this._flashDn = new cc.DrawNode();
        this.addChild(this._flashDn, 60);

        TwoCarsSoundEngine.init();

        this._best   = this._loadInt(TC_BEST_KEY, 0);
        this._career = this._loadCareer();

        this._initHUD();
        this._initInput();
        // Giữ tay nắm lại chứ không bỏ giá trị trả về: banner neo TRÊN đè đúng góc
        // trên trái, _layoutTopHud phải đẩy nút xuống. Không đẩy thì hình nút nằm
        // dưới banner mà ô chạm vẫn ở chỗ cũ — người chơi không thoát được game,
        // đổi lại app ăn một lượt click quảng cáo rác.
        // Tham số thứ hai: bấm BACK là về SẢNH Two Cars, không bật popup "LEAVE
        // GAME?". Popup ấy hỏi "có rời game không" trong khi nút này chỉ lùi một
        // nấc về sảnh của chính game — không mất điểm cao, không mất coin, không
        // ra khỏi game. Hỏi ở đây là hỏi sai câu.
        var self = this;
        this._backBtn = _addBackButton(this, function () { self._toLobby(); });

        this._reset();
        this.scheduleUpdate();
        return true;
    },

    /**
     * Về sảnh Two Cars.
     *
     * Hỏi cảnh đang chạy chứ không giữ sẵn con trỏ tới nó: GameLayer được
     * TwoCarsGameScene.startGame() dựng bằng `new TwoCarsGameLayer()`, không hề
     * nhận cảnh làm tham số, và thêm tham số vào thì mọi chỗ gọi khác phải sửa
     * theo.
     *
     * Không tìm thấy cảnh (đường boot lạ, hoặc ai đó nhét layer này vào cảnh khác)
     * thì rơi về danh sách game — thà đi xa một nấc còn hơn bấm BACK mà không có
     * gì xảy ra.
     */
    _toLobby: function () {
        // Cờ cho callback quảng cáo của _replayFromOverlay biết layer này sắp chết:
        // người chơi bấm BACK trong lúc quảng cáo đang che màn thì lúc callback về,
        // _reset() sẽ dựng lại HUD của một cảnh không còn được vẽ nữa.
        this._leaving = true;

        var sc = cc.director.getRunningScene();
        if (sc && typeof sc.toLobby === 'function') { sc.toLobby(); return; }
        GameUtils.backToMainScene();
    },

    // ── vòng đời ván ────────────────────────────────────────────────

    _reset: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._state   = 'ready';
        this._score   = 0;
        this._chain   = 0;
        this._level   = 0;
        this._runT    = 0;    // giây đã chơi trong ván này (cho đoạn mở màn dịu)
        this._speed   = TC_SPEED_0;
        this._scroll  = 0;
        this._shake   = 0;
        this._flash   = 0;
        this._deathBy = '';
        this._parts   = [];
        this._banner  = '';
        this._bannerT = 0;
        // Guard `if`: _reset còn chạy từ ctor, lúc đó HUD chưa dựng nên nhãn này
        // chưa tồn tại.
        if (this._cntLbl) this._cntLbl.setVisible(false);

        // Hai bên: 0 = trái (đỏ), 1 = phải (xanh). Xe bắt đầu ở làn TRONG của mỗi
        // bên — đối xứng, và là chỗ mắt đang nhìn sẵn.
        // Màu hai xe lấy từ SKIN đang chọn (TCProfile). Mặc định 'classic' đúng bằng
        // TC_RED/TC_TEAL nên bản chưa mua skin nào nhìn y như cũ.
        var _sk = TCProfile.selectedColors();
        this._sides = [
            this._makeSide([0, 1], 1, _sk.left),
            this._makeSide([2, 3], 0, _sk.right)
        ];

        this._updateHUD();
        this._showReady();
    },

    _makeSide: function (lanes, startLane, color) {
        return {
            lanes: lanes,
            lane:  startLane,
            color: color,
            // Trượt đổi làn: t chạy 0->1 trong TC_SWITCH_T giây.
            fromX: this._laneX[lanes[startLane]],
            toX:   this._laneX[lanes[startLane]],
            t:     1,
            x:     this._laneX[lanes[startLane]],
            objs:  [],
            // y của hàng sinh gần nhất; -1e9 nghĩa là chưa sinh hàng nào.
            lastY: -1e9,
            trail: []
        };
    },

    _start: function () {
        this._state = 'playing';
        this._clearOverlay();
        TwoCarsSoundEngine.playStart();
    },

    // ── input ───────────────────────────────────────────────────────

    /**
     * Một chạm = một lần đổi làn cho ĐÚNG một bên, chọn theo nửa màn hình.
     *
     * Dùng TOUCH_ALL_AT_ONCE chứ không TOUCH_ONE_BY_ONE: người chơi khá thường
     * chạm hai ngón cùng lúc để đảo cả hai xe trong một nhịp. ONE_BY_ONE có
     * swallowTouches thì chạm thứ hai trong cùng frame bị nuốt mất.
     */
    _initInput: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                if (self._state === 'ready') { self._start(); return; }
                // 'over' -> KHÔNG _reset() thẳng nữa (#442): xin quảng cáo chèn
                // trước, ván mới dựng trong callback. Xem _replayFromOverlay.
                if (self._state === 'over')  { self._replayFromOverlay(); return; }
                // 'waitad' (đang chờ quảng cáo) rơi vào `return` ngay dưới, nên bảng
                // kết thúc đứng yên và cú chạm thứ hai không dựng thêm một ván nữa.
                if (self._state !== 'playing') return;

                for (var i = 0; i < touches.length; i++) {
                    var l = touches[i].getLocation();
                    // Nút BACK nằm góc trên trái và có listener riêng bắt trước;
                    // chỗ này chỉ còn phần màn hình trống.
                    self._swap(l.x < self._W / 2 ? 0 : 1);
                }
            }
        }, this);

        // Phím back cứng đi cùng đường với nút "< BACK": về SẢNH Two Cars, không
        // hỏi thoát game (xem _toLobby). Thiếu listener này thì phím back rơi
        // xuống listener fixed-priority rỗng của BaseUI và không làm gì cả.
        cc.eventManager.addListener({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, event) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (event && event.stopPropagation) event.stopPropagation();
                // Popup hồi sinh dừng director khi mở — đang mở thì để nó xử lý,
                // đừng nhảy về sảnh ngang lưng.
                if (cc.director.isPaused()) return;
                self._toLobby();
            }
        }, this);
    },

    _swap: function (i) {
        var s = this._sides[i];
        s.lane  = 1 - s.lane;
        s.fromX = s.x;
        s.toX   = this._laneX[s.lanes[s.lane]];
        s.t     = 0;
        TwoCarsSoundEngine.playSwap();
    },

    // ── sinh vật thể ────────────────────────────────────────────────

    /**
     * Sinh một hàng cho một bên, nếu hàng trước đã đi đủ xa.
     *
     * Ba dạng hàng, và chỉ ba dạng này:
     *   • cặp   — vòng tròn một làn, ô vuông làn kia. Bắt buộc phải ăn, buộc phải
     *             chuyển đúng làn: đây là dạng có thông tin nhất.
     *   • tròn  — một vòng tròn, làn kia trống.
     *   • vuông — một ô vuông, làn kia trống.
     *
     * Hai vòng tròn cùng hàng, hoặc hai ô vuông cùng hàng, đều VÔ NGHIỆM. Xem
     * ghi chú 3 ở đầu file.
     */
    _trySpawn: function (i) {
        var s   = this._sides[i];
        var top = this._H + 60;

        // Mở màn dịu: lùi lần sinh ĐẦU của bên phải ~0.45s để người chơi vào từng
        // bên một, không phải gánh cả hai xe ngay khung hình đầu tiên.
        if (i === 1 && s.lastY < -1e8 && this._runT < 0.45) return;

        var warm = this._runT < TC_WARMUP_T;

        // Quy đổi khoảng cách sang pixel theo tốc độ HIỆN TẠI, để quỹ thời gian
        // đổi làn không đổi khi game tăng tốc. Trong lúc warmup thì giãn thêm ra.
        // Quỹ thời gian giữa hai hàng bóp dần theo cấp — đây mới là chỗ game khó
        // lên thật, tăng mỗi tốc độ rơi thì hàng vẫn tới đều đặn như cũ (xem chú
        // thích ở TC_ROW_GAP_MIN trong TwoCarsDefs).
        // tcRamp, KHÔNG phải this._level: TC_SPEED_HOLD cấp đầu là quãng làm quen, cả
        // quỹ đổi làn lẫn tỉ lệ cặp đều phải đứng yên ở đó (xem #361 trong TwoCarsDefs).
        var gapT = Math.max(TC_ROW_GAP_MIN,
                            TC_ROW_GAP_T - tcRamp(this._level) * TC_ROW_GAP_STEP);
        var gap = this._speed * gapT * (0.95 + Math.random() * 0.5);
        if (warm) gap *= 1.7;
        if (s.lastY - top > -gap) return;

        // Hàng ĐẦU TIÊN mỗi bên: một vòng tròn NGAY làn xe đang đứng — một lượt ăn
        // "miễn phí" để dạy luật "phải ăn vòng tròn" mà chưa bắt đổi làn.
        if (s.lastY < -1e8) {
            s.objs.push(this._makeObj(s.lane, 'c', top));
            s.lastY = top;
            return;
        }

        var lane = (Math.random() < 0.5) ? 0 : 1;
        var r    = Math.random();

        // Tỉ lệ cặp tăng dần theo cấp: mở màn cho dễ vào, về sau dày đặc hơn. Trong
        // warmup thì KHÔNG cặp (không bắt vừa ăn vừa né cùng hàng) và thiên vòng tròn.
        var pairChance  = warm ? 0   : Math.min(0.46, 0.18 + tcRamp(this._level) * 0.025);
        var circleShare = warm ? 0.8 : 0.62;

        if (r < pairChance) {
            s.objs.push(this._makeObj(lane,     'c', top));
            s.objs.push(this._makeObj(1 - lane, 's', top));
        } else if (r < pairChance + (1 - pairChance) * circleShare) {
            s.objs.push(this._makeObj(lane, 'c', top));
        } else {
            s.objs.push(this._makeObj(lane, 's', top));
        }
        s.lastY = top;
    },

    // `miss` chỉ dành cho vòng tròn: đã đi qua tầm xe mà không ai ăn, đang rơi nốt
    // quãng còn lại xuống mép dưới — chạm mép là hết ván (xem _stepPlay).
    _makeObj: function (lane, kind, y) {
        return { lane: lane, kind: kind, y: y, done: false, miss: false, pop: 0 };
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    update: function (dt) {
        // dt kẹp trần: máy tụt frame hoặc app vừa quay lại từ nền có thể trả về
        // dt cả giây, đủ để vật thể nhảy qua hết dải va chạm mà không ai chạm ai.
        if (dt > 0.05) dt = 0.05;

        this._stepFx(dt);

        if (this._state === 'playing') {
            this._stepPlay(dt);
        } else if (this._state === 'dying') {
            this._dieT -= dt;
            if (this._dieT <= 0) this._askRevive();
        } else if (this._state === 'count') {
            // Đứng hình hoàn toàn: không gọi _stepPlay nên vật thể không rơi, xe
            // không trượt. Ba giây này là để NHÌN, không phải để né.
            this._tickCount(dt);
        }

        this._draw();
    },

    _stepPlay: function (dt) {
        this._runT += dt;
        var move = this._speed * dt;
        this._scroll += move;

        for (var i = 0; i < 2; i++) {
            var s = this._sides[i];

            // Trượt đổi làn
            if (s.t < 1) {
                s.t = Math.min(1, s.t + dt / TC_SWITCH_T);
                s.x = s.fromX + (s.toX - s.fromX) * tcEaseOut(s.t);
            }

            // Vệt xe: giữ vài vị trí gần nhất để vẽ đuôi mờ dần.
            s.trail.unshift(s.x);
            if (s.trail.length > 7) s.trail.pop();

            s.lastY -= move;
            this._trySpawn(i);

            for (var k = s.objs.length - 1; k >= 0; k--) {
                var o = s.objs[k];
                o.y -= move;
                if (o.pop > 0) o.pop = Math.max(0, o.pop - dt * 4);

                if (!o.done) {
                    var inBand = (o.y <= this._carY + TC_HIT_H &&
                                  o.y >= this._carY - TC_HIT_H);
                    // Hỏi VỊ TRÍ THẬT của xe (s.x), không hỏi số hiệu làn (s.lane):
                    // s.lane lật ngay lúc chạm màn còn s.x thì trượt TC_SWITCH_T
                    // giây mới tới nơi. Chi tiết ở chỗ khai báo TC_HIT_DX_* trong
                    // TwoCarsDefs — đây đúng là cái làm "chưa chạm đã rung".
                    var dx = Math.abs(this._laneX[s.lanes[o.lane]] - s.x);
                    var inX = (o.kind === 'c') ? (dx <= TC_HIT_DX_C)
                                               : (dx <= TC_HIT_DX_S);
                    if (inBand && inX) {
                        o.done = true;
                        if (o.kind === 'c') this._collect(i, o);
                        else               { this._die('CRASHED'); return; }
                    } else if (o.y < this._carY - TC_HIT_H) {
                        // Ra khỏi dải mà chưa ai chạm. Ô vuông là né thành công,
                        // xong việc. Vòng tròn thì HỎNG rồi, nhưng CHƯA thua ngay:
                        // đánh dấu là "lọt" và để nó rơi tiếp cho tới lúc chạm mép
                        // dưới màn hình mới kết thúc ván.
                        //
                        // Vì sao không thua ngay tại đây: mốc chết cũ nằm ngay dưới
                        // gầm xe, giữa màn hình, không có gì đánh dấu — người chơi
                        // thấy màn hình nổ mà không thấy mình đã bỏ lỡ cái gì, và
                        // hay đổ cho game ăn gian. Để vòng tròn chạy nốt quãng còn
                        // lại thì con mắt bám theo nó tới tận đáy: lý do thua nhìn
                        // là biết. Đổi lại người chơi được thêm ~0.3 giây — không
                        // cứu được gì (nó đã ra khỏi tầm xe rồi) nên độ khó không
                        // đổi, chỉ có cái nhìn rõ hơn.
                        if (o.kind === 'c') o.miss = true;
                        else                o.done = true;
                    }
                }

                // Vòng tròn lọt đã chạm mép dưới màn: hết ván.
                if (o.miss && o.y <= TC_OBJ_R) { this._die('MISSED'); return; }

                if (o.y < -TC_OBJ_SQ) s.objs.splice(k, 1);
            }
        }
    },

    _collect: function (i, o) {
        var s = this._sides[i];
        this._score++;
        TwoCarsSoundEngine.playPickup(this._chain);
        this._chain++;
        o.pop = 1;

        this._burst(s.x, o.y, s.color, 10);

        if (this._score % TC_LEVEL_EVERY === 0) {
            this._level++;
            var was = this._speed;
            this._speed = tcSpeedAt(this._level);
            // CHỈ hô SPEED UP khi tốc độ ĐỔI THẬT. Trong quãng giữ nhịp (#361) lên cấp
            // không đổi gì cả; hiện banner ở đó là nói dối người chơi, và tệ hơn: nó dạy
            // người chơi rằng banner ấy không có nghĩa gì, nên lúc game nhanh lên thật
            // thì không ai để ý nữa.
            if (this._speed > was + 0.5) {
                this._showBanner('SPEED UP');
                TwoCarsSoundEngine.playLevelUp();
            }
        }
        this._updateHUD();
    },

    _die: function (why) {
        this._state   = 'dying';
        this._dieT    = 0.55;
        this._deathBy = why;
        this._shake   = 1;
        this._flash   = 1;
        this._chain   = 0;

        if (why === 'CRASHED') TwoCarsSoundEngine.playCrash();
        else                   TwoCarsSoundEngine.playMiss();

        // Nổ ở CẢ HAI xe chứ không riêng xe gây lỗi: ván kết thúc cho cả hai, và
        // ở nhịp này người chơi chưa kịp biết mình hỏng bên nào — bảng kết thúc
        // nói việc đó, hiệu ứng chỉ cần nói "hết".
        this._burst(this._sides[0].x, this._carY, TC_WHITE, 8);
        this._burst(this._sides[1].x, this._carY, TC_WHITE, 8);
    },

    /**
     * Hết hiệu ứng nổ. Trước khi lật sang bảng kết thúc, hỏi CasualAds xem có mời
     * xem quảng cáo hồi sinh không.
     *
     * Đổi _state NGAY dòng đầu: update vẫn chạy suốt lúc popup đứng trên màn hình,
     * mà nhánh 'dying' thì frame nào cũng gọi lại hàm này. 'waiting' cũng chặn luôn
     * cú chạm ở _initInput — nó chỉ nhận 'ready', 'over' và 'playing'.
     *
     * KHÔNG còn quảng cáo chèn ở đây (#442). Trước đây chỗ này gọi CasualAds.gameOver,
     * mà nhánh "bỏ qua" của nó đi thẳng vào roundEnded — nên bấm NO trên popup hồi
     * sinh là quảng cáo bật lên NGAY, cắt ngang đúng lúc người chơi đang chờ xem
     * mình được bao nhiêu điểm. Tệ hơn: cú chiếu đó ăn mất van giãn cách 60 giây bên
     * Java, nên đến lúc người chơi CHỦ ĐỘNG bấm TAP TO RETRY — nhịp chuyển cảnh tự
     * nhiên, chỗ duy nhất họ đang chờ sẵn — thì không còn gì để chiếu.
     *
     * Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _replayFromOverlay. Cùng khuôn với
     * Stack (#439) và Block Blast (#436).
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
     * giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh sau của nó. KHÔNG chép phần
     * đếm suất hồi sinh + canh giờ sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup,
     * bấm WATCH sẽ không có gì chiếu.
     */
    _askRevive: function () {
        var self = this;
        this._state = 'waiting';

        var onRevive = function () { self._revive(); };
        var onEnd    = function () { self._toGameOver(); };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Chạm "TAP TO RETRY" ở bảng kết thúc: xin một quảng cáo chèn TRƯỚC, ván mới dựng
     * trong callback.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp chung
     * cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là game này tự tách ra
     * khỏi nhịp đó và sau muốn chỉnh phải đi sửa từng game.
     *
     * Đổi state sang 'waitad' NGAY: nhánh 'waitad' không khớp cái `if` nào trong
     * onTouchesBegan nên chạm rơi vào `return` — bảng kết thúc đứng yên trong lúc chờ
     * quảng cáo, và cú chạm thứ hai không dựng thêm một ván nữa.
     *
     * Hai chốt sau quảng cáo: người chơi có thể bấm BACK về sảnh trong lúc quảng cáo
     * đang che màn, lúc callback về thì layer này đã chết. _reset() trên layer chết là
     * dựng lại HUD của một cảnh không còn được vẽ.
     */
    _replayFromOverlay: function () {
        if (this._state !== 'over') return;
        this._state = 'waitad';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._reset();
        });
    },

    /**
     * Sống lại giữa ván: giữ nguyên điểm, dọn sạch vật thể ở gần rồi chạy tiếp.
     * Không dọn thì người chơi sống lại đúng vào cái vừa giết mình.
     */
    _revive: function () {
        for (var i = 0; i < 2; i++) {
            var s = this._sides[i];
            for (var k = s.objs.length - 1; k >= 0; k--) {
                if (s.objs[k].y < this._carY + TC_REVIVE_CLEAR) s.objs.splice(k, 1);
            }
        }

        this._chain = 0;
        this._shake = 0;
        this._flash = 0;
        this._parts = [];

        // KHÔNG chạy tiếp ngay. Người chơi vừa ngồi xem 30 giây quảng cáo: mắt rời
        // khỏi màn, tay rời khỏi kính, và hai cái xe thì đang ở làn nào họ chẳng
        // còn nhớ. Thả thẳng vào ván đang chạy là chết lại trong một giây, mà suất
        // hồi sinh đã tiêu mất rồi — đúng cảm giác bị lừa.
        //
        // 3 giây đứng hình, đếm 3-2-1, để nhìn lại xe mình đang ở đâu.
        this._state  = 'count';
        this._countT = 3.0;
        this._banner  = '';
        this._bannerT = 0;
        this._bannerLbl.setString('');
        this._tickCount(0);
    },

    /**
     * Một nhịp đếm ngược. Gọi cả lúc bắt đầu (dt = 0) để số 3 hiện ngay khung hình
     * đầu, không phải đợi hết nhịp update mới thấy.
     *
     * Số nảy theo phần lẻ của giây: to nhất lúc vừa đổi số rồi co dần. Đứng im một
     * cỡ thì ba giây ấy dài như treo máy, người chơi tưởng game đơ.
     */
    _tickCount: function (dt) {
        this._countT -= dt;
        if (this._countT <= 0) {
            this._cntLbl.setVisible(false);
            this._state = 'playing';
            this._showBanner('GO!');
            return;
        }

        var n    = Math.ceil(this._countT);        // 3, 2, 1
        var frac = n - this._countT;               // 0 -> 1 trong mỗi giây
        this._cntLbl.setVisible(true);
        this._cntLbl.setString('' + n);
        this._cntLbl.setScale(1.35 - 0.35 * Math.min(1, frac * 2.2));
    },

    _toGameOver: function () {
        this._state = 'over';
        TwoCarsSoundEngine.playGameOver();

        var isBest = this._score > this._best;
        if (isBest) {
            this._best = this._score;
            this._saveInt(TC_BEST_KEY, this._best);
            TwoCarsSoundEngine.playBest();
        }

        this._career.games++;
        this._career.picks += this._score;
        if (this._deathBy === 'CRASHED') this._career.crashes++;
        else                             this._career.misses++;
        this._saveCareer();

        // Quy điểm ra coin, gửi vào ví bền (tiêu ở sảnh mua skin).
        var earned = TCProfile.runCoins(this._score, isBest);
        TCProfile.addCoins(earned);

        var why = (this._deathBy === 'CRASHED')
            ? 'YOU HIT A BLOCK'
            : 'YOU MISSED A CIRCLE';
        this._showGameOver((isBest ? 'NEW BEST  ' : '') + this._score, why, earned);
        this._updateHUD();
    },

    // ── hiệu ứng ────────────────────────────────────────────────────

    _burst: function (x, y, color, n) {
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 90 + Math.random() * 170;
            this._parts.push({
                x: x, y: y,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 1, r: 2 + Math.random() * 3, c: color
            });
        }
    },

    _stepFx: function (dt) {
        for (var i = this._parts.length - 1; i >= 0; i--) {
            var p = this._parts[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.90;
            p.vy = p.vy * 0.90 - 260 * dt;
            p.life -= dt * 1.9;
            if (p.life <= 0) this._parts.splice(i, 1);
        }
        if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 2.4);
        if (this._flash > 0) this._flash = Math.max(0, this._flash - dt * 3.2);
        if (this._bannerT > 0) {
            this._bannerT -= dt;
            if (this._bannerT <= 0) this._bannerLbl.setString('');
        }
    },

    _showBanner: function (text) {
        this._banner  = text;
        this._bannerT = 1.0;
        this._bannerLbl.setString(text);
    },

    // ── vẽ ──────────────────────────────────────────────────────────

    _draw: function () {
        this._drawBg();

        var dn = this._playDn;
        dn.clear();

        // Rung màn lúc chết: dịch cả node chơi, HUD đứng yên.
        var sx = 0, sy = 0;
        if (this._shake > 0) {
            var m = this._shake * 13;
            sx = (Math.random() * 2 - 1) * m;
            sy = (Math.random() * 2 - 1) * m;
        }
        dn.setPosition(sx, sy);
        this._fxDn.setPosition(sx, sy);

        for (var i = 0; i < 2; i++) {
            var s = this._sides[i];

            for (var k = 0; k < s.objs.length; k++) {
                var o = s.objs[k];
                var x = this._laneX[s.lanes[o.lane]];
                if (o.kind === 'c') {
                    if (o.done && o.pop > 0) {
                        // Vòng tròn vừa ăn: phình ra và mờ đi trong ~0.25s.
                        var g = 1 - o.pop;
                        tcDrawRing(dn, x, o.y, TC_OBJ_R * (1 + g * 1.1),
                                   s.color, Math.round(o.pop * 200));
                    } else if (o.miss) {
                        // Vòng tròn đã lọt, đang rơi nốt xuống mép dưới. Quầng đỏ
                        // bao ngoài: người chơi phải thấy NGAY cái sắp giết mình,
                        // chứ không phải đoán ra sau khi màn hình đã nổ.
                        dn.drawDot(cc.p(x, o.y), TC_OBJ_R * 1.35,
                                   cc.color(255, 70, 60, 90));
                        tcDrawRing(dn, x, o.y, TC_OBJ_R, s.color, 190);
                    } else if (!o.done) {
                        tcDrawRing(dn, x, o.y, TC_OBJ_R, s.color);
                    }
                } else {
                    tcDrawBlock(dn, x, o.y, TC_OBJ_SQ, s.color);
                }
            }

            tcDrawTrail(dn, s.trail, s.x, this._carY, s.color);

            var tilt = (s.t < 1) ? (s.toX - s.fromX) / this._laneW : 0;
            tcDrawCar(dn, s.x, this._carY, s.color, tilt);
        }

        this._drawParts();
        this._drawFlash();
    },

    /**
     * Nền: một mặt đường chàm phẳng và ba vạch chia làn liền, đứng yên.
     *
     * Bản trước có vạch đứt trôi xuống để người chơi cảm được tốc độ. Bản gốc
     * không có, và bỏ đi vẫn không mất gì: bốn làn lúc nào cũng có vật rơi, chưa
     * bao giờ có khung hình nào đứng hình để mà phải hỏi "mình có đang chạy không".
     * Cái mốc ngang chỗ xe đứng cũng bỏ, cùng lý do — bản gốc không có.
     *
     * Vì nền giờ tĩnh hoàn toàn nên vẽ một lần lúc vào là đủ; hàm này vẫn giữ
     * nguyên chỗ cũ trong vòng vẽ để khỏi phải đi sửa chuỗi gọi, và nó rẻ.
     */
    _drawBg: function () {
        var dn = this._bgDn;
        dn.clear();
        dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H), TC_ROAD);

        var L = TC_LANE_LINE;
        for (var i = 1; i <= 3; i++) {
            // Vạch giữa đậm hơn hai vạch kia: nó chia phần việc của xe trái với
            // phần việc của xe phải, hai vạch còn lại chỉ chia làn trong cùng một bên.
            var a = (i === 2) ? 130 : 85;
            var x = this._laneW * i;
            dn.drawSolidRect(cc.p(x - 1.5, 0), cc.p(x + 1.5, this._H),
                             cc.color(L.r, L.g, L.b, a));
        }
    },

    _drawParts: function () {
        var dn = this._fxDn;
        dn.clear();
        for (var i = 0; i < this._parts.length; i++) {
            var p = this._parts[i];
            dn.drawDot(cc.p(p.x, p.y), p.r * p.life,
                       cc.color(p.c.r, p.c.g, p.c.b, Math.round(220 * p.life)));
        }
    },

    _drawFlash: function () {
        var dn = this._flashDn;
        dn.clear();
        if (this._flash <= 0) return;
        dn.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H),
                         cc.color(255, 255, 255, Math.round(this._flash * 130)));
    },

    // ── HUD ─────────────────────────────────────────────────────────

    _initHUD: function () {
        var H = this._H, W = this._W;

        // Điểm nằm góc phải trên như bản gốc. Giữa màn là chỗ vật thể rơi xuống,
        // đặt số to ở đó thì mỗi lần liếc điểm là một lần rời mắt khỏi làn.
        this._scoreLbl = new ccui.Text('0', TC_FONT_TITLE, 46);
        this._scoreLbl.setAnchorPoint(cc.p(1, 1));
        this._scoreLbl.setColor(TC_WHITE);
        this.addChild(this._scoreLbl, 50);

        // Nép trái, dưới nút BACK.
        this._infoLbl = new ccui.Text('', TC_FONT, 15);
        this._infoLbl.setAnchorPoint(cc.p(0, 1));
        this._infoLbl.setColor(cc.color(178, 184, 236));
        this.addChild(this._infoLbl, 50);

        this._layoutTopHud();

        this._bannerLbl = new ccui.Text('', TC_FONT_TITLE, 26);
        this._bannerLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._bannerLbl.setPosition(cc.p(W / 2, H * 0.62));
        this._bannerLbl.setColor(cc.color(255, 226, 120));
        this.addChild(this._bannerLbl, 50);

        // Số đếm ngược sau khi hồi sinh. Nằm ở lớp 80 — TRÊN cả bảng kết thúc và
        // trên vùng chơi, vì lúc nó hiện thì cả màn hình phải là nó.
        this._cntLbl = new ccui.Text('', TC_FONT_TITLE, 120);
        this._cntLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._cntLbl.setPosition(cc.p(W / 2, H * 0.5));
        this._cntLbl.setColor(cc.color(255, 240, 170));
        this._cntLbl.setVisible(false);
        this.addChild(this._cntLbl, 80);

        // ── Bảng giữa màn ────────────────────────────────────────────────
        // Nền của bảng kết thúc. Phải là DrawNode riêng chứ không vẽ vào _playDn:
        // _playDn bị rung lúc chết, mà bảng thì phải đứng yên để đọc được.
        this._ovDn = new cc.DrawNode();
        this.addChild(this._ovDn, 65);

        this._bigLbl = new ccui.Text('', TC_FONT_TITLE, 46);
        this._bigLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._bigLbl.setColor(TC_WHITE);
        this.addChild(this._bigLbl, 70);

        // Lý do thua. To hẳn (26) chứ không còn là dòng phụ 19: đây là câu trả lời
        // cho "vì sao tôi chết", và hai lý do của game này sửa NGƯỢC nhau — đọc
        // nhầm là tập sai suốt.
        this._whyLbl = new ccui.Text('', TC_FONT, 26);
        this._whyLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._whyLbl.setColor(cc.color(255, 236, 200));
        this.addChild(this._whyLbl, 70);

        this._coinLbl = new ccui.Text('', TC_FONT, 20);
        this._coinLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._coinLbl.setColor(cc.color(255, 214, 110));
        this.addChild(this._coinLbl, 70);

        // TAP TO RETRY đứng riêng, có nút riêng, nằm DƯỚI bảng. Trước nó bị nhét
        // chung một dòng với "+N COINS" ở cuối khối chữ, cỡ 19, đè lên đúng chỗ
        // vòng tròn và ô vuông vẫn đang nằm — vừa khó đọc vừa khó tin là bấm được.
        this._retryLbl = new ccui.Text('', TC_FONT_TITLE, 28);
        this._retryLbl.setAnchorPoint(cc.p(0.5, 0.5));
        this._retryLbl.setColor(TC_WHITE);
        this.addChild(this._retryLbl, 70);
    },

    _updateHUD: function () {
        this._scoreLbl.setString('' + this._score);
        this._infoLbl.setString('BEST ' + this._best + '   SPEED ' + (this._level + 1));
    },

    /** Dọn sạch bảng giữa màn (vào ván mới, hoặc bắt đầu chơi). */
    _clearOverlay: function () {
        this._ovDn.clear();
        this._bigLbl.setString('');
        this._whyLbl.setString('');
        this._coinLbl.setString('');
        this._retryLbl.stopAllActions();
        this._retryLbl.setOpacity(255);
        this._retryLbl.setString('');
    },

    /** Màn chờ trước ván: tên game + lời mời chạm. Không cần nền, chưa có gì để đè. */
    _showReady: function () {
        this._clearOverlay();
        var W = this._W, H = this._H;
        this._bigLbl.setString('TWO CARS');
        this._bigLbl.setPosition(cc.p(W / 2, H * 0.56));
        this._retryLbl.setString('TAP TO START');
        this._retryLbl.setPosition(cc.p(W / 2, H * 0.46));
        this._pulse(this._retryLbl);
    },

    /**
     * BẢNG KẾT THÚC.
     *
     * Có NỀN ĐẶC, không phải chữ trần. Chữ trần rơi trúng vòng tròn và ô vuông
     * đang đứng đầy màn — chúng cùng cỡ, cùng độ tương phản với chữ, nên câu quan
     * trọng nhất của ván lại là câu khó đọc nhất.
     *
     * Bảng ghim ở 0.60H và nút retry nằm dưới nó, đáy nút vào khoảng 0.39H — vẫn
     * còn cách hai chiếc xe (0.17H) một quãng rộng, nên không nuốt mất hình xe.
     */
    _showGameOver: function (big, why, earned) {
        this._clearOverlay();
        var W = this._W, H = this._H, cx = W / 2;

        var pw = Math.min(W - 44, 420), ph = 196;
        var cy = H * 0.60;
        var dn = this._ovDn;

        tcRoundRect(dn, cx, cy - 5, pw, ph, 22, cc.color(10, 13, 38, 190));
        tcRoundRect(dn, cx, cy,     pw, ph, 22, cc.color(20, 26, 62, 248),
                    2, cc.color(150, 172, 235, 210));

        // Vạch ngăn giữa điểm và lý do: hai thứ đọc theo hai nhịp khác nhau.
        dn.drawSolidRect(cc.p(cx - pw / 2 + 26, cy + 18),
                         cc.p(cx + pw / 2 - 26, cy + 19.5),
                         cc.color(120, 140, 210, 130));

        this._bigLbl.setString(big);
        this._bigLbl.setPosition(cc.p(cx, cy + ph / 2 - 46));
        this._whyLbl.setString(why);
        this._whyLbl.setPosition(cc.p(cx, cy - 14));
        this._coinLbl.setString('+' + earned + ' COINS');
        this._coinLbl.setPosition(cc.p(cx, cy - 56));

        // Nút retry: cùng công thức ba lớp của xe/vòng tròn/ô vuông nên nó trông
        // là một mảnh của game này chứ không phải một nút mượn từ app khác.
        var rw = Math.min(pw * 0.82, 320), rh = 64;
        var ry = cy - ph / 2 - 26 - rh / 2;
        var g  = cc.color(46, 186, 118);
        tcRoundRect(dn, cx, ry - 4, rw, rh, 20, cc.color(10, 13, 38, 170));
        tcRoundRect(dn, cx, ry, rw,      rh,      20, g);
        tcRoundRect(dn, cx, ry, rw -  7, rh -  7, 17, TC_WHITE);
        tcRoundRect(dn, cx, ry, rw - 18, rh - 18, 12, g);
        this._retryLbl.setString('TAP TO RETRY');
        this._retryLbl.setPosition(cc.p(cx, ry));
        this._pulse(this._retryLbl);
    },

    /** Nhấp nháy chậm — dấu hiệu "chạm được", không phải cảnh báo. */
    _pulse: function (node) {
        node.stopAllActions();
        node.setOpacity(255);
        node.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.55, 120), cc.fadeTo(0.55, 255))));
    },

    // ── lưu trữ ─────────────────────────────────────────────────────

    _loadInt: function (key, dflt) {
        try {
            var raw = cc.sys.localStorage.getItem(key);
            var n = parseInt(raw, 10);
            return isNaN(n) ? dflt : n;
        } catch (e) { return dflt; }
    },

    _saveInt: function (key, v) {
        try { cc.sys.localStorage.setItem(key, '' + v); } catch (e) {}
    },

    _loadCareer: function () {
        var c = { games: 0, picks: 0, crashes: 0, misses: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(TC_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (e) {}
        return c;
    },

    _saveCareer: function () {
        try {
            cc.sys.localStorage.setItem(TC_CAREER_KEY, JSON.stringify(this._career));
        } catch (e) {}
    },

    /* ------------------------------------------------------------------- *
     * BANNER Ở MÉP TRÊN
     *
     * Two Cars chia màn làm hai nửa trái/phải, chạm nửa nào thì xe bên đó đổi
     * làn — tức là VÙNG CHẠM PHỦ TOÀN BỘ MÀN HÌNH. Đây đúng là ca mà chú thích ở
     * CasualAds cảnh báo: banner neo dưới sẽ hứng những cú chạm lẽ ra là chạm để
     * đổi làn, mà ngón tay người chơi thì nằm sẵn ở nửa dưới suốt ván. Một cú
     * click banner do chạm nhầm còn tệ hơn không có banner.
     *
     * Neo trên thì vật thể rơi từ trên xuống sẽ đi vào từ dưới dải banner. Chấp
     * nhận được: người chơi đọc làn ở khoảng giữa màn chứ không ở sát mép trên,
     * và bù lại không mất một cú chạm nào.
     * ------------------------------------------------------------------- */
    _layoutTopHud: function () {
        var W = this._W, H = this._H, b = this._bannerH || 0;
        if (this._scoreLbl) this._scoreLbl.setPosition(cc.p(W - 18, H - 16 - b));
        if (this._infoLbl)  this._infoLbl.setPosition(cc.p(10, H - 52 - b));
        // Nút "< BACK" ngồi ở góc trên TRÁI, cùng dải với banner. Nó không phải
        // node của layer này nên không dời bằng setPosition được — phải đi qua tay
        // nắm _addBackButton trả về, vì chỉ tay nắm đó mới dời được cả ô chạm.
        if (this._backBtn) this._backBtn.setTopInset(b);
    },

    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'TwoCars', function (h) {
            // Chốt "đổi thì mới xếp lại": hàm này còn được gọi mỗi vòng làm mới
            // banner, phần lớn là cùng một chiều cao.
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._layoutTopHud();
        });
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        TwoCarsSoundEngine.stopAll();
        this._super();
    }
});
