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
 *
 * 5. Reskin 31/10/2026 (anh duyệt mockup): đường là ẢNH cuộn theo tốc độ rơi (TC_ROAD_ART), xe / vật ăn / vật né là
 *    sprite của chủ đề đang chọn (BEACH / NEON / SPACE / CANDY), HUD + popup khoác khung Beach. Không còn DrawNode
 *    vẽ lại mỗi khung hình (rác native mỗi khung = SIGSEGV trên arm64): mỗi vật có sprite riêng, dời vị trí là xong.
 */

var TwoCarsGameLayer = cc.Layer.extend({

    ctor: function () { this._super(); this.init(); return true; },

    init: function () {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._uiFont = TC_FONT;

        // Chiều cao dải banner ở mép trên, đơn vị thiết kế. Phải có sẵn trước
        // _initHUD vì HUD đặt vị trí theo nó ngay từ khung hình đầu.
        this._bannerH = 0;
        // Tai thỏ / Dynamic Island (iOS dọc, đơn vị thiết kế; Android / portal cũ = 0): cụm HUD trên (BACK, điểm,
        // BEST / SPEED) neo dưới max(banner trên, st) — banner neo trên iOS báo chiều cao ĐÃ gồm vùng an toàn (AdsIOS). Đường + vật rơi + bảng giữa màn giữ cả màn.
        this._st = (typeof GameUtils !== 'undefined' && GameUtils.safeTopDesign) ? GameUtils.safeTopDesign() : 0;
        if (!(this._st > 0)) this._st = 0;

        this._theme = tcThemeUse(TCProfile.theme());
        this._fx = TC_THEME_FX[this._theme];

        // Bốn tâm làn, trái sang phải, đo trên ảnh đường của chủ đề (mặt đường là khúc giữa, hai bên là lề cát /
        // neon / thiên thạch). Đường phân giới trái/phải là vạch giữa.
        var ra = TC_ROAD_ART[this._theme], rk = this._W / 500;
        this._laneW = (ra.r - ra.l) / 4 * rk;
        this._laneX = [];
        for (var i = 0; i < 4; i++) this._laneX.push(ra.l * rk + this._laneW * (i + 0.5));
        this._carY = this._H * TC_CAR_Y_FRAC;

        this._scroll = 0;
        this._clock  = 0;
        this._buildRoad();

        // _play bị rung lúc chết nên là node riêng, không dùng chung với HUD. Trong nó: vật thể < bóng mờ xe < xe <
        // hạt bắn.
        this._play = new cc.Node();
        this.addChild(this._play, 0);
        this._objLayer = new cc.Node();
        this._play.addChild(this._objLayer, 1);
        this._carSp = [];
        this._ghosts = [];
        for (var c = 0; c < 2; c++) {
            var g = [];
            for (var j = 0; j < 3; j++) {
                var gs = tcObjSp(c === 0 ? 'car_l' : 'car_r');
                gs.setVisible(false);
                this._play.addChild(gs, 2);
                g.push(gs);
            }
            this._ghosts.push(g);
            var cs = tcObjSp(c === 0 ? 'car_l' : 'car_r');
            this._play.addChild(cs, 3);
            this._carSp.push(cs);
        }
        this._fxLayer = new cc.Node();
        this._play.addChild(this._fxLayer, 4);
        this._parts = [];

        this._flashL = new cc.LayerColor(cc.color(255, 255, 255), this._W, this._H);
        this._flashL.setOpacity(0);
        this.addChild(this._flashL, 60);

        TwoCarsSoundEngine.init();
        TwoCarsSoundEngine.music('play');

        this._best   = this._loadInt(TC_BEST_KEY, 0);
        this._career = this._loadCareer();

        this._initHUD();
        this._initInput();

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
        TwoCarsSoundEngine.playClick();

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
        this._shake   = 0;
        this._flash   = 0;
        this._deathBy = '';
        this._banner  = '';
        this._bannerT = 0;
        // Guard `if`: _reset còn chạy từ ctor, lúc đó HUD chưa dựng nên nhãn này
        // chưa tồn tại.
        if (this._cntLbl) this._cntLbl.setVisible(false);
        if (this._bannerLbl) this._bannerLbl.setString('');

        // Sprite của ván trước (vật thể còn trên đường, hạt bắn dở) dọn sạch.
        this._objLayer.removeAllChildren();
        this._fxLayer.removeAllChildren();
        this._parts = [];

        // Hai bên: 0 = trái, 1 = phải. Xe bắt đầu ở làn TRONG của mỗi bên — đối
        // xứng, và là chỗ mắt đang nhìn sẵn.
        this._sides = [
            this._makeSide(0, [0, 1], 1),
            this._makeSide(1, [2, 3], 0)
        ];

        this._updateHUD();
        this._showReady();
        this._sync();
    },

    _makeSide: function (idx, lanes, startLane) {
        return {
            idx:   idx,
            lanes: lanes,
            lane:  startLane,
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
     * Một chạm = một lần đổi làn cho ĐÚNG một bên, chọn theo nửa màn hình (trừ chạm trúng nút BACK).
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
                // Nút BACK góc trên trái bắt TRƯỚC mọi thứ, ở mọi trạng thái: về SẢNH Two Cars, không hỏi "LEAVE
                // GAME?" — nút này chỉ lùi một nấc về sảnh của chính game, không mất điểm cao, không mất coin.
                var br = self._backRect;
                for (var b = 0; br && b < touches.length; b++) {
                    var bp = touches[b].getLocation();
                    if (bp.x >= br.x && bp.x <= br.x + br.w && bp.y >= br.y && bp.y <= br.y + br.h) {
                        self._toLobby();
                        return;
                    }
                }
                if (self._state === 'ready') { self._start(); return; }
                // 'over' -> KHÔNG _reset() thẳng nữa (#442): xin quảng cáo chèn
                // trước, ván mới dựng trong callback. Xem _replayFromOverlay.
                if (self._state === 'over')  { self._replayFromOverlay(); return; }
                // 'waitad' (đang chờ quảng cáo) rơi vào `return` ngay dưới, nên bảng
                // kết thúc đứng yên và cú chạm thứ hai không dựng thêm một ván nữa.
                if (self._state !== 'playing') return;

                for (var i = 0; i < touches.length; i++) {
                    var l = touches[i].getLocation();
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
            s.objs.push(this._makeObj(i, s.lane, 'c', top));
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
            s.objs.push(this._makeObj(i, lane,     'c', top));
            s.objs.push(this._makeObj(i, 1 - lane, 's', top));
        } else if (r < pairChance + (1 - pairChance) * circleShare) {
            s.objs.push(this._makeObj(i, lane, 'c', top));
        } else {
            s.objs.push(this._makeObj(i, lane, 's', top));
        }
        s.lastY = top;
    },

    // `miss` chỉ dành cho vật ăn: đã đi qua tầm xe mà không ai ăn, đang rơi nốt
    // quãng còn lại xuống mép dưới — chạm mép là hết ván (xem _stepPlay).
    // Mỗi vật một sprite riêng, gắn ngay vào lớp vật thể; gỡ lúc vật rơi khỏi mép dưới.
    _makeObj: function (side, lane, kind, y) {
        var sp = tcObjSp((kind === 'c' ? 'coin_' : 'box_') + (side === 0 ? 'l' : 'r'));
        sp.setPosition(this._laneX[this._sides[side].lanes[lane]], y);
        this._objLayer.addChild(sp);
        return { lane: lane, kind: kind, y: y, done: false, miss: false, pop: 0, sp: sp };
    },

    // ── vòng lặp ────────────────────────────────────────────────────

    update: function (dt) {
        // dt kẹp trần: máy tụt frame hoặc app vừa quay lại từ nền có thể trả về
        // dt cả giây, đủ để vật thể nhảy qua hết dải va chạm mà không ai chạm ai.
        if (dt > 0.05) dt = 0.05;

        this._clock += dt;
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

        this._sync();
    },

    _stepPlay: function (dt) {
        this._runT += dt;
        var move = this._speed * dt;
        this._scroll += move;   // đường cuộn đúng tốc độ vật rơi (_placeRoad)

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
                    var hh = (o.kind === 'c') ? TC_HIT_H_C : TC_HIT_H;
                    var inBand = (o.y <= this._carY + hh &&
                                  o.y >= this._carY - hh);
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
                    } else if (o.y < this._carY - hh) {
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

                if (o.y < -TC_OBJ_SQ) { o.sp.removeFromParent(); s.objs.splice(k, 1); }
            }
        }
    },

    _collect: function (i, o) {
        var s = this._sides[i];
        this._score++;
        TwoCarsSoundEngine.playPickup(this._chain);
        this._chain++;
        o.pop = 1;

        this._burst(s.x, o.y, i === 0 ? 'coin_l' : 'coin_r', 10);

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
        this._burst(this._sides[0].x, this._carY, 'box_l', 8);
        this._burst(this._sides[1].x, this._carY, 'box_r', 8);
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
            tcRevivePopup(this,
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
                if (s.objs[k].y < this._carY + TC_REVIVE_CLEAR) {
                    s.objs[k].sp.removeFromParent();
                    s.objs.splice(k, 1);
                }
            }
        }

        this._chain = 0;
        this._shake = 0;
        this._flash = 0;
        this._fxLayer.removeAllChildren();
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

        // Quy điểm ra coin, gửi vào ví bền (tiêu ở sảnh mua chủ đề).
        var earned = TCProfile.runCoins(this._score, isBest);
        TCProfile.addCoins(earned);

        var why = (this._deathBy === 'CRASHED')
            ? 'YOU HIT A BLOCK'
            : 'YOU MISSED A CIRCLE';
        this._showGameOver(isBest, this._score, why, earned);
        this._updateHUD();
    },

    // ── hiệu ứng ────────────────────────────────────────────────────

    /**
     * Hạt bắn: n mảnh nhỏ của chính vật vừa ăn / vật né của bên đó (vỏ sò, cục neon, quả cầu, kẹo). Mỗi hạt một
     * sprite, sống ~0,5 giây rồi gỡ — không vẽ lại DrawNode mỗi khung.
     */
    _burst: function (x, y, frame, n) {
        for (var i = 0; i < n; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = 90 + Math.random() * 170;
            var sp = tcObjSp(frame);
            var s = (0.15 + Math.random() * 0.14) / TC_ART_SC;
            sp.setScale(s);
            sp.setRotation(Math.random() * 360);
            sp.setPosition(x, y);
            this._fxLayer.addChild(sp);
            this._parts.push({
                sp: sp, x: x, y: y, s: s,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                vr: (Math.random() * 2 - 1) * 540, life: 1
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
            if (p.life <= 0) {
                p.sp.removeFromParent();
                this._parts.splice(i, 1);
                continue;
            }
            p.sp.setPosition(p.x, p.y);
            p.sp.setScale(p.s * (0.5 + 0.5 * p.life));
            p.sp.setRotation(p.sp.getRotation() + p.vr * dt);
            p.sp.setOpacity(Math.round(235 * p.life));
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

    // ── đường cuộn ──────────────────────────────────────────────────

    /**
     * Đường: ảnh của chủ đề (864 px rộng = cả bề ngang màn), xếp chồng đủ phủ màn + 1 khúc, cuộn xuống ĐÚNG tốc độ
     * vật rơi — vật nằm yên trên mặt đường, xe mới là cái đang chạy. Ảnh nối liền trên-dưới (tools/tc_art.py
     * seamless); hai khúc chồng nhau 1 đv để giấu vệt lọc texture ở mép.
     */
    _buildRoad: function () {
        var file = tcRoadFile(this._theme);
        var first = new cc.Sprite(file), cs = first.getContentSize();
        var sc = cs.width > 0 ? this._W / cs.width : 1 / TC_ROAD_K;
        this._roadH = (cs.height > 0 ? cs.height * sc : TC_ROAD_ART[this._theme].h) - 1;
        var n = Math.ceil(this._H / this._roadH) + 1;
        this._roadTiles = [];
        for (var i = 0; i < n; i++) {
            var sp = i === 0 ? first : new cc.Sprite(file);
            sp.setAnchorPoint(cc.p(0, 0));
            sp.setScale(sc);
            this.addChild(sp, -20);
            this._roadTiles.push(sp);
        }
        this._placeRoad();
    },

    _placeRoad: function () {
        var off = this._scroll % this._roadH;
        for (var i = 0; i < this._roadTiles.length; i++) {
            this._roadTiles[i].setPosition(0, i * this._roadH - off);
        }
    },

    // ── đồng bộ sprite theo trạng thái ──────────────────────────────

    _sync: function () {
        this._placeRoad();

        // Rung màn lúc chết: dịch cả node chơi, đường + HUD đứng yên.
        var sx = 0, sy = 0;
        if (this._shake > 0) {
            var m = this._shake * 13;
            sx = (Math.random() * 2 - 1) * m;
            sy = (Math.random() * 2 - 1) * m;
        }
        this._play.setPosition(sx, sy);

        var base = 1 / TC_ART_SC;
        for (var i = 0; i < 2; i++) {
            var s = this._sides[i];

            for (var k = 0; k < s.objs.length; k++) {
                var o = s.objs[k], sp = o.sp;
                sp.setPosition(this._laneX[s.lanes[o.lane]], o.y);
                if (o.kind !== 'c') continue;
                if (o.done) {
                    // Vật vừa ăn: phình ra và mờ đi trong ~0,25 s rồi ẩn.
                    if (o.pop > 0) {
                        sp.setScale(base * (1 + (1 - o.pop) * 1.1));
                        sp.setOpacity(Math.round(o.pop * 200));
                    } else {
                        sp.setVisible(false);
                    }
                } else if (o.miss) {
                    // Vật ăn đã lọt, đang rơi nốt xuống mép dưới: nhuộm đỏ + đập nhịp. Người chơi phải thấy NGAY cái
                    // sắp giết mình, chứ không phải đoán ra sau khi màn hình đã nổ.
                    var w = 0.5 + 0.5 * Math.sin(this._clock * 18);
                    sp.setColor(cc.color(255, Math.round(90 + 70 * w), Math.round(80 + 60 * w)));
                    sp.setScale(base * (1.06 + 0.1 * w));
                }
            }

            // Xe nghiêng theo cú trượt: lên rồi về thẳng (sin), không giữ nghiêng suốt cú trượt như bản cũ.
            var rot = 0;
            if (s.t < 1) rot = (s.toX - s.fromX) / this._laneW * Math.sin(Math.PI * s.t) * 12;
            var car = this._carSp[i];
            car.setPosition(s.x, this._carY);
            car.setRotation(rot);

            // Bóng mờ: 3 vị trí cũ của xe (vệt đuôi lúc đổi làn); đứng yên thì ẩn.
            var gs = this._ghosts[i];
            for (var j = 0; j < 3; j++) {
                var tx = s.trail[(j + 1) * 2];
                if (tx === undefined || Math.abs(tx - s.x) < 2) { gs[j].setVisible(false); continue; }
                gs[j].setVisible(true);
                gs[j].setPosition(tx, this._carY);
                gs[j].setRotation(rot);
                gs[j].setOpacity([95, 60, 30][j]);
            }
        }

        this._flashL.setOpacity(Math.round(this._flash * 130));
    },

    // ── HUD ─────────────────────────────────────────────────────────

    _initHUD: function () {
        var H = this._H, W = this._W;

        // Nút BACK: viên thuốc đen của mockup. Không dùng _addBackButton chung (chỉ vẽ được hộp phẳng); chạm bắt
        // ngay trong onTouchesBegan, trước mọi việc khác.
        this._backSp = tcSpH('backpill', 36);
        this.addChild(this._backSp, 50);

        // Điểm nằm góc phải trên như bản gốc. Giữa màn là chỗ vật thể rơi xuống,
        // đặt số to ở đó thì mỗi lần liếc điểm là một lần rời mắt khỏi làn.
        this._scoreLbl = tcTxt('0', 56, TC_INK, 4, TC_OUT);
        this._scoreLbl.setAnchorPoint(cc.p(1, 0.5));
        this.addChild(this._scoreLbl, 50);

        // Nép trái, dưới nút BACK.
        this._infoLbl = tcTxt('', 17, TC_INK, 2, TC_OUT);
        this._infoLbl.setAnchorPoint(cc.p(0, 0.5));
        this.addChild(this._infoLbl, 50);

        this._layoutTopHud();

        this._bannerLbl = tcTxt('', 38, TC_GOLD, 3, TC_OUT);
        this._bannerLbl.setPosition(cc.p(W / 2, H * 0.62));
        this.addChild(this._bannerLbl, 50);

        // Số đếm ngược sau khi hồi sinh. Nằm ở lớp 80 — TRÊN cả bảng kết thúc và
        // trên vùng chơi, vì lúc nó hiện thì cả màn hình phải là nó.
        this._cntLbl = tcTxt('', 120, [255, 240, 170], 6, TC_OUT);
        this._cntLbl.setPosition(cc.p(W / 2, H * 0.5));
        this._cntLbl.setVisible(false);
        this.addChild(this._cntLbl, 80);

        // Bảng giữa màn (chờ / kết thúc). Node riêng, không nằm trong _play: _play rung lúc chết, bảng phải đứng
        // yên để đọc được.
        this._ov = new cc.Node();
        this.addChild(this._ov, 65);
    },

    _updateHUD: function () {
        this._scoreLbl.setString('' + this._score);
        this._infoLbl.setString('BEST ' + this._best + '   SPEED ' + (this._level + 1));
    },

    /** Dọn sạch bảng giữa màn (vào ván mới, hoặc bắt đầu chơi). */
    _clearOverlay: function () {
        this._ov.removeAllChildren();
    },

    /**
     * Biển tên TWO CARS + vương miện / BEST trên tấm ván dưới (tấm ván để trống sẵn trong ảnh). Cả cụm là một node tâm
     * (x, y) — this._logoHold — để rơi vào cùng nhau (hoạt cảnh 05/11).
     */
    _logo: function (x, y, w) {
        var hold = new cc.Node();
        hold.setPosition(x, y);
        this._ov.addChild(hold, 0);
        this._logoHold = hold;
        var logo = tcSpW('logo', w);
        hold.addChild(logo, 0);
        var lh = logo.getContentSize().height * logo.getScale();
        var by = -lh * 0.303, str = 'BEST ' + this._best;
        var sz = Math.round(22 * w / 385);
        var tw = str.length * sz * 0.5, cw = 26 * w / 385;
        var crown = tcSpH('crown', 20 * w / 385);
        crown.setPosition(-(tw + cw) / 2 + cw / 2 - 2, by + 1);
        hold.addChild(crown, 1);
        var t = tcTxt(str, sz, TC_INK, 2, TC_OUT);
        t.setAnchorPoint(cc.p(0, 0.5));
        t.setPosition(-(tw + cw) / 2 + cw + 2, by);
        hold.addChild(t, 1);
        return lh;
    },

    /**
     * Màn chờ trước ván: biển tên + nút mời chạm phập phồng. Hoạt cảnh (TC_FX): biển tên rơi xuống kéo bóng mờ, phanh
     * nảy; nút TAP TO START bung rồi mới phập phồng. Chạm bắt đầu ván được ngay (không chờ hoạt cảnh).
     */
    _showReady: function () {
        this._clearOverlay();
        var W = this._W, H = this._H, F = TC_FX;
        var lw = Math.min(360, W - 60);
        var lh = this._logo(W / 2, H * 0.6, lw);
        var hold = new cc.Node();
        hold.setPosition(W / 2, H * 0.6 - lh / 2 - 62);
        hold.addChild(tcNine('btn_g', 262, 60), 0);
        var t = tcTxt('TAP TO START', 26, TC_INK, 2, TC_OUT_G);
        t.setPosition(0, 2);
        hold.addChild(t, 1);
        this._ov.addChild(hold, 2);

        var lg = this._logoHold, dy = F.logoDy * 0.7;
        tcFxGhosts(this._ov, -1, function () { return tcSpW('logo', lw); }, W / 2, H * 0.6 + dy, W / 2, H * 0.6, 0,
                   F.logoDur);
        tcFxSlide(lg, 0, 0, dy, F.logoDur);
        var at = F.bestAt - 0.06;
        tcFxPop(hold, at, F.popFrom, F.pop);
        tcFxLater(hold, at + F.pop + 0.02, function () {
            hold.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, 1.06), cc.scaleTo(0.55, 1))));
        });
    },

    /**
     * BẢNG KẾT THÚC — khung cát của mockup NEW BEST: điểm, vạch gỗ, lý do thua, coin kiếm được; nút TAP TO RETRY
     * nằm riêng DƯỚI bảng. Bảng ghim ở 0.585H, đáy nút vào khoảng 0.37H — còn cách hai chiếc xe (0.17H) một quãng
     * rộng, nên không nuốt mất hình xe.
     *
     * Lý do thua to (21) chứ không là dòng phụ: hai lý do của game này sửa NGƯỢC nhau (một cái phải tránh, một
     * cái phải lao vào) — đọc nhầm là tập sai suốt.
     *
     * Hoạt cảnh (TC_FX, anh 05/11): khung + chữ + nút là con của MỘT khối (tâm khung) bung 0,55 -> 1; rồi dòng điểm
     * bung + đếm lên, vạch gỗ kéo ra từ giữa, lý do thua bung, dòng coin bung + đếm lên (đồng coin lật mãi), nút RETRY
     * bung rồi phập phồng. NEW BEST thì thêm hạt chủ đề toé ra từ dòng điểm + lấp lánh hai bên. Không có lớp tối (bảng
     * đứng trên mặt đường như mockup). Chạm thử lại vẫn nhận ngay như cũ.
     */
    _showGameOver: function (isBest, score, why, earned) {
        this._clearOverlay();
        var W = this._W, H = this._H, cx = W / 2, F = TC_FX;
        var k = Math.min(1, (W - 24) / 450);
        var pw = 441 * k, ph = 236 * k, cy = H * 0.585;

        var body = new cc.Node();
        body.setPosition(cx, cy);
        this._ov.addChild(body, 0);

        var panel = tcNine('panel', pw, ph);
        body.addChild(panel, 0);

        var pre = isBest ? 'NEW BEST  ' : 'SCORE  ', big = pre + score;
        var bl = tcTxt(big, tcFitSize(big, pw - 90 * k, 42, 22), TC_PANEL, 0);
        bl.setPosition(0, 60 * k);
        body.addChild(bl, 1);

        var dv = tcSpW('divider', 300 * k);
        dv.setPosition(0, 22 * k);
        body.addChild(dv, 1);

        var wl = tcTxt(why, tcFitSize(why, pw - 80 * k, 22, 14), TC_PANEL, 0);
        wl.setPosition(0, -8 * k);
        body.addChild(wl, 1);

        // Coin + chữ thành một cụm canh giữa. Bề ngang chữ ƯỚC theo số ký tự (Lilita ~0,5 cỡ chữ): font tải từ CDN,
        // lần dựng đầu đo chưa chắc có số.
        var cs = '+' + earned + ' COINS', csz = 21;
        var tw = cs.length * csz * 0.5, iw = 30 * k, gx = -(tw + iw + 6) / 2;
        var coin = tcSpH('coin', iw);
        coin.setPosition(gx + iw / 2, -54 * k);
        body.addChild(coin, 1);
        var cl = tcTxt(cs, csz, TC_PANEL, 0);
        cl.setAnchorPoint(cc.p(0, 0.5));
        cl.setPosition(gx + iw + 6, -54 * k);
        body.addChild(cl, 1);

        var rh = 66 * k, hold = new cc.Node();
        hold.setPosition(0, -ph / 2 - 24 * k - rh / 2);
        hold.addChild(tcNine('btn_retry', 290 * k, rh), 0);
        var rl = tcTxt('TAP TO RETRY', Math.round(26 * k), TC_INK, 2, TC_OUT_G);
        rl.setPosition(0, 2);
        hold.addChild(rl, 1);
        body.addChild(hold, 2);

        // ── hoạt cảnh ──
        body.setScale(F.openFrom);
        body.runAction(cc.scaleTo(F.open, 1).easing(cc.easeBackOut()));
        var at = F.itemAt;
        tcFxPop(bl, at, 0.5, F.pop);
        tcFxCount(bl, 0, score, at, F.countDur, function (v) { return pre + v; });
        var dsx = dv.getScaleX(), dsy = dv.getScaleY();
        dv.setScale(dsx * 0.02, dsy);
        dv.runAction(cc.sequence(cc.delayTime(at + 0.08), cc.scaleTo(0.28, dsx, dsy).easing(cc.easeOut(2.5))));
        tcFxPop(wl, at + 0.16, 0.5, F.pop);
        var ck = coin.getScale();                             // cỡ cuối — đọc TRƯỚC khi tcFxPop thu nhỏ
        tcFxPop(coin, at + 0.26, 0.2, F.pop);
        tcFxPop(cl, at + 0.3, 0.5, F.pop);
        tcFxCount(cl, 0, earned, at + 0.3, F.countDur, function (v) { return '+' + v + ' COINS'; });
        tcFxLater(coin, at + 0.26 + F.pop + 0.1, function () {
            coin.runAction(cc.repeatForever(cc.sequence(cc.delayTime(F.spin - 0.3),
                cc.scaleTo(0.15, ck * 0.08, ck).easing(cc.easeSineIn()),
                cc.scaleTo(0.15, ck, ck).easing(cc.easeSineOut()))));
        });
        var hAt = at + 0.42;
        tcFxPop(hold, hAt, F.popFrom, F.pop);
        tcFxLater(hold, hAt + F.pop + 0.02, function () {
            hold.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.55, 1.06), cc.scaleTo(0.55, 1))));
        });
        if (isBest) {
            tcFxLater(bl, at + 0.08, function () { tcFxBurst(body, 3, 0, 60 * k, 14, 150 * k, 0.55); });
            tcFxTwinkle(body, 3, -pw * 0.4, 66 * k, 0.45, at + 0.3, 0);
            tcFxTwinkle(body, 3, pw * 0.4, 54 * k, 0.45, at + 1.1, 1);
        }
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
        var W = this._W, H = this._H, b = Math.max(this._bannerH || 0, this._st || 0);   // banner neo trên iOS đã gồm vùng an toàn
        // Toạ độ đo trên mockup bàn chơi (500 x 889): BACK tâm (80, H-33), dòng BEST/SPEED mép trái 52 ở H-65, điểm
        // mép phải W-37 ở H-39. Banner neo TRÊN đẩy cả cụm xuống — ô chạm BACK đi theo (_backRect), không thì hình
        // nút nằm dưới banner mà ô chạm vẫn ở chỗ cũ: người chơi không thoát được, app ăn một lượt click rác.
        if (this._backSp) {
            this._backSp.setPosition(cc.p(80, H - 33 - b));
            this._backRect = { x: 80 - 62, y: H - 33 - b - 30, w: 124, h: 60 };
        }
        if (this._scoreLbl) this._scoreLbl.setPosition(cc.p(W - 37, H - 39 - b));
        if (this._infoLbl)  this._infoLbl.setPosition(cc.p(52, H - 65 - b));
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
        // chỉ tiếng: về sảnh thì nhạc đổi bài ở sảnh; rời hẳn Two Cars thì TwoCarsGameScene.onExit tắt nhạc
        TwoCarsSoundEngine.stopEffects();
        this._super();
    }
});
