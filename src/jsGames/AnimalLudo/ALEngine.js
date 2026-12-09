// FILE: src/jsGames/AnimalLudo/ALEngine.js
/**
 * ALGame — luật ANIMAL LUDO, thuần logic (không cocos; tools/al/sim.js chạy được trên node).
 *
 * Luật (cờ cá ngựa Việt Nam, rút gọn cho ván đấu boss trên điện thoại):
 *  - Gieo 6 mới ra quân (thỏ: 1 hoặc 6). Chưa có quân nào trên đường thì được gieo tới ROLL_TRIES lần mỗi lượt.
 *  - Ra 6 được gieo thêm (tối đa 3 lần gieo một lượt). Hổ đá được quân thì thêm một lần gieo.
 *  - Đi đúng số chấm, KHÔNG nhảy qua đầu quân khác trên vòng ngoài (đại bàng / chiêu BIG HOP bay qua được).
 *  - Đi trúng ô có quân phe khác = ĐÁ: quân đó về chuồng. Quân có GIÁP (khiên / mai rùa) thì vỡ giáp, chỉ bị đẩy lùi 2 ô.
 *    Quân đứng trên ô KHIÊN thì không ai đá được -> không được đi vào ô đó.
 *  - Hết một vòng (ALData.LAST ô) vào chuồng màu mình, bậc 1..LANE_N, phải vừa khít (không quá bậc cuối), trong chuồng
 *    không chặn nhau.
 *    Quân đã vào chuồng là VỀ ĐÍCH. Phe nào đưa hết quân về đích trước thì thắng ván (người chơi chỉ thắng khi về nhất).
 *  - Ô đặc biệt: cổng dịch chuyển (+28 theo chiều đi nếu cổng kia trống / có quân phe khác thì đá), mũi tên LAO (+3),
 *    chông (lùi 3 ô), rương (người chơi: thẻ phép hoặc xu; boss: hồi chiêu nhanh 2 lượt), khiên (an toàn).
 *  - Người chơi: thẻ phép SHIELD (gắn giáp một quân) / DASH (nước đi này +3), thanh COMBO (đá / ô đặc biệt +1) đầy 6 thì
 *    lần gieo sau là XÚC XẮC VÀNG (tự chọn số). Thú có nội tại + chiêu LV3 (ALData.ANIMALS). Boss có chiêu riêng theo đảo
 *    (ALData.BOSS / ISLANDS): đẩy lùi, đá từ xa, đóng băng / trúng độc (quân đứng một lượt), ô cát lún, hút combo + thẻ.
 * Mọi thay đổi đẩy sự kiện vào this.evs để ALPlay diễn lại theo thứ tự (trạng thái logic luôn đi trước hình).
 */
var ALGame = function (o) {
    var D = ALData;
    this.stage = o.stage || 1;
    D.useBoard(o.board || D.boardOf(this.stage));    // bàn của đảo (toạ độ + số ô); sim thử bàn khác qua o.board
    this.rng = o.rng || Math.random;
    this.n = o.pieces || D.piecesFor(this.stage);
    this.exit1 = o.exit1 !== undefined ? o.exit1 : D.EXIT_ON_1;
    this.startOut = o.startOut !== undefined ? o.startOut : D.START_OUT;
    this.animal = o.animal || 'tiger';
    this.lv = o.lv || 1;
    this.seats = [];
    var bosses = o.bosses || D.bossesFor(this.stage);
    // LUCKY CHARM: thua liên tiếp ở màn này (o.streak = ALSave.failsOf) -> thêm thẻ / combo mở ván, boss hồi chiêu chậm hơn
    var as = this.assist = D.assist(this.stage, o.streak || 0);
    // KING'S COURT: trùm có court -> hai boss thường của màn vua cũng mở trận với khiên
    var court = !!(bosses[3] && bosses[3].king && bosses[3].court);
    for (var i = 0; i < 4; i++) {
        var b = bosses[i], s = {
            i: i, color: D.COLORS[i], you: i === 0, boss: b,
            p: [], cd: 0, home: 0
        };
        // mọi phe mở ván với 1 quân trên ô xuất (ALData.bossStartOut)
        var out = i === 0 ? this.startOut : (this.startOut && D.bossStartOut(this.stage));
        // số quân của phe: người chơi this.n, boss thêm D.bossExtra (màn đầu boss phải đưa nhiều quân về hơn người chơi)
        s.n = i === 0 ? this.n : this.n + (o.pieces ? 0 : D.bossExtra(this.stage));
        // stun = số lượt của chủ quân còn bị đứng (đóng băng / trúng độc), sk = kiểu ('frost' | 'poison')
        for (var k = 0; k < s.n; k++) s.p.push({ r: k === 0 && out ? 0 : -1, guard: 0, stun: 0, sk: '' });
        if (i === 0) {
            s.cd = 2;
            if (this.animal === 'turtle') for (k = 0; k < s.n; k++) s.p[k].guard = 1;
        } else {
            s.cd = D.bossCd0(b, this.stage) + Math.ceil(as.cd / 2);
            if (b.king || court) for (k = 0; k < s.n; k++) s.p[k].guard = b.king ? D.kingArmor(this.stage) : 1;   // ROYAL ARMOR / KING'S COURT
        }
        this.seats.push(s);
    }
    this.sand = {};              // ô cát lún (thằn lằn QUICKSAND): chỉ số ô vòng ngoài -> số vòng còn lại
    this.curse = false;          // quạ CURSE: lần gieo thường kế của người chơi chỉ ra 1-3
    this.cards = { shield: o.cards ? o.cards.shield : as.shield, dash: o.cards ? o.cards.dash : as.dash };
    if (!o.cards && this.lv >= 2) this.cards.shield = Math.min(D.MAX_CARDS, this.cards.shield + D.LV2_SHIELD);   // thưởng LV2
    // xúc xắc người chơi (ALData.DICE, cộng dồn): 2 = SECOND CHANCE, 3 = ô đặc biệt +2 combo, 4 = mở ván 2 combo, 5 = ra 6 +1 combo
    this.dice = o.dice || 1;
    this.second = this.dice >= 2 ? 1 : 0;
    this.combo = Math.max(o.combo || as.combo, this.dice >= 4 ? 2 : 0);
    this.golden = false;
    this.turn = 0;
    this.winner = -1;
    this.phase = 'roll';
    this.die = 0;
    this.moves = [];
    this.evs = [];
    // lost = số lần quân người chơi bị đá / đánh về chuồng (chấm sao, ALData.stars)
    this.stats = { kicks: 0, kicked: 0, lost: 0, turns: 0, coins: 0, specials: 0 };
    this._beginTurn();
};

