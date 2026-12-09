// FILE: src/jsGames/SandHaul/SHBoard.js
/**
 * Màn chơi Sky Sand: Airport Jam theo mockup v4 anh duyệt (ss_play_v4_l12 / l48), art thật của agent art (12/11), từ
 * trên xuống: HUD (nút back, LEVEL N + thanh tiến độ, ví xu) -> billboard 2:1 chứa tranh cát (SHCanvas, W x H đọc từ gói
 * màn, vẽ DƯỚI khung) -> đường lăn oval (track_loop: làn trên hút cát trái -> phải, nhánh đường băng rẽ lên ~45 độ trước
 * cua phải, làn dưới là đường về; 5 đèn chỗ đầu trái) -> sân đỗ (viền vàng + nón trên nền, 20-75 máy bay) -> 3 nút đạo
 * cụ. Hình + vị trí qua SHArt (một file đổi art), luật trong SHSim (profile 'live'). Popup qua SHPopups; chạm đi qua MỘT
 * listener và popup trên cùng nhận trước.
 *
 * Hình học logic (tranh, làn, bãi) ĐO TỪ ART cho đúng chiều cao máy (_geom) rồi truyền SHSim.create (layoutPatch) ->
 * logic và hình cùng một hình học. Máy cao hơn 1920: sân đỗ dài ra (dải nền D lặp). Máy thấp hơn 1920: billboard co
 * trước (SHArt.grow), không co sân đỗ.
 * Toạ độ: stage scale K = min(rộng / 1080, (cao - bd) / 1800); HH = (cao màn - bd) / K (>= 1800); máy hẹp hơn thì stage nằm
 * giữa ngang (SX). Logic (SHSim) dùng y XUỐNG cùng khung: stageY = HH - y.
 * Banner đáy (anh 14/11 "thêm banner bên dưới bàn chơi, điều chỉnh linh hoạt UI"): bd = SHAds.bannerReserve() + khe, đơn vị
 * màn — cả bàn chơi dựng như trên một màn thấp hơn bd rồi đặt stage cao bd (sân đỗ ngắn lại, mọi thứ dồn lên, máy bay
 * co theo sân như máy thấp). Banner về giữa ván cao hơn chỗ đã chừa (máy không đọc được DPI, cấu hình về muộn): cả stage
 * thu đều neo mép trên trong BANNER_T giây (_bs < 1) — logic không đổi, chạm / xu bay đổi toạ độ qua _ox / _oy / _ks.
 * Banner tắt / không có quảng cáo: dải dưới là nền nhựa nối dài (không đổi bố cục giữa ván). Màn hướng dẫn: không banner.
 * Máy bay: sân đỗ = khung apron9_<s|m|l>_<u|d|r|ur|dr>_<màu> (MỘT camera, khung gần nhất 8 hướng, trái = lật, không
 * xoay) + mũi tên arrow9 xoay theo hướng; rời bãi rẽ thì đổi khung theo hướng chạy. Đường lăn = khung
 * nghiêng có thùng taxi_* + đống cát (grain_heap tô màu, cao theo %) + viên % (trắng / vàng khi đầy).
 * Tick logic cố định 1/60 s, mỗi khung chạy bù tối đa cfg.max_ticks_per_frame tick (phần dư bỏ -> không xoáy ốc).
 */
var SH_CHEAT_BOT = false;       // true: bot tự chơi từ đầu màn (chỉ để xem trên máy test) — PHẢI tắt trước khi publish

