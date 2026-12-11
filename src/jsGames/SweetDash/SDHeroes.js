// FILE: src/jsGames/SweetDash/SDHeroes.js
/**
 * Màn HEROES / PETS của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g1_heroes.png / g2_pets.png anh duyệt; toạ độ
 * ĐO bằng script (runner-work/phaseB/S1/measure_s1.py -> bảng SDHeroes.M, px mockup):
 *   - Trái: khung kem viền sọc + tấm tiêu đề vương miện "HEROES" / "PETS"; lưới 4 x 2 thẻ theo ĐỘ HIẾM (khung thẻ màu độ hiếm +
 *     viên ngọc độ hiếm góc trên trái), ảnh DÁNG THẬT của hero / thú (trang ảnh thẻ sd_cards = khung sảnh SDSkins thu nhỏ,
 *     tools/sd/pack_cards.py), tên, viên dưới: IN USE / EQUIPPED (vàng), Lv.N (kem), giá xu / ngọc, hoặc ổ khoá + "LV 34" xám
 *     (chưa đủ cấp người chơi — kinh tế chốt 02/12, SDData.lv). Chưa có = ảnh giữ màu + ổ khoá (chưa đủ cấp: hơi tối).
 *   - Phải: bục sọc + hero TO đứng thở / chớp mắt / vẫy + thú (nhỏ hơn hero ~43 %, bay cạnh vai): HEROES = hero đang chọn + thú
 *     đang dùng; PETS = hero đang dùng + thú đang chọn. Viên tên "TÊN  Lv.N" + viên độ hiếm; hộp kỹ năng: SKILL (kỹ năng cấp này) /
 *     LEVEL (thanh 3 lớp cấp / 10) / NEXT (cấp sau) — PETS: 1 hàng năng lực (cấp này + cấp sau) + thanh cấp. Nút vàng: UNLOCK giá /
 *     UPGRADE giá (SDMeta up) / MAX LEVEL / ổ khoá LV xám ("Reach LV 34 to unlock"); nút xanh: TRY (xem dáng + kỹ năng) / USE /
 *     EQUIP / IN USE. Thiếu tiền: mở SHOP đúng tab (SDShop.open, BACK quay lại màn này đúng món đang chọn).
 * Dùng: SDHeroes.open(owner, 'heroes' | 'pets', idChọn) — owner.reopen(ctl) có thì BACK về màn owner (READY -> CHANGE), không thì
 * về sảnh. Tiện ích dùng chung màn S1 (SDReady / SDDaily): SDHeroes.U (Lay đổi px mockup -> đv, plain9 khung kem trơn, lab, spr,
 * toast, sparkle, wrap chữ, đếm số thanh trên) + SDHeroes.Stage (bục + hero + thú TO, idle / chớp mắt / vẫy / vui).
 */
