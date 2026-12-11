// FILE: src/jsGames/SweetDash/SDShop.js
/**
 * Màn SHOP của Gummy Rush (mã SweetDash) — khuôn mockup runner-work/mock2/g4_shop.png anh duyệt; toạ độ ĐO bằng script
 * (runner-work/phaseB/S2/measure_s2.py -> bảng SDShop.M, px mockup, màn mockup x 9..1527 y 61..988). KHÔNG IAP (chỉ quảng cáo):
 *   - Khung kem TRƠN (ghép 9 mảnh khung kit trơn) + tấm tiêu đề "SHOP" vương miện; 4 tab SPECIAL / HEROES / COINS / GEMS; 4 thẻ ưu
 *     đãi viền sọc (đầu thẻ đỏ, hình to, viên số lượng, nút); dải dưới "Watch videos to earn free gems - x/5 today" + thanh 3 lớp.
 *   - SPECIAL: quà ngày (video, SDMeta.shopGift, 1 / ngày), đống xu (video, shopPile, 3 / ngày), túi ngọc (video, shopVidGems,
 *     x / 5 mỗi ngày), hero mới (hero rẻ nhất chưa có: xu trước, ngọc sau — nút giá gọi SDMeta.buyHero).
 *   - HEROES: 2 hero + 2 thú chưa có rẻ nhất (buyHero / buyPet; trả 'money' -> popup thiếu tiền mở đúng tab, 'level' -> báo cấp).
 *   - COINS: đống xu video + 3 túi ngọc ĐỔI xu (shopBag: trả ngọc nhận xu). GEMS: ngọc video + đường tới nhiệm vụ / thành tích /
 *     lên cấp (nút GO).
 *   Nhận thưởng: popup thưởng (icon + số đếm lên lần lượt, lấp lánh) -> xu / ngọc bay lên thanh trên (SDTreasure.U).
 * API: SDShop.open(owner, tab) — owner = màn đang đứng (sảnh / màn S1 / màn S2; owner.reopen(ctl) có thì BACK quay lại màn đó),
 * tab 'special' | 'heroes' | 'coins' | 'gems'. Nút + cạnh COINS / GEMS (thanh trên mọi màn) mở tab coins / gems.
 * Hình hero / thú trên thẻ: khung sảnh của bộ đó (SDSkins), nạp trang theo thẻ đang hiện, đổi tab / rời màn thì gỡ trang thừa.
 */
