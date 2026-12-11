// FILE: src/jsGames/PixelFist/PFView.js
/**
 * PFView — vẽ trận: sàn (nền xa trôi chậm + mặt sàn), hai võ sĩ, bóng, đạn, tia trúng đòn, tối màn lúc tuyệt chiêu,
 * rung màn. Toạ độ thế giới -> màn: x = W/2 + (x - camX) * Z, y = FLOOR + y * Z (Z = cao màn / 500).
 *
 * Cảm giác đánh (làm lại 29/10, anh muốn "chơi phải thật đã"): người bị đánh lắc ngang suốt lúc khựng, lóe trắng (bản
 * sao cộng sáng của chính khung đó), bóng mờ đuổi theo lúc ra chiêu đặc biệt / bay K.O., nhún khi tiếp đất, máy quay
 * zoom vào người bị K.O. (và người bật tuyệt chiêu) + chớp trắng cả màn, dải cắt cảnh xiên có võ sĩ cỡ lớn khi tuyệt
 * chiêu. Zoom chỉ áp cho lớp cam (sàn + võ sĩ); dải cắt cảnh / tên chiêu / chớp trắng nằm ngoài nên không bị phóng.
 *
 * Có art (PFArt.anim) thì võ sĩ là MỘT Sprite đổi khung theo hoạt cảnh: đòn tấn công chia khung theo khởi động / ra đòn /
 * hồi (pf_anims.json cột 4-5 = khung ra đòn đầu / khung hồi đầu, thiếu thì chia đều theo TOT). Chưa có art thì dựng hình
 * tạm bằng các khối màu (dựng một lần, mỗi khung chỉ đổi vị trí / scale / xoay) — tay / chân vươn ra đúng hộp đánh thật.
 * Không vẽ lại DrawNode mỗi khung, không tạo object / chuỗi trong render (bài học SIGSEGV arm64).
 */
