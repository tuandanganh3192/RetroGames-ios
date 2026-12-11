// FILE: src/jsGames/DragonCastle/DCPad.js
/**
 * DCPad — dieu khien cam ung: JOYSTICK noi o nua trai man (cham dau thi de joystick dat ngay duoi ngon, keo xa thi de
 * chay theo ngon), nut BOM do + nut KICH NO xanh o dai phai (nut kich no chi hien khi co vat pham Remote). Bom / kich no
 * la canh len: ban mot lan moi lan cham. Ban phim (thu tren PC): mui ten / WASD, Space = bom, X / Ctrl = kich no.
 *
 * Sim chi nhan MOT huong / tick va tu lach goc khi hiep si lech lan <= 0,35 o (movePlayer); lech hon hoac goc bi chan
 * la dung im ("mac"). intent(world) do lai huong truoc khi gui (khong doi luat sim):
 *  1. huong chinh (truc troi cua joystick) di duoc -> gui huong do;
 *  2. khong di duoc vi lech lan: tu keo ve lan gan nhat (<= ALIGN o) ma o phia truoc trong -> gui huong ngang lan;
 *  3. joystick nghieng cheo (truc phu >= DIAG truc chinh) va huong phu di duoc -> luot doc tuong theo huong phu;
 *  4. khong cach nao: gui huong chinh (quay mat, sim dung yen).
 */