var SDShop = SDScreen.extend({
    build: function () {
        var self = this, M = SDShop.M, U = SDTreasure.U, T = SDShop.T;
        SDUi.need('ui2'); SDUi.need('items');
        var L = this.L = new U.Lay(this, M.screen, { w: M.panel[2] + 24, top: M.top, bot: M.bot });
        var k = L.k, g = L.g;
        this.tx = function (s) { return Math.max(SDLobby.MIN_TXT, s * g); };
        this.reg = []; this.txts = []; this.cardBtns = []; this.cards = [];
        var cx = this.W * 0.5, mcx = M.panel[0];
        var X = function (px) { return cx + (px - mcx) * k; };
        this.X = X;
        // khung kem bo góc kit4 (9 mảnh LẶP — không kéo giãn hoạ tiết; viền dày M.panelBw px mockup) + tấm tiêu đề + 2 chùm tia vàng
        var pn = SDUi.frame9(this.body, 'pnlCream', M.panel[2] * k, M.panel[3] * k, { k: M.panelBw * k / SDKit.S.pnlCream.bw, z: 1 });
        pn.setPosition(X(M.panel[0]), L.y(M.panel[1]));
        this.pn = pn;
        this._reg('khung', pn, pn.sdW, pn.sdH, 'body');
        var pl = SDUi.titlePlate(this.body, T.title, M.plate[2] * k, { kind: 'screen', h: M.plate[3] * k, size: this.tx(M.titleSz), z: 6, crown: SDScreen.crownOf(M, k) });
        pl.setPosition(X(M.plate[0]), L.y(M.plate[1]));
        this.plate = pl;
        this._reg('tam tieu de', pl, pl.sdW, pl.sdH, 'top');
        this.fans = [];
        for (var fi = 0; fi < 2; fi++) {
            var fn = SDUi.fan(fi ? 'R' : 'L', M.fanH / 0.964 * k);
            fn.setPosition(X(M.fanX[fi]), L.y(M.fanY));
            this.body.addChild(fn, 6);
            this.fans.push(fn);
        }
        // 4 tab
        this.tabs = [];
        var names = ['special', 'heroes', 'coins', 'gems'], i;
        for (i = 0; i < 4; i++) {
            (function (n) {
                var t = SDUi.tab(self, self.body, X(M.tabs[n][0]), L.y(M.tabY), M.tabs[n][1] * k, T.tabs[n], false, function () { self._tab(names[n]); },
                    { h: M.tabH * k, size: self.tx(M.tabSz), z: 4 });
                t.id = names[n];
                self.tabs.push(t);
                self._reg('tab ' + T.tabs[n], t.b.n, M.tabs[n][1] * k, M.tabH * k, 'panel', 0.5, t.b);
                self._txt('tab ' + T.tabs[n], t.b.lb, t.b.n, M.tabs[n][1] * k);
            })(i);
        }
        // dải video ngọc
        var st = SDUi.row(this.body, M.strip[2] * k, { h: M.strip[3] * k, z: 3 });
        st.setPosition(X(M.strip[0]), L.y(M.strip[1]));
        this.strip = st;
        this._reg('dai video', st, st.sdW, st.sdH, 'panel');
        this.stripLb = U.lab(st, '', this.tx(M.stripSz), (M.stripTx - M.strip[0]) * k, st.sdH * 0.04, { color: SDUi.MAROON, plain: true, ax: 0 }, 3);
        this.stripBar = SDUi.kbar(st, (M.stripBar[0] - M.strip[0]) * k, 0, M.stripBar[2] * k, 'green', { h: M.stripBar[3] * k, z: 3 });
        this.stripPct = U.lab(st, '', this.tx(M.stripSz), (M.stripPct - M.strip[0]) * k, st.sdH * 0.04, {}, 3);
        this.stripX0 = (M.stripTx - M.strip[0]) * k;
        this.stripX1 = (M.stripBar[0] - M.stripBar[2] * 0.5 - M.strip[0]) * k - 10;
        this.txts.push({ nm: 'dai video', lb: this.stripLb, n: st, x0: this.stripX0 - 1, x1: this.stripX1 + 4 });
        this.txts.push({ nm: 'dai video %', lb: this.stripPct, n: st, x0: (M.stripBar[0] + M.stripBar[2] * 0.5 - M.strip[0]) * k, x1: st.sdW * 0.5 - 4 });
        // nút + thanh trên: đổi tab tại chỗ
        this.coins.plus.cb = function () { self._tab('coins'); };
        this.gems.plus.cb = function () { self._tab('gems'); };
        this._strip();
        this._tab(this.o.tab || 'special', true);
        var seq = [pn, pl];
        for (i = 0; i < 4; i++) seq.push(this.tabs[i].b.n);
        for (i = 0; i < this.cards.length; i++) seq.push(this.cards[i].n);
        seq.push(st);
        U.reveal(this, seq, 0.08);
        this.reopen = function (ctl) { return new SDShop(ctl, { tab: self.cur }); };
    },

    _reg: SDTreasure.prototype._reg,
    _txt: SDTreasure.prototype._txt,

    onUpdate: function (dt) {
        SDTreasure.U.countStep(this, dt);
    },

    /**
     * Trang skin cần cho thẻ đang hiện: nạp thiếu, GỠ mọi trang skin khác (cả bộ đang dùng — màn cửa hàng không vẽ nó; sảnh / bàn
     * chơi tự nạp lại bằng SDSkins.use). Tab HEROES tối đa 2 trang hero + 2 trang thú (đổi tab là gỡ).
     */
    _skins: function (need) {
        var keep = {}, i, cur = SDSkins.loadedPages();
        for (i = 0; i < need.length; i++) keep[need[i]] = 1;
        for (i = 0; i < cur.length; i++) if (!keep[cur[i]]) SDArt.unloadPage(cur[i]);
        for (i = 0; i < need.length; i++) if (!SDArt.loaded(need[i])) SDArt.loadPage(need[i]);
    },

    _strip: function () {
        var P = this.P, S = SDData.SHOP.vidGems, d = P.day;
        var used = d && d.id === SDMeta.dayId() ? d.vg | 0 : 0;
        var s = SDShop.T.strip + ' ' + used + '/' + S.perDay + ' ' + SDShop.T.today;
        if (s !== this._stripT) {
            this._stripT = s;
            this.stripLb.setScale(1);
            this.stripLb.setText(s);
            SDArt.fit(this.stripLb, this.stripX1 - this.stripX0);
            this.stripPct.setText(Math.round(used / S.perDay * 100) + '%');
        }
        this.stripBar.setPct(used / S.perDay * 100);
    },

    /** Đổi tab: dựng lại 4 thẻ (gỡ nút cũ khỏi danh sách chạm). */
    _tab: function (id, first) {
        var i;
        if (this._busy) return;
        for (i = 0; i < 4; i++) this.tabs[i].set(this.tabs[i].id === id);
        this.cur = id;
        for (i = 0; i < this.cardBtns.length; i++) { var j = this.btns.indexOf(this.cardBtns[i]); if (j >= 0) this.btns.splice(j, 1); }
        this.cardBtns = [];
        for (i = 0; i < this.cards.length; i++) this.cards[i].n.removeFromParent(true);
        this.cards = [];
        this.reg = this.reg.filter(function (r) { return r.grp !== 'card' && r.grp !== 'cardbtn'; });
        this.txts = this.txts.filter(function (t) { return !t.card; });
        var list = this._offers(id), need = [], cards = false;
        for (i = 0; i < list.length; i++) { if (list[i].page) need.push(list[i].page); if (list[i].card) cards = true; }
        this._skins(need);
        if (cards) SDHeroes.needCards(); else if (SDShop.cardsOk()) SDHeroes.dropCards();
        for (i = 0; i < 4; i++) this.cards.push(this._card(i, list[i] || null));
        if (!first) {
            var nodes = [];
            for (i = 0; i < this.cards.length; i++) nodes.push(this.cards[i].n);
            SDTreasure.U.reveal(this, nodes, 0.02);
        }
    },

    /** Danh sách ưu đãi của tab: { title, icon (khoá) | hero / pet, amt, kind 'video'|'coin'|'gem'|'go'|'owned', price, act, ... }. */
    _offers: function (id) {
        var self = this, P = this.P, S = SDData.SHOP, T = SDShop.T, d = P.day && P.day.id === SDMeta.dayId() ? P.day : { gift: 0, pile: 0, vg: 0 };
        // quà ngày: mockup không viên số lượng (hộp quà to giữa thẻ) — số xu hiện ở popup thưởng
        var gift = { title: T.gift, icon: 'k2.mc.gift', ih: 1.05, iy: 592, kind: 'video', left: S.gift.perDay - (d.gift | 0),
                     act: function (c) { self._video(c, 'gift', function () { return SDMeta.shopGift(P); }); } };
        var pile = { title: T.pile, icon: 'k2.mc.coins', ih: 0.92, iy: 571, amt: 'x' + SDText.num(S.pile.coins), kind: 'video', left: S.pile.perDay - (d.pile | 0),
                     act: function (c) { self._video(c, 'pile', function () { return SDMeta.shopPile(P); }); } };
        var gems = { title: T.gemBag, icon: 'k2.mc.gemBag', ih: 0.95, iy: 569, amt: 'x' + S.vidGems.gems, kind: 'video', left: S.vidGems.perDay - (d.vg | 0),
                     act: function (c) { self._video(c, 'gems', function () { return SDMeta.shopVidGems(P); }); } };
        if (id === 'special') {
            var h = SDShop.forSale(P, 'hero')[0] || null, pt = h ? null : SDShop.forSale(P, 'pet')[0] || null;
            return [gift, pile, gems, this._unit(h ? 'hero' : 'pet', h || pt, true)];
        }
        if (id === 'heroes') {
            var hs = SDShop.forSale(P, 'hero'), ps = SDShop.forSale(P, 'pet'), out = [], i;
            // mỗi loại: món rẻ nhất trả XU + món rẻ nhất trả NGỌC (thiếu thì món kế); thiếu bên nào thì lấy thêm bên kia
            var two = function (A) {
                var c = null, g = null, j;
                for (j = 0; j < A.length; j++) { if (!c && A[j].price.c) c = A[j]; if (!g && A[j].price.g) g = A[j]; }
                var o = [c, g].filter(function (x) { return !!x; });
                for (j = 0; j < A.length && o.length < 2; j++) if (o.indexOf(A[j]) < 0) o.push(A[j]);
                return o;
            };
            var h2 = two(hs), p2 = two(ps), pick = [h2[0], h2[1], p2[0], p2[1]];
            var rest = hs.filter(function (x) { return h2.indexOf(x) < 0; }).concat(ps.filter(function (x) { return p2.indexOf(x) < 0; }));
            for (i = 0; i < 4; i++) if (!pick[i] && rest.length) pick[i] = rest.shift();
            for (i = 0; i < 4; i++) out.push(this._unit(pick[i] && SDData.hero(pick[i].id) === pick[i] ? 'hero' : 'pet', pick[i] || null, false));
            return out;
        }
        if (id === 'coins') {
            var out2 = [pile], b, j, ICON = ['k2.ic.coins', 'k2.ic.coinPile', 'k2.ic.chestGold'];
            for (j = 0; j < S.bags.length && j < 3; j++) {
                b = S.bags[j];
                out2.push({ title: T.bags[j], icon: ICON[j], ih: 0.8, amt: 'x' + SDText.num(b.coins), kind: 'gem', price: b.gems, best: j === 2,
                            act: (function (n) { return function (c) { self._bag(c, n); }; })(j) });
            }
            return out2;
        }
        // gems
        return [gems,
            { title: T.missions, icon: 'k2.ic.chestGold', ih: 0.8, amt: 'x' + SDShop.chestGems(), kind: 'go', act: function () { SDMissions.open(self, 'daily'); } },
            { title: T.ach, icon: 'k2.ic.crown', ih: 0.8, amt: 'x' + SDData.ACH_PAY[SDData.ACH_PAY.length - 1].gems, kind: 'go', act: function () { SDMissions.open(self, 'ach'); } },
            { title: T.level, icon: 'k2.ic.star', ih: 0.8, amt: 'x' + SDMeta.CFG.GEMS_LV, kind: 'go', act: function () { self.ctl.toLobby(); } }];
    },

    /** Thẻ hero / thú (row SDData hoặc null = đã có hết). */
    _unit: function (kind, row, isNew) {
        var self = this, T = SDShop.T, P = this.P;
        if (!row) return { title: T.allOwned, icon: 'k2.ic.check', ih: 0.6, kind: 'owned' };
        var hero = kind === 'hero', sk = hero ? SDSkins.hero(SDParts.vis('hero', row.id)) : SDSkins.pet(SDParts.vis('pet', row.id));
        var price = row.price || {}, cur = price.g ? 'gem' : 'coin';
        // tab HEROES (4 thẻ): ảnh thẻ nhỏ chung một trang (SDHeroes của S1, trang 'cards') thay 2 trang hero to; thẻ NEW HERO (mockup,
        // hero to 130 đv) dùng trang skin sảnh của hero đó
        // thẻ NEW HERO của bộ chưa tải về máy (gói tải riêng, SDParts): ảnh thẻ (trang cards, luôn trong game chính)
        var card = SDShop.cardsOk() && (!isNew || !SDParts.has(hero ? 'hero' : 'pet', row.id));
        return { title: isNew ? (hero ? T.newHero : T.newPet) : row.name, hero: hero ? row.id : null, pet: hero ? null : row.id, card: card,
                 page: sk && !card ? (hero ? sk.lobbyPage : sk.page) : null, isNew: isNew, row: row, kind: cur, price: price.g || price.c || 0,
                 rar: SDUi.rarOf(row), locked: SDShop.needLv(row) > (P.lv | 0) ? SDShop.needLv(row) : 0,
                 act: function (c) { self._buy(c, kind, row); } };
    },

    /** Thẻ i (0..3) tâm theo mockup. */
    _card: function (i, it) {
        var self = this, M = SDShop.M, U = SDTreasure.U, T = SDShop.T, L = this.L, k = L.k;
        var w = M.card[0] * k, h = M.card[1] * k, x = this.X(M.cardX[i]), y = L.y(M.cardY);
        var n = new cc.Node();
        if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
        n.setPosition(x, y);
        this.body.addChild(n, 3);
        var c = { n: n, it: it, w: w, h: h };
        SDUi.frame9(n, 'offer', w, h, { k: 0.8, z: 0 });
        this._reg('the ' + (i + 1), n, w, h, 'card');
        if (!it) return c;
        var hw = M.head[0] * k, hh = M.head[1] * k, hy = (M.cardY - M.headY) * k;
        var hd = SDUi.hslice(n, 'pillRed', hw, { h: hh, z: 2 });
        hd.setPosition(0, hy);
        var hl = U.lab(n, it.title, this.tx(M.headSz), 0, hy + hh * 0.04, { edge: [105, 1, 10] }, 3), room = hw - hh * 0.6;
        // tên hero / thú dài (MARSHMALLOW SHEEP): thu tới cỡ tối thiểu, vẫn dài thì chữ cuối (SHEEP) — tên đủ ở popup mua
        if (hl.textW() * SDLobby.MIN_TXT / this.tx(M.headSz) > room && it.title.indexOf(' ') > 0) hl.setText(it.title.substring(it.title.lastIndexOf(' ') + 1));
        SDArt.fit(hl, room);
        c.title = hl;
        this.txts.push({ nm: 'dau the ' + (i + 1), lb: hl, n: hd, w: hw, card: 1 });
        var iy = (M.cardY - M.iconY) * k, ihMax = M.iconH * k;
        if (it.hero || it.pet) {
            // hero: đứng trên bục kit4 xanh trắng (mockup thẻ NEW HERO: chân y 684; bục kit4 dày hơn đĩa mockup -> rộng 180 để đáy
            // không chạm nút giá, mặt bục — 0,32 cao từ đỉnh — đúng chân); thú: bay trên bục
            var fy = (M.cardY - M.feetY) * k;
            c.ped = U.spr(n, 'k4.podium', 0, (M.cardY - M.ped[1]) * k, { w: M.ped[0] * k }, 1);
            var sp, th = it.hero ? M.heroH * k : M.petH * k;
            if (it.card) {
                // ảnh thẻ (đóng ~100 đv hero / thân thú chuẩn): không phóng quá cỡ đóng
                th = it.hero ? Math.min(th, M.cardHeroH) / SDHeroes.szMax() : Math.min(th, M.cardPetH);   // hero cao nhat dan vua cho cu
                sp = SDHeroes.cardSprite(it.hero ? 'card_' + it.hero : 'pcard_' + it.pet, th, it.pet);
            } else {
                var nm = it.hero ? SDSkins.hero(SDParts.vis('hero', it.hero)).wave.f[0] : SDSkins.pet(SDParts.vis('pet', it.pet)).show.f[0];
                sp = new cc.Sprite();
                SDSkins.setFrame(sp, nm);
                var bx = SDSkins.box(nm), bh = bx ? bx[3] - bx[1] : 300;
                sp.setScale(th / bh);
            }
            if (it.hero) sp.setPosition(0, fy);
            else sp.setPosition(0, iy + th * 0.05);
            n.addChild(sp, 2);
            c.art = sp;
            if (it.isNew) {
                var tg = U.pill(n, T.newTag, M.tag[2] * k, { red: true, h: M.tag[3] * k, size: this.tx(M.tagSz), z: 4 });
                tg.setPosition(Math.min(M.tag[0] * k, w * 0.5 - tg.sdW * 0.5 - 2), (M.cardY - M.tag[1]) * k);
                c.tag = tg;
            }
            // độ hiếm: viên ngọc màu độ hiếm góc trên trái vùng hình (không chữ)
            c.rar = U.spr(n, SDUi.RAR[it.rar] ? SDUi.RAR[it.rar].gem : 'k2.rar.gem.common', M.gem[0] * k, (M.cardY - M.gem[1]) * k, { h: M.gem[2] * k }, 4);
        } else {
            var ic = U.spr(n, it.icon, 0, it.iy ? (M.cardY - it.iy) * k : iy, { h: ihMax * (it.ih || 1) }, 1), iw = ic.getScale() * SDUi.contentPx(it.icon).w;
            if (iw > w * 0.86) ic.setScale(ic.getScale() * w * 0.86 / iw);
            c.icon = ic;
            if (it.amt) {
                var ap = U.pill(n, it.amt, M.amt[0] * k, { h: M.amt[1] * k, size: this.tx(M.amtSz), z: 3 });
                ap.setPosition(0, (M.cardY - M.amtY) * k);
                this.txts.push({ nm: 'so luong ' + (i + 1), lb: ap.lb, n: ap, w: ap.sdW, card: 1 });
                c.amt = ap;
            }
            if (it.best) {
                var bt = U.pill(n, T.best, M.tag[2] * k, { red: true, h: M.tag[3] * k, size: this.tx(M.tagSz), z: 4 });
                bt.setPosition(Math.min(M.tag[0] * k, w * 0.5 - bt.sdW * 0.5 - 2), (M.cardY - M.tag[1]) * k);
            }
        }
        // nút
        var bw = M.btn[0] * k, bh = M.btn[1] * k, by = (M.cardY - M.btnY) * k, b;
        var cb = function () { if (!self._busy && it.act) it.act(c); };
        if (it.kind === 'video') {
            var on = it.left > 0;
            b = SDUi.kbtn(this, n, on ? 'green' : 'grey', 0, by, { w: bw, h: bh, text: on ? (it.title === T.gift ? T.free : T.watch) : T.tomorrow,
                size: this.tx(M.btnSz), icon: on ? 'k4.ic.camera' : null, iconH: M.camH / SDUi.CAM_W * k, ix: on ? M.camDx * k : undefined, z: 5 }, on ? cb : function () { SDTreasure.U.toast(self, T.comeBack, c.n); });
        } else if (it.kind === 'go') {
            b = SDUi.kbtn(this, n, 'green', 0, by, { w: bw, h: bh, text: T.go, size: this.tx(M.btnSz), z: 5 }, cb);
        } else if (it.kind === 'owned') {
            b = SDUi.kbtn(this, n, 'grey', 0, by, { w: bw, h: bh, text: T.owned, size: this.tx(M.btnSz), z: 5 }, null);
        } else if (it.locked) {
            // chưa đủ cấp (SDData lv): nút xám ổ khoá "Lv.N" — chạm báo "Reach Lv.N"
            b = SDUi.kbtn(this, n, 'grey', 0, by, { w: bw, h: bh, text: SDText.T.lv + it.locked, size: this.tx(M.btnSz), icon: 'k2.ic.lock',
                iconH: bh * 0.6, z: 5 }, function () { SDTreasure.U.toast(self, SDText.T.locked + it.locked, c.n); });
        } else {
            b = SDUi.kbtn(this, n, 'yellow', 0, by, { w: bw, h: bh, text: SDText.num(it.price), size: this.tx(M.priceSz),
                icon: it.kind === 'gem' ? 'ui.gem' : 'ui.coin', iconH: bh * 0.62, z: 5 }, cb);
        }
        c.b = b;
        this.cardBtns.push(b);
        this._reg('nut the ' + (i + 1), b.n, bw, bh, 'cardbtn', 0.5, b);
        if (b.lb) this.txts.push({ nm: 'nut the ' + (i + 1), lb: b.lb, n: b.n, w: bw, card: 1 });
        return c;
    },

    /** Video -> thưởng (fn trả { coins } / { gems } hoặc 'limit'). */
    _video: function (c, reason, fn) {
        var self = this, U = SDTreasure.U;
        U.video(this, 'shop_' + reason, c.b.n, function () {
            var r = fn();
            if (!r || typeof r !== 'object') { U.toast(self, SDShop.T.comeBack, c.n); return; }
            SDSave.flush();
            self._strip();
            U.rewardPop(self, SDShop.T.got, r.gems ? [{ kind: 'gem', n: r.gems }] : [{ kind: 'coin', n: r.coins }], function () { self._tab(self.cur); });
        });
    },

    _bag: function (c, i) {
        var self = this, U = SDTreasure.U, r = SDMeta.shopBag(this.P, i);
        if (r === 'money') { U.moneyPop(this, 'gem', SDData.SHOP.bags[i].gems - (this.P.gems | 0)); return; }
        if (!r || typeof r !== 'object') return;
        SDSave.flush();
        this.refreshTop();
        U.rewardPop(this, SDShop.T.got, [{ kind: 'coin', n: r.coins }]);
    },

    /** Mua hero / thú: 'ok' -> popup NEW HERO (hình + DÙNG NGAY); 'money' -> popup thiếu tiền; 'level' -> báo cấp; khác -> báo. */
    _buy: function (c, kind, row) {
        var self = this, P = this.P, U = SDTreasure.U, T = SDShop.T;
        var r = kind === 'hero' ? SDMeta.buyHero(P, row.id) : SDMeta.buyPet(P, row.id);
        if (r === 'money') { var gm = !!(row.price && row.price.g); U.moneyPop(this, gm ? 'gem' : 'coin', gm ? row.price.g - (P.gems | 0) : (row.price ? row.price.c : 0) - (P.coins | 0)); return; }
        if (r === 'level') { U.toast(this, SDText.T.locked + (row.lv || row.unlockLv || SDShop.needLv(row) || ''), c.b.n); return; }
        if (r !== 'ok') { U.toast(this, r === 'owned' ? T.owned : SDTreasure.T.fail, c.b.n); return; }
        SDSave.flush();
        this.refreshTop();
        SDSound.play('best');
        var p = new SDUi.Pop(this, 270, { title: kind === 'hero' ? T.gotHero : T.gotPet, h: 300, titleSize: 24, onBack: function () { done(); }, tapOut: function () { done(); } });
        // trang skin của bộ vừa mua có thể chưa nạp (tab không vẽ thẻ to của nó): nạp trước khi gán khung; đóng popup -> _tab -> _skins gỡ lại
        // bộ chưa tải về máy (SDParts): hình = ảnh thẻ (trang cards) + tải nền NGAY (anh 02/12: mở khoá / mua thì tải nền)
        var got = SDParts.has(kind, row.id), sp, s1, th = kind === 'hero' ? 132 : 84;
        SDParts.fetch(kind, row.id);
        if (got) {
            var sk = kind === 'hero' ? SDSkins.hero(SDParts.vis('hero', row.id)) : SDSkins.pet(SDParts.vis('pet', row.id)), pg = kind === 'hero' ? sk.lobbyPage : sk.page;
            if (pg && !SDArt.loaded(pg)) SDArt.loadPage(pg);
            var nm = kind === 'hero' ? sk.wave.f[0] : sk.show.f[0], bx = SDSkins.box(nm), bh = bx ? bx[3] - bx[1] : 300;
            sp = new cc.Sprite();
            SDSkins.setFrame(sp, nm);
            s1 = th / bh;
        } else {
            SDHeroes.needCards();
            sp = SDHeroes.cardSprite(kind === 'hero' ? 'card_' + row.id : 'pcard_' + row.id, kind === 'hero' ? Math.min(th, SDShop.M.cardHeroH) / SDHeroes.szMax() : Math.min(th, SDShop.M.cardPetH), kind === 'hero' ? null : row.id);
            s1 = sp.getScale();
        }
        sp.setScale(s1 * 0.2);
        p.add(sp, 0, kind === 'hero' ? -18 : 30, 4);
        sp.runAction(cc.scaleTo(0.35, s1).easing(cc.easeBackOut()));
        U.sparkle(this, sp, 10, 70, true);
        p.text(row.name, 20, 0, -40, { maxW: 240 });
        var done = function () { p.close(); self._tab(self.cur); };
        p.kbtn('yellow', -64, -p.h * 0.5 + 40, { w: 116, h: 44, text: T.useNow, size: 18 }, function () {
            if (kind === 'hero') SDMeta.useHero(P, row.id); else SDMeta.usePet(P, row.id);
            SDSave.flush();
            done();
        });
        p.kbtn('green', 64, -p.h * 0.5 + 40, { w: 116, h: 44, text: 'OK', size: 20 }, done);
        p.open();
        this.buyPop = p;
    }
});