var PFView = cc.Node.extend({
    ctor: function (W, H, m) {
        this._super();
        this.W = W; this.H = H; this.m = m;
        var Z = H / 500;
        this.Z = Z;
        // iOS ngang: máy quay đi quá tường thêm _camIn để võ sĩ bị dồn góc không nằm dưới tai thỏ (anh 09/12). Chặn 32:
        // ảnh sàn 1536 px phủ ±775 thế giới, tường ±720, rung màn tối đa ~21 (12 x 1,8) -> 720 + 32 + 21 < 775, nền vẫn
        // phủ kín. Android 0.
        this._camIn = Math.min(PFUi.safeX(), 32 * Z);
        this.FLOOR = 74 * Z;
        this._shake = 0; this._shakeA = 0; this._t = 0;
        this.box = [0, 0, 0, 0];
        this.cam = new cc.Node();                         // lớp zoom: sàn + tối màn + võ sĩ
        this.addChild(this.cam, 0);
        this.far = new cc.Node();
        this.cam.addChild(this.far, 0);
        this.world = new cc.Node();
        this.cam.addChild(this.world, 1);
        this._buildStage(m.stage);
        this.dark = new cc.LayerColor(cc.color(4, 2, 10, 255), W, H);
        this.dark.setOpacity(0);
        this.cam.addChild(this.dark, 2);
        this.front = new cc.Node();                       // võ sĩ + đạn + tia (trên lớp tối của tuyệt chiêu)
        this.cam.addChild(this.front, 3);
        this.shadows = [];
        this.bodies = [];
        for (var i = 0; i < 2; i++) {
            var sh = new cc.DrawNode();                // bóng bầu dục: một chấm tròn vẽ MỘT lần, bẹt bằng scale
            sh.drawDot(cc.p(0, 0), 50, cc.color(0, 0, 0, 90));
            this.front.addChild(sh, 0);
            this.shadows.push(sh);
            this.bodies.push(this._buildBody(m.f[i]));
        }
        this.projN = [];
        for (var p = 0; p < m.proj.length; p++) this.projN.push(this._buildProj());
        this.fx = [];
        for (var k = 0; k < 14; k++) this.fx.push(this._buildFx());
        this._fxI = 0;
        this._buildCut();
        this.supName = PFArt.label('THOUSAND PALMS', 30 * Z, { color: [255, 230, 120] });
        this.supName.setVisible(false);
        this.addChild(this.supName, 6);
        this.flashW = new cc.LayerColor(cc.color(255, 255, 255, 255), W, H);   // chớp trắng cả màn (K.O., tuyệt chiêu)
        this.flashW.setOpacity(0);
        this.flashW.setVisible(false);
        this.addChild(this.flashW, 9);
        this._wf = 0; this._wfN = 1; this._wfA = 0;
        this._zoom = 1; this._zT = 1; this._zHold = 0; this._zWx = 0; this._zWy = 110; this._zOn = false;
        this.dizzy = [];
        for (var d = 0; d < 2; d++) {
            var dz = PFArt.label('* * *', 18 * Z, { color: [255, 240, 120], lite: true });
            dz.setVisible(false);
            this.front.addChild(dz, 9);
            this.dizzy.push(dz);
        }
        this.render();
    },

    // ------------------------------------------------------------ sàn
    _buildStage: function (id) {
        var W = this.W, H = this.H, Z = this.Z, c = PFView.STAGE[id] || PFView.STAGE.okinawa;
        var span = (PFData.STAGE_HALF * 2) * Z + W;
        var img = PFArt.image('stage_' + id + '.webp');
        if (img) {
            // ảnh sàn 1536 x 510 vừa cao màn (dư 16 cho rung), trôi cùng camera: rộng ~1530 >= 2 x STAGE_HALF mọi khổ
            // màn nên không lộ mép; chân võ sĩ (FLOOR) nằm trên dải sàn dưới của tranh, không trượt so với sàn
            var is = img.getContentSize(), sc = (H + 16 * Z) / is.height;
            img.setScale(sc);
            img.setAnchorPoint(0.5, 0);
            img.setPosition(0, -8 * Z);
            this.world.addChild(img, 0);
            this._img = img;
            return;
        }
        // hình tạm: trời chuyển màu + dãy cột xa (trôi chậm) + mặt sàn kẻ vạch (trôi theo camera)
        var sky = new cc.LayerGradient(cc.color(c.top[0], c.top[1], c.top[2], 255), cc.color(c.bot[0], c.bot[1], c.bot[2], 255));
        sky.setContentSize(W, H);
        this.addChild(sky, -1);
        for (var x = -PFData.STAGE_HALF - W; x <= PFData.STAGE_HALF + W; x += 150) {
            var hgt = (120 + ((x * 7919) % 90 + 90) % 90) * Z;
            var col = PFArt.block(c.far, 46 * Z, hgt);
            col.setPosition(x * Z * 0.5 - 23 * Z, this.FLOOR + 30 * Z);
            this.far.addChild(col, 0);
            var cap = PFArt.block(c.acc, 62 * Z, 10 * Z);
            cap.setPosition(x * Z * 0.5 - 31 * Z, this.FLOOR + 30 * Z + hgt);
            this.far.addChild(cap, 1);
        }
        var floor = PFArt.block(c.floor, span, this.FLOOR);
        floor.setPosition(-span / 2, 0);
        this.world.addChild(floor, 0);
        var edge = PFArt.block(c.acc, span, 4 * Z);
        edge.setPosition(-span / 2, this.FLOOR - 4 * Z);
        this.world.addChild(edge, 1);
        for (var v = -PFData.STAGE_HALF; v <= PFData.STAGE_HALF; v += 120) {
            var ln = PFArt.block(c.line, 3 * Z, this.FLOOR - 8 * Z, 120);
            ln.setPosition(v * Z, 2 * Z);
            ln.setSkewX(v * 0.04);
            this.world.addChild(ln, 1);
        }
        var wl = PFArt.block(c.acc, 10 * Z, H, 160), wr = PFArt.block(c.acc, 10 * Z, H, 160);
        wl.setPosition((-PFData.STAGE_HALF - 4) * Z - 10 * Z, 0);
        wr.setPosition((PFData.STAGE_HALF + 4) * Z, 0);
        this.world.addChild(wl, 1); this.world.addChild(wr, 1);
    },

    // ------------------------------------------------------------ võ sĩ
    _buildBody: function (f) {
        var Z = this.Z, s = f.ch.size, b = { f: f, art: null, spr: null, parts: null, limb: null, lastFrame: null };
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        this.front.addChild(n, 5);
        b.n = n;
        if (PFArt.anim(f.ch.id, 'idle')) {
            b.art = true;
            b.spr = new cc.Sprite(PFArt.anim(f.ch.id, 'idle').frames[0]);
            b.spr.setAnchorPoint(0.5, 0);
            b.k = PFView.ART_SCALE * s * Z;
            b.spr.setScale(b.k);
            n.addChild(b.spr, 0);
            // lóe trắng: bản sao cộng sáng chồng lên đúng khung đang vẽ
            var f0 = PFArt.anim(f.ch.id, 'idle').frames[0];
            b.add = new cc.Sprite(f0);
            b.add.setAnchorPoint(0.5, 0);
            PFView.additive(b.add);
            b.add.setVisible(false);
            n.addChild(b.add, 1);
            b.addFr = f0; b.hf = 0; b.hfN = 1; b.sq = 0; b.stt = 0;
            // bóng mờ: 3 bản cộng sáng theo vị trí 2 / 4 / 6 khung trước (vòng 8 bản ghi dựng sẵn)
            b.gh = []; b.ring = []; b.ringI = 0; b.ringN = 0; b.ghA = 0; b.ghC = -1;
            for (var g = 0; g < 3; g++) {
                var gs = new cc.Sprite(f0);
                gs.setAnchorPoint(0.5, 0);
                PFView.additive(gs);
                gs.setVisible(false);
                gs._fr = f0;
                this.front.addChild(gs, 4);
                b.gh.push(gs);
            }
            for (var r = 0; r < 8; r++) b.ring.push({ x: 0, y: 0, fr: f0, sx: 1, sy: 1 });
            return b;
        }
        var rgb = PFArt.temp(f.ch.id);
        var mk = function (col, w, h, x, y) {
            var l = PFArt.block(col, w * s * Z, h * s * Z);
            l.setPosition(x * s * Z, y * s * Z);
            n.addChild(l, 1);
            return l;
        };
        b.parts = {
            legB: mk([Math.max(0, rgb[0][0] - 50), Math.max(0, rgb[0][1] - 50), Math.max(0, rgb[0][2] - 50)], 20, 86, -22, 0),
            legF: mk(rgb[0], 20, 86, 4, 0),
            torso: mk(rgb[0], 50, 72, -24, 84),
            belt: mk(rgb[2], 52, 10, -25, 84),
            head: mk(rgb[1], 32, 34, -14, 156),
            face: mk([240, 200, 160], 12, 20, 6, 160),
            arm: mk(rgb[2], 18, 52, 10, 110)
        };
        // tay / chân vươn ra (hộp đánh): khối 100 x 100 đơn vị thế giới, scale theo hộp mỗi khung
        b.limb = PFArt.block(rgb[2], 100, 100);
        b.limb.setVisible(false);
        this.front.addChild(b.limb, 6);
        return b;
    },

    _poseTemp: function (b) {
        var f = b.f, n = b.n, S = PFFighter.S, st = f.st, p = b.parts;
        var sy = 1, rot = 0, armY = 110, armX = 10, armR = 0;
        switch (st) {
            case S.CROUCH: sy = 0.64; break;
            case S.PREJUMP: case S.LAND: sy = 0.85; break;
            case S.AIR: sy = 0.8; armY = 120; break;
            case S.BLOCK: case S.GUARD: armX = 14; armY = 126; armR = -60; if (f.low) sy = 0.64; break;
            case S.HIT: rot = -10; if (f.low) sy = 0.64; break;
            case S.LAUNCH: rot = -40; break;
            case S.KD: case S.KO: rot = -88; break;
            case S.THROWN: case S.LOCKED: rot = -20; break;
            case S.GETUP: rot = -88 + Math.min(88, f.sf * 4.4); break;
            case S.DIZZY: rot = Math.sin(this._t * 0.15) * 8; break;
            case S.WIN: armY = 150; armR = 160; break;
            case S.MOVE:
                if (f.mv.crouch) sy = 0.64;
                if (f.y > 0) sy = 0.8;
                if (f.mf <= f.mv.T0) { armX = -14; armR = 30; }
                else { armX = 20; armR = -90; }
                break;
        }
        n.setScaleY(sy);
        n.setRotation(rot * f.face);
        p.arm.setPosition(armX * f.ch.size * this.Z, armY * f.ch.size * this.Z);
        p.arm.setRotation(armR);
        // tay / chân đang vươn: hiện đúng hộp đánh của lõi (từ ra đòn tới hết vài khung đầu pha hồi)
        var show = st === S.MOVE && f.mv.hb && f.mf > f.mv.T0 && f.mf <= f.mv.T1 + 4 && f.limb(this.box);
        b.limb.setVisible(!!show);
        if (show) {
            var bx = this.box, Z = this.Z;
            b.limb.setPosition(bx[0] * Z, this.FLOOR + bx[1] * Z);
            b.limb.setScaleX((bx[2] - bx[0]) * Z / 100);
            b.limb.setScaleY((bx[3] - bx[1]) * Z / 100);
        }
        // nhấp nháy trắng lúc khựng trúng đòn
        var flick = (st === S.HIT || st === S.LAUNCH) && f.hitstop > 0 && (f.hitstop & 2);
        n.setOpacity(flick ? 150 : 255);
    },

    _poseArt: function (b) {
        var f = b.f, a = PFArt.anim(f.ch.id, f.anim) || PFArt.anim(f.ch.id, 'idle'), idx;
        var nf = a.frames.length, S = PFFighter.S, st = f.st;
        if (st === S.MOVE && f.mv) {
            var mv = f.mv, mf = f.mf, row = a.split;
            if (row) {
                var a1 = row[0] - 1, a2 = row[1] - 1;
                if (mf <= mv.T0) idx = Math.floor((mf - 1) / Math.max(1, mv.T0) * a1);
                else if (mf <= mv.T1) idx = a1 + Math.floor((mf - mv.T0 - 1) / Math.max(1, mv.T1 - mv.T0) * (a2 - a1));
                else idx = a2 + Math.floor((mf - mv.T1 - 1) / Math.max(1, mv.TOT - mv.T1) * (nf - a2));
            } else idx = Math.floor((mf - 1) / Math.max(1, mv.TOT) * nf);
        } else {
            idx = Math.floor(f.af * a.fps / 60);
            idx = a.loop ? idx % nf : Math.min(nf - 1, idx);
        }
        idx = Math.max(0, Math.min(nf - 1, idx));
        var fr = a.frames[idx];
        if (fr !== b.lastFrame) { b.spr.setSpriteFrame(fr); b.lastFrame = fr; }
        var kx = b.k, ky = b.k, q;
        // thở nhẹ khi đứng (tranh một khung): co giãn dọc 1,2 %
        if (st === S.IDLE || st === S.INTRO || st === S.GUARD) ky *= 1 + 0.012 * Math.sin(this._t * 0.09 + f.idx * 2);
        if (b.sq > 0) { q = b.sq / 8; ky *= 1 - 0.1 * q; kx *= 1 + 0.07 * q; b.sq--; }          // nhún khi tiếp đất
        if (b.stt > 0) { q = b.stt / 7; ky *= 1 + 0.07 * q; kx *= 1 - 0.05 * q; b.stt--; }      // vươn khi bật nhảy
        kx *= f.face;
        // người bị đánh / đỡ lắc ngang suốt lúc khựng (biên độ giảm dần theo số khung khựng còn lại)
        var ox = 0;
        if (f.hitstop > 0 && (st === S.HIT || st === S.LAUNCH || st === S.BLOCK)) {
            ox = (this._t & 2 ? 1 : -1) * Math.min(4, 1 + f.hitstop * 0.4) * this.Z;
        }
        b.spr.setScale(kx, ky);
        b.spr.setPositionX(ox);
        // lóe trắng: vừa trúng đòn (hf giảm dần), hoặc nhấp nháy suốt lúc chính mình bật tuyệt chiêu
        var m = this.m, ha = 0;
        if (b.hf > 0) { ha = 255 * b.hf / b.hfN; b.hf--; }
        else if (m.flash > 0 && m.flashBy === f.idx) ha = 110 + 80 * Math.sin(this._t * 0.6);
        if (ha > 0) {
            if (b.addFr !== fr) { b.add.setSpriteFrame(fr); b.addFr = fr; PFView.additive(b.add); }
            b.add.setScale(kx, ky);
            b.add.setPositionX(ox);
            b.add.setOpacity(ha);
            if (!b.add.isVisible()) b.add.setVisible(true);
        } else if (b.add.isVisible()) b.add.setVisible(false);
        this._ghosts(b, fr, kx, ky);
    },

    /** Bóng mờ cộng sáng đuổi theo: chiêu đặc biệt / tuyệt chiêu, ôm khoá, bay K.O.; hết thì mờ dần trong ~12 khung. */
    _ghosts: function (b, fr, kx, ky) {
        var f = b.f, S = PFFighter.S, st = f.st, i;
        var on = (st === S.MOVE && f.mv && f.mv.special) || st === S.LOCKING || (st === S.LAUNCH && f.ko);
        if (on) {
            b.ghA = 1;
            var c = st === S.MOVE && f.mv.super ? 1 : st === S.LAUNCH ? 2 : 0;
            if (c !== b.ghC) {
                b.ghC = c;
                var rgb = PFView.GHOST[c];
                for (i = 0; i < b.gh.length; i++) b.gh[i].setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            }
        } else if (b.ghA > 0) b.ghA = Math.max(0, b.ghA - 0.08);
        if (b.ghA <= 0) {
            if (b.ringN) {
                b.ringN = 0;
                for (i = 0; i < b.gh.length; i++) b.gh[i].setVisible(false);
            }
            return;
        }
        if (!(this._t & 1)) {                              // ghi một bản mỗi 2 khung vẽ
            var e = b.ring[b.ringI];
            e.x = f.x; e.y = f.y; e.fr = fr; e.sx = kx; e.sy = ky;
            b.ringI = (b.ringI + 1) % b.ring.length;
            if (b.ringN < b.ring.length) b.ringN++;
        }
        var Z = this.Z, F = this.FLOOR, L = b.ring.length;
        for (i = 0; i < b.gh.length; i++) {
            var lag = (i + 1) * 2, gs = b.gh[i];
            if (lag > b.ringN) { if (gs.isVisible()) gs.setVisible(false); continue; }
            var g = b.ring[(b.ringI - lag + L * 2) % L];
            if (gs._fr !== g.fr) { gs.setSpriteFrame(g.fr); gs._fr = g.fr; PFView.additive(gs); }
            gs.setPosition(g.x * Z, F + g.y * Z);
            gs.setScale(g.sx, g.sy);
            gs.setOpacity((150 - i * 45) * b.ghA);
            if (!gs.isVisible()) gs.setVisible(true);
        }
    },

    // ------------------------------------------------------------ đạn + tia
    _buildProj: function () {
        var n = new cc.Node();
        var f0 = PFArt.frame('px_palm');
        if (f0) {
            var spr = new cc.Sprite(f0);
            n.addChild(spr, 2);
            n.setVisible(false);
            this.front.addChild(n, 7);
            return { n: n, glow: null, core: null, own: -1, spr: spr };
        }
        var glow = PFArt.block([255, 255, 255], 100, 100, 110);
        glow.setAnchorPoint(0.5, 0.5);
        n.addChild(glow, 0);
        var core = PFArt.block([255, 255, 255], 60, 60);
        core.setAnchorPoint(0.5, 0.5);
        n.addChild(core, 1);
        n.setVisible(false);
        this.front.addChild(n, 7);
        return { n: n, glow: glow, core: core, own: -1, spr: null };
    },

    _buildFx: function () {
        var n = new cc.Node();
        n.setCascadeOpacityEnabled(true);
        n.setCascadeColorEnabled(true);
        var f0 = PFArt.frame('fx_spark');
        if (f0) {
            var spr = new cc.Sprite(f0);
            n.addChild(spr);
            n.setVisible(false);
            this.front.addChild(n, 8);
            return { n: n, t: 0, life: 0, size: 1, on: false, spr: spr };
        }
        var a = PFArt.block([255, 255, 255], 40, 8), b = PFArt.block([255, 255, 255], 8, 40);
        a.setAnchorPoint(0.5, 0.5); b.setAnchorPoint(0.5, 0.5);
        n.addChild(a); n.addChild(b);
        var c = PFArt.block([255, 255, 255], 26, 26);
        c.setAnchorPoint(0.5, 0.5);
        c.setRotation(45);
        n.addChild(c);
        n.setVisible(false);
        this.front.addChild(n, 8);
        return { n: n, t: 0, life: 0, size: 1, on: false };
    },

    /** Tia / bụi tại toạ độ thế giới (x, y). kind: 0 trúng nhẹ, 1 trúng nặng, 2 đỡ, 3 gạt, 4 bụi, 5 va đạn. */
    spark: function (x, y, kind) {
        var e = this.fx[this._fxI];
        this._fxI = (this._fxI + 1) % this.fx.length;
        var col = PFView.FX[kind] || PFView.FX[0];
        e.on = true; e.t = 0; e.life = col[3]; e.size = col[4] * this.Z; e.wx = x; e.wy = y;
        if (e.spr) {
            var fr = PFArt.frame(PFView.FX_FRAME[kind] || 'fx_spark');
            if (fr && fr !== e.fr) { e.spr.setSpriteFrame(fr); e.fr = fr; }
            e.size *= 0.75;
            e.n.setRotation(kind === 4 ? 0 : (this._fxI * 37) % 40 - 20);
        } else {
            e.n.setColor(cc.color(col[0], col[1], col[2]));
            e.n.setRotation((this._fxI * 37) % 90);
        }
        e.n.setVisible(true);
    },

    shake: function (amp, frames) {
        if (amp >= this._shakeA || this._shake <= 0) { this._shakeA = amp; this._shake = frames; }
    },

    /** Chớp trắng cả màn: độ đục a, tắt dần trong n khung vẽ (chớp mạnh hơn mới đè chớp đang chạy). */
    whiteFlash: function (a, n) {
        if (this._wf > 0 && a < this._wfA * this._wf / this._wfN) return;
        this._wfA = a; this._wf = n; this._wfN = n;
    },

    /** Máy quay zoom k lần vào điểm thế giới (x, y) trong hold khung vẽ rồi thả về. */
    zoomTo: function (x, y, k, hold) {
        if (this._zHold > 0 && k < this._zT) return;
        this._zWx = x; this._zWy = y; this._zT = k; this._zHold = hold;
    },

    /** Sự kiện một khung trận -> tia, rung, tên tuyệt chiêu. */
    onEvents: function () {
        var m = this.m;
        for (var i = 0; i < m.evN; i++) {
            var e = m.evs[i];
            switch (e.k) {
                case 'hit': {
                    var d = this.bodies[1 - e.i];
                    d.hf = d.hfN = e.v >= 3 ? 7 : 4;                     // người bị đánh lóe trắng
                    this.spark(e.x, e.y, e.v >= 3 ? 1 : 0);
                    if (e.v >= 2) this.spark(e.x + (this._fxI & 1 ? 16 : -16), e.y + 12, 0);   // đòn vừa / nặng: hai lớp tia
                    if (e.v >= 3) this.shake(e.v >= 4 ? 9 : 6, e.v >= 4 ? 16 : 10);
                    else if (e.v === 2) this.shake(2, 5);
                    break;
                }
                case 'block': this.spark(e.x, e.y, 2); break;
                case 'parry': this.spark(e.x, e.y, 3); this.whiteFlash(70, 6); break;
                case 'clash': this.spark(e.x, e.y, 5); this.shake(4, 8); this.whiteFlash(90, 6); break;
                case 'down': this.spark(e.x, 6, 4); this.shake(e.v ? 8 : 4, 10); break;
                case 'land': this.spark(e.x, 4, 4); this.bodies[e.i].sq = 8; break;
                case 'jump': this.bodies[e.i].stt = 7; break;
                case 'grab': this.shake(3, 6); break;
                case 'ko':
                    this.shake(12, 24);
                    this.whiteFlash(230, 16);
                    this.spark(e.x, e.y, 5);
                    this.zoomTo(e.x, 105, 1.18, 80);
                    break;
                case 'super':
                    this._superCut(e.i);
                    this.whiteFlash(150, 7);
                    this.zoomTo(this.m.f[e.i].x, 115, 1.08, PFData.SUPER_FLASH);
                    break;
            }
        }
    },

    /** Dải cắt cảnh tuyệt chiêu: băng xiên ngang màn (ClippingNode), nền tối pha màu võ sĩ, võ sĩ cỡ lớn chỉ lộ nửa
     *  người trên trượt chậm, viền vàng hai mép. Dựng một lần; _superCut chỉ đổi khung / màu / chạy action. */
    _buildCut: function () {
        var W = this.W, H = this.H, Z = this.Z, bh = 118 * Z, sk = 24 * Z, hw = W / 2 + 4 * Z;
        var c = new cc.Node();
        c.setPosition(W / 2, H * 0.71);
        c.setVisible(false);
        this.addChild(c, 5);
        this.cut = c; this.cutH = bh;
        var poly = [cc.p(-hw, -bh / 2 - sk / 2), cc.p(hw, -bh / 2 + sk / 2), cc.p(hw, bh / 2 + sk / 2), cc.p(-hw, bh / 2 - sk / 2)];
        var white = cc.color(255, 255, 255, 255), clip = null;
        try {
            var st = new cc.DrawNode();
            st.drawPoly(poly, white, 0, white);
            clip = new cc.ClippingNode(st);
        } catch (e) { clip = null; }
        if (!clip) clip = new cc.Node();               // không dựng được mặt nạ: băng chữ nhật, võ sĩ không bị cắt
        c.addChild(clip, 0);
        this.cutBg = new cc.LayerColor(cc.color(14, 8, 26, 255), W + 8 * Z, bh + sk);
        this.cutBg.setPosition(-hw, -(bh + sk) / 2);
        this.cutBg.setOpacity(232);
        clip.addChild(this.cutBg, 0);
        var idle = PFArt.anim(this.m.f[0].ch.id, 'idle');
        this.cutSpr = null;
        if (idle) {
            this.cutSpr = new cc.Sprite(idle.frames[0]);
            this.cutSpr.setAnchorPoint(0.5, 0);
            clip.addChild(this.cutSpr, 1);
        }
        var edge = new cc.DrawNode(), gold = cc.color(255, 214, 90, 255);
        edge.drawSegment(poly[0], poly[1], 2.2 * Z, gold);
        edge.drawSegment(poly[3], poly[2], 2.2 * Z, gold);
        c.addChild(edge, 2);
    },

    _superCut: function (i) {
        var f = this.m.f[i], W = this.W, Z = this.Z, c = this.cut, lb = this.supName, bh = this.cutH;
        var side = f.x <= this.m.f[1 - i].x ? 1 : -1;     // 1 = người bật tuyệt chiêu đứng bên trái màn
        var rgb = PFArt.temp(f.ch.id)[2];
        this.cutBg.setColor(cc.color(Math.round(14 + rgb[0] * 0.22), Math.round(8 + rgb[1] * 0.22), Math.round(26 + rgb[2] * 0.22)));
        // tư thế thủ (idle) cỡ ~2,5 băng: băng chỉ lộ đầu + vai + nắm đấm (khung tuyệt chiêu có bộ lao ngang, cắt ra
        // chỉ còn cánh tay — thử trên máy 29/10)
        var sp = this.cutSpr, a = PFArt.anim(f.ch.id, 'idle');
        if (sp) {
            sp.stopAllActions();
            sp.setVisible(!!a);
            if (a) {
                sp.setSpriteFrame(a.frames[0]);
                var k = bh * 2.5 / 205;
                sp.setScale(k * side, k);
                sp.setPosition(-side * (W * 0.24 + 26 * Z), bh * 0.47 - bh * 2.5);
                sp.runAction(cc.moveBy(0.62, side * 52 * Z, 0));
            }
        }
        c.stopAllActions();
        c.setVisible(true);
        c.setScale(1, 0.05);
        c.runAction(cc.sequence(cc.scaleTo(0.07, 1, 1), cc.delayTime(0.45), cc.scaleTo(0.08, 1, 0.05), cc.hide()));
        lb.setString(f.ch.supMove.name || 'SUPER');
        lb.stopAllActions();
        lb.setVisible(true);
        lb.setOpacity(255);
        var y = c.getPositionY(), tx = W / 2 + side * W * 0.16, from = side > 0 ? W * 1.3 : -W * 0.3;
        lb.setPosition(from, y);
        lb.runAction(cc.sequence(cc.moveTo(0.12, tx, y), cc.moveBy(0.38, -side * 18 * Z, 0), cc.fadeOut(0.1), cc.hide()));
    },

    // ------------------------------------------------------------ mỗi khung vẽ
    render: function () {
        var m = this.m, W = this.W, Z = this.Z, F = this.FLOOR;
        this._t++;
        var cam = m.camX((W / 2 - this._camIn) / Z), sx = 0, sy = 0;
        if (this._shake > 0) {
            this._shake--;
            var a = this._shakeA * (this._shake / 16 + 0.3);
            sx = (this._t & 1 ? 1 : -1) * a; sy = (this._t & 2 ? 1 : -1) * a * 0.5;
        }
        var ox = W / 2 - cam * Z + sx;
        this.world.setPosition(ox, sy);
        this.front.setPosition(ox, sy);
        this.far.setPosition(W / 2 - cam * Z * 0.5 + sx * 0.5, sy * 0.5);
        // zoom: giữ hold khung rồi thả về 1; tâm zoom = điểm thế giới đổi ra màn, kẹp giữa màn cho sàn luôn phủ kín
        if (this._zHold > 0) this._zHold--;
        else this._zT = 1;
        var z = this._zoom;
        if (z !== this._zT) {
            z += (this._zT - z) * 0.14;
            if (Math.abs(z - this._zT) < 0.002) z = this._zT;
            this._zoom = z;
        }
        if (z !== 1) {
            var fx = Math.max(W * 0.2, Math.min(W * 0.8, ox + this._zWx * Z));
            var fy = Math.max(this.H * 0.25, Math.min(this.H * 0.6, F + this._zWy * Z));
            this.cam.setScale(z);
            this.cam.setPosition(fx * (1 - z), fy * (1 - z));
            this._zOn = true;
        } else if (this._zOn) {
            this._zOn = false;
            this.cam.setScale(1);
            this.cam.setPosition(0, 0);
        }
        if (this._wf > 0) {
            this._wf--;
            if (!this.flashW.isVisible()) this.flashW.setVisible(true);
            this.flashW.setOpacity(this._wfA * this._wf / this._wfN);
            if (this._wf === 0) this.flashW.setVisible(false);
        }
        // tối màn lúc tuyệt chiêu
        this.dark.setOpacity(m.flash > 0 ? Math.min(170, m.flash * 12) : 0);
        for (var i = 0; i < 2; i++) {
            var b = this.bodies[i], f = b.f;
            b.n.setPosition(f.x * Z, F + f.y * Z);
            if (b.art) this._poseArt(b);
            else { b.n.setScaleX(f.face); this._poseTemp(b); }
            b.n.setLocalZOrder(m.flashBy === i && m.flash > 0 ? 7 : (f.st === PFFighter.S.MOVE ? 6 : 5));
            var sh = this.shadows[i], hk = Math.max(0.35, 1 - f.y / 260);
            sh.setPosition(f.x * Z, F + 2 * Z);
            sh.setScale(hk * f.ch.size * Z, 0.16 * hk * Z);
            var dz = this.dizzy[i];
            var dzOn = f.st === PFFighter.S.DIZZY;
            if (dzOn !== dz.isVisible()) dz.setVisible(dzOn);
            if (dzOn) {
                dz.setPosition(f.x * Z + Math.sin(this._t * 0.2) * 14 * Z, F + (205 * f.ch.size + Math.cos(this._t * 0.2) * 4) * Z);
            }
        }
        for (var p = 0; p < m.proj.length; p++) {
            var pr = m.proj[p], pn = this.projN[p];
            if (!pr.on) { if (pn.n.isVisible()) pn.n.setVisible(false); continue; }
            if (pn.spr) {
                if (!pn.n.isVisible()) {
                    pn.n.setVisible(true);
                    var pf = PFArt.frame('px_' + (pr.d && pr.d.anim)) || PFArt.frame('px_palm');
                    pn.spr.setSpriteFrame(pf);
                    var fs = pf.getOriginalSize();
                    pn.k = Math.max(pr.w, pr.h) * 2.2 * Z / Math.max(fs.width, fs.height);
                }
                pn.n.setPosition(pr.x * Z, F + pr.y * Z);
                var pk = pn.k * (1 + 0.06 * Math.sin(pr.t * 0.7));
                pn.spr.setScale(pr.vx < 0 ? -pk : pk, pk);
                continue;
            }
            if (!pn.n.isVisible()) {
                pn.n.setVisible(true);
                var rgb = PFArt.temp(pr.own.ch.id)[2];
                pn.core.setColor(cc.color(Math.min(255, rgb[0] + 80), Math.min(255, rgb[1] + 80), Math.min(255, rgb[2] + 80)));
                pn.glow.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
            }
            pn.n.setPosition(pr.x * Z, F + pr.y * Z);
            var pul = 1 + 0.12 * Math.sin(pr.t * 0.6);
            pn.core.setScale(pr.w * Z / 60 * 0.75, pr.h * Z / 60 * 0.75);
            pn.glow.setScale(pr.w * Z / 100 * pul, pr.h * Z / 100 * pul);
        }
        for (var k = 0; k < this.fx.length; k++) {
            var e = this.fx[k];
            if (!e.on) continue;
            e.t++;
            if (e.t > e.life) { e.on = false; e.n.setVisible(false); continue; }
            var q = e.t / e.life;
            e.n.setPosition(e.wx * Z, F + e.wy * Z);
            e.n.setScale(e.size * (0.6 + q * 0.9));
            e.n.setOpacity(255 * (1 - q * q));
        }
    }
});