ALGame.prototype = {
    seat: function () { return this.seats[this.turn]; },

    _ev: function (e) { this.evs.push(e); },

    /** Lấy hết sự kiện chưa diễn. */
    drain: function () { var e = this.evs; this.evs = []; return e; },

    idx: function (s, r) { return r >= 0 && r <= ALData.LAST ? (ALData.START[s.color] + r) % ALData.N : -1; },

    /** Quân trên ô vòng ngoài idx: { s, k } hoặc null. */
    at: function (idx) {
        for (var i = 0; i < 4; i++) {
            var s = this.seats[i];
            for (var k = 0; k < s.p.length; k++) {
                var r = s.p[k].r;
                if (r >= 0 && r <= ALData.LAST && (ALData.START[s.color] + r) % ALData.N === idx) return { s: i, k: k };
            }
        }
        return null;
    },

    laneAt: function (s, r) {
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r === r) return k;
        return -1;
    },

    onBoard: function (s) {
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r >= 0 && s.p[k].r <= ALData.LAST) return true;
        return false;
    },

    _exitRoll: function (s, v) {
        if (v === 6 || (this.exit1 && v === 1)) return true;
        return s.you && this.animal === 'rabbit' && (v === 1 || (this.exit1 && v === 5));
    },

    _flies: function (s) {
        if (!s.you) return !!s.boss.fly;
        return this.animal === 'eagle' || this._hop;
    },

    _tries: function (s) {
        if (!s.you) return ALData.bossTries(this.stage);
        return ALData.ROLL_TRIES;
    },

    /** Nước đi của quân k ghế s với n bước, null nếu không hợp lệ. */
    canMove: function (s, k, n, fly) {
        var p = s.p[k];
        if (p.r < 0) {
            if (!this._exitRoll(s, this.die)) return null;
            var o0 = this.at(this.idx(s, 0));
            if (o0 && o0.s === s.i) return null;
            return { k: k, from: -1, to: 0, kick: o0 };
        }
        if (p.stun > 0) return null;
        if (p.r >= ALData.N && p.r + n > ALData.END) return null;
        var to = p.r + n;
        if (to > ALData.END) return null;
        if (fly === undefined) fly = this._flies(s);
        for (var r = p.r + 1; r < to && r <= ALData.LAST; r++) {
            if (!fly && this.at(this.idx(s, r))) return null;
        }
        if (to >= ALData.N) {
            if (this.laneAt(s, to) >= 0) return null;
            return { k: k, from: p.r, to: to, kick: null };
        }
        var ti = this.idx(s, to), o = this.at(ti);
        if (o) {
            if (o.s === s.i) return null;
            if (ALData.TILES[ti] === 'safe') return null;
        }
        return { k: k, from: p.r, to: to, kick: o };
    },

    _steps: function () {
        var s = this.seat(), quick = s.you && this.animal === 'rabbit' && this.die <= (this.lv >= 2 ? 3 : 2) ? 1 : 0;
        return this.die + quick + (this._dash ? ALData.DASH : 0) + (this._hop ? ALData.HOP : 0);
    },

    legal: function () {
        var s = this.seat(), out = [], n = this._steps();
        for (var k = 0; k < s.p.length; k++) {
            if (s.p[k].r < 0 && !this._exitRoll(s, this.die)) continue;
            var m = this.canMove(s, k, s.p[k].r < 0 ? 0 : n);
            if (m) out.push(m);
        }
        // quân trong chuồng giống hệt nhau: chỉ giữ một nước ra quân
        var seenExit = false, res = [];
        for (var i = 0; i < out.length; i++) {
            if (out[i].from < 0) { if (seenExit) continue; seenExit = true; }
            res.push(out[i]);
        }
        return res;
    },

    // ------------------------------------------------------------------ lượt
    _beginTurn: function () {
        var s = this.seat();
        this._tryN = 0;
        this._rolls = 0;
        this._rerolled = false;
        this._bonus = false;
        this._dash = false;
        this._hop = false;
        this._skillUsed = false;
        if (s.cd > 0) s.cd--;
        this.phase = s.you && this.golden ? 'golden' : 'roll';
        this.stats.turns += s.you ? 1 : 0;
        this._ev({ t: 'turn', s: s.i });
    },

    _next: function () {
        if (this.winner >= 0) { this.phase = 'over'; return; }
        // hết lượt của chủ quân thì quân bị đứng được đi lại (bị đóng băng ở lượt boss -> mất đúng một lượt của mình)
        var cur = this.seat();
        for (var k = 0; k < cur.p.length; k++) {
            if (cur.p[k].stun > 0 && --cur.p[k].stun === 0) this._ev({ t: 'unstun', s: cur.i, k: k });
        }
        this.turn = (this.turn + 1) % 4;
        if (this.turn === 0) this._tickSand();
        this._beginTurn();
    },

    _tickSand: function () {
        for (var ci in this.sand) {
            if (this.sand.hasOwnProperty(ci) && --this.sand[ci] <= 0) {
                delete this.sand[ci];
                this._ev({ t: 'sand', at: +ci, on: false });
            }
        }
    },

    /** Gieo. v: số chọn khi XÚC XẮC VÀNG. Trả số chấm. */
    roll: function (v) {
        if (this.phase !== 'roll' && this.phase !== 'golden') return 0;
        var s = this.seat(), golden = this.phase === 'golden';
        if (golden) { this.golden = false; this.die = Math.max(1, Math.min(6, v | 0)); }
        else if (s.you && this.curse) { this.curse = false; this.die = 1 + Math.floor(this.rng() * 3); this._ev({ t: 'curse', on: false }); }
        else this.die = 1 + Math.floor(this.rng() * 6);
        this._rolls++;
        this._ev({ t: 'roll', s: s.i, v: this.die, golden: golden });
        if (!golden && s.you && this.animal === 'fox' && !this._rerolled && this.die <= (this.lv >= 2 ? 2 : 1)) {
            this._rerolled = true;
            this.die = 1 + Math.floor(this.rng() * 6);
            this._ev({ t: 'reroll', s: s.i, v: this.die });
        }
        if (s.you && this.dice >= 5 && this.die === 6 && !golden) this._addCombo(1);
        this.moves = this.legal();
        if (this.moves.length) { this.phase = 'move'; return this.die; }
        if (!this.onBoard(s) && !this._allHome(s) && ++this._tryN < this._tries(s) && this.die !== 6) {
            this._ev({ t: 'retry', s: s.i, left: this._tries(s) - this._tryN });
            this.phase = 'roll';
            return this.die;
        }
        // SECOND CHANCE (xúc xắc bạc): kẹt không đi được -> gieo lại, một lần mỗi ván
        if (s.you && this.second > 0) {
            this.second--;
            this._ev({ t: 'second', s: s.i });
            this.phase = 'roll';
            return this.die;
        }
        this._ev({ t: 'nomove', s: s.i });
        this._dash = false;
        this._afterMove(false);
        return this.die;
    },

    _allHome: function (s) {
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r < ALData.N) return false;
        return true;
    },

    /** Đi nước thứ i trong this.moves. */
    move: function (i) {
        if (this.phase !== 'move') return false;
        var m = this.moves[i];
        if (!m) return false;
        var s = this.seat(), p = s.p[m.k], kicked = false;
        if (s.you && this._dash) { this.cards.dash--; this._ev({ t: 'cardused', s: 0, card: 'dash' }); }
        if (m.from < 0) {
            p.r = 0;
            this._ev({ t: 'exit', s: s.i, k: m.k });
            if (s.you && this.animal === 'turtle' && p.guard <= 0) { p.guard = 1; this._ev({ t: 'guard', s: 0, k: m.k }); }
        } else {
            var path = [];
            for (var r = m.from + 1; r <= m.to; r++) path.push(r);
            p.r = m.to;
            this._ev({ t: 'step', s: s.i, k: m.k, path: path, fly: this._flies(s) });
        }
        if (m.kick) kicked = this._kick(m.kick, s, true, m.k);
        // rồng: mỗi nước đi thiêu quân phe khác sát hai bên ô đáp
        if (s.you && this.animal === 'dragon' && m.from >= 0 && p.r <= ALData.LAST) kicked = this._blaze(s, m.k) || kicked;
        this._dash = false;
        this._hop = false;
        if (p.r >= ALData.N) this._home(s, m.k);
        else if (p.r >= 0) kicked = this._special(s, m.k) || kicked;
        this.moves = [];
        this._afterMove(kicked);
        return true;
    },

    _afterMove: function (kicked) {
        var s = this.seat();
        if (this.winner >= 0) { this.phase = 'over'; this._ev({ t: 'win', s: this.winner }); return; }
        if (s.you && kicked && this.animal === 'tiger' && !this._bonus) {
            this._bonus = true;
            this._ev({ t: 'extra', s: s.i, why: 'kick' });
            this.phase = this.golden ? 'golden' : 'roll';
            return;
        }
        if (this.die === 6 && this._rolls < 3) {
            this._ev({ t: 'extra', s: s.i, why: 'six' });
            this.phase = s.you && this.golden ? 'golden' : 'roll';
            return;
        }
        this._next();
    },

    _home: function (s, k) {
        s.home = 0;
        for (var j = 0; j < s.p.length; j++) if (s.p[j].r >= ALData.N) s.home++;
        this._ev({ t: 'home', s: s.i, k: k, n: s.home });
        if (s.home >= s.n && this.winner < 0) this.winner = s.i;
    },

    /** Đá quân o = { s, k } bởi ghế by (quân ak, -1 nếu không do quân đi). combo: tính combo / nội tại rồng. */
    _kick: function (o, by, combo, ak) {
        var vs = this.seats[o.s], vp = vs.p[o.k];
        if (vp.guard > 0) {
            vp.guard--;
            if (vs.you && this.animal === 'turtle') this._addCombo(1);
            var to = this._backFree(vs, vp.r, 2, by);
            vp.r = to;
            if (to < 0) this._lost(vs, vp);          // đứng ô 0-1: giáp vỡ mà vẫn văng về chuồng
            this._ev({ t: 'kick', s: o.s, k: o.k, by: by.i, guard: true, to: to, left: vp.guard });
        } else {
            vp.r = -1;
            this._lost(vs, vp);
            this._ev({ t: 'kick', s: o.s, k: o.k, by: by.i, guard: false, to: -1 });
        }
        if (by.you) {
            this.stats.kicks++;
            if (combo) this._addCombo(this.animal === 'tiger' && this.lv >= 2 ? 2 : 1);
        }
        if (vs.you) this.stats.kicked++;
        return true;
    },

    /** Rồng: quân ak vừa đáp thiêu quân phe khác sát hai bên (LV2: 2 ô quanh), trừ ô khiên. Trả true nếu thiêu trúng. */
    _blaze: function (s, ak) {
        var base = this.idx(s, s.p[ak].r), offs = this.lv >= 2 ? [-2, -1, 1, 2] : [-1, 1], hit = false;
        if (base < 0) return false;
        for (var i = 0; i < offs.length; i++) {
            var ci = (base + offs[i] + ALData.N) % ALData.N, t = this.at(ci);
            if (t && t.s !== s.i && ALData.TILES[ci] !== 'safe') {
                this._ev({ t: 'blaze', s: s.i, at: ci });
                this._kick(t, s, true, -1);
                hit = true;
            }
        }
        return hit;
    },

    /** Quân bị đưa về chuồng: hết bị đứng; quân người chơi thì tính vào stats.lost (chấm sao); quân trùm -> ENRAGE. */
    _lost: function (vs, vp) {
        vp.stun = 0;
        vp.sk = '';
        if (vs.you) this.stats.lost++;
        if (!vs.you && vs.boss.king && vs.cd > 0 && this.stage > 1) {
            vs.cd = 0;
            this._ev({ t: 'enrage', s: vs.i });
        }
    },

    /** Chiêu boss đánh lùi quân o = { s, k } d ô (giáp chặn: vỡ giáp, đứng yên). fx = kiểu hiệu ứng cho ALPlay. */
    _zap: function (o, d, by, fx) {
        var vs = this.seats[o.s], vp = vs.p[o.k];
        if (vp.guard > 0) {
            vp.guard--;
            if (vs.you && this.animal === 'turtle') this._addCombo(1);
            this._ev({ t: 'zap', s: o.s, k: o.k, fx: fx, blocked: true, to: vp.r, left: vp.guard });
            return vp.r;
        }
        var to = this._backFree(vs, vp.r, d, by);
        vp.r = to;
        if (to < 0) this._lost(vs, vp);
        if (vs.you) this.stats.kicked++;
        this._ev({ t: 'zap', s: o.s, k: o.k, fx: fx, blocked: false, to: to });
        return to;
    },

    /** Quân o đứng yên một lượt của chủ nó (kind 'frost' | 'poison'); giáp chặn. */
    _stun: function (o, kind) {
        var vp = this.seats[o.s].p[o.k];
        if (vp.guard > 0) {
            vp.guard--;
            this._ev({ t: 'stun', s: o.s, k: o.k, kind: kind, blocked: true, left: vp.guard });
            return false;
        }
        vp.stun = Math.max(vp.stun, ALData.STUN_TURNS);
        vp.sk = kind;
        this._ev({ t: 'stun', s: o.s, k: o.k, kind: kind, blocked: false });
        return true;
    },

    /** Ô trống gần nhất lùi lại d..d+5 ô từ r trên đường của ghế s (không tính ô có quân); hết đường -> chuồng. */
    _backFree: function (s, r, d, by) {
        for (var j = d; j < d + 6; j++) {
            var t = r - j;
            if (t < 0) return -1;
            if (!this.at(this.idx(s, t))) return t;
        }
        return -1;
    },

    _addCombo: function (n) {
        this.combo = Math.min(ALData.COMBO_MAX, this.combo + n);
        this._ev({ t: 'combo', v: this.combo });
        if (this.combo >= ALData.COMBO_MAX) {
            this.combo = 0;
            this.golden = true;
            this._ev({ t: 'golden' });
        }
    },

    /** Hiệu ứng ô đặc biệt nơi quân k vừa đứng. Trả true nếu có quân bị đá. */
    _special: function (s, k) {
        var p = s.p[k], ci = this.idx(s, p.r), tile = ALData.TILES[ci], kicked = false, o;
        if (this.sand[ci] && s.you) {
            // cát lún của thằn lằn chỉ bắt quân người chơi; lún xong ô cát mất
            delete this.sand[ci];
            if (this._trapImmune(s, p)) {
                this._ev({ t: 'trapimmune', s: s.i, k: k });
                this._ev({ t: 'sand', at: ci, on: false });
            } else {
                var sb = this._backFree(s, p.r, ALData.TRAP_BACK, s);
                this._ev({ t: 'sink', s: s.i, k: k, at: ci, from: p.r, to: sb });
                p.r = sb;
            }
            return false;
        }
        if (!tile || tile === 'safe') return false;
        if (tile === 'portal') {
            var di = ALData.PORTAL_PAIR[ci], to = (di - ALData.START[s.color] + ALData.N) % ALData.N;
            if (to > p.r && to <= ALData.LAST) {
                o = this.at(di);
                if (!o || (o.s !== s.i)) {
                    var from = p.r;
                    p.r = to;
                    this._ev({ t: 'portal', s: s.i, k: k, from: from, to: to });
                    if (o) kicked = this._kick(o, s, true, k);
                    this._specialCombo(s);
                }
            }
        } else if (tile === 'dash') {
            var m = this.canMove(s, k, ALData.DASH, true);
            if (m && m.to <= ALData.END) {
                var path = [];
                for (var r = p.r + 1; r <= m.to; r++) path.push(r);
                p.r = m.to;
                this._ev({ t: 'dash', s: s.i, k: k, path: path });
                if (m.kick) kicked = this._kick(m.kick, s, true, k);
                this._specialCombo(s);
                if (p.r >= ALData.N) this._home(s, k);
            }
        } else if (tile === 'trap') {
            if (this._trapImmune(s, p)) {
                this._ev({ t: 'trapimmune', s: s.i, k: k });
            } else {
                var b = this._backFree(s, p.r, ALData.TRAP_BACK, s);
                this._ev({ t: 'trap', s: s.i, k: k, from: p.r, to: b });
                p.r = b;
            }
        } else if (tile === 'chest') {
            if (s.you) {
                var roll = this.rng(), gift;
                if (roll < 0.35) gift = 'shield'; else if (roll < 0.7) gift = 'dash'; else gift = 'coins';
                if (gift !== 'coins' && this.cards[gift] >= ALData.MAX_CARDS) gift = 'coins';
                if (gift === 'coins') this.stats.coins += 50; else this.cards[gift]++;
                this._ev({ t: 'chest', s: s.i, gift: gift, n: gift === 'coins' ? 50 : 1 });
                this._specialCombo(s);
            } else {
                s.cd = Math.max(0, s.cd - 2);
                this._ev({ t: 'chest', s: s.i, gift: 'cd', n: 2 });
            }
        }
        return kicked;
    },

    /** Đại bàng LV2 / rùa LV2 còn giáp không dính chông (và cát lún). */
    _trapImmune: function (s, p) {
        return s.you && ((this.animal === 'eagle' && this.lv >= 2) || (this.animal === 'turtle' && this.lv >= 2 && p.guard > 0));
    },

    _specialCombo: function (s) {
        if (s.you) { this.stats.specials++; this._addCombo(this.dice >= 3 ? 2 : 1); }
    },

    // ------------------------------------------------------------------ thẻ phép / chiêu người chơi
    canCard: function (c) {
        if (this.turn !== 0 || (this.phase !== 'roll' && this.phase !== 'golden')) return false;
        if (this.cards[c] <= 0) return false;
        if (c === 'dash') return !this._dash && this.onBoard(this.seats[0]);
        return this.shieldTargets().length > 0;
    },

    shieldTargets: function () {
        var s = this.seats[0], out = [];
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r >= 0 && s.p[k].r <= ALData.LAST && s.p[k].guard <= 0) out.push(k);
        return out;
    },

    /** Dùng thẻ c ('shield' với quân k / 'dash'). */
    useCard: function (c, k) {
        if (!this.canCard(c)) return false;
        if (c === 'dash') {
            this._dash = true;
            this._ev({ t: 'card', s: 0, card: 'dash' });
            return true;
        }
        var p = this.seats[0].p[k];
        if (!p || p.r < 0 || p.r > ALData.LAST || p.guard > 0) return false;
        p.guard = 1;
        this.cards.shield--;
        this._ev({ t: 'card', s: 0, card: 'shield', k: k });
        this._ev({ t: 'guard', s: 0, k: k });
        return true;
    },

    skillInfo: function () { return this.lv >= 3 ? ALData.ANIMALS[this.animal].active : null; },

    canSkill: function () {
        var a = this.skillInfo(), s = this.seats[0];
        if (!a || s.cd > 0 || this._skillUsed || this.turn !== 0) return false;
        if (this.phase !== 'roll' && this.phase !== 'golden') return false;
        if (a.use === 'now') return this.onBoard(s);
        if (a.use === 'buff') return this.onBoard(s);
        return this.skillTargets().length > 0;
    },

    /** Quân của người chơi dùng được chiêu có mục tiêu. */
    skillTargets: function () {
        var s = this.seats[0], out = [];
        for (var k = 0; k < s.p.length; k++) if (this._skillPlan(k)) out.push(k);
        return out;
    },

    _skillPlan: function (k) {
        var s = this.seats[0], p = s.p[k], a = this.animal;
        if (p.r < 0 || p.r > ALData.LAST) return null;
        var j, ci, o;
        if (a === 'tiger') {
            for (j = 1; j <= 6 && p.r + j <= ALData.LAST; j++) {
                ci = this.idx(s, p.r + j); o = this.at(ci);
                if (o) {
                    if (o.s === 0 || ALData.TILES[ci] === 'safe') return null;
                    return { to: p.r + j, kick: o };
                }
            }
            return null;
        }
        if (a === 'eagle') {
            var m = this.canMove(s, k, ALData.DIVE, true);
            return m ? { to: m.to, kick: m.kick } : null;
        }
        if (a === 'fox') {
            for (j = 1; j <= 10 && p.r + j <= ALData.LAST; j++) {
                ci = this.idx(s, p.r + j); o = this.at(ci);
                if (o && o.s !== 0 && ALData.TILES[ci] !== 'safe') {
                    var vr = this.seats[o.s].p[o.k].r - j;
                    if (vr >= 0) return { to: p.r + j, swap: o, vr: vr };
                }
            }
            return null;
        }
        if (a === 'dragon') {
            var hits = [];
            for (j = 1; j <= ALData.BREATH && p.r + j <= ALData.LAST; j++) {
                ci = this.idx(s, p.r + j); o = this.at(ci);
                if (o && o.s !== 0 && ALData.TILES[ci] !== 'safe') hits.push(o);
            }
            return hits.length ? { hits: hits } : null;
        }
        return null;
    },

    /** Dùng chiêu LV3. k: quân mục tiêu (chiêu có mục tiêu). Không tốn lượt gieo. */
    useSkill: function (k) {
        if (!this.canSkill()) return false;
        var a = this.skillInfo(), s = this.seats[0], plan, kicked = false;
        if (a.use === 'target') {
            plan = this._skillPlan(k);
            if (!plan) return false;
        }
        s.cd = a.cd;
        this._skillUsed = true;
        var an = this.animal, p = k >= 0 ? s.p[k] : null;
        if (an === 'turtle') {
            for (var j = 0; j < s.p.length; j++) if (s.p[j].r >= 0 && s.p[j].r <= ALData.LAST) s.p[j].guard = Math.max(s.p[j].guard, ALData.FORTRESS_GUARD);
            this._ev({ t: 'skill', s: 0, id: an, k: -1 });
            for (j = 0; j < s.p.length; j++) if (s.p[j].r >= 0 && s.p[j].r <= ALData.LAST) this._ev({ t: 'guard', s: 0, k: j });
            return true;
        }
        if (an === 'rabbit') {
            this._hop = true;
            this._ev({ t: 'skill', s: 0, id: an, k: -1 });
            return true;
        }
        if (an === 'tiger' || an === 'eagle') {
            var from = p.r, path = [];
            for (var r = from + 1; r <= plan.to; r++) path.push(r);
            p.r = plan.to;
            this._ev({ t: 'skill', s: 0, id: an, k: k, path: path });
            if (plan.kick) kicked = this._kick(plan.kick, s, true, k);
            if (p.r >= ALData.N) this._home(s, k);
            else if (an === 'eagle') kicked = this._special(s, k) || kicked;
        } else if (an === 'fox') {
            var vs = this.seats[plan.swap.s], vp = vs.p[plan.swap.k], myFrom = p.r;
            p.r = plan.to;
            vp.r = plan.vr;
            this._ev({ t: 'skill', s: 0, id: an, k: k, from: myFrom, to: plan.to, vs: plan.swap.s, vk: plan.swap.k, vr: plan.vr });
        } else if (an === 'dragon') {
            this._ev({ t: 'skill', s: 0, id: an, k: k });
            for (var h = 0; h < plan.hits.length; h++) kicked = this._kick(plan.hits[h], s, true, -1) || kicked;
        }
        if (this.winner >= 0) { this.phase = 'over'; this._ev({ t: 'win', s: this.winner }); }
        return true;
    },

    // ------------------------------------------------------------------ chiêu boss (đầu lượt boss, ALPlay gọi)
    /**
     * Boss tự ra chiêu khi hồi xong và có mục tiêu (màn 1-1 tắt). Đẩy 'bskill' trước rồi tới các sự kiện kết quả (kick / zap /
     * stun / sand / drain / step) để ALPlay diễn đúng thứ tự. Trả true nếu đã ra chiêu.
     * "Phe khác" gồm cả boss khác, nhưng boss nhắm người chơi trước (cộng điểm khi chọn mục tiêu).
     */
    bossSkill: function () {
        var s = this.seat();
        if (s.you || s.cd > 0 || this.phase !== 'roll' || this.stage <= 1) return false;   // màn 1-1: boss chưa ra chiêu
        var fn = this['_bs_' + s.boss.id], done = fn ? fn.call(this, s) : false;
        if (done) s.cd = ALData.bossCd(s.boss, this.stage) + this.assist.cd;
        if (this.winner >= 0) { this.phase = 'over'; this._ev({ t: 'win', s: this.winner }); }
        return done;
    },

    /** Quân phe khác (không đứng ô khiên) cách quân k của ghế s từ a tới b ô phía trước; stop = dừng ở quân đầu tiên gặp. */
    _ahead: function (s, k, a, b, stop) {
        var r0 = s.p[k].r, out = [];
        if (r0 < 0 || r0 > ALData.LAST) return out;
        for (var j = 1; j <= b && r0 + j <= ALData.LAST; j++) {
            var ci = this.idx(s, r0 + j), o = this.at(ci);
            if (!o) continue;
            if (j >= a && o.s !== s.i && ALData.TILES[ci] !== 'safe') out.push({ o: o, j: j, ci: ci });
            if (stop) break;
        }
        return out;
    },

    /** Mọi quân phe khác của ghế s trên vòng ngoài (đã rời ô xuất, không đứng ô khiên). */
    _rivals: function (s) {
        var out = [];
        for (var i = 0; i < 4; i++) {
            if (i === s.i) continue;
            var vs = this.seats[i];
            for (var k = 0; k < vs.p.length; k++) {
                var r = vs.p[k].r;
                if (r < 1 || r > ALData.LAST) continue;
                var ci = this.idx(vs, r);
                if (ALData.TILES[ci] !== 'safe') out.push({ o: { s: i, k: k }, r: r, ci: ci });
            }
        }
        return out;
    },

    /** Điểm nhắm quân o: càng xa nhà càng đáng, người chơi cộng thêm bonus. */
    _worth: function (o, bonus) { return this.seats[o.s].p[o.k].r + (o.s === 0 ? bonus * ALData.aimYou(this.stage) : 0); },

    _path: function (from, to) { var p = []; for (var r = from + 1; r <= to; r++) p.push(r); return p; },

    /** Quân k ghế s nhảy tới ô quãng to (đã kiểm hợp lệ) rồi đá quân o (nếu có). */
    _leap: function (s, k, to, o, id) {
        var p = s.p[k];
        this._ev({ t: 'bskill', s: s.i, id: id, k: k, path: this._path(p.r, to) });
        p.r = to;
        if (o) this._kick(o, s, false, -1);
        if (p.r >= ALData.N) this._home(s, k);
    },

    // đảo 1 -------------------------------------------------------------
    _bs_wolf: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            if (s.p[k].stun > 0) continue;
            var h = this._ahead(s, k, 1, 4, true);
            if (!h.length) continue;
            var v = this._worth(h[0].o, 20);
            if (!best || v > best.v) best = { k: k, h: h[0], v: v };
        }
        if (!best) return false;
        this._leap(s, best.k, s.p[best.k].r + best.h.j, best.h.o, 'wolf');
        return true;
    },

    _bs_turtle: function (s) {
        var k, den = -1, best = null;
        for (k = 0; k < s.p.length; k++) if (s.p[k].r < 0) { den = k; break; }
        var st = this.at(this.idx(s, 0));
        if (den >= 0 && !this.onBoard(s) && !(st && st.s === s.i)) {
            s.p[den].r = 0;
            this._ev({ t: 'bskill', s: s.i, id: 'turtle', k: den, revive: true });
            if (st) this._kick(st, s, false, -1);
            return true;
        }
        for (k = 0; k < s.p.length; k++) {
            var q = s.p[k];
            if (q.r >= 0 && q.r <= ALData.LAST && q.guard <= 0 && (best === null || q.r > s.p[best].r)) best = k;
        }
        if (best === null) return false;
        s.p[best].guard = 1;
        this._ev({ t: 'bskill', s: s.i, id: 'turtle', k: best, revive: false });
        this._ev({ t: 'guard', s: s.i, k: best });
        return true;
    },

    _bs_eagle: function (s) {
        var rv = this._rivals(s), best = null;
        for (var i = 0; i < rv.length; i++) {
            var v = this._worth(rv[i].o, 6);
            if (!best || v > best.v) best = { o: rv[i].o, v: v };
        }
        if (!best) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'eagle', vs: best.o.s, vk: best.o.k });
        this._zap(best.o, 4, s, 'thunder');
        return true;
    },

    /** Cừu: húc quân phe khác gần nhất 1-3 ô phía trước lùi 3 ô. */
    _bs_ram: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            if (s.p[k].stun > 0) continue;
            var h = this._ahead(s, k, 1, 3, true);
            if (!h.length) continue;
            var v = this._worth(h[0].o, 15) - h[0].j;
            if (!best || v > best.v) best = { k: k, o: h[0].o, v: v };
        }
        if (!best) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'ram', k: best.k, vs: best.o.s, vk: best.o.k });
        this._zap(best.o, 3, s, 'slam');
        return true;
    },

    // đảo 2: sa mạc ------------------------------------------------------
    /** Linh cẩu: nhảy NGƯỢC về sau, đá quân phe khác đang bám đuôi 1-4 ô. */
    _bs_hyena: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            var r0 = s.p[k].r;
            if (r0 < 1 || r0 > ALData.LAST || s.p[k].stun > 0) continue;
            for (var j = 1; j <= 4 && r0 - j >= 0; j++) {
                var ci = this.idx(s, r0 - j), o = this.at(ci);
                if (!o) continue;
                if (o.s !== s.i && ALData.TILES[ci] !== 'safe') {
                    var v = this._worth(o, 20);
                    if (!best || v > best.v) best = { k: k, o: o, to: r0 - j, v: v };
                }
                break;
            }
        }
        if (!best) return false;
        var p = s.p[best.k], path = [];
        for (var r = p.r - 1; r >= best.to; r--) path.push(r);
        this._ev({ t: 'bskill', s: s.i, id: 'hyena', k: best.k, path: path });
        p.r = best.to;
        this._kick(best.o, s, false, -1);
        return true;
    },

    /** Thằn lằn: ô cát lún 1-3 ô trước quân đi đầu của người chơi (ô thường, trống). */
    _bs_lizard: function (s) {
        var n = 0, ci;
        for (ci in this.sand) if (this.sand.hasOwnProperty(ci)) n++;
        if (n >= ALData.SAND_MAX) return false;
        var me = this.seats[0], lead = -1;
        for (var k = 0; k < me.p.length; k++) {
            var r = me.p[k].r;
            if (r >= 0 && r <= ALData.LAST - 3 && (lead < 0 || r > me.p[lead].r)) lead = k;
        }
        if (lead < 0) return false;
        var js = [2, 3, 1];
        for (var i = 0; i < js.length; i++) {
            var rr = me.p[lead].r + js[i];
            if (rr > ALData.LAST) continue;
            ci = this.idx(me, rr);
            if (ALData.TILES[ci] || this.at(ci) || this.sand[ci]) continue;
            this.sand[ci] = ALData.SAND_ROUNDS;
            this._ev({ t: 'bskill', s: s.i, id: 'lizard', at: ci });
            this._ev({ t: 'sand', at: ci, on: true });
            return true;
        }
        return false;
    },

    /** Rắn: quân phe khác đi xa nhất (chưa bị đứng) trúng độc, đứng một lượt. */
    _bs_cobra: function (s) {
        var rv = this._rivals(s), best = null;
        for (var i = 0; i < rv.length; i++) {
            if (this.seats[rv[i].o.s].p[rv[i].o.k].stun > 0) continue;
            var v = this._worth(rv[i].o, 15);
            if (!best || v > best.v) best = { o: rv[i].o, v: v };
        }
        if (!best) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'cobra', vs: best.o.s, vk: best.o.k });
        this._stun(best.o, 'poison');
        return true;
    },

    /** Bọ cạp: chích quân phe khác 1-4 ô phía trước về chuồng (bọ cạp đứng yên). */
    _bs_scorpion: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            var h = this._ahead(s, k, 1, 4, false);
            for (var i = 0; i < h.length; i++) {
                var v = this._worth(h[i].o, 25);
                if (!best || v > best.v) best = { k: k, o: h[i].o, v: v };
            }
        }
        if (!best) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'scorpion', k: best.k, vs: best.o.s, vk: best.o.k });
        this._kick(best.o, s, false, -1);
        return true;
    },

    // đảo 3: băng giá ----------------------------------------------------
    /** Chim cánh cụt: một quân trượt 5 ô, bay qua đầu quân khác, đá quân ở ô đáp. */
    _bs_penguin: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            if (s.p[k].r < 0 || s.p[k].r > ALData.LAST || s.p[k].stun > 0) continue;
            var m = this.canMove(s, k, 5, true);
            if (!m) continue;
            var v = m.to * 0.5 + (m.kick ? 100 + this._worth(m.kick, 25) : 0) + (m.to >= ALData.N ? 80 : 0);
            if (!best || v > best.v) best = { m: m, v: v };
        }
        if (!best) return false;
        this._leap(s, best.m.k, best.m.to, best.m.kick, 'penguin');
        return true;
    },

    /** Hải mã: mọi quân phe khác 1-2 ô trước một con hải mã lùi 4 ô. */
    _bs_walrus: function (s) {
        var hits = [], seen = {};
        for (var k = 0; k < s.p.length; k++) {
            var h = this._ahead(s, k, 1, 2, false);
            for (var i = 0; i < h.length; i++) {
                var key = h[i].o.s + ':' + h[i].o.k;
                if (!seen[key]) { seen[key] = 1; hits.push(h[i].o); }
            }
        }
        if (!hits.length) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'walrus' });
        for (var j = 0; j < hits.length; j++) this._zap(hits[j], 4, s, 'slam');
        return true;
    },

    /** Gấu: đóng băng mọi quân phe khác cách một con gấu tới 3 ô (trước hoặc sau). */
    _bs_bear: function (s) {
        var rv = this._rivals(s), hits = [];
        for (var i = 0; i < rv.length; i++) {
            if (this.seats[rv[i].o.s].p[rv[i].o.k].stun > 0) continue;
            for (var k = 0; k < s.p.length; k++) {
                var r = s.p[k].r;
                if (r < 0 || r > ALData.LAST) continue;
                var d = Math.abs(this.idx(s, r) - rv[i].ci);
                if (Math.min(d, ALData.N - d) <= 3) { hits.push(rv[i].o); break; }
            }
        }
        if (!hits.length) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'bear' });
        for (var j = 0; j < hits.length; j++) this._stun(hits[j], 'frost');
        return true;
    },

    /** Cú tuyết: quân phe khác đi xa nhất lùi 2 ô rồi đóng băng. */
    _bs_owl: function (s) {
        var rv = this._rivals(s), best = null;
        for (var i = 0; i < rv.length; i++) {
            var v = this._worth(rv[i].o, 12);
            if (!best || v > best.v) best = { o: rv[i].o, v: v };
        }
        if (!best) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'owl', vs: best.o.s, vk: best.o.k });
        var hadGuard = this.seats[best.o.s].p[best.o.k].guard > 0;
        var to = this._zap(best.o, 2, s, 'snow');
        if (!hadGuard && to >= 0) this._stun(best.o, 'frost');
        return true;
    },

    // đảo 4: núi lửa -----------------------------------------------------
    /** Cua dung nham: khiên cho mọi quân cua trên đường (chưa có khiên). */
    _bs_crab: function (s) {
        var ks = [];
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r >= 0 && s.p[k].r <= ALData.LAST && s.p[k].guard <= 0) ks.push(k);
        if (!ks.length) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'crab' });
        for (var i = 0; i < ks.length; i++) {
            s.p[ks[i]].guard = 1;
            this._ev({ t: 'guard', s: s.i, k: ks[i] });
        }
        return true;
    },

    /** Phượng hoàng: quân trong chuồng tái sinh ở ô xuất rồi bay tiếp 6 ô. */
    _bs_phoenix: function (s) {
        var den = -1, k;
        for (k = 0; k < s.p.length; k++) if (s.p[k].r < 0) { den = k; break; }
        if (den < 0) return false;
        var st = this.at(this.idx(s, 0));
        if (st && st.s === s.i) return false;
        s.p[den].r = 0;
        this._ev({ t: 'bskill', s: s.i, id: 'phoenix', k: den, revive: true });
        if (st) this._kick(st, s, false, -1);
        var m = this.canMove(s, den, 6, true);
        if (m) {
            this._ev({ t: 'step', s: s.i, k: den, path: this._path(0, m.to), fly: true });
            s.p[den].r = m.to;
            if (m.kick) this._kick(m.kick, s, false, -1);
        }
        return true;
    },

    /** Kỳ nhông: hai quân phe khác đi xa nhất lùi 3 ô. */
    _bs_salamander: function (s) {
        var rv = this._rivals(s), self = this;
        if (!rv.length) return false;
        rv.sort(function (a, b) { return self._worth(b.o, 15) - self._worth(a.o, 15); });
        this._ev({ t: 'bskill', s: s.i, id: 'salamander' });
        for (var i = 0; i < rv.length && i < 2; i++) this._zap(rv[i].o, 3, s, 'erupt');
        return true;
    },

    /** Tê giác: lao tới 5 ô, đá mọi quân phe khác trên đường, đứng ở quân xa nhất bị húc. */
    _bs_rhino: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            var r0 = s.p[k].r;
            if (r0 < 0 || r0 > ALData.LAST || s.p[k].stun > 0) continue;
            var hits = [], far = 0, v = 0;
            for (var j = 1; j <= 5 && r0 + j <= ALData.LAST; j++) {
                var ci = this.idx(s, r0 + j), o = this.at(ci);
                if (!o) continue;
                if (o.s === s.i || ALData.TILES[ci] === 'safe') break;
                hits.push(o);
                far = j;
                v += 100 + this._worth(o, 20);
            }
            if (hits.length && (!best || v > best.v)) best = { k: k, hits: hits, to: r0 + far, v: v };
        }
        if (!best) return false;
        var p = s.p[best.k];
        this._ev({ t: 'bskill', s: s.i, id: 'rhino', k: best.k, path: this._path(p.r, best.to) });
        p.r = best.to;
        for (var i = 0; i < best.hits.length; i++) this._kick(best.hits[i], s, false, -1);
        return true;
    },

    // đảo 5: bóng đêm ----------------------------------------------------
    /** Dơi: hút 3 combo + một thẻ phép của người chơi. */
    _bs_bat: function (s) {
        var c = Math.min(2, this.combo), card = '';
        if (this.cards.shield > 0 || this.cards.dash > 0) card = this.cards.shield >= this.cards.dash ? 'shield' : 'dash';
        if (!c && !card) return false;
        this.combo -= c;
        if (card) this.cards[card]--;
        this._ev({ t: 'bskill', s: s.i, id: 'bat' });
        this._ev({ t: 'drain', combo: c, card: card });
        return true;
    },

    /** Khỉ đột: động đất, mọi quân phe khác trên đường lùi 2 ô. */
    _bs_gorilla: function (s) {
        var rv = this._rivals(s), mine = false, i;
        for (i = 0; i < rv.length; i++) if (rv[i].o.s === 0) mine = true;
        if (!mine) return false;
        this._ev({ t: 'bskill', s: s.i, id: 'gorilla' });
        for (i = 0; i < rv.length; i++) this._zap(rv[i].o, 2, s, 'quake');
        return true;
    },

    /** Quạ: lần gieo thường kế của người chơi chỉ ra 1-3. */
    _bs_raven: function (s) {
        if (this.curse) return false;
        this.curse = true;
        this._ev({ t: 'bskill', s: s.i, id: 'raven' });
        this._ev({ t: 'curse', on: true });
        return true;
    },

    /** Báo đen: vồ quân phe khác tới 8 ô phía trước (bay qua đầu quân khác). */
    _bs_panther: function (s) {
        var best = null;
        for (var k = 0; k < s.p.length; k++) {
            if (s.p[k].stun > 0) continue;
            var h = this._ahead(s, k, 1, 8, false);
            for (var i = 0; i < h.length; i++) {
                var v = this._worth(h[i].o, 20);
                if (!best || v > best.v) best = { k: k, h: h[i], v: v };
            }
        }
        if (!best) return false;
        this._leap(s, best.k, s.p[best.k].r + best.h.j, best.h.o, 'panther');
        return true;
    },

    /** Số quân đã về đích của ghế i (kết quả / bảng HUD). */
    homeOf: function (i) {
        var s = this.seats[i], n = 0;
        for (var k = 0; k < s.p.length; k++) if (s.p[k].r >= ALData.N) n++;
        return n;
    }
};