/** Mở cửa hàng ở tab `tab` từ màn `owner` (sảnh / màn khác). owner.reopen(ctl) -> BACK quay lại màn đó; không có thì về sảnh. */
SDShop.open = function (owner, tab) {
    var ctl = owner.ctl, back = owner.reopen || null;
    ctl._swap(function () {
        return new SDShop(ctl, { tab: tab || 'special', onBack: back ? function () { ctl._swap(function () { return back(ctl); }, 'back'); } : null });
    }, 'shop');
};

/** Hero / thú chưa có, rẻ nhất trước: giá xu trước, giá ngọc sau. kind 'hero' | 'pet'. */
SDShop.forSale = function (P, kind) {
    var A = SDData.shown(kind === 'hero' ? 'hero' : 'pet'), own = kind === 'hero' ? P.hl : P.pl, out = [], i;   // lưới 15 chưa duyệt: bỏ hero / thú mới
    for (i = 0; i < A.length; i++) if (A[i].price && !own[A[i].id]) out.push(A[i]);
    // đã đủ cấp trước, rồi giá xu trước giá ngọc, rồi rẻ trước
    out.sort(function (a, b) {
        var la = SDShop.needLv(a) > (P.lv | 0) ? 1 : 0, lb = SDShop.needLv(b) > (P.lv | 0) ? 1 : 0;
        var ga = a.price.g ? 1 : 0, gb = b.price.g ? 1 : 0;
        return la - lb || ga - gb || (a.price.g || a.price.c) - (b.price.g || b.price.c);
    });
    return out;
};
/** Có trang ảnh thẻ hero / thú (SDHeroes.cardSprite, agent S1) — không có thì thẻ dùng trang skin sảnh. */
SDShop.cardsOk = function () {
    if (typeof SDHeroes === 'undefined' || !SDHeroes.cardSprite || !SDHeroes.needCards || !SDKit.PAGES.cards) return false;
    if (SDShop._cardsFile === undefined) {
        try { SDShop._cardsFile = typeof jsb === 'undefined' || !jsb.fileUtils || jsb.fileUtils.isFileExist(SDKit.PAGES.cards.img); }
        catch (e) { SDShop._cardsFile = false; }
    }
    return !!SDShop._cardsFile;
};
/** Ngọc từ rương nhiệm vụ mỗi ngày (cộng các rương). */
SDShop.chestGems = function () { var s = 0; for (var i = 0; i < SDData.CHESTS.length; i++) s += SDData.CHESTS[i].gems || 0; return s; };
/** Cấp cần (S1 thêm luật cấp mở hero / thú thì đọc ở đây). */
SDShop.needLv = function (row) { return row && (row.lv || row.unlockLv) || 0; };