PFView.ART_SCALE = 190 / 205;
/** Sprite cộng sáng (texture nhân sẵn alpha thì ONE, ONE — độ đục vẫn làm mờ được vì opacityModifyRGB). Gọi lại sau
 *  setSpriteFrame (đổi texture thì JSB đặt lại blend). */
PFView.additive = function (s) {
    var tx = s.getTexture && s.getTexture(), pm = tx && tx.hasPremultipliedAlpha && tx.hasPremultipliedAlpha();
    s.setBlendFunc(pm ? cc.ONE : cc.SRC_ALPHA, cc.ONE);
};
// màu bóng mờ: chiêu đặc biệt (xanh), tuyệt chiêu (cam), bay K.O. (trắng)
PFView.GHOST = [[90, 170, 255], [255, 150, 50], [200, 200, 220]];   // art.py chuẩn hoá tư thế idle cao 205 px; thân thật (hộp bị đánh) cao 190 đơn vị
// tia art theo loại spark(): trúng nhẹ, trúng nặng, đỡ, gạt, bụi, va đạn
PFView.FX_FRAME = ['fx_spark', 'fx_burst', 'fx_block', 'fx_parry', 'fx_dust', 'fx_clash'];
// màu tia: r, g, b, số khung sống, cỡ
PFView.FX = [
    [255, 240, 160, 9, 1.0],      // trúng nhẹ
    [255, 200, 90, 13, 1.7],      // trúng nặng
    [140, 200, 255, 9, 1.1],      // đỡ
    [120, 255, 240, 12, 1.5],     // gạt (phản đòn)
    [190, 160, 120, 14, 1.2],     // bụi
    [255, 255, 255, 14, 2.0]      // va đạn
];
// màu sàn tạm: trời trên / dưới, cột xa, điểm nhấn, mặt sàn, vạch sàn
PFView.STAGE = {
    okinawa: { top: [250, 160, 100], bot: [110, 70, 120], far: [70, 50, 80], acc: [200, 60, 50], floor: [110, 80, 60], line: [150, 115, 85] },
    hongkong: { top: [16, 16, 40], bot: [70, 30, 80], far: [40, 30, 60], acc: [255, 60, 150], floor: [55, 55, 65], line: [90, 90, 110] },
    stadium: { top: [16, 24, 56], bot: [40, 60, 100], far: [60, 70, 90], acc: [250, 250, 250], floor: [40, 120, 55], line: [230, 240, 230] },
    steppe: { top: [110, 180, 240], bot: [200, 230, 250], far: [120, 150, 110], acc: [220, 70, 60], floor: [150, 165, 80], line: [180, 190, 110] },
    bangkok: { top: [250, 195, 120], bot: [240, 130, 80], far: [190, 100, 60], acc: [250, 210, 80], floor: [165, 115, 70], line: [200, 150, 100] },
    london: { top: [90, 100, 120], bot: [50, 60, 80], far: [60, 55, 60], acc: [200, 60, 50], floor: [80, 70, 62], line: [110, 100, 90] },
    rio: { top: [255, 120, 80], bot: [140, 40, 120], far: [90, 40, 90], acc: [60, 200, 90], floor: [200, 170, 120], line: [230, 200, 150] },
    iga: { top: [40, 80, 60], bot: [90, 140, 90], far: [40, 90, 50], acc: [150, 200, 90], floor: [80, 60, 40], line: [110, 85, 60] },
    arena: { top: [30, 10, 30], bot: [90, 40, 20], far: [70, 40, 20], acc: [240, 200, 80], floor: [120, 90, 40], line: [180, 140, 60] }
};
