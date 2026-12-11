// FILE: src/jsGames/SweetDash/SDTut.js
/**
 * VÁN HƯỚNG DẪN Gummy Rush (mã SweetDash) — học theo bản gốc cùng thể loại (nghiên cứu runner-work/rl-tut/nghien_cuu_tutorial.md):
 * lần đầu mở game (hồ sơ mới, chưa chơi ván nào) màn nạp vào THẲNG một ván hướng dẫn ngắn (không qua sảnh, không trừ mạng, không
 * banner / interstitial), học lần lượt: ăn kẹo / xu -> NHẢY -> NHẢY ĐÔI -> TRƯỢT (giữ) -> năng lượng tụt + tim hồi -> hố -> chữ
 * F-E-V-E-R (bay FEVER) -> quyền năng -> xong. Tới chỗ cần bấm thì thời gian chậm dần rồi DỪNG tới khi bấm đúng nút (JUMP / nhảy đôi
 * / giữ SLIDE; thả SLIDE sớm thì dừng lại chờ giữ tiếp). Không thua được (máu có sàn, rơi hố thì đặt lại trên nền). Hết ván: bảng
 * nhẹ (WELL DONE!) -> sảnh, đánh dấu xong (P.tut = 1).
 *
 *   SDTut.ON          cờ bật luồng người mới (BẬT 03/12 — anh duyệt mockup hướng dẫn rl-tut/codex/mock_tut.png)
 *   SDTut.need(P)     cần vào ván hướng dẫn? (ON + chưa xong + chưa chơi ván nào — hồ sơ cũ không bị ép)
 *   SDTut.attach(play)  gắn vào SDPlay đang dựng (ctor, o.tut): thay bộ ghép đoạn bằng chuỗi đoạn hướng dẫn SDChunks.TUT, bọc ván
 *                     không thua, trả bộ điều phối Dir (play.tut): scale() / block(inp) / allow(k) / update(dt) / mount()
 *   SDTut.complete(P, coins)  đánh dấu xong (+ xu nhặt trong ván), ghi hồ sơ
 *
 * Hiển thị theo mockup anh duyệt (runner-work/rl-tut/codex/mock_tut.png): bóng thoại liền trên đầu Gummy, bàn tay bấm / giữ đè lên
 * nút JUMP / SLIDE thật (TAP! / x2 / HOLD + vòng GIỮ), vật đang dạy sáng (lớp tối nằm dưới nó). Art trang 'tut' (tools/sd/pack_tut.py).
 */