var SDHeroes = SDScreen.extend({
    build: function () {
        var self = this, U = SDHeroes.U, kind = this.o.kind === 'pets' ? 'pets' : 'heroes', M = SDHeroes.M[kind], T = SDHeroes.T, i;
        this.kind = kind;
        this.isPet = kind === 'pets';
        this.M = M;
        SDUi.need('ui2'); SDUi.need('items'); SDHeroes.needCards();
        var L = this.L = new U.Lay(this, M);
        this.rows = this.isPet ? SDData.PETS : SDData.HEROES;
        var cur = this.isPet ? this.P.pet : this.P.hero;
        this.sel = this.o.sel && this._row(this.o.sel) ? this.o.sel : (cur && this._row(cur) ? cur : this.rows[0].id);
        // ---- khung trái + tấm tiêu đề vương miện
        var pw = L.w(M.panel[2]), ph = L.h(M.panel[3]);
        var pn = this.panel(L.X(M.panel[0]), L.Y(M.panel[1]), pw, ph, this.isPet ? T.pets : T.heroes,
            { plateW: L.w(M.plate[2]), plateH: L.h(M.plate[3]), plateY: L.h(M.plate[1] - (M.panel[1] - M.panel[3] * 0.5)), size: L.t(M.titleSz) });
        this.pn = pn;
        // ---- lưới thẻ
        this.cards = [];
        for (i = 0; i < this.rows.length; i++) this.cards.push(this._card(i, this.rows[i]));
        // ---- phải: bục + hero + thú
        this.stage = new SDHeroes.Stage(this, this.body, { x: L.X(M.feet[0]), y: L.Y(M.feet[1]), h: Math.min(SDSkins.G.lH * L.g, L.s(M.heroH)),
            ped: 'ui.stage', pedX: L.X(M.ped[0]), pedY: L.Y(M.ped[1]), pedW: L.w(M.ped[2]), z: 2 });
        // ---- viên tên + viên độ hiếm
        this.namePill = SDUi.hslice(this.body, 'pillCream', L.w(M.name[2]), { h: L.h(M.name[3]), z: 4 });
        this.namePill.setPosition(L.X(M.name[0]), L.Y(M.name[1]));
        this.nameLb = U.lab(this.namePill, '', L.t(M.nameSz2), 0, this.namePill.sdH * 0.04, {}, 3);
        this.rarTag = null;
        // ---- hộp kỹ năng
        this.info = U.plain9(this.body, 'k2.day.big', L.w(M.info[2]), L.h(M.info[3]), { z: 3, cap: 30 });
        this.info.setPosition(L.X(M.info[0]), L.Y(M.info[1]));
        this.infoNodes = [];
        this.btnL = null; this.btnR = null;
        this.reopen = function (ctl) { return new SDHeroes(ctl, { kind: kind, sel: self.sel, onBack: self.o.onBack }); };
        this._select(this.sel, true);
        var seq = [pn];
        for (i = 0; i < this.cards.length; i++) seq.push(this.cards[i].b.n);
        seq.push(this.namePill, this.info);
        this.reveal(seq, 0.06);
        this.stage.intro(0.3);
    },

    _row: function (id) { return this.isPet ? SDData.pet(id) : SDData.hero(id); },
    _own: function (id) { return this.isPet ? this.P.pl[id] | 0 : this.P.hl[id] | 0; },
    _inUse: function (id) { return this.isPet ? this.P.pet === id : this.P.hero === id; },

    /** Thẻ i (lưới 4 x 2): nút bọc (chạm = chọn) chứa khung độ hiếm + ngọc + ảnh + tên + viên trạng thái. */
    _card: function (i, row) {
        var self = this, L = this.L, M = this.M, U = SDHeroes.U;
        var cw = L.w(M.card[0]), ch = L.h(M.card[1]);
        var b = SDUi.btn(this, this.body, null, L.X(M.cols[i % 4]), L.Y(M.rowsY[Math.floor(i / 4)]), { w: cw, h: ch, z: 4 }, function () {
            self._select(row.id);
        });
        var c = { b: b, row: row, cw: cw, ch: ch, i: i };
        this._fillCard(c);
        return c;
    },

    /** Dựng nội dung thẻ theo trạng thái hiện tại (có / đang dùng / mua được / khoá cấp). */
    _fillCard: function (c) {
        var L = this.L, M = this.M, U = SDHeroes.U, T = SDHeroes.T, P = this.P, row = c.row, cw = c.cw, ch = c.ch;
        var n = c.b.n;
        if (c.body) c.body.removeFromParent(true);
        var body = new cc.Node();
        if (body.setCascadeOpacityEnabled) body.setCascadeOpacityEnabled(true);
        n.addChild(body, 1);
        c.body = body;
        var rar = SDUi.rarOf(row), own = this._own(row.id), use = this._inUse(row.id), lvOk = SDMeta.canLv(P, row);
        if (row.id === this.sel) {
            var glow = U.plain9(body, 'k2.day.today', cw + L.s(26), ch + L.s(26), { z: 0, cap: 34 });
            glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.6, 150), cc.fadeTo(0.6, 255))));
            c.glow = glow;
        }
        var card = SDUi.card(body, rar, cw, ch, { k: 0.62, z: 1 });
        c.card = card;
        U.spr(body, SDUi.RAR[rar].gem, -cw * 0.5 + L.s(M.gem[0]), ch * 0.5 - L.s(M.gem[1]), { h: L.s(M.gem[2]) }, 5);
        // ảnh dáng thật (trang sd_cards): hero neo chân, thú neo giữa thân
        var img = SDHeroes.cardSprite(this.isPet ? 'pcard_' + row.id : 'card_' + row.id, L.s(M.imgH), this.isPet ? row.id : null);
        img.setPosition(0, -L.h(M.imgY));
        var ga = (GC.a && GC.a[this.isPet ? 'pcard_' + row.id : 'card_' + row.id]) || null, mh = L.s(M.imgMax);
        if (ga && ga[3] * img.getScale() > mh) img.setScale(mh / ga[3]);
        body.addChild(img, 2);
        // thẻ chưa có: giữ MÀU TƯƠI + ổ khoá (HEROES mockup g1: ổ khoá góc; PETS mockup g2: ổ khoá giữa hình), chưa đủ cấp người
        // chơi thì hơi tối — hero và thú cùng một luật (02/12: thú chưa mở trước đây tô thành bóng tối, anh bảo giữ màu như thẻ hero)
        if (!own && !lvOk) img.setColor(cc.color(190, 190, 200));
        c.img = img;
        if (!own) c.lock = U.spr(body, 'k2.ic.lock', L.s(M.lock[0]), -L.h(M.lock[1]), { h: L.s(M.lock[2]) }, 6);
        // tên: 1 dòng; dài thì 2 dòng (ngắt ở khoảng trắng); chữ không lọt bề ngang thẻ ở cỡ tối thiểu thì lấy từ cuối (thẻ hẹp)
        var inner = cw - L.s(this.isPet ? 14 : 26), sz = L.t(M.nameSz), lines = U.fitLines(row.name, sz, inner, 2);
        c.names = [];
        for (var j = 0; j < lines.length; j++) {
            var ny = lines.length === 1 ? M.nameY[0] : M.nameY[1 + j];
            c.names.push(U.lab(body, lines[j], lines.length === 1 ? sz : L.t(M.name2Sz), 0, -L.h(ny), {}, 5));
        }
        // viên trạng thái
        var pw = L.w(M.pill[0]), ph = L.h(M.pill[1]), py = -L.h(this.isPet && own ? M.pillOwnY : M.pillY), psz = L.t(M.pillSz);
        var selTag = this.isPet && own && !use && row.id === this.sel;
        // bề ngang viên: như mockup, nhưng đủ chỗ cho chữ ở cỡ thật (màn hẹp: thẻ hẹp, chữ không được thu dưới MIN_TXT); tối đa lòng thẻ
        var maxW = cw - L.s(6), fitW = function (base, txt, pad) { return Math.min(maxW, Math.max(base, U.textW(txt, psz) + pad)); };
        c.pill = null;
        if (own && (use || selTag)) {
            var ut = selTag ? T.selected : (this.isPet ? T.equipped : T.inUse);
            c.pill = U.tagPill(body, ut, fitW(pw, ut, ph * 0.7 + 1), ph, 'yellow', psz);
        } else if (own && this.isPet) c.pill = null;       // thú có, không dùng / chọn: chỉ viên Lv.N (dưới)
        else if (own) c.pill = U.tagPill(body, SDText.T.lv + own, fitW(pw * 0.7, SDText.T.lv + own, ph * 0.7 + 4), ph * 0.9, 'cream', psz);
        else if (!lvOk) c.pill = U.lockPill(body, T.lvShort + row.lv, fitW(pw * 0.82, T.lvShort + row.lv, ph * 0.9 * 1.6 + 6), ph * 0.9, psz);
        else {
            var pv = row.price.g || row.price.c;
            c.pill = SDUi.pricePill(body, row.price.g ? 'gem' : 'coin', pv, fitW(pw * 0.92, SDText.num(pv), ph * 0.9 * 1.45 + 4), { h: ph * 0.9, size: psz, z: 5 });
        }
        if (c.pill) c.pill.setPosition(0, py);
        // thú có: viên cấp dưới tên (mockup g2: Lv.3 / Lv.2 + EQUIPPED / SELECTED)
        c.lvPill = null;
        if (this.isPet && own) {
            var lv = U.tagPill(body, SDText.T.lv + own, fitW(pw * 0.6, SDText.T.lv + own, ph * 0.7 + 4), ph * 0.82, 'cream', psz);
            lv.setPosition(0, -L.h(M.pillLvY));
            c.lvPill = lv;
        }
    },

    /** Chọn món id: viền sáng thẻ, đổi hero / thú trên bục, viên tên, hộp kỹ năng, 2 nút. */
    _select: function (id, first) {
        var i, prev = this.sel;
        this.sel = id;
        for (i = 0; i < this.cards.length; i++) {
            var c = this.cards[i];
            if (first || c.row.id === id || c.row.id === prev) this._fillCard(c);
        }
        var P = this.P;
        if (this.isPet) this.stage.set(P.hero, id);
        else this.stage.set(id, P.pet);
        if (!first) { this.stage.happy(); SDHeroes.U.sparkle(this, this.stage.petOn() && this.isPet ? this.stage.pet : this.stage.hero, 5, 40); }
        this._detail();
    },

    /** Viên tên + hộp kỹ năng + 2 nút theo món đang chọn. */
    _detail: function () {
        var self = this, L = this.L, M = this.M, U = SDHeroes.U, T = SDHeroes.T, P = this.P, row = this._row(this.sel), i;
        var own = this._own(row.id), lv = own || 1, use = this._inUse(row.id), lvOk = SDMeta.canLv(P, row);
        // viên tên (dài theo chữ, không hẹp hơn mockup)
        // chưa có: cấp mở đầu Lv.1 (mockup g1: CHOCO KNIGHT Lv.1 + UNLOCK)
        var nm = row.name + '  ' + SDText.T.lv + (own || 1);
        this.nameLb.setText(nm);
        // rộng theo chữ, giữ tâm dưới hero, không lấn khung trái / mép phải màn; tên quá dài thì thu chữ (>= MIN_TXT)
        var need = this.nameLb.inkW() + this.namePill.sdH * 1.4, ncx = this.namePill.getPositionX();
        var room = 2 * Math.min(ncx - (this.pn.getPositionX() + this.pn.sdW * 0.5) - L.s(8), this.W - L.s(8) - ncx);
        var w0 = L.w(M.name[2]), pw = Math.max(w0, Math.min(need, room));
        if (Math.abs(pw - this.namePill.sdW) > 0.5) {
            var old = this.namePill;
            this.namePill = SDUi.hslice(this.body, 'pillCream', pw, { h: L.h(M.name[3]), z: 4 });
            this.namePill.setPosition(old.getPositionX(), old.getPositionY());
            this.nameLb.removeFromParent(true);
            this.nameLb = U.lab(this.namePill, nm, L.t(M.nameSz2), 0, this.namePill.sdH * 0.04, {}, 3);
            old.removeFromParent(true);
        }
        this.nameLb.setScale(1);
        if (need > pw + 0.5) this.nameLb.setScale(Math.max(SDLobby.MIN_TXT / L.t(M.nameSz2), (pw - this.namePill.sdH * 1.4) / this.nameLb.inkW()));
        if (this.rarTag) this.rarTag.removeFromParent(true);
        var rar = SDUi.rarOf(row), rh = L.h(M.rar[3]), rsz = L.t(M.rarSz), rname = (SDUi.RAR[rar] || SDUi.RAR.common).name;
        var rw = Math.max(L.w(M.rar[2]), U.textW(rname, rsz) + rh * 1.1);
        var rt = SDUi.rarPill(this.body, rar, rw, { h: rh, size: rsz, z: 5 });
        // mép dưới phải hộp kỹ năng (không đè chữ kỹ năng / bục / hero; mockup không có nhãn này)
        rt.setPosition(this.info.getPositionX() + this.info.sdW * 0.5 - rw * 0.5 - L.s(12), this.info.getPositionY() - this.info.sdH * 0.5);
        this.rarTag = rt;
        // hộp kỹ năng
        for (i = 0; i < this.infoNodes.length; i++) this.infoNodes[i].removeFromParent(true);
        this.infoNodes = [];
        var box = this.info, bw = box.sdW, ox = -bw * 0.5, X = function (px) { return ox + L.w(px - (M.info[0] - M.info[2] * 0.5)); };
        var Yr = function (py) { return L.h(M.info[1] - py); };
        var cur = SDHeroes.text(row, lv), nxt = lv < SDData.LV_MAX ? SDHeroes.text(row, lv + 1) : null;
        var add = function (n) { self.infoNodes.push(n); return n; };
        if (!this.isPet) {
            // 3 hàng: icon + nhãn (nếu đủ chỗ) + giá trị
            var labW = L.w(M.valX - M.labX), showLab = L.w(M.info[0] + M.info[2] * 0.5 - M.valX) >= 170;
            var vx = showLab ? X(M.valX) : X(M.labX), vw = X(M.info[0] + M.info[2] * 0.5) - L.s(14) - vx;
            var rowsSpec = [['k2.ic.star', T.skill, cur.full], ['k2.ic.bolt', T.level, null], ['k2.ic.wing', T.next, nxt ? SDText.T.lv + (lv + 1) + ': ' + nxt.next : T.maxLv]];
            for (i = 0; i < 3; i++) {
                var y = Yr(M.rowY[i]);
                add(U.spr(box, rowsSpec[i][0], X(M.icX), y, { h: L.s(M.icH) }, 4));
                if (showLab) add(U.lab(box, rowsSpec[i][1], L.t(M.labSz), X(M.labX), y, { ax: 0 }, 4));
                if (i === 1) {
                    // thanh cấp rộng như mockup, số "3 / 10" bên phải thanh (thiếu chỗ thì thanh ngắn lại)
                    var cntLb = U.lab(box, lv + ' / ' + SDData.LV_MAX, L.t(M.barSz), 0, y, { ax: 0 }, 6), cw2 = cntLb.textW();
                    var bw2 = Math.min(L.w(M.barW), vw - cw2 - L.s(12));
                    var bar = SDUi.kbar(box, vx + bw2 * 0.5, y, bw2, 'green', { h: L.h(M.barH), z: 4, pct: lv / SDData.LV_MAX * 100 });
                    cntLb.setPositionX(vx + bw2 + L.s(10));
                    add(bar.node); add(cntLb);
                    this.lvBar = bar;
                } else add(U.block(box, rowsSpec[i][2], L.t(M.valSz), vx, y, vw, 2, L.h(M.rowStep)));
            }
        } else {
            // 1 hàng năng lực (cấp này + cấp sau) — icon trái; thanh cấp phía dưới (nằm trong khung riêng ngoài hộp)
            var tx0 = X(M.valX), tw = X(M.info[0] + M.info[2] * 0.5) - L.s(16) - tx0;
            add(U.spr(box, 'k2.ic.star', X(M.icX), 0, { h: L.s(M.icH) }, 4));
            var txt = cur.full + '\n' + (nxt ? SDText.T.lv + (lv + 1) + ': ' + nxt.next : T.maxLv);
            add(U.block(box, txt, L.t(M.valSz), tx0, 0, tw, 3, box.sdH - L.s(10)));
            if (this.petBar) this.petBar.node.removeFromParent(true);
            if (this.petBarLb) this.petBarLb.removeFromParent(true);
            // thanh cấp: mép trái như mockup, mép phải không chạm nhãn độ hiếm (LEGENDARY rộng ở màn hẹp)
            var bx0 = L.X(M.bar[0]) - L.w(M.bar[2]) * 0.5, bxR = this.rarTag.getPositionX() - this.rarTag.sdW * 0.5 - L.s(8);
            var bw = Math.min(L.w(M.bar[2]), bxR - bx0), bcx = bx0 + bw * 0.5;
            this.petBar = SDUi.kbar(this.body, bcx, L.Y(M.bar[1]), bw, 'green', { h: L.h(M.bar[3]), z: 4, pct: lv / SDData.LV_MAX * 100 });
            this.petBarLb = U.lab(this.body, SDText.T.lv + lv + ' / ' + SDData.LV_MAX, L.t(M.barSz), bcx, L.Y(M.bar[1]) + 1,
                { color: [255, 255, 255], edge: [24, 76, 6] }, 6);
        }
        // 2 nút
        this._dropBtn(this.btnL); this._dropBtn(this.btnR);
        var bl = M.btnL, br = M.btnR, cost = own ? SDData.upCost(row.id, own) : 0;
        if (!own && !lvOk) {
            this.btnL = this._lockBtn(bl, T.lvShort + row.lv, function () { U.toast(self, T.reach + row.lv + T.toUnlock, self.btnL.n); });
        } else if (!own) {
            this.btnL = this._priceBtn(bl, T.unlock, row.price.g ? 'gem' : 'coin', row.price.g || row.price.c, function () { self._buy(row); });
        } else if (cost) {
            this.btnL = this._priceBtn(bl, T.upgrade, 'coin', cost, function () { self._up(row); });
        } else {
            this.btnL = SDUi.kbtn(this, this.body, 'grey', L.X(bl[0]), L.Y(bl[1]), { w: L.w(bl[2]), h: L.h(bl[3]), text: T.maxLv, size: L.t(M.btnSz), z: 6 }, function () {
                U.toast(self, T.maxLv, self.btnL.n);
            });
        }
        var rt2;
        if (!own) rt2 = ['green', T.tryIt, function () { self._try(); }];
        else if (use) rt2 = ['grey', this.isPet ? T.equipped : T.inUse, function () { self._try(); }];
        else rt2 = ['green', this.isPet ? T.equip : T.use, function () { self._use(row); }];
        this.btnR = SDUi.kbtn(this, this.body, rt2[0], L.X(br[0]), L.Y(br[1]), { w: L.w(br[2]), h: L.h(br[3]), text: rt2[1], size: L.t(M.btnRSz), z: 6 }, rt2[2]);
        this.btnLState = !own && !lvOk ? 'level' : (!own ? 'buy' : (cost ? 'up' : 'max'));
    },

    _dropBtn: function (b) {
        if (!b) return;
        var j = this.btns.indexOf(b);
        if (j >= 0) this.btns.splice(j, 1);
        b.n.removeFromParent(true);
    },

    /** Nút vàng 2 dòng: chữ (UNLOCK / UPGRADE) + icon xu / ngọc + số (mockup g1 "UNLOCK / 4,000", g2 "UPGRADE / 800"). */
    _priceBtn: function (bl, text, kind, value, cb) {
        var L = this.L, M = this.M, U = SDHeroes.U, w = L.w(bl[2]), h = L.h(bl[3]);
        var b = SDUi.kbtn(this, this.body, this.isPet ? 'yellow' : 'yellowBig', L.X(bl[0]), L.Y(bl[1]), { w: w, h: h, z: 6 }, cb);
        var l1 = U.lab(b.n, text, L.t(M.btnSz), 0, h * 0.5 - L.h(M.btnT1), {}, 4);
        SDArt.fit(l1, w - h * 0.5);
        var key = kind === 'gem' ? 'ui.gem' : 'ui.coin', icH = L.s(M.btnIcH);
        var num = U.lab(b.n, SDText.num(value), L.t(M.btnNSz), 0, h * 0.5 - L.h(M.btnT2), {}, 4);
        var nw = num.textW(), iw = SDUi.contentPx(key).w * icH / SDUi.contentPx(key).h, gap = L.s(10), x0 = -(iw + gap + nw) * 0.5;
        var ic = U.spr(b.n, key, x0 + iw * 0.5, h * 0.5 - L.h(M.btnT2), { h: icH }, 4);
        num.setPositionX(x0 + iw + gap + nw * 0.5);
        b.lb = l1; b.num = num; b.ic = ic;
        return b;
    },

    /** Nút xám ổ khoá + "LV 34" (chưa đủ cấp người chơi): chạm báo "Reach LV 34 to unlock". */
    _lockBtn: function (bl, text, cb) {
        var L = this.L, M = this.M, U = SDHeroes.U, w = L.w(bl[2]), h = L.h(bl[3]);
        var b = SDUi.kbtn(this, this.body, 'grey', L.X(bl[0]), L.Y(bl[1]), { w: w, h: h, text: text, size: L.t(M.btnNSz), icon: 'k2.ic.lock', iconH: L.s(M.btnIcH) * 1.1, z: 6 }, cb);
        return b;
    },

    /** Mua: thiếu cấp -> báo; thiếu tiền -> SHOP đúng tab; được -> pháo lấp lánh + cập nhật. */
    _buy: function (row) {
        var self = this, U = SDHeroes.U, T = SDHeroes.T, P = this.P;
        var r = this.isPet ? SDMeta.buyPet(P, row.id) : SDMeta.buyHero(P, row.id);
        this.lastBuy = r;
        if (r === 'level') { U.toast(this, T.reach + row.lv + T.toUnlock, this.btnL.n); return; }
        if (r === 'money') { SDHeroes.toShop(this, row.price.g ? 'gems' : 'coins'); return; }
        if (r !== 'ok') return;
        SDSave.flush();
        SDSound.play('best');
        this.refreshTop();
        this._refreshAll();
        this.stage.happy();
        U.sparkle(this, this.isPet ? this.stage.pet : this.stage.hero, 10, 70);
        U.toast(this, this.isPet ? T.gotPet : T.gotHero, this.namePill);
    },

    _up: function (row) {
        var U = SDHeroes.U, P = this.P;
        var r = this.isPet ? SDMeta.upPet(P, row.id) : SDMeta.upHero(P, row.id);
        this.lastUp = r;
        if (r === 'money') { SDHeroes.toShop(this, 'coins'); return; }
        if (r !== 'ok') return;
        SDSave.flush();
        SDSound.play('combo');
        this.refreshTop();
        this._refreshAll();
        this.stage.happy();
        U.sparkle(this, this.namePill, 8, 50);
    },

    _use: function (row) {
        var P = this.P;
        if (this.isPet) SDMeta.usePet(P, row.id); else SDMeta.useHero(P, row.id);
        SDSave.flush();
        SDSound.play('candy');
        this._refreshAll();
        this.stage.happy();
    },

    /** TRY: hero / thú làm dáng vui + lấp lánh + chữ tên kỹ năng (xem trước, không tốn gì). */
    _try: function () {
        var row = this._row(this.sel), U = SDHeroes.U;
        this.stage.happy(1.4);
        U.sparkle(this, this.isPet ? this.stage.pet : this.stage.hero, 8, 60);
        U.toast(this, SDHeroes.text(row, this._own(row.id) || 1).title, this.isPet ? this.stage.pet : this.stage.hero);
    },

    _refreshAll: function () {
        for (var i = 0; i < this.cards.length; i++) this._fillCard(this.cards[i]);
        var P = this.P;
        if (this.isPet) this.stage.set(P.hero, this.sel); else this.stage.set(this.sel, P.pet);
        this._detail();
    },

    onUpdate: function (dt) {
        this.stage.update(dt);
        SDHeroes.U.countStep(this, dt);
    },

    onExit: function () {
        SDHeroes.dropCards();
        this._super();
    }
});