var SHBoard = cc.Layer.extend({
    ctor: function (scene, level, attempt) {
        this._super();
        this.scene = scene;
        SHArt.need('play');
        var ws = this._ws = cc.winSize;
        this.level = Math.max(1, level | 0);
        var Lt = SHLevels.get(SHLevels.indexFor(this.level));
        this.tutLevel = !!(Lt && Lt.lv && Lt.lv.tut);
        // banner đáy: chừa bd (đơn vị màn) -> dựng như màn thấp hơn bd, stage đặt cao bd
        var bd = this.tutLevel ? 0 : SHAds.bannerReserve();
        this.bd = bd = bd > 0.5 ? Math.ceil(bd + SHBoard.BANNER_GAP) : 0;
        this.K = Math.min(ws.width / 1080, (ws.height - bd) / 1800);
        this.HH = (ws.height - bd) / this.K;
        this.SX = (ws.width / this.K - 1080) * 0.5;
        // TY: đỉnh vùng an toàn (tai thỏ / lỗ camera, SHArt.safeTop theo cao CẢ màn) - HUD trên (back / LEVEL / ví) đo từ TY,
        // bàn + nền vẫn theo HH (stage neo mép trên màn)
        this.ST = SHArt.safeTop(ws.height / this.K); this.TY = this.HH - this.ST;
        this.dH = this.HH - 1920;
        SHArt.setStageScale(this.K);
        var back = new cc.LayerColor(cc.color(SHBoard.BACK_RGB[0], SHBoard.BACK_RGB[1], SHBoard.BACK_RGB[2], 255), ws.width, ws.height);
        this.addChild(back, -1);                     // dưới stage: dải banner + mép khi stage thu (cùng màu nền nhựa)
        this.stage = new cc.Node();
        this._bs = 1;                                // stage thu thêm khi banner cao hơn chỗ chừa (1 = không)
        this._ks = this.K;
        this._ox = this.SX * this.K;
        this._oy = bd;
        this.stage.setScale(this.K);
        this.stage.setPosition(this._ox, this._oy);
        this.addChild(this.stage);
        this.pops = [];
        // popup dựng trên tầng riêng theo khung mockup 1080 x 1620 (như sảnh) -> cùng cỡ / chỗ với mockup ở mọi máy
        var K2 = Math.min(ws.width / 1080, ws.height / 1620), ps = new cc.Node();
        ps.setScale(K2);
        this.ui = { stage: ps, K: K2, HH: ws.height / K2, SX: (ws.width / K2 - 1080) * 0.5, pops: this.pops, _toast: null };
        ps.setPosition(this.ui.SX * K2, 0);
        this.addChild(ps, 10);
        this.attempt = attempt | 0;
        this._acc = 0;
        this._endT = -1;
        this._endKind = '';
        this._p = { x: 0, y: 0 };
        this._pose = { x: 0, y: 0, rot: 0, s: 1, a: 1, lift: 0, leg: '' };
        this._hudPct = -1;
        this._hudCoins = -1;
        this._lights = [];
        this._lightLit = -1;
        this._lightCap = -1;
        this._down = null;
        this._tr = {};          // vòng 7: máy bay đang chạy từ mép bãi vào vòng (theo id xe bãi)
        this._arr = {};         // uid xe đường lăn vừa tới bằng đường cong (hiện ngay, không bung)
        this._bump = {};        // máy bay bị chặn đang húc nhẹ (theo id xe bãi)
        this._build();
        this.guide = SHGuide.create(this);           // NPC hướng dẫn (màn 1) + chỉ dẫn đạo cụ (anh 15/11), nạp art 'tut' khi cần
        this._guideKind = '';
        var self = this;
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) { return self._touch('began', t.getLocation()); },
            onTouchMoved: function (t) { self._touch('moved', t.getLocation()); },
            onTouchEnded: function (t) { self._touch('ended', t.getLocation()); }
        }), this);
        this.scheduleUpdate();
        SHSound.music(true, 'game');                 // cùng bài với sảnh: chỉ đổi âm lượng, không ngắt
        SHAds.runStarted();
        this._startPopups();
    },

    _sy: function (y) { return this.HH - y; },

    // ------------------------------------------------------------------ hình học (đo từ art)
    /** Hộp tranh / làn / bãi ở stage cao HH (y XUỐNG) — truyền SHSim (layoutPatch) và dùng để đặt hình. */
    _geom: function (pic) {
        var HH = this.HH, G = SHArt.GEO, g = SHArt.grow(HH), gFull = G.grow || 106;
        // billboard: mép trên + tâm ngang giữ như mockup, cao = khung 2:1 (thiếu chỗ thì co đều cả khung)
        var B = SHArt.pos('bb_frame'), full = G.bb_size[1] * B[3], top = B[2] - full / 2;
        var hNow = full - (gFull - g), sc = B[3] * hNow / full, fw = G.bb_size[0] * sc, bx0 = B[1] - fw / 2, hole = G.bb_hole;
        // tranh rộng = lòng khung, căn giữa lòng (tràn <= vài px xuống dưới viền)
        var pw = (hole[2] - hole[0]) * sc, ph = pw * pic.h / pic.w;
        var hcx = bx0 + (hole[0] + hole[2]) * 0.5 * sc, hcy = top + (hole[1] + hole[3]) * 0.5 * sc;
        var T = SHArt.pos('track'), ts = T[3], tcy = SHArt.yd(T[2], T[4], HH);
        var tx0 = T[1] - G.track_size[0] * ts / 2, ty0 = tcy - G.track_size[1] * ts / 2;
        // sân đỗ: trong viền vàng của nền (apron_rect_1080: mép trên theo billboard + phần vòng cao thêm, mép dưới neo đáy)
        var lg = SHArt.loopGrow(), A = G.bg_play.apron_rect_1080, py0 = A[1] + 22 + g + lg, py1 = A[3] - 23 + (HH - 1620);
        // tâm làn ĐO trên pixel khung track_loop (agent art, kit/measure_loop.py -> manifest geometry.track_loop): làn trên /
        // dưới GEO.lane_up / lane_down, hai khúc cua = nửa đường tròn GEO.curves [cx, cy, r tâm làn] (thiếu thì turn_cx / turn_r)
        var CV = G.curves || { l: [G.turn_cx[0], (G.lane_up + G.lane_down) * 0.5, G.turn_r],
                               r: [G.turn_cx[1], (G.lane_up + G.lane_down) * 0.5, G.turn_r] };
        var mul = function (a) { return a.map(function (v) { return v * ts; }); };
        var circ = function (r) { var a = []; for (var k = 0; k <= 45; k++) a.push(r); return a; };
        var LN = { cx_l: CV.l[0], cx_r: CV.r[0], cy: (CV.l[1] + CV.r[1]) * 0.5, lane_up: G.lane_up, lane_dn: G.lane_down,
                   r_l: circ(CV.l[2]), r_r: circ(CV.r[2]) };
        var out = {
            bbScale: sc, bbX: B[1], bbY: top + hNow / 2,
            laneW: (G.road_w ? (G.road_w[0] + G.road_w[1]) * 0.5 : 40) * ts,
            branch1: [tx0 + G.branch1[0] * ts, ty0 + G.branch1[1] * ts],
            lanes: { xl: tx0 + LN.cx_l * ts, xr: tx0 + LN.cx_r * ts, cy: ty0 + LN.cy * ts, yu: ty0 + LN.lane_up * ts,
                     yd: ty0 + LN.lane_dn * ts, rl: mul(LN.r_l), rr: mul(LN.r_r) },
            layout: {
                pic_box: { x: hcx - pw / 2, y: hcy - ph / 2, w: pw, h: ph },
                track_left: tx0 + G.turn_cx[0] * ts, track_right: tx0 + G.branch0[0] * ts,
                track_turn_right: tx0 + G.turn_cx[1] * ts, track_y: ty0 + G.lane_up * ts, track_radius: G.turn_r * ts,
                park_box: { x: A[0] + 24, y: py0, w: A[2] - A[0] - 48, h: Math.max(300, py1 - py0) }
            }
        };
        if (SHTune.profile(SHBoard.PROFILE).track.loop === 'ring') this._geomRing(out, pic);
        return out;
    },

    /**
     * Phương án C (vòng khép kín + đường nối + vòng quanh bãi): số hình học lấy từ art map4 (GEO.map4, đo trên pixel) nếu có,
     * không thì số ĐÍCH của bố cục v7 trong SHTune (art cũ vẽ lệch — chỉ để chạy thử luật). Sân đỗ giãn theo chiều cao màn.
     */
    _geomRing: function (out, pic) {
        var V = SHTune.profile(SHBoard.PROFILE).layout, M = SHArt.GEO.map4, dH = this.HH - 1920, L = out.layout;
        // màn cao hơn 1920 (20:9...): sân đỗ rộng ngang cố định nên máy bay không to thêm -> chia phần dư: bản đồ (vòng chính +
        // đường băng + mép trên vòng quanh bãi) dời xuống M4_DY_K x dư, billboard dời nửa số đó (lộ nhà ga phía trên), sân đỗ
        // nhận phần còn lại. Màn thấp hơn: không dời (billboard tự co theo SHArt.grow, ring_mid nén).
        // màn thấp hơn 1920 (máy 3:5, hoặc chừa banner đáy — anh 14/11): bản đồ dời LÊN M4_DY_KN x phần thiếu -> billboard
        // và sân đỗ chia đôi phần mất (trước: sân đỗ chịu hết, máy bay nhỏ đi ~17 % ở 1800)
        var dy = this.m4dy = M ? Math.round(SHBoard.M4_DY0 + (dH >= 0 ? Math.min(SHBoard.M4_DY_MAX, dH * SHBoard.M4_DY_K) : dH * SHBoard.M4_DY_KN)) : 0;
        if (M) {
            // billboard (anh 13/11 khuya: "bảng cát to ra, còn trống nhiều"): to hết dải dọc từ dưới HUD (BB_TOP) tới trên
            // nhãn % máy bay làn trên (làn trên - BB_PILL_CLEAR), rộng tối đa BB_LEFT..BB_RIGHT (trái cột đường băng);
            // giữa dải theo cả hai chiều (màn cao: lộ nhà ga phía trên)
            var G = SHArt.GEO, hole = G.bb_hole, y0 = SHBoard.BB_TOP + (this.ST || 0), y1 = M.loop.top_y + dy - SHBoard.BB_PILL_CLEAR;
            var sc = Math.min((SHBoard.BB_RIGHT - SHBoard.BB_LEFT) / G.bb_size[0], (y1 - y0) / G.bb_size[1]);
            var fw = G.bb_size[0] * sc, fh = G.bb_size[1] * sc, pw = (hole[2] - hole[0]) * sc, ph = pw * pic.h / pic.w;
            var bx0 = (SHBoard.BB_LEFT + SHBoard.BB_RIGHT - fw) * 0.5, by0 = y0 + Math.max(0, y1 - y0 - fh) * 0.5;
            var hcx = bx0 + (hole[0] + hole[2]) * 0.5 * sc, hcy = by0 + (hole[1] + hole[3]) * 0.5 * sc;
            out.bbScale = sc;
            out.bbX = bx0 + fw / 2;
            out.bbY = by0 + fh / 2;
            L.pic_box = { x: hcx - pw / 2, y: hcy - ph / 2, w: pw, h: ph };
        }
        var lp = M ? M.loop : null;
        L.track_y = lp ? lp.top_y + dy : V.track_y;
        L.track_radius = lp ? (lp.curve_l[2] + lp.curve_r[2]) * 0.5 : V.track_radius;
        L.track_turn_left = lp ? lp.curve_l[0] : V.track_turn_left;
        L.track_turn_right = lp ? lp.curve_r[0] : V.track_turn_right;
        L.track_left = L.track_turn_left + (V.track_left - V.track_turn_left);
        L.track_right = M ? M.fork.pts[0][0] : V.track_right;
        L.track_join_x = M ? M.connector.x : V.track_join_x;
        L.track_hold_y = M ? M.hold_y + dy : V.track_hold_y;
        var pb = M ? { x: M.apron[0] + 12, y: M.apron[1] + 12, w: M.apron[2] - M.apron[0] - 24, h: M.apron[3] - M.apron[1] - 24 } : V.park_box;
        L.park_box = { x: pb.x, y: pb.y + dy, w: pb.w, h: Math.max(300, pb.h + dH - dy) };
        var rg = M ? M.ring : { top_y: V.track_hold_y + 35, left_x: 35, right_x: 1045, bot_y: 1687, corner_r: 28 };
        // nhánh rẽ dời theo bản đồ; đường băng lặp (art map4, có tile) giữ nguyên điểm cuối (đỉnh) -> dài thêm dy, đường băng
        // ngắn 1 mảnh (map5, không tile) dời CẢ điểm cuối (chỗ nhấc bánh) cùng bản đồ
        var fixTop = !!(M && M.pieces && M.pieces.map4_runway && M.pieces.map4_runway.tile);
        var fk = M ? M.fork.pts.map(function (p, i, a) { return fixTop && i === a.length - 1 ? [p[0], p[1]] : [p[0], p[1] + dy]; }) : null;
        out.ring = { fork: fk, joinX: L.track_join_x, holdY: L.track_hold_y, ringTop: rg.top_y + dy,
                     ringLeft: rg.left_x, ringRight: rg.right_x, ringBot: rg.bot_y + dH, cornerR: rg.corner_r || 28,
                     queueGap: SHBoard.RING_QGAP };
        out.lanes = null;
    },

    // ------------------------------------------------------------------ dựng màn
    _build: function () {
        this.idx = SHLevels.indexFor(this.level);
        var L = SHLevels.get(this.idx);
        if (!L) { this.idx = 1; L = SHLevels.get(1); }
        this.L = L;
        var geo = this.geo = this._geom(L.pic);
        var sim = this.sim = SHSim.create(L.lv, L.pic, SHBoard.PROFILE, this.attempt, geo.layout);
        if (sim.allocErrors.length) cc.log('SHBoard: allocator ' + sim.allocErrors.join('; '));
        this.ring = sim.track.loop === 'ring';
        this.road = this.ring ? SHRoad.createRing(sim, geo.ring) :
            SHRoad.create(sim, { branch: geo.branch1, branchDeg: SHArt.GEO.branch_deg, climbDeg: -72,
                                 queueGap: SHBoard.QUEUE_GAP, queuePad: 14, lanes: geo.lanes });
        // dài hình máy bay trên đường lăn theo cỡ (khung taxi9 r x size_scale x TAXI_SCALE: s 119 / m 143 / l 175 px) -> hàng
        // chờ không đè (SHRoad.spaceOut)
        var T9 = SHArt.GEO.taxi9;
        var tl = [0, 1, 2].map(function (sz) { return T9.o.r[0] * T9.ss[sz] * SHBoard.TAXI_SCALE; });
        this._lenOf = function (c) { return tl[c.size] || tl[0]; };
        this.road.maxLen = Math.max(tl[0], tl[1], tl[2]);
        // không đè theo HÌNH: cao hình máy bay taxi (khung - 2 x 2 px viền trong) + độ nâng làn trên (SHBoard._laneY)
        var th = [0, 1, 2].map(function (sz) { return (T9.o.r[1] - 4) * T9.ss[sz] * SHBoard.TAXI_SCALE; });
        // máy bay ĐÚNG tâm làn (vòng 7): hai làn cách ~78 px < cao máy bay -> lướt qua nhau ở làn kia là che theo chiều sâu,
        // không tính là đè; đè = cùng làn / trong cua (|dy| < khoảng hai làn - 6)
        var R0 = this.road;
        this._taxiDy = Math.round(SHBoard.TAXI_DY_K * geo.laneW);
        if (!this.ring) {
            this.road.laneClear = Math.ceil(Math.min(Math.max(th[0], th[1], th[2]), geo.lanes.yd - geo.lanes.yu - 6));
            this.road.lift = function (y) { return SHBoard.LANE_LIFT * Math.max(0, Math.min(1, (R0.y + 2 * R0.r - y) / Math.max(1, 2 * R0.r))); };
        }
        this._vq = {};          // vòng C: quãng HÌNH trên đường chờ của từng máy bay đứng chờ (đuổi theo chỗ hàng, không lùi)
        this._vqv = {};         // ... tốc độ đuổi (vòng 11: tăng tốc / phanh)
        this._qside = {};       // ... phía hàng chờ của từng máy bay (0 trái / 1 phải, theo đường nó tới)
        this._vu = {};
        this._hid = {};
        this._yld = {};
        this.bot = SH_CHEAT_BOT ? SHBot.create({}) : null;
        var st = this.stage, HH = this.HH, k, c;
        this._bg();
        if (this.ring && SHArt.GEO.map4) this._drawMap4(st);
        else SHArt.put(st, 'track', 4, HH);
        // màu: mỗi mục bảng màu tranh = MỘT màu máy bay (pic.pn = plane_color, art plane_colors) -> máy bay tô theo tên đó;
        // hạt cát (tranh, dòng hạt, đống trong thùng, bắn tung, ảnh thắng) tô màu HIỂN THỊ của tranh (pic.pal = display, tranh
        // vòng 2 13/11). Tranh / gói đặt grain 'plane' thì hạt tô đúng màu máy bay như cũ.
        var pal = L.pic.pal, pn = L.pic.pn || [], names = SHArt.colorNames();
        var gm = L.pic.grain || SHBoard.GRAIN;
        this.cname = [];
        this.pal = [];
        for (c = 0; c < pal.length; c++) {
            var nm = pn[c] && SHArt.GEO.colors[pn[c]] ? pn[c] : this._nearest(pal[c], names);
            this.cname.push(nm);
            this.pal.push(gm === 'plane' ? SHArt.color(nm) : pal[c]);
        }
        var lut = this.lut = new Uint32Array(256 * 16);
        for (c = 1; c <= this.pal.length; c++) {
            var P = this.pal[c - 1];
            for (k = 0; k < 16; k++) {
                var f = 0.8 + 0.2 * k / 15;                  // độ sáng hạt 0,8..1 quanh ĐÚNG màu máy bay
                lut[(c << 4) | k] = SHCanvas.rgba(P[0] * f, P[1] * f, P[2] * f, 255);
            }
        }
        // billboard: tranh cát (z 10) DƯỚI khung (z 12), lòng khung trong suốt
        var g = sim.grid, R = sim.picRect;
        this.sand = SHCanvas.create(st, 10, 'res/SandHaul/canvas/sand_canvas.png', g.W, g.H);
        this.sand.place(R.x, this._sy(R.y + R.h), R.w, R.h);
        var bb = SHArt.sprite('billboard_frame', geo.bbScale);
        bb.setPosition(geo.bbX, this._sy(geo.bbY));
        st.addChild(bb, 12);
        this.bb = bb;
        this._legs(st, geo);
        // dòng hạt bay: 1 texel = 3 px, từ mép trên tranh xuống quá đường lăn
        this.stTop = R.y;
        this.stream = SHCanvas.create(st, 50, 'res/SandHaul/canvas/stream_canvas.png', 360, 256);
        this.stream.place(0, this._sy(R.y + 256 * 3), 1080, 256 * 3);
        this._plot = new Int32Array(4096);
        this._plotN = 0;
        // đèn chỗ
        this.slotPanel = SHArt.put(st, 'slot_panel', 45, HH);          // DƯỚI máy bay (anh 13/11: máy bay vào làn trên không bị bảng che)
        if (this.ring) {
            // vòng C (anh 13/11 khuya: "chấm đếm số slot vào giữa đường, bỏ slot số lượng máy bay"): dãy đèn chỗ nằm GIỮA đảo
            // vườn trong vòng chính (chỗ bảng đếm cũ), mua thêm chỗ thì dài ra đều hai bên
            var M4 = SHArt.GEO.map4, SP = SHArt.pos('slot_panel');
            var icx = M4 && M4.counter ? M4.counter[0] : (sim.track.leftX + sim.track.rightX) * 0.5;
            var icy = (M4 && M4.counter ? M4.counter[1] + this.m4dy : sim.trackY + sim.track.loopR) + SHBoard.RING_SLOT_DY;
            this._slotAt = { x: icx, y: this._sy(icy), s: SP[3], center: true };
            this.slotPanel.setPosition(this._slotAt.x, this._slotAt.y);
        }
        this.lightNode = new cc.Node();
        st.addChild(this.lightNode, 46);
        // máy bay ở sân đỗ / đường lăn / nhãn % / hiệu ứng
        // bóng đổ (art shadow10): LỚP RIÊNG dưới mọi máy bay — sân đỗ dưới apronNode, đường lăn dưới bảng đèn chỗ / trackNode
        this.shadowNode = new cc.Node();
        st.addChild(this.shadowNode, 19);
        this.shadowT = new cc.Node();
        st.addChild(this.shadowT, 44);
        this.apronNode = new cc.Node();
        st.addChild(this.apronNode, 20);
        this.skidNode = new cc.Node();                                 // vết bánh khúc cua (fx9_skid) — trên nhựa, dưới máy bay
        st.addChild(this.skidNode, 5);
        this.streamNode = new cc.Node();
        st.addChild(this.streamNode, 39);
        this.trackNode = new cc.Node();
        st.addChild(this.trackNode, 47);                               // trên bảng đèn chỗ (45 / 46), dưới hạt bay (50)
        this.pillNode = new cc.Node();
        st.addChild(this.pillNode, 60);
        this.fxNode = new cc.Node();
        st.addChild(this.fxNode, 70);
        this.parkSp = [];
        var cars = sim.park.cars;
        for (k = 0; k < cars.length; k++) {
            var ps = this._parkPlane(cars[k]);
            this.apronNode.addChild(ps.node, Math.round(cars[k].hy));
            this.parkSp.push(ps);
            this._placePark(cars[k], ps);
        }
        this.trackSp = {};
        // vòng C: bảng đếm (art map4_counter: tấm trắng viền navy, icon máy bay bên trái, chữ số do code viết vào chỗ trống)
        var M4c = SHArt.GEO.map4;
        if (this.ring && M4c && M4c.counter && SHArt.has('map4_counter') && SHBoard.RING_COUNTER) {
            var CT = M4c.counter, cpc = M4c.pieces && M4c.pieces.map4_counter, cs = cpc ? cpc.scale : 1;
            var cn = SHArt.sprite('map4_counter', cs);
            cn.setPosition(CT[0], this._sy(CT[1] + this.m4dy));
            st.addChild(cn, 8);
            this.counterSp = cn;
            // hộp bảng đếm (toạ độ cocos): viên % của máy bay làn dưới chạm hộp thì ẩn (khỏi đè chữ số)
            this._ctrBox = { x0: CT[0] - CT[2] * 0.5, x1: CT[0] + CT[2] * 0.5, y0: this._sy(CT[1] + this.m4dy + CT[3] * 0.5),
                             y1: this._sy(CT[1] + this.m4dy - CT[3] * 0.5) };
            var tx = M4c.counter_text || [CT[0] + CT[2] * 0.14, CT[1], CT[3] * 0.56];   // [x, y tâm, cỡ] ô trống của tấm
            this.counterLabel = SHArt.label('0', tx[2], { shadow: false, color: [24, 44, 110] });
            this.counterLabel.setPosition(tx[0], this._sy(tx[1] + this.m4dy));
            st.addChild(this.counterLabel, 9);
            this._hudLeft = -1;
        }
        this._buildHud();
        this._buildBoosters();
        this._paintSand();
    },

    /**
     * Bản đồ phương án C (art map4, mọi mảnh lưu đúng cỡ màn): vòng quanh bãi = ring_top + ring_mid lặp dọc (giãn đều cho
     * vừa chiều cao màn) + ring_bot; vòng chính + đảo vườn + nhánh rẽ + chân đường băng (map4_loop, vẽ TRÊN ring_top: chồng
     * 2 px ở đường nối); đường băng: map5 = 1 mảnh ngắn (không tile) nối mép trên map4_loop, dời theo m4dy; art cũ có tile thì
     * lặp dọc từ mép trên map4_loop lên tới runway top (ô trên cùng cắt phẳng).
     */
    _drawMap4: function (st) {
        var M = SHArt.GEO.map4, P = M.pieces, dH = this.HH - 1920, dy = this.m4dy || 0, self = this, k;
        this.mapApron = [];                        // vòng viền sân đỗ (soi 'apron' nâng cả viền)
        this.mapTrack = [];                        // vòng đường lăn + đường băng (soi 'track')
        function at(name, x0, yTop, z, sy, sp) {
            sp = sp || SHArt.sprite(name, 1);
            sp.setAnchorPoint(0, 1);
            sp.setPosition(x0, self._sy(yTop));
            if (sy && sy !== 1) sp.setScaleY(sy);
            st.addChild(sp, z);
            (name.indexOf('map4_ring') === 0 ? self.mapApron : self.mapTrack).push(sp);
            return sp;
        }
        at('map4_ring_top', P.map4_ring_top.box[0], P.map4_ring_top.box[1] + dy, 3);
        var mid = P.map4_ring_mid, per = mid.tile.period, total = mid.tile.count_1920 * per + dH - dy;
        var n = Math.max(1, Math.round(total / per)), sy = total / (n * per);
        for (k = 0; k < n; k++) at('map4_ring_mid', mid.box[0], mid.tile.start_y + dy + k * per * sy, 3, sy);
        at('map4_ring_bot', P.map4_ring_bot.box[0], P.map4_ring_bot.box[1] + dH, 3);
        at('map4_loop', P.map4_loop.box[0], P.map4_loop.box[1] + dy, 4);
        var rw = P.map4_runway, t = rw.tile, y = t ? t.bottom_y + dy : 0;
        if (!t) at('map4_runway', rw.box[0], rw.box[1] + dy, 4);      // map5: đường băng ngắn 1 mảnh, dời cùng bản đồ
        while (t && y > t.top_y + 0.5) {
            var h = Math.min(t.period, y - t.top_y);
            at('map4_runway', rw.box[0], y - h, 4, 1, h < t.period ? SHArt.sliceBottom('map4_runway', Math.round(h)) : null);
            y -= h;
        }
    },

    _nearest: function (rgb, names) {
        var best = names[0], bd = 1e9;
        for (var i = 0; i < names.length; i++) {
            var q = SHArt.color(names[i]), d = (q[0] - rgb[0]) * (q[0] - rgb[0]) + (q[1] - rgb[1]) * (q[1] - rgb[1]) + (q[2] - rgb[2]) * (q[2] - rgb[2]);
            if (d < bd) { bd = d; best = names[i]; }
        }
        return best;
    },

    /** Nền bg_play 5 dải: A neo đỉnh, B lặp cho phần billboard cao thêm, C, D lặp (sân đỗ dài ra), E neo đáy. */
    _bg: function () {
        // g = billboard cao thêm, + loopGrow = vòng cua rộng cao thêm (đẩy viền sân đỗ xuống, sân đỗ ngắn lại)
        var st = this.stage, HH = this.HH, B = SHArt.GEO.bg_play, g = SHArt.grow(HH) + SHArt.loopGrow(), sx = (1080 + 2 * this.SX) / 1080;
        function band(y0, y1, at) {
            var sp = SHArt.strip('bg_play.webp', y0, y1);
            sp.setAnchorPoint(0.5, 1);
            sp.setScale(sx, 1);
            sp.setPosition(540, HH - at);
            st.addChild(sp, 0);
        }
        function fill(r, from, to) {
            var y = from, h0 = r[1] - r[0];
            while (y < to - 0.5) {
                var h = Math.min(h0, to - y);
                band(r[0], r[0] + h, y);
                y += h;
            }
        }
        band(B.A_top[0], B.A_top[1], 0);
        if (this.ring && SHArt.GEO.map4) {
            // vòng C: bản đồ map4 phủ từ đường băng tới đáy vòng quanh bãi -> dưới nhà ga chỉ cần nhựa trơn (bỏ viền vàng /
            // vạch góc của sân đỗ cũ lộ ra quanh vòng và dưới đáy)
            // + nối dài xuống DƯỚI stage (dải chừa banner / stage thu khi banner về muộn): nhựa trơn, rộng thêm cho mép bên
            sx /= SHBoard.BANNER_SMIN;
            fill(B.B_fill_tarmac, B.A_top[1], HH + this.bd / this.K + SHBoard.BANNER_FILL);
            return;
        }
        fill(B.B_fill_tarmac, B.A_top[1], B.A_top[1] + g);
        band(B.C_mid[0], B.C_mid[1], B.A_top[1] + g);
        var eTop = HH - (B.E_bottom[1] - B.E_bottom[0]);
        fill(B.D_fill_apron, B.C_mid[1] + g, eTop);
        band(B.E_bottom[0], B.E_bottom[1], eTop);
    },

    /**
     * Chân billboard (vòng tut 15/11, anh: "tranh nên dựng thành khung, có chân đỡ như 1 banner quảng cáo ngoài đường"): art
     * bb_legs (2 trụ thép + giằng chéo + đế bê tông, trang sh_hud) cùng tỉ lệ billboard (bbScale x GEO.bb_legs.k), đế đứng
     * trên mặt đất LEGS_GAP px trên mép ngoài làn trên đường lăn; đỉnh chân CẮT (sliceBottom) cho chỉ chui LEGS_IN px khung
     * vào viền đáy billboard -> không bao giờ lộ qua lòng tranh (cát rỗng dần thì lòng trong suốt). z 7: trên bản đồ (3 / 4)
     * + vết bánh (5), dưới tranh cát (10) / khung (12) / máy bay / hạt bay.
     */
    _legs: function (st, geo) {
        var GL = SHArt.GEO.bb_legs;
        if (!GL || !SHArt.has('bb_legs')) return;
        var M = SHArt.GEO.map4, k = geo.bbScale * GL.k;
        var bot = geo.bbY + SHArt.GEO.bb_size[1] * geo.bbScale * 0.5;                 // đáy billboard (y xuống)
        var edge = this.ring && M ? geo.layout.track_y - M.loop.lane_w * 0.5 :          // mép ngoài làn trên (y xuống)
            (geo.lanes ? geo.lanes.yu - geo.laneW * 0.5 : bot);
        var ground = edge - SHBoard.LEGS_GAP;
        if (ground - bot < 4) return;
        var under = GL.size[1] - GL.foot[1];                                            // hàng trong suốt dưới đế
        var rows = Math.min(GL.size[1], Math.ceil((ground - bot) / k + SHBoard.LEGS_IN / GL.k + under));
        var lg = SHArt.sliceBottom('bb_legs', rows);
        lg.setAnchorPoint(GL.foot[0] / GL.size[0], under / rows);
        lg.setScale(k);
        lg.setPosition(geo.bbX, this._sy(ground));
        st.addChild(lg, 7);
        this.legs = lg;
    },

    _buildHud: function () {
        var st = this.stage, HH = this.TY;           // HUD dưới tai thỏ
        this.btns = [];
        var self = this;
        var back = SHArt.put(st, 'hud_back', 100, HH);
        this._btn(back, 'hud_back', function () { self.onBack(); });
        // vòng tut (15/11, anh: "slot level trong ván như button, xếp lệch với thanh progress"): MỘT tấm HUD navy viền vàng
        // mảnh (art hud_panel) chứa chữ LEVEL n (giữa vùng trên, GEO.hud2.text) + rãnh tiến độ căn giữa ngang; ruột hud_pfill
        // đặt đúng lòng rãnh (đo trên pixel, không hệ số bù) — thay viên thuốc xanh + thanh lệch tâm 14,5 px
        var H2 = SHArt.GEO.hud2, PP = SHArt.pos('hud_panel');
        this.hudPanel = SHArt.put(st, 'hud_panel', 100, HH);
        var pk = PP[3], px0 = PP[1] - H2.size[0] * pk * 0.5, pyT = SHArt.sy(PP[2], PP[4], HH) + H2.size[1] * pk * 0.5;
        this.lvLabel = SHArt.label(SHText.fmt(SHText.level, this.level), SHArt.TEXT.hud_level[2]);
        this.lvLabel.setPosition(px0 + H2.text[0] * pk, pyT - H2.text[1] * pk + SHBoard.LV_DY);
        st.addChild(this.lvLabel, 101);
        // ruột thanh tiến độ: cắt theo % bằng setTextureRect (neo trái)
        var F = SHArt.pos('hud_pfill'), ff = SHArt.frame(F[0]), fsx = F[3], fsy = F[3];
        this.fill = SHArt.sprite(F[0], F[3]);
        this.fillRect = ff ? ff.getRect() : null;
        this.fillCapW = H2.cap + H2.pad;
        if (this.fillRect) {
            // thân (cắt trái theo %) + đuôi tròn (fillCapW px cuối khung) nối sau thân -> đầu phải không bị cắt vuông
            var fy = SHArt.sy(F[2], F[4], HH);
            this.fill.setAnchorPoint(0, 0.5);
            this.fill.setPosition(F[1] - this.fillRect.width * F[3] / 2, fy);
            this.fillCap = SHArt.slice(F[0], this.fillRect.width - this.fillCapW, this.fillCapW);
            this.fillCap.setAnchorPoint(0, 0.5);
            this.fillCap.setScale(fsx, fsy);
            this.fillCap.setPosition(this.fill.getPositionX(), fy);
            this.fillCap.setVisible(false);
            st.addChild(this.fillCap, 101);
        }
        st.addChild(this.fill, 101);
        this.coinPill = SHArt.put(st, 'hud_coin', 100, HH);
        this.coinLabel = SHArt.text(st, 'hud_coin', SHText.num(SHSave.get().coins), 101, HH);
        var T = SHArt.TEXT.hint;
        this.hint = SHArt.label('', T[2]);
        this.hint.setPosition(T[0], SHArt.sy(T[1], T[3], HH));
        this.hint.setVisible(false);
        st.addChild(this.hint, 102);
        // nút CHEAT trong màn chơi đã bỏ (anh 13/11 khuya: "text cheat cạnh booster ko thấy để làm gì"); sảnh gói test vẫn có
    },

    /** Nút trên màn: vùng chạm = cỡ hình POS[posKey]. */
    _btn: function (node, posKey, cb) {
        var A = SHArt.at(posKey, this.HH);
        var b = { node: node, x: A.x, y: A.y, w: A.w, h: A.h, cb: cb, on: true };
        if (posKey === 'hud_back') b.y -= this.ST;                  // nút HUD trên: dưới tai thỏ
        this.btns.push(b);
        return b;
    },

    _buildBoosters: function () {
        var st = this.stage, HH = this.HH, self = this, eco = this.sim.cfg.economy;
        this.boost = {};
        var kinds = SHSave.KINDS;
        for (var i = 0; i < kinds.length; i++) {
            (function (kind) {
                var key = SHBoard.boostPos('boost', kind), P = SHArt.pos(key), A = SHArt.at(key, HH);
                var n = SHArt.sprite(SHPopups.boostFrame(kind), P[3]);       // icon theo đạo cụ (ô 3: máy bay cầu vồng, khung tạm nếu chưa có art)
                n.setPosition(A.x, A.y);
                st.addChild(n, 100);
                var lockN = SHArt.sprite('booster_locked', P[3]);
                lockN.setPosition(A.x, A.y);
                st.addChild(lockN, 100);
                var b = self._btn(n, key, function () { self._tapBooster(kind); });
                var BG = SHArt.pos(SHBoard.boostPos('badge', kind)), by = SHArt.sy(BG[2], BG[4], HH);
                var red = SHArt.sprite('badge_red', BG[3]), plus = SHArt.sprite('badge_plus', BG[3]);
                red.setPosition(BG[1], by);
                plus.setPosition(BG[1], by);
                st.addChild(red, 101);
                st.addChild(plus, 101);
                var lb = SHArt.label('', SHArt.TEXT.badge[2]);
                lb.setPosition(BG[1] + SHArt.TEXT.badge[0], by + SHArt.TEXT.badge[1]);
                st.addChild(lb, 102);
                var lv = SHArt.label('', SHArt.TEXT.lock[2]);
                lv.setPosition(A.x, A.y - A.h * 0.34);
                st.addChild(lv, 102);
                self.boost[kind] = { btn: b, node: n, lockN: lockN, red: red, plus: plus, badge: lb, lv: lv,
                                     unlock: eco.prop_unlock_level[kind], cost: eco.prop_coin_cost[kind], shown: -2 };
            })(kinds[i]);
        }
        this._syncBoosters();
    },

    _syncBoosters: function () {
        var S = SHSave.get();
        for (var kind in this.boost) {
            if (!this.boost.hasOwnProperty(kind)) continue;
            var o = this.boost[kind], locked = this.level < o.unlock && !S.unlocked[kind];
            if (o.hold) continue;                     // icon mua đang bay về (_boostFly): giữ số cũ tới lúc chạm
            var v = locked ? -1 : S.boost[kind];
            if (v === o.shown) continue;
            o.shown = v;
            o.node.setVisible(!locked);
            o.lockN.setVisible(locked);
            o.red.setVisible(!locked && v > 0);
            o.plus.setVisible(!locked && v <= 0);
            o.badge.setVisible(!locked && v > 0);
            if (v > 0) o.badge.setText(String(v));
            o.lv.setVisible(locked);
            if (locked) o.lv.setText('LV ' + o.unlock);
        }
    },

    // ------------------------------------------------------------------ máy bay
    /**
     * Máy bay ở sân đỗ (art apron9, vòng 5 13/11): MỘT camera nghiêng, 5 khung vẽ riêng u / d / r / ur / dr (trái = lật
     * ngang r / ur / dr), KHÔNG xoay; khung theo hướng gần nhất trong 8 hướng 45°, neo = tâm hình chiếm chỗ; mũi tên phẳng
     * `arrow9` xoay theo hướng (máy bay trắng tô navy cho khỏi lẫn). Khung tạo dần khi cần (đỗ yên chỉ 1 khung).
     */
    _parkPlane: function (car) {
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);   // mờ dần cả thân + mũi tên khi đổi sang máy bay taxi9 (vòng 11)
        return { node: n, nine: {}, nm: this.cname[car.color - 1] || 'white', size: car.size,
                 view: -1, state: -1, sc: 1, body: null, shA: 1 };
    },

    /**
     * Khung apron9 cho hướng 8 phần `k` (0 lên, 1 lên-phải ... 7 lên-trái): tạo lần đầu, bật nó, tắt khung đang hiện.
     * GEO.apron9 theo px khung GỐC (dài L = 169 / 234 / 294); atlas có thể lưu khung thu nhỏ (cỡ m / l, vòng 5) -> fx / fy =
     * cỡ khung thật / cỡ gốc, tỉ lệ sprite chia lại, toạ độ mũi tên nhân lại.
     */
    _view9: function (o, k) {
        var key = SHBoard.VIEW9[k], sp = o.nine[key];
        if (!sp) {
            var zs = ['s', 'm', 'l'][o.size], fr = 'apron9_' + zs + '_' + key + '_' + o.nm, G = SHArt.GEO.apron9;
            var A = G[fr] || G['apron9_' + zs + '_' + key + '_red'];
            sp = SHArt.sprite(fr);
            if (sp.setCascadeOpacityEnabled) sp.setCascadeOpacityEnabled(true);
            var sz = this.sim.cfg.parking.sizes[o.size], k0 = sz.draw[1] * this.sim.parkScale / [169, 234, 294][o.size];
            var cs = sp.getContentSize(), fx = A && cs.width ? cs.width / A[0] : 1, fy = A && cs.height ? cs.height / A[1] : 1;
            sp._k0 = k0;                                                // px khung GỐC -> px màn (bóng đổ đo theo khung gốc)
            sp._kx = k0 / fx;                                           // px khung atlas -> px màn (đơn vị bãi x parkScale)
            sp._ky = k0 / fy;
            if (A) {
                sp.setAnchorPoint(A[2] / A[0], 1 - A[3] / A[1]);
                // mũi tên: tỉ lệ ngang A[8] / dọc A[10] (manifest scale_x / scale_y, áp TRƯỚC khi xoay: cocos nhân tỉ lệ rồi mới xoay)
                var f9 = (fx + fy) * 0.5, ar = SHArt.sprite('arrow9');
                ar._sx = A[8] * f9;
                ar._sy = (A[10] === undefined ? A[8] : A[10]) * f9;
                ar.setScale(ar._sx, ar._sy);
                ar.setPosition(A[6] * fx, (A[1] - A[7]) * fy);
                ar.setRotation(A[9]);
                if (o.nm === 'white') ar.setColor(cc.color(SHBoard.ARROW_ON_WHITE[0], SHBoard.ARROW_ON_WHITE[1], SHBoard.ARROW_ON_WHITE[2]));
                sp.addChild(ar, 1);
            }
            sp.setVisible(false);
            o.node.addChild(sp, 0);
            o.nine[key] = sp;
        }
        sp.setScale(k >= 5 ? -sp._kx : sp._kx, sp._ky);                // 5..7 = lật ngang khung 3..1
        if (o.body !== sp) {
            if (o.body) o.body.setVisible(false);
            sp.setVisible(true);
            o.body = sp;
        }
        o.view = k;
        o.shOk = false;
    },

    /**
     * Sprite bóng `nm` cho máy bay o, neo = neo máy bay: mỗi khung MỘT sprite tạo dần trong lớp `layer`, đổi hướng = bật / tắt
     * (luật bộ khung máy bay: không setSpriteFrame trên JSB). o.sh = sprite đang hiện, o.shFx / shFy = px khung thật -> gốc.
     */
    _shFrame: function (o, nm, F, layer, op) {
        var all = o.shs || (o.shs = {}), sh = all[nm];
        if (!sh) {
            sh = all[nm] = SHArt.sprite(nm);
            var cs = sh.getContentSize();
            sh._fx = F[0] / Math.max(1, cs.width);                  // atlas lưu nửa cỡ
            sh._fy = F[1] / Math.max(1, cs.height);
            sh.setAnchorPoint(F[2] / F[0], 1 - F[3] / F[1]);
            sh.setOpacity(op);
            sh.setVisible(false);
            layer.addChild(sh, 0);
        }
        if (o.sh !== sh) {
            if (o.sh) o.sh.setVisible(false);
            o.sh = sh;
            o.shFx = sh._fx;
            o.shFy = sh._fy;
        }
        return sh;
    },

    /**
     * Bóng đổ máy bay sân đỗ (vòng 10): khung shadow10_<cỡ>_<hướng> theo khung apron9 đang hiện (lật cùng), tỉ lệ = tỉ lệ
     * máy bay (k0 x node), lệch xuống-phải GEO.shadow10.ap px khung gốc — lệch KHÔNG lật (ánh sáng cố định trên-trái).
     */
    _shPark: function (o) {
        var S = SHArt.GEO.shadow10, sp = o.body;
        if (!S || !sp || o.view < 0) return;
        var nm = 'shadow10_' + ['s', 'm', 'l'][o.size] + '_' + SHBoard.VIEW9[o.view], F = S.f[nm];
        if (!F) return;
        var sh = this._shFrame(o, nm, F, this.shadowNode, S.ap[2]), n = o.node, nx = n.getScaleX(), ny = n.getScaleY(), k = sp._k0;
        sh.setVisible(n.isVisible());
        sh.setPosition(n.getPositionX() + S.ap[0] * k * nx, n.getPositionY() - S.ap[1] * k * ny);
        sh.setScale((o.view >= 5 ? -1 : 1) * k * nx * o.shFx, k * ny * o.shFy);
        var sa = Math.round(S.ap[2] * (o.shA === undefined ? 1 : o.shA));       // mờ cùng thân lúc đổi sang taxi9 (vòng 11)
        if (o.shOp !== sa) { o.shOp = sa; sh.setOpacity(sa); }
        o.shOk = !n.getNumberOfRunningActions() && sa === S.ap[2];
    },

    /** Sprite bóng `nm` của máy bay o (tạo dần trong `layer`, ẩn) — không bật / tắt (bóng đường lăn: _shTaxi tự lo). */
    _shGet: function (o, nm, F, layer, op) {
        var all = o.shs || (o.shs = {}), sh = all[nm];
        if (!sh) {
            sh = all[nm] = SHArt.sprite(nm);
            var cs = sh.getContentSize();
            sh._fx = F[0] / Math.max(1, cs.width);                  // atlas lưu nửa cỡ
            sh._fy = F[1] / Math.max(1, cs.height);
            sh.setAnchorPoint(F[2] / F[0], 1 - F[3] / F[1]);
            sh.setOpacity(op);
            sh.setVisible(false);
            layer.addChild(sh, 0);
        }
        return sh;
    },

    /**
     * Bóng đổ máy bay đường lăn: khung shadow10_t_<hướng> neo ở giữa-đáy khung taxi9 (= chỗ sprite thân trong node), xoay /
     * lật / tỉ lệ theo node, lệch GEO.shadow10.tx theo màn; lúc cất cánh (pose.lift 0..1) bóng nằm lại mặt đất: giữ cỡ, trôi
     * xuống-phải và nhạt dần. Vòng 14: đang trộn hai khung hướng (_taxiBlend) -> hai bóng, mỗi bóng xoay cùng nhóm của nó,
     * đậm theo trọng số TUYẾN TÍNH (1 - w / w: hai bóng mềm chồng nhau không sẫm lên như thân đục).
     */
    _shTaxi: function (o, pose) {
        var S = SHArt.GEO.shadow10;
        if (!S) return;
        var n = o.node, vis = n.isVisible(), all = o.shs || (o.shs = {}), used = {}, i, nm;
        var L = o.xA ? [[o.xA[0], o.xA[1], 1 - o.xw, o.xA[2]], [o.xB[0], o.xB[1], o.xw, o.xB[2]]]
                     : [[o.orient, o.fl, 1, SHBoard.t9hdg(o.orient, o.fl)]];
        var hRef = SHBoard.t9hdg(o.orient, o.fl);
        if (vis) for (i = 0; i < L.length; i++) {
            var key = L[i][0], fl = L[i][1], wt = L[i][2], F;
            nm = 'shadow10_t_' + key;
            F = S.f[nm];
            if (!F || wt <= 0.004) continue;
            var sh = this._shGet(o, nm, F, this.shadowT, S.tx[2]);
            used[nm] = true;
            // bóng xoay quanh điểm đất ảo dưới tâm khối (o.gX / gY, _taxiPose): đáy khung lệch điểm đó vài px -> đổi khung bóng
            // gần như đứng yên (xoay quanh tâm khối thì đáy khung văng ngang ~40 px)
            var A = SHBoard.t9anc(key), s = n.getScaleX(), lift = pose.lift || 0, s0 = s / (1 + 0.4 * lift);
            // vòng 13: bóng phóng cùng k với nhóm thân (bù cỡ nhìn thấy theo hướng, quanh tâm khối)
            var kk = SHBoard.t9k(key) * (o.xm || 1);             // vòng 14: + bù hợp dáng lúc trộn (như nhóm thân)
            var bx = o.gX === undefined ? n.getPositionX() : o.gX, by = o.gY === undefined ? n.getPositionY() : o.gY;
            var r = n.getRotation() + SHBoard.wrap180(L[i][3] - hRef), a = -r * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
            var lx = (fl ? A[0] : -A[0]) * kk * s, ly = (A[2] - kk * A[1]) * s;
            sh.setVisible(true);
            sh.setPosition(bx + lx * ca - ly * sa + (S.tx[0] * kk + SHBoard.SH_LIFT[0] * lift) * s0,
                           by + lx * sa + ly * ca - (S.tx[1] * kk + SHBoard.SH_LIFT[1] * lift) * s0);
            sh.setRotation(r);
            sh.setScale((fl ? -1 : 1) * s0 * kk * sh._fx, s0 * kk * sh._fy);
            sh.setOpacity(Math.round(S.tx[2] * (pose.a === undefined ? 1 : pose.a) * (1 - 0.85 * lift) * Math.min(1, wt)));
        }
        for (nm in all) if (!used[nm] && all[nm].isVisible()) all[nm].setVisible(false);
        o.sh = null;
    },

    /** Chọn khung theo hướng (độ, 0 = lên, 90 = phải): khung apron9 gần nhất trong 8 hướng. */
    _parkView: function (o, heading) {
        var k9 = Math.round((((heading % 360) + 360) % 360) / 45) % 8;
        if (o.view !== k9) this._view9(o, k9);
    },

    _placePark: function (c, o) {
        var s = this.sim.parkToScreen(c.px, c.py);
        o.node.setPosition(s.x, this._sy(s.y));
        this._parkView(o, c.heading);
        o.state = c.state;
    },

    /**
     * Máy bay trên đường lăn taxi9 (13/11, agent art; vòng 11: ĐỔI KHUNG BẰNG CROSS-FADE): 5 hướng vẽ riêng (r / u / d / ur /
     * dr; trái = lật ngang), KHÔNG bánh — bánh wheel9 quay riêng, đống cát grain_heap tô màu trong miệng thùng. Mỗi hướng
     * (khung + lật) là MỘT NHÓM tự đủ tạo dần (thân + đống cát + bánh); đổi hướng = vòng 14 TRỘN hai nhóm kề theo hướng thân
     * (_taxiBlend: A dưới / B trên, trọng số liền theo góc, bù hợp dáng), trục hai nhóm cùng xoay theo hướng thân (vòng 11-13:
     * nhóm mới hiện đủ + vệt nhóm cũ mờ ra FADE_T; trước nữa bật / tắt tức thì + node xoay giật 29-60 độ). Cây node:
     *   node (gốc = điểm `ground` của khung = tâm làn (+ hạ _taxiDy); xoay = phần dư hướng + nghiêng; tỉ lệ = sc x pose.s)
     *     grp[hướng] (lật ngang khi chạy sang trái, phóng t9k x bù hợp dáng; nhóm không trội xoay thêm hdg nó - hdg trội)
     *       bánh: cha (bóp theo hướng GEO.taxi9.sq) > con wheel9 (quay theo quãng đã chạy)       z 0 (sau thân)
     *       bodyN (nhún 1-2 px trên bánh, lắng khi dừng): khung thân theo hướng + đống cát          z 1
     * GEO.taxi9.o[hướng] = [rộng, cao, ground x, y, miệng x, y, đống x, y, đống tỉ lệ, hướng màn, dài, [bánh], rộng miệng]
     * (toạ độ node: gốc giữa-đáy khung, y lên).
     */
    _taxiPlane: function (c) {
        var T9 = SHArt.GEO.taxi9, rb = !!c.rainbow, node = new cc.Node();
        // cầu vồng: khung taxi9_<hướng>_rainbow của agent art; atlas chưa có thì tạm khung trắng + tô màu đổi dần (_rainbowFx)
        var nm = rb ? (SHArt.has('taxi9_r_rainbow') ? 'rainbow' : 'white') : this.cname[c.color - 1] || 'white';
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        var o = { node: node, grps: {}, g: null, outs: [], fade: 1, body: null, orient: '', fl: -1, size: c.size, color: c.color,
                  nm: nm, pct: -1, spin: 0, wk: 1, hfill: 0.01, snapNext: true, rb: rb, tint: rb && nm === 'white',
                  pal: rb ? SHBoard.RB_RGB[0].slice() : this.pal[c.color - 1] || [200, 200, 200] };
        o.sc = SHBoard.TAXI_SCALE * T9.ss[c.size];
        o.len = T9.o.r[0] * o.sc;                                    // dài hình (px màn) hướng r
        this._taxiSwitch(o, 'r', 0);
        o.topS = o.top;
        node.setScale(o.sc);
        return o;
    },

    /** Nhóm (thân + đống cát + bánh) của hướng key / lật fl: tạo lần đầu (ẩn), đặt theo GEO.taxi9. */
    _taxiGroup: function (o, key, fl) {
        var gk = key + (fl ? 'f' : ''), g = o.grps[gk];
        if (g) return g;
        // gốc grp = tâm khối (SHBoard.t9anc); bodyN đặt ở điểm đất ảo ngay dưới tâm (0, -h) -> nhún / lắng bóp quanh đáy
        var T9 = SHArt.GEO.taxi9, G = T9.o[key], sq = T9.sq[key], W = T9.wheel[0], A = SHBoard.t9anc(key), gx = A[0], gy = A[1] - A[2], i;
        var grp = new cc.Node(), bodyN = new cc.Node(), k = SHBoard.t9k(key);
        if (grp.setCascadeOpacityEnabled) { grp.setCascadeOpacityEnabled(true); bodyN.setCascadeOpacityEnabled(true); }
        // vòng 13: bù cỡ NHÌN THẤY của khung (u / d vẽ phối cảnh chỉ 0,77 khung r) — phóng quanh tâm khối = gốc grp, nên đổi
        // khung ở cua hai nhóm vẫn trùng tâm và cùng diện tích hình
        grp.setScale(fl ? -k : k, k);
        grp.setVisible(false);
        o.node.addChild(grp, 0);
        grp.addChild(bodyN, 1);
        bodyN.setPosition(0, -A[2]);
        var sp = SHArt.sprite('taxi9_' + key + '_' + o.nm);
        sp.setAnchorPoint(0.5, 0);
        sp.setPosition(-gx, -gy);
        bodyN.addChild(sp, 0);
        var heap = SHArt.sprite('grain_heap');
        heap.setAnchorPoint(0.5, 0);
        heap.setColor(cc.color(Math.round(o.pal[0]), Math.round(o.pal[1]), Math.round(o.pal[2])));   // cầu vồng: o.pal trôi dần (số lẻ)
        heap.setPosition(G[6] - gx, G[7] - gy);
        heap.setScale(G[8], G[8] * o.hfill);
        heap.setVisible(o.pct > 0);
        bodyN.addChild(heap, 1);
        g = { node: grp, bodyN: bodyN, body: sp, heap: heap, heapX: G[8], key: key, fl: fl, k: k, wheels: [], wsx: W * sq[0], wsy: W * sq[1], wk: o.wk };
        for (i = 0; i * 2 < G[11].length && i < 3; i++) {
            var wp = new cc.Node(), ws = SHArt.sprite('wheel9');
            if (wp.setCascadeOpacityEnabled) wp.setCascadeOpacityEnabled(true);
            wp.addChild(ws, 0);
            wp.setPosition(G[11][2 * i] - gx, G[11][2 * i + 1] - gy - A[2]);
            wp.setScale(g.wsx * o.wk, g.wsy * o.wk);
            wp.setRotation(sq[2]);
            wp.setVisible(o.wk > 0.05);
            grp.addChild(wp, 0);
            g.wheels.push({ p: wp, s: ws });
        }
        o.grps[gk] = g;
        return g;
    },

    /**
     * Nhóm ĐẦU (tạo máy bay): hướng key / lật fl hiện đủ, chưa trộn — từ khung sau `_taxiBlend` lo (vòng 14).
     * (Vòng 11-13: đổi khung = bật nhóm mới + vệt nhóm cũ mờ ra FADE_T; nay trộn liên tục theo hướng.)
     */
    _taxiSwitch: function (o, key, fl) {
        var g = this._taxiGroup(o, key, fl);
        g.node.setVisible(true);
        g.node.setRotation(0);
        g.node.setLocalZOrder(0);
        g.node.setOpacity(255);
        o.g = g;
        o.body = g.body;
        o.orient = key;
        o.fl = fl;
        o.xA = null; o.xB = null; o.xa = null; o.xb = null; o.xw = 0; o.xm = 1;
        this._taxiTop(o);
    },

    /** Tỉ lệ nhóm khung = lật x t9k x m (m: bù hợp dáng lúc trộn, _taxiBlend). */
    _t9scale: function (g, m) {
        if (g.m !== m) { g.m = m; g.node.setScale(g.fl ? -g.k * m : g.k * m, g.k * m); }
    },

    /** [miệng thùng x, y, nóc] so với điểm đất ảo (đơn vị khung x tỉ lệ node, y lên) của khung key / lật fl (x m lúc trộn). */
    _t9top: function (key, fl, m) {
        var G = SHArt.GEO.taxi9.o[key], A = SHBoard.t9anc(key), k = SHBoard.t9k(key) * (m || 1);
        return [(fl ? -1 : 1) * k * (G[4] - A[0]), A[2] + k * (G[5] - A[1]), A[2] + k * (G[1] - A[1])];
    },

    /**
     * Miệng thùng (tubX / tubY) + nóc khung (top) so với điểm đất ảo. Vòng 13: tâm khối cao h trên đất, nhóm phóng k
     * (SHBoard.t9k) quanh tâm khối. Vòng 14: đang trộn hai khung -> nội suy theo trọng số w (viên % / dòng cát không nhảy).
     */
    _taxiTop: function (o) {
        var a = this._t9top(o.xA ? o.xA[0] : o.orient, o.xA ? o.xA[1] : o.fl, o.xm);
        if (o.xB && o.xw > 0) {
            var b = this._t9top(o.xB[0], o.xB[1], o.xm), w = o.xw;
            a = [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
        }
        o.tubX = a[0]; o.tubY = a[1]; o.top = a[2];
    },

    /** Vệt nhóm vừa rời cặp trộn khi còn thấy (hiếm: w chưa kịp tới 0 / 1 lúc qua mép khe): mờ ra trong FADE_T rồi tắt. */
    _taxiFade: function (o, dt) {
        var outs = o.outs, i;
        if (!outs || !outs.length) return;
        for (i = outs.length - 1; i >= 0; i--) {
            var e = outs[i];
            e.t = Math.min(1, e.t + dt / Math.max(1e-3, SHBoard.FADE_T));
            e.g.node.setOpacity(Math.round(255 * e.a0 * (1 - e.t) * (1 - e.t)));
            if (e.t >= 1) { e.g.node.setVisible(false); e.g.node.setLocalZOrder(0); outs.splice(i, 1); }
        }
    },

    /**
     * Vòng 14 (17/11, anh "làm khúc cua mịn hơn, mượt hơn nữa ... như đi ở đường thẳng"): khung hướng TRỘN THEO HƯỚNG.
     * Đo (line_metrics.py, khung 60 fps): ở cua mỗi lần đổi khung (4 lần / cua) dáng thân đổi 17-30 % trong 1 khung (đường
     * thẳng 0,5 %) — 5 khung vẽ phối cảnh cách nhau 45 độ thế giới nên hai khung kề khác dáng thật, xoay / affine cũng chỉ
     * khớp tới 15-25 %. Nay: 8 hướng màn xếp vòng, hướng thân `dir` nằm giữa cặp kề A (góc nhỏ) / B (góc lớn); trong cửa sổ
     * T9_XW độ giữa khe w = smoothstep -> A (DƯỚI) đục min(1, 2 (1 - w)), B (TRÊN) đục min(1, 2 w): không lúc nào thân trong
     * suốt (giữa cửa sổ cả hai đặc, B đè A), đổi dáng rải ra cả cửa sổ. Mỗi nhóm xoay đúng phần dư của nó (trục thân trùng),
     * node xoay phần dư của nhóm TRỘI (o.g / o.orient / o.fl = nhóm trội cho code khác). Quay chậm (< T9_XWMIN độ/s, đứng /
     * nhích): w lắng về khung GẦN (trễ T9_HYST độ) — không đứng yên với hai hình chồng. w đổi tối đa T9_XR / s (đang quay) /
     * T9_XRS / s (lắng). Qua mép khe sang cặp kề: nhóm chung giữ trọng số, nhóm rời (nếu còn thấy) mờ ra như vệt (_taxiFade).
     * Trả phần dư hướng (độ) để xoay node.
     */
    _taxiBlend: function (o, dir, dt) {
        var wrap = SHBoard.wrap180, C = SHBoard._t9s, n, i, ia = 0, x = 0, d = 1;
        if (!C) {
            C = SHBoard._t9s = [];
            ['r', 'ur', 'u', 'd', 'dr'].forEach(function (k) {
                C.push([k, 0, SHBoard.t9hdg(k, 0)]);
                if (k !== 'u' && k !== 'd') C.push([k, 1, SHBoard.t9hdg(k, 1)]);
            });
            C.sort(function (p, q) { return p[2] - q[2]; });
        }
        n = C.length;
        for (i = 0; i < n; i++) {
            var gp = ((C[(i + 1) % n][2] - C[i][2]) % 360 + 360) % 360, xx = ((dir - C[i][2]) % 360 + 360) % 360;
            if (xx < gp) { ia = i; x = xx; d = gp; break; }
        }
        var A = C[ia], B = C[(ia + 1) % n], u = x / d;
        var W = Math.min(d * SHBoard.T9_XWF, SHBoard.T9_XW), t = Math.max(0, Math.min(1, (x - (d - W) * 0.5) / W)), wT = t * t * (3 - 2 * t);
        var turn = o.xDir === undefined || !dt ? 0 : Math.abs(wrap(dir - o.xDir)) / dt;
        o.xDir = dir;
        o.xTurn = (o.xTurn || 0) + (turn - (o.xTurn || 0)) * Math.min(1, dt * 12);
        var fast = o.xTurn >= SHBoard.T9_XWMIN, hy = SHBoard.T9_HYST / d;
        var ga = this._taxiGroup(o, A[0], A[1]), gb = this._taxiGroup(o, B[0], B[1]), outs = o.outs || (o.outs = []), k, e;
        var snap = o.snapNext || !o.xa;
        o.snapNext = false;
        if (o.xa !== ga || o.xb !== gb) {
            var w0 = o.xw || 0, opa = o.xa ? Math.min(1, 2 * (1 - w0)) : 0, opb = o.xb ? Math.min(1, 2 * w0) : 0, nw;
            if (!snap && (o.xb === ga || o.xa === gb)) {
                nw = 1 - w0;                                     // kề: nhóm chung GIỮ trọng số (A <-> B đổi vai)
                if (o.xb === ga && o.xa && opa > 0.02) outs.push({ g: o.xa, t: 0, a0: opa });     // tiến: A cũ còn thấy
                if (o.xa === gb && o.xb && opb > 0.02) outs.push({ g: o.xb, t: 0, a0: opb });     // lùi: B cũ còn thấy
            } else {                                             // nhảy cặp không kề / khung đầu: khung gần, không trộn
                nw = u >= 0.5 ? 1 : 0;
                if (!snap) {
                    if (o.xa && opa > 0.02 && o.xa !== ga && o.xa !== gb) outs.push({ g: o.xa, t: 0, a0: opa });
                    if (o.xb && opb > 0.02 && o.xb !== ga && o.xb !== gb) outs.push({ g: o.xb, t: 0, a0: opb });
                }
            }
            o.xa = ga; o.xb = gb; o.xA = A; o.xB = B; o.xw = nw;
        }
        for (i = outs.length - 1; i >= 0; i--) {                 // nhóm vừa vào lại cặp: thôi vệt
            if (snap || outs[i].g === ga || outs[i].g === gb) { if (snap && outs[i].g !== ga && outs[i].g !== gb) outs[i].g.node.setVisible(false); outs.splice(i, 1); }
        }
        var tgt = fast ? wT : (o.xw >= 0.5 ? (u < 0.5 - hy ? 0 : 1) : (u > 0.5 + hy ? 1 : 0));
        if (snap) o.xw = fast ? wT : (u >= 0.5 ? 1 : 0);
        else {
            var rr = (fast ? SHBoard.T9_XR : SHBoard.T9_XRS) * dt;
            o.xw += Math.max(-rr, Math.min(rr, tgt - o.xw));
        }
        var w = o.xw, opA = Math.min(1, 2 * (1 - w)), opB = Math.min(1, 2 * w), dom = w >= 0.5 ? B : A, gd = w >= 0.5 ? gb : ga;
        var hRef = dom[2];
        // giữa trộn hai nhóm cùng đục -> hình = HỢP hai dáng, diện tích 1 + xu x 2 min(w, 1 - w) (art_pos đo GEO.taxi9.xu, cặp
        // kề 0,10-0,18) -> phóng cả hai nhóm 1 / sqrt(...) quanh tâm khối: cỡ nhìn thấy không phình ở cua (vòng 13 giữ +-3 %)
        var XU = SHArt.GEO.taxi9.xu, xu = XU ? XU[A[0] + (A[1] ? 'f' : '') + '|' + B[0] + (B[1] ? 'f' : '')] || 0 : 0;
        o.xm = 1 / Math.sqrt(1 + SHBoard.T9_XU * xu * 2 * Math.min(w, 1 - w));
        this._t9scale(ga, o.xm);
        this._t9scale(gb, o.xm);
        for (k in o.grps) {
            var g = o.grps[k];
            if (g === ga || g === gb || !g.node.isVisible()) continue;
            var inOut = false;
            for (i = 0; i < outs.length; i++) if (outs[i].g === g) inOut = true;
            if (!inOut) g.node.setVisible(false);
        }
        ga.node.setVisible(opA > 0.004);
        ga.node.setOpacity(Math.round(255 * opA));
        ga.node.setLocalZOrder(0);
        ga.node.setRotation(wrap(A[2] - hRef));                  // độ, chiều kim đồng hồ, trong khung node
        gb.node.setVisible(opB > 0.004);
        gb.node.setOpacity(Math.round(255 * opB));
        gb.node.setLocalZOrder(1);
        gb.node.setRotation(wrap(B[2] - hRef));
        for (i = 0; i < outs.length; i++) {
            e = outs[i];
            e.g.node.setLocalZOrder(2);
            e.g.node.setRotation(wrap(SHBoard.t9hdg(e.g.key, e.g.fl) - hRef));
        }
        if (o.g !== gd) { o.g = gd; o.body = gd.body; }
        o.orient = dom[0];
        o.fl = dom[1];
        this._taxiTop(o);
        return wrap(dir - hRef);
    },

    /** Bánh quay theo quãng hình đã chạy (vòng = pi x đường kính x sc) ở mọi nhóm đang hiện; cất cánh: thu bánh dần theo độ bốc. */
    _spinWheels: function (o, dt, pose) {
        var T9 = SHArt.GEO.taxi9, i, k, circ = Math.max(1, Math.PI * T9.wheel[1] * o.sc);
        o.spin = (o.spin + (o.spd || 0) * dt / circ * 360) % 360;
        var wk = pose.leg === 'takeoff' ? Math.max(0, 1 - pose.lift * 2.5) : 1;
        if (Math.abs(wk - o.wk) > 0.01) o.wk = wk;
        for (k in o.grps) {
            var g = o.grps[k];
            if (!g.node.isVisible()) continue;
            if (g.wk !== o.wk) {
                g.wk = o.wk;
                for (i = 0; i < g.wheels.length; i++) { g.wheels[i].p.setVisible(o.wk > 0.05); g.wheels[i].p.setScale(g.wsx * o.wk, g.wsy * o.wk); }
            }
            for (i = 0; i < g.wheels.length; i++) g.wheels[i].s.setRotation(o.spin);
        }
    },

    /**
     * Tư thế một khung của máy bay taxi9 (vòng 11, dùng chung cho vòng chính / hàng chờ / nhập / máy bay bãi đang chạy vào):
     * node đặt tại (X, Y) cocos; hướng thân = `dirLA` (hướng tiếp tuyến NHÌN TRƯỚC spd x HD_LA giây) lọc thông thấp HD_TAU
     * -> quay vào / ra cua dần (không bật từ 0 lên v / r ngay); drift ở cua + nghiêng theo tốc độ quay (như vòng 7c); khung
     * = nhóm gần hướng nhất + cross-fade; bánh quay, nhún khi chạy, lắng khi dừng; mờ / ẩn theo pose.a; chiều sâu theo Y.
     * pose: { leg, cp, a, s, lift }. Trả hướng thân đã lọc (o.hd, độ màn).
     */
    _taxiPose: function (o, X, Y, dir, dirLA, dt, pose) {
        var wrap = SHBoard.wrap180;
        var dxv = o.vx === undefined ? 0 : X - o.vx, dyv = o.vy === undefined ? 0 : Y - o.vy;
        var spd = dt > 0 ? Math.sqrt(dxv * dxv + dyv * dyv) / dt : 0;
        o.vx = X; o.vy = Y;
        o.spd = (o.spd || 0) + (spd - (o.spd || 0)) * Math.min(1, dt * 10);
        var moving = o.spd > 25 && pose.leg !== 'takeoff';
        if (moving) { o.bobP = (o.bobP || 0) + dt * (10 + o.spd * 0.02); o.still = 0; }
        else o.still = (o.still || 0) + dt;
        var bob = moving ? Math.sin(o.bobP) * SHBoard.BOB_PX : 0;
        if (o.wasMoving && o.still > 0.06 && pose.leg !== 'takeoff') {
            o.wasMoving = false;
            if (pose.a > 0.9) SHFx.squash(o.g.bodyN, 1, 1);           // lắng khi dừng: thân nhún, bánh đứng yên trên nhựa
        }
        if (moving) o.wasMoving = true;
        o.gX = X; o.gY = Y;                                            // điểm đất (tâm làn); gốc node = tâm khối, đặt sau tỉ lệ
        var ah = SHBoard.t9anc(o.orient || 'r')[2];
        var zz = -Math.round(Y * 0.5);
        if (o.z !== zz) { o.z = zz; o.node.setLocalZOrder(zz); }
        // hướng thân: cất cánh theo đúng tư thế; còn lại lọc thông thấp hướng nhìn trước (lag = lead -> giữa cua đúng tiếp tuyến)
        if (o.hd === undefined || pose.leg === 'takeoff' || !dt) o.hd = dir;
        else o.hd = wrap(o.hd + wrap(dirLA - o.hd) * Math.min(1, dt / SHBoard.HD_TAU));
        var dft = pose.cp >= 0 && pose.leg !== 'takeoff' ? -SHBoard.DRIFT * Math.sin(Math.PI * pose.cp) * Math.min(1, o.spd / 120) : 0;
        o.drift = (o.drift || 0) + (dft - (o.drift || 0)) * Math.min(1, dt * 14);
        var dsd = o.lastDir === undefined || !dt ? 0 : wrap(o.hd - o.lastDir);
        o.lastDir = o.hd;
        var leanT = pose.leg === 'takeoff' || !dt ? 0 : Math.max(-SHBoard.LEAN_MAX, Math.min(SHBoard.LEAN_MAX, -dsd / dt * 0.03));
        o.lean = (o.lean || 0) + (leanT - (o.lean || 0)) * Math.min(1, dt * 8);
        var res = this._taxiBlend(o, o.hd + o.drift, dt);
        // nhún thân trên bánh (mọi nhóm đang hiện: cặp trộn + vệt) — SAU khi chọn khung (vòng 13: trước đặt cho nhóm cũ rồi mới
        // đổi khung -> nhóm mới hiện với độ nhún cũ, tâm khối nhảy 1-2 px đúng khung đổi)
        for (var gk0 in o.grps) if (o.grps[gk0].node.isVisible()) o.grps[gk0].bodyN.setPosition(0, bob - ah);
        o.node.setRotation(-res + o.lean);
        if (pose.leg === 'takeoff' || o.node.getNumberOfRunningActions() === 0) o.node.setScale(o.sc * pose.s);
        o.node.setPosition(X, Y + ah * o.node.getScaleY());           // tâm khối cao h trên đất (bóp "bật dậy" quanh đáy)
        this._taxiFade(o, dt);
        this._spinWheels(o, dt, pose);
        o.node.setOpacity(Math.round(255 * pose.a));
        o.node.setVisible(pose.a > 0);
        return o.hd;
    },

    /** Điểm bánh sau trên màn (y lên): lùi k x dài máy bay từ điểm ground theo hướng màn dir (độ). */
    _rearOf: function (o, X, Y, dir, k, out) {
        var a = dir * Math.PI / 180;
        out.x = X - Math.cos(a) * o.len * k;
        out.y = Y - Math.sin(a) * o.len * k;
        return out;
    },

    // ------------------------------------------------------------------ vòng khung
    update: function (dt) {
        this._clock = (this._clock || 0) + dt;
        if (this._bsA) this._stepBanner(dt);
        if (this._cnt && this._cnt.length) this._stepCount(dt);
        var sim = this.sim, max = sim.cfg.max_ticks_per_frame, steps = 0;
        sim.paused = this.pops.length > 0;
        this._acc += Math.min(dt, 0.25);
        while (this._acc >= sim.dt && steps < max) {
            if (this.bot && !sim.paused) this.bot.step(sim);
            this._lerpSnap();                        // vòng 12: chụp chỗ logic TRƯỚC tick (vẽ nội suy giữa hai tick)
            sim.tick();
            this._acc -= sim.dt;
            steps++;
        }
        if (steps >= max) this._acc = 0;
        var ev = sim.drainEvents();
        for (var i = 0; i < ev.length; i++) this._onEvent(ev[i]);
        this._paintSand();
        // vòng 12 (anh 15/11 "xe cua, xin vào way vẫn giật"): tick logic cố định 1/60 s mà khung máy thật dài ngắn lệch
        // nhau (BlueStacks 10-25 ms, lâu lâu 30-150) -> mỗi khung chạy 0 / 1 / 2 tick, máy bay đứng rồi nhảy gấp đôi
        // (video skb1: bước 0 / 4 / 8 px xen kẽ). Vẽ ở thời điểm GIỮA hai tick (phần dư _acc): chỗ máy bay đi đều theo
        // thời gian thật, trễ <= 1 tick (16 ms). Chỉ đổi số đọc lúc vẽ, xong trả lại nguyên (logic không biết).
        this._lerpOn(Math.min(1, this._acc / sim.dt));
        this._paintStream();
        this._syncPark(dt);
        this._syncTrack(dt);
        this._lerpOff();
        this._syncHud();
        this._syncSlots();
        this._syncBoosters();
        SHSound.flow(sim.fly.count(), dt);
        this.guide.update(dt);
        if (this._endT >= 0) {
            this._endT -= dt;
            if (this._endT < 0) this._endNow();
        }
    },

    /**
     * Nội suy hình giữa hai tick (vòng 12). _lerpSnap chạy TRƯỚC mỗi tick: chụp số logic máy bay đang chạy (vòng: quãng s,
     * x, v, mergeAge; bãi pha OUT / ROUTE: px, py, routeT, outT, v) kèm số tick. Sau vòng tick, _lerpOn(a) đặt TẠM mỗi xe về
     * trước + (nay - trước) x a (a = phần dư _acc / dt) nếu ảnh chụp đúng tick ngay trước và cùng trạng thái (đổi trạng thái
     * trong tick vừa rồi = dùng số mới, khỏi nội suy hai thứ khác nghĩa); _lerpOff trả lại số thật. Vòng s quấn P.
     */
    _lerpSnap: function () {
        var sim = this.sim, tk = sim.tickCount, t = sim.track.cars, pc = sim.park.cars, i, c, q;
        for (i = 0; i < t.length; i++) {
            c = t[i];
            q = c._lq || (c._lq = [0, 0, 0, 0, 0, 0]);
            q[0] = tk; q[1] = c.state; q[2] = c.s; q[3] = c.x; q[4] = c.v; q[5] = c.mergeAge;
        }
        for (i = 0; i < pc.length; i++) {
            c = pc[i];
            if (c.state !== SHPark.OUT && c.state !== SHPark.ROUTE) continue;
            q = c._lq || (c._lq = [0, 0, 0, 0, 0, 0, 0]);
            q[0] = tk; q[1] = c.state; q[2] = c.px; q[3] = c.py; q[4] = c.routeT; q[5] = c.outT; q[6] = c.v;
        }
    },

    _lerpOn: function (a) {
        var sim = this.sim, tk = sim.tickCount - 1, T = sim.track, t = T.cars, pc = sim.park.cars, L = this._lrs || (this._lrs = []), i, c, q, r;
        L.length = 0;
        if (a >= 1) return;
        for (i = 0; i < t.length; i++) {
            c = t[i]; q = c._lq;
            if (!q || q[0] !== tk || q[1] !== c.state) continue;
            r = c._lr || (c._lr = [0, 0, 0, 0]);
            r[0] = c.s; r[1] = c.x; r[2] = c.v; r[3] = c.mergeAge;
            if (c.s !== undefined && q[2] !== undefined) {
                var ds = c.s - q[2];
                if (T.P) { if (ds < -T.P * 0.5) ds += T.P; else if (ds > T.P * 0.5) ds -= T.P; }
                c.s = q[2] + ds * a;
                if (T.P && c.s < 0) c.s += T.P;
            }
            if (this.ring && c.state === 0) c.x = T.onTop(c.s) ? T.xl + c.s : -1e5;   // = SHTrack._ringPlace
            else if (q[3] > -1e4 && c.x > -1e4) c.x = q[3] + (c.x - q[3]) * a;
            if (q[4] !== undefined) c.v = q[4] + (c.v - q[4]) * a;
            if (q[5] !== undefined && c.mergeAge !== undefined) c.mergeAge = q[5] + (c.mergeAge - q[5]) * a;
            L.push(c);
        }
        for (i = 0; i < pc.length; i++) {
            c = pc[i]; q = c._lq;
            if (!q || q[0] !== tk || q[1] !== c.state || (c.state !== SHPark.OUT && c.state !== SHPark.ROUTE)) continue;
            r = c._lr || (c._lr = [0, 0, 0, 0, 0]);
            r[0] = c.px; r[1] = c.py; r[2] = c.routeT; r[3] = c.outT; r[4] = c.v;
            c.px = q[2] + (c.px - q[2]) * a; c.py = q[3] + (c.py - q[3]) * a;
            c.routeT = q[4] + (c.routeT - q[4]) * a; c.outT = q[5] + (c.outT - q[5]) * a; c.v = q[6] + (c.v - q[6]) * a;
            c._lron = true;                                          // đang mang số nội suy (thứ tự logic: _etaL đọc số thật)
            L.push(c);
        }
    },

    _lerpOff: function () {
        var L = this._lrs, i, c, r;
        if (!L) return;
        for (i = 0; i < L.length; i++) {
            c = L[i]; r = c._lr;
            if (c.px !== undefined && r.length === 5) { c.px = r[0]; c.py = r[1]; c.routeT = r[2]; c.outT = r[3]; c.v = r[4]; c._lron = false; }
            else { c.s = r[0]; c.x = r[1]; c.v = r[2]; c.mergeAge = r[3]; }
        }
        L.length = 0;
    },

    /** Toạ độ stage (y lên) tâm máy bay sân đỗ id đang đỗ, null nếu đã đi. */
    _parkPos: function (id) {
        var cars = this.sim.park.cars;
        for (var i = 0; i < cars.length; i++) {
            if (cars[i].id !== id || cars[i].state !== SHPark.PARKED) continue;
            var p = this.sim.parkToScreen(cars[i].px, cars[i].py);
            return { x: p.x, y: this._sy(p.y) };
        }
        return null;
    },

    /**
     * Hướng dẫn màn 1 (anh 15/11 "nên thêm npc hướng dẫn cách chơi"; lượt 2: "tutorial phần nào thì phần đó sáng lên, nói về
     * tranh thì tranh và way sáng", "nói về tranh thì npc đứng thấp tránh đè vào way và đường băng"). Mỗi câu soi ĐÚNG phần
     * đang nói, tối cả HUD + hàng đạo cụ (over):
     *   1. NPC trên đường lăn, chân sát mép sân đỗ, chỉ xuống: SÂN ĐỖ (cả viền) sáng, tay + vòng soi máy bay hướng dẫn, chỉ
     *      chiếc đó bấm được;
     *   2. bấm xong NPC nhảy xuống ngay dưới đường lăn chỉ lên: TRANH + ĐƯỜNG LĂN + đường băng sáng;
     *   3. NPC nhảy lên lại (sát đáy tranh) chỉ lên: chỉ TRANH sáng -> cổ vũ rồi lui. Câu 2-3 tự sang (chạm bóng thoại = sang
     *      ngay). Soi = nâng nguyên khối vật lên trên lớp tối (không còn dải tối cắt thẳng, anh 15/11 "nhìn rõ hình vết cắt").
     */
    _tutStart: function () {
        var self = this, sim = this.sim;
        this._tutLock = true;
        this.guide.say({ pose: 'npc_point_d', text: SHText.tut_tap, at: 'above', dim: 'apron', over: true,
                         target: function () { return self._parkPos(sim.tutorialCarId); } });
    },

    _tutNext: function () {
        var self = this;
        this._tutLock = false;
        this.guide.say({ pose: 'npc_point_u', text: SHText.tut_sand, at: 'under', dim: ['pic', 'track'], over: true, lock: true, auto: 3.6,
                         next: function () {
                             self.guide.say({ pose: 'npc_point_u', text: SHText.tut_win, at: 'above', dim: 'pic', over: true, lock: true,
                                              auto: 3.6 });
                         } });
    },

    /** Mép dưới vòng đường lăn (stage y lên) = mép trên sân đỗ. */
    _loopBot: function () {
        var M4 = SHArt.GEO.map4;
        return this._sy((M4 ? M4.pieces.map4_loop.box[3] : 912) + (this.m4dy || 0));
    },

    /**
     * Chỗ đứng NPC hướng dẫn (chân, stage y lên) cao h px — gần phần đang nói mà không đè (anh 15/11). b0 / b1 = dải bóng
     * thoại được nằm (không lấn phần đang soi):
     *   above: trên đường lăn, chân sát mép trên sân đỗ, đầu dưới đáy tranh (nói về sân đỗ / tranh);
     *   under: ngay dưới đường lăn, đỉnh đầu cách mép dưới vòng 40 px (nói về đường lăn).
     */
    guideSpots: function (h) {
        var lb = this._loopBot(), bb = this.bb, bbBot = bb.getPositionY() - bb.getContentSize().height * bb.getScale() * 0.5;
        return { above: { x: 150, y: lb + 8, b0: lb + 6, b1: bbBot - 2 },
                 under: { x: 150, y: lb - 40 - h, b1: lb - 12 } };
    },

    /** Nút soi theo nhóm: nâng NGUYÊN KHỐI lên trên lớp tối (SHGuide._light). fxNode luôn kèm (sao / gợn không bị tối). */
    guideNodes: function (kinds) {
        var L = [this.fxNode], k, n = function (a) { for (var i = 0; i < a.length; i++) if (a[i] && L.indexOf(a[i]) < 0) L.push(a[i]); };
        for (k = 0; k < kinds.length; k++) {
            if (kinds[k] === 'apron') n((this.mapApron || []).concat([this.shadowNode, this.apronNode]));
            else if (kinds[k] === 'track') n((this.mapTrack || []).concat([this.skidNode, this.counterSp, this.streamNode, this.shadowT, this.slotPanel,
                                                                         this.lightNode, this.trackNode, this.stream && this.stream.node, this.pillNode]));
            else if (kinds[k] === 'pic') n([this.legs, this.sand && this.sand.node, this.bb, this.stream && this.stream.node]);
        }
        return L;
    },

    /** Toạ độ stage điểm soi máy bay đường lăn uid (trên nóc thân một chút), null khi chưa hiện. */
    _trackPt: function (uid) {
        var o = this.trackSp[uid];
        return o && o.node && o.node.isVisible() ? { x: o.node.getPositionX(), y: o.node.getPositionY() + 18 } : null;
    },

    /**
     * Máy bay cầu vồng vừa vào (anh 16/11 "giải thích thật dễ hiểu"): LẦN ĐẦU dùng (hồ sơ seen.guide_rainbow) NPC nói một câu,
     * đường lăn sáng + vòng soi bám theo đúng máy bay cầu vồng, tự lui sau AUTO giây (không khoá chạm); các lần sau chỉ bung
     * chữ "Rainbow Plane is coming!" như chữ khen.
     */
    _rainbowUse: function (uid) {
        var S = SHSave.get(), self = this;
        if (!this.tutLevel && !S.seen.guide_rainbow) {
            S.seen.guide_rainbow = true;
            SHSave.flush();
            this._guideKind = 'rainbow';
            this.guide.say({ pose: 'npc_point_u', text: SHText.guide_rainbow, at: SHBoard.RB_GUIDE_AT, dim: 'track', auto: SHBoard.RB_GUIDE_T,
                             rings: function () { var p = self._trackPt(uid); return p ? [p] : []; } });
        } else this._bigWord(SHText.rainbow_hint, SHBoard.RB_WORD_RGB, 1);
    },

    /** Chỉ dẫn đạo cụ chọn đích (anh 15/11: bỏ chữ khó nhìn -> làm tối, soi đích + NPC): Quick Fill = đường lăn, Wand = sân đỗ. */
    _boostGuide: function (K) {
        var self = this, sim = this.sim, tid = -1;
        if (K === SHSim.HAMMER) {
            this._guideKind = 'hammer';
            var trackPt = function (c) {
                var o = self.trackSp[c.uid];
                return o && o.node && o.node.isVisible() ? { x: o.node.getPositionX(), y: o.node.getPositionY() + 18 } : null;
            };
            this.guide.say({ pose: 'npc_point_u', text: SHText.guide_hammer, at: 'under', dim: 'track', target: function () {
                var cs = sim.track.cars, i, c, p;
                for (i = 0; i < cs.length; i++) if (cs[i].uid === tid && sim.hammerSelectable(cs[i])) c = cs[i];
                for (i = 0; !c && i < cs.length; i++) if (sim.hammerSelectable(cs[i]) && trackPt(cs[i])) { c = cs[i]; tid = c.uid; }
                p = c && trackPt(c);
                return p;
            }, rings: function () {                       // vòng soi quanh MỌI máy bay đường lăn chọn được (anh 15/11)
                var cs = sim.track.cars, out = [], i, p;
                for (i = 0; i < cs.length; i++) if (sim.hammerSelectable(cs[i]) && (p = trackPt(cs[i]))) out.push(p);
                return out;
            } });
        } else if (K === SHSim.WAND) {
            this._guideKind = 'wand';
            this.guide.say({ pose: 'npc_point_d', text: SHText.guide_wand, at: 'above', dim: 'apron', target: function () {
                var p = tid >= 0 ? self._parkPos(tid) : null;
                if (p) return p;
                var cs = sim.park.cars, pk = sim.park, i, any = -1;
                for (i = 0; i < cs.length && tid < 0; i++) {
                    if (cs[i].state !== SHPark.PARKED) continue;
                    if (any < 0) any = cs[i].id;
                    if (pk.blockersOf(cs[i]).length) tid = cs[i].id;     // máy bay đang bị chặn: chỗ đũa phép đáng dùng nhất
                }
                if (tid < 0) tid = any;
                return tid >= 0 ? self._parkPos(tid) : null;
            } });
        }
    },

    _onEvent: function (e) {
        var sim = this.sim, i, o;
        if (e.type === 'bounce') {
            delete this._tr[e.car];
            if (!this._bump[e.car]) {                 // không có cú húc theo hình (bot gọi thẳng sim): chớp đỏ ngay như cũ
                o = this._parkSpOf(e.car);
                if (o && o.body) SHFx.flashRed(o.body);
                SHSound.play('blocked');
            }
        } else if (e.type === 'arrive') {
            SHSound.play('arrive');
            // vòng 7: máy bay chạy tới bằng đường cong -> máy bay đường lăn hiện ngay (không bung) ở chỗ chuỗi hàng chờ (đường
            // cong đã nhắm đúng đuôi hàng); chỗ còn vướng thì vẫn ẩn tới khi thoáng như cũ (không bao giờ đè)
            var tr = this._tr[e.car];
            if (tr && e.uid) { this._arr[e.uid] = tr; tr.hold = e.uid; }     // giữ hình đường cong tới khi máy bay đường lăn hiện (vòng 11: bàn giao luôn sprite taxi9 tr.tx)
            else delete this._tr[e.car];
        } else if (e.type === 'toast') {
            if (e.key === 'buy_slot') this._slotPopup();
            else SHUi.toast(this.ui, SHText.toast_max_slot);
        } else if (e.type === 'prop_used') {
            var kind = SHBoard.KIND[e.prop], S = SHSave.get();
            if (kind && S.boost[kind] > 0) { S.boost[kind]--; SHSave.flush(); }
            SHSound.play(kind || 'booster');          // mỗi đạo cụ một tiếng: hammer / wand / rainbow
            if (this.boost[kind]) SHFx.pulse(this.boost[kind].node, this.boost[kind].node._sx || 1, 1.15);
            this._hint('');
            if (e.prop === SHSim.HAMMER && e.uid && this.trackSp[e.uid]) {
                var n = this.trackSp[e.uid].node;
                SHFx.pop(this.fxNode, 'fx_burst', n.getPositionX(), n.getPositionY() + 50, 0, 0.3, 0.9, 0.5, 60);
            }
            if (e.prop === SHSim.RAINBOW) this._rainbowUse(e.uid);
        } else if (e.type === 'tutorial_done') {
            this._tutNext();
        } else if (e.type === 'win') {
            this.guide.hide();
            this._endT = 0.6;
            this._endKind = 'win';
            this._hint('');
            this._winSave();
        } else if (e.type === 'lose') {
            this.guide.hide();
            this._endT = sim.cfg.rules.lose_popup_delay;
            this._endKind = 'lose';
            this._hint('');
            SHSound.play('lose');
            SHFx.shake(this.stage, 14, 0.35, this._ox, this._oy);
        } else if (e.type === 'revived') {
            this._lightCap = -1;
            SHSound.play('slot');
        }
    },

    _parkSpOf: function (id) {
        var cars = this.sim.park.cars;
        for (var i = 0; i < cars.length; i++) if (cars[i].id === id) return this.parkSp[i];
        return null;
    },

    /**
     * Khen theo chuỗi cất cánh (anh 15/11 "tiếp tục tuning cảm giác chơi cho thật đã, thật wow"): cất cánh cách chiếc trước
     * < PRAISE_GAP giây -> chuỗi +1; từ chiếc thứ 2 bung chữ Nice! / Great! / Awesome! / Amazing! (mỗi bậc một màu) ở phần
     * dưới tranh (chỗ mắt đang nhìn hạt bay; không đè làn trên) + sao loé, rồi bay lên mờ dần. Chữ vẽ cỡ 80 nghỉ ở PRAISE_S
     * (bung tới 1, cấm phóng chữ TTF > 1: mờ).
     */
    _praise: function () {
        var gap = this._clock - (this._lastTO === undefined ? -99 : this._lastTO);
        this._lastTO = this._clock;
        this._streak = gap < SHBoard.PRAISE_GAP ? (this._streak | 0) + 1 : 1;
        if (this._streak < 2 || this.sim.won) return;
        var W = SHText.praise, k = Math.min(W.length, this._streak - 1) - 1;
        this._bigWord(W[k], SHBoard.PRAISE_RGB[k], k);
        SHSound.play(k >= 2 ? 'win' : 'coin');
    },

    /**
     * Chữ to bung ở phần dưới tranh rồi bay lên mờ dần + sao loé (+ tia khi k >= 1): chữ khen chuỗi cất cánh / chữ báo máy bay
     * cầu vồng. Vẽ cỡ PRAISE_PX nghỉ ở PRAISE_S x (chữ dài thì nhỏ lại cho vừa WORD_W), bung tới tối đa 1 (cấm phóng TTF > 1).
     */
    _bigWord: function (str, rgb, k) {
        var bb = this.bb, x = bb.getPositionX(), y = bb.getPositionY() - bb.getContentSize().height * bb.getScale() * 0.18;
        if (this._praiseN && cc.sys.isObjectValid(this._praiseN) && this._praiseN.getParent()) this._praiseN.removeFromParent(true);
        var lb = SHArt.label(str, SHBoard.PRAISE_PX, { color: rgb });
        var s1 = Math.min(1, SHBoard.WORD_W / Math.max(1, lb.textW())), s0 = SHBoard.PRAISE_S * s1;
        if (lb.setCascadeOpacityEnabled) lb.setCascadeOpacityEnabled(true);
        lb.setPosition(x, y);
        lb.setScale(s0 * 0.3);
        lb.setRotation(-9);
        this.stage.addChild(lb, 95);
        this._praiseN = lb;
        lb.runAction(cc.sequence(
            cc.spawn(cc.scaleTo(0.22, s1).easing(cc.easeBackOut()), cc.rotateTo(0.22, 3)),
            cc.spawn(cc.scaleTo(0.12, s0), cc.rotateTo(0.12, 0)),
            cc.delayTime(0.5 + 0.08 * k),
            cc.spawn(cc.moveBy(0.4, cc.p(0, 70)).easing(cc.easeIn(2)), cc.fadeOut(0.4)),
            cc.removeSelf()));
        for (var i = 0; i < 3 + k; i++) {
            var a = (i / (3 + k)) * Math.PI * 2 + Math.random() * 0.5, r = 120 + 40 * Math.random();
            SHFx.pop(this.fxNode, 'fx_star', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.45, 0, 0.12, 0.45 + 0.08 * k, 0.45, 120);
        }
        if (k >= 1) SHFx.pop(this.fxNode, 'fx_rays', x, y, 0, 0.3, 1.1 + 0.15 * k, 0.55, 40);
    },

    /** Mốc tiến độ 25 / 50 / 75 %: sao loé rải trên tranh, tấm HUD + chữ LEVEL nhún, tiếng chuông. */
    _milestone: function () {
        var bb = this.bb, cs = bb.getContentSize(), sc = bb.getScale(), w = cs.width * sc * 0.8, h = cs.height * sc * 0.7;
        for (var i = 0; i < 7; i++) {
            SHFx.pop(this.fxNode, 'fx_star', bb.getPositionX() + (Math.random() - 0.5) * w, bb.getPositionY() + (Math.random() - 0.5) * h,
                     0, 0.1, 0.5 + Math.random() * 0.25, 0.5 + Math.random() * 0.2, 90);
        }
        if (this.hudPanel) SHFx.pulse(this.hudPanel, this.hudPanel.getScaleX(), 1.06);
        SHFx.pulse(this.lvLabel, this.lvLabel.getScaleX(), 1.15);
        SHSound.play('slot');
    },

    _hint: function (s) {
        this.hint.setVisible(!!s);
        if (s) this.hint.setText(s);
        if (!s && this._guideKind) { this._guideKind = ''; this.guide.hide(); }
    },

    // ------------------------------------------------------------------ chạm
    _touch: function (phase, loc) {
        var U = this.ui;
        if (SHUi.route(U, phase, loc.x / U.K - U.SX, loc.y / U.K)) return true;
        var x = (loc.x - this._ox) / this._ks, y = (loc.y - this._oy) / this._ks;     // màn -> stage (banner: dời / thu)
        if (phase === 'began') {
            this._down = SHUi.hitList(this.btns, x, y);
            if (this._down) {
                var n = this._down.node;
                n.runAction(cc.scaleTo(0.06, (n._sx || 1) * 0.92, (n._sy || 1) * 0.92));
                return true;
            }
            this._tapWorld(x, y);
            return true;
        }
        if (phase === 'ended' && this._down) {
            var d = this._down;
            this._down = null;
            SHFx.squash(d.node, d.node._sx || 1, d.node._sy || 1);
            if (SHUi.hitList(this.btns, x, y) === d) { SHSound.play('button'); d.cb(); }
        }
        return true;
    },

    _tapWorld: function (x, y) {
        var sim = this.sim;
        if (sim.won || sim.lost || this._endT >= 0) return;
        var wy = this.HH - y, p = sim.screenToPark(x, wy), c0 = sim.park.carAt(p.x, p.y);
        if (this.guide.locked()) { this.guide.tapAny(); return; }   // NPC đang giảng (màn 1 bước 2-3): không bấm máy bay
        if (!c0 && this.guide.tapAt(x, y)) return;      // NPC đứng thấp đè sân đỗ: chạm trúng máy bay vẫn là bấm máy bay
        if (this._tutLock && sim.tutorialActive && (!c0 || c0.id !== sim.tutorialCarId)) {
            if (c0 && this.guide.npc) SHFx.squash(this.guide.npc, this.guide.npc.getScaleX());   // NPC nhắc: bấm đúng chiếc đang chỉ
            return;
        }
        var r = sim.tapScreen(x, wy);
        if (r === 'go') this._launched(c0 && c0.state === SHPark.OUT ? c0 : null);
    },

    /**
     * Máy bay vừa được bấm đi (sim đã chuyển OUT). Bị chặn (đường ra quét hộp va chạm vướng xe đứng) -> lên kế hoạch HÚC
     * NHẸ theo HÌNH (vòng 7, anh: "nên cho máy bay húc nhẹ vào máy bay cản phía trước và rung nhẹ ... như game gốc"):
     * chạy theo mũi tên tới đúng chỗ hình chiếm chỗ chạm xe chắn đầu tiên, nhún, lùi về. Sim vẫn bật lại ngay (GR 1.3).
     */
    _launched: function (c) {
        SHSound.play('tap');
        if (!c) return;
        delete this._bump[c.id];
        var b = this._bumpPlan(c);
        if (b) this._bump[c.id] = b;
    },

    /** Kế hoạch húc: quãng d (đơn vị bãi) tới khi hình chiếm chỗ (foot) chạm hình xe chắn gần nhất trên đường ra. */
    _bumpPlan: function (c) {
        var pk = this.sim.park, bl = pk.blockersOf(c);
        if (!bl.length) return null;
        var fm = pk.footprint(c), best = null, bd = Infinity, i, d;
        var L = Math.sqrt((c.exitX - c.hx) * (c.exitX - c.hx) + (c.exitY - c.hy) * (c.exitY - c.hy));
        for (i = 0; i < bl.length; i++) {
            var b = bl[i], fb = pk.footprint(b);
            for (d = 0; d <= L && d < bd; d += 2) {
                if (SHPark.obbOverlap(c.hx + c.f.x * d, c.hy + c.f.y * d, c.r, c.f, fm.fw, fm.fl, b.hx, b.hy, b.r, b.f, fb.fw, fb.fl)) {
                    bd = d; best = b;
                    break;
                }
            }
        }
        if (!best) { best = bl[0]; bd = 0; }
        var dt = Math.max(0, bd - 2), ps = this.sim.parkScale;
        return { t: 0, d: dt, tOut: Math.max(0.16, Math.min(SHBoard.BUMP_OUT, 0.12 + dt * ps / 2400)), tHit: 0.07,
                 tBack: SHBoard.BUMP_BACK, hit: best, fired: false, fl: fm.fl };
    },

    /** Một khung của cú húc (máy bay giữ hướng đỗ; z nổi trên bãi). */
    _stepBump: function (c, o, b, dt) {
        b.t += dt;
        var T1 = b.tOut, T2 = T1 + b.tHit, T3 = T2 + b.tBack, d, u;
        if (b.t < T1) { u = b.t / T1; d = b.d * u * u; }                          // tăng tốc vào xe chắn
        else if (b.t < T2) { d = b.d; if (!b.fired) { b.fired = true; this._bonk(c, o, b); } }
        else if (b.t < T3) { u = (b.t - T2) / b.tBack; d = b.d * (1 - u) * (1 - u); }   // lùi về, chậm dần
        else { d = 0; delete this._bump[c.id]; }
        if (!b.fired && b.t >= T1) { b.fired = true; this._bonk(c, o, b); }
        var sp = this.sim.parkToScreen(c.hx + c.f.x * d, c.hy + c.f.y * d);
        o.node.setPosition(sp.x, this._sy(sp.y));
        this._parkView(o, c.angle);
        this._zUp(o, this._bump[c.id] ? 1 : 0, c);
        o.state = -1;                                                              // khung sau: sim đặt lại chỗ
    },

    /** Chạm xe chắn: nhún dọc hướng chạy, chớp đỏ, xe chắn giật nhẹ theo hướng bị húc, bụi + sao, rung máy, tiếng. */
    _bonk: function (c, o, b) {
        var k = b.d + b.fl, s = this.sim.parkToScreen(c.hx + c.f.x * k, c.hy + c.f.y * k), X = s.x, Y = this._sy(s.y);
        var FX9 = SHArt.GEO.taxi9.fx;
        SHFx.anim(this.fxNode, FX9.bonk, X, Y, 0, 0.7, 0.06, 0, false, 0, 6);         // sao vàng + bụi (4 nhịp, sh_taxi9)
        SHFx.anim(this.fxNode, FX9.dust, X - c.f.x * 10, Y + c.f.y * 10 - 6, 0, 0.4, 0.07, 0, c.f.x > 0, -c.f.x * 18, c.f.y * 18);
        var hz = Math.abs(c.f.x) > Math.abs(c.f.y), n = o.node;
        n.stopActionByTag && n.stopActionByTag(71);
        var a = cc.sequence(cc.scaleTo(0.05, hz ? 0.86 : 1.1, hz ? 1.1 : 0.86), cc.scaleTo(0.12, 1, 1));
        a.setTag(71);
        n.runAction(a);
        if (o.body) SHFx.flashRed(o.body);
        var ob = this._parkSpOf(b.hit.id);
        if (ob && ob.node) {
            var px = SHBoard.BUMP_NUDGE, dx = c.f.x * px, dy = -c.f.y * px;
            ob.node.stopActionByTag && ob.node.stopActionByTag(74);
            var nd = cc.sequence(cc.moveBy(0.05, cc.p(dx, dy)), cc.moveBy(0.08, cc.p(-dx * 1.5, -dy * 1.5)), cc.moveBy(0.07, cc.p(dx * 0.5, dy * 0.5)));
            nd.setTag(74);
            ob.node.runAction(nd);
        }
        SHSound.play('blocked');
        SHSound.play('bonk');
        SHSound.vibrate('bump');
    },

    /** z của máy bay bãi: đang chạy / húc thì nổi trên mọi máy bay đỗ; đứng thì về z theo hàng. */
    _zUp: function (o, up, c) {
        var z = up ? 100000 + c.id : Math.round(c.hy);
        if (o.zz !== z) { o.zz = z; o.node.setLocalZOrder(z); }
    },

    /**
     * Đích trên vòng của máy bay đang chạy vào (quãng u của đường về, SHRoad): đuôi hàng chờ hiện tại (sau máy bay chờ
     * cuối một khoảng hàng chờ), không có hàng chờ thì đầu làn trên (vào thẳng) / chỗ đứng chờ đầu hàng (làn trên chưa đủ khe).
     */
    _transitTarget: function (c) {
        var R = this.road, t = this.sim.track, q = t.queue, u, me = this._lenOf(c), i;
        if (q.length) {
            var last = q[q.length - 1], ul = this._vu[last.uid];
            if (ul === undefined) ul = R._res && R._res[last.uid] ? R._res[last.uid][0] : R.total;
            u = ul - Math.max(SHBoard.QUEUE_GAP, (this._lenOf(last) + me) * 0.5 + R.queuePad);
        } else {
            var minX = Infinity;
            for (i = 0; i < t.cars.length; i++) if (t.cars[i].x < minX) minX = t.cars[i].x;
            var span = (c.seats >= t.largeMin ? t.spanLarge : t.spanSmall) * t.ringScale;
            var need = (span + t.ringScale * t.spanLarge) * 0.5, have = minX === Infinity ? need : minX - t.leftX;
            u = have >= need ? R.uOfX(t.leftX) : R.total - (need - have);
        }
        return Math.max(R.total * 0.35, Math.min(R.uOfX(t.leftX), u));
    },

    /**
     * Một khung máy bay đang chạy từ mép bãi vào vòng (pha ROUTE của sim, vòng 7). Đường đi (px màn, y xuống), dựng lại mỗi
     * khung vì đích di động (hàng chờ dịch):
     *   1. Catmull-Rom qua: điểm ra mép bãi -> tiếp mũi tên 40 px -> các góc biên bãi (ra mép trái / phải / dưới; kẹp trong
     *      viền sân đỗ, không chạy ra ngoài màn) -> NHẬP làn dưới (điểm M trên làn dưới ngay bên trái chỗ ra, tiếp tuyến làn);
     *   2. từ M chạy ĐÚNG tâm đường về (SHRoad, chiều xe chạy: làn dưới sang trái -> cua trái -> đầu làn trên) tới đích u =
     *      đuôi hàng chờ / đầu làn trên (_transitTarget) — không băng qua dải cỏ, không chạy ngược làn.
     * Tiến độ Hermite theo c.routeT (giữ tốc độ cuối pha 1, dừng êm ở đích); khung apron9 theo hướng tiếp tuyến (8 hướng);
     * nửa cuối thu dần về cỡ máy bay đường lăn; bụi bánh.
     */
    _stepTransit: function (c, o, dt) {
        var sim = this.sim, R = this.road, tr = this._tr[c.id], i, p;
        if (!tr) tr = this._tr[c.id] = { u: 0, dustT: 0 };
        if (this.ring) { this._stepRingTransit(c, o, dt, tr); return; }
        tr.u = this._transitTarget(c);
        var PB = sim.cfg.layout.park_box, xa = PB.x + 34, xb = PB.x + PB.w - 34, yb = PB.y + PB.h - 12, off = SHBoard.TAXI_H * 0.45;
        function clampP(x, y) { return [Math.max(xa, Math.min(xb, x)), Math.min(yb, y)]; }
        var P = [], e = sim.parkToScreen(c.rx0, c.ry0), topY = sim.park.rect.y;
        P.push(clampP(e.x, e.y));
        P.push(clampP(e.x + c.f.x * 40, e.y + c.f.y * 40));
        for (i = 0; i < c.route.length; i++) {
            var atTop = Math.abs(c.route[i][1] - topY) < 0.5;
            if (atTop && c.exitEdge === 'top') break;
            p = sim.parkToScreen(c.route[i][0], c.route[i][1]);
            P.push(clampP(p.x, p.y));
            if (atTop) break;
        }
        // điểm nhập làn dưới: bên trái chỗ ra 50 px (xe làn dưới chạy sang trái), không quá đích
        var last = P[P.length - 1], um = Math.min(tr.u, R.uOfBottomX(Math.min(last[0] - 50, R.vr)));
        var a = this._ta || (this._ta = { x: 0, y: 0, rot: 0 });
        R.posAt(um, a);
        var mx = a.x, my = this._laneY(a.y, a.x) - off, mdx = Math.sin(a.rot * Math.PI / 180), mdy = -Math.cos(a.rot * Math.PI / 180);
        var gap = Math.sqrt((mx - last[0]) * (mx - last[0]) + (my - last[1]) * (my - last[1])), k2 = Math.min(70, gap * 0.45);
        P.push([mx - mdx * k2, my - mdy * k2]);
        P.push([mx, my]);
        var self = this;
        this._drawRoute(c, o, dt, tr, P, function (add) {
            // phần 2: theo đúng tâm đường về từ M tới đích (bước 12 px)
            for (var uu = um + 12; uu < tr.u + 6; uu += 12) {
                R.posAt(Math.min(uu, tr.u), a);
                add(a.x, self._laneY(a.y, a.x) - off);
            }
        });
    },

    /**
     * Hàng chờ vòng C HAI PHÍA (vòng 11): danh sách {uid, len, side} theo thứ tự FIFO của logic; quãng chờ của phần tử i
     * (_queueDist) = sau máy bay gần nhất CÙNG PHÍA đứng trước nó (không có thì sau đầu hàng, phần tử 0 ở vạch dừng) nửa
     * dài hai chiếc + RING_QPAD -> hai dãy chờ trái / phải cùng chụm về đường nối, không máy bay nào phải chạy ngược mũi tên.
     */
    _queueList: function () {
        var q = this.sim.track.queue, L = this._ql || (this._ql = []), i;
        L.length = 0;
        for (i = 0; i < q.length; i++) {
            var uid = q[i].uid, sd = this._qside[uid], ta;
            if (sd === undefined) { ta = this._arr[uid]; sd = ta && ta.side !== undefined ? ta.side : 0; }   // hình còn đang vào (giữ ở _arr)
            L.push({ uid: uid, len: this._lenOf(q[i]), side: sd });
        }
        return L;
    },

    /**
     * Thứ tự logic hàng chờ theo HÌNH (14/11): hai máy bay bãi cùng phía tới gần như cùng lúc (chuyến dài / ngắn) thì logic có
     * thể xếp A trước B trong khi trên hình B đã đứng gần vạch hơn (hình không cho vượt nhau) -> tới lượt A nhập vòng, A chạy
     * XUYÊN qua B (banner-test: màn 25 khổ 2160, khung đè 0,04). Hai máy bay cùng phía đều đang đứng chờ trên hình mà thứ tự
     * ngược thì đổi chỗ trong track.queue (cả hai đã QUEUED: chỉ đổi chiếc nào nhập trước, luật hàng chờ không đổi).
     */
    _queueOrder: function () {
        var q = this.sim.track.queue, vq = this._vq, qs = this._qside, i, j;
        for (i = 0; i < q.length; i++) {
            var a = vq[q[i].uid];
            if (a === undefined) continue;
            for (j = i + 1; j < q.length; j++) {
                var b = vq[q[j].uid];
                if (b === undefined || (qs[q[j].uid] || 0) !== (qs[q[i].uid] || 0) || b >= a - 1) continue;
                var t = q[i]; q[i] = q[j]; q[j] = t;
                a = b;
            }
        }
    },

    _queueDist: function (list, i) {
        if (i <= 0) return 0;
        var me = list[i], j = i - 1;
        while (j > 0 && list[j].side !== me.side) j--;
        // sau dau hang KHAC phia: them RING_QPAD_X — hai duong cho gap nhau vuong goc o goc duong noi, quang theo duong ngan
        // hon khoang cach hinh (mui may bay lan tren cham canh may bay dang len duong noi)
        return this._queueDist(list, j) + (list[j].len + me.len) * 0.5 + SHBoard.RING_QPAD + (list[j].side !== me.side ? SHBoard.RING_QPAD_X : 0);
    },

    /**
     * Thời gian logic còn lại tới lúc máy bay bãi c "tới" (arrive -> vào hàng chờ), tính đúng công thức SHPark (chỉ đọc, không
     * đổi logic): ROUTE = (1 - routeT) x routeDur; OUT = tới mép (quãng còn lại / tốc độ có tăng tốc) rồi routeDur =
     * max(routeMin, trip - outT) với trip = min(tripMax, tripT0 + tripK x (ra mép + đường về cổng)). Thứ tự tới = thứ tự xếp
     * hàng -> thứ tự HÌNH trên dãy chờ phải theo đúng nó (_before).
     */
    _etaOf: function (c) {
        var pk = this.sim.park;
        if (c.state === SHPark.ROUTE) return (1 - c.routeT) * Math.max(1e-3, c.routeDur);
        if (c.state !== SHPark.OUT) return c.state === SHPark.GONE ? -1 : 1e9;
        var dx = c.exitX - c.px, dy = c.exitY - c.py, d = Math.sqrt(dx * dx + dy * dy), v0 = c.v, vm = pk.speed, a = pk.outAccel, tx;
        if (a > 0 && v0 < vm) {
            var dAcc = (vm * vm - v0 * v0) / (2 * a);
            tx = d <= dAcc ? (Math.sqrt(v0 * v0 + 2 * a * d) - v0) / a : (vm - v0) / a + (d - dAcc) / vm;
        } else tx = d / Math.max(1e-3, v0 || vm);
        var tr = this._tr[c.id];
        if (!tr || tr.trip === undefined) {
            var lo = Math.sqrt((c.exitX - c.hx) * (c.exitX - c.hx) + (c.exitY - c.hy) * (c.exitY - c.hy)), L = 0, x0 = c.exitX, y0 = c.exitY;
            var rt = SHPark.routeToEntry(c.exitX, c.exitY, c.exitEdge, pk.rect, pk.entry), k;
            for (k = 0; k < rt.length; k++) { L += Math.sqrt((rt[k][0] - x0) * (rt[k][0] - x0) + (rt[k][1] - y0) * (rt[k][1] - y0)); x0 = rt[k][0]; y0 = rt[k][1]; }
            var trip = Math.min(pk.tripMax > 0 ? pk.tripMax : 9, pk.tripT0 + pk.tripK * (lo + L));
            if (!tr) return Math.max(tx + pk.routeMin, trip - c.outT);
            tr.trip = trip;
        }
        return Math.max(tx + pk.routeMin, tr.trip - c.outT);
    },

    /**
     * ETA theo số logic THẬT (vòng 12b, sửa đè nhau màn 25 khổ 1080 x 2340): đang vẽ nội suy (_lerpOn) thì tạm trả px / py /
     * routeT / outT / v thật. Trước: xe vừa đổi pha trong tick (không nội suy, số MỚI) so với xe đang nội suy (số trễ tới 1 tick)
     * -> hai xe tới cách nhau < 1 tick đảo thứ tự đúng 1 khung -> máy bay bãi bên kia được thả (tr.u0 chốt), lăn vào vạch dừng
     * trong khi xe tới trước nó về logic còn trên đường chờ phía này -> nhập vòng xuyên qua nó.
     */
    _etaL: function (c) {
        var r = c._lron ? c._lr : null;
        if (!r) return this._etaOf(c);
        var px = c.px, py = c.py, rt = c.routeT, ot = c.outT, v = c.v, e;
        c.px = r[0]; c.py = r[1]; c.routeT = r[2]; c.outT = r[3]; c.v = r[4];
        e = this._etaOf(c);
        c.px = px; c.py = py; c.routeT = rt; c.outT = ot; c.v = v;
        return e;
    },

    /** a tới (vào hàng) trước c? (cùng tick: theo thứ tự mảng xe bãi, đúng thứ tự sự kiện arrive của SHPark) */
    _before: function (a, c) {
        // vòng 12c: so theo TICK tới (SHPark cộng routeT mỗi tick, xe tới cùng tick vào hàng theo thứ tự mảng) — trước so ETA
        // giây với ngưỡng 1 ms: hai xe tới cùng tick mà ETA lệch > 1 ms -> đoán ngược thứ tự (màn 15 / 16 khổ 1080 x 1920: xe
        // sau được thả trước, tới vạch trước, xe nhập trước về logic chạy xuyên qua nó, tỉ lệ 0,03)
        var ka = this._arrTick(a), kc = this._arrTick(c), cars = this.sim.park.cars;
        if (ka !== kc) return ka < kc;
        return cars.indexOf(a) < cars.indexOf(c);
    },

    /**
     * Số tick logic còn lại tới lúc máy bay bãi c "tới" (-1 = đã tới). Vòng 13: pha ROUTE lặp ĐÚNG phép cộng của SHPark
     * (routeT = min(1, routeT + dt / routeDur) tới khi >= 1, từ số logic thật) — ceil(eta / dt) lệch 1 tick khi routeDur là bội
     * của dt (1,15 s = 69 tick: cộng dồn số thực ra 0,99999 < 1 -> SHPark tới ở tick 70): hai xe tới CÙNG tick bị đoán ngược
     * -> xe đi trước về logic đứng chờ ở mép bãi, xe sau lăn lên chắn đường, logic thả xe trước thì hình nó nhập xuyên qua
     * (màn 25 khổ 1080 x 1920 banner 150: 10 khung, chồng tới 3 400 px2). Pha OUT: ceil(eta / dt) như cũ (còn xa).
     */
    _arrTick: function (c) {
        var dt = this.sim.dt, n = 0;
        if (c.state === SHPark.ROUTE && this.sim.park.tripT0 > 0) {
            var r = c._lron ? c._lr[2] : c.routeT;
            while (r < 1 && n < 100000) { r = Math.min(1, r + dt / Math.max(1e-3, c.routeDur)); n++; }
            return n;
        }
        var e = this._etaL(c);
        return e < 0 ? -1 : Math.ceil(e / dt - 1e-6);
    },

    /** Quãng chờ (phía tr.side) của máy bay bãi c đang chạy vào: sau hàng chờ + các máy bay bãi sẽ tới trước nó (_before). */
    _transitQ: function (c, tr) {
        var L = this._queueList(), cars = this.sim.park.cars, ahead = this._qah || (this._qah = []), i, self = this;
        if (c.state === SHPark.GONE) {                   // logic đã xếp hàng (hình còn đang vào làn): chỗ theo đúng thứ tự hàng; đã nhập = vạch dừng
            for (i = 0; i < L.length; i++) if (L[i].uid === tr.hold) return this._queueDist(L, i);
            return 0;
        }
        ahead.length = 0;
        for (i = 0; i < cars.length; i++) {
            var a = cars[i];
            if (a === c || (a.state !== SHPark.ROUTE && a.state !== SHPark.OUT) || !this._before(a, c)) continue;
            ahead.push(a);
        }
        ahead.sort(function (p, q) { return self._before(p, q) ? -1 : 1; });
        for (i = 0; i < ahead.length; i++) {
            var ta = this._tr[ahead[i].id];
            L.push({ uid: 0, len: this._lenOf(ahead[i]), side: ta && ta.side !== undefined ? ta.side : this._sideOf(ahead[i]) });
        }
        L.push({ uid: 0, len: this._lenOf(c), side: tr.side });
        return this._queueDist(L, L.length - 1);
    },

    /** Phía hàng chờ máy bay bãi sẽ tới theo mép ra (trước khi dựng đường): trái / phải; dưới / trên theo nửa bãi. */
    _sideOf: function (c) {
        if (c.exitEdge === 'left') return 0;
        if (c.exitEdge === 'right') return 1;
        var e = this.sim.parkToScreen(c.exitX, c.exitY), G = this.geo.ring;
        return e.x < (c.exitEdge === 'top' ? G.joinX : (G.ringLeft + G.ringRight) * 0.5) ? 0 : 1;
    },

    /**
     * Đường hình của máy bay bãi chạy vào vòng (vòng 11): điểm ra mép bãi e (tiếp tuyến = mũi tên) -> lượn Hermite vào điểm
     * nhập làn vòng quanh bãi (SHRoad.lanePts: tâm làn, chiều theo mũi tên art, góc = cung cornerR) -> theo làn tới vạch
     * dừng (quãng L0). Lưu điểm (x, y), quãng S, hướng tiếp tuyến D (độ màn, không bó), trọng số tốc độ W (góc bo chậm
     * theo hồ sơ tốc độ trần góc, vòng 12), trần tốc độ từng đỉnh VC, bảng thời gian T. Chỗ dừng thật = L0 - quãng chờ q (dời
     * êm, _stepRingTransit).
     */
    _ringPath: function (c, tr) {
        var sim = this.sim, R = this.road, e = sim.parkToScreen(c.exitX, c.exitY), h = sim.parkToScreen(c.hx, c.hy);
        var lane = R.lanePts(c.exitEdge, e.x, e.y, SHBoard.TR_AHEAD, this._lp || (this._lp = []));
        var X = [], Y = [], A = [], i, j, n;
        var E0 = lane[0], E1 = lane.length > 1 ? lane[1] : null, D = Math.sqrt((E0.x - e.x) * (E0.x - e.x) + (E0.y - e.y) * (E0.y - e.y));
        var tx = E1 ? E1.x - E0.x : c.f.x, ty = E1 ? E1.y - E0.y : c.f.y, tl = Math.sqrt(tx * tx + ty * ty) || 1;
        tx /= tl; ty /= tl;
        // đoạn "dừng chờ" trước mép: TR_HOLD px cuối của đường ra (trong bãi, trên chính tia mũi tên) -> máy bay phải nhường thì
        // HÌNH dừng ở đây (ngoài làn), logic vẫn chạy tới e (_placeOut)
        tr.dE = Math.sqrt((e.x - h.x) * (e.x - h.x) + (e.y - h.y) * (e.y - h.y));
        var hb = Math.min(SHBoard.TR_HOLD, tr.dE), nsw = 0;
        X.push(e.x - c.f.x * hb); Y.push(e.y - c.f.y * hb); A.push(2);
        if (D > 3) {                                                 // lượn vào: Hermite e (tiếp tuyến mũi tên) -> E0 (tiếp tuyến làn)
            var k0 = 0.35 * D, k1 = 0.9 * D, m = Math.max(4, Math.round(D / 8));
            for (j = 0; j < m; j++) {
                var t = j / m, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
                X.push(h00 * e.x + h10 * k0 * c.f.x + h01 * E0.x + h11 * k1 * tx);
                Y.push(h00 * e.y + h10 * k0 * c.f.y + h01 * E0.y + h11 * k1 * ty);
                A.push(2);
            }
            nsw = m;
        } else { X.push(e.x); Y.push(e.y); A.push(2); nsw = 1; }
        nsw += 1;
        for (i = 0; i < lane.length; i++) { X.push(lane[i].x); Y.push(lane[i].y); A.push(lane[i].arc); }
        n = X.length;
        // vòng 12: làm trơn cả đường vào (bước TR_SM_H px, hộp TR_SM_R mẫu x 3 lượt): góc bo r 33,5 của vòng quanh bãi thành cua
        // r ~50 (đỉnh cắt vào ~16 px, vẫn trong làn 43 px) -> cùng tốc độ thân quay chậm hơn 1,5 lần; đoạn lượn mép bãi -> làn
        // hết gãy. Quãng THÔ từng mẫu tr.SR giữ đúng toạ độ hàng chờ (đường chờ SHRoad vẫn theo tâm làn): _qOf / _sOfQ.
        var RS0 = [0], dx, dy;
        for (i = 1; i < n; i++) { dx = X[i] - X[i - 1]; dy = Y[i] - Y[i - 1]; RS0.push(RS0[i - 1] + Math.sqrt(dx * dx + dy * dy)); }
        // chỉ làm trơn TỪ mép e (đoạn dừng chờ trên tia ra giữ nguyên thẳng: apron9 nhìn từ trên còn hiện ở đó, không được cong /
        // đổi khung 8 hướng; pha OUT nối tiếp đúng tia), phản xạ lẻ ở e giữ tiếp tuyến mũi tên
        var X1 = X.slice(1), Y1 = Y.slice(1), RS1 = [], A0 = A, stp;
        for (i = 1; i < n; i++) RS1.push(RS0[i] - RS0[1]);
        var PS = SHBoard.smoothPts(X1, Y1, RS1, SHBoard.TR_SM_H, SHBoard.TR_SM_R);
        for (i = 0; i < PS.R.length; i++) PS.R[i] += RS0[1];
        PS.X.unshift(X[0]); PS.Y.unshift(Y[0]); PS.R.unshift(0);
        X = PS.X; Y = PS.Y; n = X.length; A = []; stp = (PS.R[n - 1] - RS0[1]) / Math.max(1, n - 2);
        for (i = 0, j = 0; i < n; i++) { while (j < A0.length - 2 && RS0[j + 1] <= PS.R[i]) j++; A.push(A0[j]); }
        var iE = 1, iSw = Math.min(n - 1, Math.max(iE, 1 + Math.round((RS0[nsw] - RS0[1]) / Math.max(1e-6, stp))));
        var S = [0], Dg = [], W = [], T = [0];
        for (i = 1; i < n; i++) { dx = X[i] - X[i - 1]; dy = Y[i] - Y[i - 1]; S.push(S[i - 1] + Math.sqrt(dx * dx + dy * dy)); }
        for (i = 0; i < n; i++) {                                    // hướng tiếp tuyến tại đỉnh (trung bình hai đoạn), không bó (nội suy được)
            var p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1);
            Dg.push(Math.atan2(-(Y[q] - Y[p]), X[q] - X[p]) * 180 / Math.PI);
        }
        Dg[0] = Math.atan2(-c.f.y, c.f.x) * 180 / Math.PI;
        for (i = 1; i < n; i++) { while (Dg[i] - Dg[i - 1] > 180) Dg[i] -= 360; while (Dg[i] - Dg[i - 1] < -180) Dg[i] += 360; }
        // hệ số tốc độ hình (thời gian "uốn" T cho dẫn Hermite): vòng 12 = hồ sơ tốc độ thật — trần góc _cornerV + dốc phanh /
        // tăng tốc TR_BRK hai phía, chia TR_VREF (trước: góc bo 0,42 dốc 40 px -> đích Hermite hụt tốc 25 000 px/s2, hình bám
        // theo thì khựng; hình chậm ở góc hơn đích thì trễ logic rồi nhập vòng từ xa = nhập rất nhanh). Đoạn lượn trần TR_W_SWING.
        // v² hồ sơ = min_j (VC_j² + 2 TR_BRK |S_j - S_i|): hai lượt xuôi / ngược O(n) (trước vòng đôi O(n²): ~12 ms mỗi lần
        // dựng trong node, p99 khung 10 ms — trên máy chậm hơn nhiều lần)
        var VC = this._cornerV(S, Dg, n), U = [], b2 = 2 * SHBoard.TR_BRK;
        for (i = 0; i < n; i++) U.push(Math.min(VC[i] < 1e8 ? VC[i] * VC[i] : Infinity, i > 0 ? U[i - 1] + b2 * (S[i] - S[i - 1]) : Infinity));
        for (i = n - 2; i >= 0; i--) U[i] = Math.min(U[i], U[i + 1] + b2 * (S[i + 1] - S[i]));
        for (i = 0; i < n; i++) {
            var vp = Math.min(SHBoard.TR_VREF, Math.sqrt(U[i]));
            W.push(Math.max(SHBoard.TR_WMIN, Math.min(A[i] === 2 ? SHBoard.TR_W_SWING : 1, vp / SHBoard.TR_VREF)));
        }
        for (i = 1; i < n; i++) T.push(T[i - 1] + (S[i] - S[i - 1]) * 2 / (W[i] + W[i - 1]));
        tr.X = X; tr.Y = Y; tr.S = S; tr.D = Dg; tr.W = W; tr.T = T; tr.n = n;
        tr.VC = VC;
        tr.L0 = S[n - 1];
        tr.SR = PS.R; tr.L0r = RS0[RS0.length - 1];                  // quãng thô (toạ độ hàng chờ), _qOf / _sOfQ
        tr.Lsw = S[iSw];
        tr.sE = S[iE];                                               // quãng tại mép e (hết đoạn dừng chờ)
        tr.side = lane.side;
        tr.s = 0; tr.t = 0; tr.phi = 0; tr.spd = 0;
        tr.hd = Dg[0];
        tr.qNow = this._qOf(tr, tr.Lsw);
        tr.qBack = this._qOf(tr, tr.sE);
    },

    /** Quãng chung hai dãy chờ: đường nối + cung góc (tính từ vạch dừng) — máy bay phía kia trong đoạn này cũng chặn / phải tránh. */
    _sharedQ: function () {
        var R = this.road;
        return (R.ringTop - R.holdY) + R.cornerR * Math.PI * 0.5 + 8;
    },

    /**
     * Máy bay bãi pha OUT trên vòng C (vòng 11): hình chạy theo logic trên tia mũi tên, nhưng nếu lát nữa phải nhường (xe cùng
     * phía đi trước sắp qua điểm nhập, _transitBlock) thì hình DỪNG CHỜ ở TR_HOLD px trước mép ra (trong bãi, ngoài làn) trong
     * khi logic vẫn tới mép; hết chờ thì đuổi theo (tốc độ logic + 600 px/s). Quãng hình tr.dv trên tia -> tr.s của đường vào.
     */
    _placeOut: function (c, o, dt) {
        var tr = this._tr[c.id] || (this._tr[c.id] = { u: 0, dustT: 0 }), sim = this.sim;
        if (!tr.X) this._ringPath(c, tr);
        this._placePark(c, o);
        var h = sim.parkToScreen(c.hx, c.hy), p = sim.parkToScreen(c.px, c.py), hb = Math.max(0, tr.dE - tr.sE);
        var dLog = Math.sqrt((p.x - h.x) * (p.x - h.x) + (p.y - h.y) * (p.y - h.y)), dv0 = tr.dv === undefined ? dLog : tr.dv, dv = dv0;
        tr.s = dv - hb;                                               // vòng 12: âm = hình còn trên tia ra, trước điểm dừng chờ (_pathAt ngoại suy)
        var fb = this._transitBlock(c, tr), tg = fb.wait ? Math.min(dLog, hb) : dLog;
        // vòng 12: rời chỗ đỗ tăng tốc OUT_ACC (trước: 0 -> 440 px/s trong 1 khung), phanh TR_BRK về điểm dừng chờ (trước: khựng)
        var vo = Math.min(c.v * sim.parkScale + 600, (tr.dvv || 0) + SHBoard.OUT_ACC * dt, Math.sqrt(2 * SHBoard.TR_BRK * Math.max(0, tg - dv)) + 20);
        if (tg > dv) dv = Math.min(tg, dv + vo * dt);
        tr.dv = dv;
        tr.v = dt > 0 ? (dv - dv0) / dt : c.v * sim.parkScale;      // vận tốc hình (px/s) -> _stepRingTransit nối tiếp không giật
        tr.dvv = tr.v;
        tr.s = dv - hb;
        if (dv < dLog - 0.01) o.node.setPosition(h.x + c.f.x * dv, this._sy(h.y + c.f.y * dv));
    },

    /**
     * Tốc độ trần qua từng đỉnh đường (vòng 12, anh 15/11 "xe cua ... giật, nháy hình"): độ cong k = |đổi hướng| / quãng hai
     * đoạn kề -> v <= min(sqrt(TR_ALAT / k), TR_WMAX / k) (gia tốc ngang + tốc độ quay thân có trần). Đo màn 12: máy bay bãi đuổi
     * tiến độ logic chạy 1 700 px/s qua góc bo r 33,5 của vòng quanh bãi -> 91 000 px/s2, thân quay 3 400 độ/s, khung hướng đổi
     * mỗi khung hình (= "nháy"). D (độ, đã gỡ vòng) theo đỉnh; trả mảng (1e9 = thẳng).
     */
    _cornerV: function (S, D, n) {
        var V = [], i, wm = SHBoard.TR_WMAX * Math.PI / 180;
        for (i = 0; i < n; i++) {
            var p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1), ds = S[q] - S[p], k = ds > 1e-3 ? Math.abs(D[q] - D[p]) * Math.PI / 180 / ds : 0;
            V.push(k > 1e-4 ? Math.min(Math.sqrt(SHBoard.TR_ALAT / k), wm / k) : 1e9);
        }
        return V;
    },

    /** Trần tốc độ ở quãng s trên đường (S, VC): phanh TR_BRK kịp xuống tốc độ góc của mọi đỉnh phía trước. */
    _capV: function (S, VC, s) {
        var i = this._segOf(S, s), v = 1e9, reach = SHBoard.TR_VMAX * SHBoard.TR_VMAX / (2 * SHBoard.TR_BRK);
        for (; i < S.length; i++) {
            var ds = S[i] - s;
            if (ds > reach) break;
            if (VC[i] < 1e8) v = Math.min(v, Math.sqrt(VC[i] * VC[i] + 2 * SHBoard.TR_BRK * Math.max(0, ds)));
        }
        return v;
    },

    /**
     * Trần tốc độ hình hàng chờ ở quãng chờ q phía side (vòng 12): 3 góc bo r 33,5 của đường chờ (đường nối -> làn trên -> cạnh)
     * như _cornerV, phanh RING_QBRK trước góc (hình chờ tiến về q nhỏ). Trước: đuổi chỗ 420-650 px/s cả qua góc (12 600 px/s2).
     * Bảng độ cong lấy mẫu SHRoad.queueAt mỗi 4 px, dựng một lần mỗi phía (_qTab).
     */
    _qCapV: function (side, q) {
        var T = this._qTab(side), i;
        var v = 1e9, reach = SHBoard.RING_QSPEED * SHBoard.RING_QSPEED / (2 * SHBoard.RING_QBRK) + 8;
        for (i = Math.min(T.S.length - 1, Math.floor(q / 4)); i >= 0; i--) {
            var ds = q - T.S[i];
            if (ds > reach) break;
            if (T.VC[i] < 1e8) v = Math.min(v, Math.sqrt(T.VC[i] * T.VC[i] + 2 * SHBoard.RING_QBRK * Math.max(0, ds)));
        }
        return v;
    },

    /**
     * Hệ số hạ thân máy bay hàng chờ ở quãng chờ q phía side (vòng 12): |sin hướng| như _dyAt nhưng LỌC +-60 px theo quãng
     * (trước đổi 1 -> 0 trong cung góc 52 px: tâm hình dịch thêm 21 px -> qua góc nhanh hơn 40 %, rồi khựng ở vạch dừng).
     */
    _qDy: function (side, q) {
        var T = this._qTab(side), i = Math.max(0, Math.min(T.S.length - 2, Math.floor(q / 4))), f = Math.max(0, Math.min(1, (q - T.S[i]) / 4));
        return T.DY[i] + (T.DY[i + 1] - T.DY[i]) * f;
    },

    /** Bảng đường chờ phía side (lấy mẫu queueAt mỗi 4 px): S, trần tốc độ góc VC, hệ số hạ thân đã lọc DY. */
    _qTab: function (side) {
        var C = this._qvc || (this._qvc = {}), T = C[side], i;
        if (!T) {
            var R = this.road, n = Math.ceil(R.queueMax(side) / 4) + 2, a = { x: 0, y: 0, rot: 0 }, X = [], Y = [], S = [], D = [], DY = [];
            for (i = 0; i < n; i++) {
                R.queueAt(i * 4, a, side); X.push(a.x); Y.push(a.y); S.push(i * 4);
                DY.push(Math.abs(Math.sin(a.rot * Math.PI / 180)));
            }
            for (i = 0; i < n; i++) {
                var p = Math.max(0, i - 1), r = Math.min(n - 1, i + 1);
                D.push(Math.atan2(-(Y[r] - Y[p]), X[r] - X[p]) * 180 / Math.PI);
                if (i) { while (D[i] - D[i - 1] > 180) D[i] -= 360; while (D[i] - D[i - 1] < -180) D[i] += 360; }
            }
            DY = SHBoard.boxSm(DY, 15, false, 2);                    // hộp +-15 mẫu (60 px) x 2 lượt, phản xạ chẵn hai đầu
            T = C[side] = { S: S, VC: this._cornerV(S, D, n), DY: DY };
        }
        return T;
    },

    /** Quãng chờ (toạ độ hàng chờ = quãng THÔ theo tâm làn còn tới cuối đường) tại quãng hình s của đường tr (vòng 12). */
    _qOf: function (tr, s) {
        if (!tr.SR) return tr.L0 - s;
        if (s <= 0) return tr.L0r - s;
        var i = this._segOf(tr.S, s), f = Math.max(0, Math.min(1, (s - tr.S[i]) / Math.max(1e-6, tr.S[i + 1] - tr.S[i])));
        return tr.L0r - (tr.SR[i] + (tr.SR[i + 1] - tr.SR[i]) * f);
    },

    /** Ngược _qOf: quãng hình s tại quãng chờ q. */
    _sOfQ: function (tr, q) {
        if (!tr.SR) return tr.L0 - q;
        var r = tr.L0r - q;
        if (r <= 0) return r;
        var i = this._segOf(tr.SR, r), f = Math.max(0, Math.min(1, (r - tr.SR[i]) / Math.max(1e-6, tr.SR[i + 1] - tr.SR[i])));
        return tr.S[i] + (tr.S[i + 1] - tr.S[i]) * f;
    },

    /** Chỉ số đoạn chứa v trong mảng tăng A (tìm nhị phân). */
    _segOf: function (A, v) {
        var lo = 0, hi = A.length - 1;
        if (v <= A[0]) return 0;
        if (v >= A[hi]) return Math.max(0, hi - 1);
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; }
        return lo;
    },

    /**
     * Điểm + hướng tiếp tuyến (độ màn) tại quãng s của đường tr. s < 0 (vòng 12): hình còn trên tia ra trước điểm dừng chờ (pha
     * OUT tăng tốc dần nên có thể chưa tới khi logic sang ROUTE) -> ngoại suy lùi theo đoạn đầu (= đúng tia ra), không nhảy tới.
     */
    _pathAt: function (tr, s, out) {
        var i = this._segOf(tr.S, s), f = Math.min(1, (s - tr.S[i]) / Math.max(1e-6, tr.S[i + 1] - tr.S[i]));
        if (i > 0 || f > 0) f = Math.max(0, f);
        out.x = tr.X[i] + (tr.X[i + 1] - tr.X[i]) * f;
        out.y = tr.Y[i] + (tr.Y[i + 1] - tr.Y[i]) * f;
        out.dir = tr.D[i] + (tr.D[i + 1] - tr.D[i]) * Math.max(0, f);
        return out;
    },

    /** Thời gian (bảng T) tại quãng s / quãng tại thời gian tt (nội suy tuyến tính). */
    _pathT: function (tr, s) {
        var i = this._segOf(tr.S, s), f = Math.max(0, Math.min(1, (s - tr.S[i]) / Math.max(1e-6, tr.S[i + 1] - tr.S[i])));
        return tr.T[i] + (tr.T[i + 1] - tr.T[i]) * f;
    },
    _pathS: function (tr, tt) {
        var i = this._segOf(tr.T, tt), f = Math.max(0, Math.min(1, (tt - tr.T[i]) / Math.max(1e-6, tr.T[i + 1] - tr.T[i])));
        return tr.S[i] + (tr.S[i + 1] - tr.S[i]) * f;
    },

    /**
     * Ràng buộc không đè của máy bay bãi c (đường tr, phía tr.side) với máy bay cùng phía đi TRƯỚC nó về logic (đang chờ: quãng
     * hình _vq; máy bay bãi tới trước: tr.qNow): wait = có xe còn ở SAU điểm nhập của c (sẽ chạy qua) -> c đứng chờ ở mép bãi;
     * sMax = quãng lớn nhất c được tới (sau xe ngay trước đúng khe). Xe đi trước về logic mà đã ở sau c trên làn thì bỏ qua
     * (hiếm: hai chuyến cùng lúc, đường dài ngắn khác nhau — chấp nhận lướt qua nhau).
     */
    _transitBlock: function (c, tr) {
        var out = this._tb || (this._tb = { wait: false, sMax: 0 }), tk = this.sim.track, q = tk.queue, cars = this.sim.park.cars, i, myIdx = q.length;
        var me = this._lenOf(c), qEntry = this._qOf(tr, tr.Lsw), qMe = tr.qNow === undefined ? qEntry : tr.qNow, onLane = tr.s >= tr.Lsw, sMax = tr.L0;
        out.wait = false;
        // Bất biến (vòng 11): thứ tự HÌNH trên mỗi dãy chờ = thứ tự LOGIC (hàng chờ > máy bay bãi theo routeT giảm > xe đang ra)
        // -> không bao giờ đè / đi xuyên khi đầu hàng nhập vòng. Xe a: qa = quãng chờ hiện tại (chưa lên làn = điểm nhập của nó),
        // onL = đã lên làn, ahead = đi trước mình về logic.
        var SH = this._sharedQ(), self = this;                       // đoạn chung hai dãy (đường nối + góc): phía kia cũng tính trong đoạn này
        function hit(qa, la, ahead, onL, other) {
            var gap = (la + me) * 0.5 + SHBoard.RING_QPAD;
            // xe đi trước về logic còn ở SAU điểm nhập của mình (sẽ chạy qua): mình đứng chờ (ngoài làn) tới khi nó qua.
            // Điểm nhập của mình nằm trong đoạn chung: xe phía kia đi trước về logic (sẽ qua đoạn chung) cũng phải chờ
            if (ahead && !onLane && (other ? qEntry < SH + gap : qa > qEntry - gap)) out.wait = true;
            // trên làn: không xuyên xe ở trước (bất kể logic); cùng chỗ (cùng hàng ra một lúc) thì xe trước về logic đi trước.
            // Chưa lên làn: chỉ xe đi trước về logic chặn (dừng sau điểm nhập của nó, đợi nó vào); xe sau về logic thì không
            // (nó phải đợi mình qua -> không khoá nhau). Phía kia: chỉ khi nó đã trong đoạn chung
            // vòng 12: phía kia còn ngoài đoạn chung mà đi TRƯỚC về logic -> mình dừng ngoài đoạn chung (trước: bỏ qua -> lăn
            // thẳng tới vạch, xe phía kia tới trễ nhập xuyên qua)
            if (other && qa > SH) { if (ahead && onLane) sMax = Math.min(sMax, self._sOfQ(tr, SH + gap)); return; }
            if (onL ? (qa < qMe - 2 || (ahead && qa <= qMe + 2)) : ahead) sMax = Math.min(sMax, self._sOfQ(tr, qa + gap));
        }
        if (c.state === SHPark.GONE) for (i = 0; i < q.length; i++) if (q[i].uid === tr.hold) myIdx = i;
        for (i = 0; i < q.length; i++) {
            if (i === myIdx) continue;
            var uid = q[i].uid, qv = this._vq[uid], sd = this._qside[uid], onL = true, ta0;
            if (qv === undefined) {                                  // đã tới về logic nhưng hình còn đang chạy vào (giữ ở _arr)
                ta0 = this._arr[uid];
                if (!ta0 || ta0.qNow === undefined || ta0.side === undefined) continue;
                qv = ta0.qBack; sd = ta0.side; onL = ta0.s >= ta0.Lsw;
            }
            hit(qv, this._lenOf(q[i]), i < myIdx, onL, (sd || 0) !== tr.side);
        }
        for (i = 0; i < tk.cars.length; i++) {                      // máy bay đang NHẬP vòng còn trên đường chờ (đi trước mọi xe)
            var tc = tk.cars[i], mo = this.trackSp[tc.uid], ta1, qg;
            if (mo && mo.mg && mo.mq !== undefined) hit(mo.mq, this._lenOf(tc), true, true, mo.mside !== tr.side);
            // vòng 12b: logic vừa thả khỏi hàng chờ / vừa tới + nhập luôn, mà đường nhập (o.mg) chỉ dựng trong _syncTrack — chạy
            // SAU _syncPark trong khung -> trước bỏ sót đúng 1 khung: xe bãi phía kia đang chờ thấy "hết ai đi trước" -> được thả
            // (tr.u0 chốt), lăn vào rồi đứng gấp / nhập xuyên (đè nhau màn 25 + 20 khổ 1080 x 2340). Khung đó lấy chỗ hình đang
            // đứng: hàng chờ (_vq, xoá khi đường nhập dựng) / đường vào (_arr, như máy bay hàng chờ còn giữ ở _arr)
            else if (mo && !mo.mg && !mo.mgDone && tc.mergeAge !== undefined && (qg = this._vq[tc.uid]) !== undefined)
                hit(qg, this._lenOf(tc), true, true, (this._qside[tc.uid] || 0) !== tr.side);
            else if (!mo && (ta1 = this._arr[tc.uid]) && ta1.qBack !== undefined && ta1.side !== undefined)
                hit(ta1.qBack, this._lenOf(tc), true, ta1.s >= ta1.Lsw, ta1.side !== tr.side);
        }
        for (i = 0; i < cars.length; i++) {                         // máy bay bãi đang ra / đang vào (đường đã dựng)
            var a = cars[i];
            if (a === c || (a.state !== SHPark.ROUTE && a.state !== SHPark.OUT)) continue;
            var ta = this._tr[a.id];
            if (!ta || !ta.X || ta.qBack === undefined) continue;
            hit(ta.qBack, this._lenOf(a), c.state !== SHPark.GONE && this._before(a, c), ta.s >= ta.Lsw, ta.side !== tr.side);
        }
        out.sMax = Math.max(0, sMax);
        return out;
    },

    /** Sprite taxi9 của máy bay bãi đang chạy vào (vòng 11): tạo trong trackNode, mờ 0, rồi BÀN GIAO cho trackSp khi tới. */
    _newTransitTaxi: function (c) {
        var tx = this._taxiPlane(c);
        tx.node.setOpacity(0);
        this.trackNode.addChild(tx.node, 0);
        return tx;
    },

    /**
     * Một khung máy bay bãi chạy vào vòng C (vòng 11, anh: "xe chạy trên đường bao sân đỗ lệch và xấu, không đi đúng"):
     * điểm ground chạy ĐÚNG tâm làn vòng quanh bãi (_ringPath), tiến độ theo c.routeT (thời gian logic giữ nguyên): Hermite
     * trong miền THỜI GIAN có trọng số (chậm ở góc bo, nhanh đoạn thẳng; tốc độ đầu = tốc độ cuối pha OUT, dừng êm ở chỗ chờ),
     * chỗ chờ = L0 - quãng chờ phía nó (dời êm khi hàng dịch; dừng không lùi). Hình: apron9 (nhìn từ trên) chạy đoạn lượn rồi
     * cross-fade sang taxi9 (tr.tx, tâm thân trùng tâm hình apron9) đi tiếp; hướng thân lọc nhìn trước như máy bay vòng.
     */
    _stepRingTransit: function (c, o, dt, tr) {
        var sim = this.sim, T9 = SHArt.GEO.taxi9;
        if (!tr.X) { this._ringPath(c, tr); tr.s = tr.sE; }         // (bình thường đường đã dựng từ pha OUT, tr.s theo hình pha OUT)
        tr.t += dt;
        var qk = this._transitQ(c, tr), Le = Math.max(tr.Lsw, Math.min(tr.L0, this._sOfQ(tr, qk)));
        if (tr.Lu === undefined) tr.Lu = Le; else tr.Lu += (Le - tr.Lu) * Math.min(1, dt * 4);
        tr.Lu = Math.max(tr.Lu, Math.min(tr.L0, tr.s + 1));
        // không đè máy bay cùng phía đi trước (hàng chờ + máy bay bãi tới trước): chưa vào làn mà có xe sắp đi qua điểm nhập
        // thì ĐỨNG CHỜ ở mép bãi (tối đa TR_WAIT s); trên làn thì giữ khe nửa dài hai chiếc + RING_QPAD sau xe ngay trước
        var gone = c.state === SHPark.GONE, fb = this._transitBlock(c, tr), u = gone ? 1 : c.routeT, Td = Math.max(0.05, c.routeDur), s;
        if (tr.u0 === undefined) {
            if (fb.wait && tr.t < SHBoard.TR_WAIT) u = -1;
            else { tr.u0 = u; tr.tGo = tr.t; tr.sGo = tr.s; if (tr.v === undefined) tr.v = c.v * sim.parkScale; }
        }
        if (u < 0) {                                                 // chờ: còn trên tia ra thì lăn nốt tới điểm dừng chờ (phanh êm)
            var vw = tr.s < 0 ? Math.min((tr.v || 0) + SHBoard.TR_ACC * dt, Math.sqrt(2 * SHBoard.TR_BRK * -tr.s) + 20) : 0;
            s = Math.min(Math.max(tr.s, 0), tr.s + vw * dt);
            tr.v = dt > 0 ? (s - tr.s) / dt : 0;
        }
        else {
            // dẫn tiến độ: Hermite theo routeT (đi từ lúc được thả tr.u0 / chỗ tr.sGo, tới đích Lu); giới hạn động học: tăng tốc
            // TR_ACC, tối đa TR_VMAX, phanh dừng trước đích / xe trước (TR_BRK) -> sau khi chờ không giật
            var u0 = tr.u0, uu = u0 >= 1 ? 1 : Math.max(0, Math.min(1, (u - u0) / (1 - u0)));
            var T0 = this._pathT(tr, tr.sGo), TL = this._pathT(tr, tr.Lu) - T0, w0 = tr.W[this._segOf(tr.S, tr.sGo)];
            var m0 = tr.v <= 0 ? 0.8 * TL : Math.min(2.4 * TL, tr.v * Td / w0);
            var tt = T0 + m0 * (uu * uu * uu - 2 * uu * uu + uu) + TL * (-2 * uu * uu * uu + 3 * uu * uu);
            var room = Math.max(0, Math.min(tr.Lu, fb.sMax) - tr.s), vc = tr.VC ? this._capV(tr.S, tr.VC, tr.s) : 1e9;
            var vmax = Math.min(SHBoard.TR_VMAX, tr.v + SHBoard.TR_ACC * dt, Math.sqrt(2 * SHBoard.TR_BRK * room) + 30, vc);
            s = Math.min(tr.Lu, this._pathS(tr, tt), tr.s + vmax * dt, fb.sMax);
            // vòng 12: giữ đà — tiến độ Hermite vừa bắt đầu (routeT 0 ở tick đổi pha) / tụt sau hình thì hình KHÔNG khựng về 0
            // mà giảm tốc tối đa TR_BRK (trừ khi sắp chạm xe trước / đích: room), trần góc vc vẫn giữ
            var vmin = Math.min(Math.max(0, tr.v - SHBoard.TR_BRK * dt), Math.sqrt(2 * SHBoard.TR_BRK * room), vc);
            s = Math.max(tr.s, s, Math.min(tr.s + vmin * dt, tr.Lu, fb.sMax));
            tr.v = dt > 0 ? (s - tr.s) / dt : 0;
        }
        var spd = dt > 0 ? (s - tr.s) / dt : 0;
        tr.s = s;
        tr.qNow = Math.max(0, this._qOf(tr, Math.max(s, tr.Lsw)));                  // quãng chờ hiện tại (chưa vào làn = điểm nhập)
        tr.qBack = Math.max(0, this._qOf(tr, Math.max(s, tr.sE)));                  // ... xe SAU nhìn: chưa lên làn = từ mép ra (hình lượn vào từ mép, sau điểm nhập)
        // đã lên làn VÀ xong dải chuyển hạ thân (lbl, xem dưới): _syncTrack nhận sprite (khung sau) — sớm hơn thì hình hàng chờ
        // (quy ước tâm làn) lệch nốt phần `off` chưa chuyển = nhảy
        var lbl = Math.max(tr.Lsw - tr.sE, SHBoard.TR_OFFB);
        if (gone && s >= Math.max(tr.Lsw, tr.sE + lbl) - 0.01) tr.done = true;
        tr.spd += (spd - tr.spd) * Math.min(1, dt * 10);
        var P = this._pathAt(tr, s, this._pa || (this._pa = { x: 0, y: 0, dir: 0 })), dir = P.dir;
        var PL = this._pathAt(tr, Math.min(tr.Lu, s + tr.spd * SHBoard.HD_LA), this._pb || (this._pb = { x: 0, y: 0, dir: 0 }));
        // vòng 12 (anh 15/11 "nháy hình"): apron9 (nhìn từ trên) -> taxi9 (nhìn nghiêng) ĐỔI NGAY lúc qua mép bãi (s >= sE),
        // không cross-fade: vòng 11 mờ chéo 65 % đoạn lượn -> hai máy bay khác dáng cùng nửa trong suốt (đo: thân trội còn 53 %,
        // nền xuyên qua) đúng lúc nhóm taxi9 cũng đổi hướng 2-3 lần; máy thật khung dài thì cả lần mờ dồn 1-2 khung = chớp. Đổi
        // tức thì + nhún "bật dậy" (taxi9 bẹt 1,1 x 0,9 -> nảy 0,97 x 1,04 -> 1 trong 0,18 s, bóp quanh đáy) + bụi: thân luôn đặc.
        var lsw = tr.Lsw - tr.sE, ph = s >= tr.sE - 0.01 ? 1 : 0;
        if (ph && tr.tE === undefined) tr.tE = tr.t;
        tr.phi = ph;
        var dyf = Math.abs(Math.cos(dir * Math.PI / 180)), tp = this._tpose || (this._tpose = { leg: 'transit', cp: -1, a: 1, s: 1, lift: 0 });
        tp.a = ph;
        var tx = tr.tx || (tr.tx = this._newTransitTaxi(c));
        // tâm thân taxi9 cao hơn điểm ground `off` (nóc - đáy / 2, theo khung đang hiện, lọc 1/15 s); apron9 (nhìn từ trên) luôn đặt
        // ĐÚNG tâm thân taxi9 để cross-fade khớp. Đoạn dừng chờ + mép bãi: tâm thân = điểm đường (nối liền chỗ xe pha OUT, không
        // nhảy `off`); hết đoạn lượn: ground = tâm làn hạ _taxiDy như máy bay vòng (wsw smoothstep). Vòng 12: dải chuyển dài ít
        // nhất TR_OFFB px (trước = đoạn lượn ~60 px: tâm hình dịch thêm ~49 px trong 60 px chạy -> cạnh dọc vòng quanh bãi tốc độ
        // hình gấp đôi, 12 000 px/s2)
        var Gk = T9.o[tx.orient] || T9.o.r, ahk = SHBoard.t9anc(T9.o[tx.orient] ? tx.orient : 'r')[2];
        var offN = (ahk > 0 ? ahk : Gk[1] * 0.5 - Gk[3]) * tx.sc;    // vòng 12: tâm khối cao h chung mọi hướng -> off không đổi
        if (tr.off === undefined) tr.off = offN; else tr.off += (offN - tr.off) * Math.min(1, dt * 15);
        var wsw = lbl > 0 ? Math.max(0, Math.min(1, (s - tr.sE) / lbl)) : (s >= tr.sE ? 1 : 0);
        wsw = wsw * wsw * (3 - 2 * wsw);
        var gy = P.y + tr.off * (1 - wsw) + this._taxiDy * dyf * wsw;
        tx.gdy = gy - P.y;
        // vòng 12: còn hiện apron9 (ph 0) thì hướng taxi9 (ẩn) theo TIẾP TUYẾN hiện tại như apron, không nhìn trước -> lúc đổi
        // sang taxi9 hướng liền (trước: taxi9 ẩn đã quay theo đoạn lượn phía trước, đổi là xoay vụt 85-95 độ trong 1 khung)
        this._taxiPose(tx, P.x, this._sy(gy), dir, ph ? PL.dir : dir, dt, tp);
        if (ph && !tr.popped) {                                      // bật dậy thành máy bay đường lăn
            tr.popped = true;
            var tn = tx.node, ts = tx.sc;
            if (tn.stopActionByTag) tn.stopActionByTag(74);
            tn.setScale(ts * 1.1, ts * 0.9);
            var pa = cc.sequence(cc.scaleTo(0.08, ts * 0.97, ts * 1.04), cc.scaleTo(0.1, ts, ts));
            pa.setTag(74);
            tn.runAction(pa);
            SHFx.anim(this.fxNode, T9.fx.dust, P.x, this._sy(gy) + 4, 0, 0.42, 0.06, 0, Math.cos(dir * Math.PI / 180) > 0, 0, 10);
        }
        this._shTaxi(tx, tp);
        if (ph < 1) {
            o.node.setPosition(P.x, this._sy(gy) + tr.off);
            o.node.setOpacity(255);
            if (!o.node.isVisible()) o.node.setVisible(true);
            if (o.node.getScaleX() !== 1 && !o.node.getNumberOfRunningActions()) o.node.setScale(1);
            this._parkView(o, 90 - dir);
            o.shA = 1;
            this._zUp(o, 1, c);
        } else if (o.node.isVisible()) { o.node.setVisible(false); o.shA = 0; }
        this._dust(tx, tr, P.x, gy, Math.cos(dir * Math.PI / 180), -Math.sin(dir * Math.PI / 180), dt, 1);
        tr.qEnd = Math.max(0, this._qOf(tr, s));
        tr.lx = P.x; tr.ly = P.y;
        o.state = c.state;
    },

    /** Spline Catmull-Rom qua P (+ extra(add) nối thêm điểm), tiến độ Hermite theo c.routeT, đặt hình máy bay bãi trên đó. */
    _drawRoute: function (c, o, dt, tr, P, extra) {
        var sim = this.sim, i;
        var Q = [P[0]];                                   // bỏ điểm sát nhau (< 10 px) để spline không thắt nút
        for (i = 1; i < P.length; i++) {
            var q0 = Q[Q.length - 1];
            if (Math.abs(P[i][0] - q0[0]) + Math.abs(P[i][1] - q0[1]) >= 10 || i === P.length - 1) Q.push(P[i]);
        }
        var pts = this._crPts || (this._crPts = []), cum = this._crCum || (this._crCum = []), n = 0, L = 0, j;
        function add(x, y) {
            if (n) L += Math.sqrt((x - pts[2 * n - 2]) * (x - pts[2 * n - 2]) + (y - pts[2 * n - 1]) * (y - pts[2 * n - 1]));
            pts[2 * n] = x; pts[2 * n + 1] = y; cum[n] = L; n++;
        }
        for (i = 0; i < Q.length - 1; i++) {
            var A0 = Q[Math.max(0, i - 1)], A1 = Q[i], A2 = Q[i + 1], A3 = Q[Math.min(Q.length - 1, i + 2)];
            for (j = (i === 0 ? 0 : 1); j <= 10; j++) {
                var t = j / 10, t2 = t * t, t3 = t2 * t;
                add(0.5 * (2 * A1[0] + (-A0[0] + A2[0]) * t + (2 * A0[0] - 5 * A1[0] + 4 * A2[0] - A3[0]) * t2 + (-A0[0] + 3 * A1[0] - 3 * A2[0] + A3[0]) * t3),
                    0.5 * (2 * A1[1] + (-A0[1] + A2[1]) * t + (2 * A0[1] - 5 * A1[1] + 4 * A2[1] - A3[1]) * t2 + (-A0[1] + 3 * A1[1] - 3 * A2[1] + A3[1]) * t3));
            }
        }
        if (n < 2) add(P[P.length - 1][0] + 0.5, P[P.length - 1][1]);
        if (extra) extra(add);
        // tiến độ: Hermite s(0) = 0, s'(0) = tốc độ cuối pha 1, s(1) = L, s'(1) = 0
        var T = Math.max(0.05, c.routeDur), m0 = Math.min(2.4 * L, c.v * sim.parkScale * T), u = c.routeT;
        var sv = m0 * (u * u * u - 2 * u * u + u) + L * (-2 * u * u * u + 3 * u * u);
        var k = 0;
        while (k < n - 2 && cum[k + 1] < sv) k++;
        var f = Math.max(0, Math.min(1, (sv - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k])));
        var X = pts[2 * k] + (pts[2 * k + 2] - pts[2 * k]) * f, Y = pts[2 * k + 1] + (pts[2 * k + 3] - pts[2 * k + 1]) * f;
        var hx = pts[2 * k + 2] - pts[2 * k], hy = pts[2 * k + 3] - pts[2 * k + 1];
        if (hx * hx + hy * hy > 1e-6) tr.hd = Math.atan2(hx, -hy) * 180 / Math.PI;
        o.node.setPosition(X, this._sy(Y));
        this._parkView(o, tr.hd === undefined ? c.angle : tr.hd);
        // thu về cỡ máy bay đường lăn ở nửa cuối
        var mEnd = this._lenOf(c) / Math.max(1, sim.cfg.parking.sizes[c.size].draw[1] * sim.parkScale);
        var g = Math.max(0, Math.min(1, (u - 0.25) / 0.6)), m = 1 + (mEnd - 1) * g * g * (3 - 2 * g);
        o.node.setScale(m);
        this._zUp(o, 1, c);
        this._dust(o, tr, X, Y, hx, hy, dt, m);
        o.state = c.state;
    },

    /** Bụi bánh sau đuôi máy bay đang chạy trên sân (mỗi ~0,05 s). */
    _dust: function (o, tr, X, Y, hx, hy, dt, m) {
        tr.dustT -= dt;
        if (tr.dustT > 0) return;
        tr.dustT = 0.1;
        var l = Math.sqrt(hx * hx + hy * hy) || 1, back = 34 * (m || 1);
        SHFx.anim(this.fxNode, SHArt.GEO.taxi9.fx.dust, X - hx / l * back + (Math.random() - 0.5) * 10, this._sy(Y - hy / l * back) - 6,
                  0, 0.34, 0.06, 0, hx > 0, -hx / l * 22, hy / l * 22 + 4);
    },

    _tapBooster: function (kind) {
        var sim = this.sim, o = this.boost[kind], S = SHSave.get(), K = SHBoard.PROP[kind], self = this;
        if (sim.won || sim.lost || this._endT >= 0) return;
        if (this.level < o.unlock && !S.unlocked[kind]) { SHUi.toast(this.ui, SHText.fmt(SHText.toast_locked, o.unlock)); return; }
        if (sim.propMode === K) { sim.cancelProp(); this._hint(''); return; }
        if (S.boost[kind] <= 0) {
            SHPopups.noBoost(this.ui, kind, o.cost, {
                onFree: function (p) {
                    SHAds.rewarded('boost_' + kind, function (ok) {
                        if (!ok) { SHUi.toast(self.ui, SHText.toast_no_ad); return; }
                        if (p.closed || p._closing) return;
                        S.boost[kind]++; SHSave.flush(); self._boostFly(kind, p);
                    });
                },
                onCoins: function (p) {
                    if (p._closing) return;
                    if (!SHSave.spend(o.cost)) { SHUi.toast(self.ui, SHText.toast_coins); return; }
                    S.boost[kind]++; SHSave.flush(); SHSound.play('coin'); self._boostFly(kind, p);
                }
            });
            return;
        }
        var why = sim.propBlockReason(K);
        if (why) { SHUi.toast(this.ui, SHText.toast_reason[why] || why); return; }
        if (sim.beginProp(K)) this._boostGuide(K);
    },

    /**
     * Mua / xem video xong ở GET MORE (anh 15/11: "popup biến mất, icon booster trên popup nhảy vào chỗ booster, có nhún, ánh
     * sáng"): popup rút (closeFx), icon bay vòng cung từ popup về ô đạo cụ (lớp ui, thu dần về cỡ ô), chạm thì ô nhún + tia
     * sáng + vòng loé + số lượt nảy. Save đã tăng; ô giữ số cũ (o.hold) tới lúc icon chạm.
     */
    _boostFly: function (kind, p) {
        var self = this, o = this.boost[kind], U = this.ui, ic = p.icon, pk = p.k || 1;
        var sx = p.box.getPositionX() + ic.getPositionX() * pk, sy = p.box.getPositionY() + ic.getPositionY() * pk, s0 = ic.getScale() * pk;
        var bx = o.node.getPositionX(), by = o.node.getPositionY();
        var tx = (this._ox + bx * this._ks) / U.K - U.SX, ty = (this._oy + by * this._ks) / U.K, s1 = (o.node._sx || 1) * this._ks / U.K;
        o.hold = true;
        p.closeFx();
        var f = SHArt.sprite(SHPopups.boostFrame(kind), s0);
        f.setPosition(sx, sy);
        U.stage.addChild(f, SHUi.Z + 70);
        SHFx.pop(U.stage, 'fx_ring', sx, sy, SHUi.Z + 69, 0.5, 1.6, 0.4);
        var cp1 = cc.p(sx + (tx - sx) * 0.1 + (tx > sx ? -120 : 120), sy + 220), cp2 = cc.p(tx, ty + 320);
        f.runAction(cc.sequence(
            cc.scaleTo(0.12, s0 * 1.15),
            cc.spawn(cc.bezierTo(0.5, [cp1, cp2, cc.p(tx, ty)]).easing(cc.easeSineInOut()), cc.scaleTo(0.5, s1)),
            cc.callFunc(function () {
                o.hold = false;
                o.shown = -3;
                self._syncBoosters();
                var n = o.node, k = n._sx || 1;
                n.stopAllActions();
                n.setScale(k);
                n.runAction(cc.sequence(cc.scaleTo(0.08, k * 1.28, k * 0.8), cc.scaleTo(0.12, k * 0.9, k * 1.12),
                                        cc.scaleTo(0.1, k * 1.04, k * 0.97), cc.scaleTo(0.08, k)));
                SHFx.pop(self.stage, 'fx_rays', bx, by, 99, 0.3, 1.4, 0.7, 50);
                SHFx.pop(self.stage, 'fx_ring', bx, by, 104, 0.4, 1.8, 0.45);
                SHFx.pop(self.stage, 'fx_burst', bx, by, 104, 0.3, 1.3, 0.4, 30);
                SHFx.pulse(o.badge, 1, 1.5);
                SHSound.play('slot');
            }),
            cc.removeSelf()));
    },

    /** Ô `kind` trông như còn khoá (ổ khoá + LV n) và giữ nguyên tới _boostFly chạm / _slotRelease (popup NEW BOOSTER). */
    _slotLockLook: function (kind) {
        var o = this.boost[kind];
        if (!o) return;
        o.hold = true;
        o.shown = -1;
        o.node.setVisible(false);
        o.lockN.setVisible(true);
        o.red.setVisible(false);
        o.plus.setVisible(false);
        o.badge.setVisible(false);
        o.lv.setVisible(true);
        o.lv.setText('LV ' + o.unlock);
    },

    _slotRelease: function (kind) {
        var o = this.boost[kind];
        if (!o || !o.hold) return;
        o.hold = false;
        o.shown = -3;
        this._syncBoosters();
    },

    onBack: function () {
        if (SHUi.back(this.ui)) return;
        if (this.sim.propMode !== SHSim.NONE) { this.sim.cancelProp(); this._hint(''); return; }
        if (this._endT >= 0) return;
        this.scene.toLobby();
    },

    // ------------------------------------------------------------------ hết màn
    _winSave: function () {
        var S = SHSave.get(), eco = this.sim.cfg.economy;
        this._reward = eco.win_coin_reward;
        this._coinHold = S.coins;                    // ví HUD đứng yên ở số cũ tới khi xu bay về (CONTINUE), lưu thì lưu ngay
        S.coins += this._reward;
        S.wins++;
        S.best = Math.max(S.best, this.level);
        if (S.level <= this.level) S.level = this.level + 1;
        SHSave.flush();
    },

    _endNow: function () {
        var sim = this.sim, self = this;
        if (this._endKind === 'win') {
            SHSound.play('win');
            var R = sim.picRect, cx = R.x + R.w * 0.5, cy = this._sy(R.y + R.h * 0.5);
            SHFx.pop(this.fxNode, 'fx_rays', cx, cy, 0, 0.4, 1.3, 0.9, 40);
            SHFx.pop(this.fxNode, 'fx_burst', cx, cy, 0, 0.5, 2.2, 0.7, 90);
            SHFx.pop(this.fxNode, 'fx_ring', cx, cy, 0, 0.6, 2.0, 0.6);
            SHFx.confetti(this.fxNode, cx, cy, 0, 26, 420, 0.32);
            this.runAction(cc.sequence(cc.delayTime(0.9), cc.callFunc(function () { self._showWin(); })));
        } else if (this._endKind === 'lose') {
            if (!sim.lost) return;                       // bot / cheat đã hồi sinh
            if (sim.canRevive()) this._revivePopup(); else this._showFail();
        }
    },

    _showWin: function () {
        // anh 15/11: "khi xem video xong nên x3 ở tiền thôi, ấn claim mới nhận, giờ xem xong đã bay tiền, ok lại bay tiếp lần 2
        // mà ko thấy tiền cộng" -> xem video xong: CHỈ số thưởng đếm lên x3 (lưu ngay, ví HUD chưa đổi); CONTINUE: popup rút,
        // xu bay MỘT lần từ chồng xu về ví, ví đếm lên đúng số thưởng, xong mới sang màn.
        var self = this, base = this._reward, gain = base;
        SHPopups.win(this.ui, {
            pic: this.picForThumb(), reward: base,
            onClaim: function (p, lb) {
                SHAds.rewarded('claim', function (ok) {
                    if (!ok) { SHUi.toast(self.ui, SHText.toast_no_ad); return; }
                    if (p.claimed || p.closed) return;
                    p.claimed = true;
                    SHSave.addCoins(base * 2);
                    gain = base * 3;
                    p.claimBtn.on = false;
                    p.claimBtn.node.runAction(cc.tintTo(0.25, 140, 140, 140));
                    self._countUp(lb, base, gain, 0.8, '+');
                    SHFx.pop(p.box, 'fx_rays', lb.getPositionX(), lb.getPositionY(), 7, 0.3, 1.5, 0.9, 60);
                    SHFx.pop(p.box, 'fx_burst', lb.getPositionX(), lb.getPositionY(), 9, 0.4, 1.4, 0.5);
                    SHSound.play('coin');
                });
            },
            onContinue: function (p) {
                var c = p.coinsN, U = self.ui, x0 = p.box.getPositionX() + c.getPositionX(), y0 = p.box.getPositionY() + c.getPositionY();
                var n = Math.min(16, 6 + Math.round(gain / 15));
                p.closeFx(function () {
                    self._coinsFly(U.stage, n, function () {
                        // ví nhún ở số cuối rồi mới sang màn
                        self.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
                            SHAds.roundEnded(function () { self.scene.startLevel(self.level + 1); });
                        })));
                    }, x0, y0, gain);
                });
            }
        });
    },

    /** Tranh cho popup thắng: cùng bảng màu hạt trên billboard (màu hiển thị của tranh, hoặc màu máy bay khi grain 'plane'). */
    picForThumb: function () {
        var p = this.L.pic;
        return { w: p.w, h: p.h, data: p.data, pal: this.pal };
    },

    /** Xu bay từ giữa màn về ô xu trên HUD (vẽ trên tầng popup: đổi toạ độ ô xu từ stage bàn chơi sang tầng popup). */
    /**
     * Xu bay về ví HUD (lớp ui): từ (x0, y0) (mặc định giữa màn); gain > 0 thì ví (đang giữ số cũ `_coinHold`) đếm lên theo
     * từng xu chạm, xu cuối = đúng số trong save rồi thả giữ.
     */
    _coinsFly: function (parent, n, cb, x0, y0, gain) {
        var self = this, U = this.ui, P = SHArt.pos('hud_coin'), A = SHArt.at('hud_coin', this.TY);
        var cx = A.x - A.w * 0.5 + 48 * P[3];
        var tx = (this._ox + cx * this._ks) / U.K - U.SX, ty = (this._oy + A.y * this._ks) / U.K;
        var hit = 0, from = this._coinHold;
        SHFx.coins(parent, x0 === undefined ? 540 : x0, y0 === undefined ? U.HH * 0.5 : y0, tx, ty, SHUi.Z + 60, n, function () {
            SHSound.play('coin');
            SHFx.pulse(self.coinPill, self.coinPill._sx || 1, 1.08);
            hit++;
            if (gain > 0 && from !== null && from !== undefined)
                self._coinHold = hit >= n ? SHSave.get().coins : Math.round(from + gain * hit / n);
        }, function () {
            if (gain > 0) self._coinHold = null;
            if (cb) cb();
        });
    },

    /** Nhãn số đếm từ a lên b trong t giây (chạy trong update), tiền tố pre, nhún khi xong. */
    _countUp: function (lb, a, b, t, pre) {
        (this._cnt || (this._cnt = [])).push({ lb: lb, a: a, b: b, t: t, e: 0, pre: pre || '', last: a });
    },

    _stepCount: function (dt) {
        var L = this._cnt;
        for (var i = L.length - 1; i >= 0; i--) {
            var c = L[i];
            if (!cc.sys.isObjectValid || cc.sys.isObjectValid(c.lb)) {
                c.e = Math.min(c.t, c.e + dt);
                var k = c.e / c.t, v = Math.round(c.a + (c.b - c.a) * (1 - (1 - k) * (1 - k)));
                if (v !== c.last) { c.last = v; c.lb.setText(c.pre + v); }
                if (c.e < c.t) continue;
                SHFx.pulse(c.lb, 1, 1.3);
            }
            L.splice(i, 1);
        }
    },

    _revivePopup: function () {
        var sim = this.sim, self = this, cost = sim.cfg.economy.revive_coin_cost;
        SHPopups.revive(this.ui, {
            mode: 'lose', cost: cost,
            onFree: function (p) {
                SHAds.rewarded('revive', function (ok) {
                    if (!ok) { SHUi.toast(self.ui, SHText.toast_no_ad); return; }
                    p.close(); sim.revive();
                });
            },
            onCoins: function (p) {
                if (!SHSave.spend(cost)) { SHUi.toast(self.ui, SHText.toast_coins); return; }
                SHSound.play('coin'); p.close(); sim.revive();
            },
            onGiveUp: function (p) { p.close(); self._showFail(); }
        });
    },

    _slotPopup: function () {
        var sim = this.sim, self = this, cost = sim.cfg.economy.slot_coin_cost;
        if (!sim.track.canExpand()) { SHUi.toast(this.ui, SHText.toast_max_slot); return; }
        if (this.pops.length) return;
        SHPopups.revive(this.ui, {
            mode: 'slot', cost: cost,
            onFree: function (p) {
                SHAds.rewarded('slot', function (ok) {
                    if (!ok) { SHUi.toast(self.ui, SHText.toast_no_ad); return; }
                    p.close(); if (sim.buySlot()) { self._lightCap = -1; SHSound.play('slot'); }
                });
            },
            onCoins: function (p) {
                if (!SHSave.spend(cost)) { SHUi.toast(self.ui, SHText.toast_coins); return; }
                p.close(); if (sim.buySlot()) { self._lightCap = -1; SHSound.play('slot'); }
            },
            onGiveUp: function (p) { p.close(); }
        });
    },

    _showFail: function () {
        var self = this;
        SHPopups.fail(this.ui, {
            grid: this.sim.grid, lut: this.lut,
            onRetry: function () { SHAds.roundEnded(function () { self.scene.startLevel(self.level, self.attempt + 1); }); },
            onHome: function () { SHAds.roundEnded(function () { self.scene.toLobby(); }); }
        });
    },

    /** Vào màn: đạo cụ vừa mở (màn 3 / 5 / 10) -> popup NEW BOOSTER (mỗi loại một lần). */
    _startPopups: function () {
        var S = SHSave.get(), fresh = SHSave.unlockUpTo(this.level), q = [], i;
        for (i = 0; i < SHSave.KINDS.length; i++) {
            var k = SHSave.KINDS[i];
            if (S.unlocked[k] && !S.seen['boost_' + k] && (fresh.indexOf(k) >= 0 || this.level === this.boost[k].unlock)) q.push(k);
        }
        var self = this;
        // ô đạo cụ đang chờ popup trông như còn khoá; GOT IT -> icon bay từ popup về ô (anh 17/11), chạm ô mới mở
        for (i = 0; i < q.length; i++) this._slotLockLook(q[i]);
        function next() {
            if (!q.length) return;
            var kind = q.shift(), fly = false;
            S.seen['boost_' + kind] = true;
            SHSave.flush();
            SHPopups.booster(self.ui, kind, S.boost[kind], function () {
                if (!fly) self._slotRelease(kind);    // đóng không qua GOT IT (Back): mở ô luôn, không kẹt khoá
                next();
            }, function (p) { fly = true; self._boostFly(kind, p); });
        }
        next();
        if (this.tutLevel && this.sim.tutorialActive) {
            this.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(function () {
                if (self.sim.tutorialActive && !self.sim.won && !self.sim.lost) self._tutStart();
            })));
        }
    },

    _openCheat: function () {
        var self = this, S = SHSave.get();
        SHPopups.cheat(this.ui, {
            level: this.level, inGame: true, botOn: !!this.bot,
            onGo: function (lv) { S.level = lv; SHSave.flush(); self.scene.startLevel(lv); },
            onCoins: function () { SHSave.addCoins(SHCheat.COINS); SHSound.play('coin'); },
            onBoost: function () {
                for (var i = 0; i < SHSave.KINDS.length; i++) {
                    var k = SHSave.KINDS[i];
                    S.unlocked[k] = true; S.seen['boost_' + k] = true; S.boost[k] += SHCheat.BOOST;
                }
                SHSave.flush();
            },
            onWin: function () { self.sim.cheatClear(); },
            onBot: function () { self.bot = self.bot ? null : SHBot.create({}); }
        });
    },

    // ------------------------------------------------------------------ vẽ
    _paintSand: function () {
        var g = this.sim.grid;
        if (!g.dirty) return;
        var a = g.dy0, b = g.dy1, id = g.id, sh = g.sh, u = this.sand.u32, lut = this.lut, W = g.W;
        for (var i = a * W, e = (b + 1) * W; i < e; i++) {
            var v = id[i];
            u[i] = v ? lut[(v << 4) | (sh[i] >> 4)] : 0;
        }
        this.sand.markRows(a, b);
        this.sand.flushNoGL();
        g.clearDirty();
    },

    /** Đích hạt bay = miệng thùng của máy bay trên hình (y xuống). */
    _tubOf: function (car, pose, out) {
        this.road.pose(car, pose, 0);
        var o = this.trackSp[car.uid];
        if (!o) { out.x = pose.x; out.y = pose.y - 60; return out; }
        out.x = pose.x + o.tubX * o.sc;
        out.y = this._laneY(pose.y, pose.x, pose.rot) - o.tubY * o.sc;
        return out;
    },

    /**
     * y hình (y xuống) của ĐÁY máy bay taxi ở tâm làn y: thấp hơn tâm làn _taxiDy (TAXI_DY_K x bề rộng làn), làn TRÊN nâng thêm
     * LANE_LIFT (khúc cua / nhánh nội suy theo y). Hai làn art cách 2r = 78 px mà máy bay taxi cao ~90 px -> hình hai làn
     * cách 98 px: lướt qua nhau (hàng chờ ở khúc cua trái dưới máy bay vừa vào làn trên) gần như không chồng.
     */
    _laneY: function (y, x, rot) {
        return y + this._taxiDy * this._dyAt(x, y, rot) - this.road.lift(y);
    },

    /**
     * Hệ số hạ (0..1) tại điểm tâm làn (x, y) hướng rot (độ, 0 = lên, 90 = phải): trên vòng chính = _dyF (đo theo art);
     * dưới vòng chính (đường nối / vòng quanh bãi, vòng 11) = |sin rot|: làn ngang hạ đủ (thân nằm giữa nhựa như làn trên /
     * dưới vòng chính), cạnh dọc 0 (bánh đúng tâm làn), góc bo chuyển dần — liên tục với _dyF ở ngã ba (ngang, = 1).
     */
    _dyAt: function (x, y, rot) {
        if (this.ring && rot !== undefined && this.road.vyd && y > this.road.vyd + 2) return Math.abs(Math.sin(rot * Math.PI / 180));
        return this._dyF(x, y);
    },

    /**
     * Hệ số hạ máy bay (0..1) tại điểm (x, y) trên tâm làn (y xuống). Đoạn thẳng 1; khúc cua: "xuống màn" ở nửa DƯỚI cua là
     * hướng RA NGOÀI mép nhựa (mũi / đuôi lòi ~21 px, agent art đo) -> nửa dưới 0, nửa trên tăng dần tới 1 ở chỗ nối làn trên;
     * làn dưới giảm dần về 0 trong DY_RAMP px sát hai cua (máy bay ôm cua phía trong như xe thật).
     * Vòng 14 (17/11): nửa trên cua = cos^2 (góc cua) thay vì cos — trước hệ số giảm TUYẾN TÍNH theo y tới 0 ở giữa cua rồi
     * đứng yên -> đạo hàm gãy: tốc độ hình ở cua phải tụt 349 -> 303 px/s rồi BẬT 409 trong 1 khung (logic đều 410). cos^2
     * phẳng ở cả hai đầu (chỗ nối làn trên và giữa cua) -> tốc độ hình liền, không bật.
     */
    _dyF: function (x, y) {
        var R = this.road;
        if (x === undefined || !R.vyd) return 1;
        var r = Math.max(1, (R.vyd - R.vyu) * 0.5), d;
        if (x < R.vl || x > R.vr) { d = Math.max(0, Math.min(1, (R.vcy - y) / r)); return d * d; }
        if (y < R.vcy) return 1;
        d = Math.max(0, Math.min(1, Math.min(x - R.vl, R.vr - x) / SHBoard.DY_RAMP));
        return d * d * (3 - 2 * d);
    },

    /**
     * Vòng 14 (17/11, "khúc cua ... như đi ở đường thẳng"): chỗ HÌNH trên vòng = trung bình tam giác của đường vòng quanh
     * quãng s (+-RING_SM px). Đường vòng logic là thẳng nối cung tròn -> độ cong nhảy 0 -> 1/r ngay chỗ nối (gia tốc ngang
     * bật v^2/r trong 1 khung); làm trơn: độ cong tăng dần trong 2 RING_SM px như đoạn chuyển tiếp (clothoid), lệch tâm làn
     * <= ~1,8 px (vào phía trong cua; GROUND max 0,7 -> 1,8 px), đoạn thẳng giữ nguyên. Chỉ hình (logic / quãng s không đổi). Ghi LỆCH vào pose.sdx /
     * sdy (hạ thân _dyAt vẫn tính theo điểm tâm làn thô: điểm trơn lệch vào trong ~1,8 px làm hệ số hạ ở chỗ nối nhảy 4 %).
     */
    /**
     * Vòng 14: hướng thân nhìn trước trên vòng = tiếp tuyến ĐƯỜNG HÌNH (tâm làn làm trơn + hạ thân _dyAt) ở quãng s (dây cung
     * +-RING_TD px), độ màn ngược kim đồng hồ. Trước lấy tiếp tuyến tâm làn logic: hạ thân đổi 21 px ở đầu / cuối làn dưới và
     * nửa trên cua -> máy bay TRƯỢT NGANG lệch hướng thân tới 19-20 độ (đo: hướng thân - hướng chạy của tâm khối) ngay chỗ
     * vào / ra cua; nay thân quay theo đúng đường nó chạy như ở đoạn thẳng.
     */
    _ringDirLA: function (s) {
        var a = this._rdA || (this._rdA = { x: 0, y: 0, rot: 0, sdx: 0, sdy: 0 }), b = this._rdB || (this._rdB = { x: 0, y: 0, rot: 0, sdx: 0, sdy: 0 });
        var e = SHBoard.RING_TD;
        this._ringDisp(s - e, a);
        this._ringDisp(s + e, b);
        return Math.atan2(-(b.y - a.y), b.x - a.x) * 180 / Math.PI;
    },

    /** Điểm đất HÌNH trên vòng tại quãng s (toạ độ y xuống, chưa trừ lift): tâm làn làm trơn + hạ thân như máy bay vòng. */
    _ringDisp: function (s, out) {
        this.road.at(s, out);
        out.sdx = 0; out.sdy = 0;
        this._ringSmooth(s, out);
        var dy = this._taxiDy * this._dyAt(out.x, out.y, out.rot);
        out.x += out.sdx;
        out.y += out.sdy + dy;
        return out;
    },

    _ringSmooth: function (s, pose) {
        var h = SHBoard.RING_SM, n = 6, q = this._rsq || (this._rsq = { x: 0, y: 0, rot: 0 }), sx = 0, sy = 0, sw = 0, i, w;
        if (!(h > 0)) return;
        for (i = -n; i <= n; i++) {
            w = n + 1 - Math.abs(i);
            this.road.at(s + i * h / n, q);
            sx += q.x * w; sy += q.y * w; sw += w;
        }
        pose.sdx = sx / sw - pose.x;
        pose.sdy = sy / sw - pose.y;
    },

    /** Hạt bay: xoá các ô vẽ khung trước, chấm 2 x 2 texel cho mỗi hạt còn bay (đích = thùng máy bay trên hình). */
    _paintStream: function () {
        var cv = this.stream, u = cv.u32, tw = cv.tw, th = cv.th, plot = this._plot, i, y0 = th, y1 = -1;
        for (i = 0; i < this._plotN; i++) {
            var q = plot[i];
            u[q] = 0;
            var qy = (q / tw) | 0;
            if (qy < y0) y0 = qy;
            if (qy > y1) y1 = qy;
        }
        this._plotN = 0;
        var fly = this.sim.fly, p = this._p, pose = this._pose, lut = this.lut, top = this.stTop, n = fly.n, tub = this._tub || (this._tub = { x: 0, y: 0 });
        // miệng thùng mỗi máy bay tính MỘT lần / khung (trước: mỗi hạt một lần -> hàng nghìn lần pose / khung lúc hút mạnh)
        var tc = this._tubC || (this._tubC = {}), stamp = this._tubF = (this._tubF || 0) + 1, ent;
        for (i = 0; i < n; i++) {
            if (fly.land[i] < 0) continue;
            var fc = fly.car[i];
            ent = tc[fc.uid];
            if (!ent) ent = tc[fc.uid] = { x: 0, y: 0, f: 0 };
            if (ent.f !== stamp) { this._tubOf(fc, pose, tub); ent.x = tub.x; ent.y = tub.y; ent.f = stamp; }
            if (!fly.positionOf(i, ent.x, ent.y, p)) continue;
            var tx = (p.x / 3) | 0, ty = ((p.y - top) / 3) | 0;
            if (tx < 0 || ty < 0 || tx >= tw - 1 || ty >= th - 1) continue;
            var col = lut[(fly.col[i] << 4) | (fly.shade[i] >> 4)], base = ty * tw + tx;
            if (this._plotN + 4 > plot.length) {
                var np = new Int32Array(plot.length * 2);
                np.set(plot);
                plot = this._plot = np;
            }
            u[base] = col; u[base + 1] = col; u[base + tw] = col; u[base + tw + 1] = col;
            plot[this._plotN++] = base; plot[this._plotN++] = base + 1;
            plot[this._plotN++] = base + tw; plot[this._plotN++] = base + tw + 1;
            if (ty < y0) y0 = ty;
            if (ty + 1 > y1) y1 = ty + 1;
        }
        if (y1 >= y0) { cv.markRows(y0, y1); cv.flushNoGL(); }
        // lấp lánh dọc dòng cát (ít, có trần trong SHFx)
        if (n > 20 && Math.random() < 0.12) {
            var j = (Math.random() * n) | 0;
            if (fly.land[j] >= 0) {
                this._tubOf(fly.car[j], pose, tub);
                if (fly.positionOf(j, tub.x, tub.y, p)) SHFx.sparkle(this.fxNode, p.x, this._sy(p.y), 0, 0.22);
            }
        }
    },

    _syncPark: function (dt) {
        var cars = this.sim.park.cars, sp = this.parkSp, pk = this.sim.park;
        dt = dt || 0;
        for (var i = 0; i < cars.length; i++) {
            var c = cars[i], o = sp[i], b = this._bump[c.id];
            if (b) { this._stepBump(c, o, b, dt); this._shPark(o); continue; }
            if (c.state === SHPark.GONE) {
                var hold = this._tr[c.id];
                if (hold && hold.X) {                    // vòng 11: taxi9 bàn giao cho đường lăn (_syncTrack lấy tr.tx); phần apron9 còn lại (fade dở) mờ nốt 0,12 s
                    if (hold.tx && !hold.done) { this._stepRingTransit(c, o, dt, hold); this._shPark(o); continue; }   // còn chờ ở mép bãi / đang vào làn: vẽ tiếp
                    hold.ht = (hold.ht || 0) + dt;
                    var ph = Math.min(1, (hold.phi || 0) + (1 - (hold.phi || 0)) * hold.ht / 0.12);
                    if (ph < 1 && o.node.isVisible()) { o.node.setOpacity(Math.round(255 * (1 - ph))); o.shA = 1 - ph; this._shPark(o); }
                    else if (o.node.isVisible()) { o.node.setVisible(false); if (o.sh) o.sh.setVisible(false); }
                    if (hold.tx) {                       // chưa ai nhận (máy bay đường lăn chưa hiện): giữ tối đa 1 s rồi bỏ
                        if (hold.ht < 1) continue;
                        hold.tx.node.removeFromParent(true);
                        for (var hk in hold.tx.shs) if (hold.tx.shs.hasOwnProperty(hk)) hold.tx.shs[hk].removeFromParent(true);
                        hold.tx = null;
                        delete this._arr[hold.hold];
                    } else if (ph < 1) continue;
                } else if (hold && hold.hold && (!this.trackSp[hold.hold] || this._hid[hold.hold]) && (hold.ht = (hold.ht || 0) + dt) < 0.6) continue;
                if (hold) delete this._tr[c.id];
                if (o.state !== SHPark.GONE) { o.node.setVisible(false); o.node.setOpacity(255); o.shA = 1; o.state = SHPark.GONE; if (o.sh) o.sh.setVisible(false); }
                continue;
            }
            if (c.state === SHPark.PARKED && o.state === SHPark.PARKED) { if (!o.shOk) this._shPark(o); continue; }
            if (c.state === SHPark.ROUTE && pk.tripT0 > 0) { this._stepTransit(c, o, dt); this._shPark(o); continue; }
            if (this.ring && c.state === SHPark.OUT && pk.tripT0 > 0) this._placeOut(c, o, dt);
            else this._placePark(c, o);
            this._shPark(o);
            if (c.state === SHPark.OUT || c.state === SHPark.LIFT) {
                this._zUp(o, 1, c);
                if (c.state === SHPark.OUT) {
                    var tr = this._tr[c.id] || (this._tr[c.id] = { u: 0, dustT: 0 });
                    this._dust(o, tr, o.node.getPositionX(), this.HH - o.node.getPositionY(), c.f.x, c.f.y, dt, 1);
                }
            } else {
                this._zUp(o, 0, c);
                if (o.node.getScaleX() !== 1 && !o.node.getNumberOfRunningActions()) o.node.setScale(1);
            }
        }
    },

    /**
     * Hàng chờ + đường về: đích = SHRoad.spaceOut (thứ tự vào làn trên, khoảng mockup, không đè); chỗ HÌNH chạy tới đích
     * tối đa CHAIN_SPEED px/s, KHÔNG lùi (khoảng < gap thì đứng chờ) trừ khi sát xe trước hơn mức không-đè (nhường chỗ),
     * luôn sau xe trước >= nửa dài hai xe + pad. Xe trước của đầu chuỗi = máy bay vừa vào làn trên (quãng total + x - trái).
     * Máy bay vừa bấm từ sân đỗ chen vào hàng mà chỗ đích còn vướng xe đang về (thứ tự logic khác thứ tự trên hình) -> ẨN
     * tới khi xe kia nhường xong. Trả { uid: [u, f, ẩn] }.
     */
    _syncChain: function (dt) {
        var R = this.road, t = this.sim.track, T = R.spaceOut(t, this._lenOf), ch = R.chain, out = this._vuOut || (this._vuOut = {});
        var step0 = SHBoard.CHAIN_SPEED * Math.min(dt, 0.1), prev = null, prevLen = 0, k, j, c, L;
        for (k in out) if (out.hasOwnProperty(k)) delete out[k];
        for (j = 0; j < t.cars.length; j++) {
            c = t.cars[j];
            if (c.state === 0 && (prev === null || R.uOfX(c.x) < prev)) { prev = R.uOfX(c.x); prevLen = this._lenOf(c); }
        }
        var vs = this._vs || (this._vs = []), ls = this._ls || (this._ls = []);
        for (j = 0; j < ch.length; j++) {
            c = ch[j];
            var tg = T[c.uid], old = this._vu[c.uid], v;
            L = this._lenOf(c);
            var step = step0 * R.speedAt(old === undefined ? tg[0] : old);   // trong cua chạy chậm lại (vòng 7)
            if (old === undefined) { v = tg[0]; this._hid[c.uid] = true; }                // vừa xuất hiện: ngay đích (ẩn tới khi thoáng)
            else if (tg[0] >= old) { v = Math.min(tg[0], old + step); delete this._yld[c.uid]; }   // tiến
            else if (this._yld[c.uid]) v = Math.max(tg[0], old - step * 0.5);              // đang nhường: lùi tiếp tới đúng gap
            else v = old;                                                                  // đứng chờ, không lùi
            if (prev !== null) {
                // không đè xe trước theo khoảng cách THẬT (cả khúc cua): tiến thì dừng ở giới hạn, đã sát thì nhường
                // (lùi chậm tới đích = đúng gap sau máy bay vừa chen vào hàng)
                var lim = R.limitBehind(prev, ((prevLen + L) * 0.5 + R.queuePad) * tg[1]);
                if (v > lim && old !== undefined) {
                    if (old <= lim) v = lim;
                    else { v = Math.max(lim, old - step); this._yld[c.uid] = true; }
                }
            }
            // máy bay dẫn đầu làn trên sắp tới chỗ rẽ: xe đứng ở đầu đường về (ngay sau chỗ rẽ) phải dịch lên trước
            if (old !== undefined && v < tg[2] && v < tg[0] + 0.5) v = Math.min(tg[2], Math.max(v, old) + step);
            // ray đầy tới mức phải THU NHỎ chuỗi (rất hiếm: 8-10 chỗ): bám đúng đích (đích đã không đè, kể cả chỗ rẽ)
            if (tg[1] < 1 && old !== undefined) v = tg[0];
            this._vu[c.uid] = v;
            vs[j] = v;
            ls[j] = L;
            prev = v;
            prevLen = L;
        }
        for (j = 0; j < ch.length; j++) {
            c = ch[j];
            var f = T[c.uid][1], hid = !!this._hid[c.uid];
            if (hid && this._clearOf(vs[j], ls[j], f, j, ch.length)) { delete this._hid[c.uid]; hid = false; }
            out[c.uid] = [vs[j], f, hid];
        }
        this._chainN = ch.length;
        return out;
    },

    /**
     * Máy bay ở quãng u (dài L, vị trí `me` trong chuỗi; -1 = máy bay đã lên làn trên, đứng trước cả chuỗi) đã "thoáng":
     * mọi xe đứng trước nó trong chuỗi ở TRƯỚC nó >= không-đè, mọi xe sau ở SAU nó >= không-đè (xe đang nhường phải lùi
     * qua hẳn nó rồi nó mới hiện — không thấy hai máy bay đi xuyên nhau), và không đè theo chỗ thật trên màn.
     */
    _clearOf: function (u, L, f, me, n) {
        var R = this.road, a = this._ca || (this._ca = { x: 0, y: 0, rot: 0 }), b = this._cb || (this._cb = { x: 0, y: 0, rot: 0 });
        R.posAt(u, a);
        for (var k = 0; k < n; k++) {
            if (k === me) continue;
            var d = ((L + this._ls[k]) * 0.5 + R.queuePad) * f;
            if (k < me ? this._vs[k] - u < d : u - this._vs[k] < d) return false;
            R.posAt(this._vs[k], b);
            if (Math.abs(a.x - b.x) < d && Math.abs(R.visY(a.y) - R.visY(b.y)) < R.laneClear) return false;
        }
        return true;
    },

    /**
     * Đường hình lúc NHẬP vòng (vòng 12, anh 15/11 "xin vào way vẫn giật"). Vòng 11 đi hết đường nhập trong MERGE_T 0,5 s
     * theo smoothstep tới điểm vòng ĐANG CHẠY của xe -> tốc độ hình 3 x dài / 0,5 s (đo: 540 -> 1 060 -> 550 px/s trong 6
     * khung, gia tốc p99 370 000 px/s2), đường đổi dáng mỗi khung. Nay: đường CỐ ĐỊNH dựng một lần lúc bắt đầu nhập =
     *   A. phần đường chờ còn lại (hình còn sau vạch: đường chờ phía side từ o.qq; máy bay bãi bàn giao giữa chừng: phần còn lại
     *      đường vào tr của nó, o.trRem),
     *   B. cua 1/4 elip (Bezier) từ vạch dừng lên ngã ba rẽ trái vào làn dưới, bán kính ngang MG_RT x cao (vạch -> làn),
     *   C. thẳng theo làn dưới tới điểm làn ở quãng sJoin + D;
     * rồi lấy mẫu đều 3 px + LÀM TRƠN (hộp MG_SM mẫu x 3 lượt, phản xạ lẻ ở hai đầu: giữ đúng điểm đầu / cuối + hướng đường
     * thẳng): góc vuông vạch dừng -> đường nối (A gặp B) thành cung ~35 px (trước: tâm hình bẻ 90 độ trong 1-2 khung, 23 000
     * px/s2). Chỗ hình theo QUÃNG LOGIC đã đi d (= c.s - sJoin) qua thời gian "uốn" tau (quãng chia hệ số tốc độ w, w < 1 ở chỗ
     * cong: v x sqrt(k0 / k), sàn MG_WMIN, lọc 30 px): tau(d) = d + E (2 x - x²), x = d / D, E = tau(cả đường) - D -> u(0) = 0,
     * u(D) = hết đường = đúng điểm logic, du/dd(D) = 1 (vận tốc liền), đầu đường nhanh hơn logic mà logic xuất phát từ 0 -> không
     * giật; cua chậm lại, đoạn thẳng bù. D = clamp(2,5 E0, MG_D0, làn còn lại). Đà: logic thả xe khi hình hàng chờ còn đang lăn
     * (420 px/s) -> trước khựng về 0 trong 1 khung; nay cộng "đà" v0 t e^(-MG_W t) (1 - x)² (lăn tiếp, tan dần, hết ở d = D).
     * Hạ thân (_taxiDy x hệ số) nội suy trơn theo quãng hình từ lúc bắt đầu (o.gdy) tới điểm cuối (trước: |sin hướng đoạn| nhảy
     * 0 <-> 21 px theo từng đoạn ở góc / ở đường vào bàn giao -> tâm hình nảy 13 -> 20 -> 9 px / khung).
     * Trả hướng nhìn trước (độ màn) hoặc undefined khi đã nhập xong (o.mg = null).
     */
    _mergePose: function (o, c, pose, la, side, dt) {
        var R = this.road, T = this.sim.track, d = T.ahead(T.sJoin, c.s), g = o.mg;
        if (d > T.P * 0.5) d = 0;                                    // (an toàn: quãng âm do nội suy)
        // bàn giao từ đường vào: khung này _stepRingTransit đã lăn hình 1 bước -> đà bắt đầu từ khung sau (không bước đôi)
        if (!g) { g = o.mg = this._mergePath(o, c, side); o.mgT = g.tr ? -(dt || 0) : 0; }
        if (d >= g.D) { o.mg = null; o.mgDone = true; o.mq = undefined; o.lam = undefined; return undefined; }
        o.mgT += dt || 0;
        var S = g.S, X = g.X, Y = g.Y, TW = g.TW, L = S[S.length - 1], x = d / g.D, tau = d + g.E * (2 * x - x * x);
        var kt = this._segOf(TW, tau), ft = Math.max(0, Math.min(1, (tau - TW[kt]) / Math.max(1e-6, TW[kt + 1] - TW[kt])));
        var u = S[kt] + (S[kt + 1] - S[kt]) * ft;
        if (g.v0 > 0) u = Math.min(L, u + g.v0 * o.mgT * Math.exp(-SHBoard.MG_W * o.mgT) * (1 - x) * (1 - x));
        var k = this._segOf(S, u), f = Math.max(0, Math.min(1, (u - S[k]) / Math.max(1e-6, S[k + 1] - S[k])));
        // vòng 12c: quãng làn của hình (đoạn cuối đường nhập nằm trên làn, hết đường = quãng logic d = D; còn trước làn = quãng
        // còn lại kéo dài ngược) -> xe vòng phía sau nhường hình (_ringHold)
        var lam = T.sJoin + g.D - (L - u), dtT = (dt || 0) * (this.sim.timeScale || 1);
        o.lamV = o.lam !== undefined && dtT > 0 ? (lam - o.lam) / dtT : 0;     // (theo thời gian vòng, như c.v)
        o.lam = lam;
        var ahead = u - g.LA;                                        // quãng đã qua vạch dừng (âm = còn trên đường chờ)
        if (this._mAhead === null || ahead < this._mAhead) { this._mAhead = ahead; this._mLen = this._lenOf(c); }
        this._mList.push({ ahead: ahead, len: this._lenOf(c), side: side });
        o.mq = Math.max(0, -ahead); o.mside = side;                  // quãng chờ còn lại + phía (máy bay bãi đang vào tránh, _transitBlock)
        pose.x = X[k] + (X[k + 1] - X[k]) * f;
        pose.y = Y[k] + (Y[k + 1] - Y[k]) * f;
        var dx = X[k + 1] - X[k], dy = Y[k + 1] - Y[k], z = Math.min(1, u / Math.max(1, L));
        pose.rot = dx * dx + dy * dy > 1e-6 ? 90 + Math.atan2(dy, dx) * 180 / Math.PI : 0;
        pose.leg = 'merge'; pose.cp = -1; pose.curve = 0;
        pose.gdy = g.dA + (g.dC - g.dA) * z * z * (3 - 2 * z);      // hạ thân nội suy trơn (xem trên)
        var tmp = this._pla2 || (this._pla2 = { x: 0, y: 0, rot: 0 });
        if (u + la > L) { R.at(c.s + (u + la - L), tmp); return 90 - tmp.rot; }
        var k2 = this._segOf(S, u + la), ddx = X[k2 + 1] - X[k2], ddy = Y[k2 + 1] - Y[k2];
        return ddx * ddx + ddy * ddy > 1e-6 ? Math.atan2(-ddy, ddx) * 180 / Math.PI : -(pose.rot - 90);
    },

    /**
     * Vòng 12c (anh 15/11 "làm thật mượt"; đè nhau ở ngã ba màn 3 / 4 / 7 / 13 / 23): HÌNH xe vòng nhường HÌNH máy bay đang
     * nhập. Logic thả đầu hàng khi xe vòng phía sau còn >= khe + quãng phanh, nhưng hình máy bay nhập có thể còn tụt xa (đi
     * nốt đường vào / hàng chờ: _mergePath LA tới ~470 px) -> xe vòng (hình = logic) tới ngã ba trước, hình nhập chui ra ngay
     * trước mũi nó. Mỗi xe vòng không đang nhập có quãng HÌNH o.hP (<= quãng logic): người dẫn = xe ngay trước về logic; hình
     * người dẫn = máy bay đang nhập thì chỗ = max(lambda, sJoin) (o.lam, _mergePose: còn trước ngã ba = coi như đứng ở ngã
     * ba), xe vòng đang nhường thì o.hP, còn lại quãng logic. Giới hạn = chỗ đó - (nửa dài hai hình + HOLD_PAD; xe thường
     * không quá khe logic gapOf). Logic phanh rBrk kịp tới giới hạn thì hình = logic (không đổi gì); không thì hình TÁCH:
     * phanh êm rBrk (tối đa HOLD_BMAX) dừng sau giới hạn, chờ, rồi tăng tốc HOLD_ACC đuổi lại (nhanh hơn logic tối đa HOLD_VCU,
     * chậm dần khi gần), bắt kịp thì dính lại logic. Không lùi. Logic không đổi.
     */
    _ringHold: function (dtR) {
        // thời gian VÒNG (bãi hết xe thì vòng chạy x timeScale 3): c.v, rBrk, HOLD_* đều theo thời gian vòng
        var T = this.sim.track, cars = T.cars, P = T.P, n = cars.length, i, j, c, o, dt = (dtR || 0) * (this.sim.timeScale || 1);
        if (!dt || !P) return;
        function sd(a, b) { var d = (b - a) % P; if (d > P * 0.5) d -= P; else if (d < -P * 0.5) d += P; return d; }
        for (i = 0; i < n; i++) {
            c = cars[i]; o = this.trackSp[c.uid];
            if (!o) continue;
            var s = c.s, v = c.v || 0;
            if (c.state !== 0 || (c.mergeAge !== undefined && !o.mgDone)) { o.hLag = false; o.hP = s; o.hPV = v; continue; }
            var lead = null, dl = Infinity, lim = null, vl = 0;      // lim = quãng còn được đi TÍNH TỪ quãng logic s (không quấn vòng)
            for (j = 0; j < n; j++) {
                var a = cars[j];
                if (a === c || a.state !== 0) continue;
                var dd = T.ahead(s, a.s);
                if (dd > 0 && dd < dl) { dl = dd; lead = a; }
            }
            var lo = lead ? this.trackSp[lead.uid] : null;
            if (lo) {
                var gv = (o.len + lo.len) * 0.5 + SHBoard.HOLD_PAD, off = null;      // off = hình người dẫn lệch logic của nó (<= 0)
                if (lead.mergeAge !== undefined && !lo.mgDone) {
                    if (lo.lam !== undefined) {
                        off = Math.min(0, sd(lead.s, lo.lam + (lo.lamV || 0) * dt)); vl = lo.lamV || 0;
                        var dj = T.ahead(T.sJoin, lead.s);                 // còn trước ngã ba = coi như đứng ở ngã ba
                        if (dj < T.P * 0.5 && off < -dj) { off = -dj; vl = 0; }
                    }
                } else {
                    gv = Math.min(gv, T.gapOf(lead, c));
                    if (lo.hLag) { off = Math.min(0, sd(lead.s, lo.hP + lo.hPV * dt)); vl = lo.hPV; } else { off = 0; vl = lead.v || 0; }
                }
                if (off !== null) lim = dl + off - gv;
            }
            if (!o.hLag) {
                var roomL = lim === null ? Infinity : lim;
                if (roomL >= -0.5 && (v <= vl || (v - vl) * (v - vl) <= 2 * T.rBrk * (roomL + 2))) { o.hP = s; o.hPV = v; continue; }
                o.hLag = true;
                if (o.hP === undefined) { o.hP = s; o.hPV = v; }
            }
            // đuổi: khe khung trước e = lag - v.dt (lag = hình cũ tới logic MỚI); nhanh hơn logic min(VCU, sqrt(2 ACU e), e / dt)
            // -> khe giảm đều tới đúng 0 (không vượt logic rồi bị kéo giật về khi dính lại)
            var p0 = o.hP, pv0 = o.hPV, lag = Math.max(0, sd(p0, s)), e = Math.max(0, lag - v * dt);
            var vt = v + Math.min(T.onTop(s) ? 2 * SHBoard.HOLD_VCU : SHBoard.HOLD_VCU, Math.sqrt(2 * SHBoard.HOLD_ACU * e), e / dt);
            if (lim !== null) { var room = lag + lim; vt = Math.min(vt, room > 0 ? vl + Math.sqrt(2 * T.rBrk * room) : 0); }
            var pv = Math.max(0, Math.min(pv0 + SHBoard.HOLD_ACC * dt, Math.max(pv0 - SHBoard.HOLD_BMAX * dt, vt)));
            var p = p0 + pv * dt, gl = sd(p, s);
            if (gl <= 1e-3) { o.hLag = false; o.hP = s; o.hPV = v; continue; }  // bắt kịp: dính lại logic
            // không tụt quá HOLD_MAX; tới ngã rẽ cất cánh (sFork) thì hết tụt (hình cất cánh theo logic): tụt <= nửa quãng còn lại
            var df = T.ahead(s, T.sFork), gm = Math.min(SHBoard.HOLD_MAX, df < T.P * 0.5 ? 0.5 * df : SHBoard.HOLD_MAX);
            if (gl > gm) p = s - gm;
            o.hP = (p % P + P) % P; o.hPV = pv;
        }
    },

    /** Dựng đường nhập cố định (xem _mergePose): { X, Y, S, TW (thời gian uốn), LA (dài phần A), D, E, v0, dA, dC }. */
    _mergePath: function (o, c, side) {
        var R = this.road, T = this.sim.track, RX = [], RY = [], RS = [0], q, i;
        var tmp = this._pla2 || (this._pla2 = { x: 0, y: 0, rot: 0 });
        function add(x, y) {
            var n = RX.length;
            if (n && Math.abs(x - RX[n - 1]) + Math.abs(y - RY[n - 1]) < 0.01) return;
            if (n) RS[n] = RS[n - 1] + Math.sqrt((x - RX[n - 1]) * (x - RX[n - 1]) + (y - RY[n - 1]) * (y - RY[n - 1]));
            RX[n] = x; RY[n] = y;
        }
        var tr = o.trRem, fromTr = false;                            // A: bàn giao giữa đường vào (hình chưa tới vạch)
        if (tr && tr.X && tr.s < tr.L0 - 0.5) {
            fromTr = true;
            var p0 = this._pathAt(tr, tr.s, this._pc || (this._pc = { x: 0, y: 0, dir: 0 }));
            add(p0.x, p0.y);
            for (i = this._segOf(tr.S, tr.s) + 1; i < tr.n; i++) add(tr.X[i], tr.Y[i]);
        } else for (q = o.qq || 0; q > 0; q -= 6) { R.queueAt(q, tmp, side); add(tmp.x, tmp.y); }
        o.trRem = null;
        var H = R.holdY, J = R.joinX, h = Math.max(20, H - R.vyd), rt = h * SHBoard.MG_RT;
        add(J, H);
        var LA0 = RS[RX.length - 1];
        var K = 0.5523, ax = J, ay = H, bx = J, by = H - K * h, cx = J - rt + K * rt, cy = R.vyd, ex = J - rt, ey = R.vyd;   // B: 1/4 elip
        for (i = 1; i <= 16; i++) {
            var t = i / 16, mt = 1 - t;
            add(mt * mt * mt * ax + 3 * mt * mt * t * bx + 3 * mt * t * t * cx + t * t * t * ex, mt * mt * mt * ay + 3 * mt * mt * t * by + 3 * mt * t * t * cy + t * t * t * ey);
        }
        var Lb = RS[RX.length - 1] - LA0, E0 = LA0 + Lb - rt;       // C dài D - rt -> E0 = dài đường - D (không đổi theo D)
        var Dmax = Math.max(SHBoard.MG_D0, J - R.vl - 12);           // làn dưới còn lại tới cua trái
        var D = Math.max(SHBoard.MG_D0, Math.min(Dmax, 2.5 * E0));
        R.at(T.sJoin + D, tmp);
        add(tmp.x, tmp.y);                                           // C: thẳng theo làn (đúng điểm logic ở d = D)
        // lấy mẫu đều 3 px + làm trơn (SHBoard.smoothPts, hộp MG_SM mẫu x 3 lượt, phản xạ lẻ hai đầu)
        var RL = RS[RX.length - 1], PS = SHBoard.smoothPts(RX, RY, RS, 3, SHBoard.MG_SM), X = PS.X, Y = PS.Y, N = X.length;
        var S = [0], W = [], TW = [0];
        for (i = 1; i < N; i++) S.push(S[i - 1] + Math.sqrt((X[i] - X[i - 1]) * (X[i] - X[i - 1]) + (Y[i] - Y[i - 1]) * (Y[i] - Y[i - 1])));
        for (i = 0; i < N; i++) {                                    // hệ số tốc độ theo độ cong: sqrt(k0 / k), sàn MG_WMIN
            var kk = 0;
            if (i > 0 && i < N - 1) {
                var a1 = Math.atan2(Y[i] - Y[i - 1], X[i] - X[i - 1]), a2 = Math.atan2(Y[i + 1] - Y[i], X[i + 1] - X[i]), da = a2 - a1;
                while (da > Math.PI) da -= 2 * Math.PI;
                while (da < -Math.PI) da += 2 * Math.PI;
                kk = Math.abs(da) / Math.max(1e-3, (S[i + 1] - S[i - 1]) * 0.5);
            }
            W.push(kk > 1e-6 ? Math.max(SHBoard.MG_WMIN, Math.min(1, Math.sqrt(1 / (SHBoard.MG_R0 * kk)))) : 1);
        }
        if (N > 3) W = SHBoard.boxSm(W, 10, false, 3);              // hệ số tốc độ: hộp phản xạ chẵn x 3 lượt
        for (i = 1; i < N; i++) TW.push(TW[i - 1] + (S[i] - S[i - 1]) * 2 / (W[i] + W[i - 1]));
        var iJ = Math.min(N - 1, Math.round(LA0 / Math.max(1e-6, RL) * (N - 1)));
        var er = 90 + Math.atan2(Y[N - 1] - Y[N - 2], X[N - 1] - X[N - 2]) * 180 / Math.PI;
        var g = { X: X, Y: Y, S: S, TW: TW, LA: S[iJ], D: D, E: Math.max(0, TW[N - 1] - D), v0: o.mgV0 || 0, tr: fromTr,
                  dA: o.gdy === undefined ? this._taxiDy * this._dyAt(X[0], Y[0], 90) : o.gdy, dC: this._taxiDy * this._dyAt(X[N - 1], Y[N - 1], er) };
        o.mgV0 = 0;
        return g;
    },

    _syncTrack: function (dt) {
        var t = this.sim.track, seen = {}, lists = [t.cars, t.queue, t.ret], pose = this._pose, k, i, uid;
        if (this.ring) this._queueOrder();
        var ring = this.ring, vu = ring ? null : this._syncChain(dt), ql = ring ? this._queueList() : null;
        this._mAhead = null;                             // máy bay đang nhập gần vạch dừng nhất (quãng đã qua vạch; xem _mergePose)
        this._mLen = 0;
        this._mList = [];                                // vòng 12: mọi máy bay đang nhập { ahead, len, side } (chặn hàng chờ theo phía)
        if (ring) this._ringHold(dt);                    // vòng 12c: hình xe vòng nhường hình máy bay đang nhập (o.hP)
        for (k = 0; k < lists.length; k++) {
            var arr = lists[k];
            for (i = 0; i < arr.length; i++) {
                var c = arr[i];
                uid = c.uid;
                seen[uid] = true;
                var o = this.trackSp[uid];
                if (!o) {
                    var tr0 = ring && this._arr[uid] && this._arr[uid].tx ? this._arr[uid] : null;
                    if (tr0 && !tr0.done) {
                        if (k === 1) continue;                       // logic đã xếp hàng, hình còn chờ ở mép bãi / đang vào làn: _stepRingTransit vẽ
                        tr0.done = true;                             // đã nhập vòng mà hình chưa lên làn (hiếm): ép bàn giao
                    }
                    if (tr0) {                                       // vòng 11: nhận luôn sprite taxi9 của máy bay bãi vừa chạy tới (không nhảy hình)
                        o = tr0.tx;
                        this._qside[uid] = tr0.side;
                        this._vq[uid] = tr0.qEnd;                    // chỗ hình trên đường chờ = chỗ đang đứng, đuổi tiếp tới chỗ hàng
                        this._vqv[uid] = Math.max(0, tr0.spd || 0);  // ... giữ đà
                        o.qx = tr0.lx; o.qy = tr0.ly; o.qq = tr0.qEnd;
                        o.qSkip = true;                              // khung này đường vào đã lăn hình: hàng chờ không bước thêm
                        o.hoT = -1;                                  // vòng 12: bù lệch chỗ hình đường vào -> hàng chờ (xem dưới)
                        o.trRem = k === 0 ? tr0 : null;              // vòng 12: logic đã nhập mà hình chưa tới vạch -> đường nhập nối tiếp đúng đường vào
                        tr0.tx = null;
                    } else {
                        o = this._taxiPlane(c);
                        this.trackNode.addChild(o.node, 0);
                    }
                    var PW = SHArt.pos('pill_white'), PG = SHArt.pos('pill_gold');
                    o.pillW = SHArt.sprite(PW[0], PW[3]);
                    o.pillG = SHArt.sprite(PG[0], PG[3]);
                    o.pillG.setVisible(false);
                    o.label = SHArt.label('0%', SHArt.TEXT.pill[2], { shadow: false, color: [24, 44, 110] });
                    o.stream = SHArt.sprite('fx_stream');
                    o.stream.setAnchorPoint(0.5, 0);
                    var sc0 = this.pal[c.color - 1] || o.pal;                // cầu vồng (màu ANY): màu đang tô của nó
                    o.stream.setColor(cc.color(sc0[0], sc0[1], sc0[2]));
                    o.stream.setVisible(false);
                    this.streamNode.addChild(o.stream, 0);
                    this.pillNode.addChild(o.pillW, 0);
                    this.pillNode.addChild(o.pillG, 1);
                    this.pillNode.addChild(o.label, 2);
                    o.lastX = c.x;
                    o.dustT = 0;
                    o.smokeT = 0;
                    o.boomed = false;
                    o.full = false;
                    this.trackSp[uid] = o;
                    if (!ring) this._hid[uid] = true;               // mới hiện: ẩn tới khi không vướng máy bay khác
                    if (this._arr[uid]) delete this._arr[uid];      // chạy tới bằng đường cong: không bung
                    else SHFx.popIn(o.node, 0, 0.6, o.sc);
                    if (c.rainbow) o.rbIn = true;                   // máy bay cầu vồng: loé vào ở khung đầu có chỗ (_rainbowFx)
                }
                var dirLA = undefined, la = (o.spd || 0) * SHBoard.HD_LA, pla = this._pla || (this._pla = { x: 0, y: 0, rot: 0 });
                pose.gdy = undefined;                             // (chỉ _mergePose đặt: hạ thân nội suy)
                pose.sdx = 0; pose.sdy = 0;                       // (chỉ _ringSmooth đặt: lệch làm trơn, cộng SAU hạ thân)
                if (ring) {
                    var side = this._qside[uid] || 0;
                    if (k === 1) {                                   // đứng chờ: chỗ hình đuổi theo chỗ trong hàng (tăng tốc / phanh), không lùi
                        var qt = Math.min(this.road.queueMax(side), this._queueDist(ql, i)), qv = this._vq[uid], qvv = this._vqv[uid] || 0;
                        if (qv === undefined) qv = qt;
                        // không xuyên máy bay cùng phía đứng NGAY TRƯỚC trên hình (thứ tự hình có thể khác logic: chuyến dài / ngắn
                        // cùng lúc) + không chui vào máy bay đang nhập. Vòng 12: theo PHÍA — cùng phía / nó đã vào đoạn chung
                        // (đường nối + góc): đứng sau nó như cũ; phía kia còn ngoài đoạn chung (nhập từ xa, hình trễ logic): chỉ
                        // đứng trước đoạn chung (trước: hàng chờ đứng đơ tại chỗ vì "sau máy bay đang nhập" cách 400 px phía kia)
                        var qLim = 0, qLimO = 0, j2, SH = this._sharedQ(), ml = this._mList;   // qLimO: chỉ chờ ngoài đoạn chung (phía kia)
                        for (j2 = 0; j2 < ml.length; j2++) {
                            var gpm = (ml[j2].len + this._lenOf(c)) * 0.5 + SHBoard.RING_QPAD;
                            if (ml[j2].side === side || -ml[j2].ahead <= SH) qLim = Math.max(qLim, gpm - ml[j2].ahead);
                            else qLimO = Math.max(qLimO, SH + gpm);
                        }
                        for (j2 = 0; j2 < ql.length; j2++) {
                            var qo = this._vq[ql[j2].uid], ha;
                            if (j2 === i) continue;
                            if (qo === undefined) {                   // hình còn đang vào làn (giữ ở _arr): đi trước về logic -> không vượt đuôi / điểm nhập của nó
                                ha = this._arr[ql[j2].uid];
                                if (j2 > i || !ha || ha.qBack === undefined) continue;
                                qo = ha.qBack;
                            }
                            if (ql[j2].side !== side && qo > SH) {   // phía kia còn ngoài đoạn chung (đường nối + góc)
                                // vòng 12: nó đi TRƯỚC về logic -> mình chờ ngoài đoạn chung (trước bỏ qua: đầu hàng phía này lăn tới vạch
                                // rồi máy bay phía kia tới trễ nhập xuyên qua nó, đo: tâm cách 11 px)
                                if (j2 < i) qLimO = Math.max(qLimO, SH + (ql[j2].len + this._lenOf(c)) * 0.5 + SHBoard.RING_QPAD);
                                continue;
                            }
                            if (qo >= qv) continue;
                            qLim = Math.max(qLim, qo + (ql[j2].len + this._lenOf(c)) * 0.5 + SHBoard.RING_QPAD);
                        }
                        // đã lỡ ở TRƯỚC ràng buộc: xe cùng làn ngay trước (qLim) -> dừng ngay như cũ (an toàn, không đè); chỉ là
                        // chờ ngoài đoạn chung cho xe phía kia (qLimO, hiếm: thứ tự hình ngược logic) -> không khựng về 0 trong 1
                        // khung mà phanh mạnh 4 x RING_QBRK tới dừng (trước: 930 -> 20 px/s)
                        if (qLim > qv) { qt = qv; o.qStop = undefined; }
                        else if (qt < Math.max(qLim, qLimO)) {
                            if (Math.max(qLim, qLimO) <= qv) { qt = Math.max(qLim, qLimO); o.qStop = undefined; }
                            else {
                                if (o.qStop === undefined) o.qStop = qv - qvv * qvv / (8 * SHBoard.RING_QBRK);
                                qt = Math.max(qt, Math.min(qv, o.qStop));
                            }
                        } else o.qStop = undefined;
                        // vòng 12: vừa nhận từ đường vào thì khung này đường vào đã lăn hình (không bước đôi); đà cao hơn trần
                        // (máy bay bãi tới 1 300 px/s) thì giảm dần + phanh đủ mạnh để dừng đúng chỗ (B >= v² / 2d) — trước kẹp
                        // ngay về RING_QSPEED / căn phanh RING_QBRK: 1 300 -> 500 px/s trong 1 khung
                        if (o.qSkip) o.qSkip = false;
                        else if (qv > qt + 0.01) {
                            var dq = qv - qt, Bq = Math.max(SHBoard.RING_QBRK, qvv * qvv / (2 * Math.max(1, dq))), vcq = this._qCapV(side, qv);
                            var vtop = Math.min(SHBoard.RING_QSPEED, vcq);
                            qvv = Math.min(qvv < vtop ? Math.min(vtop, qvv + SHBoard.RING_QACC * dt)
                                                      : Math.max(vtop, qvv - Math.max(2 * SHBoard.RING_QBRK, Bq) * dt), Math.sqrt(2 * Bq * dq));
                            qv = Math.max(qt, qv - qvv * dt);
                        } else qvv = 0;
                        this._vq[uid] = qv;
                        this._vqv[uid] = qvv;
                        this.road.pose(c, pose, qv, side);
                        pose.gdy = this._taxiDy * this._qDy(side, qv);   // vòng 12: hạ thân lọc theo quãng chờ (_qDy)
                        this.road.queueAt(Math.max(0, qv - la), pla, side);
                        dirLA = 90 - pla.rot;
                        o.qx = pose.x; o.qy = pose.y; o.qq = qv;    // chỗ hình đang đứng (đầu đường nhập nếu được nhập ngay)
                        o.mg = null;
                    } else {
                        if (this._vqv[uid] !== undefined) o.mgV0 = this._vqv[uid];   // vòng 12: đà hình hàng chờ lúc logic thả (_mergePose)
                        delete this._vq[uid];
                        delete this._vqv[uid];
                        var sLog = c.s, held = o.hLag && c.state === 0;          // vòng 12c: đang nhường hình -> vẽ ở quãng hình o.hP
                        if (held) c.s = o.hP;
                        this.road.pose(c, pose, 0, side);
                        // vòng 12: nhập theo đường cố định + quãng logic (_mergePose) tới khi hình bắt kịp logic (d >= D)
                        if (c.state === 0 && c.mergeAge !== undefined && !o.mgDone) {
                            if (!o.mg && c.mergeAge > 2) o.mgDone = true;      // (an toàn: đã nhập từ lâu mà chưa có đường)
                            else dirLA = this._mergePose(o, c, pose, la, side, dt);
                        }
                        if (dirLA === undefined) {
                            if (pose.leg === 'merge') this.road.at(c.s, pose);  // SHRoad còn trong MERGE_T mà hình đã nhập xong
                            else if (c.state === 0 && (pose.leg === 'ret' || pose.leg === 'top')) this._ringSmooth(c.s, pose);
                            if (pose.leg === 'takeoff' || (pose.leg === 'top' && c.filled >= c.cap)) dirLA = -(pose.rot - 90);
                            else if (c.state === 0 && (pose.leg === 'ret' || pose.leg === 'top')) dirLA = this._ringDirLA(c.s + la);
                            else { this.road.at(c.s + la, pla); dirLA = 90 - pla.rot; }
                        }
                        if (held) c.s = sLog;
                    }
                } else if (k === 0) {
                    this.road.pose(c, pose, 0);
                    delete this._vu[uid];
                    delete this._yld[uid];
                    if (this._hid[uid]) {                                // mới hiện / chen hàng rồi vào làn ngay: ẩn tới khi thoáng
                        if (this._clearOf(this.road.uOfX(c.x), this._lenOf(c), 1, -1, this._chainN)) delete this._hid[uid];
                        else pose.a = 0;
                    }
                }
                else {
                    this.road.alongPose(vu[uid][0], vu[uid][1], k === 1 ? 'queue' : 'ret', pose);
                    if (vu[uid][2]) pose.a = 0;                    // chen hàng, chỗ còn vướng: ẩn
                }
                var gdy = pose.gdy !== undefined ? pose.gdy : this._taxiDy * this._dyAt(pose.x, pose.y, pose.rot);
                var X = pose.x + pose.sdx, Y = this._sy(pose.y + pose.sdy + gdy - this.road.lift(pose.y));
                o.gdy = gdy;
                // vòng 12: vừa nhận sprite từ đường vào (đã làm trơn, cắt góc; hạ thân theo hướng đường) mà chỗ hàng chờ / vòng
                // (tâm làn thô) lệch tới ~16 px -> giữ lệch đó rồi tan dần smoothstep trong HO_T (vận tốc thêm 0 ở hai đầu)
                if (o.hoT !== undefined) {
                    if (o.hoT < 0) {
                        o.hoX = o.gX === undefined ? 0 : o.gX - X; o.hoY = o.gY === undefined ? 0 : o.gY - Y; o.hoT = 0;
                        var hl = Math.sqrt(o.hoX * o.hoX + o.hoY * o.hoY);
                        if (hl > 60) { o.hoX *= 60 / hl; o.hoY *= 60 / hl; }
                    }
                    var hk = Math.min(1, o.hoT / SHBoard.HO_T), hw = 1 - hk * hk * (3 - 2 * hk);
                    X += o.hoX * hw; Y += o.hoY * hw;
                    o.hoT += dt;
                    if (hk >= 1) o.hoT = undefined;
                }
                // taxi9 (13/11): khung theo HƯỚNG MÀN (8 hướng: 5 khung + lật) + xoay phần dư; khúc cua (vòng 7b: cua rộng tâm
                // làn ~62 px) = cua THƯỜNG theo tiếp tuyến (SHBoard.DRIFT dẫn nhẹ), điểm ground ĐÚNG tâm làn; nghiêng nhẹ theo tốc
                // độ quay; bụi lúc vào cua + vết bánh mờ thưa. Vòng 11: hướng lọc nhìn trước + cross-fade khung (_taxiPose)
                var hd = pose.rot - 90, sdir = -hd;
                if (dirLA === undefined) dirLA = sdir;
                var hdv = this._taxiPose(o, X, Y, sdir, dirLA, dt, pose), fl = o.fl, moving = o.spd > 25 && pose.leg !== 'takeoff';
                if (pose.cp >= 0 && moving && pose.a > 0.9 && pose.leg !== 'takeoff') {
                    var FX9 = SHArt.GEO.taxi9.fx, rb = this._rearOf(o, X, Y, hdv + o.drift, 0.3, this._rb || (this._rb = { x: 0, y: 0 }));
                    if (!o.inCurve) {                                       // vào cua: bụi bùng ở bánh sau
                        o.inCurve = true;
                        SHFx.anim(this.fxNode, FX9.dust, rb.x, rb.y + 6, 0, 0.45, 0.06, 0, !fl, fl ? 14 : -14, 6);
                        SHFx.anim(this.fxNode, FX9.dust, rb.x + (fl ? 10 : -10), rb.y - 4, 0, 0.32, 0.07, 0, !fl, fl ? 22 : -22, 2);
                    }
                    o.skidT = (o.skidT || 0) - dt;
                    if (o.skidT <= 0) {
                        o.skidT = SHBoard.SKID_DT;                          // thưa + mờ (vòng 7b: cua thường, vết bánh chỉ gợi)
                        o.skidN = (o.skidN || 0) + 1;
                        SHFx.mark(this.skidNode, FX9.skid[o.skidN % FX9.skid.length], rb.x, rb.y + 2, 0, 0.26, -(hdv + o.drift),
                                  SHBoard.SKID_OP + Math.round(Math.random() * 20), 0.6);
                        if (o.skidN % 3 === 0) SHFx.anim(this.fxNode, FX9.dust, rb.x, rb.y + 4, 0, 0.3, 0.06, 0, !fl, 0, 8);
                    }
                } else if (pose.cp < 0) o.inCurve = false;
                this._shTaxi(o, pose);
                if (o.rb) this._rainbowFx(o, c, X, Y, pose, dt);
                // cap 0 = máy bay bãi bị cầu vồng hút hết phần màu của nó (SHSim._rainbowTake): đầy luôn
                var pct = c.cap > 0 ? Math.min(100, Math.floor(c.filled * 100 / c.cap)) : 100;
                // cát rơi vào thùng (fx_splash màu cát, thưa 0,2 s / máy bay) — đúng lúc số hạt đã đáp tăng
                if (c.filled > (o.lastFill || 0) && pose.leg === 'top') {
                    o.splashT = (o.splashT || 0) - dt;
                    if (o.splashT <= 0) {
                        o.splashT = 0.2;
                        SHFx.splash(this.fxNode, X + o.tubX * o.sc, Y + o.tubY * o.sc - 6, 0, this.pal[(c.rainbow ? c.lastCol : c.color) - 1], 0.32);
                    }
                }
                o.lastFill = c.filled;
                // đầy 100 % lao tới đường băng (full_rush): vệt tốc độ fx9_streak (3 biến thể) sau đuôi
                if (pose.leg === 'top' && c.filled >= c.cap && this.sim.track.rushMult > 0 && pose.a > 0.5) {
                    o.trailT = (o.trailT || 0) - dt;
                    if (o.trailT <= 0) {
                        o.trailT = 0.06;
                        var ST = SHArt.GEO.taxi9.fx.streak;
                        SHFx.streak(this.fxNode, ST[Math.floor(Math.random() * ST.length)], X - (fl ? -1 : 1) * o.len * 0.46,
                                    Y + o.top * o.sc * (0.3 + Math.random() * 0.3), 0, 0.62, fl, 0);
                    }
                }
                if (pct !== o.pct) {
                    o.pct = pct;
                    o.label.setText(pct + '%');
                    SHFx.pulse(o.label, 1, 1.18);
                    o.hfill = 0.3 + 0.7 * pct / 100;
                    for (var gk in o.grps) { var gg = o.grps[gk]; gg.heap.setScale(gg.heapX, gg.heapX * o.hfill); gg.heap.setVisible(pct > 0); }
                    if (pct >= 100 && !o.full) {
                        o.full = true;
                        SHFx.pop(this.fxNode, 'fx_ring', X, Y + o.top * o.sc * 0.5, 0, 0.3, 0.8, 0.45);
                        SHSound.play('full');
                        SHSound.vibrate('full');
                    }
                }
                // viên %: trên nóc máy bay (cách 4 px)
                var ph = (o.full ? o.pillG : o.pillW).getContentSize().height * (o.full ? SHArt.pos('pill_gold')[3] : SHArt.pos('pill_white')[3]);
                o.topS += (o.top - o.topS) * Math.min(1, dt * 10);        // khung hướng đổi cao -> viên % trượt êm
                var px = X, py = Y + o.topS * o.sc * pose.s + 4 + ph * 0.5;
                o.pillW.setPosition(px, py);
                o.pillG.setPosition(px, py);
                o.label.setPosition(px, py + 2);
                // máy bay chờ ở khúc cua trái / sát điểm nhập: ẩn nhãn (đè dãy đèn chỗ)
                // vòng C: ngoài làn trên (cua / làn dưới / đường chờ / nhập) máy bay CHƯA có hạt thì ẩn nhãn 0 % (đỡ rối chữ, khỏi
                // đè bảng đếm giữa vườn)
                var vis = pose.a > 0.5 && (ring ? pose.leg === 'top' || pct > 0 : !(pose.leg === 'queue' && pose.x < this.road.vl + 40));
                if (pose.lift > 0.05) vis = false;        // cất cánh: nhấc bánh thì ẩn viên 100 % (soi máy 14/11: viên bay theo lên đè HUD)
                var CB = this._ctrBox;
                if (vis && CB) {
                    var pw2 = (o.full ? o.pillG : o.pillW).getContentSize().width * (o.full ? SHArt.pos('pill_gold')[3] : SHArt.pos('pill_white')[3]) * 0.5;
                    if (px + pw2 > CB.x0 && px - pw2 < CB.x1 && py + ph * 0.5 > CB.y0 && py - ph * 0.5 < CB.y1) vis = false;
                }
                o.pillW.setVisible(vis && !o.full);
                o.pillG.setVisible(vis && o.full);
                o.label.setVisible(vis);
                // dòng cát liền (fx_stream tô màu) từ đáy tranh xuống thùng khi đang có hạt bay tới máy bay này
                var R = this.sim.picRect;
                if (SHBoard.STREAM_LINE && c.inFlight > 0 && pose.leg === 'top') {
                    var sx0 = X + o.tubX * o.sc, top = this._sy(R.y + R.h - 6), bot = Y + o.tubY * o.sc, len = top - bot;
                    if (len > 20) {
                        o.stream.setVisible(true);
                        o.stream.setPosition(sx0, bot);
                        o.stream.setScale(0.42, len / 251);
                        o.stream.setOpacity(Math.min(230, 90 + c.inFlight * 6));
                    } else o.stream.setVisible(false);
                } else o.stream.setVisible(false);
                // bụi bánh khi lăn (làn trên / dưới), khói + sao + giấy màu khi cất cánh
                var moved = Math.abs(c.x - o.lastX) > 0.01 || pose.leg === 'ret';
                o.lastX = c.x;
                if (pose.leg === 'takeoff') {
                    o.smokeT -= dt;
                    if (o.smokeT <= 0 && pose.a > 0.2) {
                        o.smokeT = 0.05;
                        var ang = hd * Math.PI / 180;
                        SHFx.puff(this.fxNode, 'fx_smoke', X - Math.cos(ang) * 60, Y - Math.sin(-ang) * 60 + 20, 0, 0.22, -10, -14, 0.7);
                    }
                    if (!o.boomed && pose.lift > 0.2) {
                        o.boomed = true;
                        SHFx.shake(this.stage, 3, 0.18, this._ox, this._oy);       // rung màn nhẹ lúc bốc lên (vòng 7)
                        SHFx.pop(this.fxNode, 'fx_burst', X, Y + 40, 0, 0.25, 0.9, 0.5, 45);
                        SHFx.pop(this.fxNode, 'fx_star', X + 30, Y + 70, 0, 0.2, 0.6, 0.5, 90);
                        SHFx.confetti(this.fxNode, X, Y + 40, 0, 10, 160, 0.2);
                        SHFx.pop(this.fxNode, 'fx_wind', X - 50, Y + 10, 0, 0.35, 0.7, 0.5);
                        if (o.rb) this._rainbowBoom(X, Y);
                        SHSound.play('takeoff');
                        SHSound.vibrate('takeoff');
                        this._praise();
                    }
                } else if (moved && pose.a > 0.9 && pose.cp < 0) {
                    o.dustT -= dt;
                    if (o.dustT <= 0) {                                   // bụi bánh fx9_dust (4 nhịp) sau bánh sau
                        o.dustT = 0.3;
                        var rd = this._rearOf(o, X, Y, sdir, 0.3, this._rb || (this._rb = { x: 0, y: 0 }));
                        SHFx.anim(this.fxNode, SHArt.GEO.taxi9.fx.dust, rd.x, rd.y + 6, 0, 0.34, 0.07, 0, !fl, fl ? 10 : -10, 4);
                    }
                }
            }
        }
        for (uid in this.trackSp) {
            if (!this.trackSp.hasOwnProperty(uid) || seen[uid]) continue;
            var dead = this.trackSp[uid];
            dead.node.removeFromParent(true);
            dead.pillW.removeFromParent(true);
            dead.pillG.removeFromParent(true);
            dead.label.removeFromParent(true);
            dead.stream.removeFromParent(true);
            for (var sk in dead.shs) if (dead.shs.hasOwnProperty(sk)) dead.shs[sk].removeFromParent(true);
            delete this.trackSp[uid];
            delete this._vu[uid];
            delete this._vq[uid];
            delete this._vqv[uid];
            delete this._qside[uid];
            delete this._hid[uid];
            delete this._yld[uid];
        }
    },

    /**
     * Máy bay cầu vồng trên đường lăn (anh 16/11 "máy bay cầu vồng đẹp và ấn tượng"), mỗi khung sau khi đặt tư thế (X, Y =
     * điểm đất, cocos). Toàn sprite sh_fx qua SHFx (có trần MAX_LIVE, tự gỡ) — không DrawNode, không setSpriteFrame:
     *   - vào (khung đầu có chỗ, o.rbIn): chớp fx_burst + 2 vòng fx_ring + tia fx_rays + vòng RB_STARS sao tô 6 màu cầu vồng,
     *     tiếng chuông 'wand';
     *   - lăn: cứ RB_SPARK_T giây một sao nhỏ tô màu lấp lánh quanh thân (không cất cánh, đang hiện);
     *   - đống cát trong thùng đổi màu dần theo hạt vừa rơi vào (c.lastCol, SHFly) -> nhìn rõ cát nhiều màu;
     *   - chưa có art (khung trắng tạm, o.tint): thân tô màu xoay vòng RB_RGB (RB_CYCLE giây một vòng).
     */
    _rainbowFx: function (o, c, X, Y, pose, dt) {
        var C = SHBoard.RB_RGB, top = o.top * o.sc, i, a, k, col;
        o.rbT = (o.rbT || 0) + dt;
        if (o.rbIn && pose.a > 0.5) {
            o.rbIn = false;
            var cy = Y + top * 0.5;
            SHFx.pop(this.fxNode, 'fx_burst', X, cy, 0, 0.3, 1.4, 0.45, 60);
            SHFx.pop(this.fxNode, 'fx_rays', X, cy, 0, 0.4, 1.6, 0.8, 50);
            SHFx.pop(this.fxNode, 'fx_ring', X, cy, 0, 0.3, 1.5, 0.5);
            var r2 = SHFx.pop(this.fxNode, 'fx_ring', X, cy, 0, 0.2, 1.1, 0.7);
            if (r2) r2.setColor(cc.color(C[2][0], C[2][1], C[2][2]));
            for (i = 0; i < SHBoard.RB_STARS; i++) {
                a = i / SHBoard.RB_STARS * Math.PI * 2;
                var st = SHFx.pop(this.fxNode, 'fx_star', X + Math.cos(a) * 95, cy + Math.sin(a) * 60, 0, 0.15, 0.55, 0.6, 120);
                if (st) {
                    col = C[i % C.length];
                    st.setColor(cc.color(col[0], col[1], col[2]));
                    st.runAction(cc.moveBy(0.6, cc.p(Math.cos(a) * 70, Math.sin(a) * 45)));
                }
            }
            SHSound.play('wand');
        }
        if (pose.leg !== 'takeoff' && pose.a > 0.5) {
            o.rbSpk = (o.rbSpk || 0) - dt;
            if (o.rbSpk <= 0) {
                o.rbSpk = SHBoard.RB_SPARK_T * (0.7 + Math.random() * 0.6);
                o.rbN = ((o.rbN | 0) + 1) % C.length;
                var sp = SHFx.sparkle(this.fxNode, X + (Math.random() - 0.5) * o.len * 0.9, Y + top * (0.2 + Math.random() * 0.9), 0,
                                      0.22 + Math.random() * 0.14);
                if (sp) sp.setColor(cc.color(C[o.rbN][0], C[o.rbN][1], C[o.rbN][2]));
            }
        }
        if (c.lastCol && this.pal[c.lastCol - 1]) {            // đống cát: tiến dần tới màu hạt vừa rơi vào
            var P = this.pal[c.lastCol - 1], q = o.pal, f = Math.min(1, dt * 8), ch = false;
            for (k = 0; k < 3; k++) { var nv = q[k] + (P[k] - q[k]) * f; if (Math.round(nv) !== Math.round(q[k])) ch = true; q[k] = nv; }
            if (ch) for (var gk in o.grps) if (o.grps.hasOwnProperty(gk)) o.grps[gk].heap.setColor(cc.color(Math.round(q[0]), Math.round(q[1]), Math.round(q[2])));
        }
        if (o.tint) {                                          // khung trắng tạm: màu nhạt (pha trắng RB_PASTEL) xoay vòng 6 màu
            var u = (o.rbT / SHBoard.RB_CYCLE) % 1 * C.length, i0 = Math.floor(u) % C.length, i1 = (i0 + 1) % C.length, w = u - Math.floor(u);
            var tq = o.tq || (o.tq = [0, 0, 0]), pw = SHBoard.RB_PASTEL;
            for (k = 0; k < 3; k++) { var tv = C[i0][k] + (C[i1][k] - C[i0][k]) * w; tq[k] = Math.round(tv + (255 - tv) * pw); }
            var tc = cc.color(tq[0], tq[1], tq[2]);
            for (var tk in o.grps) if (o.grps.hasOwnProperty(tk) && o.grps[tk].node.isVisible()) o.grps[tk].body.setColor(tc);
        }
    },

    /** Máy bay cầu vồng cất cánh: chùm sao 6 màu toả tròn + giấy màu dày + tia + vòng (thêm vào khói / sao của cất cánh thường). */
    _rainbowBoom: function (X, Y) {
        var C = SHBoard.RB_RGB, n = SHBoard.RB_BOOM, i;
        for (i = 0; i < n; i++) {
            var a = i / n * Math.PI * 2 + Math.random() * 0.3, r = 60 + Math.random() * 30;
            var st = SHFx.pop(this.fxNode, 'fx_star', X + Math.cos(a) * r, Y + 50 + Math.sin(a) * r, 0, 0.2, 0.5 + Math.random() * 0.2, 0.7, 180);
            if (st) {
                var col = C[i % C.length];
                st.setColor(cc.color(col[0], col[1], col[2]));
                st.runAction(cc.moveBy(0.7, cc.p(Math.cos(a) * 150, Math.sin(a) * 110)).easing(cc.easeOut(2)));
            }
        }
        SHFx.pop(this.fxNode, 'fx_rays', X, Y + 50, 0, 0.4, 1.7, 0.7, 60);
        SHFx.pop(this.fxNode, 'fx_ring', X, Y + 50, 0, 0.3, 1.8, 0.55);
        SHFx.confetti(this.fxNode, X, Y + 50, 0, 16, 220, 0.3);
        SHSound.play('wand');
    },

    _syncHud: function () {
        var pct = this.sim.progressPercent();
        if (pct !== this._hudPct) {
            this._hudPct = pct;
            var r = this.fillRect;
            if (r) {
                var C = this.fillCapW, w = Math.max(2 * C, r.width * pct / 100) - C;
                this.fill.setTextureRect(cc.rect(r.x, r.y, w, r.height), false, cc.size(w, r.height));
                if (this.fillCap) {
                    this.fillCap.setPositionX(this.fill.getPositionX() + w * this.fill.getScaleX());
                    this.fillCap.setVisible(pct > 0);
                }
            }
            this.fill.setVisible(pct > 0);
            var ms = pct >= 75 ? 3 : pct >= 50 ? 2 : pct >= 25 ? 1 : 0;
            if (ms > (this._hudMs | 0)) { this._hudMs = ms; this._milestone(); }
        }
        if (this.counterLabel) {                       // vòng C: bảng đếm máy bay còn trên sân đỗ (giữa vườn trong vòng)
            var left = this.sim.park.parkedCount();
            if (left !== this._hudLeft) {
                if (this._hudLeft >= 0) SHFx.pulse(this.counterLabel, 1, 1.18);
                this._hudLeft = left;
                this.counterLabel.setText(String(left));
            }
        }
        var coins = this._coinHold !== null && this._coinHold !== undefined ? this._coinHold : SHSave.get().coins;
        if (coins !== this._hudCoins) {
            if (this._hudCoins >= 0) SHFx.pulse(this.coinLabel, 1, 1.15);
            this._hudCoins = coins;
            this.coinLabel.setText(SHText.num(coins));
        }
    },

    /**
     * Đèn chỗ trên bảng (geometry.slot_panel.lights): sáng = chỗ đang dùng. Sức chứa > 5 (mua / hồi sinh, tối đa
     * track_slots.max 10): bảng DÀI RA đúng số chấm (anh 13/11: "thêm chấm vào dãy nút, dãy nút dài ra chứ ko phải chỉ hiện
     * +1") — cắt khung slot_panel theo SLOT_CUT: đầu trái (chấm 1) + (n - 2) ô giữa (1 chấm / ô, bước 33 px khung) + đuôi
     * phải (chấm cuối). Vừa thêm chỗ: ô mới chui ra sau đuôi, đuôi trượt sang phải, chấm mới bung + lấp lánh.
     */
    _syncSlots: function () {
        var t = this.sim.track, cap = t.capacity, lit = t.occupied, i, k, P = SHArt.pos('slot_panel'), G = SHArt.GEO;
        if (cap !== this._lightCap) {
            var nOld = this._lightCap > 0 ? Math.max(G.lights.length, this._lightCap) : 0;
            this._lightCap = cap;
            this.lightNode.removeAllChildren(true);
            this._lights = [];
            var n = Math.max(G.lights.length, cap), sc = P[3], cx = P[1], cy = SHArt.sy(P[2], P[4], this.HH);
            if (this._slotAt) { cx = this._slotAt.x; cy = this._slotAt.y; }
            var pcs = this.slotPanel.getContentSize(), x0 = cx - pcs.width * sc / 2, yT = cy + pcs.height * sc / 2;
            var lx = [], segs = [], S = SHBoard.SLOT_CUT, added = nOld ? n - nOld : 0;
            var mid = this._slotAt && this._slotAt.center, ext = Math.max(0, n - G.lights.length) * (S[2] - S[1]) * sc;
            if (mid) x0 -= ext * 0.5;                      // giữa đảo: dài ra đều hai bên
            // hộp dãy chấm (cocos): viên % máy bay làn dưới chạm hộp thì ẩn
            if (mid) this._ctrBox = { x0: x0 - 6, x1: x0 + pcs.width * sc + ext + 6, y0: cy - pcs.height * sc / 2 - 4, y1: cy + pcs.height * sc / 2 + 4 };
            if (n <= G.lights.length) {
                this.slotPanel.setVisible(true);
                for (i = 0; i < G.lights.length; i++) lx.push(G.lights[i][0]);
            } else {
                this.slotPanel.setVisible(false);
                var parts = [[S[0], S[1] - S[0]]], px = 0;
                for (k = 0; k < n - 2; k++) parts.push([S[1], S[2] - S[1]]);
                parts.push([S[3], pcs.width - S[3]]);
                for (k = 0; k < parts.length; k++) {
                    var sp = SHArt.slice('slot_panel', parts[k][0], parts[k][1]);
                    sp.setAnchorPoint(0, 0.5);
                    sp.setScale(sc);
                    sp.setPosition(x0 + px * sc, cy);
                    // ô mới nằm DƯỚI ô cũ + đuôi: lúc trượt ra không đè lên phần bảng đang có
                    this.lightNode.addChild(sp, added > 0 && k >= nOld - 1 && k < parts.length - 1 ? -2 : -1);
                    segs.push(sp);
                    lx.push(px + (k === 0 ? G.lights[0][0] : (k === parts.length - 1 ? G.lights[G.lights.length - 1][0] - S[3] : parts[k][1] / 2)));
                    px += parts[k][1];
                }
            }
            for (i = 0; i < lx.length; i++) {
                var on = SHArt.sprite('slot_light_on', sc), off = SHArt.sprite('slot_light_off', sc);
                var x = x0 + lx[i] * sc, y = yT - G.lights[0][1] * sc;
                on.setPosition(x, y);
                off.setPosition(x, y);
                this.lightNode.addChild(off, 0);
                this.lightNode.addChild(on, 1);
                this._lights.push({ on: on, off: off, sc: sc });
            }
            if (added > 0 && segs.length) {
                // ô mới + đuôi (và chấm của chúng) bắt đầu lùi về chỗ đuôi cũ rồi trượt ra; chấm mới bung sau khi đuôi qua
                var dx = added * (S[2] - S[1]) * sc;
                if (mid && nOld > G.lights.length - 1) {
                    // giữa đảo: phần cũ (đầu + ô cũ + chấm) trượt sang trái nửa bước, đuôi + ô mới trượt phải nửa bước
                    for (k = 0; k < nOld - 1 && k < segs.length; k++) {
                        var mo = [segs[k], this._lights[k].on, this._lights[k].off];
                        for (i = 0; i < mo.length; i++) {
                            mo[i].setPositionX(mo[i].getPositionX() + dx * 0.5);
                            mo[i].runAction(cc.moveBy(0.34, cc.p(-dx * 0.5, 0)).easing(cc.easeBackOut()));
                        }
                    }
                    dx *= 0.5;
                }
                for (k = nOld - 1; k < segs.length; k++) {
                    var mv = [segs[k]];
                    if (k === segs.length - 1) mv.push(this._lights[k].on, this._lights[k].off);
                    for (i = 0; i < mv.length; i++) {
                        mv[i].setPositionX(mv[i].getPositionX() - dx);
                        mv[i].runAction(cc.moveBy(0.34, cc.p(dx, 0)).easing(cc.easeBackOut()));
                    }
                    if (k < segs.length - 1) {
                        SHFx.popIn(this._lights[k].off, 0.22 + 0.06 * (k - nOld + 1), 0.2, sc);
                        SHFx.sparkle(this.lightNode, this._lights[k].off.getPositionX(), this._lights[k].off.getPositionY(), 3, 0.5);
                    }
                }
            }
            this._lightLit = -1;
        }
        if (lit === this._lightLit) return;
        var was = this._lightLit;
        this._lightLit = lit;
        for (i = 0; i < this._lights.length; i++) {
            var b = this._lights[i], v = i < lit;
            b.on.setVisible(v);
            b.off.setVisible(!v);
            if (was >= 0 && ((v && i >= was) || (!v && i < was))) SHFx.pulse(v ? b.on : b.off, b.sc, 1.4);
        }
    },

    // ------------------------------------------------------------------ banner đáy
    onEnter: function () {
        this._super();
        var self = this;
        if (!this.tutLevel) this._banner = SHAds.attachBanner(this, function (h) { self._onBanner(h); });
    },

    /** Banner đổi cao (h đơn vị màn): cao hơn chỗ chừa bd -> stage thu đều neo mép trên cho vừa; thấp hơn -> về cỡ dựng. */
    _onBanner: function (h) {
        var H = this._ws.height, need = h > 0.5 ? h + SHBoard.BANNER_GAP : 0;
        var s = need > this.bd + 0.5 ? Math.max(SHBoard.BANNER_SMIN, (H - need) / (H - this.bd)) : 1;
        if (SHCheat.on()) cc.log('SHBANNER ban man ' + this.level + ' banner ' + h.toFixed(1) + ' cho chua ' + this.bd + ' stage thu ' + s.toFixed(3));   // gói test: soi logcat
        var to = this._bsA ? this._bsA.to : this._bs;
        if (Math.abs(s - to) < 0.001) return;
        this._bsA = { from: this._bs, to: s, t: 0 };
    },

    _stepBanner: function (dt) {
        var A = this._bsA;
        A.t = Math.min(1, A.t + Math.min(dt, 0.1) / SHBoard.BANNER_T);
        var e = A.t < 0.5 ? 2 * A.t * A.t : 1 - 2 * (1 - A.t) * (1 - A.t);
        this._bs = A.from + (A.to - A.from) * e;
        var ws = this._ws, ks = this._ks = this.K * this._bs;
        this._ox = ws.width * 0.5 - 540 * ks;        // giữa ngang
        this._oy = ws.height - this.HH * ks;         // neo mép trên (HUD giữ chỗ)
        // rung màn (SHFx.shake, tag 73: cất cánh / thua) dùng moveTo TUYỆT ĐỐI về gốc cũ -> đang trượt thì huỷ, không thì rung
        // xong kéo stage về chỗ cũ, lệch chạm (harness BANCHECK bắt 14/11: lệch tới 108 px)
        if (this.stage.stopActionByTag) this.stage.stopActionByTag(73);
        this.stage.setScale(ks);
        this.stage.setPosition(this._ox, this._oy);
        if (A.t >= 1) this._bsA = null;
    },

    onExit: function () {
        if (this._banner) SHAds.detachBanner(this);   // bàn -> bàn: chỉ gỡ listener (bàn mới đã showBanner); sảnh tự tắt banner
        this._banner = false;
        if (this.sand) this.sand.destroy();
        if (this.stream) this.stream.destroy();
        this._super();
    }
});