var SDTut = (function () {
    var CELL = 40, DT = 1 / 60;
    var SEQ = ['t01', 't02', 't03', 't04', 't05', 't06', 't07', 't08', 't09'];
    var HP_FLOOR = 0.3;            // máu không xuống dưới 30 % (bản gốc: máu tối đa cố định trong ván hướng dẫn)
    // chỗ phải bấm: DỪNG NGAY (không chậm dần trước / không tăng tốc dần sau — anh 03/12: chậm dần thấy giật, bước lõi 1/60 s cách
    // khung nên chạy giật cục); khung trước đi đúng tốc thường, khung dừng đứng hình, bấm đúng thì chạy lại ngay tốc thường

    // Bước dạy theo đoạn: c = cột (ô 40 đv tính từ đầu đoạn); jump j = dấu nhảy thứ j của đoạn (SDChunks.plan: chỗ cất cánh) — n 2 =
    // nhảy đôi (lần bấm 2 sau t2 giây); slide = cụm vật treo H của đoạn; letters = 5 kẹo thấp gần các cột cs thành chữ F-E-V-E-R;
    // free = từ đây bấm tự do; hl = làm sáng khối HUD (energy / fever); hp = hạ máu xuống tỉ lệ này (thấy tụt + tim hồi); end = xong.
    var STEPS = {
        t01: [{ k: 'say', c: 1, t: 'tutHi' }, { k: 'say', c: 24, t: 'tutJelly' }, { k: 'say', c: 45, t: 'tutCoin' }],
        t02: [{ k: 'say', c: 3, t: 'tutObst' }, { k: 'jump', j: 0, n: 1 }, { k: 'say', c: 28, t: 'tutGreat' }],
        t03: [{ k: 'say', c: 8, t: 'tutTall' }, { k: 'jump', j: 0, n: 2 }, { k: 'say', c: 31, t: 'tutCool' }],
        t04: [{ k: 'say', c: 8, t: 'tutLow' }, { k: 'slide' }, { k: 'say', c: 29, t: 'tutPerfect' }],
        t05: [{ k: 'say', c: 6, t: 'tutEnergy', hl: 'energy', hp: 0.45 }, { k: 'say', c: 30, t: 'tutHeart', hl: 'heart' }],
        t06: [{ k: 'say', c: 6, t: 'tutHole' }, { k: 'jump', j: 0, n: 1 }, { k: 'say', c: 29, t: 'tutNice' }],
        t07: [{ k: 'say', c: 2, t: 'tutLetters', hl: 'fever' }, { k: 'letters', cs: [14, 18, 22, 26, 30] }],
        t08: [{ k: 'free', c: 1 }, { k: 'say', c: 2, t: 'tutPower' }, { k: 'say', c: 25, t: 'tutMagnet' }],
        t09: [{ k: 'say', c: 4, t: 'tutReady' }, { k: 'end', c: 48 }]
    };

    function need(P) { return !!(SDTut.ON && P && !P.tut && !(P.runs > 0)); }

    function complete(P, coins) {
        if (typeof SDArt !== 'undefined') SDArt.unloadPage('tut');      // art hướng dẫn chỉ dùng trong ván này (sprite đang hiện giữ texture riêng)
        P.tut = 1;
        P.coins = Math.max(0, (P.coins | 0) + Math.max(0, coins | 0));
        SDSave.flush();
    }

    // ================================================================== bộ ghép đoạn hướng dẫn (thay SDGen.Gen trên run.gen)
    /** Nối SEQ theo thứ tự rồi nền trống 'tz'. FEVER cắt thế giới phía trước (SDCore.startFever: gen.end lùi về cuối nền đáp):
     *  đoạn đã nối mà CHƯA tới (đầu đoạn sau chỗ cắt, hoặc chưa bước nào chạy) thì nối lại sau nền đáp, bước của nó đặt lại. */
    function Gen(run, dir) {
        this.run = run; this.dir = dir;
        this.end = 0; this.i = 0; this.placed = []; this.log = []; this.count = 0;
        this.nextL = 0; this.hq = []; this.hx = 1e12;
        this._end0 = 0;
    }
    Gen.prototype.fill = function (xTo) {
        if (this.end !== this._end0) this._cut();
        while (this.end < xTo) {
            var id = this.i < SEQ.length ? SEQ[this.i] : 'tz', ch = SDChunks.tut(id), X = this.end;
            this.end = this.run.addChunk(ch, X, function (k) { return k === 'P' ? 'M' : k === 'q' ? 'h' : k; });
            this.log.push(id);
            this.count++;
            if (id !== 'tz') {
                this.placed.push({ i: this.i, id: id, X0: X, X1: this.end });
                this.dir.onChunk(this.i, id, X, ch);
                this.i++;
            }
        }
        this._end0 = this.end;
    };
    Gen.prototype._cut = function () {
        var F = this.run.floors, xc = this.end, k;
        for (k = 0; k < F.length; k++) if (F[k].k === 'g' && F[k].x1 === this.end && F[k].x0 < xc) xc = F[k].x0;
        var keep = [], from = -1;
        for (k = 0; k < this.placed.length; k++) {
            var pc = this.placed[k];
            if (pc.X1 > xc && (pc.X0 >= xc || !this.dir.started(pc.i))) { if (from < 0) from = pc.i; }
            else keep.push(pc);
        }
        this.placed = keep;
        if (from >= 0) { this.i = from; this.dir.drop(from); }
        this._end0 = this.end;
    };
    /** Thanh "còn bao xa tới bình máu" (HUD) trong ván hướng dẫn: tới tim (vật 'h') kế tiếp đã nối; chưa có tim phía trước = thanh
     *  trống, không số (m 0). Ghi vào o (không tạo object mỗi khung). */
    Gen.prototype.heartBar = function (px, o) {
        var I = this.run.items, x1 = -1, x0 = this.hb0 || 0;
        for (var i = 0; i < I.length; i++) {
            var it = I[i];
            if (it.k !== 'h' || it.dropped) continue;
            if (it.x <= px) { if (it.x > x0) x0 = it.x; } else { x1 = it.x; break; }
        }
        this.hb0 = x0;
        o = o || {};
        o.x0 = x0; o.x1 = x1 < 0 ? px + 1 : x1;
        var f = x1 < 0 ? 0 : (px - x0) / Math.max(1, x1 - x0);
        o.f = f < 0 ? 0 : f > 1 ? 1 : f; o.m = x1 < 0 ? 0 : Math.max(0, Math.ceil((x1 - px) / 40));
        return o;
    };

    // ================================================================== điều phối (logic thuần + gọi lớp hiển thị View)
    function Dir(play, run) {
        this.P = play; this.R = run;
        this.steps = [];          // bước chưa chạy, theo x tăng
        this.fired = {};          // chỉ số đoạn đã có bước chạy (đoạn "đã bắt đầu")
        this.wait = null;         // { s, need: 'jump' | 'slide', text }
        this.free = false; this.done = false; this.ts = 1;
        this.log = [];            // nhật ký (harness): 'say:tutHi', 'wait:jump', 'go:jump', ...
        this.view = null;
        this.fvShown = false;
    }
    var DP = Dir.prototype;

    DP.onChunk = function (ci, id, X, ch) {
        var S = STEPS[id] || [], R = this.R, i, s;
        for (i = 0; i < S.length; i++) {
            s = S[i];
            if (s.k === 'jump') {
                var J = ch.jumps[s.j];
                if (!J) continue;
                this.steps.push({ k: 'jump', ci: ci, x: X + J.x - 2, n: s.n, x2: X + J.x + R.vBase * J.t2 - 2, ph: 0 });
            } else if (s.k === 'slide') {
                var x0 = 1e12, x1 = -1e12;
                for (var o = 0; o < ch.obs.length; o++) if (ch.obs[o].k === 'H') { x0 = Math.min(x0, ch.obs[o].x0); x1 = Math.max(x1, ch.obs[o].x1); }
                if (x1 < x0) continue;
                this.steps.push({ k: 'slide', ci: ci, x: X + x0 - 130, xEnd: X + x1 + 40, ph: 0 });
            } else if (s.k === 'letters') {
                this._letters(X, s.cs);
            } else {
                this.steps.push({ k: s.k, ci: ci, x: X + (s.c || 0) * CELL, t: s.t, hl: s.hl, hp: s.hp });
            }
        }
        this.steps.sort(function (a, b) { return a.x - b.x; });
    };

    /** 5 kẹo thấp (đường kẹo mặt đất) gần các cột thành chữ F-E-V-E-R theo thứ tự. */
    DP._letters = function (X, cs) {
        var I = this.R.items, n = 0;
        for (var j = 0; j < cs.length; j++) {
            var tx = X + cs[j] * CELL + CELL * 0.5, best = null, bd = 1e9;
            for (var i = I.length - 1; i >= 0; i--) {
                var it = I[i];
                if (it.x < X) break;
                if (it.k !== 'c' || it.y > 80 || it.art) continue;
                var d = Math.abs(it.x - tx);
                if (d < bd) { bd = d; best = it; }
            }
            if (best) { best.k = 'L'; best.n = n++; }
        }
    };

    DP.started = function (ci) { return !!this.fired[ci]; };
    DP.drop = function (ci) {
        var keep = [];
        for (var i = 0; i < this.steps.length; i++) if (this.steps[i].ci < ci) keep.push(this.steps[i]);
        this.steps = keep;
    };

    /** Bước chờ bấm kế tiếp (jump / slide), x chỗ phải bấm. */
    DP._nextWait = function () {
        for (var i = 0; i < this.steps.length; i++) {
            var s = this.steps[i];
            if (s.k === 'jump' || s.k === 'slide') return s;
        }
        return null;
    };

    /** Hệ số thời gian khung này: 1 thường, 0 khi đang dừng chờ (không chậm dần trước chỗ dừng). */
    DP.scale = function () {
        if (this.wait && this.block(this.P.inp)) { this.ts = 0; return 0; }     // đang dừng: bấm đúng thì chạy lại ngay khung này
        this.ts = 1;
        return 1;
    };

    /** Gọi TRƯỚC mỗi bước lõi: true = đang dừng chờ bấm (không bước). inp = SDPlay.inp. */
    DP.block = function (inp) {
        var R = this.R, P = this.P;
        var held = P.slideTouches > 0 || P.keySlide;
        if (this.wait) {
            var w = this.wait;
            if ((w.need === 'jump' && inp.jump) || (w.need === 'slide' && held)) {
                this._go(w);
                if (w.need === 'slide') P._slideState();
                return false;
            }
            return true;
        }
        if (R.fever > 0 || R.dead) return false;
        var s = this._nextWait();
        if (!s) return false;
        var nx = R.x + R.speed * DT;
        if (s.k === 'jump') {
            if (s.ph === 0 && nx >= s.x) {
                if (R.ground && !inp.jump) return this._hold(s, 'jump', 'tutJump');
                if (!R.ground || inp.jump) { if (s.n === 2) s.ph = 1; else this._rm(s); }
            } else if (s.ph === 1 && nx >= s.x2) {
                if (!R.ground && R.jumps < 2 && !inp.jump) return this._hold(s, 'jump', 'tutAgain');
                this._rm(s);
            }
        } else if (s.k === 'slide') {
            if (s.ph === 0 && nx >= s.x) {
                if (!held) return this._hold(s, 'slide', 'tutSlide');
                s.ph = 1;
                P._slideState();
            }
            if (s.ph === 1) {
                if (R.x >= s.xEnd) this._rm(s);
                else if (!held) return this._hold(s, 'slide', 'tutKeep');
            }
        }
        return false;
    };

    DP._hold = function (s, need, text) {
        this.wait = { s: s, need: need, text: text };
        this.fired[s.ci] = 1;
        this.log.push('wait:' + need + ':' + text);
        if (this.view) this.view.prompt(need, SDText.T[text], text, s.k === 'jump' && s.n === 2 && s.ph === 1);
        return true;
    };
    DP._go = function (w) {
        var s = w.s;
        this.wait = null;
        this.log.push('go:' + w.need);
        if (this.view) this.view.unprompt();
        if (s.k === 'jump') { if (s.ph === 0 && s.n === 2) s.ph = 1; else if (s.ph === 0 || s.ph === 1) this._rm(s); }
        else if (s.k === 'slide') s.ph = 1;
        if (w.text === 'tutSlide' && SDDiag) SDDiag.once('sd_tut', 'controls');
    };
    DP._rm = function (s) {
        var i = this.steps.indexOf(s);
        if (i >= 0) this.steps.splice(i, 1);
    };

    /** Bấm được không: chỉ đúng nút đang chờ / đang giữ trượt qua vật treo; từ bước free, hoặc lúc bay FEVER thì tự do. */
    DP.allow = function (k) {
        if (this.done) return false;
        if (this.free || this.R.fever > 0) return true;
        if (this.wait) return this.wait.need === k;
        if (k === 'jump') {
            var s = this._nextWait();
            // nhảy đôi: đang ở cung nhảy của bước (đã qua lần 1), bấm sớm lần 2 cũng nhận
            return !!(s && s.k === 'jump' && s.ph === 1);
        }
        if (k === 'slide') { var t = this._nextWait(); return !!(t && t.k === 'slide' && t.ph === 1); }
        return false;
    };

    /** Mỗi khung (sau các bước lõi): chạy bước nói / làm sáng / free / end tới vị trí hiện tại; FEVER thì nhắc chạm bay. */
    DP.update = function () {
        var R = this.R, G = R.gen;
        if (G && G.end !== G._end0) G._cut();         // FEVER vừa cắt thế giới: đoạn chưa tới nối lại sau nền đáp, bước của nó đặt lại
        while (this.steps.length && R.fever <= 0) {   // đang bay FEVER: không nói / không bước (đoạn phía trước đã bị thay)
            var s = this.steps[0];
            if (s.k === 'jump' || s.k === 'slide' || s.x > R.x) break;
            this.steps.shift();
            this.fired[s.ci] = 1;
            if (s.k === 'say') {
                this.log.push('say:' + s.t);
                if (s.hp) R.hp = Math.min(R.hp, R.hpMax * s.hp);
                if (this.view) this.view.say(SDText.T[s.t], s.hl, s.t);
            } else if (s.k === 'free') { this.free = true; this.log.push('free'); }
            else if (s.k === 'end') { this.finish(); return; }
        }
        if (R.fever > 0 && !this.fvShown) {
            this.fvShown = true;
            this.log.push('fever');
            if (this.view) this.view.cue('jump', SDText.T.tutFly);
        } else if (R.fever <= 0 && this.fvShown && this.view && this.view.cueOn) this.view.uncue();
        if (this.view) this.view.tick(this);
    };

    DP.finish = function () {
        if (this.done) return;
        this.done = true;
        this.log.push('end');
        if (this.view) { this.view.unprompt(); this.view.hideSay(); }
        SDDiag.send('sd_tut', 'end');
        this.P._tutEnd();
    };

    /** Dựng lớp hiển thị (sau khi SDPlay dựng HUD + nút). */
    DP.mount = function () { this.view = new View(this.P); };

    // ================================================================== hiển thị (mockup runner-work/rl-tut/codex/mock_tut.png, anh duyệt 03/12)
    // Art trang 'tut' (tools/sd/pack_tut.py, tờ Codex theo mockup): bóng thoại LIỀN trên đầu Gummy (trái + đuôi | dải giữa kéo ngang |
    // đầu phải, chữ nâu đỏ đậm như mockup), bàn tay găng trắng bấm / giữ ĐÈ lên nút JUMP / SLIDE thật, vòng sáng quanh nút, huy hiệu
    // TAP! / x2 / HOLD, gợn chạm, vòng GIỮ (rãnh < ruột radial theo quãng trượt), vạch loé quanh vật đang dạy, mũi tên chỉ HUD.
    // Lúc dừng chờ bấm: lớp tối thế giới nằm DƯỚI chướng ngại + nhân vật (vật đang dạy sáng theo đúng hình, không khoét chữ nhật),
    // lớp tối HUD trên 3 nhóm HUD; nút cần bấm sáng + nhún, nút kia mờ. Dạy năng lượng / tim: tối nhẹ, khối ENERGY + thanh bình máu
    // sáng, tim phía trước sáng, mũi tên chỉ vào.
    var DIM = 125, DIM_SAY = 95;
    var TXT = 28, TXT_COL = [110, 18, 18];      // chữ bóng thoại: mockup chữ hoa 21 px màn 500 -> cỡ 28 (Asap), nâu đỏ đậm như mockup
    // lệch so tâm nút bầu dục (đv; anh 03/12 "ngón tay không che chữ JUMP / SLIDE"): đầu ngón trỏ ở mép trên-ngoài của nút ngang tầm
    // mũi tên, cả bàn tay nằm NGOÀI hộp chữ (SDPlay.CTL.txt; tay tới x >= 58 > mép chữ 54); nút ở nửa PHẢI màn -> tay LẬT, lệch đối
    // xứng. Huy hiệu TAP! / x2 cạnh ngoài bàn tay, HOLD trên-trong nút (thấp dưới chân Gummy khi nút đảo sang trái); nút không ở góc
    // mặc định của nó (đảo nút) -> lật ngang lệch huy hiệu
    // 07/12 (anh: "ngón tay nên chỉ vào hướng chữ JUMP và SLIDE"; "slide nên giống bên jump, không cần quay vòng progress, text HOLD
    // vẽ style như TAP"): đầu ngón ở góc trên-ngoài HỘP CHỮ (ngoài hộp, cách mép 4 đv), bàn tay XOAY cho ngón trỏ chỉ thẳng vào tâm chữ
    // (art tay: ngón chỉ chéo lên-trái 135°; HAND_DIR = hướng tới tâm chữ). Chạm = ngón chọc theo hướng chỉ (lùi POKE đv rồi vào).
    // SLIDE dùng y hệt JUMP: nút nhún, tay chọc, huy hiệu HOLD! (art Codex g2.hold, kiểu TAP!) — bỏ vòng GIỮ.
    var HAND = [62, -8], HAND_S = [-62, -8], HAND_TO = [0, -24.5], POKE = 12,
        BADGE = { tap: [160, 34], x2: [160, 34], rip: [84, -4], hold: [-160, 34], dash: [100, 40] };
    var RB = 112.5;              // vòng sáng vẽ cho nút tròn 112,5 đv: giãn theo bầu dục (ngang CTL.w / RB, dọc CTL.h / RB)

    function View(P) {
        SDArt.loadPage('tut');
        var W = P.W, HH = P.HH, self = this;
        this.P = P;
        var col = cc.color(20, 8, 24, 255);
        // lớp tối thế giới: trong world sau decoL (cùng z 4, thêm sau) -> phủ nền xa / đường băng / bục; dưới chướng ngại, nhân vật, thú
        this.dimW = new cc.LayerColor(col, W + 240, HH + 240);
        this.dimW.setOpacity(0); this.dimW.setVisible(false);
        P.world.addChild(this.dimW, 4);
        this.itemZ = P.itemL.getLocalZOrder();
        // lớp tối HUD: trên 3 nhóm HUD (cùng z 1, thêm sau); khối đang dạy nâng z 2
        this.dimH = new cc.LayerColor(col, W, HH);
        this.dimH.setOpacity(0); this.dimH.setVisible(false);
        P.hud.addChild(this.dimH, 1);
        // bóng thoại: gốc node = đỉnh đuôi
        var g = SDKit.piece('tut_bub'), k = 1 / SDKit.PXU;
        this.bg = g; this.bk = k;
        var gL = SDKit.piece('tut_bubL');
        this.tip = [g.tail[0] + (g.tail[1] - g.tail[0]) * 0.18, gL.by1];          // đỉnh đuôi (px mảnh trái, y từ trên)
        this.bub = new cc.Node();
        if (this.bub.setCascadeOpacityEnabled) this.bub.setCascadeOpacityEnabled(true);
        this.bub.setVisible(false);
        P.addChild(this.bub, 12);
        this.bL = this._spr('tut.bubL', this.bub, 2, 0, 0);
        this.bM = this._spr('tut.bubM', this.bub, 1, 0, 0);
        this.bR = this._spr('tut.bubR', this.bub, 2, 0, 0);
        // bản 2: đuôi bên TRÁI (Gummy đang trên không: bóng đứng cạnh phải nhân vật, không che, không lấn HUD trái)
        this.bg2 = SDKit.piece('tut_bub2');
        this.bL2 = this._spr('tut.bub2L', this.bub, 2, 0, 0);
        this.bM2 = this._spr('tut.bub2M', this.bub, 1, 0, 0);
        this.bR2 = this._spr('tut.bub2R', this.bub, 2, 0, 0);
        this.bTx = SDArt.label('', TXT, { plain: true, color: TXT_COL });
        this.bub.addChild(this.bTx, 3);
        this.bubOn = false; this.bubKey = '';
        // điều khiển: vòng sáng, bàn tay, huy hiệu, gợn chạm, vòng GIỮ (trên nút: ctrl z 11)
        var C = P.ctrl;
        this.glow = this._spr('tut.glow', C, 2);
        var ex = SDPlay.CTL.w / RB, ey = SDPlay.CTL.h / RB;
        var gh = SDKit.piece('tut_hand');
        this.hand = this._spr('tut.hand', C, 6, gh.tip[0] / gh.w, 1 - gh.tip[1] / gh.h);
        this.glowX = this.glow.sdK0 * ex; this.glowY = this.glow.sdK0 * ey;
        this.bTap = this._spr('tut.tap', C, 5);
        this.bX2 = this._spr('tut.x2', C, 5);
        SDArt.loadPage('g2k');
        this.bHold = this._spr('g2.hold', C, 5);
        this.rip = this._spr('tut.rip', C, 5);
        this.dash = this._spr('tut.shine', C, 5, 0.5, 0);         // vạch chạm cạnh ngón tay (mockup: dưới TAP!)
        // HUD: mũi tên chỉ khối đang dạy (trên lớp tối HUD)
        var ga = SDKit.piece('tut_arrow');
        this.arrow = this._spr('tut.arrow', P.hud, 3, ga.tip[0] / ga.w, 1 - ga.tip[1] / ga.h);
        // thế giới: vạch loé quanh vật đang dạy + tim sáng (lớp fxL, trên lớp tối)
        this.shine = [this._spr('tut.shine', P.fxL, 30, 0.5, 0), this._spr('tut.shine', P.fxL, 30, 0.5, 0)];
        this.litH = SDArt.sprite('it.h');
        this.litH.setVisible(false);
        P.fxL.addChild(this.litH, 30);
        this.litIt = null;
        this.cueOn = false; this.cueB = null; this.mode = '';
        void self;
    }
    var VP = View.prototype;

    /** Sprite trang tut, ẩn sẵn (node gắn ngay từ đầu, chỉ bật / tắt — JSB không nhả). */
    VP._spr = function (key, par, z, ax, ay) {
        var sp = SDArt.sprite(key);
        if (ax !== undefined) sp.setAnchorPoint(ax, ay);
        sp.setVisible(false);
        par.addChild(sp, z);
        sp.sdK0 = sp.getScale();
        return sp;
    };
    VP._off = function (n) { n.stopAllActions(); n.setVisible(false); };

    // ---------------------------------------------------------------- bóng thoại
    /** Đặt chữ + kéo dải giữa cho vừa; đỉnh đuôi ngay trên đầu Gummy; không lấn khối HUD trái / mép phải (thu cả bóng nếu chật).
     *  Gummy đang trên không (cao > 40 đv): bóng bản 2 (đuôi trái) đứng cạnh phải nhân vật, đuôi chỉ vào mặt. */
    VP._bubSet = function (text) {
        var P = this.P, R = P.run;
        if (!R.ground && R.y > 40) return this._bubSide(text);
        this.bL2.setVisible(false); this.bM2.setVisible(false); this.bR2.setVisible(false);
        var g = this.bg, k = this.bk, tip = this.tip, t = this.bTx;
        t.setText(text);
        t.setScale(1);
        var bodyH = g.b1 - g.b0, pad = bodyH * 0.55;
        var x0 = P.PX + 12 - tip[0] * k;                                  // mép trái bóng (đv màn) khi đỉnh đuôi ở PX + 12
        var maxW = (P.W - P.S - 8 - x0) / k;                               // px khung tối đa
        var need = t.textW() / k + 2 * pad;
        if (need > maxW) { SDArt.fit(t, (maxW - 2 * pad) * k); need = maxW; }
        var mw = Math.max(0, need - g.lw - g.rw), OV = 1;
        var bx = -tip[0] * k, by = -(g.h - tip[1]) * k;                     // góc dưới trái khung (gốc = đỉnh đuôi)
        this.bL.setPosition(bx, by);
        this.bM.setPosition(bx + (g.lw - OV) * k, by);
        this.bM.setScale((mw + 2 * OV) / SDKit.piece('tut_bubM').w * k, k);
        this.bM.setVisible(mw > 0);
        this.bR.setPosition(bx + (g.lw + mw) * k, by);
        this.bL.setVisible(true); this.bR.setVisible(true);
        var wTot = g.lw + mw + g.rw;
        t.setPosition(bx + wTot * 0.5 * k, by + (g.h - (g.b0 + g.b1) * 0.5) * k + 1);
        // đỉnh đuôi: ngay trên đầu Gummy; bóng không chạm đáy khối HUD trái (FEVER / thanh bình máu) — chật thì thu cả bóng
        var ty = P.GY + 122, top = (tip[1] - g.b0) * k, s = 1;
        var B = P.hudBoxes, lim = P.HH;
        if (B && P.gL.isVisible()) {
            var bx1 = x0 + wTot * k;
            var L = [B.energy, B.potion, B.fever, this.arrow.isVisible() ? this.arrowBox : null];
            for (var i = 0; i < L.length; i++) if (L[i] && L[i].x1 > x0 && L[i].x0 < bx1) lim = Math.min(lim, L[i].y0 - 6);
        }
        if (ty + top > lim) s = Math.max(0.6, (lim - ty) / top);
        this.bub.setScale(s);
        this.bub.setPosition(P.PX + 12, ty);
        this.bubBox = { x0: P.PX + 12 + bx * s, x1: P.PX + 12 + (bx + wTot * k) * s, y0: ty, y1: ty + top * s };
        if (P.banner.isVisible()) P._sayPlace(this.bubBox);           // chữ nổi đang hiện: né bóng mới
    };
    VP._bubSide = function (text) {
        var P = this.P, R = P.run, g = this.bg2, k = this.bk, t = this.bTx, tip = g.tip;
        this.bL.setVisible(false); this.bM.setVisible(false); this.bR.setVisible(false);
        t.setText(text);
        t.setScale(1);
        var bodyH = g.b1 - g.b0, pad = bodyH * 0.55, tx = P.PX + 40;          // đỉnh đuôi: sát mép phải nhân vật
        var maxW = (P.W - P.S - 8 - tx) / k + tip[0];
        var need = t.textW() / k + 2 * pad + (g.tail[1] - g.tail[0]);
        if (need > maxW) { SDArt.fit(t, (maxW - 2 * pad - (g.tail[1] - g.tail[0])) * k); need = maxW; }
        var mw = Math.max(0, need - g.lw - g.rw), OV = 1;
        var bx = -tip[0] * k, by = -(g.h - tip[1]) * k;
        this.bL2.setPosition(bx, by);
        this.bM2.setPosition(bx + (g.lw - OV) * k, by);
        this.bM2.setScale((mw + 2 * OV) / SDKit.piece('tut_bub2M').w * k, k);
        this.bM2.setVisible(mw > 0);
        this.bR2.setPosition(bx + (g.lw + mw) * k, by);
        this.bL2.setVisible(true); this.bR2.setVisible(true);
        var wTot = g.lw + mw + g.rw, x0b = g.tail[1];                       // thân bắt đầu sau đuôi
        t.setPosition(bx + (x0b + wTot) * 0.5 * k, by + (g.h - (g.b0 + g.b1) * 0.5) * k + 1);
        // tâm dọc: ngang mặt Gummy (đỉnh hình - 40); không chạm đáy khối HUD trái
        var hy = P.GY + R.y - P.camY, ty = hy + 72, up = (tip[1] - g.b0) * k, dn = (g.b1 - tip[1]) * k;
        var B = P.hudBoxes, lim = P.HH, x1 = tx + (wTot - tip[0]) * k;
        if (B && P.gL.isVisible()) {
            var L = [B.energy, B.potion, B.fever, this.arrow.isVisible() ? this.arrowBox : null];
            for (var i = 0; i < L.length; i++) if (L[i] && L[i].x1 > tx && L[i].x0 < x1) lim = Math.min(lim, L[i].y0 - 6);
        }
        ty = Math.max(hy + 16 + dn, Math.min(ty, lim - up));
        this.bub.setScale(1);
        this.bub.setPosition(tx, ty);
        this.bubBox = { x0: tx, x1: x1, y0: ty - dn, y1: ty + up, side: 1 };
        if (P.banner.isVisible()) P._sayPlace(this.bubBox);
    };
    /** Nói: bóng hiện 2,6 s rồi mờ (hl: khối HUD cần sáng). */
    VP.say = function (text, hl, key) {
        var b = this.bub;
        b.stopAllActions();
        if (hl === 'energy' || hl === 'heart') this._light(hl);          // mũi tên trước: bóng thoại né mũi tên (anh 07/12 "tay bị box chat đè")
        this._bubSet(text);
        this.bubKey = key || '';
        b.setVisible(true);
        b.setOpacity(0);
        this.bubOn = true;
        var self = this;
        b.runAction(cc.sequence(cc.fadeIn(0.18), cc.delayTime(2.6), cc.fadeOut(0.3), cc.hide(), cc.callFunc(function () { self.bubOn = false; })));
        if (hl === 'fever') { for (var i = 0; i < this.P.fv.length; i++) this._pulse(this.P.fv[i].off); }
    };
    VP.hideSay = function () { this.bub.stopAllActions(); this.bub.setVisible(false); this.bubOn = false; };
    VP._bubHold = function (text, key) {       // bóng đứng yên cùng lúc chờ bấm
        var b = this.bub;
        b.stopAllActions();
        if (text) this._bubSet(text);
        if (key) this.bubKey = key;
        b.setVisible(true);
        b.setOpacity(255);
        this.bubOn = true;
    };
    VP._pulse = function (n) {
        if (!n._tutK) n._tutK = n.getScale();
        var k = n._tutK;
        n.stopAllActions();
        n.setScale(k);
        n.runAction(cc.repeat(cc.sequence(cc.scaleTo(0.22, k * 1.15), cc.scaleTo(0.22, k)), 4));
    };

    // ---------------------------------------------------------------- lớp tối
    VP._dim = function (op, hold) {
        var P = this.P, self = this, D = [this.dimW, this.dimH];
        P.itemL.setLocalZOrder(op > 0 ? 3 : this.itemZ);                     // tối: kẹo xuống dưới lớp tối (chỉ vật đang dạy sáng)
        for (var i = 0; i < 2; i++) {
            var d = D[i];
            d.stopAllActions();
            if (op > 0) {
                d.setVisible(true);
                if (hold) d.runAction(cc.fadeTo(0.15, op));
                else d.runAction(cc.sequence(cc.fadeTo(0.2, op), cc.delayTime(2.5), cc.fadeTo(0.3, 0), cc.hide(),
                                             cc.callFunc(i ? function () { self._undim(); } : function () {})));
            } else d.runAction(cc.sequence(cc.fadeTo(0.12, 0), cc.hide()));
        }
        this._tickDim();
    };
    VP._undim = function () {
        var P = this.P;
        P.itemL.setLocalZOrder(this.itemZ);
        P.gL.setLocalZOrder(1);
        this._off(this.arrow);
        this.litIt = null;
        this.litH.setVisible(false);
    };
    VP._tickDim = function () {
        var P = this.P;
        if (this.dimW.isVisible()) this.dimW.setPosition(P.camX - 120, P.camY - P.GY - 120);
    };

    /** Dạy năng lượng / tim: tối nhẹ, nhóm HUD trái (ENERGY + thanh bình máu) sáng, mũi tên chỉ vào; tim phía trước sáng. */
    VP._light = function (hl) {
        var P = this.P, B = P.hudBoxes, a = this.arrow, k = a.sdK0;
        this._dim(DIM_SAY, false);
        P.gL.setLocalZOrder(2);
        a.stopAllActions();
        a.setScale(k);
        var x, y, dx, dy;
        if (hl === 'energy') {                         // mũi tên nằm ngang chỉ sang trái vào đầu phải thanh ENERGY
            x = B.energy.x1 + 6; y = (B.energy.y0 + B.energy.y1) * 0.5 - 6;
            a.setRotation(-45); dx = 12; dy = 0;
        } else {                                       // mũi tên CHÉO (art gốc, chỉ lên-trái) vào góc dưới-phải bình tim cuối thanh bình máu:
            // thân nằm dưới-phải bình, không thò thẳng xuống chỗ bóng thoại trên đầu Gummy (anh 07/12 "tay bị box chat đè")
            var gs = P.gL.getScale(), pr = SDPlay.M.hbPot[2] * P.K * 0.5 * gs;
            x = P.gL.getPositionX() + P.hbPot.getPositionX() * gs + pr * 0.62;
            y = P.gL.getPositionY() + P.hbPot.getPositionY() * gs - pr * 0.62;
            a.setRotation(0); dx = 7; dy = -7;
            this._litHeart();
        }
        this.arrowBox = this._rbox(a, 'tut_arrow', x, y, x + dx, y + dy);
        a.setPosition(x + dx, y + dy);
        a.setVisible(true);
        a.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.3, cc.p(x, y)), cc.moveTo(0.3, cc.p(x + dx, y + dy)))));
    };
    /** Hộp (toạ độ cha) của mảnh pc trên node n đã xoay, bao cả 2 vị trí nhún (x0,y0) / (x1,y1). */
    VP._rbox = function (n, pc, xa, ya, xb, yb) {
        var g = SDKit.piece(pc), s = n.getScale(), ax = n.getAnchorPoint().x, ay = n.getAnchorPoint().y;
        var r = -n.getRotation() * Math.PI / 180, cr = Math.cos(r), sr = Math.sin(r);
        var C = [[g.bx0, g.by0], [g.bx1, g.by0], [g.bx0, g.by1], [g.bx1, g.by1]], o = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 };
        for (var i = 0; i < 4; i++) {
            var lx = (C[i][0] - ax * g.w) * s, ly = ((g.h - C[i][1]) - ay * g.h) * s;
            var X = lx * cr - ly * sr, Y = lx * sr + ly * cr;
            o.x0 = Math.min(o.x0, xa + X, xb + X); o.x1 = Math.max(o.x1, xa + X, xb + X);
            o.y0 = Math.min(o.y0, ya + Y, yb + Y); o.y1 = Math.max(o.y1, ya + Y, yb + Y);
        }
        return o;
    };
    /** Tim (bình máu) gần nhất phía trước: bản sáng đè lên trên lớp tối (vật trong itemL đang dưới lớp tối). */
    VP._litHeart = function () {
        var R = this.P.run, I = R.items, best = null;
        for (var i = 0; i < I.length; i++) {
            var it = I[i];
            if (it.k === 'h' && !it.got && it.x > R.x && it.x < R.x + this.P.W) { best = it; break; }
        }
        this.litIt = best;
        if (best) { this.litH.setPosition(best.x, best.y); this.litH.setVisible(true); }
    };

    /** Vạch loé quanh vật đang dạy (chướng ngại tới gần nhất cho bước nhảy / cụm móc treo cho bước trượt). */
    VP._shineOn = function (need) {
        var R = this.P.run, O = R.obs, ob = null, i, BX = SDKit.BOX;
        for (i = 0; i < O.length; i++) {
            var o = O[i];
            if (o.gone || o.x1 < R.x - 20 || o.x0 > R.x + 520) continue;
            if (need === 'slide' ? o.k === 'H' : o.k !== 'H') { ob = o; break; }
        }
        var a = this.shine[0], b = this.shine[1];
        this._off(a); this._off(b);
        if (!ob) return;
        if (ob.k === 'H') {
            var x1 = ob.x1;
            for (i = 0; i < O.length; i++) if (O[i].k === 'H' && O[i].x0 > ob.x0 && O[i].x0 < x1 + 60) x1 = Math.max(x1, O[i].x1);
            a.setRotation(-90); a.setPosition(ob.x0 - 14, ob.y0 + 34);
            b.setRotation(90); b.setPosition(x1 + 14, ob.y0 + 34);
            this._blink(a); this._blink(b);
        } else {
            var top = ob.y0 + (BX[ob.k] ? BX[ob.k][1] : 40) + 10;
            a.setRotation(0); a.setPosition((ob.x0 + ob.x1) * 0.5, top);
            this._blink(a);
        }
    };
    VP._blink = function (n) {
        n.setVisible(true);
        n.setOpacity(255);
        n.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.3, 120), cc.fadeTo(0.3, 255))));
    };

    // ---------------------------------------------------------------- nút: vòng sáng, tay, huy hiệu
    VP._at = function (n, b, off) { n.setPosition(b.getPositionX() + off[0], b.getPositionY() + off[1]); };
    /** need 'jump' | 'slide'; how 'tap' | 'x2' | 'hold'. */
    VP._hands = function (need, how) {
        var P = this.P, b = need === 'jump' ? P.jumpBtn : P.slideBtn, bk = need === 'jump' ? P.jumpK : P.slideK;
        this._handsOff();
        // nút: sáng + nhún (cỡ tuyệt đối), nút kia mờ
        b.stopAllActions();
        b.setOpacity(255);
        b.setScale(bk);
        b.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, bk * 1.1), cc.scaleTo(0.3, bk))));
        this.cueB = b; this.cueK = bk;
        (need === 'jump' ? P.slideBtn : P.jumpBtn).setOpacity(90);
        // vòng sáng quanh nút (thở bằng độ mờ + cỡ tuyệt đối; giãn theo bầu dục)
        var gx = this.glowX, gy = this.glowY;
        this._at(this.glow, b, [0, 0]);
        this.glow.setScale(gx, gy);
        this.glow.setVisible(true);
        this.glow.runAction(cc.repeatForever(cc.sequence(cc.spawn(cc.fadeTo(0.35, 150), cc.scaleTo(0.35, gx * 1.06, gy * 1.06)),
                                                         cc.spawn(cc.fadeTo(0.35, 255), cc.scaleTo(0.35, gx, gy)))));
        // tay: đầu ngón trỏ đè lên mặt nút; chạm = nhấc lên / ấn xuống, giữ = đè yên. Nút ở nửa PHẢI màn -> tay lật; nút không ở góc
        // mặc định của nó (đảo nút) -> huy hiệu lật ngang (mr = -1)
        var right = b.getPositionX() > P.W * 0.5, fl = right ? -1 : 1, hk = this.hand.sdK0;
        var mr = right === (need === 'slide') ? 1 : -1;
        var hd = fl < 0 ? HAND_S : HAND;
        var hx = b.getPositionX() + hd[0], hy = b.getPositionY() + hd[1], h = this.hand;
        // hướng ngón trỏ: từ đầu ngón tới tâm chữ; lùi khi chọc = ngược hướng đó
        var vx = HAND_TO[0] - hd[0], vy = HAND_TO[1] - hd[1], vl = Math.sqrt(vx * vx + vy * vy) || 1;
        var ang = Math.atan2(vy, vx) * 180 / Math.PI;                    // độ, ngược kim đồng hồ từ +x
        var px = -vx / vl * POKE, py = -vy / vl * POKE;
        this.poke = [px, py];
        h.setPosition(hx + px, hy + py);
        // lật bằng setFlippedX (cỡ luôn dương): neo = đầu ngón theo hình đã lật
        var gh = SDKit.piece('tut_hand');
        h.setFlippedX(fl < 0);
        h.setAnchorPoint((fl < 0 ? gh.w - gh.tip[0] : gh.tip[0]) / gh.w, 1 - gh.tip[1] / gh.h);
        h.setScale(hk);
        // art: ngón chỉ 135° (lật: 45°); cocos xoay dương = cùng kim đồng hồ
        h.setRotation(fl > 0 ? 135 - ang : 45 - ang);
        h.setVisible(true);
        h.runAction(cc.repeatForever(cc.sequence(cc.moveTo(0.16, cc.p(hx, hy)), cc.delayTime(how === 'x2' ? 0.06 : 0.3),
                                                 cc.moveTo(0.16, cc.p(hx + px, hy + py)),
                                                 how === 'x2' ? cc.sequence(cc.moveTo(0.12, cc.p(hx, hy)), cc.delayTime(0.06),
                                                                           cc.moveTo(0.12, cc.p(hx + px, hy + py))) : cc.delayTime(0.01),
                                                 cc.delayTime(0.3))));
        // huy hiệu
        var bd = how === 'tap' ? this.bTap : how === 'x2' ? this.bX2 : this.bHold, k = bd.sdK0;
        var bo = BADGE[how === 'hold' ? 'hold' : how];
        this._at(bd, b, [bo[0] * mr, bo[1]]);
        bd.setScale(k);
        bd.setVisible(true);
        bd.runAction(cc.repeatForever(cc.sequence(cc.scaleTo(0.3, k * 1.08), cc.scaleTo(0.3, k))));
        if (how === 'x2') { this._at(this.rip, b, [BADGE.rip[0] * mr, BADGE.rip[1]]); this._blink(this.rip); }
        if (how === 'tap') {
            this._at(this.dash, b, [BADGE.dash[0] * mr, BADGE.dash[1]]); this.dash.setRotation(115 * mr);
            this.dash.setScale(this.dash.sdK0 * 0.6); this._blink(this.dash);
        }
        this.cueOn = true;
    };
    VP._handsOff = function () {
        var P = this.P;
        this._off(this.glow); this._off(this.hand); this._off(this.bTap); this._off(this.bX2); this._off(this.bHold); this._off(this.rip);
        this._off(this.dash);
        var b = this.cueB;
        if (b) {
            b.stopAllActions(); b.setScale(this.cueK); this.cueB = null;
            if (b === P.slideBtn) P._slideState();     // đang giữ SLIDE: nút giữ dáng ấn
        }
        P.jumpBtn.setOpacity(255); P.slideBtn.setOpacity(255);
        this.cueOn = false;
    };

    // ---------------------------------------------------------------- các lệnh của Dir
    /** Dừng chờ bấm. key = khoá lời nhắc (tutJump / tutAgain / tutSlide / tutKeep): nhảy 1 lần và trượt GIỮ lời Gummy vừa nói về
     *  vật trước mặt (mockup: "Watch out! Jump over it!" lúc chờ JUMP); nhảy đôi / giữ tiếp thì bóng nói lời nhắc. */
    VP.prompt = function (need, text, key, n2) {
        this._dim(DIM, true);
        var keep = this.bubOn && (key === 'tutJump' || key === 'tutSlide');
        this._bubHold(keep ? null : text, keep ? null : key);
        this._hands(need, need === 'slide' ? 'hold' : (key === 'tutAgain' || n2 ? 'x2' : 'tap'));
        this._shineOn(need);
    };
    VP.unprompt = function () {
        var self = this;
        this._dim(0);
        this._undim();
        this._handsOff();
        this._off(this.shine[0]); this._off(this.shine[1]);
        if (this.bub.isVisible()) {
            this.bub.stopAllActions();
            this.bub.runAction(cc.sequence(cc.delayTime(0.9), cc.fadeOut(0.3), cc.hide(), cc.callFunc(function () { self.bubOn = false; })));
        }
    };
    /** Nhắc không dừng (FEVER: chạm để bay). */
    VP.cue = function (need, text) {
        var b = this.bub, self = this;
        b.stopAllActions();
        this._bubSet(text);
        b.setVisible(true); b.setOpacity(255); this.bubOn = true;
        b.runAction(cc.sequence(cc.delayTime(3), cc.fadeOut(0.3), cc.hide(), cc.callFunc(function () { self.bubOn = false; })));
        this._hands(need, 'tap');
    };
    VP.uncue = function () { this._handsOff(); };

    /** Mỗi khung: lớp tối theo camera, tắt tay khi đã giữ SLIDE qua cụm móc, tim sáng theo vật. */
    VP.tick = function (dir) {
        this._tickDim();
        var s = dir._nextWait();
        if (s && s.k === 'slide' && s.ph === 1 && !dir.wait && this.bHold.isVisible()) this._handsOff();
        var it = this.litIt;
        if (it && this.litH.isVisible()) {
            if (it.got) { this.litH.setVisible(false); this.litIt = null; }
            else if (it.sdV && it.sdV.sp) this.litH.setPosition(it.sdV.sp.getPositionX(), it.sdV.sp.getPositionY());
        }
    };

    // ================================================================== gắn vào ván
    /** Bọc ván không thua: va chạm không trừ máu, máu có sàn HP_FLOOR, rơi hố thì đặt lại trên nền phía trước. */
    function guard(R) {
        var hurt = R.hurt, die = R.die, step = R.step;
        R.hurt = function (n, why) {
            if (this.dry) return hurt.call(this, n, why);
            this.inv = Math.max(this.inv, 1);
            this.hits++;
            this.ev('hit', why);
        };
        R.die = function (why) {
            if (!this.dry) {
                if (why === 'hp') { this.hp = this.hpMax * HP_FLOOR; return; }
                if (why === 'fall' && this.relocate()) { this.inv = Math.max(this.inv, 2); return; }
            }
            return die.call(this, why);
        };
        R.step = function (dt, inp) {
            step.call(this, dt, inp);
            if (!this.dry && !this.dead && this.hp < this.hpMax * HP_FLOOR) this.hp = this.hpMax * HP_FLOOR;
        };
    }

    /** play.run phải tạo với { noGen: true }. Trả Dir (play.tut). */
    function attach(play) {
        var R = play.run, d = new Dir(play, R);
        R.fixSpeed = SDCore.C.V0;            // tốc cố định: chỗ bấm tính sẵn theo quỹ đạo ở tốc gốc
        guard(R);
        R.gen = new Gen(R, d);
        R.gen.fill(R.x + 2400);
        SDDiag.send('sd_tut', 'start');
        return d;
    }

    return { ON: true, SEQ: SEQ, STEPS: STEPS, HP_FLOOR: HP_FLOOR, need: need, complete: complete, attach: attach, Gen: Gen, Dir: Dir };
})();