/** Mở màn HEROES / PETS từ màn `owner` (sảnh / READY / ...). owner.reopen(ctl) -> BACK quay lại owner; không thì về sảnh. */
SDHeroes.open = function (owner, kind, sel) {
    var ctl = owner.ctl, back = owner.reopen || null;
    ctl._swap(function () {
        return new SDHeroes(ctl, { kind: kind, sel: sel, onBack: back ? function () { ctl._swap(function () { return back(ctl); }, 'back'); } : null });
    }, kind);
};

/** Thiếu tiền: SHOP đúng tab ('coins' | 'gems'); SHOP chưa có (bản cũ) thì chữ báo. */
SDHeroes.toShop = function (scr, tab) {
    if (typeof SDShop !== 'undefined' && SDShop.open) SDShop.open(scr, tab);
    else SDHeroes.U.toast(scr, tab === 'gems' ? SDHeroes.T.noGems : SDHeroes.T.noCoins, null);
};

// ---------------------------------------------------------------------- trang ảnh thẻ (tools/sd/pack_cards.py)
/*GEN-CARDS (tools/sd/pack_cards.py)*/ var GC = {"a":{"card_choco":[0.4541,0.03,164,192],"card_cotton":[0.5064,0.0317,176,193],"card_gummy":[0.4879,0.0329,132,193],"card_lolli":[0.5081,0.0323,171,193],"card_mint":[0.513,0.0317,117,193],"card_queen":[0.5155,0.0332,185,193],"card_soda":[0.4797,0.0345,181,193],"card_toffee":[0.4729,0.0318,175,193],"pcard_bee":[0.4899,0.5025,173,147],"pcard_bird":[0.5017,0.5,125,132],"pcard_dragon":[0.5411,0.4985,140,139],"pcard_owl":[0.4798,0.5,151,138],"pcard_penguin":[0.5062,0.5,138,131],"pcard_phoenix":[0.4747,0.5,139,131],"pcard_sheep":[0.5013,0.5,145,132],"pcard_turtle":[0.4734,0.5017,166,167]},"hk":0.56,"pk":0.92,"pxu":1.8}; /*END-GEN-CARDS*/
SDHeroes.GC = GC;
SDHeroes.needCards = function () { if (!SDArt.loaded('cards')) SDArt.loadPage('cards'); };
SDHeroes.dropCards = function () { if (SDArt.loaded('cards')) SDArt.unloadPage('cards'); };
/** Sprite ảnh thẻ `name` (card_<hero> neo chân / pcard_<thú> neo giữa thân), cao NỘI DUNG h (đv). */
SDHeroes.cardSprite = function (name, h, petId) {
    var a = (GC.a && GC.a[name]) || [0.5, 0.5, 100, 100], fr = SDArt.frame(name);
    var sp = fr ? new cc.Sprite(fr) : new cc.Sprite();
    sp.setAnchorPoint(a[0], a[1]);
    // hero: cao nội dung = h; thú: cao THÂN chuẩn (SDSkins ch, như trong ván / sảnh) = h -> thú to / nhỏ đúng tỉ lệ thật
    var ch = petId && SDSkins.G.pet[petId] ? SDSkins.G.pet[petId].ch * (GC.pk || 1) : a[3];
    sp.setScale(h / Math.max(1, ch));
    return sp;
};

