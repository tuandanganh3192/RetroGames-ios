// FILE: src/jsGames/PipoRun/PRWorld.js
/**
 * PRWorld — engine Super Pipo Run bản mới (anh 11/11/2026: "engine viết lại nhưng cảm giác chơi phải giống bản gốc";
 * màn tự thiết kế trong PRLevels do tools/pipo2/levels.py sinh; quái / vật phẩm giữ bộ nấm + rùa của bản hiện tại).
 * Luật + số đo của bản cũ: scratch-mh/pipo2-spec/feel.md, hằng số ở PRFeel.
 *
 * Toạ độ px kiểu NES: ô 16 px, khu 13 hàng ô, hàng r nằm ở y = TOP + 16 r (TOP 32 dưới HUD cũ), mặt đất chuẩn hàng 11 = y
 * 208; x tính từ mép trái khu. Pipo: x = mép trái hộp 16 px, y = ĐÁY chân. Tốc độ ngang Pipo theo đơn vị 1/16 px / khung
 * (PRFeel) để chạy / nhảy y như bản cũ; quái / vật dùng px / khung thực, y = đáy.
 *
 * Mỗi khung (60 / giây) PRPlay gọi frame(nút) với bit nút: phải 1, trái 2, xuống 4, lên 8, B 0x40, A 0x80. Engine không
 * dựng node / chuỗi mới trong khung chạy (rác native mỗi khung từng làm SIGSEGV trong repo này): quái / hạt / sự kiện lấy
 * từ pool dựng sẵn, tên sự kiện là chuỗi hằng.
 *
 * Luồng (this.mode): 'play' chơi; 'pipe' chui ống; 'emerge' trồi khỏi ống; 'vine' leo dây lên khu trên; 'grow' biến
 * hình / trúng đòn (đứng hình); 'dying' Pipo chết; 'pole' tuột cột van -> 'walk' đi vào lâu đài -> 'tally' đổi giờ thành
 * điểm (+ pháo hoa); 'boss' vặn van, cầu sập -> 'walk' tới người hầu giọt nước; 'done'. PRPlay đọc this.result ('dead',
 * 'timeup', 'clear', 'warp') để hiện thẻ / qua màn / trừ mạng.
 */