var DCPad = cc.Node.extend({
    ctor: function (L) {
        this._super();
        this.L = L;
        this._touches = {};
        this._keys = {};
        this._bombQ = 0;
        this._detQ = 0;
        this.dir = null;
        this.joy = null;
        var pr = L.pad;
        this.R = pr.r;
        this.base = DCArt.sprite('ui_pad_base');
        this.base.setScale(pr.r * 2 / 280);
        this.base.setPosition(pr.x, pr.y);
        this.addChild(this.base, 1);
        this.thumb = DCArt.sprite('ui_pad_thumb');
        this.thumb.setScale(pr.r * 0.78 / 96);
        this.thumb.setPosition(pr.x, pr.y);
        this.addChild(this.thumb, 2);
        this._idle();
        this.bomb = DCArt.sprite('ui_btn_bomb');
        this.bomb.setScale(L.bomb.r * 2 / 220);
        this.bomb.setPosition(L.bomb.x, L.bomb.y);
        this.addChild(this.bomb, 1);
        this.det = DCArt.sprite('ui_btn_detonate');
        this.det.setScale(L.det.r * 2 / 120);
        this.det.setPosition(L.det.x, L.det.y);
        this.det.setVisible(false);
        this.addChild(this.det, 1);
        // chu duoi nut kich no: nut chi hien khi da an REMOTE (Detonation Switch), anh hoi "nut kich hoat o dau" (29/10)
        this.detCap = DCArt.label('DETONATE', 12, { color: [255, 200, 120] });
        this.detCap.setPosition(L.det.x, L.det.y - L.det.r - 9);
        this.detCap.setVisible(false);
        this.addChild(this.detCap, 1);
        this._pulse = 0;
        var self = this;
        this._tl = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (ts) { self._touch(ts, 1); },
            onTouchesMoved: function (ts) { self._touch(ts, 2); },
            onTouchesEnded: function (ts) { self._touch(ts, 0); },
            onTouchesCancelled: function (ts) { self._touch(ts, 0); }
        });
        cc.eventManager.addListener(this._tl, this);
        this._kl = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (code) { self._key(code, true); },
            onKeyReleased: function (code) { self._key(code, false); }
        });
        cc.eventManager.addListener(this._kl, this);
    },

    /** Joystick nghi: ve cho cu, mo bot. */
    _idle: function () {
        var pr = this.L.pad;
        this._ox = pr.x; this._oy = pr.y;
        this.base.setPosition(pr.x, pr.y);
        this.thumb.setPosition(pr.x, pr.y);
        this.base.setOpacity(150);
        this.thumb.setOpacity(170);
    },

    setRemote: function (on) {
        if (this._remote === on) return;
        this._remote = on;
        this.det.setVisible(on);
        this.detCap.setVisible(on);
        // vua co REMOTE: nut kich no nay vai giay cho mat de thay
        this._pulse = on ? DCPad.DET_PULSE : 0;
        if (!on) this.det.setScale(this.L.det.r * 2 / 120);
    },

    /** Moi khung (DCPlay._syncAll): nut kich no nay trong DET_PULSE giay dau sau khi co REMOTE. */
    tick: function (dt) {
        if (this._pulse <= 0) return;
        this._pulse -= dt;
        var k = this._pulse > 0 ? 1 + 0.22 * Math.abs(Math.sin(this._pulse * 7)) : 1;
        this.det.setScale(this.L.det.r * 2 / 120 * k);
    },

    setActive: function (on) {
        this._active = on;
        if (!on) this.reset();
    },

    _in: function (c, x, y, extra) {
        var dx = x - c.x, dy = y - c.y, r = c.r + (extra || 0);
        return dx * dx + dy * dy <= r * r;
    },

    _what: function (x, y) {
        var L = this.L;
        if (this._remote && this._in(L.det, x, y, 10)) return 'det';
        if (this._in(L.bomb, x, y, 22)) return 'bomb';
        // joystick: ca nua trai duoi thanh HUD; bom: ca nua phai duoi thanh HUD (doi xung, ngon cai voi len tren van dat
        // duoc - truoc chi 62% duoi, anh che 29/10). Nut kich no (remote) xet truoc nen van uu tien; nut tam dung o HUD.
        if (y >= L.top - 4) return null;
        if (x < L.W * 0.5) return 'pad';
        if (x > L.W * 0.5) return 'bomb';
        return null;
    },

    _touch: function (ts, phase) {
        for (var i = 0; i < ts.length; i++) {
            var t = ts[i], id = t.getID(), p = t.getLocation();
            DCTouchPin.hold(t, id);
            if (phase === 0) { delete this._touches[id]; continue; }
            var prev = this._touches[id];
            if (phase === 1) {
                var w = this._what(p.x, p.y);
                if (!w) continue;
                if (w === 'pad') {
                    // da co ngon dang giu joystick thi ngon moi khong cuop
                    var busy = false;
                    for (var k in this._touches) if (this._touches[k].w === 'pad') busy = true;
                    if (busy) continue;
                    this._place(p.x, p.y);
                }
                this._touches[id] = { w: w, x: p.x, y: p.y };
                if (w === 'bomb') this._bombQ++;
                if (w === 'det') this._detQ++;
            } else if (prev) {
                prev.x = p.x; prev.y = p.y;
                if (prev.w !== 'pad') {
                    var w2 = this._what(p.x, p.y);
                    if (w2 === 'det' && prev.w === 'bomb') { prev.w = 'det'; this._detQ++; }
                    else if (w2 === 'bomb' && prev.w === 'det') { prev.w = 'bomb'; this._bombQ++; }
                }
            }
        }
        this._refresh();
    },

    /** Dat goc joystick duoi ngon (giu ca de trong man, duoi HUD). */
    _place: function (x, y) {
        var L = this.L, r = this.R;
        // iOS ngang: goc joystick khong lot vao le tai tho / goc bo ben trai (L.safeX; Android 0 = y nhu cu)
        this._ox = Math.max((L.safeX || 0) + r + 4, Math.min(L.W * 0.5 - r, x));
        this._oy = Math.max(r + 4, Math.min(L.top - r - 4, y));
        this.base.setPosition(this._ox, this._oy);
        this.base.setOpacity(235);
        this.thumb.setOpacity(255);
    },

    _key: function (code, down) {
        var K = cc.KEY, m = null;
        if (code === K.left || code === K.a) m = 'left';
        else if (code === K.right || code === K.d) m = 'right';
        else if (code === K.up || code === K.w) m = 'up';
        else if (code === K.down || code === K.s) m = 'down';
        if (m) {
            if (down) this._keys[m] = Date.now(); else delete this._keys[m];
        } else if (down && code === K.space) this._bombQ++;
        else if (down && (code === K.x || code === K.ctrl)) this._detQ++;
        this._refresh();
    },

    _refresh: function () {
        var L = this.L, dir = null, best = -1, pressedBomb = false, pressedDet = false, padT = null, R = this.R;
        for (var id in this._touches) {
            var t = this._touches[id];
            if (t.w === 'pad') padT = t;
            if (t.w === 'bomb') pressedBomb = true;
            if (t.w === 'det') pressedDet = true;
        }
        this.joy = null;
        if (padT) {
            var dx = padT.x - this._ox, dy = padT.y - this._oy, l = Math.sqrt(dx * dx + dy * dy);
            // keo qua vanh: de joystick chay theo ngon (khong bao gio "het duong" keo)
            if (l > R * 1.15) {
                var k = (l - R * 1.15) / l;
                this._ox += dx * k; this._oy += dy * k;
                this.base.setPosition(this._ox, this._oy);
                dx = padT.x - this._ox; dy = padT.y - this._oy; l = R * 1.15;
            }
            if (l > R * DCPad.DEAD) {
                var jo = this._joyO || (this._joyO = { x: 0, y: 0 });
                jo.x = dx / l; jo.y = dy / l;
                this.joy = jo;
                dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'up' : 'down');
            }
            var m = R * 0.62, s = l > m ? m / l : 1;
            this.thumb.setPosition(this._ox + dx * s, this._oy + dy * s);
        } else if (this._ox !== L.pad.x || this._oy !== L.pad.y || this.base.getOpacity() !== 150) this._idle();
        if (!dir) {
            for (var kk in this._keys) if (this._keys[kk] > best) { best = this._keys[kk]; dir = kk; }
        }
        this.dir = dir;
        this.bomb.setScale(L.bomb.r * 2 / 220 * (pressedBomb ? 0.9 : 1));
        this.det.setScale(L.det.r * 2 / 120 * (pressedDet ? 0.88 : 1));
    },

    /** Lenh cho mot tick sim; bom / kich no tieu dung hang doi (canh len). world: de do huong (lach goc / can lan). */
    intent: function (world) {
        var b = this._bombQ > 0, d = this._detQ > 0;
        if (b) this._bombQ--;
        if (d) this._detQ--;
        // mot object dung lai moi tick (sim chi doc lenh trong tick, khong giu)
        var o = this._intO || (this._intO = { move: null, bomb: false, detonate: false });
        o.move = world ? this._steer(world) : this.dir; o.bomb = b; o.detonate = d;
        return o;
    },

    _steer: function (w) {
        var d1 = this.dir, p = w.players && w.players[0];
        if (!d1 || !p || !p.alive) return d1;
        if (this._can(w, p, d1)) return d1;
        var a = this._align(w, p, d1);
        if (a) return a;
        var j = this.joy;
        if (j) {
            var hor = d1 === 'left' || d1 === 'right';
            var minor = hor ? j.y : j.x, major = hor ? j.x : j.y;
            if (Math.abs(minor) >= DCPad.DIAG * Math.abs(major)) {
                var d2 = hor ? (minor > 0 ? 'up' : 'down') : (minor > 0 ? 'right' : 'left');
                if (this._can(w, p, d2)) return d2;
            }
        }
        return d1;
    },

    /** Tick nay huong dir co lam hiep si nhuc nhich khong (cung dieu kien voi movePlayer / moveAlong cua sim). */
    _can: function (w, p, dir) {
        var M = DCPad.mov(), V = M.DIR_VECTOR[dir], E = 1e-6;
        var hor = V.x !== 0, perp = hor ? p.pos.z : p.pos.x, lane = Math.round(perp), off = perp - lane;
        if (Math.abs(off) < E) {
            var along = hor ? p.pos.x : p.pos.z, sign = hor ? V.x : V.z, target = along + sign * 0.02;
            var far = sign > 0 ? Math.ceil(target - E) : Math.floor(target + E);
            return !(hor ? M.blocksPlayer(w, p, far, lane) : M.blocksPlayer(w, p, lane, far));
        }
        if (Math.abs(off) <= DCSim.config.gameConfig.movement.cornerAssistTiles.value + E) {
            var ax = hor ? Math.round(p.pos.x) + V.x : lane, az = hor ? lane : Math.round(p.pos.z) + V.z;
            return !M.blocksPlayer(w, p, ax, az);
        }
        return false;
    },

    /** Lech lan qua xa de sim tu lach: tim lan ke ben (<= ALIGN o) co o phia truoc trong, tra huong di ngang ve lan do. */
    _align: function (w, p, dir) {
        var M = DCPad.mov(), V = M.DIR_VECTOR[dir], E = 1e-6;
        var hor = V.x !== 0, perp = hor ? p.pos.z : p.pos.x;
        var lo = Math.floor(perp + E), hi = Math.ceil(perp - E);
        if (lo === hi) return null;
        var near = Math.abs(perp - lo) <= Math.abs(perp - hi);
        var along = Math.round(hor ? p.pos.x : p.pos.z) + (hor ? V.x : V.z);
        for (var i = 0; i < 2; i++) {
            var L = (i === 0) === near ? lo : hi;
            if (Math.abs(perp - L) > DCPad.ALIGN) continue;
            var free = hor ? !M.blocksPlayer(w, p, along, L) : !M.blocksPlayer(w, p, L, along);
            if (!free) continue;
            var side = hor ? (L > perp ? 'down' : 'up') : (L > perp ? 'right' : 'left');
            if (this._can(w, p, side)) return side;
        }
        return null;
    },

    reset: function () {
        this._touches = {};
        this._keys = {};
        this._bombQ = 0;
        this._detQ = 0;
        this.dir = null;
        this.joy = null;
        this._idle();
    },

    onExit: function () {
        if (this._tl) cc.eventManager.removeListener(this._tl);
        if (this._kl) cc.eventManager.removeListener(this._kl);
        this._tl = this._kl = null;
        this._super();
    }
});