SDShop.T = {
    title: 'SHOP', tabs: ['SPECIAL', 'HEROES', 'COINS', 'GEMS'], gift: 'DAILY GIFT', pile: 'COIN PILE', gemBag: 'GEM BAG',
    newHero: 'NEW HERO', newPet: 'NEW PET', newTag: 'NEW', best: 'BEST', free: 'FREE', watch: 'WATCH', tomorrow: 'TOMORROW', go: 'GO',
    owned: 'OWNED', allOwned: 'ALL OWNED', comeBack: 'Come back tomorrow!', got: 'REWARD!', gotHero: 'NEW HERO!', gotPet: 'NEW PET!',
    useNow: 'USE NOW', bags: ['COIN STACK', 'COIN HEAP', 'COIN CHEST'], missions: 'MISSIONS', ach: 'ACHIEVEMENTS', level: 'LEVEL UP',
    strip: 'Watch videos for free gems -', today: 'today'
};

// px mockup g4_shop (1536 x 1024): [tâm x, tâm y, rộng, cao]; cỡ chữ = đv ở g = 1 (measure_s2.py)
SDShop.M = {
    screen: [9, 61, 1527, 988], top: 166, bot: 970,
    // 03/12: panel / plate đo điểm ảnh (mép ngoài khung kem 249..969; thân tấm 169,9..275,4)
    panel: [763, 609, 1274, 720], panelBw: 16, plate: [768, 222.65, 468, 105.5], titleSz: 47.3,
    // 07/12 vương miện k5 trong tấm (đo điểm ảnh mockup g4): tâm x trái / phải, tâm y, cao nội dung
    crown: [598, 939, 221.5, 51.1],
    fanX: [495.5, 1040], fanY: 206.5, fanH: 47,                // chùm tia vàng hai bên tấm SHOP (phần vàng, px mockup)
    tabs: [[372.5, 271], [642, 260], [902.5, 255], [1167.5, 267]], tabY: 322, tabH: 66, tabSz: 22.2,
    cardX: [301.5, 611.5, 920.5, 1231.5], cardY: 616.5, card: [302, 473],
    head: [263, 56], headY: 436, headSz: 21.5, iconY: 583, iconH: 200, feetY: 684, heroH: 242, petH: 150, cardHeroH: 104, cardPetH: 76, ped: [180, 697], gem: [-112, 482, 40],
    tag: [111.5, 541, 76, 36], tagSz: 15, amt: [174, 52], amtY: 693, amtSz: 22.2,
    btn: [252, 79], btnY: 774.5, btnSz: 23.6, priceSz: 24.6, camH: 29, camDx: -55,      // máy quay trắng: cao phần trắng, lệch tâm nút
    strip: [767, 907, 1110, 78], stripTx: 270, stripSz: 18.2, stripBar: [1051.5, 907, 267, 34], stripPct: 1240
};