// ---------------------------------------------------------------------- chữ kỹ năng / năng lực (cấp lv)
/**
 * { title, eff, full (tên - hiệu ứng), next (phần đổi theo cấp, cho dòng NEXT) } của hero / thú `row` ở cấp lv: hiệu ứng = mẫu desc
 * của SDData (một nguồn với cửa hàng / tài liệu) điền số SDData.skill / ability cấp đó; số + đơn vị dính liền (không ngắt dòng giữa).
 */
SDHeroes.text = function (row, lv) {
    var hero = !!row.sk, s = hero ? SDData.skill(row.id, lv) : SDData.ability(row.id, lv);
    var D = SDHeroes.DESC[s.k] || [row.name, ''], f = function (v) { var r = Math.round(v * 10) / 10; return r % 1 === 0 ? String(r) : r.toFixed(1); };
    var pc = s.k === 'points' || s.k === 'rebirth';
    var fill = function (t) {
        return String(t).replace('{val}', f(pc ? s.val * 100 : s.val)).replace('{dur}', f(s.dur)).replace('{cd}', f(s.cd))
            .replace(/(\d) (m|s)\b/g, '$1$2');
    };
    var desc = row.desc || '', ci = hero ? desc.indexOf(': ') : -1;
    var title = ci > 0 ? desc.substring(0, ci) : D[0];
    var eff = fill(ci > 0 ? desc.substring(ci + 2) : desc);
    eff = eff.charAt(0).toUpperCase() + eff.substring(1);
    return { title: title, eff: eff, full: hero ? title + ' - ' + eff : eff, next: fill(D[1]) };
};
// kỹ năng hero / năng lực thú: [tên (thú: chữ nút TRY), phần đổi theo cấp cho dòng NEXT]; hiệu ứng đầy đủ = SDData desc
SDHeroes.DESC = {
    bounce: ['Jelly Bounce', '{val} candies'], dash: ['Mint Dash', 'dash {dur}s'], shield: ['Choco Shield', 'recharge {cd}s'],
    coin2: ['Treasure Hunt', 'coins x2 for {dur}s'], sweet: ['Sweet Spell', 'every {cd}s'], glide: ['Cloud Wings', 'longer glide'],
    phase: ['Fizz Step', '{dur}s every {cd}s'], royal: ['Royal Sugar', '+{val} coins, FEVER +{dur}s'],
    vacuum: ['Sweet Pull', 'every {cd}s'], letter: ['Letter Hunt', 'every {cd}s'], heal: ['Donut Heal', '{val} every {cd}s'],
    coin: ['Coin Toss', '{val} coins every {cd}s'], giant: ['Dragon Boost', '{dur}s every {cd}s'],
    cushion: ['Soft Landing', '{val} falls per run'], points: ['Mint Bonus', '+{val}% points'], rebirth: ['Rebirth', '{val}% energy']
};