/** Vung chet joystick (phan ban kinh), nguong nghieng cheo (truc phu / truc chinh), lan can tu keo toi da (o). */
DCPad.DEAD = 0.22;
DCPad.DIAG = 0.42;
DCPad.ALIGN = 0.62;
/** Giay nut kich no nay sau khi vua an REMOTE. */
DCPad.DET_PULSE = 3.5;
DCPad.mov = function () { return DCPad._mov || (DCPad._mov = DCSim.require('sim/systems/movement')); };

/**
 * DCTouchPin - giu tham chieu JS toi moi object cc.Touch ma listener cham cua game nhan duoc.
 * Vi sao (crash Mi A2 Android 10, 29-30/10/2026, bat bang NativeCrash.cpp + ep lai tren BlueStacks bang GC moi khung):
 * JSB tao object JS cho cc.Touch bang jsb_get_or_create_weak_jsobject, voi CC_ENABLE_GC_FOR_NATIVE_OBJECTS 0 ham nay
 * KHONG root object (jsb_create_weak_jsobject thi co) nhung van ghi vao bang native->JS. Ngon tay giu can joystick thi
 * cung mot cc.Touch native song suot cu keo; giua hai su kien JS khong con ai giu object -> GC thu hoi -> su kien sau JSB
 * tra lai con tro chet -> t.getID() trong _touch doc thuoc tinh object chet (obj->type_->clasp_ null) = SIGSEGV trong
 * trinh thong dich SpiderMonkey. Ghim theo ID, KHONG xoa luc nha tay (chi ghi de khi ID dung lai): object da nha khong
 * con ai tra ra nua (cc.Touch native huy -> proxy bi go), con xoa thi listener nhan sau trong cung luot ended se hut.
 * Ban sua tan goc o C++ (frameworks/cocos2d-x ScriptingCore.cpp) chi toi duoc may khi cai APK moi; lop nay an ngay qua CDN.
 */
var DCTouchPin = {
    m: {},
    hold: function (t, id) {
        this.m[id === undefined ? t.getID() : id] = t;
    }
};