/**
 * Khoá POS ô đạo cụ (pre 'boost' | 'badge'): ô 3 = máy bay cầu vồng; khi art_pos.py chưa sinh khoá *_rainbow thì dùng chỗ của ô 3
 * cũ (*_shuffle, sinh máy từ manifest) — merge art là tự ăn.
 */
SHBoard.boostPos = function (pre, kind) {
    var k = pre + '_' + kind;
    return SHArt.pos(k) || kind !== 'rainbow' ? k : pre + '_shuffle';
};
// máy bay cầu vồng (16/11): 6 màu (đỏ / cam / vàng / lục / lam / tím) cho sao loé, tô tạm khung trắng, đống cát lúc chưa có hạt
SHBoard.RB_RGB = [[255, 84, 84], [255, 160, 50], [255, 224, 60], [90, 220, 100], [70, 160, 255], [190, 110, 255]];
SHBoard.RB_STARS = 8;                         // ... vào đường lăn: vòng 8 sao màu toả ra
SHBoard.RB_BOOM = 12;                         // ... cất cánh: chùm 12 sao màu
SHBoard.RB_SPARK_T = 0.14;                    // ... lăn: ~0,14 s một sao lấp lánh quanh thân
SHBoard.RB_CYCLE = 1.2;                       // ... khung trắng tạm (chưa có art): thân đổi màu hết vòng 6 màu trong 1,2 s,
SHBoard.RB_PASTEL = 0.3;                      //     pha 30 % trắng (tô thẳng màu đậm thì giống máy bay màu thường)
SHBoard.RB_GUIDE_AT = 'under';                // ... lần đầu dùng: NPC đứng dưới đường lăn (soi đường lăn), tự lui sau RB_GUIDE_T s
SHBoard.RB_GUIDE_T = 2.6;
SHBoard.RB_WORD_RGB = [255, 214, 60];         // ... chữ "Rainbow Plane is coming!" (các lần sau)
SHBoard.BANNER_GAP = 6;                       // khe giữa mép trên banner và đáy bàn chơi (đơn vị màn)
SHBoard.BANNER_T = 0.3;                       // giây stage thu / giãn khi banner về muộn / tắt
SHBoard.BANNER_SMIN = 0.85;                   // stage thu tối đa 15 % (nền nhựa vẽ rộng thêm 1 / 0,85 cho mép bên)
SHBoard.BANNER_FILL = 300;                    // nền nhựa nối dài thêm dưới stage (px stage) cho lúc stage thu
SHBoard.BACK_RGB = [208, 195, 245];           // màu dưới stage = nhựa trơn B_fill_tarmac (đo bg_play hàng 700..740, trung vị)
SHBoard.PROFILE = 'ring_c';                   // phương án C (13/11 khuya): vòng khép kín + vạch dừng + nhường (bản cũ: 'live')
SHBoard.RING_QGAP = 150;                      // vòng C: khoảng hai máy bay chờ trên đường chờ (px hình)
SHBoard.SH_LIFT = [40, 70];                   // bóng máy bay cất cánh trôi thêm (px khung gốc x lift) xuống-phải
SHBoard.LV_DY = -2.5;                         // chữ LEVEL n: hạ 2,5 px -> tâm MỰC chữ = tâm vùng chữ tấm HUD (đo bản dựng 15/11)
SHBoard.LEGS_IN = 25;                         // chân billboard: đỉnh chân chui 25 px KHUNG vào viền đáy (viền đặc y 392..438 / 442)
SHBoard.LEGS_GAP = 22;                        // ... đáy đế cách mép ngoài làn trên 22 px: đứng trên nhựa, trên hàng đèn viền xanh
SHBoard.RING_COUNTER = false;                 // bảng đếm số máy bay giữa vườn: bỏ (anh 13/11 khuya), dãy chấm chỗ thay chỗ nó
SHBoard.STREAM_LINE = false;                  // vệt fx_stream thẳng từ đáy tranh xuống thùng: tắt (anh 13/11 khuya "vệt cát lỗi")
SHBoard.M4_DY0 = 24;                          // bản đồ dời xuống 24 px ở mọi khổ (chỗ cho billboard to hơn)
SHBoard.M4_DY_K = 0.5;                        // màn cao: dời thêm 0,5 x phần cao hơn 1920 (tối đa M4_DY_MAX)
SHBoard.M4_DY_MAX = 300;
SHBoard.M4_DY_KN = 0.5;                       // màn thấp hơn 1920: bản đồ dời lên 0,5 x phần thiếu (billboard co, sân đỗ đỡ ngắn)
SHBoard.BB_TOP = 130;                         // billboard: mép trên (dưới thanh tiến độ HUD ~122)
SHBoard.BB_PILL_CLEAR = 100;                  // mép dưới <= làn trên - 100 (nhãn % máy bay làn trên ~ -105..-75)
SHBoard.BB_LEFT = 10;                         // vòng C: billboard trong x 10..912 (đường băng ngắn map5: mép trái ~917..937 ở y 444..600)
SHBoard.BB_RIGHT = 912;
SHBoard.RING_SLOT_DY = 1.5;                    // dãy đèn chỗ ĐÚNG giữa vườn (anh 17/11: "chưa nằm giữa bãi cỏ, đang hơi cao"; trước -12 né máy bay làn dưới)
SHBoard.RING_SLOT_DX = 26;                    // ... dãy đèn chỗ cách mép phải đường nối 26 px
SHBoard.RING_QPAD = 16;                       // ... hai máy bay chờ liền nhau cách nửa dài hai chiếc + 16 px
SHBoard.RING_QPAD_X = 40;                     // ... máy bay đầu dãy chờ phía kia (gặp nhau vuông góc ở góc đường nối): thêm 40 px (_queueDist)
SHBoard.RING_QSPEED = 420;                    // ... hình máy bay chờ tiến lên chỗ mới tối đa 420 px/s (vòng 11: tăng tốc RING_QACC, phanh RING_QBRK)
SHBoard.RING_QACC = 700;
SHBoard.RING_QBRK = 1000;
// vòng 12: vệt nhóm khung hướng cũ (trên nhóm mới, nhóm mới đặc ngay) mờ ra trong FADE_T, độ mờ FADE_A0 x (1 - t)^2; 0 = đổi
// tức thì. Vòng 13: nhóm cũ / mới nay cùng cỡ mà khác dáng (dr dài hẹp, d ngắn rộng) -> vệt 1 (0,52 ngay khung đầu) lộ hai hình
// chồng, cỡ nhìn thấy +5,5 %; vệt nhạt 0,3 dài 0,08 s: khung đầu ~0,19, tắt dần qua ~4 khung, cỡ <= +3 %. Vòng 14: đổi khung
// = TRỘN theo hướng (_taxiBlend, T9_X*); FADE_T chỉ còn cho vệt nhóm rời cặp trộn khi chưa tắt hẳn (hiếm), FADE_A0 thôi dùng.
SHBoard.FADE_A0 = 0.3;
SHBoard.FADE_T = 0.08;
SHBoard.MG_RT = 1.0;                          // vòng 12: cua nhập = 1/4 elip, bán kính ngang = MG_RT x cao (vạch dừng -> làn dưới)
SHBoard.MG_D0 = 150;                          // ... hình bắt kịp logic sau ít nhất 150 px quãng logic (xem _mergePose)
SHBoard.MG_SM = 7;                            // ... làm trơn đường nhập: hộp 7 mẫu (21 px) x 3 lượt (góc vạch dừng -> cung ~35 px)
SHBoard.MG_R0 = 110;                          // ... hệ số tốc độ ở chỗ cong sqrt(MG_R0 x độ cong)^-1 (cong hơn r 110 px thì chậm lại)
SHBoard.MG_WMIN = 0.5;                        // ... chậm nhất 0,5 tốc độ thẳng
SHBoard.MG_W = 4;                             // ... đà hàng chờ lúc logic thả: v0 t e^(-4 t) (đỉnh 0,25 s), tan hết ở cuối đường nhập
SHBoard.HD_LA = 0.07;                         // ... hướng thân nhìn trước spd x HD_LA (s) rồi lọc thông thấp HD_TAU (s): quay vào cua dần
SHBoard.HD_TAU = 0.07;
SHBoard.TR_AHEAD = 64;                        // ... máy bay bãi: điểm nhập làn vòng quanh bãi cách hình chiếu chỗ ra 64 px theo chiều chạy
SHBoard.TR_HOLD = 110;                        // ... phải nhường thì hình dừng chờ 110 px trước mép ra (trong bãi, lọt khỏi làn), xem _placeOut
SHBoard.TR_W_SWING = 0.7;                     // ... trọng số tốc độ hình đoạn lượn từ mép bãi vào làn (1 = đoạn thẳng)
SHBoard.TR_SM_H = 4;                          // ... vòng 12: làm trơn đường vào: mẫu 4 px, hộp 10 mẫu x 3 lượt (góc bo r 33,5 -> ~r 52)
SHBoard.TR_SM_R = 10;
SHBoard.TR_OFFB = 220;                        // ... mép bãi -> làn: tâm thân (khớp apron9) chuyển sang quy ước tâm làn trong >= 220 px
SHBoard.HO_T = 0.3;                           // ... bàn giao đường vào -> hàng chờ / vòng: lệch chỗ hình tan dần trong 0,3 s
SHBoard.HOLD_PAD = 8;                         // vòng 12c: xe vòng nhường hình máy bay nhập: cách nửa dài hai hình + 8 px (_ringHold)
SHBoard.HOLD_BMAX = 3200;                     // ... phanh hình tối đa (px/s2; bình thường rBrk 1 600)
SHBoard.HOLD_ACC = 800;                       // ... tăng tốc đuổi lại logic (êm hơn ring_accel 900 một chút)
SHBoard.HOLD_VCU = 400;                       // ... nhanh hơn logic tối đa 400 px/s khi đuổi (làn trên x 2)
SHBoard.HOLD_ACU = 800;                       // ... chậm dần khi gần logic: sqrt(2 x 800 x khe)
SHBoard.HOLD_MAX = 500;                       // ... (an toàn) hình không tụt sau logic quá 500 px; trước ngã rẽ <= nửa quãng còn lại
SHBoard.TR_VREF = 1100;                       // ... vòng 12: trọng số = hồ sơ tốc độ (trần góc + dốc phanh) / 1 100 px/s, sàn TR_WMIN
SHBoard.TR_WMIN = 0.2;
SHBoard.TR_WAIT = 12;                         // ... đứng chờ ở mép bãi cho xe cùng phía đi trước chạy qua điểm nhập (trần 12 s: chỉ là van an toàn)
SHBoard.TR_VMAX = 2600;                       // ... tốc độ hình tối đa (px/s) khi phải đuổi theo tiến độ logic sau khi chờ
SHBoard.TR_ACC = 5000;                        // ... tăng tốc / phanh (px/s2) giới hạn động học quanh đường dẫn Hermite (vòng 12: 2 500 / 3 000
SHBoard.TR_BRK = 6000;                        //     -> 5 000 / 6 000: có trần góc thì phải bù thời gian ở đoạn thẳng, không trễ logic)
SHBoard.TR_ALAT = 9000;                       // vòng 12: qua góc / lượn gia tốc ngang <= 9 000 px/s2 và thân quay <= TR_WMAX độ/s
SHBoard.TR_WMAX = 900;                        // ... (góc đã làm trơn r ~50: ~670 px/s; trước đuổi tiến độ qua góc r 33,5 tới 1 700 px/s), _cornerV
SHBoard.OUT_ACC = 5000;                       // ... rời chỗ đỗ tăng tốc tối đa 5 000 px/s2 (trước: 0 -> 440 px/s trong 1 khung)
SHBoard.t9hdg = function (key, fl) { var h = SHArt.GEO.taxi9.o[key][9]; return fl ? SHBoard.wrap180(180 - h) : h; };   // hướng màn của khung (độ)
/**
 * Neo khung taxi9 (vòng 12, anh 15/11 "xe cua ... giật"): [x, y, h] — điểm (x, y) toạ độ node khung (gốc giữa-đáy, y lên) đặt
 * vào GỐC node = TÂM KHỐI hình (GEO.taxi9.cen, art_pos.py đo từ atlas), h = độ cao tâm khối trên mặt đất, CHUNG mọi hướng (theo
 * khung r). Node xoay quanh tâm khối nên đổi khung ở cua thân đứng yên (trước: xoay quanh điểm ground thấp hơn tâm ~60 px khung,
 * phần dư hướng đổi dấu +-30 độ lúc đổi khung -> thân văng ngang 25-40 px). Thiếu cen (atlas cũ) -> neo ground như cũ, h 0.
 */