SDHeroes.T = {
    heroes: 'HEROES', pets: 'PETS', inUse: 'IN USE', equipped: 'EQUIPPED', unlock: 'UNLOCK', upgrade: 'UPGRADE', use: 'USE',
    equip: 'EQUIP', selected: 'SELECTED', tryIt: 'TRY', maxLv: 'MAX LEVEL', lvShort: 'LV ', reach: 'Reach LV ', toUnlock: ' to unlock', skill: 'SKILL',
    level: 'LEVEL', next: 'NEXT', nextP: 'Next', gotHero: 'NEW HERO!', gotPet: 'NEW PET!', noCoins: 'Not enough coins',
    noGems: 'Not enough gems'
};

// px mockup (g1_heroes 1672 x 941 / g2_pets 1536 x 1024): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (measure_s1.py)
SDHeroes.M = {
    heroes: {
        sc: [9, 50, 1662, 923], box: [15, 1615], top: 178, bot: 923,
        panel: [495, 550.5, 960, 745], plate: [503, 263.5, 552, 67], titleSz: 32.5,
        cols: [179, 392, 606.5, 820], rowsY: [445.5, 737], card: [210, 265],
        gem: [26, 26, 30], imgH: 172, imgY: 51.5, lock: [72, 46, 40],
        nameY: [73, 65, 88], nameSz: 15.0, name2Sz: 13.8, pill: [149, 34], pillY: 114, pillOwnY: 114, pillLvY: 0, pillSz: 15.0, imgMax: 190,
        feet: [1245, 512], heroH: 370, ped: [1251, 482.5, 462],
        name: [1259.5, 535.5, 399, 59], nameSz2: 19.9, rar: [0, 0, 96, 28], rarSz: 13.6,
        info: [1296, 662, 594, 176], icX: 1045, icH: 40, labX: 1093, labSz: 16.9, valX: 1237, valSz: 14.5, rowY: [604, 664.5, 720],
        rowStep: 56, barW: 273, barH: 26, barSz: 14.5,
        btnL: [1185.5, 833, 367, 114], btnT1: 29, btnT2: 79, btnSz: 25.6, btnNSz: 30.2, btnIcH: 46,
        btnR: [1502, 838, 220, 104], btnRSz: 28.1
    },
    pets: {
        sc: [8, 70, 1527, 952], box: [15, 1510], top: 202, bot: 945,
        panel: [457.5, 600, 885, 690], plate: [473.5, 245.5, 383, 87], titleSz: 41.4,
        cols: [162, 366, 570, 767], rowsY: [470.5, 760], card: [196, 270],
        gem: [26, 26, 30], imgH: 118, imgY: -59, lock: [0, -59, 52],
        nameY: [38, 22, 44], nameSz: 15.9, name2Sz: 14.5, pill: [170, 36], pillY: 99, pillOwnY: 112.5, pillLvY: 71, pillSz: 15.2, imgMax: 140,
        feet: [1178, 500], heroH: 320, ped: [1178.5, 515, 503],
        name: [1183, 573, 432, 62], nameSz2: 21.6, rar: [0, 0, 96, 28], rarSz: 13.6,
        info: [1208.5, 663, 583, 100], icX: 965, icH: 56, labX: 1084, labSz: 17, valX: 1084, valSz: 15.2, rowY: [663],
        rowStep: 83, barH: 42, barSz: 18.8, bar: [1119, 743, 354, 42],
        btnL: [1064, 850, 294, 112], btnT1: 34, btnT2: 80, btnSz: 25.3, btnNSz: 25.8, btnIcH: 40,
        btnR: [1367.5, 854.5, 279, 127], btnRSz: 32.6
    }
};