var PRWorld = (function () {
    var ROWS = 13, TOP = 32, GROUND_Y = 208;
    var F = PRFeel;                                   // thông số cảm giác chơi (đo từ bản cũ)
    var SOLID = {}, BUMP = {}, HIDDEN = {};
    (function () {
        var s = '#XBMSV?PU[]()<>-_Jj=TCEKkRWQ^', i;
        for (i = 0; i < s.length; i++) SOLID[s.charCodeAt(i)] = 1;
        s = 'BMSV?Phl';
        for (i = 0; i < s.length; i++) BUMP[s.charCodeAt(i)] = 1;
        HIDDEN['h'.charCodeAt(0)] = 1; HIDDEN['H'.charCodeAt(0)] = 1;
        BUMP['H'.charCodeAt(0)] = 1;
    })();
    var CH = {};
    (function () { var s = ' #XBMSV?PUhHo[]()<>-_Jj=TCI~w|!EvcKkYRrZWQ^'; for (var i = 0; i < s.length; i++) CH[s.charAt(i)] = s.charCodeAt(i); })();
    var E_MAX = 64, FX_MAX = 48, EV_MAX = 32, LAB_MAX = 12;
    var CHAIN = [100, 200, 400, 500, 800, 1000, 2000, 4000, 5000, 8000];
    var FW_DIGIT = [0, 1, 0, 3, 0, 0, 6, 0, 0, 0];   // chữ số cuối của giờ lúc chạm cột -> số pháo hoa
    var FLY = { shot: 1, rocket: 1, wrench: 1, spikyegg: 1 };   // vật bay tiếp ngoài lúc chơi (_flyStep)
    var NOP = {};

    function World() {
        this.ents = [];
        for (var i = 0; i < E_MAX; i++) this.ents.push(newEnt());
        this.fx = [];
        for (i = 0; i < FX_MAX; i++) this.fx.push({ on: false, k: '', x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 0, a: 0 });
        this.ev = [];
        for (i = 0; i < EV_MAX; i++) this.ev.push('');
        this.evN = 0;
        this.labels = [];
        for (i = 0; i < LAB_MAX; i++) this.labels.push({ on: false, text: '', x: 0, y: 0, t: 0 });
        this.bumps = [];                              // ô đang nảy: {c, r, t}
        for (i = 0; i < 8; i++) this.bumps.push({ on: false, c: 0, r: 0, t: 0, ch: 0 });
        this.p = { x: 0, y: 0, vx: 0, vy: 0, dir: 1, movDir: 1, size: 0, fire: false, ground: true, jumping: false,
                   jumpGrav: F.AREA_FALL_GRAV, fallGrav: F.AREA_FALL_GRAV, runT: 0, runFlag: false, crouch: false,
                   star: 0, hurt: 0, swim: false, climb: false, anim: 'stand', walkV: 0, dead: false, pit: false,
                   shotT: 0, coyote: 0, onLift: -1, skid: false, prevIn: 0, jumpBuf: 0, vineId: -1, sideT: 0, revT: 0, safeX: -1 };
        this.score = 0; this.coins = 0; this.lives = 2; this.time = 400; this.timeF = 0;
        this.frames = 0; this.mode = 'play'; this.modeT = 0; this.result = ''; this.next = null;
        this.camX = 0; this.viewW = 512; this.hurry = false; this.chain = 0;
        this.poleLab = { on: false, text: '', x: 0, y: 0 };            // điểm cột cờ: bay lên dọc cột lúc cờ hạ
        this.cheatGod = false;
        this.level = ''; this.areaName = ''; this.area = null; this.W = 0; this.t = null; this.checkC = -1;
        this._seed = 12345; this._freeze = 0; this._bounceT = 0; this._ox = 0; this._lastIn = 0;
        this._growLen = F.GROW_FRAMES; this._growDir = 1; this._fw = 0;
    }

    function newEnt() {
        return { on: false, k: '', x: 0, y: 0, w: 16, h: 16, vx: 0, vy: 0, dir: -1, st: 0, t: 0, o: null, live: true,
                 c0: 0, r0: 0, a: 0, b: 0, phase: 0, hp: 0, top: false, sleep: true, id: 0, chain: 0, fireT: 0,
                 box: [0, -16, 16, 0] };
    }

    World.prototype = {
        // ============================================================ nạp màn
        /** Bắt đầu màn key ('1-1'); entry = cột vào (checkpoint) hoặc -1. */
        startLevel: function (key, entry) {
            this.level = key;
            this.time = 0;
            var lv = PRLevels.levels[key];
            this.loadArea(lv.areas[0].name, entry >= 0 ? entry : -1, true);
            this.time = lv.areas[0].time;
            this.timeF = 0; this.hurry = false;
            this.result = ''; this.next = null;
        },

        areaByName: function (name) {
            var lv = PRLevels.levels[this.level];
            for (var i = 0; i < lv.areas.length; i++) if (lv.areas[i].name === name) return lv.areas[i];
            return null;
        },

        /** Nạp khu name; at = cột vào (-1 = điểm start của khu); fresh = vào màn mới (Pipo đứng yên). */
        loadArea: function (name, at, fresh) {
            var a = this.areaByName(name);
            if (!a) return;
            this.area = a; this.areaName = name; this.W = a.w;
            this.t = new Uint8Array(a.w * ROWS);
            for (var r = 0; r < ROWS; r++) {
                var row = a.rows[r];
                for (var c = 0; c < a.w; c++) this.t[c * ROWS + r] = row.charCodeAt(c);
            }
            for (var i = 0; i < E_MAX; i++) this.ents[i].on = false;
            for (i = 0; i < FX_MAX; i++) this.fx[i].on = false;
            for (i = 0; i < LAB_MAX; i++) this.labels[i].on = false;
            for (i = 0; i < this.bumps.length; i++) this.bumps[i].on = false;
            this.poleLab.on = false;
            // hồi sinh giữa màn (vào màn mới ở cột entry): dời tới chỗ đứng CHẮC gần nhất (đất liền >= 4 ô, không hồ / bệ /
            // miệng ống) và bỏ quái phía SAU + sát trước chỗ đó (anh 12/11: "hồi sinh tại điểm trống, lại rơi xuống chết
            // tiếp"; bản cũ nạp quái theo trang từ trang giữa màn nên quái trước điểm đó không ra — 7-1 thợ hàn sau lưng ném
            // cờ lê trúng Pipo đang đứng yên)
            var respawn = fresh && at >= 0;
            if (respawn) at = this._safeCol(at, a);
            for (i = 0; i < a.ents.length; i++) {
                var dd = a.ents[i], de = PRWorld.ENT[dd[0]];
                if (respawn && de && de.enemy && dd[0] !== 'boss' && dd[1] <= at + 9) continue;
                this._spawnDef(dd);
            }
            // van boss: chạm theo CỘT (nhảy vọt qua ô van vẫn tính, như rìu cuối cầu bản cũ)
            this._valveC = -1; this._valveR = 0; this._bridgeDone = false; this._bossWin = false;
            for (c = 0; c < a.w && this._valveC < 0; c++) for (r = 0; r < ROWS; r++) if (this.t[c * ROWS + r] === CH.v) { this._valveC = c; this._valveR = r; }
            var p = this.p, sc = a.start[0], sr = a.start[1];
            if (at >= 0) {
                sc = at;
                sr = respawn ? this._standRow(at) : this._surfaceRow(at);
                if (sr < 0) sr = this._surfaceRow(at);
            }
            p.x = sc * 16; p.y = TOP + (sr + 1) * 16;
            p.vx = 0; p.vy = 0; p.ground = true; p.jumping = false; p.onLift = -1; p.sideT = 0; p.jumpBuf = 0; p.safeX = -1;
            p.swim = a.theme === 'water'; p.climb = false; p.dead = false; p.pit = false; p.crouch = false; p.sink = false;
            p.knock = 0; p.throwPose = '';
            p.jumpGrav = p.fallGrav = F.AREA_FALL_GRAV;               // quirk gốc: hụt mép trước cú nhảy đầu rơi chậm
            if (fresh) { p.dir = 1; p.movDir = 1; p.runT = 0; p.runFlag = false; }
            this._freeze = 0; this._bounceT = 0;
            this.mode = 'play'; this.modeT = 0;
            // lối ra ống đứng: đặt Pipo trong thân ống rồi cho trồi lên
            var emergeC = at >= 0 && !respawn ? at : (at < 0 && fresh && a.emerge ? sc : -1);
            if (emergeC >= 0 && this._pipeTopAt(emergeC) >= 0) {
                at = emergeC;
                var tr = this._pipeTopAt(at);
                p.x = at * 16 + 8; p.y = TOP + (tr + 1) * 16 + 16; this.mode = 'emerge'; this.modeT = 0; this._emergeY = TOP + tr * 16;
            }
            this.camX = Math.floor(Math.max(0, Math.min(p.x - F.CAM_START, this.W * 16 - this.viewW)));
            this._ox = p.x;
            this._event('area');
        },

        /** Hàng ô trống ngay trên mặt đứng ở cột c (để đặt Pipo). */
        _surfaceRow: function (c) {
            // mặt đứng THẤP nhất (dò từ dưới lên): khu có trần thì dò từ trên xuống sẽ ra nóc trần
            for (var r = ROWS - 2; r >= 1; r--) {
                if ((this._solidT(c, r + 1) || this._solidT(c + 1, r + 1)) && !this._solidT(c, r) && !this._solidT(c, r - 1)) return r;
            }
            return 9;
        },

        /** Hàng đứng CHẮC ở cột c (đất liền cột c-1..c+2, không hồ, không miệng ống, đủ cao đầu cho Pipo lớn); -1 = không. */
        _standRow: function (c) {
            if (c < 1 || c + 2 >= this.W) return -1;
            for (var r = ROWS - 2; r >= 2; r--) {
                var ok = true;
                for (var k = -1; k <= 2 && ok; k++) {
                    var g = this.tile(c + k, r + 1);
                    if (!SOLID[g] || g === CH['['] || g === CH[']'] || g === CH['('] || g === CH[')'] || g === CH.E) ok = false;
                    else if (k >= 0 && k <= 1 && (this._solidT(c + k, r) || this._solidT(c + k, r - 1))) ok = false;
                }
                for (k = 0; k <= 1 && ok; k++) {
                    var u = this.tile(c + k, r), u2 = this.tile(c + k, r - 1);
                    if (u === CH['~'] || u === CH.w || u2 === CH['~'] || u2 === CH.w || u === CH['|'] || u === CH['!']) ok = false;
                }
                if (ok) return r;
            }
            return -1;
        },

        /** Cột hồi sinh an toàn gần c nhất (ưu tiên lùi về trước, như điểm hồi sinh bản cũ đặt trước đoạn khó); tránh bệ. */
        _safeCol: function (c, a) {
            var lifts = [];
            for (var i = 0; i < a.ents.length; i++) {
                var k = a.ents[i][0];
                if (k === 'lift' || k === 'firebar' || k === 'lavablob' || k === 'spring') lifts.push(a.ents[i][1]);
            }
            for (var d = 0; d < 60; d++) {
                for (var s = 0; s < 2; s++) {
                    var cc = s ? c + d : c - d;
                    if (s && !d) continue;
                    if (this._standRow(cc) < 0) continue;
                    var near = false;
                    for (i = 0; i < lifts.length && !near; i++) if (Math.abs(lifts[i] - cc) <= 4) near = true;
                    if (!near) return cc;
                }
            }
            return c;
        },

        /** Chân Pipo đang đứng trên ô chông '^'. */
        _onSpike: function () {
            var p = this.p, r = Math.floor((p.y - TOP) / 16);
            return this.tile(Math.floor((p.x + F.SIDE_L) / 16), r) === CH['^'] || this.tile(Math.floor((p.x + F.SIDE_R) / 16), r) === CH['^'];
        },

        _pipeTopAt: function (c) {
            for (var r = 0; r < ROWS; r++) if (this.tile(c, r) === CH['[']) return r;
            return -1;
        },

        _spawnDef: function (d) {
            var e = this._newEnt(d[0], d[1] * 16, TOP + (d[2] + 1) * 16, d[3] || {});
            if (e) { e.c0 = d[1]; e.r0 = d[2]; }
        },

        // ============================================================ ô
        tile: function (c, r) {
            if (c < 0 || c >= this.W || r < 0 || r >= ROWS) return 32;
            return this.t[c * ROWS + r];
        },
        setTile: function (c, r, ch) { if (c >= 0 && c < this.W && r >= 0 && r < ROWS) this.t[c * ROWS + r] = ch; },
        _solidT: function (c, r) {
            if (c < 0) return true;                                        // tường vô hình mép trái khu
            if (c >= this.W) return false;
            if (r < 0) return false;
            return !!SOLID[this.tile(c, r)];
        },
        /** Điểm (px, py) có nằm trong ô đặc không. */
        solidAt: function (x, y) {
            var c = Math.floor(x / 16), r = Math.floor((y - TOP) / 16);
            if (r < 0) return c < 0;
            if (r >= ROWS) return false;
            return this._solidT(c, r);
        },
        tileAtPx: function (x, y) {
            var r = Math.floor((y - TOP) / 16);
            if (r < 0 || r >= ROWS) return 32;
            return this.tile(Math.floor(x / 16), r);
        },

        // ============================================================ nhịp 21 khung + số ngẫu nhiên (như bản cũ)
        /** Số khung của n nhịp tính từ bây giờ (nhịp đầu hụt theo pha đồng hồ chung). */
        _ticks: function (n) { return (n - 1) * 21 + (21 - this.frames % 21); },
        _rnd: function (n) { this._seed = (this._seed * 16807) % 2147483647; return this._seed % n; },

        // ============================================================ sự kiện / điểm / hạt
        _event: function (name) { if (this.evN < EV_MAX) this.ev[this.evN++] = name; },

        addScore: function (v, x, y) {
            this.score += v;
            if (x !== undefined) this._label(v === -1 ? '1UP' : String(v), x, y);
        },
        _label: function (text, x, y) {
            for (var i = 0; i < LAB_MAX; i++) {
                var l = this.labels[i];
                if (!l.on) { l.on = true; l.text = text; l.x = x; l.y = y; l.t = 0; return; }
            }
        },
        _chainScore: function (n, x, y) {
            if (n >= CHAIN.length) { this.oneUp(x, y); return; }
            this.addScore(CHAIN[n], x, y);
        },
        oneUp: function (x, y) {
            this.lives = Math.min(99, this.lives + 1);
            this._label('1UP', x, y);
            this._event('1up');
        },
        addCoin: function () {
            this.coins++;
            this.score += 200;
            if (this.coins >= 100) { this.coins -= 100; this.lives = Math.min(99, this.lives + 1); this._event('1up'); }
            this._event('coin');
        },
        _fx: function (k, x, y, vx, vy, life) {
            for (var i = 0; i < FX_MAX; i++) {
                var f = this.fx[i];
                if (!f.on) { f.on = true; f.k = k; f.x = x; f.y = y; f.vx = vx; f.vy = vy; f.t = 0; f.life = life; return f; }
            }
            return null;
        },

        _newEnt: function (k, x, y, o) {
            for (var i = 0; i < E_MAX; i++) {
                var e = this.ents[i];
                if (e.on) continue;
                e.on = true; e.k = k; e.x = x; e.y = y; e.vx = 0; e.vy = 0; e.dir = -1; e.st = 0; e.t = 0; e.o = o || {};
                e.live = true; e.a = 0; e.b = 0; e.phase = 0; e.hp = 0; e.top = false; e.sleep = true; e.id = i;
                e.w = 16; e.h = 16; e.chain = 0; e.fireT = 0;
                var d = PRWorld.ENT[k];
                if (d && d.init) d.init.call(this, e);
                var bx = d && d.box, b = e.box;
                if (bx) { b[0] = bx[0]; b[1] = bx[1]; b[2] = bx[2]; b[3] = bx[3]; }
                else { b[0] = 0; b[1] = -e.h; b[2] = e.w; b[3] = 0; }
                return e;
            }
            return null;
        },

        // ============================================================ mỗi khung
        frame: function (inp) {
            this.frames++;
            this.evN = 0;
            this.modeT++;
            var p = this.p, m0 = this.mode;
            this._ox = p.x;
            if (this._bounceT > 0) this._bounceT--;
            switch (this.mode) {
                case 'play':
                    this._play(inp);
                    if (p.ground && p.onLift < 0 && !p.swim) p.safeX = p.x;     // chỗ đứng chắc gần nhất (cheat bất tử)
                    break;
                case 'grow':
                    if (this.modeT >= this._growLen) {
                        this.mode = 'play';
                        if (this._growDir < 0) {
                            this._freeze = F.SHRINK_STILL;                      // trúng đòn: quái / giờ đứng thêm
                            if (p.knock && !p.swim) {                           // bật lùi ra xa quái (anh 12/11 "va chạm ko thật")
                                p.vx = p.knock * F.KNOCK_VX; p.vy = F.KNOCK_VY; p.ground = false; p.jumping = false;
                                p.onLift = -1; p.fallGrav = F.FALL_GRAV[0];
                            }
                            p.knock = 0;
                        }
                    }
                    break;
                case 'pipe': this._pipeStep(); break;
                case 'emerge': this._emergeStep(); break;
                case 'vine': this._vineStep(); break;
                case 'dying': this._dyingStep(); break;
                case 'pole': this._poleStep(); break;
                case 'walk': this._walkStep(); break;
                case 'tally': this._tallyStep(); break;
                case 'boss': this._bossStep(); break;
                case 'done': break;
            }
            // kéo cờ / đi vào lâu đài / tính giờ / chui ống / cầu sập không chạy _entsStep: đạn lửa của Pipo và đạn bay của
            // quái vẫn bay tiếp tới khi vỡ / ra khỏi màn (anh 13/11 "kéo cờ mà bắn đạn, kết thúc màn thì đạn lửa dừng lơ lửng")
            if (m0 !== 'play' && m0 !== 'grow' && m0 !== 'dying') this._flyStep();
            this._fxStep();
            this._labelStep();
            this._bumpStep();
            if (this.mode === 'play' || this.mode === 'grow') this._camera();
            p.prevIn = inp;
        },

        _play: function (inp) {
            var p = this.p, still = this._freeze > 0;
            this._lastIn = inp;
            if (still) this._freeze--;
            else if (++this.timeF >= F.TIME_FRAMES) {                       // đồng hồ: 1 đơn vị / 24 khung
                this.timeF = 0;
                if (this.time > 0) this.time--;
                if (this.time === F.HURRY && !this.hurry) { this.hurry = true; this._event('hurry'); }
                if (this.time === 0) { this.result = 'timeup'; this.die(true); return; }
            }
            if (p.star > 0) { p.star--; if (p.star === F.STAR_MUSIC_LEFT) this._event('starend'); }
            if (p.hurt > 0) p.hurt--;
            if (p.shotT > 0) p.shotT--;
            if (p.sideT > 0) p.sideT--;
            if (p.climb) this._climb(inp);
            else this._movePlayer(inp);
            if (this.mode !== 'play') return;
            this._entsStep(false, still);
            if (this.mode !== 'play') return;
            this._touchTiles();
            if (this.mode === 'play' && p.ground && p.onLift < 0 && this._onSpike()) this.hurtPlayer({ x: p.x + 8 + p.movDir * 6, w: 0 });
            if (this.mode === 'play' && this._valveC >= 0 && p.x + 8 >= this._valveC * 16 + 2) this._valve(this._valveC, this._valveR);
            // rơi khỏi đáy màn: chỉ tính khi đỉnh hình Pipo đã qua đáy khung nhìn (anh 12/11 "rơi xuống vực giữa chừng cũng
            // chết"); chìm hồ dung nham / nước: tính khi đã ngập hẳn dưới mặt hồ
            if (this.mode === 'play' && (p.y - this._ph() > F.PIT_Y || (p.sink && p.y - this._ph() > this._sinkY + 2))) {
                if (this.area.fallTo && !p.sink) { this._fallTo(this.area.fallTo); return; }
                this.die(true);
            }
        },

        // ============================================================ Pipo di chuyển (§1.1–1.3)
        _movePlayer: function (inp) {
            var p = this.p, R = (inp & 1) !== 0, L = (inp & 2) !== 0, D = (inp & 4) !== 0, A = (inp & 0x80) !== 0,
                B = (inp & 0x40) !== 0, aEdge = A && !(p.prevIn & 0x80), bEdge = B && !(p.prevIn & 0x40);
            if (p.swim) { this._swim(inp, R, L, A, aEdge, B, bEdge); return; }
            if (p.sink) {                                                     // chìm dần trong hồ, hết điều khiển
                p.vy = Math.min(1.6, p.vy * 0.9 + 0.12); this._integrate(); p.anim = 'jump'; return;
            }
            var dirIn = R && !L ? 1 : L && !R ? -1 : 0;
            // ngồi: chỉ dạng lớn, trên đất; xuống + trái / phải cùng lúc = bỏ cả hai
            if (p.ground) {
                if (D && (R || L)) { dirIn = 0; p.crouch = false; }
                else p.crouch = D && p.size > 0;
                if (p.crouch) dirIn = 0;
            }
            if (bEdge && p.fire && !p.crouch && this._countShots() < F.SHOT_MAX) this._shoot();
            // ---- ngang (đơn vị 1/16 px / khung), gia tốc /256
            var v = p.vx, av = Math.abs(v), mov = v > 0 ? 1 : v < 0 ? -1 : p.movDir, max, acc;
            if (p.runT > 0) p.runT--;
            if (p.ground) {
                if (dirIn) p.dir = dirIn;                                    // trên đất mặt quay theo tay
                if (dirIn && dirIn === mov && B) p.runT = F.RUN_HOLD;
                if (dirIn && dirIn === mov && (B || p.runT > 0)) { max = F.RUN_MAX; acc = F.RUN_ACC; }
                else { max = F.WALK_MAX; acc = (p.runFlag || av >= F.FAST_AT) ? F.FAST_ACC : F.WALK_ACC; }
            } else if (av >= F.AIR_FAST_AT) { max = F.RUN_MAX; acc = F.RUN_ACC; }
            else { max = F.WALK_MAX; acc = p.runFlag ? F.FAST_ACC : F.WALK_ACC; }
            // mặt ngược hướng chạy: phanh gấp đôi (trên đất trễ 3 khung đầu như số đo bản cũ: phanh từ đi 14 k, từ chạy 20 k)
            if (p.ground && dirIn && v !== 0 && dirIn !== mov) p.revT++; else p.revT = 0;
            if (v !== 0 && p.dir !== mov && (!p.ground || p.revT > F.SKID_DELAY)) acc *= 2;
            acc /= 256;
            if (this.area.ice && p.ground && p.onLift < 0)
                acc *= dirIn === 0 ? F.ICE_STOP : (v !== 0 && dirIn !== mov) ? F.ICE_TURN : F.ICE_GO;
            if (dirIn !== 0) {
                v += dirIn * acc;
                if (v * dirIn > max) v = dirIn * max;                        // thả B: cắt thẳng về tốc độ đi
            } else if (p.ground) {
                if (v > 0) v = Math.max(0, v - acc); else if (v < 0) v = Math.min(0, v + acc);
            }
            // cờ chạy nhanh / chụp phanh về 0 (chỉ trên đất)
            if (p.ground) {
                av = Math.abs(v);
                if (av >= F.RUNFLAG_AT) p.runFlag = true;
                else if (inp & 0x4f) {
                    var lr = R && L ? 9 : dirIn;
                    if (lr === mov) p.runFlag = false;
                    else if (av < F.SKID_SNAP) { v = 0; mov = p.dir; }
                }
            }
            p.vx = v;
            if (v > 0) p.movDir = 1; else if (v < 0) p.movDir = -1; else p.movDir = mov;
            p.skid = p.ground && v !== 0 && p.dir !== p.movDir;
            // ---- nhảy (+ đệm nhảy 7 khung khi giữ A tới lúc chạm đất, nhảy trễ 5 khung sau khi hụt mép)
            if (p.ground) p.coyote = F.COYOTE; else if (p.coyote > 0) p.coyote--;
            if (aEdge) p.jumpBuf = F.JUMP_BUF + 1;
            if (p.jumpBuf > 0) p.jumpBuf--;
            if (!A) p.jumpBuf = 0;
            if (p.jumpBuf > 0 && (p.ground || p.coyote > 0) && !p.jumping) {
                p.jumpBuf = 0;
                this._jump();
            }
            // trọng lực: đang lên + giữ A liên tục = nhẹ; thả A thì nặng tới hết cú nhảy. y += v rồi mới v += g (như bản cũ)
            var g = (p.jumping && A && p.vy < 0) ? p.jumpGrav : p.fallGrav;
            if (p.jumping && !A) p.jumping = false;
            this._integrate();
            if (!p.ground && p.onLift < 0) {
                p.vy += g / 256;
                if (p.vy >= F.FALL_CLAMP) p.vy = F.FALL_MAX;
            }
            // hoạt cảnh
            if (p.crouch) p.anim = 'crouch';
            else if (!p.ground) p.anim = 'jump';
            else if (p.skid) p.anim = 'skid';
            else if (p.vx !== 0 || dirIn) p.anim = 'walk';
            else p.anim = 'stand';
            p.walkV = Math.abs(p.vx) / 16;
        },

        /** Bật nhảy: lớp tốc độ ngang (phần nguyên) chọn vận tốc / trọng lực (bảng PRFeel.JUMP_CLASS). */
        _jump: function () {
            var p = this.p, sp = Math.floor(Math.abs(p.vx)), k = 0, cls = F.JUMP_CLASS;
            while (k < cls.length - 1 && sp >= cls[k]) k++;
            p.vy = F.JUMP_VY[k];
            p.jumpGrav = F.JUMP_GRAV[k]; p.fallGrav = F.FALL_GRAV[k];
            p.jumping = true; p.ground = false; p.coyote = 0; p.onLift = -1;
            this._event(p.size ? 'jumpbig' : 'jump');
        },

        /** Dời Pipo theo vx / vy + va chạm ô bằng cảm biến điểm của bản cũ (§1.8): hai chân, một điểm đầu giữa, hông. */
        _integrate: function () {
            var p = this.p, big = p.size > 0 && !p.crouch, wasGround = p.ground;
            if (p.sink) {                                                     // đang chìm: rơi thẳng qua mặt hồ, không va chạm
                p.x += p.vx / 16; p.y += p.vy; p.ground = false;
                return;
            }
            // ---- ngang
            p.x += p.vx / 16;
            var s1 = p.y - 8, s2 = big ? p.y - 24 : s1, rx = p.x + F.SIDE_R, lx = p.x + F.SIDE_L;
            var hitR = this.solidAt(rx, s1) || this.solidAt(rx, s2), hitL = this.solidAt(lx, s1) || this.solidAt(lx, s2);
            if (hitR && !hitL) {
                p.x = Math.floor(rx / 16) * 16 - F.SIDE_R - 0.01;
                if (p.vx > 0) p.vx = 0;
                p.sideT = F.SIDE_T;
            } else if (hitL && !hitR) {
                p.x = Math.floor(lx / 16) * 16 + 16 - F.SIDE_L;
                if (p.vx < 0) p.vx = 0;
                p.sideT = F.SIDE_T;
            }
            if (p.x < this.camX) { p.x = this.camX; if (p.vx < 0) p.vx = 0; }      // mép trái màn chặn
            if (p.x > this.W * 16 - 16) { p.x = this.W * 16 - 16; if (p.vx > 0) p.vx = 0; }
            // ---- dọc
            if (p.onLift >= 0) {
                var lift = this.ents[p.onLift];
                if (!lift.on || p.x + F.FOOT_R < lift.x || p.x + F.FOOT_L > lift.x + lift.w) p.onLift = -1;
                else { p.y = lift.y; p.vy = 0; p.ground = true; return; }
            }
            if (!p.ground) {
                p.y += p.vy;
                if (p.vy < 0) {
                    // cụng đầu: một điểm giữa (x+8), lún >= 4 px mới tính -> lệch góc thì trượt qua như bản cũ
                    var ho = big ? 28 : 14, hx = p.x + 8, hy = p.y - ho, hr = Math.floor((hy - TOP) / 16);
                    var hc = Math.floor(hx / 16), ht = this.tile(hc, hr);
                    if (hr >= 0 && (SOLID[ht] || HIDDEN[ht]) && ((Math.floor(hy - TOP) & 15) >= F.HEAD_MIN_DEPTH)) {
                        p.y = TOP + (hr + 1) * 16 + ho;
                        var nv = this._hitBlock(hc, hr);
                        p.vy = nv; p.jumping = false;
                    }
                } else if (this._feetSolid(p.x, p.y)) {
                    var top = Math.floor((p.y - TOP) / 16) * 16 + TOP;
                    if (p.y - top < F.LAND_DEPTH) { p.y = top; this._land(); }
                    else {                                                     // lún sâu: chân đụng tường
                        var lf = this.solidAt(p.x + F.FOOT_L, p.y), rf = this.solidAt(p.x + F.FOOT_R, p.y);
                        if (lf && !rf) p.x = Math.floor((p.x + F.FOOT_L) / 16) * 16 + 16 - F.FOOT_L;
                        else if (rf && !lf) p.x = Math.floor((p.x + F.FOOT_R) / 16) * 16 - F.FOOT_R - 0.01;
                        else { p.y = top; this._land(); }
                    }
                }
            } else if (!this._feetSolid(p.x, p.y + 1)) {
                // hụt mép: rơi với trọng lực rơi của cú nhảy gần nhất (quirk gốc)
                p.ground = false; p.vy = 0; p.jumping = false;
            }
            if (!wasGround && p.ground) this._event('land');
        },

        _feetSolid: function (x, y) {
            return this.solidAt(x + F.FOOT_L, y) || this.solidAt(x + F.FOOT_R, y);
        },

        _land: function () {
            var p = this.p;
            p.ground = true; p.vy = 0; p.jumping = false;
            this.chain = 0;
        },

        _ph: function () { var p = this.p; return p.size && !p.crouch ? 32 : 16; },

        // ---- bơi (khu nước, §1.5)
        _swim: function (inp, R, L, A, aEdge, B, bEdge) {
            var p = this.p, dirIn = R && !L ? 1 : L && !R ? -1 : 0;
            if (bEdge && p.fire && this._countShots() < F.SHOT_MAX) this._shoot();
            if (dirIn) p.dir = dirIn;
            var max = p.ground ? F.SWIM_FLOOR_MAX : F.SWIM_MAX, v = p.vx, acc = F.WALK_ACC / 256;
            if (dirIn) { v += dirIn * acc; if (v * dirIn > max) v = dirIn * max; }
            else if (p.ground) { if (v > 0) v = Math.max(0, v - acc); else if (v < 0) v = Math.min(0, v + acc); }
            p.vx = v;
            if (aEdge) { p.vy = p.y - 32 < F.SWIM_TOP ? 0 : F.SWIM_VY; p.ground = false; p.jumping = true; this._event('swim'); }
            var g = (p.jumping && A && p.vy < 0) ? F.SWIM_GRAV_HOLD : F.SWIM_GRAV;
            if (!A) p.jumping = false;
            this._integrate();
            if (!p.ground) { p.vy += g / 256; if (p.vy > F.SWIM_FALL_MAX) p.vy = F.SWIM_FALL_MAX; }
            if (p.y - 32 < F.SWIM_TOP - 8 && p.vy < 0) p.vy = 0;          // mặt nước
            p.anim = p.ground ? (p.vx !== 0 ? 'walk' : 'stand') : 'swim';
            p.walkV = Math.abs(p.vx) / 16;
        },

        // ---- leo dây (§1.6)
        _climb: function (inp) {
            var p = this.p, U = (inp & 8) !== 0, D = (inp & 4) !== 0, R = (inp & 1) !== 0, L = (inp & 2) !== 0;
            p.vx = 0;
            p.vy = U ? -F.CLIMB_UP : D ? F.CLIMB_DOWN : 0;
            p.y += p.vy;
            p.anim = 'climb';
            p.walkV = Math.abs(p.vy);
            if (p.y - this._ph() < TOP - 8 && this.area.vine) {           // lên khỏi mép trên: sang khu trên
                this.mode = 'vine'; this.modeT = 0; return;
            }
            var e = this.ents[p.vineId];
            if (!e || !e.on || (D && p.y >= e.y + 2)) { p.climb = false; p.ground = false; p.vy = 0; return; }
            if ((R && p.dir < 0) || (L && p.dir > 0)) { p.climb = false; p.ground = false; p.vx = (R ? 1 : -1) * 8; p.vy = 0; }
        },

        _countShots: function () {
            var n = 0;
            for (var i = 0; i < E_MAX; i++) if (this.ents[i].on && this.ents[i].k === 'shot') n++;
            return n;
        },
        /** Ném lửa: quả lửa ra từ NẮM TAY của khung ném (đất / trên không / bơi, PRFeel.HAND), cả hai hướng (anh 12/11 "đạn
         *  ko xuất phát từ tay nên nhìn giả"). Tay lọt vào tường thì nổ ngay ở tường như bản cũ. */
        _shoot: function () {
            var p = this.p, pose = p.swim ? 'swim' : p.ground ? 'throw' : 'air', h = F.HAND[pose];
            var hx = p.x + 8 + p.dir * h[0], hy = p.y - h[1];
            p.throwPose = pose; p.shotT = F.THROW_T;
            this.handX = hx; this.handY = hy;
            var e = this._newEnt('shot', hx - 4, hy + 4, {});
            if (e) {
                e.vx = p.dir * F.SHOT_VX; e.vy = F.SHOT_VY0; e.sleep = false; e.t = 0;
                this._event('shoot');
                if (this.solidAt(hx, hy)) this._shotPop(e);
            }
        },

        // ============================================================ khối (§4)
        /** Cụng ô (c, r) từ dưới; trả vận tốc dọc mới của Pipo (đặc +1, khối nảy 0, đập vỡ gạch -2). */
        _hitBlock: function (c, r) {
            var ch = this.tile(c, r), p = this.p, k = String.fromCharCode(ch);
            if (!BUMP[ch]) { this._event('bumpwall'); return F.HEAD_SOLID_VY; }
            if (this._bounceT > 0) return F.HEAD_BUMP_VY;                     // khối thứ hai trong 16 khung: chặn, không nảy
            this._bounceT = F.BLOCK_BOUNCE_T;
            var x = c * 16, y = TOP + r * 16;
            this._killOnTop(c, r);
            if (k === 'B') {
                if (p.size) {
                    this.setTile(c, r, CH[' ']);
                    this._debris(x, y);
                    this.addScore(50);
                    this._event('break');
                    return F.HEAD_BREAK_VY;
                }
                this._bump(c, r, ch);
                this._event('bump');
                return F.HEAD_BUMP_VY;
            }
            if (k === 'M') {                                                  // gạch nhiều xu: ra xu tới hết 11 nhịp
                var mc = this._mc || (this._mc = {}), key = this.level + this.areaName + c + ',' + r;
                if (mc[key] === undefined) mc[key] = this.frames + this._ticks(F.MULTI_TICKS);
                this._coinPop(x, y);
                var last = this.frames >= mc[key];
                if (last) this.setTile(c, r, CH.U);
                this._bump(c, r, last ? CH.U : ch);
                return F.HEAD_BUMP_VY;
            }
            this.setTile(c, r, CH.U);
            this._bump(c, r, CH.U);
            if (k === '?' || k === 'h') { this._coinPop(x, y); return F.HEAD_BUMP_VY; }
            this._event('itemup');
            if (k === 'P') this._newEnt(p.size ? 'flower' : 'shroom', x, y, { rise: true });
            else if (k === 'H' || k === 'l') this._newEnt('oneup', x, y, { rise: true });
            else if (k === 'S') this._newEnt('star', x, y, { rise: true });
            else if (k === 'V') this._newEnt('vine', x, y, {});
            return F.HEAD_BUMP_VY;
        },
        _bump: function (c, r, ch) {
            for (var i = 0; i < this.bumps.length; i++) {
                var b = this.bumps[i];
                if (!b.on) { b.on = true; b.c = c; b.r = r; b.t = 0; b.ch = ch; return; }
            }
        },
        /** Độ nảy (px, âm = lên) của ô (c, r) đang nảy; 0 nếu không. */
        bumpOff: function (c, r) {
            for (var i = 0; i < this.bumps.length; i++) {
                var b = this.bumps[i];
                if (b.on && b.c === c && b.r === r) return -F.BUMP_CURVE[b.t];
            }
            return 0;
        },
        _bumpStep: function () {
            for (var i = 0; i < this.bumps.length; i++) {
                var b = this.bumps[i];
                if (b.on && ++b.t >= F.BUMP_CURVE.length) b.on = false;
            }
        },
        _coinPop: function (x, y) {
            this._fx('coinpop', x, y - 16, 0, F.COINPOP_VY, F.COINPOP_LIFE);
            this.addCoin();
        },
        _debris: function (x, y) {
            var v = F.DEBRIS;
            this._fx('chunk', x + 4, y + 4, -v[0], v[1], 90); this._fx('chunk', x + 12, y + 4, v[0], v[1], 90);
            this._fx('chunk', x + 4, y + 12, -v[0], v[2], 90); this._fx('chunk', x + 12, y + 12, v[0], v[2], 90);
        },
        /** Cụng khối thì quái / vật phẩm đứng trên khối bị hất, xu nằm trên khối bật lên. */
        _killOnTop: function (c, r) {
            var top = TOP + r * 16;
            if (this.tile(c, r - 1) === CH.o) { this.setTile(c, r - 1, CH[' ']); this._coinPop(c * 16, top - 16); }
            for (var i = 0; i < E_MAX; i++) {
                var e = this.ents[i];
                if (!e.on || !e.live) continue;
                if (Math.abs(e.y - top) <= 2 && e.x + e.w > c * 16 && e.x < c * 16 + 16) {
                    var d = PRWorld.ENT[e.k];
                    if (d && d.bumped) d.bumped.call(this, e);
                }
            }
        },

        _touchTiles: function () {
            var p = this.p, h = this._ph(), x0 = p.x + F.SIDE_L, x1 = p.x + F.SIDE_R, y0 = p.y - h + 2, y1 = p.y - 1;
            var c0 = Math.floor(x0 / 16), c1 = Math.floor(x1 / 16), r0 = Math.floor((y0 - TOP) / 16), r1 = Math.floor((y1 - TOP) / 16);
            for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
                var ch = this.tile(c, r);
                if (ch === CH.o) { this.setTile(c, r, CH[' ']); this.addCoin(); this._fx('twinkle', c * 16 + 8, TOP + r * 16 + 8, 0, 0, 16); }
                else if (ch === CH['~'] || ch === CH.w) {
                    // rơi vào hồ: chìm dần sau mặt hồ (hình Pipo nằm sau ô), ngập hẳn mới tính chết — không bật chết giữa mặt hồ
                    if (!p.sink && p.y - 4 > TOP + r * 16 && !this.area.fallTo) {
                        var sy = TOP + r * 16;
                        while (this.tileAtPx(p.x + 8, sy - 1) === CH['~'] || this.tileAtPx(p.x + 8, sy - 1) === CH.w) sy -= 16;
                        p.sink = true; this._sinkY = sy; p.vx *= F.SINK_SLOW; this._event('splash');
                        this.hitX = p.x + 8; this.hitY = sy;
                    }
                }
                else if ((ch === CH['|'] || ch === CH['!']) && this.mode === 'play') { this._grabPole(c, r); return; }
            }
            // chui ống: đứng giữa miệng ống (lệch tâm <= 4 px) + bấm xuống; ống ngang: đẩy sang phải vào miệng
            var pipes = this.area.pipes;
            for (var i = 0; i < pipes.length; i++) {
                var q = pipes[i];
                if (q.dir === 'down' && p.ground && (this._lastIn & 4)) {
                    var top = TOP + q.r * 16;
                    if (Math.abs(p.y - top) < 1 && Math.abs(p.x + 8 - (q.c * 16 + 16)) <= 4) { this._enterPipe(q); return; }
                } else if (q.dir === 'right' && p.ground && (this._lastIn & 1)) {
                    var my = TOP + (q.r + 2) * 16;
                    if (Math.abs(p.y - my) < 1 && p.x + F.SIDE_R >= q.c * 16 - 1) { this._enterPipe(q); return; }
                }
            }
        },

        // ============================================================ ống / dây / chết
        _enterPipe: function (q) {
            this.mode = 'pipe'; this.modeT = 0; this._pipe = q;
            var p = this.p;
            p.vx = 0; p.vy = 0; p.anim = q.dir === 'down' ? 'stand' : 'walk'; p.crouch = false;
            if (q.dir === 'down') p.x = q.c * 16 + 8;
            this._event('pipe');
        },
        _pipeStep: function () {
            var p = this.p, q = this._pipe, down = q.dir === 'down';
            if (this._pipeDone) {                                         // ống cuối màn: Pipo đã khuất trong ống
                if (this.modeT === 20) this._event('clearmusic');
                if (this.modeT >= F.PIPE_CLEAR_WAIT) { this.mode = 'tally'; this.modeT = 0; this._walkTo = null; this._fw = -1; this._pipeDone = false; }
                return;
            }
            if (down) p.y += F.PIPE_SPEED; else { p.x += F.SIDE_PIPE_SPEED; p.walkV = F.SIDE_PIPE_SPEED; }
            if (this.modeT >= (down ? F.PIPE_FRAMES : F.SIDE_PIPE_FRAMES)) {
                // ống cuối màn (anh 12/11 "map nào kết thúc chui ống ở map đó"): chui vào là QUA MÀN, không trồi lên kéo cờ
                if (q.to === '@clear') {
                    this._pipeDone = true; this.modeT = 0; p.anim = 'none';
                    // hiệu ứng qua màn "đi từ dưới đất lên" (anh 13/11): ống cạnh nối ống đứng đâm lên trần -> vệt sáng chạy
                    // dọc ống đứng lên rồi xu / sao (dưới nước: bọt) phun ra ở đỉnh. pcX = tâm ống đứng, pcY = miệng ống cạnh
                    var vc = q.c;
                    while (vc < q.c + 4 && this.tile(vc, q.r - 1) !== CH['(']) vc++;
                    this.pcX = (vc < q.c + 4 ? vc : q.c) * 16 + 16; this.pcY = TOP + q.r * 16 + 16;
                    this._event('pipeclear');
                    return;
                }
                if (this.level !== q.to && PRLevels.levels[q.to]) {            // ống tắt sang màn khác
                    this.result = 'warp'; this.next = q.to; this.mode = 'done'; return;
                }
                this.loadArea(q.to, q.at, false);
            }
        },
        _emergeStep: function () {
            var p = this.p;
            p.y -= F.PIPE_SPEED;
            p.anim = 'stand';
            if (p.y <= this._emergeY) { p.y = this._emergeY; this.mode = 'play'; p.ground = true; }
        },
        /** Rơi khỏi đáy vườn xu: sang khu đích ở cột at, thả từ trên trời xuống. */
        _fallTo: function (f) {
            this.loadArea(f.to, f.at, false);
            var p = this.p;
            p.y = TOP - 8; p.vy = 0; p.ground = false; p.jumping = false;
            p.jumpGrav = p.fallGrav = F.AREA_FALL_GRAV;
        },
        _vineStep: function () {
            var p = this.p;
            p.y -= F.CLIMB_UP;
            if (this.modeT > 40) {
                var v = this.area.vine;
                p.climb = false;
                this.loadArea(v.to, -1, false);
            }
        },

        /** Pipo trúng đòn: lớn -> nhỏ (đứng hình 15 khung, quái / giờ đứng thêm 40, chớp bất tử, rồi bật lùi ra xa src),
         *  nhỏ -> chết. src = vật gây đòn (có x / w) để biết hướng bật. */
        hurtPlayer: function (src) {
            var p = this.p;
            if (this.cheatGod || p.star > 0 || p.hurt > 0 || p.sink || this.mode !== 'play') return;
            var sx = src && src.x !== undefined ? src.x + (src.w || 16) / 2 : p.x + 8 + p.dir;
            this.hitX = (p.x + 8 + sx) / 2; this.hitY = p.y - (p.size ? 16 : 8);
            if (p.size > 0) {
                p.size = 0; p.fire = false; p.hurt = F.HURT_FRAMES; p.crouch = false;
                p.knock = sx > p.x + 8 ? -1 : 1;
                this.mode = 'grow'; this.modeT = 0; this._growDir = -1; this._growLen = F.SHRINK_FREEZE;
                this._event('shrink');
                return;
            }
            this.die(false);
        },
        die: function (force) {
            var p = this.p, pit = p.sink || p.y - this._ph() > F.PIT_Y;
            if (this.cheatGod && !force) return;
            if (this.cheatGod && force && pit) {                              // bất tử rơi hố: đặt lại lên mặt đất gần nhất
                // mặt đứng THẤP nhất của cột (dò từ dưới lên): dò từ trên xuống thì lâu đài có trần ra mặt trên trần
                // lùi về chỗ đứng chắc gần nhất thêm 2 ô để còn đà chạy (đặt sát mép hố thì nhảy không tới)
                var c0 = Math.floor(((p.safeX >= 0 ? Math.min(p.safeX, p.x) : p.x) - 32) / 16);
                for (var c = Math.max(0, c0); c >= 0; c--) {
                    for (var r = ROWS - 2; r >= 1; r--) {
                        if (this._solidT(c, r + 1) && !this._solidT(c, r) && !this._solidT(c, r - 1) &&
                            this.tile(c, r + 1) !== CH['~'] && this.tile(c, r + 1) !== CH.w) {
                            p.x = c * 16; p.y = TOP + (r + 1) * 16; p.vy = 0; p.vx = 0; p.ground = true; p.sink = false;
                            // màn không cuộn lùi: kéo khung về sau chỗ đặt, không thì mép trái màn ép Pipo lún vào tường
                            this.camX = Math.min(this.camX, Math.max(0, p.x - F.CAM_START));
                            return;
                        }
                    }
                }
            }
            if (this.cheatGod && this.result !== 'timeup') return;
            if (this.mode === 'dying') return;
            this.mode = 'dying'; this.modeT = 0;
            p.dead = true;
            p.pit = pit;
            // rơi hố / chìm hồ: GIỮ NGUYÊN dạng + màu đang có (anh 12/11 "rơi xuống vực tự nhiên hoá xanh"), rơi tiếp như bản
            // cũ; trúng đòn / hết giờ: hình chết, đứng hình rồi bật lên
            if (!pit) { p.size = 0; p.fire = false; p.vx = 0; p.vy = 0; p.anim = 'dead'; p.sink = false; }
            this._event('die');
        },
        _dyingStep: function () {
            var p = this.p;
            if (p.pit) {                                                      // rơi tiếp khỏi màn (đã khuất dưới đáy / hồ)
                p.x += p.vx / 16; p.y += p.vy; p.vy = Math.min(F.FALL_MAX, p.vy + F.FALL_GRAV[0] / 256);
            } else {
                if (this.modeT === F.DIE_WAIT) p.vy = F.DIE_VY;
                if (this.modeT > F.DIE_WAIT) { p.y += p.vy; p.vy += F.DIE_GRAV; }
            }
            if (this.modeT >= F.DIE_FRAMES) { if (this.result !== 'timeup') this.result = 'dead'; this.mode = 'done'; }
        },

        // ============================================================ cuối màn (§1.6, §5)
        /** Chạm cột cờ (đo lõi cũ 1-1, pipo2-fix/old/flag.js): bám cột ngay độ cao chạm (bên trái, mặt phải), Pipo + cờ đầu
         *  boss cùng tuột 2 px / khung (cờ luôn từ đỉnh), số điểm bay lên dọc cột; cờ chạm đáy (sớm nhất khung 62) thì cộng
         *  điểm, Pipo chuyển sang bên phải cột quay mặt trái 24 khung, rồi nhảy xuống đi vào lâu đài. */
        _grabPole: function (c, r) {
            var p = this.p, top = p.y - 32, k = 0;
            while (k < F.POLE_Y.length && top >= F.POLE_Y[k]) k++;
            this.mode = 'pole'; this.modeT = 0; this._poleSt = 0;
            p.vx = 0; p.vy = 0; p.x = c * 16 + F.POLE_GRAB_DX; p.dir = 1; p.anim = 'pole'; p.crouch = false;
            p.climb = false; p.jumping = false; p.ground = false;
            this._poleScore = F.POLE_SCORE[k];
            var L = this.poleLab;
            L.on = true; L.text = String(this._poleScore); L.x = c * 16 + 26; L.y = TOP + (ROWS - 3) * 16 - 4;
            this._fw = FW_DIGIT[this.time % 10];
            this._poleC = c;
            this._event('pole');
            var g = this._goalFlag = this._findEnt('goal');
            if (g) g.y = F.FLAG_START;
        },
        _findEnt: function (k) {
            for (var i = 0; i < E_MAX; i++) if (this.ents[i].on && this.ents[i].k === k) return this.ents[i];
            return null;
        },
        _poleStep: function () {
            var p = this.p, base = TOP + (ROWS - 3) * 16, g = this._goalFlag, gEnd = base - F.FLAG_END, L = this.poleLab;
            if (this._poleSt === 0) {
                if (p.y < base) p.y = Math.min(base, p.y + F.POLE_SLIDE);
                if (g && g.y < gEnd) { g.y = Math.min(gEnd, g.y + F.POLE_SLIDE); L.y -= F.POLE_SLIDE; }
                if (p.y >= base && (!g || g.y >= gEnd) && this.modeT >= F.POLE_MIN) {
                    this._poleSt = 1; this.modeT = 0;
                    this.score += this._poleScore;
                    p.x = this._poleC * 16 + F.POLE_SWAP_DX; p.dir = -1;          // sang bên phải cột, quay mặt trái
                    this._event('clearmusic');
                }
            } else if (this.modeT >= F.POLE_SWAP_WAIT) {
                p.dir = 1; p.vx = 0; p.vy = 0; this.mode = 'walk'; this.modeT = 0;
                this._walkTo = this._findEnt('castle');
            }
        },
        /** Tự đi phải bằng vật lý đi (khoá cuộn) tới cửa lâu đài / người hầu. Sau cầu sập: boss vẫn rơi tiếp tới khuất. */
        _walkStep: function () {
            var p = this.p, tgt = this._walkTo;
            if (this._bossWin) this._entsStep(true, false);
            p.vx = Math.min(F.WALK_MAX, p.vx + F.WALK_ACC / 256);
            p.x += p.vx / 16; p.anim = 'walk'; p.walkV = p.vx / 16; p.dir = 1;
            if (!this._feetSolid(p.x, p.y + 1)) {
                p.anim = 'jump';
                p.y += p.vy; p.vy = Math.min(F.FALL_MAX, p.vy + F.FALL_GRAV[0] / 256);
                if (this._feetSolid(p.x, p.y)) { p.y = Math.floor((p.y - TOP) / 16) * 16 + TOP; p.vy = 0; }
            }
            var stopX = tgt ? (this._bossWin ? tgt.x - 18 : tgt.x + 32) : this.W * 16;
            if (p.x >= stopX || p.x > this.W * 16 - 16) {
                if (this._bossWin) {
                    // tới chỗ người được cứu: mưa hoa giấy suốt lời cảm ơn (PRView 'rescue', anh 13/11 hiệu ứng qua màn)
                    if (tgt) { this.hitX = tgt.x + 8; this.hitY = tgt.y - 16; }
                    this._event('rescue');
                    p.anim = 'stand'; p.vx = 0; this.result = 'clear'; this.mode = 'done'; return;
                }
                p.anim = 'none';
                this.mode = 'tally'; this.modeT = 0;
            }
        },
        _tallyStep: function () {
            if (this.time > 0) {
                var n = Math.min(this.time, F.TALLY_STEP);
                this.time -= n; this.score += n * 50;
                if ((this.modeT & 7) === 0) this._event('tick');
                this._tallyEnd = this.modeT;
                return;
            }
            // pháo hoa vào lâu đài (anh 13/11 "đi vào lâu đài thì có pháo hoa"): LUÔN bắn ít nhất FW_SHOW phát — tên lửa bay
            // từ nóc lâu đài lên FW_RISE khung rồi nổ (fwX / fwY / fwK cho PRView); chữ số cuối của giờ lúc chạm cột là
            // 1 / 3 / 6 thì từng ấy phát đầu +500 như bản cũ. Ống cuối màn (_fw = -1) không bắn: hiệu ứng riêng 'pipeclear'.
            var t = this.modeT - (this._tallyEnd || 0) - 20, n = this._fw < 0 ? 0 : Math.max(F.FW_SHOW, this._fw);
            if (n > 0 && t >= 0) {
                var i = Math.floor(t / F.FW_GAP), u = t % F.FW_GAP;
                if (i < n) {
                    if (u === 0) {
                        var cs = this._walkTo, cx = cs ? cs.x + 40 : this.camX + 200;
                        // nổ cao hơn nóc lâu đài, thấp hơn dải HUD (mép trên màn ~ y 52, HUD che thêm ~20 px)
                        this.fwX = cx - 64 + this._rnd(128); this.fwY = 88 + this._rnd(32); this.fwK = i % 3;
                        this.fwX0 = cx - 10 + this._rnd(20); this.fwY0 = cs ? cs.y - 48 : 176;
                        this._event('fwlaunch');
                    } else if (u === F.FW_RISE) {
                        if (i < this._fw) this.score += 500;
                        this._event('firework');
                    }
                    return;
                }
                t -= n * F.FW_GAP;
            }
            if (t > (n > 0 ? F.FW_TAIL : this._fw < 0 ? F.PIPE_CLEAR_TAIL : 40)) { this.result = 'clear'; this.mode = 'done'; }
        },
        _valve: function (c, r) {
            var p = this.p;
            this.mode = 'boss'; this.modeT = 0; p.vx = 0; p.vy = Math.max(0, p.vy); p.anim = 'stand'; this._valveC = -1;
            this.setTile(c, r, CH[' ']);
            this._bridgeC = c - 1;
            this._event('valve');
            var b = this._findEnt('boss');
            if (b && b.live) b.st = 9;                                        // boss đứng hình chờ rơi
        },
        _bossStep: function () {
            var p = this.p;
            if (!p.ground) {                                                  // Pipo đang nhảy lúc chạm van: rơi xuống đất rồi đứng
                p.y += p.vy; p.vy = Math.min(F.FALL_MAX, p.vy + F.FALL_GRAV[0] / 256);
                if (this._feetSolid(p.x, p.y)) { p.y = Math.floor((p.y - TOP) / 16) * 16 + TOP; p.vy = 0; p.ground = true; }
            }
            // cầu sập từng ô từ phải sang trái (mỗi 4 khung một ô), xong thì boss rơi
            if (!this._bridgeDone && this.modeT % F.BRIDGE_STEP === 0) {
                var c = this._bridgeC, found = false;
                for (var r = 0; r < ROWS; r++) if (this.tile(c, r) === CH.E || this.tile(c, r) === CH.c) { this.setTile(c, r, CH[' ']); found = true; }
                if (found) { this._bridgeC--; this._event('bridge'); }
                else {
                    this._bridgeDone = true; this._bridgeT = this.modeT;
                    var b = this._findEnt('boss');
                    if (b && b.st === 9) { b.st = 10; b.vy = 0; b.t = 0; this._event('bossfall'); }
                }
            }
            this._entsStep(true, false);
            if (this._bridgeDone && !this._bossWin) {
                // boss rơi HẲN khỏi khung nhìn rồi mới đi tiếp (anh 12/11 "boss rơi xuống lưng chừng rồi đứng im như lỗi")
                var bb = this._findEnt('boss');
                if (!bb || bb.y >= F.BOSS_GONE || this.modeT > this._bridgeT + 300) {
                    this._bossWin = true;
                    this.mode = 'walk'; this.modeT = 0; this._walkTo = this._findEnt('helper'); p.vx = 0;
                    this._event('worldclear');
                }
            }
        },

        // ============================================================ camera (§2): như bản cũ, chỉ tiến
        _camera: function () {
            var p = this.p, maxX = Math.max(0, this.W * 16 - this.viewW);
            var step = Math.floor(p.x) - Math.floor(this._ox);
            if (step > 0 && p.sideT === 0) {
                var sx = Math.floor(this._ox) - this.camX;              // vị trí màn TRƯỚC bước này
                if (sx >= F.CAM_FROM) this.camX += (step >= 2 && sx < F.CAM_SETTLE) ? step - 1 : step;
            }
            if (this.camX > maxX) this.camX = maxX;
        },

        // ============================================================ hạt + chữ điểm
        _fxStep: function () {
            for (var i = 0; i < FX_MAX; i++) {
                var f = this.fx[i];
                if (!f.on) continue;
                f.t++;
                f.x += f.vx; f.y += f.vy;
                if (f.k === 'chunk') { f.vy = Math.min(F.DEBRIS_MAX, f.vy + F.DEBRIS_G); }
                else if (f.k === 'coinpop') { f.vy += F.COINPOP_GRAV; }
                if (f.t >= f.life) {
                    if (f.k === 'coinpop') this._label('200', f.x + 8, f.y);
                    f.on = false;
                }
            }
        },
        _labelStep: function () {
            for (var i = 0; i < LAB_MAX; i++) {
                var l = this.labels[i];
                if (!l.on) continue;
                l.y -= 1;
                if (++l.t >= F.LABEL_LIFE) l.on = false;
            }
        },

        // ============================================================ quái (§3)
        /** bossOnly: cảnh cầu sập chỉ chạy boss; still: quái đứng hình sau khi Pipo trúng đòn (vẫn ăn được đồ). */
        _entsStep: function (bossOnly, still) {
            var p = this.p, wake = this.camX + this.viewW - 1 + F.SPAWN_R, farR = this.camX + this.viewW + F.DESPAWN;
            var even = (this.frames & 1) === 0;
            for (var i = 0; i < E_MAX; i++) {
                var e = this.ents[i];
                if (!e.on) continue;
                var d = PRWorld.ENT[e.k] || NOP;
                if (e.sleep) { if (e.x < wake) e.sleep = false; else continue; }
                if (bossOnly && e.k !== 'boss' && e.k !== 'bossfire') continue;
                if (d.step && !(still && !d.item)) d.step.call(this, e);
                if (!e.on) continue;
                if (!d.keep && (e.x < this.camX - (d.despawnL || F.DESPAWN) || (!d.stay && e.x > farR))) { e.on = false; continue; }
                if (e.y > 340) { e.on = false; continue; }                       // đáy khung nhìn y 292
                if (this.mode !== 'play' && !bossOnly) return;
                // người x quái chỉ xét khung chẵn (bản cũ); đồ ăn xét mọi khung
                if (d.touch && !p.dead && (d.item || even) && this._overlap(e)) d.touch.call(this, e);
                if (this.mode !== 'play' && !bossOnly) return;
            }
        },
        /** Chỉ các vật đang bay (FLY) + quái vừa bị hạ đang lộn rơi: chạy bước di chuyển, không xét chạm Pipo; ra khỏi
         *  khung nhìn / rơi quá đáy thì tắt. */
        _flyStep: function () {
            for (var i = 0; i < E_MAX; i++) {
                var e = this.ents[i];
                if (!e.on || e.sleep || e.k === 'boss' || e.k === 'bossfire') continue;   // boss: _bossStep / _walkStep tự chạy
                if (e.st === 99) PRWorld.flipStep(e);
                else if (FLY[e.k]) PRWorld.ENT[e.k].step.call(this, e);
                else continue;
                if (e.on && (e.x < this.camX - 32 || e.x > this.camX + this.viewW + 32 || e.y > 340)) e.on = false;
            }
        },
        /** Hộp Pipo (lớn 12×24, nhỏ / ngồi 10–12×12) chạm hộp quái (e.box: trái, trên, phải, dưới tính từ x / đáy). */
        _overlap: function (e) {
            var p = this.p, big = p.size > 0 && !p.crouch, b = e.box;
            var pl = p.x + (p.size ? 2 : 3), pr = p.x + (p.size ? 14 : 13), pt = p.y - (big ? 24 : 12);
            return pr > e.x + b[0] && pl < e.x + b[2] && p.y > e.y + b[1] && pt < e.y + b[3];
        },
        /** Dẫm (ChkForPlayerInjury bản cũ): Pipo đang rơi >= 1 px / khung (phần nguyên > 0) là dẫm; quái "hi" (ID >= $07 bản cũ:
         *  cá bay, rùa chong chóng, yêu tinh mây, tên lửa) thêm: chân Pipo cao hơn đáy quái 4 px là dẫm DÙ Pipo đang lên —
         *  cá lao từ dưới vào chân thì CÁ chết (đo lõi cũ 2-3, pipo2-fix/old/fish.js; anh 12/11). */
        isStomp: function (e) {
            var p = this.p, d = PRWorld.ENT[e.k] || NOP;
            if (p.ground) return false;
            if (p.vy >= 1) return true;
            return !!d.hi && p.y < e.y - 4;
        },
        /** Nảy sau khi dẫm: -4 (quái nhẹ -3) + phần lẻ đang rơi; giữ A không nảy cao hơn. */
        bounce: function (e) {
            var p = this.p, d = e ? (PRWorld.ENT[e.k] || NOP) : NOP, fr = p.vy > 0 ? p.vy - Math.floor(p.vy) : 0;
            p.vy = (d.light ? F.STOMP_VY_LIGHT : F.STOMP_VY) + fr;
            p.jumping = false; p.ground = false; p.coyote = 0; p.onLift = -1;
        },
        stompScore: function (e) {
            this._chainScore(this.chain, e.x + 8, e.y - 16);
            this.chain++;
        },
        /** Quái chạm Pipo đang bất tử sao: hất bay. */
        starKill: function (e) {
            if (this.p.star <= 0) return false;
            this.flipKill(e);
            this.addScore(e.k === 'bolete' ? 100 : 200, e.x + 8, e.y - 16);
            return true;
        },
        /** Hạ quái kiểu lật ngửa (bóng nước / mai / sao / cụng gạch): vy -3, vx 1 ra xa Pipo, rơi khỏi màn. */
        flipKill: function (e) {
            var away = e.x + e.w / 2 >= this.p.x + 8 ? 1 : -1;
            e.live = false; e.st = 99; e.vy = F.FLIP_VY; e.vx = away * F.FLIP_VX; e.k2 = e.k;
            this.hitX = e.x + e.w / 2; this.hitY = e.y - e.h / 2;
            this._event('kick');
        },

        // ---- quái đi + va chạm ô
        /** Đi ngang có trọng lực: quay đầu khi đụng tường (dò x / x+16 ở đáy - 4); ledge = quay khi ô dưới tâm trống;
         *  face = đáp đất thì quay mặt về Pipo; g = trọng lực riêng (rùa nhảy). */
        walker: function (e, speed, ledge, g, face) {
            e.vx = e.dir * speed;
            e.x += e.vx;
            var yb = e.y - 4;
            if (e.dir > 0 ? this.solidAt(e.x + e.w, yb) : this.solidAt(e.x - 0.01, yb)) {
                e.x -= e.vx; e.dir = -e.dir;
            }
            var was = e.top;
            this.fall(e, g);
            if (face && !was && e.top) e.dir = this.p.x + 8 < e.x + 8 ? -1 : 1;
            if (ledge && e.top && !this.solidAt(e.x + 8, e.y + 2)) { e.x -= e.vx; e.dir = -e.dir; }
        },
        /** y += vy rồi vy += g (trần 3, như bản cũ), đáp đỉnh ô. */
        fall: function (e, g) {
            e.y += e.vy;
            e.vy += g || F.E_GRAV;
            if (e.vy >= F.E_FALL_CLAMP) e.vy = F.E_FALL_MAX;
            e.top = false;
            if (e.vy >= 0 && (this.solidAt(e.x + 2, e.y) || this.solidAt(e.x + e.w - 2, e.y))) {
                e.y = Math.floor((e.y - TOP) / 16) * 16 + TOP; e.vy = 0; e.top = true;
            }
        },
        _hitE: function (a, o) {
            var ab = a.box, ob = o.box;
            return a.x + ab[0] < o.x + ob[2] && a.x + ab[2] > o.x + ob[0] && a.y + ab[1] < o.y + ob[3] && a.y + ab[3] > o.y + ob[1];
        },
        /** Hai quái đi bộ chạm nhau: cả hai quay đầu (khung lẻ, như bản cũ). */
        bumpOthers: function (e) {
            if ((this.frames & 1) === 0) return;
            for (var i = 0; i < E_MAX; i++) {
                var o = this.ents[i];
                if (o === e || !o.on || !o.live || o.sleep || !PRWorld.ENT[o.k] || !PRWorld.ENT[o.k].walker) continue;
                if (o.st !== 0) continue;
                if (this._hitE(e, o)) {
                    if ((e.dir > 0 && e.x < o.x) || (e.dir < 0 && e.x > o.x)) e.dir = -e.dir;
                }
            }
        },
        /** Mai trượt hạ quái trên đường: chuỗi riêng từng mai 500, 800, 1000, 2000, 4000, 5000, 8000, 1UP. */
        shellHits: function (e) {
            for (var i = 0; i < E_MAX; i++) {
                var o = this.ents[i];
                if (o === e || !o.on || !o.live || o.sleep) continue;
                var d = PRWorld.ENT[o.k];
                if (!d || !d.enemy || d.noShell) continue;
                if (!this._hitE(e, o)) continue;
                if (d.shell && o.st === 2) {                                   // hai mai trượt đâm nhau: cả hai chết
                    this.flipKill(o); this.flipKill(e);
                    this.addScore(1000, o.x + 8, o.y - 16);
                    return;
                }
                this.flipKill(o);
                this._chainScore(3 + e.chain++, o.x + 8, o.y - 16);
            }
        },

        // ============================================================ cheat (anh 11/11)
        setGod: function (on) { this.cheatGod = !!on; },

        // ---- tiện cho PRView / PRPlay
        TOP: TOP, ROWS: ROWS, CH: CH, GROUND_Y: GROUND_Y
    };

    World.TOP = TOP; World.ROWS = ROWS; World.CH = CH; World.SOLID = SOLID; World.GROUND_Y = GROUND_Y;
    return World;
})();

/** Hành vi quái / vật thể: PRWorld.ENT[loại] = { init, step, touch, bumped, enemy, walker, keep, item, box, light,
 *  noShell, shell, stay, despawnL } (gọi với this = World). */
PRWorld.ENT = {};