SHBoard.t9anc = function (key) {
    var T9 = SHArt.GEO.taxi9, A = T9._anc || (T9._anc = {});
    if (A[key]) return A[key];
    var G = T9.o[key], C = T9.cen, h = C && C.r ? C.r[1] - T9.o.r[3] : 0, c = C && C[key];
    A[key] = c ? [c[0], c[1], h] : [G[2], G[3] + h, h];
    return A[key];
};
/**
 * Lấy mẫu đều (bước ~h px theo quãng thô RS) rồi làm trơn hộp bán kính r mẫu x 3 lượt (~Gauss), ngoài hai đầu phản xạ LẺ
 * (2 P0 - P[k]): giữ đúng điểm đầu / cuối + đường thẳng qua hai đầu (vòng 12: đường vào / đường nhập hết gãy góc).
 * Trả { X, Y, R } (R = quãng thô của từng mẫu, đều).
 */
SHBoard.smoothPts = function (RX, RY, RS, h, r) {
    var n = RX.length, RL = RS[n - 1], N = Math.max(2, Math.ceil(RL / h) + 1), X = [], Y = [], Rr = [], seg = 0, i;
    for (i = 0; i < N; i++) {
        var sv = i === N - 1 ? RL : i * RL / (N - 1);
        while (seg < n - 2 && RS[seg + 1] < sv) seg++;
        var fr = n > 1 ? Math.max(0, Math.min(1, (sv - RS[seg]) / Math.max(1e-6, RS[seg + 1] - RS[seg]))) : 0;
        X.push(n > 1 ? RX[seg] + (RX[seg + 1] - RX[seg]) * fr : RX[0]);
        Y.push(n > 1 ? RY[seg] + (RY[seg + 1] - RY[seg]) * fr : RY[0]);
        Rr.push(sv);
    }
    if (N > 3 && r > 0) { X = SHBoard.boxSm(X, r, true, 3); Y = SHBoard.boxSm(Y, r, true, 3); }
    return { X: X, Y: Y, R: Rr };
};
/**
 * Lọc hộp bán kính r x ps lượt, O(n) mỗi lượt (tổng trượt; trước cộng lại cả hộp mỗi mẫu). Ngoài hai đầu phản xạ LẺ (odd:
 * 2 A0 - A[k], giữ điểm đầu + đường thẳng qua đầu) hoặc CHẴN (A[k]). Trả mảng mới.
 */