// ====================================================================== tiện ích dùng chung màn S1 (SDReady, SDDaily)
SDHeroes.U = (function () {
    /**
     * px mockup -> đv màn. M.sc = màn mockup [x0, y0, x1, y1]; M.box = [x0, x1] bề ngang bố cục; M.top..M.bot = bề dọc bố cục.
     * gx = thu ngang khi màn hẹp (bố cục cả khối vào giữa màn), gy = thu dọc khi không đủ chỗ dưới thanh trên; khung / thẻ giãn theo
     * gx / gy riêng (w / h), hình + icon thu đều g = min(gx, gy) (s), chữ = cỡ mockup x g nhưng không dưới MIN_TXT (t).
     */
    function Lay(scr, M) {
        var K = 500 / (M.sc[3] - M.sc[1]), barB = scr._tY(74);
        this.gx = Math.min(1, (scr.W - 2 * scr.S - 16) / ((M.box[1] - M.box[0]) * K));
        this.gy = Math.min(1, (barB - 8) / ((M.bot - M.top) * K));
        this.g = Math.min(this.gx, this.gy);
        this.K = K; this.kx = K * this.gx; this.ky = K * this.gy; this.k = K * this.g;
        // ngang: tâm màn game = tâm màn mockup (đúng tỉ lệ màn mockup thì trùng khít), rồi đẩy cho khối nội dung nằm trong vùng an toàn
        this.mcx = (M.box[0] + M.box[1]) * 0.5; this.top = M.top;
        this.cx = scr.W * 0.5 + (this.mcx - (M.sc[0] + M.sc[2]) * 0.5) * this.kx;
        var bl = this.cx - (this.mcx - M.box[0]) * this.kx, br = this.cx + (M.box[1] - this.mcx) * this.kx;
        if (bl < scr.S + 8) this.cx += scr.S + 8 - bl;
        else if (br > scr.W - scr.S - 8) this.cx -= br - (scr.W - scr.S - 8);
        var y0 = scr.HH - (M.top - M.sc[1]) * K;
        if (y0 > barB - 6) y0 = barB - 6;
        if (y0 - (M.bot - M.top) * this.ky < 2) y0 = 2 + (M.bot - M.top) * this.ky;
        this.y0 = y0;
    }
    Lay.prototype.X = function (px) { return this.cx + (px - this.mcx) * this.kx; };
    Lay.prototype.Y = function (py) { return this.y0 - (py - this.top) * this.ky; };
    Lay.prototype.w = function (px) { return px * this.kx; };
    Lay.prototype.h = function (py) { return py * this.ky; };
    Lay.prototype.s = function (px) { return px * this.k; };
    Lay.prototype.t = function (sz) { return Math.max(SDLobby.MIN_TXT, sz * this.g); };

    function spr(par, key, x, y, o, z) {
        var sp = SDArt.sprite(key), c = SDUi.contentPx(key), s = o && o.w ? o.w / c.w : (o && o.h ? o.h / c.h : sp.getScale());
        sp.setScale(s); sp.sdK = s;
        sp.setPosition(x, y);
        par.addChild(sp, z || 1);
        return sp;
    }
    /** Nhãn Asap; mặc định nâu đỏ trơn trên kem (mockup); o.edge / o.color như SDArt.label. */
    function lab(par, text, size, x, y, o, z) {
        o = o || {};
        if (!o.color && !o.edge) { o.color = SDUi.MAROON; o.plain = true; }
        var l = SDArt.label(text, size, o);
        l.setPosition(x, y);
        par.addChild(l, z || 3);
        return l;
    }

    /** Khung kem TRƠN 9 mảnh cắt từ một khung kit (setTextureRect, 4 góc giữ, cạnh + lòng kéo): chỉ khung trơn (luật studio). */
    function plain9(par, key, w, h, o) {
        o = o || {};
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        par.addChild(node, o.z || 1);
        node.sdW = w; node.sdH = h;
        var d = SDKit.A[key], fr = d ? SDArt.frame(d.f) : null, g = d ? SDKit.piece(d.f) : null;
        if (!fr) return node;
        var r = fr.getRect(), bx0 = g ? g.bx0 : 0, by0 = g ? g.by0 : 0, cw = g ? g.bx1 - g.bx0 : r.width, ch = g ? g.by1 - g.by0 : r.height;
        bx0 = Math.round(bx0); by0 = Math.round(by0); cw = Math.floor(cw); ch = Math.floor(ch);
        var k = (o.k || 1) / SDKit.PXU, c = Math.min(o.cap || 34, Math.floor(cw / 2) - 2, Math.floor(ch / 2) - 2);
        k = Math.min(k, w / (2 * c + 2), h / (2 * c + 2));
        var xs = [0, c, cw - c, cw], ys = [0, c, ch - c, ch];
        var W2 = [c * k, w - 2 * c * k, c * k], H2 = [c * k, h - 2 * c * k, c * k], X = [-w * 0.5, -w * 0.5 + c * k, w * 0.5 - c * k];
        var Y = [h * 0.5, h * 0.5 - c * k, -h * 0.5 + c * k], i, j;
        for (j = 0; j < 3; j++) {
            for (i = 0; i < 3; i++) {
                var sp = new cc.Sprite(fr), sw = xs[i + 1] - xs[i], sh = ys[j + 1] - ys[j];
                sp.setTextureRect(cc.rect(r.x + bx0 + xs[i], r.y + by0 + ys[j], sw, sh));
                sp.setAnchorPoint(0, 1);
                var ov = (i === 1 ? 0.6 : 0), ovy = (j === 1 ? 0.6 : 0);
                sp.setScale((W2[i] + ov) / sw, (H2[j] + ovy) / sh);
                sp.setPosition(X[i] - ov * 0.5, Y[j] + ovy * 0.5);
                node.addChild(sp, i === 1 && j === 1 ? 0 : 1);
            }
        }
        return node;
    }

    /** Viên chữ: 'yellow' (tab vàng: IN USE / EQUIPPED), 'cream' (Lv.N) — chữ nâu đỏ giữa mặt viên. */
    function tagPill(par, text, w, h, color, size) {
        var n = SDUi.hslice(par, color === 'yellow' ? 'tabOn' : 'pillCream', w, { h: h, z: 5 });
        var l = lab(n, text, size, 0, n.sdH * 0.04, {}, 4);
        SDArt.fit(l, w - n.sdH * 0.7);
        n.lb = l;
        return n;
    }
    /** Viên xám ổ khoá + chữ trắng ("LV 34"): món chưa đủ cấp người chơi. */
    function lockPill(par, text, w, h, size) {
        var n = SDUi.hslice(par, 'rpCommon', w, { h: h, z: 5 });
        var l = SDArt.label(text, size, { edge: [70, 70, 78] }), ih = n.sdH * 0.86;
        var ic = spr(n, 'k2.ic.lock', 0, 0, { h: ih }, 4), iw = SDUi.contentPx('k2.ic.lock').w * ih / SDUi.contentPx('k2.ic.lock').h;
        var gap = 3;
        SDArt.fit(l, w - iw - gap - n.sdH * 0.6);
        var tw = l.textW() * l.getScale(), x0 = -(iw + gap + tw) * 0.5;
        ic.setPositionX(x0 + iw * 0.5);
        l.setPosition(x0 + iw + gap + tw * 0.5, n.sdH * 0.03);
        n.addChild(l, 4);
        n.lb = l; n.ic = ic;
        return n;
    }

    var _m = null;
    /** Bề ngang chữ (đv) theo font thật ở cỡ size. */
    function textW(s, size) {
        var l = SDArt.label(s, size, { plain: true });
        return l.textW();
    }
    /** Chia `text` (theo khoảng trắng, '\n' = xuống dòng bắt buộc) thành dòng <= maxW ở cỡ size, tối đa n dòng. */
    function wrap(text, size, maxW, n) {
        var paras = String(text).split('\n'), out = [], p, i;
        for (p = 0; p < paras.length; p++) {
            var words = paras[p].split(' '), line = '';
            for (i = 0; i < words.length; i++) {
                var t = line ? line + ' ' + words[i] : words[i];
                if (line && textW(t, size) > maxW) { out.push(line); line = words[i]; } else line = t;
            }
            if (line) out.push(line);
        }
        if (n && out.length > n) {
            var keep = out.slice(0, n - 1);
            keep.push(out.slice(n - 1).join(' '));
            out = keep;
        }
        return out;
    }
    /** Tên thẻ: 1 dòng nếu lọt, 2 dòng (ngắt khoảng trắng) nếu lọt; không thì từ cuối (thẻ hẹp ở cỡ chữ tối thiểu). */
    function fitLines(text, size, maxW, n) {
        if (textW(text, size) <= maxW) return [text];
        var L2 = wrap(text, size, maxW, n), ok = true, i;
        for (i = 0; i < L2.length; i++) if (textW(L2[i], size) > maxW) ok = false;
        if (ok) return L2;
        var w = String(text).split(' ');
        return [w[w.length - 1]];
    }
    /** Khối chữ trái nhiều dòng (tối đa n) căn giữa theo dọc quanh y, bắt đầu x, rộng maxW; cao tối đa hMax (thu bước dòng). */
    function block(par, text, size, x, y, maxW, n, hMax) {
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.setPosition(x, y);
        par.addChild(node, 4);
        var lines = wrap(text, size, maxW, n), step = Math.min(size * 1.12, (hMax || 1e9) / Math.max(1, lines.length)), i;
        node.lines = [];
        for (i = 0; i < lines.length; i++) node.lines.push(lab(node, lines[i], size, 0, ((lines.length - 1) * 0.5 - i) * step, { ax: 0 }, 1));
        node.sdW = maxW;
        return node;
    }

    /** Chữ bay báo nhanh gần node (1,3 s), cỡ >= MIN_TXT. */
    function toast(scr, text, near) {
        var p = near ? near.getParent().convertToWorldSpace(near.getPosition()) : cc.p(scr.W * 0.5, scr.HH * 0.5);
        var l = SDArt.label(text, Math.max(SDLobby.MIN_TXT, 17), {});
        var hw = l.textW() * 0.5 + 10;
        l.setPosition(Math.max(scr.S + hw, Math.min(scr.W - scr.S - hw, p.x)), Math.max(30, Math.min(scr.HH - 70, p.y + 30)));
        scr.addChild(l, 900);
        l.runAction(cc.sequence(cc.moveBy(0.25, cc.p(0, 10)), cc.delayTime(0.9), cc.fadeOut(0.3), cc.removeSelf()));
        scr.lastToast = text;
        return l;
    }

    /** Lấp lánh quanh node: n hạt bung ra rồi tắt (atlas hiệu ứng có sẵn). onPop = trên popup. */
    function sparkle(scr, node, n, r, onPop) {
        if (!node || !node.getParent()) return;
        var p = node.getParent().convertToWorldSpace(node.getPosition()), R = r || 40, z = onPop ? SDUi.Z_POP + 200 : 60;
        for (var i = 0; i < n; i++) {
            var s = SDArt.sprite('fx.twinkle'), a = i / n * 6.283, k = s.sdK;
            s.setPosition(p.x + Math.cos(a) * R * 0.4, p.y + Math.sin(a) * R * 0.4);
            s.setScale(k * 0.3);
            scr.addChild(s, z);
            s.runAction(cc.sequence(cc.delayTime(i * 0.02), cc.spawn(cc.moveBy(0.5, cc.p(Math.cos(a) * R, Math.sin(a) * R)), cc.scaleTo(0.5, k * 1.1), cc.fadeOut(0.5)), cc.removeSelf()));
        }
    }

    /** Đếm số xu / ngọc ở thanh trên (scr.cnt = { t, d, coin: [từ, tới], gem: [từ, tới] }) — gọi mỗi khung sau refreshTop. */
    function countStep(scr, dt) {
        var c = scr.cnt;
        if (!c) return;
        c.t += dt;
        var p = Math.max(0, Math.min(1, c.t / c.d));
        p = 1 - (1 - p) * (1 - p);
        if (c.coin) scr.coins.num.set(Math.round(c.coin[0] + (c.coin[1] - c.coin[0]) * p));
        if (c.gem) scr.gems.num.set(Math.round(c.gem[0] + (c.gem[1] - c.gem[0]) * p));
        if (c.t >= c.d) scr.cnt = null;
    }

    /** Xu / ngọc bay từ điểm `from` (đv màn) lên icon thanh trên rồi số đếm từ (P - n) lên P. kind 'coin' | 'gem'. */
    function fly(scr, kind, n, from) {
        var P = scr.P, cur = kind === 'gem' ? scr.gems : scr.coins, key = kind === 'gem' ? 'ui.gem' : 'ui.coin';
        var to = cur.icon.getParent().convertToWorldSpace(cur.icon.getPosition()), cnt = Math.max(3, Math.min(8, Math.round(n / 40) + 3)), i;
        var val = kind === 'gem' ? P.gems : P.coins, c = scr.cnt || { t: -0.55 - cnt * 0.05, d: 0.7 };
        c[kind] = [Math.max(0, val - n), val];
        if (c.t > 0) c.t = -0.55;
        scr.cnt = c;
        for (i = 0; i < cnt; i++) {
            var s = SDArt.sprite(key), k = s.sdK * 1.1, ang = (i / cnt - 0.5) * 2.4;
            s.setPosition(from.x, from.y);
            s.setScale(k * 0.4);
            scr.addChild(s, SDUi.Z_POP + 300);
            s.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.spawn(cc.moveBy(0.22, cc.p(Math.sin(ang) * 46, 30 + Math.cos(ang) * 16)), cc.scaleTo(0.22, k)),
                cc.moveTo(0.38, cc.p(to.x, to.y)).easing(cc.easeIn(2)), cc.removeSelf()));
        }
        var pill = cur.n, pk = pill.getScale();
        pill.runAction(cc.sequence(cc.delayTime(0.6 + cnt * 0.05), cc.callFunc(function () { SDSound.play('coin'); }),
            cc.scaleTo(0.08, pk * 1.12), cc.scaleTo(0.18, pk).easing(cc.easeBackOut())));
    }

    /** Nhãn đếm from -> to trong d giây (sau trễ t0): tiền tố pre, hậu tố post. */
    function countLabel(lb, from, to, pre, post, d, t0) {
        var n = 14, i;
        for (i = 1; i <= n; i++) {
            (function (v) {
                lb.runAction(cc.sequence(cc.delayTime((t0 || 0) + d * v / n), cc.callFunc(function () {
                    lb.setText((pre || '') + SDText.num(Math.round(from + (to - from) * v / n)) + (post || ''));
                })));
            })(i);
        }
    }

    return { Lay: Lay, spr: spr, lab: lab, plain9: plain9, tagPill: tagPill, lockPill: lockPill, textW: textW, wrap: wrap,
             fitLines: fitLines, block: block, toast: toast, sparkle: sparkle, countStep: countStep, fly: fly, countLabel: countLabel };
})();

// ====================================================================== bục + hero + thú TO (HEROES / PETS / READY / DAILY)
/**
 * Bục (o.ped: 'ui.stage' sảnh | 'k2.pedestal') tâm (o.pedX, o.pedY) rộng o.pedW + hero đang hiện đứng chân (o.x, o.y), cao o.h
 * (<= SDSkins.G.lH: khung sảnh pixel thật, chỉ thu) + thú cao petR x o.h bay cạnh vai (SDLobby.PET_AT). set(hero, thú) nạp trang skin
 * của bộ (SDSkins.use, gỡ trang skin khác); update(dt) = đứng thở / chớp mắt / vẫy, thú nhấp nhô; happy() = vẫy + thú vui.
 */
/**
 * Cao hình hero trên bục READY / DAILY (đv, đo như lH: hộp nội dung khung sảnh). Bằng mockup (L.s(mockH)) nếu trang nguồn đủ điểm
 * ảnh: khung sảnh đóng PXU 1,8 px / đv (hộp ~344 px), máy hiện Q px / đv (SDArt.q: 2,16 ở màn cao 1080) -> phóng tối đa UP_MAX px
 * màn / px nguồn (1,35: quá nữa thì nhoè). Không bao giờ nhỏ hơn cỡ sảnh (lH x g, như trước 02/12). Màn cao 1080: READY 192 -> 215
 * đv (mockup 285 — nguồn không đủ), DAILY 192 -> 202,6 (= mockup); màn 720: cả hai bằng mockup; màn 1440: giữ 192 (đã 1,6x).
 */