SHBoard.boxSm = function (A, r, odd, ps) {
    var N = A.length, w = 2 * r + 1, p, i, sm, B;
    function at(j) {
        if (j < 0) { var a = A[Math.min(-j, N - 1)]; return odd ? 2 * A[0] - a : a; }
        if (j >= N) { var b = A[Math.max(0, 2 * (N - 1) - j)]; return odd ? 2 * A[N - 1] - b : b; }
        return A[j];
    }
    for (p = 0; p < ps; p++) {
        B = [];
        for (sm = 0, i = -r; i <= r; i++) sm += at(i);
        for (i = 0; i < N; i++) { B.push(sm / w); sm += at(i + r + 1) - at(i - r); }
        A = B;
    }
    return A;
};
SHBoard.SLOT_CUT = [0, 50, 83, 148];           // cắt slot_panel (198 px): đầu trái [0, 50) | ô giữa [50, 83) | đuôi [148, 198)
SHBoard.PRAISE_GAP = 2.2;                     // khen chuỗi: cất cánh cách nhau < 2,2 s (15/11)
SHBoard.PRAISE_S = 0.86;                      // chữ khen vẽ cỡ 80 nghỉ ở 0,86 (bung tới 1, không phóng chữ > 1)
SHBoard.PRAISE_PX = 80;
SHBoard.WORD_W = 900;                         // chữ to (_bigWord) dài quá 900 px thì thu nhỏ cho vừa (billboard ~900)
SHBoard.PRAISE_RGB = [[140, 236, 90], [255, 214, 60], [255, 150, 40], [255, 96, 190]];   // Nice / Great / Awesome / Amazing
SHBoard.QUEUE_GAP = 276;                      // 2 máy bay chờ trên mockup ss_play_v4_l12 (35 % / 72 %) cách nhau 262 x 1080/1024
SHBoard.CHAIN_SPEED = 900;                    // px/s: hình hàng chờ đuổi theo đích (> đường về x2 = 360 px/s)
SHBoard.TAXI_SCALE = 0.8;                     // khung taxi9 x size_scale (s 0,68 / m 0,817 / l 1) trên đường lăn (agent art)
// taxi9: gốc node = điểm `ground` (bánh) của khung đặt THẤP hơn tâm làn 0,4 x bề rộng làn (vòng 7c, ĐO mockup l48 bằng
// sandgame-cmp/lane_w.py: bánh +21 px / làn 52-55 px, thân màu giữa ~0,25 x làn TRÊN tâm) -> thân nằm giữa nhựa như mockup.
// Vòng 7: 0 (bánh đúng tâm -> thân cao 34 px trên tâm, đè vạch / cỏ)
SHBoard.TAXI_DY_K = 0.4;
SHBoard.RING_TD = 8;                          // vòng 14: nửa dây cung lấy hướng đường hình (_ringDirLA, px quãng)
SHBoard.RING_SM = 36;                         // vòng 14: làm trơn chỗ hình trên vòng +-36 px quãng (_ringSmooth, độ cong liền ở chỗ nối)
SHBoard.DY_RAMP = 240;                        // ... làn dưới: về 0 trong 240 px sát cua (_dyF; vòng 14: 90 -> 240, dốc 19 -> 7 độ)
SHBoard.LANE_LIFT = 0;                        // vòng 7: bỏ nâng làn trên (trước 20 px: máy bay không vào giữa nhựa)
SHBoard.BOB_PX = 1.4;                         // nhún bánh khi chạy (px)
SHBoard.LEAN_MAX = 4;                         // nghiêng thêm theo tốc độ quay ở khúc cua (độ)
SHBoard.DRIFT = 6;                            // vòng 7b cua rộng: thân dẫn tiếp tuyến nhẹ 6 độ giữa cua (vòng 7 cua hẹp: drift 24)
SHBoard.SKID_DT = 0.16;                       // vết bánh ở cua: mỗi 0,16 s (vòng 7: 0,09)
SHBoard.SKID_OP = 35;                         // ... độ đậm 35-55 / 255 (vòng 7: 70-110)
SHBoard.T9_HYST = 5;                          // trễ khung hướng taxi9 khi quay chậm / đứng (độ, _taxiBlend lắng về khung gần)
SHBoard.T9_XW = 40;                           // vòng 14: cửa sổ trộn hai khung hướng kề (độ, giữa khe; khe 29 độ thì trộn cả khe)
SHBoard.T9_XWF = 0.7;                         // ... cửa sổ <= 0,7 khe: lệch <= 15 % khe quanh khung vẽ (nghiêng / drift / nhìn trước) không trộn
SHBoard.T9_XWMIN = 40;                        // ... quay chậm hơn (độ/s, lọc) thì không trộn theo hướng mà lắng về khung gần
SHBoard.T9_XR = 30;                           // ... trọng số đổi tối đa / s khi đang quay (theo hướng)
SHBoard.T9_XRS = 6;                           // ... khi lắng (đổi ~0,17 s)
SHBoard.T9_XU = 1;                            // ... bù hợp dáng (x GEO.taxi9.xu; 0 = không bù)
// vòng 13 (anh 15/11 "đoạn cua ... rõ là máy bay thu nhỏ rồi phóng to lại"): khung hướng vẽ phối cảnh có cỡ nhìn thấy khác
// nhau — sqrt(diện tích alpha) đo từ atlas (GEO.taxi9.va, art_pos.py): r 132 / ur 118 / dr 122 / u, d 101 px khung -> qua cua
// cỡ 100 -> 90 -> 76 -> 90 -> 100 %, mỗi lần đổi khung nhảy 10-16 % trong 1 khung. Bù: nhóm hướng phóng T9_VK x (va.r / va[k] - 1)
SHBoard.T9_VK = 1;                            // 1 = đủ (cỡ nhìn thấy mọi hướng = khung r), 0 = tắt bù
SHBoard.t9k = function (key) {
    var T9 = SHArt.GEO.taxi9, K = T9._k || (T9._k = {}), V = T9.va;
    if (K[key] === undefined) K[key] = V && V.r && V[key] ? 1 + SHBoard.T9_VK * (V.r / V[key] - 1) : 1;
    return K[key];
};
SHBoard.wrap180 = function (a) { return ((a % 360) + 540) % 360 - 180; };
SHBoard.TAXI_H = 92;                          // cao hình máy bay đường lăn (~khung 115 x TAXI_SCALE): đích đường cong vào vòng
SHBoard.BUMP_OUT = 0.25;                      // húc nhẹ: tối đa 0,25 s chạy tới xe chắn (GR không ghi số: bản gốc về chỗ ngay)
SHBoard.BUMP_BACK = 0.2;                      // ... 0,2 s lùi về
SHBoard.BUMP_NUDGE = 7;                       // xe chắn giật theo hướng bị húc (px)
SHBoard.VIEW9 = ['u', 'ur', 'r', 'dr', 'd', 'dr', 'r', 'ur'];   // khung apron9 theo hướng 8 phần (5..7 = lật ngang 3..1)
SHBoard.ARROW_ON_WHITE = [28, 46, 92];                         // mũi tên trên máy bay trắng: navy như viền chữ mockup
SHBoard.GRAIN = 'pic';     // màu hạt cát: 'pic' = màu hiển thị của tranh (pic.pal), 'plane' = đúng màu máy bay (pic.pn)
SHBoard.KIND = { 1: 'hammer', 2: 'wand', 3: 'rainbow' };
SHBoard.PROP = { hammer: 1, wand: 2, rainbow: 3 };