SDHeroes.UP_MAX = 1.35;
SDHeroes.stageH = function (L, mockH) {
    var G = SDSkins.G, q = SDArt.q() || 1;
    var src = G.lH * SDKit.PXU * SDHeroes.UP_MAX / q;
    return Math.min(L.s(mockH), Math.max(G.lH * L.g, src));
};
/** Cao cơ sở của thú trên bục READY / DAILY (cỡ bục cũ, trước 02/12): thú không to / dời theo hero. */
SDHeroes.petBaseH = function (L, mockH) { return Math.min(SDSkins.G.lH * L.g, L.s(mockH)); };
SDHeroes.Stage = function (scr, par, o) {
    this.scr = scr; this.o = o;
    var n = new cc.Node();
    if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
    par.addChild(n, o.z || 2);
    this.node = n;
    if (o.ped) this.ped = SDHeroes.U.spr(n, o.ped, o.pedX, o.pedY, { w: o.pedW }, 0);
    this.hero = new cc.Sprite();
    n.addChild(this.hero, 2);
    this.hero.setPosition(o.x, o.y);
    this.eyes = new cc.Sprite();
    this.hero.addChild(this.eyes, 1);
    this.eyes.setVisible(false);
    this.pet = new cc.Sprite();
    n.addChild(this.pet, 3);
    this.pet.setVisible(false);
    this.heroId = null; this.petId = null;
    this.idleH = null; this.idleP = null;
};
/** Đổi bộ hero + thú. Hero / thú đứng MỘT khung + chuyển động nội suy 60 Hz (SDIdle: thở, chớp mắt, nhún + vẫy, thú lơ lửng) —
 *  như sảnh (anh 02/12: đổi khung Codex 3-5 hình/s bị giật, phải mượt như game gốc). */
SDHeroes.Stage.prototype.set = function (hid, pid) {
    if (hid === this.heroId && pid === this.petId) return;
    var first = this.heroId === null;
    this.heroId = hid; this.petId = pid;
    var H = SDSkins.use(hid, pid, true), PT = SDSkins.pet(pid), o = this.o;
    this.skin = H; this.petSkin = PT;
    this.gk = o.h / H.lh;
    this.hero.setRotation(0);
    SDSkins.setFrame(this.eyes, H.eyes.f);
    this.eyes.setPosition(H.eyes.x, H.eyes.y);
    this.eyes.setVisible(false);
    this.hero.setPosition(o.x, o.y);
    // trần nhún: đỉnh hình không lên quá đáy thanh trên - 3 đv (scr.area.y1 = đáy thanh - 8)
    var idle = H.idle.f[0], wave = H.wave.f[H.wave.f.length - 1], k = H.lk * this.gk;
    var topH = Math.max(SDIdle.topOf(idle, k), SDIdle.topOf(wave, k)), ceil = this.scr.area ? this.scr.area.y1 + 5 : undefined;
    this.idleH = SDIdle.hero(this.hero, { base: k, h: H.lh * this.gk, idle: idle, wave: wave, top: topH,
                                          room: ceil === undefined ? undefined : ceil - (o.y + topH),
                                          eyes: this.eyes, set: SDSkins.setFrame, first: first ? 2.5 : undefined });
    this.idleH.step(0);
    // thú: cỡ + chỗ theo o.petH (READY / DAILY: cao bục cũ lH x g — hero to lên theo mockup, thú giữ cỡ / chỗ đã soát không lấn khung)
    var at = o.petAt || SDLobby.PET_AT, ph = o.petH || o.h;
    this.petX = o.x + at[0] * ph;
    this.petBase = o.y + at[1] * ph;
    this.pet.setPosition(this.petX, this.petBase);
    this.pet.setRotation(0);
    this.idleP = null;
    if (PT) {
        this.petK = PT.lH * (ph / H.lh) / Math.max(1, PT.ch);
        // một khung đứng: khung HẸP nhất của bộ show (ong: cánh xoè ở khung 1 rộng hơn ~18 px, lấn khung READY / DAILY bên phải)
        var pf = PT.show.f[0], pw = 1e9;
        for (var i = 0; i < PT.show.f.length; i++) {
            var bx = SDSkins.box(PT.show.f[i]), w = bx ? bx[2] - bx[0] : 1e9;
            if (w < pw) { pw = w; pf = PT.show.f[i]; }
        }
        var pe = SDSkins.setFrame(this.pet, pf) || 1;
        this.idleP = SDIdle.pet(this.pet, { base: this.petK * pe, h: PT.lH * (ph / H.lh), x: this.petX, y: this.petBase });
        this.idleP.step(0);
    }
    this.pet.setVisible(!!PT && !this.hidePet);
};
SDHeroes.Stage.prototype.petOn = function () { return !!this.petSkin && this.pet.isVisible(); };
/** Bung vào: hero nhô lên bục + mờ dần rồi chào (nhún + vẫy), thú hiện TẠI CHỖ (mờ dần + nhô nhẹ — lướt ngang thì bay qua khung
 *  READY / DAILY bên phải), món chờ lượt ẩn hẳn. Nội suy trong update
 *  (SDIdle đặt vị trí mỗi khung — không chạy action vị trí trên hero / thú). */
SDHeroes.Stage.prototype.intro = function (d) {
    this.inT = -(d || 0.2);
    this.hero.setVisible(false);
    this.hidePet = true;
    this.pet.setVisible(false);
    this.petInT = -((d || 0.2) + 0.25);
};
SDHeroes.Stage.prototype.happy = function () {
    if (this.idleH) this.idleH.poke();
    if (this.idleP) this.idleP.happy();
};
SDHeroes.Stage.prototype.update = function (dt) {
    if (!this.skin) return;
    dt = Math.min(dt, 0.1);
    var o = this.o, ez = function (p) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3); };
    if (this.inT !== undefined) {
        this.inT += dt;
        if (this.inT >= 0) {
            var p = ez(this.inT / 0.4);
            if (!this.hero.isVisible()) this.hero.setVisible(true);
            this.idleH.at(o.x, o.y - 24 * (1 - p));
            this.hero.setOpacity(Math.round(255 * Math.min(1, this.inT / 0.25)));
            if (this.inT >= 0.4) { this.inT = undefined; this.idleH.at(o.x, o.y); this.hero.setOpacity(255); this.idleH.poke(); }
        }
    }
    if (this.idleH && this.hero.isVisible()) this.idleH.step(dt);
    if (this.petInT !== undefined) {
        this.petInT += dt;
        if (this.petInT >= 0) {
            this.hidePet = false;
            var q = ez(this.petInT / 0.45);
            if (this.idleP) {
                if (!this.pet.isVisible()) this.pet.setVisible(true);
                this.idleP.at(this.petX, this.petBase - 12 * (1 - q));
                this.pet.setOpacity(Math.round(255 * Math.min(1, this.petInT / 0.3)));
            }
            if (this.petInT >= 0.45) { this.petInT = undefined; if (this.idleP) { this.idleP.at(this.petX, this.petBase); this.pet.setOpacity(255); } }
        }
    }
    if (this.idleP && this.pet.isVisible()) this.idleP.step(dt);
};
