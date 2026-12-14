// FILE: src/jsGames/SweetDash/SDHeroes.js
/**
 * Màn HEROES / PETS của Gummy Rush (mã SweetDash) — GHÉP Y HỆT mockup anh duyệt runner-work/mock2/g1_heroes.png / g2_pets.png;
 * mọi toạ độ / cỡ / cỡ chữ ĐO bằng script trên mockup (runner-work/phaseB/R/*.py, bảng SDHeroes.M = px mockup):
 *   - Trái: khung kem viền sọc + tấm tiêu đề đỏ trơn 2 vương miện "HEROES" / "PETS" (PETS: thêm chùm tia vàng hai đầu); lưới 4 x 2 thẻ
 *     kiểu mockup (kit5: vành bóng mảnh MÀU ĐỘ HIẾM — teal khởi đầu / xám thường / lam hiếm / tím sử thi / vàng huyền thoại — lòng
 *     sáng), ảnh dáng thật (trang sd_cards), huy hiệu hạng góc trên trái (anh 02/12: S huyền thoại / A sử thi / B hiếm / C thường /
 *     D khởi đầu — tờ Codex kit9, trang stage). HEROES: tấm kem dưới thẻ chứa tên (2 từ = 2 dòng canh giữa như "MINT / RUNNER") + viên
 *     kem giá (xu / ngọc + số) / IN USE vàng / Lv.N; ổ khoá kem góc dưới phải ảnh (trên tấm tên). PETS: lòng thẻ kem, tên kiểu
 *     "Cupcake Bee" (dài thì 2 dòng), viên Lv.N + EQUIPPED / SELECTED vàng, chưa có = ổ khoá vàng giữa ảnh + viên vàng giá. Chưa đủ
 *     cấp người chơi: viên ổ khoá + "LV 34" (ảnh hơi tối — kinh tế chốt 02/12, SDData.lv).
 *   - Phải: bục kẹo kit9 như mockup (mặt trên vòng sọc bạc hà + lòng caramel lõm, thành sọc xiên; elip mặt trên đo mockup M.face) + hero
 *     TO đứng theo TÂM CHÂN giữa mặt bục (PETS lệch trái như mockup g2) thở / chớp mắt / vẫy + thú bay cạnh vai (HEROES = hero đang chọn + thú đang dùng; PETS = hero
 *     đang dùng + thú đang chọn); biển tên "TÊN   Lv.N" (PETS: biển viền vàng 2 đinh tán). Hộp thông tin GỌN 2 hàng (anh 03/12: hero
 *     phải to bằng mockup): icon + "Tên - hiệu ứng" / icon tia + thanh cấp mảnh "n / 10" (HEROES rãnh xám nhạt ruột xanh + "Lv.4: ..."
 *     cấp sau bên phải thanh; PETS thanh sọc xanh "Lv.n / 10"). Nút vàng 2
 *     dòng: UNLOCK / UPGRADE + xu / ngọc + số (SDMeta up), MAX LEVEL, khoá cấp "LV 34" ("Reach LV 34 to unlock"); nút xanh: TRY /
 *     USE / EQUIP / IN USE. Thiếu tiền: SHOP đúng tab (SDShop.open, BACK quay lại đúng món đang chọn).
 *   - Nhiều cỡ màn (SDHeroes.U.Lay2): đúng tỉ lệ màn mockup = trùng khít mockup; màn hẹp hơn thu đều (dọc được giãn tối đa 1,2 lần
 *     ngang cho chữ tối thiểu đủ chỗ); màn dài hơn: phần dư làm lề mỗi bên (SDLobby.MG như sảnh), còn lại thành khe giữa khung trái và
 *     cụm phải; tai thỏ trừ hai bên. Chữ không dưới MIN_TXT (11 dp): chữ bị giữ to hơn mockup thì trong thẻ dồn lên (tấm tên cao lên,
 *     ảnh thu), hộp kỹ năng chia lại hàng.
 * Dùng: SDHeroes.open(owner, 'heroes' | 'pets', idChọn) — owner.reopen(ctl) có thì BACK về màn owner (READY -> CHANGE), không thì
 * về sảnh. Tiện ích dùng chung màn S1 (SDReady / SDDaily): SDHeroes.U (Lay / Lay2 đổi px mockup -> đv, plain9 khung trơn, lab, spr,
 * toast, sparkle, wrap chữ, đếm số thanh trên) + SDHeroes.Stage (bục + hero + thú TO, idle / chớp mắt / vẫy / vui).
 */
var SDHeroes = SDScreen.extend({
    build: function () {
        var self = this, U = SDHeroes.U, kind = this.o.kind === 'pets' ? 'pets' : 'heroes', M = SDHeroes.m15(kind), i;
        this.kind = kind;
        this.isPet = kind === 'pets';
        this.M = M;
        SDUi.need('ui2'); SDUi.need('items'); SDHeroes.needCards(); SDUi.need('stage'); SDUi.need('cmb'); SDUi.need('g1k'); SDUi.need('chk'); SDUi.need('thk');
        var L = this.L = new U.Lay2(this, M);
        this.rows = SDData.shown(this.isPet ? 'pet' : 'hero');      // lưới 4 x 2: 8 thẻ cũ tới khi anh duyệt lưới cuộn 15 thẻ (SDData.GRID15)
        var cur = this.isPet ? this.P.pet : this.P.hero;
        this.sel = this.o.sel && this._row(this.o.sel) ? this.o.sel : (cur && this._row(cur) ? cur : this.rows[0].id);
        // bộ chưa tải về máy (gói tải riêng, SDParts): mở màn xem bộ đang dùng / mặc định, thẻ bộ xin xem tải nền (xong thì chọn)
        var want = null;
        if (!SDParts.has(this.dk(), this.sel)) {
            want = this.sel;
            this.sel = cur && this._row(cur) && SDParts.has(this.dk(), cur) ? cur : SDParts.DEF[this.dk()];
        }
        // ---- khung trái + tấm tiêu đề (đỏ trơn, 2 vương miện, chữ trắng viền đỏ sẫm; PETS + chùm tia hai đầu)
        var pn = this.panel(L.X(M.panel[0]), L.Y(M.panel[1]), L.w(M.panel[2]), L.h(M.panel[3]), null, {});
        pn.plate = this._plate(pn);
        this.pn = pn;
        // ---- lưới thẻ
        this._grid();
        this.gs = null; this.gc = null;
        if (M.view) this._view();                      // lưới cuộn 15 thẻ (SDData.GRID15): khung nhìn cắt + kéo cuộn
        this.cards = [];
        for (i = 0; i < this.rows.length; i++) this.cards.push(this._card(i, this.rows[i]));
        if (!this.isPet) {               // ảnh thẻ hero cùng ih: lượt 2 dựng lại thẻ có ih lớn hơn nhỏ nhất
            this.ihMin = 0;
            for (i = 0; i < this.cards.length; i++) this.ihMin = this.ihMin ? Math.min(this.ihMin, this.cards[i].ih) : this.cards[i].ih;
            for (i = 0; i < this.cards.length; i++) if (this.cards[i].ih > this.ihMin + 0.01) this._fillCard(this.cards[i]);
        }
        if (this.gs) { this._gvBar(); this._gvShow(this.sel); }
        // ---- phải: bục kẹo kit9 (MẶT TRÊN đúng elip đo mockup M.face) + hero đứng theo TÂM CHÂN: HEROES giữa mặt bục, PETS lệch
        //      M.stand như mockup g2 (thú bay bên phải); chân + bục một khối (lệch dọc theo g, không theo giãn dọc). Thú giữ chỗ cũ
        //      (M.feet + petAt). Hero to bằng mockup khi nguồn đủ điểm ảnh — SDHeroes.stageH
        var tp = M.face, tx = L.XR(tp[0]), ty = L.Y(tp[1]);
        this.stage = new SDHeroes.Stage(this, this.body, { x: tx + L.s(M.stand), y: ty - L.s(M.feet[1] - tp[1]), h: SDHeroes.stageH(L, M.heroH),
            petH: L.s(M.petH), petAt: M.petAt, petX: L.XR(M.feet[0]), petY: L.Y(M.feet[1]), stand: true,
            ped: 'k9.ped', top: { x: tx, y: ty, w: L.s(tp[2]), h: L.s(tp[3]) }, z: 2 });
        // ---- biển tên (tên + "Lv.N" hai nhãn, cụm canh giữa biển)
        this.namePill = null;
        // ---- hộp kỹ năng (HEROES 3 hàng) / hàng năng lực (PETS)
        this.info = null;
        this.infoNodes = [];
        this.btnL = null; this.btnR = null;
        this.reopen = function (ctl) { return new SDHeroes(ctl, { kind: kind, sel: self.sel, onBack: self.o.onBack }); };
        this._select(this.sel, true);
        if (want) this._dl(want);
        var seq = [pn];
        for (i = 0; i < this.cards.length; i++) seq.push(this.cards[i].b.n);
        seq.push(this.namePill, this.info);
        this.reveal(seq, 0.06);
        this.stage.intro(0.3);
    },

    /** Cột thẻ: đúng mockup; màn hẹp (chữ giữ >= MIN_TXT) từ dài nhất trong tên không lọt thẻ thì thẻ rộng ra, khe giữa thẻ giữ như
     *  mockup, cả lưới canh giữa chỗ cũ (không quá lòng khung). */
    _grid: function () {
        var L = this.L, M = this.M, U = SDHeroes.U, i, j, need = 0;
        for (i = 0; i < this.rows.length; i++) {
            var nm = this.isPet ? SDHeroes.title(this.rows[i].name) : String(this.rows[i].name), ws = nm.split(' ');
            var sz = L.t(ws.length > 1 ? M.name2Sz : M.nameSz);
            // HEROES: dòng tên như _heroCard (3 từ "SOUR APPLE IMP" -> "SOUR APPLE" / "IMP") — đo cả dòng, không chỉ từng từ
            if (!this.isPet && ws.length > 2) ws = SDHeroes.nameLines(nm);
            for (j = 0; j < ws.length; j++) need = Math.max(need, U.textW(ws[j], sz));
        }
        // HEROES: tấm kem tên lùi vào lề mockup (plateIn) nhưng tên dài thì tấm nở ra tới lề 3 px mockup (_heroCard), chữ cách mép tấm >= 1,5 đv
        need += this.isPet ? L.w(2 * M.inset) + L.s(10) : Math.min(L.w(2 * M.plateIn[0]) + L.s(4), L.w(6) + 3);
        var cw0 = L.w(M.card[0]), stp = L.w((M.cols[3] - M.cols[0]) / 3), gap = stp - cw0;
        var room = (L.w(M.panel[2]) - 2 * L.w(M.gridIn) - 3 * gap) / 4;
        // 07/12 dàn tên mới ("TOFFEEBEARD", "COUNT / CHERRYFANG"): màn hẹp 4:3 chữ tối thiểu vẫn không lọt -> khe giữa thẻ co dần (tới
        // 0,45 khe mockup) trước khi chữ phải tràn; màn rộng giữ khe mockup
        this.nc = 4;
        if (need > room) {
            var gMin = gap * 0.45, g0 = gap;
            gap = Math.max(gMin, gap - (need - room) * 4 / 3);
            room = (L.w(M.panel[2]) - 2 * L.w(M.gridIn) - 3 * gap) / 4;
            // vẫn không lọt (4:3 + tên một từ dài): lưới cuộn 3 cột (chữ giữ >= 11 dp, không ép ngang)
            if (need > room + 0.01 && M.view) {
                this.nc = 3; gap = g0;
                room = (L.w(M.panel[2]) - 2 * L.w(M.gridIn) - 2 * gap) / 3;
            }
        }
        this.cw = Math.max(cw0, Math.min(need, room));
        this.colX = [];
        var cx = (L.X(M.cols[0]) + L.X(M.cols[3])) * 0.5, nc = this.nc;
        for (i = 0; i < nc; i++) this.colX.push(this.cw > cw0 || nc < 4 ? cx + (i - (nc - 1) / 2) * (this.cw + gap) : L.X(M.cols[i]));
    },

    /**
     * Khung nhìn lưới cuộn (lưới 15, mockup anh duyệt 03/12): ClippingNode khuôn DrawNode chữ nhật vẽ MỘT lần (như bảng tuần sảnh —
     * KHÔNG cc.ScrollView: bẫy JSB nuốt chạm) từ dưới tấm tiêu đề (M.view[0]) tới đáy lòng khung (M.view[1]); thẻ trong this.gc (dời
     * dọc = độ cuộn). Dải mờ đáy (M.view[2] .. đáy): lớp kem mờ dần phủ hàng thẻ đang khuất (dải LayerColor mảnh, alpha tăng dần),
     * cuộn hết thì tắt. Kéo đi qua listener duy nhất của màn (SDScreen: dragHit / dragDown / dragMove / dragUp).
     */
    _view: function () {
        var L = this.L, M = this.M, V = M.view, self = this, i;
        var gl = L.s(M.glow), x0 = this.colX[0] - this.cw * 0.5 - gl, x1 = this.colX[this.colX.length - 1] + this.cw * 0.5 + gl;
        var top = L.Y(V[0]), bot = L.Y(V[1]), fT = L.Y(V[2]);
        var clip, st = null;
        if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
            st = new cc.DrawNode();
            var wc = cc.color(255, 255, 255, 255);
            st.drawPoly([cc.p(x0, bot), cc.p(x1, bot), cc.p(x1, top), cc.p(x0, top)], wc, 0, wc);
            clip = new cc.ClippingNode(st);
        } else clip = new cc.Node();
        if (clip.setCascadeOpacityEnabled) clip.setCascadeOpacityEnabled(true);
        this.body.addChild(clip, 4);
        var gc = new cc.Node();
        if (gc.setCascadeOpacityEnabled) gc.setCascadeOpacityEnabled(true);
        clip.addChild(gc, 0);
        this.gv = clip; this.gvSt = st; this.gc = gc;
        // dải mờ: N lát ngang, lát dưới cùng đặc nhất (M.fade = [r, g, b, alpha đáy, số lát])
        var F = M.fade, n = F[4], fh = (fT - bot) / n;
        this.gvFade = new cc.Node();
        if (this.gvFade.setCascadeOpacityEnabled) this.gvFade.setCascadeOpacityEnabled(true);
        clip.addChild(this.gvFade, 20);
        for (i = 0; i < n; i++) {
            var a = Math.round(F[3] * Math.pow((n - i - 0.5) / n, 1.6));
            var lc = new cc.LayerColor(cc.color(F[0], F[1], F[2], a), x1 - x0, fh + 0.5);
            lc.setPosition(x0, bot + i * fh);
            this.gvFade.addChild(lc, 0);
        }
        var nR = Math.ceil(this.rows.length / (this.nc || 4)), r = nR - 1;
        var low = L.Y(M.rowsY[r]) - L.h(M.card[1 + r]) * 0.5 - gl;
        this.gs = { s: 0, v: 0, top: top, bot: bot, fT: fT, x0: x0, x1: x1, max: Math.max(0, bot + L.h(4) - low), drag: null };
        this._gvIn = function (pt) {
            var q = self.body.convertToNodeSpace(pt);
            return q.y <= self.gs.top && q.y >= self.gs.bot;
        };
    },

    /** Thanh cuộn kẹo (mockup): rãnh hồng nhạt 3 mảnh (đầu trên / dải giữa kéo dọc / đầu dưới) + con trượt sọc kẹo cỡ cố định. */
    _gvBar: function () {
        var L = this.L, M = this.M, T = M.track, x = L.X(T[0]), yT = L.Y(T[1]), yB = L.Y(T[2]), k = 1 / SDKit.PXU;
        var f = L.s(T[3]) / ((SDKit.piece('cmb_trackM').bx1 - SDKit.piece('cmb_trackM').bx0) * k), z = 6;
        var bar = new cc.Node();
        if (bar.setCascadeOpacityEnabled) bar.setCascadeOpacityEnabled(true);
        // con của khung trái (anh 09/12: "thanh kéo lúc mở GUI không zoom cùng bảng"): khung bung (reveal) thì thanh bung theo; node lệch
        // ngược tâm khung -> toạ độ trong thanh vẫn là toạ độ body (con trượt / vùng chạm giữ nguyên phép tính)
        if (this.pn) { bar.setPosition(-this.pn.getPositionX(), -this.pn.getPositionY()); this.pn.addChild(bar, 20); }
        else this.body.addChild(bar, z);
        var pT = SDKit.piece('cmb_trackT'), pB = SDKit.piece('cmb_trackB'), pM = SDKit.piece('cmb_trackM');
        var tT = SDArt.sprite('cmb.trackT'), tB = SDArt.sprite('cmb.trackB'), tM = SDArt.sprite('cmb.trackM');
        var hT = (pT.by1 - pT.by0) * k * f, hB = (pB.by1 - pB.by0) * k * f;
        tT.setAnchorPoint(0.5, (pT.h - pT.by1) / pT.h); tT.setScale(f * k); tT.setPosition(x, yT - hT); bar.addChild(tT, 1);
        tB.setAnchorPoint(0.5, (pB.h - pB.by0) / pB.h); tB.setScale(f * k); tB.setPosition(x, yB + hB); bar.addChild(tB, 1);
        // dải giữa: CẢ khung (lòng + 2 hàng dùn mép mỗi đầu, cùng màu) kéo đúng khoảng giữa hai đầu + 0,5 đv chui dưới mỗi đầu.
        // 07/12 (anh: "thanh kéo bị lỗi vẽ thừa và tràn ra ngoài"): trước phóng span / (lòng x k) — thiếu nhân k ở mẫu nên dải cao gấp
        // ~1 / k x khung / lòng = 3 lần khoảng, tràn qua mép trên / dưới khung
        var span = (yT - hT) - (yB + hB);
        tM.setScale(f * k, (span + 1) / pM.h); tM.setPosition(x, (yT - hT + yB + hB) * 0.5); bar.addChild(tM, 0);
        var th = SDArt.sprite('cmb.thumb'), pt = SDKit.piece('cmb_thumb'), tk = L.s(M.thumbW) / ((pt.bx1 - pt.bx0) * k);
        th.setScale(tk * k);
        bar.addChild(th, 2);
        this.gvBar = { node: bar, thumb: th, x: x, top: yT, bot: yB, th: (pt.by1 - pt.by0) * k * tk, parts: [tT, tM, tB] };
        bar.setVisible(this.gs.max > 0);
        this._gvSet(this.gs.s);
    },

    /** Độ cuộn s (0 = hàng 1 sát mép trên khung, tăng khi kéo lên): dời lưới, con trượt, dải mờ (cuộn hết -> tắt). */
    _gvSet: function (s) {
        var G = this.gs;
        G.s = s;
        this.gc.setPositionY(s);
        var B = this.gvBar;
        if (B) {
            var t = G.max > 0 ? Math.max(0, Math.min(1, s / G.max)) : 0;
            B.thumb.setPosition(B.x, B.top - B.th * 0.5 - (B.top - B.bot - B.th) * t);
        }
        var fo = G.max > 0 ? Math.max(0, Math.min(1, (G.max - s) / Math.max(1, G.fT - G.bot))) : 0;
        this.gvFade.setVisible(fo > 0.01);
        this.gvFade.setOpacity(Math.round(255 * fo));
    },

    /** Mở màn: thẻ đang chọn nằm trọn trong khung (trên dải mờ). */
    _gvShow: function (id) {
        var G = this.gs, L = this.L, M = this.M, i;
        for (i = 0; i < this.cards.length; i++) {
            var c = this.cards[i];
            if (c.row.id !== id) continue;
            var cy = L.Y(M.rowsY[c.r]), gl = L.s(M.glow), need = G.fT - (cy - c.ch * 0.5 - gl);
            var s = Math.max(0, Math.min(G.max, need));
            if (cy + s + c.ch * 0.5 + gl > G.top) s = Math.max(0, G.top - cy - c.ch * 0.5 - gl);
            this._gvSet(s);
        }
    },

    /** Chạm trúng THANH CUỘN (anh 09/12: "thanh kéo ở bảng nhân vật thêm action user có thể kéo trên thanh này, như thanh Windows"):
     *  dải dọc quanh rãnh, rộng >= 44 đv để dễ chạm. */
    _barHit: function (q) {
        var B = this.gvBar, G = this.gs;
        if (!B || !G || !(G.max > 0)) return false;
        return Math.abs(q.x - B.x) <= SDHeroes.BAR_HIT * 0.5 && q.y >= B.bot - 6 && q.y <= B.top + 6;
    },
    /** Con trượt tâm ở y (toạ độ body) -> độ cuộn s (0 .. max). */
    _barS: function (y) {
        var B = this.gvBar, G = this.gs, rng = Math.max(1, B.top - B.bot - B.th);
        return Math.max(0, Math.min(1, (B.top - B.th * 0.5 - y) / rng)) * G.max;
    },
    dragHit: function (pt) {
        var G = this.gs;
        if (!G || !(G.max > 0)) return false;
        var q = this.body.convertToNodeSpace(pt);
        if (this._barHit(q)) return true;
        return q.x >= G.x0 && q.x <= G.x1 && q.y >= G.bot && q.y <= G.top;
    },
    dragDown: function (pt) {
        var G = this.gs, q = this.body.convertToNodeSpace(pt), B = this.gvBar;
        G.v = 0;
        if (this._barHit(q)) {
            // trên con trượt: giữ chỗ nắm; chạm rãnh ngoài con trượt: con trượt nhảy tới tâm ngón tay (như Windows bấm giữa rãnh)
            var ty = B.thumb.getPositionY(), off = Math.abs(q.y - ty) <= B.th * 0.5 + 4 ? ty - q.y : 0;
            G.drag = { bar: true, off: off, moved: true, dt: 0, y: pt.y, y0: pt.y };
            if (!off) this._gvSet(this._barS(q.y));
            return;
        }
        G.drag = { y: pt.y, y0: pt.y, moved: false, dt: 0 };
    },
    /** Kéo: chưa quá ngưỡng DRAG đv thì chưa cuộn (chạm thẻ vẫn chọn); quá mép thì nặng tay. Trả true khi đã thành kéo. */
    dragMove: function (pt) {
        var G = this.gs, d = G.drag;
        if (!d) return false;
        if (d.bar) { this._gvSet(this._barS(this.body.convertToNodeSpace(pt).y + d.off)); return true; }
        var dy = pt.y - d.y;
        d.y = pt.y;
        if (!d.moved) {
            if (Math.abs(pt.y - d.y0) < SDLobby.DRAG * this.L.g) return false;
            d.moved = true;
            dy = pt.y - d.y0;
        }
        var s = G.s, O = SDLobby.OVER * this.L.g;
        if ((s < 0 && dy < 0) || (s > G.max && dy > 0)) dy *= 0.4;
        this._gvSet(Math.max(-O, Math.min(G.max + O, s + dy)));
        G.v = 0.6 * G.v + 0.4 * dy / Math.max(d.dt, 1 / 120);
        d.dt = 0;
        return true;
    },
    dragUp: function () {
        var G = this.gs, d = G.drag;
        G.drag = null;
        if (!d || !d.moved || d.bar || d.dt > 0.1) G.v = 0;
    },
    /** Mỗi khung khi không giữ tay: quá mép thì nảy về, không thì trôi quán tính (chậm dần) — như bảng tuần sảnh. */
    _gvStep: function (dt) {
        var G = this.gs, s = G.s;
        if (G.drag) { G.drag.dt += dt; return; }
        if (s < 0 || s > G.max) {
            var tg = s < 0 ? 0 : G.max;
            s += (tg - s) * Math.min(1, dt * 12);
            if (Math.abs(tg - s) < 0.5) s = tg;
            G.v = 0;
            this._gvSet(s);
            return;
        }
        if (Math.abs(G.v) < 6) { G.v = 0; return; }
        s += G.v * dt;
        G.v *= Math.pow(0.03, dt);
        var O = SDLobby.OVER * this.L.g;
        this._gvSet(Math.max(-O, Math.min(G.max + O, s)));
    },

    /** Cao hero trên bục: như mockup (SDHeroes.stageH) nhưng đỉnh hình (cả khung vẫy) không quá trần _ceil() (đáy hộp kỹ năng / thanh
     *  cấp thú - 6 px; bố cục anh 02/12: hộp ở trên, bục dưới). Hero thu thì thú (cỡ + chỗ cạnh vai) thu theo cùng tỉ lệ. Gọi SAU _detail. */
    _fitHero: function (hid, pid) {
        var L = this.L, M = this.M, H = SDParts.use(hid, pid, true).H, h = SDHeroes.stageH(L, M.heroH);
        // chừa 6 % cho nhún / phồng nảy (SDIdle trần o.ceil) — đỉnh hình đứng yên không sát đáy hộp
        var ceil = this._ceil(), room = (ceil - this.stage.o.y) * 0.94;
        // cân cỡ thân (03/12): MỌI hero cùng một h — h thu theo hero cao nhất dàn (sau hệ số SDSkins.szL, tai / sừng / mũ vượt) chứ không
        // riêng hero đang chọn, đổi hero thì thân giữ đúng cỡ nhau (hộp kỹ năng đổi cao theo chữ -> lấy trần của chính lần dựng này)
        var top = SDHeroes.topMax(h);
        if (top > room && top > 0) h *= room / top;
        this.stage.o.h = h;
        this.stage.o.ceil = ceil;
        this.stage.o.petH = L.s(M.petH) * Math.min(1, h / L.s(M.heroH));
    },

    /** Trần cụm bục (đv màn): đáy hộp thông tin (thanh cấp nằm trong hộp, 03/12) - 6 px mockup. */
    _ceil: function () {
        var L = this.L, b = this.info;
        if (!b) return this.area ? this.area.y1 : 1e9;
        return b.getPositionY() - b.sdH * 0.5 - L.s(6);
    },

    _row: function (id) {
        for (var i = 0; i < this.rows.length; i++) if (this.rows[i].id === id) return this.rows[i];   // chỉ hàng đang hiện ở lưới
        return null;
    },
    /** Loại gói SDParts của màn: 'hero' | 'pet'. */
    dk: function () { return this.isPet ? 'pet' : 'hero'; },
    _own: function (id) { return this.isPet ? this.P.pl[id] | 0 : this.P.hl[id] | 0; },
    _inUse: function (id) { return this.isPet ? this.P.pet === id : this.P.hero === id; },

    /** Tấm tiêu đề đỏ trơn (kit5) gắn trong khung: 2 vương miện + chữ trắng viền đỏ sẫm, PETS thêm chùm tia hai đầu. Node tâm tấm. */
    _plate: function (pn) {
        var L = this.L, M = this.M, U = SDHeroes.U, ox = pn.getPositionX(), oy = pn.getPositionY(), i;
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.setPosition(L.X(M.plate[0]) - ox, L.Y(M.plate[1]) - oy);
        pn.addChild(node, 5);
        // cao tấm theo giãn DỌC như khung (L.h): màn hẹp dọc giãn gy > g thì tấm vẫn đè / gắn mép khung đúng tỉ lệ mockup (03/12)
        var pw = L.s(M.plate[2]), ph = L.h(M.plate[3]);
        var pl = SDUi.hslice(node, 'plate2', pw, { h: ph, z: 0 });
        var nx = node.getPositionX() + ox, ny = node.getPositionY() + oy;
        node.deco = [];
        for (i = 0; i < 2; i++) {
            var cr = U.spr(node, 'k5.ic.crown', L.X(M.crown[i]) - nx, L.Y(M.crown[2]) - ny, { h: L.s(M.crown[3]) }, 2);
            // mockup g2 vẽ vương miện hẹp hơn g1 (51 x 41,5 / 66 x 44 px lõi vàng): cùng một hình kit5 -> M.crown[4] = rộng riêng
            if (M.crown[4]) cr.setScale(L.s(M.crown[4]) / SDUi.contentPx('k5.ic.crown').w, cr.sdK);
            node.deco.push(cr);
        }
        if (M.fan) {
            // PETS: 2 giọt vàng mỗi đầu tấm (mockup g2; tờ Codex kitR)
            for (i = 0; i < 2; i++) node.deco.push(U.spr(node, i ? 'k6.fx.dropsR' : 'k6.fx.dropsL', L.X(M.fan[i]) - nx, L.Y(M.fan[2]) - ny, { h: L.s(M.fan[3]) }, 1));
        }
        var lb = SDArt.label(this.isPet ? SDHeroes.T.pets : SDHeroes.T.heroes, L.t(M.titleSz), { edge: [105, 1, 10] });
        // 07/12: chữ giữa MẶT đỏ tấm (đo điểm ảnh art, SDUi.faceDy) — anh "title lệch / cao so với slot"
        SDUi.inkAt(lb, this.isPet ? SDHeroes.T.pets : SDHeroes.T.heroes, L.t(M.titleSz), 0, SDUi.faceDy('plate2', pl.sdH));
        node.addChild(lb, 3);
        node.lb = lb; node.plate = pl; node.sdW = pw; node.sdH = pl.sdH;
        return node;
    },

    /** Thẻ i (lưới 4 x 2): nút bọc (chạm = chọn) chứa khung độ hiếm + ảnh + tên + viên trạng thái. */
    _card: function (i, row) {
        var self = this, L = this.L, M = this.M, nc = this.nc || 4, r = Math.floor(i / nc);
        var cw = this.cw, ch = L.h(M.card[1 + r]);
        var b = SDUi.btn(this, this.gc || this.body, null, this.colX[i % nc], L.Y(M.rowsY[r]), { w: cw, h: ch, z: 4 }, function () {
            self._select(row.id);
        });
        if (this.gs) b.clip = this._gvIn;           // lưới cuộn: phần thẻ ngoài khung nhìn (bị cắt) không nhận chạm
        var c = { b: b, row: row, cw: cw, ch: ch, i: i, r: r };
        this._fillCard(c);
        return c;
    },

    /**
     * Số đo viền focus thẻ c (đv): o = phần ngoài mép thẻ (<= nửa khe nhỏ nhất tới thẻ kề - 0,25: viền không lấn thẻ bên), t = phần
     * trong (khung thẻ thu vào; <= lề nội dung thẻ - 1 px mockup để tấm tên / ô trong không đè dải). Dải đều 4 cạnh = o + t.
     */
    _focusDims: function (c) {
        var L = this.L, M = this.M, cw = c.cw, X = this.colX, col = c.i % (this.nc || 4), gx = 99;
        // khe tới cột kề hai bên (PETS mockup g2: cột cách không đều, cột 3 - 4 sát nhau)
        if (col > 0) gx = Math.min(gx, Math.abs(X[col] - X[col - 1]) - cw);
        if (col < X.length - 1) gx = Math.min(gx, Math.abs(X[col + 1] - X[col]) - cw);
        var gy = Math.abs(L.Y(M.rowsY[0]) - L.Y(M.rowsY[1])) - (L.h(M.card[1]) + L.h(M.card[2])) * 0.5;
        var o = Math.max(0, Math.min(gx, gy) * 0.5 - 0.25);
        var t = Math.max(0, Math.min(L.s(M.glow) - o, L.w((this.isPet ? M.inset : M.plateIn[0]) - 1)));
        return { o: o, t: t };
    },

    /** Dựng nội dung thẻ theo trạng thái hiện tại (có / đang dùng / mua được / khoá cấp). */
    _fillCard: function (c) {
        var L = this.L, M = this.M, U = SDHeroes.U, P = this.P, row = c.row, cw = c.cw, ch = c.ch;
        var n = c.b.n;
        if (c.body) c.body.removeFromParent(true);
        var body = new cc.Node();
        if (body.setCascadeOpacityEnabled) body.setCascadeOpacityEnabled(true);
        n.addChild(body, 1);
        c.body = body;
        var rar = SDUi.rarOf(row), own = this._own(row.id), use = this._inUse(row.id), lvOk = SDMeta.canLv(P, row);
        c.glow = null;
        var sel = row.id === this.sel, tier = row.tier || SDHeroes.TAG[rar] || 'C';
        if (sel) {
            // viền CHỌN (anh 09/12: "border vàng khi chọn thẻ chưa khớp thẻ, vẽ lại cho rõ và đẹp"): art Codex cùng dáng thẻ (th_ring) —
            // vạch vàng sáng nằm ĐÚNG mép ngoài khung thẻ (cùng bán kính góc), quầng vàng toả ra ngoài (phủ nhẹ mép thẻ kề: thẻ chọn ở
            // trên), thở nhẹ 225 <-> 255; thẻ nảy nhẹ khi vừa chạm chọn
            var glow = SDHeroes.focus(body, cw, ch, L.g);
            var FO = SDHeroes.FOCUS.op;
            glow.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.8, FO[0]).easing(cc.easeSineInOut()), cc.fadeTo(0.8, FO[1]).easing(cc.easeSineInOut()))));
            c.glow = glow;
            if (this._bounce === row.id) {          // vừa chạm chọn: thẻ nảy nhẹ
                this._bounce = null;
                body.setScale(0.94);
                body.runAction(cc.scaleTo(0.24, 1).easing(cc.easeBackOut()));
            }
        }
        c.b.n.setLocalZOrder(sel ? 5 : 4);
        // THẺ THEO HẠNG (anh 09/12 chọn phương án 3): khung + nền theo HẠNG D..S (trước theo độ hiếm 4 bậc -> C / B trùng màu), A / S
        // thêm vệt sáng lướt, S thêm quầng vàng + sao lấp lánh
        c.card = SDHeroes.tierCard(body, tier, cw, ch, L.g);
        c.card.sdIn = 0;
        c.tier = tier;
        // huy hiệu hạng góc trên thẻ (anh 02/12: ngoài màu thẻ thêm S / A / B / C / D cho dễ phân biệt) — góc + lề M.tagAt (px mockup
        // từ mép thẻ; x âm = góc TRÁI), cao SDHeroes.tagH (chữ trong hình không nhỏ hơn chữ hoa cỡ MIN_TXT)
        var tl = tier, th = SDHeroes.tagH(L, M), tw = th * SDHeroes.tagAspect(tl), ta = M.tagAt;
        c.tag = SDHeroes.tagSprite(body, tl, (ta[0] < 0 ? -1 : 1) * (cw * 0.5 - L.s(Math.abs(ta[0])) - tw * 0.5), ch * 0.5 - L.s(ta[1]) - th * 0.5, th, 7);
        c.tagL = tl;
        // tim combo góc thẻ: BỎ (anh 09/12: "trái tim nửa xám nửa trắng thừa, bỏ đi, chỉ hiện ở info phía trên nhân vật")
        c.heart = null;
        var hk = SDHeroes.CARD_HEART && M.heart ? SDHeroes.cmbOf(this.isPet, row.id) : null;
        if (hk) {
            var hw = L.s(M.heart[2]), hkey = SDMeta.comboKnown(P, hk.hid) ? 'cmb.heart' : 'cmb.half', hc = SDUi.contentPx(hkey);
            c.heart = U.spr(body, hkey, cw * 0.5 - L.w(M.heart[0]) - hw * 0.5, ch * 0.5 - L.h(M.heart[1]) - hw * hc.h / hc.w * 0.5, { w: hw }, 7);
            c.heartKey = hkey;
        }
        var Y = function (py) { return ch * 0.5 - L.h(py); };          // px từ mép trên thẻ (mockup) -> đv tâm thẻ
        if (this.isPet) this._petCard(c, body, own, use, lvOk, Y);
        else this._heroCard(c, body, own, use, lvOk, Y);
        c.dlRing = null; c.dlLb = null; c.dlBadge = null; c.dlRetry = null; c.dlPill = null;
        if (c.dl && c.dl.ph) this._dlCard(c);
    },

    /**
     * Thẻ bộ CHƯA tải về máy (gói tải riêng SDParts) — ghép mockup anh duyệt runner-work/kit10/mock_dl.png (số đo z_ring / z_badge:
     * vòng ngoài 147 px trên thẻ 198 px = 0,74 bề ngang, từ mép trên thẻ + 30 px tới mép trên tấm tên - 3 px; huy hiệu 0,81 vòng, icon
     * thử lại 0,39 vòng chạm đáy vòng; chữ "45%" chữ hoa 33 px = 0,31 vòng): ảnh nhân vật tối + nhạt, ẩn ổ khoá / viên cũ.
     *   'load': vòng tiến độ kẹo (SDHeroes.ring: rãnh kem viền nâu + ruột hồng đỏ ProgressTimer RADIAL chiều kim đồng hồ + đầu tròn) +
     *           "n%" chữ trắng viền đỏ sẫm giữa vòng + viên đáy "LOADING..." (chữ nâu đỏ);
     *   'net' / 'fail': huy hiệu kem wifi gạch đỏ + icon thử lại + viên đáy "NO INTERNET" chữ đỏ (chạm lại thẻ = thử lại: _select -> _dl).
     */
    _dlCard: function (c) {
        var L = this.L, U = SDHeroes.U, T = SDHeroes.T, body = c.body, ph = c.dl.ph, R = SDHeroes.DL;
        if (c.img) { c.img.setColor(cc.color(R.dim[0], R.dim[1], R.dim[2])); c.img.setOpacity(R.dim[3]); }
        if (c.lock) c.lock.setVisible(false);
        if (c.pill) c.pill.setVisible(false);
        if (c.lvPill) c.lvPill.setVisible(false);
        var top = c.ch * 0.5 - L.h(R.top), bot = c.areaB + L.h(R.bot), D = Math.min(c.cw * R.w, top - bot), cy = (top + bot) * 0.5;
        c.dlD = D; c.dlY = cy; c.dlAvail = top - bot;      // lưới 15 (thẻ thú thấp): vòng lấy hết chiều cao trống trên viên tên
        if (ph === 'load') {
            c.dlRing = SDHeroes.ring(body, D, 6);
            c.dlRing.node.setPosition(0, cy);
            c.dlShown = c.dl.pct;
            c.dlRing.setPct(c.dl.pct);
            var sz = Math.max(SDLobby.MIN_TXT, D * R.pct);
            c.dlLb = U.lab(body, c.dl.pct + '%', sz, 0, cy + sz * 0.01, { color: [255, 255, 255], edge: R.edge }, 7);
        } else {
            c.dlBadge = U.spr(body, 'k10.noNet', 0, cy + D * R.badgeDy, { h: D * R.badge }, 6);
            c.dlRetry = U.spr(body, 'k10.retry', 0, cy - D * 0.5 + D * R.retry * 0.5, { h: D * R.retry }, 7);
        }
        // viên đáy: cùng chỗ / cỡ viên trạng thái của thẻ (c.pv = [tâm y, rộng, cao, cỡ chữ])
        var pv = c.pv, txt = ph === 'load' ? T.loading : T.noNet;
        var pl = SDUi.hslice(body, 'pillSoft', pv[1], { h: pv[2], z: 5 });
        pl.setPosition(0, pv[0]);
        pl.lb = U.lab(pl, txt, pv[3], 0, pl.sdH * 0.04, ph === 'load' ? {} : { color: R.red, plain: true }, 4);
        SDArt.fit(pl.lb, pv[1] - pl.sdH * 0.7);
        c.dlPill = pl;
    },

    /** Thẻ HEROES (mockup g1): ảnh neo chân, tấm kem tên, tên 1 / 2 dòng canh giữa, viên đáy, ổ khoá kem trên tấm tên. */
    _heroCard: function (c, body, own, use, lvOk, Y) {
        var L = this.L, M = this.M, U = SDHeroes.U, T = SDHeroes.T, row = c.row, cw = c.cw, ch = c.ch, ci = M.cin[c.r], i;
        // chữ: 2 từ trở lên = 2 dòng (mockup "MINT / RUNNER"), 1 từ = 1 dòng cỡ to hơn; cỡ chữ giữ >= MIN_TXT -> dồn lên trên viên
        var lines = SDHeroes.nameLines(row.name), two = lines.length > 1;
        var nsz = L.t(two ? M.name2Sz : M.nameSz), psz = L.t(M.pillSz);
        var pw = Math.min(cw - L.w(2 * M.plateIn[0]) - 2, L.w(M.pill[0])), ph = Math.max(L.h(M.pill[1]), psz * 1.42);
        var pyC = Math.max(Y(ci.pill), -ch * 0.5 + ph * 0.5 + L.h(1));       // tâm viên (viên cao lên vì chữ tối thiểu: không lọt đáy thẻ)
        var pitch = Math.max(L.h(ci.n2[1] - ci.n2[0]), nsz * 0.95), cap = nsz * 0.36;
        var ys = two ? [Y(ci.n2[0]), Y(ci.n2[1])] : [Y(ci.n1)];
        var lowest = pyC + ph * 0.5 + cap + L.h(3);                      // dòng chữ cuối không chạm viên
        if (ys[ys.length - 1] < lowest) { var d = lowest - ys[ys.length - 1]; for (i = 0; i < ys.length; i++) ys[i] += d; }
        if (two && ys[0] - ys[1] < pitch) ys[0] = ys[1] + pitch;
        // anh 02/12 ("tên nv đè lên mép trên, cần cho lọt vào trong như mockup"): mép trên tấm kem cao hơn đỉnh chữ hoa dòng đầu
        // >= lề mockup (g1: 7 px từ mép ngoài tấm tới đỉnh chữ = 0,44 chữ hoa) — chữ tối thiểu to hơn mockup thì lề theo cỡ chữ
        var plTop = Math.max(Y(ci.plate), ys[0] + cap + SDHeroes.nameGap(L, M, nsz));
        // tấm kem tên (trên ảnh: hàng 2 mockup che chân hero)
        var lw = 0;
        for (i = 0; i < lines.length; i++) lw = Math.max(lw, U.textW(lines[i], nsz));
        var pin = Math.max(L.w(3), Math.min(L.w(M.plateIn[0]), (cw - lw - 3) * 0.5));      // tên dài: tấm kem nở ra (lề >= 3 px mockup)
        var plH = plTop - (-ch * 0.5 + L.h(M.plateIn[1])), plW = cw - 2 * pin;
        c.plate = U.plain9(body, 'k5.plate.cream', plW, plH, { z: 3, cap: 24, k: L.g });
        c.plate.setPosition(0, plTop - plH * 0.5);
        // ảnh dáng thật: neo chân (mockup: chân hàng 1 ngang mép tấm tên, hàng 2 khuất sau tấm), không vượt mép trên thẻ
        var feet = Y(M.imgFeet), top = ch * 0.5 - L.h(M.imgTop), ih = Math.min(L.s(M.imgH), top - feet);
        if (plTop > Y(ci.plate) + 0.5) { feet = Math.max(feet, plTop - L.h(Math.max(0, M.imgFeet - ci.plate))); ih = Math.min(ih, top - feet); }
        // cân cỡ thân (03/12): ảnh = ih x hệ số hero / hệ số lớn nhất dàn -> thân mọi thẻ cùng cỡ, hero cao nhất vừa khít chỗ cũ
        // + mọi thẻ cùng ih (nhỏ nhất lưới, this.ihMin — tên 2 dòng hạ tấm kem làm ảnh thẻ đó thấp hơn): thân thẻ chỉ lệch theo hệ số
        c.ih = ih;
        if (this.ihMin) ih = Math.min(ih, this.ihMin);
        var key = 'card_' + row.id, img = SDHeroes.cardSprite(key, ih / SDHeroes.szMax(), null);
        img.setPosition(L.w(M.imgX), feet);
        body.addChild(img, 2);
        if (!own && !lvOk) img.setColor(cc.color(190, 190, 200));
        c.img = img;
        c.lockKey = 'k5.ic.lock';
        c.lock = own ? null : U.spr(body, c.lockKey, L.w(M.lock[0]), Math.max(Y(ci.lock), plTop + L.s(M.lock[1]) * 0.5 - L.s(6)), { h: L.s(M.lock[1]) }, 6);
        c.names = [];
        for (i = 0; i < lines.length; i++) c.names.push(U.lab(body, lines[i], nsz, 0, ys[i] + nsz * 0.01, {}, 5));
        // viên đáy: IN USE vàng / Lv.N kem / khoá cấp / giá (xu / ngọc + số)
        c.pill = null;
        var fitW = function (base, txt, pad) { return Math.min(cw - L.w(6), Math.max(base, U.textW(txt, psz) + pad)); };
        if (own && use) c.pill = U.tagPill(body, T.inUse, fitW(pw, T.inUse, ph * 0.8), ph, 'yellow', L.t(M.useSz));
        else if (own) c.pill = U.tagPill(body, SDText.T.lv + own, fitW(pw * 0.6, SDText.T.lv + own, ph * 0.8), ph, 'soft', psz);
        else if (!lvOk) c.pill = U.iconPill(body, 'soft', 'k5.ic.lock', T.lvShort + row.lv, pw, ph, psz, M, L);
        else {
            var pv = row.price.g || row.price.c;
            c.pill = U.iconPill(body, 'soft', row.price.g ? 'ui.gem' : 'ui.coin', SDText.num(pv), pw, ph, psz, M, L);
        }
        if (c.pill) c.pill.setPosition(0, pyC);
        c.areaB = plTop; c.pv = [pyC, pw, ph, psz];
    },

    /** Thẻ PETS (mockup g2): lòng kem, ảnh giữa thân, tên kiểu "Cupcake Bee", viên Lv.N + EQUIPPED / SELECTED / giá vàng. */
    _petCard: function (c, body, own, use, lvOk, Y) {
        var L = this.L, M = this.M, U = SDHeroes.U, T = SDHeroes.T, row = c.row, cw = c.cw, ch = c.ch, B = M.pin[c.r], i;
        var inW = cw - L.w(2 * M.inset), inH = ch - L.h(2 * M.inset);
        c.plate = U.plain9(body, 'k5.plate.cream', inW, inH, { z: 1, cap: 24, k: L.g });
        var name = SDHeroes.title(row.name), sz1 = L.t(M.nameSz), sz2 = L.t(M.name2Sz), room = inW - L.w(10);
        var lines = U.textW(name, sz1) <= room ? [name] : U.wrap(name, sz2, room, 2);
        var nsz = lines.length > 1 ? sz2 : sz1, cap = nsz * 0.36;
        var selTag = own && !use && row.id === this.sel, bottom = !own || use || selTag;
        var psz = L.t(M.pillSz), ph = Math.max(L.h(M.pill[1]), psz * 1.42), bph = Math.max(L.h(M.price[1]), L.t(M.priceSz) * 1.3);
        var yB = Y(B), yLv = Y(B - M.lvUp);
        if (yLv - ph * 0.5 < yB + (bottom ? (own ? ph : bph) * 0.5 : 0) + L.h(3)) yLv = yB + (own ? ph : bph) * 0.5 + ph * 0.5 + L.h(3);
        var up = own ? (lines.length > 1 ? M.name2OwnUp : [M.nameOwnUp]) : (lines.length > 1 ? M.name2Up : [M.nameUp]);
        var ys = [];
        for (i = 0; i < lines.length; i++) ys.push(Y(B - up[i]));
        // chữ giữ >= MIN_TXT: dòng cuối không chạm viên ngay dưới, cách dòng đủ
        var below = own ? yLv + ph * 0.5 : yB + bph * 0.5, lowest = below + cap + L.h(4);
        if (ys[ys.length - 1] < lowest) { var d = lowest - ys[ys.length - 1]; for (i = 0; i < ys.length; i++) ys[i] += d; }
        if (lines.length > 1 && ys[0] - ys[1] < nsz * 0.95) ys[0] = ys[1] + nsz * 0.95;
        // ảnh giữa thân (cao THÂN chuẩn -> thú to / nhỏ đúng tỉ lệ thật), không chạm dòng tên trên cùng / mép trên thẻ
        var key = 'pcard_' + row.id, ga = (GC.a && GC.a[key]) || [0.5, 0.5, 100, 100];
        var img = SDHeroes.cardSprite(key, L.s(M.imgH), row.id);
        var room2 = (ch * 0.5 - L.h(M.inset + 4)) - (ys[0] + cap + L.h(4));
        if (ga[3] * img.getScale() > Math.min(L.s(M.imgMax), room2)) img.setScale(Math.min(L.s(M.imgMax), room2) / ga[3]);
        var cy = Math.min(Y(M.imgY), ch * 0.5 - L.h(M.inset + 4) - ga[3] * img.getScale() * (1 - ga[1]));
        cy = Math.max(cy, ys[0] + cap + L.h(4) + ga[3] * img.getScale() * ga[1]);
        img.setPosition(0, cy);
        body.addChild(img, 2);
        if (!own && !lvOk) img.setColor(cc.color(190, 190, 200));
        c.img = img;
        c.lockKey = 'ui.lock';
        c.lock = own ? null : U.spr(body, c.lockKey, L.w(M.lock[0]), cy - L.s(M.lock[1]), { h: L.s(M.lock[2]) }, 6);
        c.names = [];
        for (i = 0; i < lines.length; i++) c.names.push(U.lab(body, lines[i], nsz, 0, ys[i] + nsz * 0.01, {}, 5));
        // viên: Lv.N kem (thú có) + EQUIPPED / SELECTED vàng; chưa có: giá vàng (xu / ngọc + số) hoặc khoá cấp
        var fitW = function (base, txt, sz, pad) { return Math.min(cw - L.w(6), Math.max(base, U.textW(txt, sz) + pad)); };
        c.pill = null; c.lvPill = null;
        if (own) {
            var lt = SDText.T.lv + own, lsz = L.t(M.lvSz);
            c.lvPill = U.tagPill(body, lt, fitW(L.w(M.pillLv[0]), lt, lsz, ph * 0.9), ph, 'soft', lsz);
            c.lvPill.setPosition(0, yLv);
            if (use || selTag) {
                var ut = selTag ? T.selected : T.equipped;
                c.pill = U.tagPill(body, ut, fitW(L.w(M.pill[0]), ut, psz, ph * 0.9), ph, 'yellow', psz);
            }
        } else if (!lvOk) c.pill = U.iconPill(body, 'yellow', 'ui.lock', T.lvShort + row.lv, L.w(M.price[0]), bph, L.t(M.priceSz), M, L);
        else {
            var pv = row.price.g || row.price.c;
            c.pill = U.iconPill(body, 'yellow', row.price.g ? 'ui.gem' : 'ui.coin', SDText.num(pv), L.w(M.price[0]), bph, L.t(M.priceSz), M, L);
        }
        if (c.pill) c.pill.setPosition(0, yB);
        c.areaB = ys[0] + cap + L.h(4); c.pv = [yB, L.w(M.pill[0]), ph, psz];
    },

    /** Chọn món id: viền sáng thẻ, đổi hero / thú trên bục, biển tên, hộp kỹ năng, 2 nút. */
    _select: function (id, first) {
        // bộ chưa tải về máy: thẻ hiện vòng tiến độ, tải nền; xong (màn còn, chưa chọn thẻ khác) thì chọn. Mất mạng: thẻ báo cần mạng,
        // giữ bộ đang xem (anh duyệt sơ đồ 02/12)
        if (!this._row(id)) return;                                    // hero / thú không có thẻ ở lưới (mới, lưới 15 chưa duyệt)
        if (!first && !SDParts.has(this.dk(), id)) { this._dl(id); return; }
        if (!first) this.pend = null;
        var i, prev = this.sel;
        this.sel = id;
        this._bounce = first || id === prev ? null : id;
        for (i = 0; i < this.cards.length; i++) {
            var c = this.cards[i];
            if (first || c.row.id === id || c.row.id === prev) this._fillCard(c);
        }
        var P = this.P;
        this._detail();
        if (this.isPet) { this._fitHero(P.hero, id); this.stage.set(P.hero, id); }
        else { this._fitHero(id, P.pet); this.stage.set(id, P.pet); }
        // 09/12: đổi món xem -> phồng nảy + hiệu ứng chọn (vòng phép, chớp sao, tia, kẹo bung; màu độ hiếm)
        if (!first) { this.stage.cheer(this.isPet ? 'pet' : 'hero', true); SDHeroes.selFx(this.stage, 'pick', SDUi.rarOf(this._row(id)), this.isPet ? 'pet' : 'hero'); }
    },

    /** Chạm trên bục (anh 09/12: "ở GUI pet click vào nhân vật thì hiện GUI nhân vật, tương tự click pet trong GUI nhân vật thì hiện
     *  pet"): HEROES chạm thú -> PETS (chọn thú đang đeo), PETS chạm hero -> HEROES (chọn hero đang dùng); BACK của màn mới giữ đích
     *  BACK cũ. Chạm món chính của màn: nhún / lộn vui. */
    onTap: function (pt) {
        var st = this.stage, self = this;
        if (!st || !st.skin || this._goKind) return;
        var q = st.node.convertToNodeSpace(pt), pad = 6;
        var inB = function (sp) {                       // hộp khung (cỡ khung x tỉ lệ, theo neo) trong toạ độ node bục
            if (!sp || !sp.isVisible()) return false;
            var cs = sp.getContentSize(), ap = sp.getAnchorPoint(), sx = Math.abs(sp.getScaleX()), sy = Math.abs(sp.getScaleY());
            var x0 = sp.getPositionX() - ap.x * cs.width * sx, y0 = sp.getPositionY() - ap.y * cs.height * sy;
            return q.x >= x0 - pad && q.x <= x0 + cs.width * sx + pad && q.y >= y0 - pad && q.y <= y0 + cs.height * sy + pad;
        };
        var onPet = st.petOn() && inB(st.pet), onHero = inB(st.hero), go = null;
        if (this.isPet ? onHero && !onPet : onPet) go = this.isPet ? 'heroes' : 'pets';
        if (!go) {
            if (onHero || onPet) { st.cheer(onPet ? 'pet' : 'hero'); SDSound.play('candy'); }
            return;
        }
        st.cheer(this.isPet ? 'hero' : 'pet');
        SDSound.play('candy');
        this._goKind = true;
        var ctl = this.ctl, ob = this.o.onBack, sel = this.isPet ? this.P.hero : this.P.pet;
        this.runAction(cc.sequence(cc.delayTime(0.22), cc.callFunc(function () {
            if (self.pops.length) { self._goKind = false; return; }
            ctl._swap(function () { return new SDHeroes(ctl, { kind: go, sel: sel, onBack: ob }); }, go);
        })));
    },

    /** Món chính của màn trên bục: HEROES = hero, PETS = thú (không thú -> hero). */
    _star: function () { return this.isPet && this.stage.petOn() ? this.stage.pet : this.stage.hero; },

    /** Tải nền gói của bộ id (SDParts.fetch); thẻ theo dõi tiến độ qua _dlEv. Chạm lại thẻ đang tải: không làm gì thêm. */
    _dl: function (id) {
        var self = this;
        this.pend = id;
        if (!this._dlFn) this._dlFn = function (st) { self._dlEv(st); };
        SDParts.fetch(this.dk(), id, this._dlFn);
    },

    /** Tiến độ / kết quả tải (có thể tới sau khi màn đã rời: _gone). */
    _dlEv: function (st) {
        if (this._gone || st.kind !== this.dk()) return;
        var c = null, i;
        for (i = 0; i < this.cards.length; i++) if (this.cards[i].row.id === st.id) c = this.cards[i];
        if (!c) return;
        var was = c.dl ? c.dl.ph : '';
        c.dl = { ph: st.busy ? 'load' : (st.ok ? '' : (st.err === 'offline' ? 'net' : 'fail')), pct: SDParts.pct(st) };
        this._dlMark(c, was);
        if (st.busy) return;
        if (st.ok) {
            c.dl = null;
            if (this.pend === st.id) this._select(st.id);
            else this._fillCard(c);
        } else if (this.pend === st.id) {
            this.pend = null;
            // mockup kit10: lời báo là viên kem chữ nâu đỏ ngay trên mép trên thẻ (không phải chữ bay)
            SDHeroes.U.tip(this, st.err === 'offline' ? (this.isPet ? SDHeroes.T.netPet : SDHeroes.T.netHero) : SDHeroes.T.dlFail, c.b.n, c.ch * 0.5);
        }
    },

    /** Vẽ trạng thái tải lên thẻ c (c.dl.ph: 'load' + pct / 'net' / 'fail'); was = pha trước. */
    _dlMark: function (c, was) {
        if (!c.dl || c.dl.ph !== was) this._fillCard(c);
    },

    /** Vòng tải trên thẻ chạy mượt tới % mới (nhịp tiến độ tới từng cục), chữ "n%" theo vòng. */
    _dlStep: function (dt) {
        for (var i = 0; i < this.cards.length; i++) {
            var c = this.cards[i];
            if (!c.dlRing || !c.dl) continue;
            var to = c.dl.pct, v = c.dlShown + (to - c.dlShown) * Math.min(1, dt * 8);
            if (Math.abs(to - v) < 0.3) v = to;
            if (v === c.dlShown) continue;
            c.dlShown = v;
            c.dlRing.setPct(v);
            var t = Math.round(v) + '%';
            if (c.dlT !== t) { c.dlT = t; c.dlLb.setText(t); }
        }
    },

    /** Biển tên "TÊN   Lv.N": hai nhãn, cụm canh giữa biển; biển dài ra theo chữ (không lấn khung trái / mép màn), tối đa thu chữ. */
    _nameTag: function (row, lv) {
        var L = this.L, M = this.M, U = SDHeroes.U, x = L.XR(M.name[0]), y = L.Y(M.name[1]), h = L.s(M.name[3]);
        var sz = L.t(M.tagSz), nm = row.name, lt = SDText.T.lv + lv, gap = L.s(M.tagGap);
        var need = U.textW(nm, sz) + gap + U.textW(lt, sz) + h * 1.1;
        var room = 2 * Math.min(x - (this.pn.getPositionX() + this.pn.sdW * 0.5) - L.s(8), this.W - this.S - L.s(4) - x);
        var w = Math.max(L.s(M.name[2]), Math.min(need, room));
        if (this.namePill) this.namePill.removeFromParent(true);
        var p = SDUi.hslice(this.body, this.isPet ? 'namePlate' : 'namePill2', w, { h: h, z: 4 });
        p.setPosition(x, y);
        var a = U.lab(p, nm, sz, 0, 0, {}, 3), b = U.lab(p, lt, sz, 0, 0, {}, 3);
        var k = Math.min(1, (w - h * 1.1) / (a.textW() + gap + b.textW()));
        k = Math.max(k, SDLobby.MIN_TXT / sz);
        a.setScale(k); b.setScale(k);
        var tw = (a.textW() + b.textW()) * k + gap, x0 = -tw * 0.5, ty = L.h(M.tagY) + sz * 0.01;
        a.setPosition(x0 + a.textW() * k * 0.5, ty);
        b.setPosition(x0 + a.textW() * k + gap + b.textW() * k * 0.5, ty);
        p.nameLb = a; p.lvLb = b;
        this.namePill = p;
        this.nameLb = a;
    },

    /** Biển tên + hộp kỹ năng + 2 nút theo món đang chọn. */
    _detail: function () {
        var self = this, L = this.L, M = this.M, U = SDHeroes.U, T = SDHeroes.T, P = this.P, row = this._row(this.sel), i;
        var own = this._own(row.id), lv = own || 1, use = this._inUse(row.id), lvOk = SDMeta.canLv(P, row);
        this._nameTag(row, lv);
        for (i = 0; i < this.infoNodes.length; i++) this.infoNodes[i].removeFromParent(true);
        this.infoNodes = [];
        this.lvBar = null; this.lvCount = null; this.petBar = null; this.petBarLb = null;
        var add = function (n) { self.infoNodes.push(n); return n; };
        // anh 03/12 ("nhân vật ở bệ cho to hơn ... tìm cách diễn đạt thông tin bảng phía trên để có chỗ cho nhân vật"): hộp thông tin
        // GỌN 2 hàng, chung HEROES / PETS (M.ib, px mockup):
        //   hàng 1: icon (HEROES ô sao kit6 / PETS icon năng lực) + "Tên - hiệu ứng" (giữ chỗ 2 dòng; màn hẹp chữ tối thiểu: tới 3)
        //   hàng 2: icon tia + thanh cấp mảnh "n / 10" (HEROES ruột xanh, PETS sọc xanh g2) — thanh nằm TRONG hộp; HEROES: chữ cấp
        //           sau "Lv.4: ..." bên phải thanh (thay hàng NEXT cũ), dài thì thanh ngắn lại tới barMin rồi chữ xuống 2 dòng.
        // Bỏ cột nhãn SKILL / LEVEL / NEXT + vạch ngăn (icon đã nói nghĩa) -> hộp thấp 103 -> ~64 đv, hero đứng đủ cỡ mockup.
        var I = M.ib, X = function (px) { return L.w(px - M.info[0]); };
        var cur = SDHeroes.text(row, lv), nxt = lv < SDData.LV_MAX ? SDHeroes.text(row, lv + 1) : null;
        var txt = this.isPet ? cur.title + ' - ' + cur.eff.charAt(0).toLowerCase() + cur.eff.substring(1) : cur.full;
        var vsz = L.t(I.sz), pitch = vsz * 1.06, tx = X(I.txtX), vw = X(I.txtR) - tx, tileH = L.s(I.tile);
        var l1 = U.wrap(txt, vsz, vw, 3), h1 = Math.max(tileH, Math.max(2, l1.length) * pitch), vw1 = vw;      // hàng 1 giữ cả bề ngang (bóng chỉ choán hàng 2 + 3)
        var bh2 = L.s(I.barH), bsz = L.t(I.barSz), nsz = L.t(I.nSz), nTxt = null, nl = [], bw = vw, gapN = L.w(I.nGap);
        if (!this.isPet) {
            nTxt = nxt ? SDText.T.lv + (lv + 1) + ': ' + nxt.next : T.maxLv;
            bw = vw - gapN - U.textW(nTxt, nsz);
            if (bw < L.w(I.barMin)) { bw = L.w(I.barMin); nl = U.wrap(nTxt, nsz, vw - bw - gapN + 0.5, 2); } else nl = [nTxt];
        }
        var h2 = Math.max(tileH, bh2, nl.length * nsz * 1.06), pad = L.h(I.pad), bh = 2 * pad + h1 + L.h(I.gap) + h2;
        // hàng 3 (lưới 15, mockup anh duyệt 03/12): combo ẩn — chưa tìm ra: nửa tim xám + "Secret partner: ???" + BÓNG TỐI bạn cặp
        // bên phải (choán hàng 2 + 3, thanh cấp ngắn lại); đã tìm ra: tim hồng + hình bạn cặp + "Partner: TÊN - Tên Combo"
        var cm = I.cmb ? SDHeroes.cmbOf(this.isPet, row.id) : null, h3 = 0, sil = null, silW = 0;
        if (cm) {
            cm.known = SDMeta.comboKnown(P, cm.hid);
            var vw3 = vw;
            if (!cm.known) {
                silW = L.s(I.silW);
                vw3 = vw - silW - L.w(I.silGap);
                // bóng choán hàng 2 + 3 (mockup) khi hàng 2 hẹp lại vẫn đủ: thanh >= barMin + chữ cấp sau <= 2 dòng không dòng nào tràn;
                // không thì bóng chỉ ở hàng 3 (hàng 2 giữ cả bề ngang)
                cm.span2 = true;
                if (!this.isPet) {
                    var bwS = vw3 - gapN - U.textW(nTxt, nsz), nlS = [nTxt], roomS;
                    if (bwS < L.w(I.barMin)) { bwS = L.w(I.barMin); nlS = U.wrap(nTxt, nsz, vw3 - bwS - gapN + 0.5, 2); }
                    roomS = vw3 - bwS - gapN + 0.5;
                    for (var q3 = 0; q3 < nlS.length; q3++) if (U.textW(nlS[q3], nsz) > roomS) cm.span2 = false;
                    if (cm.span2) { vw = vw3; bw = bwS; nl = nlS; h2 = Math.max(tileH, bh2, nl.length * nsz * 1.06); }
                } else { vw = vw3; bw = vw3; }
            }
            var ic3 = cm.known ? tileH : 0, t3x = tx + (ic3 ? ic3 + L.w(I.icGap) : 0);
            var t3 = cm.known ? T.partner + cm.name + ' - ' + SDHeroes.title(cm.combo) : T.secret;
            var l3 = U.wrap(t3, vsz, vw3 - (t3x - tx), 2);
            h3 = Math.max(tileH, l3.length * pitch, cm.known || cm.span2 ? 0 : tileH * 1.6);
            bh = 2 * pad + h1 + L.h(I.gap) + h2 + L.h(I.gap) + h3;
        }
        this._infoBox(bh);
        var box = this.info, y1 = bh * 0.5 - pad - h1 * 0.5, y2 = -bh * 0.5 + pad + (h3 ? h3 + L.h(I.gap) : 0) + h2 * 0.5, lv0 = this._barFrom ? this._barFrom : lv;
        this.cmbRow = null;
        if (cm) {
            var y3 = -bh * 0.5 + pad + h3 * 0.5, hk3 = cm.known ? 'cmb.heart' : 'cmb.half';
            var r3 = { cm: cm, heart: add(U.spr(box, hk3, X(I.tileX), y3, { w: tileH * 0.92 }, 4)), icon: null, sil: null };
            if (cm.known) {
                r3.icon = add(SDHeroes.iconSprite(this.isPet ? 'card_' + cm.hid : 'pcard_' + cm.pid, tileH * 1.1, tileH * 1.1));
                r3.icon.setPosition(tx + tileH * 0.5, y3);
                box.addChild(r3.icon, 4);
            } else {
                // bóng tối bạn cặp: hình thẻ nhuộm tím xám (mockup), trong ô silW x (h2 + khe + h3), canh giữa hai hàng
                var sh = cm.span2 ? h2 + L.h(I.gap) + h3 : h3;
                sil = r3.sil = add(SDHeroes.iconSprite(this.isPet ? 'card_' + cm.hid : 'pcard_' + cm.pid, silW, sh * 1.12));
                sil.setColor(cc.color(I.silCol[0], I.silCol[1], I.silCol[2]));
                sil.setOpacity(I.silCol[3]);
                sil.setPosition(X(I.txtR) - silW * 0.5, cm.span2 ? (y2 + y3) * 0.5 - h2 * 0.05 : y3);
                box.addChild(sil, 4);
            }
            r3.text = add(U.block(box, t3, vsz, t3x, y3, vw3 - (t3x - tx), 2, h3, pitch));
            this.cmbRow = r3;
        }
        var ic1 = this.isPet ? (SDHeroes.ABIC[SDData.ability(row.id, lv).k] || 'k2.ic.star') : 'k6.tile.star';
        add(U.spr(box, ic1, X(I.tileX), y1, { h: tileH }, 4));
        add(U.block(box, txt, vsz, tx, y1, vw1, 3, h1, pitch));
        add(U.spr(box, this.isPet ? 'k2.ic.bolt' : 'k6.tile.bolt', X(I.tileX), y2, { h: tileH }, 4));
        if (this.isPet) {
            // thanh sọc xanh (mockup g2) mảnh, "Lv.n / 10" giữa thanh (chữ trắng viền xanh sẫm)
            this.petBar = SDUi.kbar(box, tx + bw * 0.5, y2, bw, 'stripe', { h: bh2, z: 4, pct: lv0 / SDData.LV_MAX * 100 });
            add(this.petBar.node);
            this.petBarLb = U.lab(this.petBar.node, SDText.T.lv + lv + ' / ' + SDData.LV_MAX, bsz, L.w(M.barT[0]), -L.h(M.barT[1]) + bsz * 0.01,
                { color: [255, 255, 255], edge: [24, 40, 10] }, 6);
            this._barAnim(this.petBar, this.petBarLb, SDText.T.lv, lv0, lv);
        } else {
            // thanh cấp: rãnh xám nhạt kit5 + ruột xanh 3 lớp (ProgressTimer), "n / 10" giữa thanh (chữ trắng viền xanh sẫm)
            var bar = U.lightBar(box, tx + bw * 0.5, y2, bw, bh2, L.s(I.barIn), 'fillGreen', lv0 / SDData.LV_MAX * 100, 4);
            add(bar.node);
            this.lvBar = bar;
            this.lvCount = U.lab(bar.node, lv + ' / ' + SDData.LV_MAX, bsz, 0, bsz * 0.01, { color: [255, 255, 255], edge: [24, 76, 6] }, 6);
            this._barAnim(bar, this.lvCount, '', lv0, lv);
            // + 0,5 đv: bề ngang chữ đo bằng textW đúng bằng chỗ (thanh tính theo nó) — sai số làm tròn không được đẩy chữ xuống dòng
            this.nextLb = add(U.block(box, nTxt, nsz, tx + bw + gapN, y2, vw - bw - gapN + 0.5, Math.max(2, nl.length), h2, nsz * 1.06));
        }
        // 2 nút (mockup: trái vàng 2 dòng chữ + xu / ngọc + số, phải xanh)
        this._dropBtn(this.btnL); this._dropBtn(this.btnR);
        var bl = M.btnL, br = M.btnR, cost = own ? SDData.upCost(row.id, own) : 0;
        if (!own && !lvOk) {
            this.btnL = this._lockBtn(bl, T.lvShort + row.lv, function () { U.toast(self, T.reach + row.lv + T.toUnlock, self.btnL.n); });
        } else if (!own) {
            this.btnL = this._priceBtn(bl, T.unlock, row.price.g ? 'gem' : 'coin', row.price.g || row.price.c, function () { self._buy(row); });
        } else if (cost) {
            this.btnL = this._priceBtn(bl, T.upgrade, 'coin', cost, function () { self._up(row); });
        } else {
            this.btnL = SDUi.kbtn(this, this.body, 'grey', L.XR(bl[0]), L.Y(bl[1]), { w: L.s(bl[2]), h: L.s(bl[3]), text: T.maxLv, size: L.t(M.btnSz), z: 6 }, function () {
                U.toast(self, T.maxLv, self.btnL.n);
            });
        }
        // nút phải (anh 02/12: "nút try ko hoạt động, bỏ try, disable nút use"): chỉ USE / EQUIP — dùng được (có, chưa dùng) = xanh
        // bấm được; đang dùng ("IN USE" / "EQUIPPED") hoặc chưa có ("USE" / "EQUIP") = xám, TẮT (không nhận chạm, không nhún)
        var canUse = !!own && !use, rt = !own ? (this.isPet ? T.equip : T.use) : (use ? (this.isPet ? T.equipped : T.inUse) : (this.isPet ? T.equip : T.use));
        var rsz = L.t(M.btnRSz), rw = L.s(br[2]);
        this.btnR = SDUi.kbtn(this, this.body, canUse ? 'green' : 'grey', L.XR(br[0]), L.Y(br[1]), { w: rw, h: L.s(br[3]), text: rt, size: rsz, z: 6,
            tx: L.s(M.btnRT[0]), ty: L.s(-M.btnRT[1]) + rsz * 0.01 }, canUse ? function () { self._use(row); } : null);
        if (this.btnR.lb && this.btnR.lb.getScale() < SDLobby.MIN_TXT / rsz) this.btnR.lb.setScale(SDLobby.MIN_TXT / rsz);
        this.btnR.on = canUse;
        this.btnRState = canUse ? 'use' : (own ? 'inuse' : 'off');
        this.btnLState = !own && !lvOk ? 'level' : (!own ? 'buy' : (cost ? 'up' : 'max'));
    },

    /** Thanh cấp vừa dựng: cấp cũ from < cấp mới to (nâng cấp) -> đặt thanh ở from, chạy tới to (_barStep); không thì đứng yên. */
    _barAnim: function (bar, lb, pre, from, to) {
        this.barAnim = null;                    // thanh cũ vừa bị dựng lại
        if (!(from < to)) return;
        bar.setPct(from / SDData.LV_MAX * 100);
        lb.setText(pre + from + ' / ' + SDData.LV_MAX);
        this.barAnim = { bar: bar, lb: lb, pre: pre, from: from, to: to, t: 0, d: 0.7, shown: from };
    },

    /** Hộp kem kỹ năng (k2.day.big trơn) cao h (đv): đỉnh đúng M.info; cao hơn (màn hẹp, chữ tối thiểu) thì nở XUỐNG (hộp ở trên
     *  cùng cụm phải, không lấn thanh trên; PETS: thanh cấp lùi xuống theo). Dựng lại khi cao đổi. */
    _infoBox: function (h) {
        var L = this.L, M = this.M, U = SDHeroes.U, y = L.Y(M.info[1]) + (L.h(M.info[3]) - h) * 0.5;
        if (this.info && Math.abs(this.info.sdH - h) < 0.01) { this.info.setPosition(L.XR(M.info[0]), y); return; }
        var vis = this.info ? this.info.isVisible() : true, op = this.info ? this.info.getOpacity() : 255;
        if (this.info) this.info.removeFromParent(true);
        this.info = U.plain9(this.body, 'k2.day.big', L.w(M.info[2]), h, { z: 3, cap: 30, k: L.g });
        if (this.info.setCascadeOpacityEnabled) this.info.setCascadeOpacityEnabled(true);
        this.info.setPosition(L.XR(M.info[0]), y);
        this.info.setVisible(vis); this.info.setOpacity(op);
    },

    _dropBtn: function (b) {
        if (!b) return;
        var j = this.btns.indexOf(b);
        if (j >= 0) this.btns.splice(j, 1);
        b.n.removeFromParent(true);
    },

    /**
     * Nút vàng 2 dòng (mockup g1 "UNLOCK / 4,000", g2 "UPGRADE / 800"): chữ trên, icon xu / ngọc + số dưới. Anh 02/12 ("chữ upgrade trên
     * button cho thấp xuống và giống mockup"): vị trí + cỡ theo MẶT vàng của nút (SDHeroes.BTN_FACE, đo trên bản dựng) — M.btnF =
     * [tâm dòng 1, cỡ chữ dòng 1, tâm dòng 2, cỡ số, cao icon] theo phần cao mặt vàng tính từ mép trên mặt (đo mockup g1 / g2 cùng cách,
     * runner-work/rl-s1/m_btn2.py; HEROES hạ dòng 1 + thu nhẹ cụm cho chữ không sát viền trên).
     */
    _priceBtn: function (bl, text, kind, value, cb) {
        // G4 08/12 (anh 08/12 "nút 2 border nặng nề"): mockup g1 UNLOCK cũng là viên vàng MỘT viền mảnh (như g2 UPGRADE) -> HEROES dùng 'yellow'
        // như PETS (trước 'yellowBig' viền sọc kẹo = 2 viền)
        var L = this.L, M = this.M, U = SDHeroes.U, w = L.s(bl[2]), h = L.s(bl[3]), col = 'yellow';
        var b = SDUi.kbtn(this, this.body, col, L.XR(bl[0]), L.Y(bl[1]), { w: w, h: h, z: 6 }, cb);
        var F = SDHeroes.BTN_FACE[col], fT = h * F[0], FH = h * (F[0] - F[1]), B = M.btnF;
        var s1 = Math.max(SDLobby.MIN_TXT, B[1] * FH), s2 = Math.max(SDLobby.MIN_TXT, B[3] * FH), inner = w - L.s(M.btnPad) * 2;
        var l1 = U.lab(b.n, text, s1, L.s(M.btnT1[0]), fT - B[0] * FH + s1 * 0.01, {}, 4);
        SDArt.fit(l1, inner);
        var key = kind === 'gem' ? 'ui.gem' : 'ui.coin', icH = B[4] * FH, y2 = fT - B[2] * FH;
        var num = U.lab(b.n, SDText.num(value), s2, 0, y2 + s2 * 0.01, {}, 4);
        var iw = SDUi.contentPx(key).w * icH / SDUi.contentPx(key).h, gap = L.s(M.btnGap), nw = num.textW();
        var k = Math.min(1, (inner - iw - gap) / nw);
        num.setScale(Math.max(k, SDLobby.MIN_TXT / s2));
        nw *= num.getScale();
        var x0 = L.s(M.btnT2[0]) - (iw + gap + nw) * 0.5;
        var ic = U.spr(b.n, key, x0 + iw * 0.5, y2, { h: icH }, 4);
        num.setPositionX(x0 + iw + gap + nw * 0.5);
        b.lb = l1; b.num = num; b.ic = ic; b.face = [fT, fT - FH];
        return b;
    },

    /** Nút xám ổ khoá + "LV 34" (chưa đủ cấp người chơi): chạm báo "Reach LV 34 to unlock". */
    _lockBtn: function (bl, text, cb) {
        var L = this.L, M = this.M, w = L.s(bl[2]), h = L.s(bl[3]);
        return SDUi.kbtn(this, this.body, 'grey', L.XR(bl[0]), L.Y(bl[1]), { w: w, h: h, text: text, size: L.t(M.btnNSz), icon: 'k2.ic.lock', iconH: L.s(M.btnIcH) * 1.1, z: 6 }, cb);
    },

    /** Mua: thiếu cấp -> báo; thiếu tiền -> SHOP đúng tab; được -> pháo lấp lánh + cập nhật. */
    _buy: function (row) {
        var U = SDHeroes.U, T = SDHeroes.T, P = this.P;
        var r = this.isPet ? SDMeta.buyPet(P, row.id) : SDMeta.buyHero(P, row.id);
        this.lastBuy = r;
        if (r === 'level') { U.toast(this, T.reach + row.lv + T.toUnlock, this.btnL.n); return; }
        if (r === 'money') { SDHeroes.toShop(this, row.price.g ? 'gems' : 'coins'); return; }
        if (r !== 'ok') return;
        SDSave.flush();
        SDSound.play('best');
        this.refreshTop();
        this._refreshAll();
        this.stage.cheer(this.isPet ? 'pet' : 'hero', true);
        U.sparkle(this, this._star(), 10, 70);
        U.toast(this, this.isPet ? T.gotPet : T.gotHero, this.namePill);
    },

    /**
     * Nâng cấp (anh 02/12: "thanh progress nên chạy chứ ko nhảy lên luôn, nâng nhân vật nhưng pet xoay, nên tác động vào nhân vật"):
     * thanh cấp CHẠY mượt từ cấp cũ tới cấp mới (this.barAnim, onUpdate), số "n / 10" đổi khi thanh tới; hiệu ứng lên cấp tác động
     * MÓN ĐƯỢC NÂNG — HEROES: hero nhún + phồng nảy + lấp lánh quanh hero (thú đứng yên); PETS: thú lộn vòng + phồng + lấp lánh.
     */
    _up: function (row) {
        var U = SDHeroes.U, P = this.P, lv0 = this._own(row.id);
        var r = this.isPet ? SDMeta.upPet(P, row.id) : SDMeta.upHero(P, row.id);
        this.lastUp = r;
        if (r === 'money') { SDHeroes.toShop(this, 'coins'); return; }
        if (r !== 'ok') return;
        SDSave.flush();
        SDSound.play('combo');
        this.refreshTop();
        this._barFrom = lv0;
        this._refreshAll();
        this._barFrom = null;
        this.stage.cheer(this.isPet ? 'pet' : 'hero', true);
        U.sparkle(this, this._star(), 12, 70);
    },

    _use: function (row) {
        var P = this.P, self = this;
        if (this.isPet) SDMeta.usePet(P, row.id); else SDMeta.useHero(P, row.id);
        // combo ẩn (07/12, anh: "popup SECRET COMBO nên hiện khi USE hero chứ không phải khi play"): USE hero / EQUIP thú thành ĐÚNG cặp
        // combo lần đầu -> ghi đã tìm ra (SDMeta.comboFound) + popup SECRET COMBO! ngay trên màn này (sau nhún chào 0,35 s); đóng thì tim
        // góc thẻ / hàng Partner đổi sang tim hồng
        var ch = SDData.comboOf(P.hero, P.pet), cNew = ch && SDMeta.comboFound(P, ch);
        SDSave.flush();
        SDSound.play('candy');
        this._refreshAll();
        this.stage.cheer(this.isPet ? 'pet' : 'hero', true);
        SDHeroes.selFx(this.stage, 'use', SDUi.rarOf(row), this.isPet ? 'pet' : 'hero');      // USE: cột sáng + 3 vòng + nhiều kẹo
        if (cNew) {
            this.runAction(cc.sequence(cc.delayTime(0.35), cc.callFunc(function () {
                if (self._gone || P.cmbNew !== ch) return;
                SDHeroes.comboPop(self, ch, function () { if (!self._gone) self._refreshAll(); });
            })));
        }
    },

    /** Thanh cấp chạy (sau nâng cấp): đặt % theo thời gian (easeOut 0,7 s), số "n / 10" theo cấp đang qua. */
    _barStep: function (dt) {
        var a = this.barAnim;
        if (!a) return;
        a.t += dt;
        var q = Math.max(0, Math.min(1, a.t / a.d)), e = 1 - Math.pow(1 - q, 3), lv = a.from + (a.to - a.from) * e;
        a.bar.setPct(lv / SDData.LV_MAX * 100);
        var n = q >= 1 ? a.to : Math.floor(lv + 1e-6);
        if (n !== a.shown) { a.shown = n; a.lb.setText(a.pre + n + ' / ' + SDData.LV_MAX); }
        if (q >= 1) this.barAnim = null;
    },

    _refreshAll: function () {
        for (var i = 0; i < this.cards.length; i++) this._fillCard(this.cards[i]);
        var P = this.P;
        this._detail();
        if (this.isPet) { this._fitHero(P.hero, this.sel); this.stage.set(P.hero, this.sel); }
        else { this._fitHero(this.sel, P.pet); this.stage.set(this.sel, P.pet); }
    },

    onUpdate: function (dt) {
        this.stage.update(dt);
        if (this.gs) this._gvStep(Math.min(dt, 0.1));
        this._barStep(Math.min(dt, 0.1));
        this._dlStep(Math.min(dt, 0.1));
        SDHeroes.U.countStep(this, dt);
    },

    onExit: function () {
        this._gone = true;
        if (this._dlFn) SDParts.off(this._dlFn);
        SDHeroes.dropCards();
        // trang bục / huy hiệu: màn mới dựng TRƯỚC khi màn cũ rời (SDController._swap) -> màn kế là HEROES / PETS thì giữ trang
        var nx = this.ctl && this.ctl._content;
        if (!(nx && nx !== this && nx instanceof SDHeroes) && SDArt.loaded('stage')) SDArt.unloadPage('stage');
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
/*GEN-CARDS (tools/sd/pack_cards.py)*/ var GC = {"a":{"card_astro":[0.4972,0.032,145,193],"card_captain":[0.5015,0.0329,144,193],"card_choco":[0.4468,0.0331,137,202],"card_cloud":[0.4927,0.034,143,193],"card_frost":[0.4719,0.0326,138,194],"card_gummy":[0.4994,0.0318,122,192],"card_imp":[0.5256,0.0315,105,193],"card_lemon":[0.4756,0.0308,127,202],"card_lolli":[0.5019,0.0305,104,204],"card_mallow":[0.4989,0.0323,121,193],"card_peachy":[0.496,0.0312,133,193],"card_pudding":[0.4959,0.0325,128,204],"card_queen":[0.4918,0.0304,152,213],"card_soda":[0.5519,0.031,138,208],"card_star":[0.539,0.0317,156,212],"pcard_bee":[0.5562,0.5022,155,137],"pcard_bird":[0.5162,0.5026,208,152],"pcard_dragon":[0.5336,0.4979,139,145],"pcard_hamster":[0.5,0.5,118,141],"pcard_mammoth":[0.4972,0.5022,152,147],"pcard_owl":[0.4995,0.5,136,134],"pcard_parrot":[0.5143,0.5,133,153],"pcard_penguin":[0.4701,0.5,126,141],"pcard_phoenix":[0.4802,0.5,140,141],"pcard_pup":[0.5049,0.4979,128,147],"pcard_sheep":[0.4714,0.5,153,141],"pcard_snail":[0.4807,0.4971,129,145,1.0284],"pcard_turtle":[0.5019,0.5,158,140],"pcard_unicorn":[0.5189,0.5,137,148],"pcard_whale":[0.4949,0.4976,121,155]},"hk":0.56,"lm":{"choco":1.05,"lemon":1.05,"lolli":1.06,"pudding":1.06,"queen":1.1,"soda":1.08,"star":1.1},"pk":0.92,"pxu":1.8}; /*END-GEN-CARDS*/
SDHeroes.GC = GC;
SDHeroes.needCards = function () { if (!SDArt.loaded('cards')) SDArt.loadPage('cards'); };
SDHeroes.dropCards = function () { if (SDArt.loaded('cards')) SDArt.unloadPage('cards'); };
/** Sprite ảnh thẻ `name` (card_<hero> neo chân / pcard_<thú> neo giữa thân), cao NỘI DUNG h (đv). */
SDHeroes.cardSprite = function (name, h, petId) {
    var a = (GC.a && GC.a[name]) || [0.5, 0.5, 100, 100], fr = SDArt.frame(name);
    var sp = fr ? new cc.Sprite(fr) : new cc.Sprite();
    sp.setAnchorPoint(a[0], a[1]);
    // hero: cao nội dung = h x hệ số cân cỡ thân (SDSkins.szL: thân mọi hero cùng cỡ, tai / mũ / món cầm vượt); thú: cao THÂN chuẩn
    // (SDSkins.pet ch, đã chia hệ số cân cỡ thú) = h -> thú to / nhỏ đúng tỉ lệ thật
    var PT = petId ? SDSkins.pet(petId) : null;
    var ch = PT ? PT.ch * (GC.pk || 1) : a[3] / (name.indexOf('card_') === 0 ? SDHeroes.cardK(name.substring(5)) : 1);
    sp.setScale(h / Math.max(1, ch));
    return sp;
};

/**
 * Hình thẻ (card_<hero> / pcard_<thú>) làm ICON / BÓNG: canh giữa hộp nội dung, vừa ô w x h (đv) giữ tỉ lệ.
 */
SDHeroes.iconSprite = function (name, w, h) {
    var a = (GC.a && GC.a[name]) || [0.5, 0.5, 100, 100], fr = SDArt.frame(name);
    var sp = fr ? new cc.Sprite(fr) : new cc.Sprite();
    sp.setAnchorPoint(0.5, 0.5);                         // khung thẻ đã cắt sát nội dung (pack_cards: lề đều)
    sp.setScale(Math.min(w / Math.max(1, a[2]), h / Math.max(1, a[3])));
    return sp;
};

/** Combo ẩn của thẻ (hero id hoặc thú id): { hid, pid, name (tên bạn cặp, chữ hoa), combo (tên combo) } hoặc null. */
SDHeroes.cmbOf = function (isPet, id) {
    if (!SDData.COMBO_ON) return null;
    var hid = null, k;
    if (!isPet) hid = SDData.COMBOS[id] ? id : null;
    else for (k in SDData.COMBOS) if (SDData.COMBOS.hasOwnProperty(k) && SDData.COMBOS[k].pet === id) hid = k;
    if (!hid) return null;
    var C = SDData.COMBOS[hid], pr = isPet ? SDData.hero(hid) : SDData.pet(C.pet);
    return { hid: hid, pid: C.pet, name: pr ? String(pr.name) : '', combo: C.name, desc: C.desc };
};

/**
 * M lưới cuộn 15 thẻ (SDData.GRID15; mockup anh duyệt 03/12 runner-work/heroes15/gui/mock_heroes15 / mock_pets15, đo bằng script
 * runner-work/rl-o/gui — mockup khớp bản dựng 889 x 500 x 1,8808): 4 cột, hàng cao đều, khoảng hàng đều; nội dung thẻ thu đều theo
 * cao thẻ mới / cao hàng 1 cũ (kc — chữ giữ cỡ, tối thiểu MIN_TXT). view = [đỉnh khung nhìn (dưới tấm tiêu đề), đáy (lòng khung),
 * đầu dải mờ]; track = rãnh thanh cuộn [tâm x, đỉnh, đáy, rộng]; thumbW = rộng con trượt; heart = tim combo [lề phải, lề trên, rộng]
 * (px mockup); fade = [r, g, b, alpha đáy, số lát]; heroH = cao CẢ hình hero cơ sở trên bục (mockup mới: hộp kỹ năng 3 hàng cao hơn ->
 * hero nhỏ hơn mockup cũ; đo Mallow 271 px / hệ số 0,886, Gummy PETS 282 / 0,909); ib.sil* = ô bóng bạn cặp [rộng, khe], màu nhân +
 * độ đặc (nhân rất tối + mờ = bóng phẳng tím xám). GRID15 tắt: trả M cũ (lưới 4 x 2).
 */
SDHeroes.G15 = {
    heroes: { cols: [178.6, 388.6, 598.7, 808.8], cw: 204.6, ch: 243.2, row0: 439.0, pitch: 254.4, view: [303, 892, 836],
              track: [931.9, 319.2, 841.0, 20.8], thumbW: 25.7, heart: [20, 12.5, 40.5],
              heroH: 306, ib: { silW: 106, silGap: 10, icGap: 8, silCol: [44, 32, 50, 165] } },
    pets: { cols: [162.5, 362.3, 560.2, 755.8], cw: 190.4, ch: 221.3, row0: 424.5, pitch: 230.7, view: [302, 915, 860],
            track: [864.6, 269.8, 900.1, 16.9], thumbW: 24.4, heart: [9, 11, 39],
            heroH: 310, ib: { silW: 100, silGap: 10, icGap: 8, silCol: [44, 32, 50, 165] } },
    fade: [255, 247, 236, 215, 16]
};
SDHeroes.m15 = function (kind) {
    var M0 = SDHeroes.M[kind];
    if (!SDData.GRID15) return M0;
    if (SDHeroes._m15 && SDHeroes._m15[kind]) return SDHeroes._m15[kind];
    var G = SDHeroes.G15[kind], M = {}, k, i;
    for (k in M0) if (M0.hasOwnProperty(k)) M[k] = M0[k];
    var kc = G.ch / M0.card[1], sc = function (v) { return Math.round(v * kc * 10) / 10; };
    M.cols = G.cols; M.card = [G.cw]; M.rowsY = [];
    for (i = 0; i < 8; i++) { M.card.push(G.ch); M.rowsY.push(G.row0 + i * G.pitch); }
    M.view = G.view; M.track = G.track; M.thumbW = G.thumbW; M.heart = G.heart; M.fade = SDHeroes.G15.fade; M.kc = kc; M.heroH = G.heroH;
    M.ib = {};
    for (k in M0.ib) if (M0.ib.hasOwnProperty(k)) M.ib[k] = M0.ib[k];
    for (k in G.ib) if (G.ib.hasOwnProperty(k)) M.ib[k] = G.ib[k];
    M.ib.cmb = true;
    if (kind === 'heroes') {
        var c0 = M0.cin[0], c = { plate: sc(c0.plate), n1: sc(c0.n1), n2: [sc(c0.n2[0]), sc(c0.n2[1])], pill: sc(c0.pill), lock: sc(c0.lock) };
        M.cin = []; for (i = 0; i < 8; i++) M.cin.push(c);
        M.imgFeet = sc(M0.imgFeet); M.imgTop = sc(M0.imgTop); M.imgH = sc(M0.imgH);
        M.pill = [M0.pill[0], sc(M0.pill[1])]; M.lock = [M0.lock[0], sc(M0.lock[1])];
    } else {
        M.pin = []; for (i = 0; i < 8; i++) M.pin.push(sc(M0.pin[0]));
        M.lvUp = sc(M0.lvUp); M.nameOwnUp = sc(M0.nameOwnUp); M.nameUp = sc(M0.nameUp);
        M.name2OwnUp = [sc(M0.name2OwnUp[0]), sc(M0.name2OwnUp[1])]; M.name2Up = [sc(M0.name2Up[0]), sc(M0.name2Up[1])];
        M.imgY = sc(M0.imgY); M.imgH = sc(M0.imgH); M.imgMax = sc(M0.imgMax);
        M.pill = [M0.pill[0], sc(M0.pill[1])]; M.pillLv = [M0.pillLv[0], sc(M0.pillLv[1])]; M.price = [M0.price[0], sc(M0.price[1])];
        M.lock = [M0.lock[0], sc(M0.lock[1]), sc(M0.lock[2])];
    }
    SDHeroes._m15 = SDHeroes._m15 || {};
    SDHeroes._m15[kind] = M;
    return M;
};

/** Combo vừa tìm ra trong ván chờ popup ở sảnh (P.cmbNew, SDMeta.comboFound) — id hero, hoặc null. */
SDHeroes.comboDue = function (P) {
    var h = P && P.cmbNew;
    return h && SDData.COMBO_ON && SDData.COMBOS[h] ? h : null;
};

/**
 * Popup SECRET COMBO! (mockup anh duyệt 03/12 runner-work/heroes15/gui/mock_secret_combo.png; số đo px mockup 1672 x 941, khung
 * tâm SDHeroes.CP.c): hero trái + thú phải, 2 nửa tim to bay vào GHÉP giữa (khớp răng cưa GEN-CMB join) + quầng hồng + tia xoay +
 * lấp lánh, ruy băng kem tên combo, dòng mô tả, nút xanh AWESOME!. Hiện LẦN LƯỢT (món chờ lượt ẩn hẳn): hero -> thú -> tim ghép (nổ
 * lấp lánh) -> ruy băng bung ngang -> mô tả -> nút. Đóng (AWESOME / BACK): xoá P.cmbNew, gọi done (sảnh nối DAILY / WEEKLY).
 */
// 07/12 (anh: "title quá cao, mô tả đè lên ribbon phía trên"): đo lại điểm ảnh mockup (runner-work/rl-g/g1): tấm tiêu đề NHÔ qua mép
// trên khung như mockup — plate [rộng, cao, tâm dưới mép trên khung] px mockup (mép ngoài viền tấm 528..1152 x 145..238, mép trên
// khung 158), chữ hoa trắng 41 px -> titleSz 31; ruy băng: ribbon [tâm x, tâm DẢI THÂN y, rộng, nén dọc] — dải thân mockup 563..636
// (73 px) mà art dải thân 96,6 px ở cùng bề ngang -> nén dọc 0,755; đuôi art thấp hơn đuôi mockup 9 px -> ruy băng lên 3,5 px, mô tả
// xuống 8 px (mockup 663) cho mô tả KHÔNG chạm đuôi (harness comboLayout)
SDHeroes.CP = {
    c: [838, 491.5], w: 892, h: 667, q: 500 / 941, plate: [624, 93, 33.5], titleSz: 31,
    hero: [608, 550, 335], pet: [1054, 392, 250, 270], heart: [845, 447, 142], glow: 1.9, rays: 1.5,
    ribbon: [833, 596, 700, 0.755], name: 27, desc: [838, 671, 16, 640], btn: [834, 744, 417, 95], btnSz: 27
};
SDHeroes.comboPop = function (owner, hid, done) {
    var C = SDData.COMBOS[hid], H = SDData.hero(hid), PT = SDData.pet(C.pet), Q = SDHeroes.CP, q = Q.q, T = SDHeroes.T, P = SDSave.get();
    SDUi.need('cmb'); SDUi.need('tre'); SDHeroes.needCards();
    var X = function (px) { return (px - Q.c[0]) * q; }, Y = function (py) { return (Q.c[1] - py) * q; };
    var fin = function () {
        if (p._done) return;
        p._done = true;
        if (P.cmbNew === hid) { P.cmbNew = null; SDSave.flush(); }
        p.close();
        if (done) done();
    };
    var PLc = { w: Q.plate[0] * q, h: Q.plate[1] * q, top: Q.plate[2] * q, kind: 'combo' };
    var p = new SDUi.Pop(owner, Q.w * q, { title: T.cmbTitle, h: Q.h * q, titleSize: Q.titleSz, plate: PLc, topX: Math.max(6, PLc.h * 0.5 - PLc.top + 2),
                                           onBack: fin, tapOut: fin });
    var hide = function (n) { n.setVisible(false); return n; };
    var show = function (n, t, fn) {
        n.runAction(cc.sequence(cc.delayTime(t), cc.callFunc(function () { n.setVisible(true); if (fn) fn(n); })));
    };
    // hero (neo chân) + thú (giữa hộp)
    var hs = SDHeroes.cardSprite('card_' + hid, Q.hero[2] * q / SDHeroes.szMax(), null);      // cân cỡ thân: hero to nhất = cao mockup
    p.add(hide(hs), X(Q.hero[0]), Y(Q.hero[1]), 4);
    var ps = SDHeroes.iconSprite('pcard_' + C.pet, Q.pet[2] * q, Q.pet[3] * q);
    p.add(hide(ps), X(Q.pet[0]), Y(Q.pet[1]), 4);
    // tim: quầng + tia (dưới), 2 nửa
    var hh = Q.heart[2] * q, pl = SDKit.piece('cmb_bigL'), kk = hh / ((pl.by1 - pl.by0) / SDKit.PXU);
    // quầng tia hồng (mockup): chùm tia TRẮNG k7.burst nhuộm hồng (fx.glow / fx.rays vàng cam — nhuộm không ra hồng), 2 lớp xoay ngược
    var gw = SDArt.sprite('k7.burst'), ry = SDArt.sprite('k7.burst');
    gw.setColor(cc.color(255, 120, 190)); ry.setColor(cc.color(255, 205, 232));
    var gk = hh * Q.glow / SDUi.contentPx('k7.burst').h, rk = hh * Q.rays / SDUi.contentPx('k7.burst').h;
    p.add(hide(gw), X(Q.heart[0]), Y(Q.heart[1]), 2); p.add(hide(ry), X(Q.heart[0]), Y(Q.heart[1]), 1);
    gw.setScale(gk); ry.setScale(rk); gw.setOpacity(235); ry.setOpacity(170);
    var hl = SDArt.sprite('cmb.bigL'), hr = SDArt.sprite('cmb.bigR'), pr = SDKit.piece('cmb_bigR');
    // ghép: mép trái khung nửa phải = mép trái khung nửa trái + join (px khung) -> tâm cả tim giữa hai khung
    var wl = pl.w / SDKit.PXU * kk, wr = pr.w / SDKit.PXU * kk, jn = pl.join / SDKit.PXU * kk, tw = jn + wr;
    var hx = X(Q.heart[0]) - tw * 0.5, hy = Y(Q.heart[1]);
    var lx = hx + wl * 0.5, rx = hx + jn + wr * 0.5;
    hl.setScale(kk / SDKit.PXU); hr.setScale(kk / SDKit.PXU);
    p.add(hide(hl), lx - 70, hy + 10, 5); p.add(hide(hr), rx + 70, hy + 10, 5);
    // ruy băng + tên combo trong dải thân, mô tả, nút
    var rb = SDArt.sprite('cmb.ribbon'), pR = SDKit.piece('cmb_ribbon'), rbk = Q.ribbon[2] * q / ((pR.bx1 - pR.bx0) / SDKit.PXU) / SDKit.PXU;
    var rbv = rbk * Q.ribbon[3];
    rb.setScale(rbk, rbv);
    // tâm dải thân (pR.band, px khung) đặt tại Q.ribbon[1]
    var bandC = (pR.h * 0.5 - (pR.band[0] + pR.band[1]) * 0.5) * rbv, coreW = (pR.core[1] - pR.core[0]) * rbk;
    p.add(hide(rb), X(Q.ribbon[0]), Y(Q.ribbon[1]) - bandC, 4);
    // tên combo: chữ TRẮNG viền đỏ sẫm như mockup (không chữ tối trên nền kem)
    var nm = p.text(C.name, Q.name, X(Q.ribbon[0]), Y(Q.ribbon[1]), { maxW: coreW * 0.86, plain: false, color: [255, 255, 255], edge: [122, 18, 36], z: 6 });
    SDUi.inkAt(nm, C.name, Q.name, X(Q.ribbon[0]), Y(Q.ribbon[1]));          // chữ hoa giữa dải thân
    hide(nm);
    var ds = p.text(C.desc, Q.desc[2], X(Q.desc[0]), Y(Q.desc[1]), { maxW: Q.desc[3] * q, z: 5 });
    hide(ds);
    var bt = p.kbtn('green', X(Q.btn[0]), Y(Q.btn[1]), { w: Q.btn[2] * q, h: Q.btn[3] * q, text: T.awesome, size: Q.btnSz }, fin);
    var bk = bt.n.getScale();
    p.open();
    bt.n.stopAllActions(); bt.n.setScale(bk);          // nút bung theo lượt riêng (cuối cùng), không theo p.open
    hide(bt.n);
    // hiện lần lượt
    var hsK = hs.getScale(), psK = ps.getScale();
    show(hs, 0.25, function (n) { n.setScale(hsK * 0.6); n.runAction(cc.scaleTo(0.3, hsK).easing(cc.easeBackOut())); });
    show(ps, 0.4, function (n) { n.setScale(psK * 0.6); n.runAction(cc.scaleTo(0.3, psK).easing(cc.easeBackOut())); });
    show(hl, 0.6, function (n) { n.runAction(cc.moveTo(0.28, cc.p(lx, hy)).easing(cc.easeBackOut())); });
    show(hr, 0.6, function (n) { n.runAction(cc.moveTo(0.28, cc.p(rx, hy)).easing(cc.easeBackOut())); });
    show(gw, 0.9, function (n) {
        if (typeof SDSound !== 'undefined') SDSound.play('best');
        n.setScale(gk * 0.3);
        n.runAction(cc.scaleTo(0.3, gk).easing(cc.easeBackOut()));
        SDHeroes.U.sparkle(owner, hl, 8, 70, true);
        SDHeroes.U.sparkle(owner, hr, 8, 70, true);
    });
    show(ry, 0.9, function (n) { n.runAction(cc.repeatForever(cc.rotateBy(9, -360))); });
    gw.runAction(cc.repeatForever(cc.rotateBy(14, 360)));
    show(rb, 1.1, function (n) { n.setScale(rbk * 0.1, rbv); n.runAction(cc.scaleTo(0.3, rbk, rbv).easing(cc.easeBackOut())); });
    show(nm, 1.3, function (n) { var k0 = n.getScale(); n.setScale(k0 * 0.6); n.runAction(cc.scaleTo(0.22, k0).easing(cc.easeBackOut())); });
    show(ds, 1.45, function (n) { n.setOpacity(0); n.runAction(cc.fadeIn(0.25)); });
    show(bt.n, 1.6, function (n) { n.setScale(bk * 0.6); n.runAction(cc.scaleTo(0.24, bk).easing(cc.easeBackOut())); });
    owner.cmbPop = p;
    p.sd = { hero: hs, pet: ps, hl: hl, hr: hr, glow: gw, rays: ry, ribbon: rb, name: nm, desc: ds, btn: bt, lx: lx, rx: rx, hy: hy };
    return p;
};

// ---------------------------------------------------------------------- chữ kỹ năng / năng lực (cấp lv)
/**
 * { title, eff, full (tên - hiệu ứng), next (phần đổi theo cấp, cho dòng NEXT) } của hero / thú `row` ở cấp lv: hiệu ứng = mẫu desc
 * của SDData (một nguồn với cửa hàng / tài liệu) điền số SDData.skill / ability cấp đó; số + đơn vị dính liền (không ngắt dòng giữa).
 */
SDHeroes.text = function (row, lv) {
    var hero = !!row.sk, s = hero ? SDData.skill(row.id, lv) : SDData.ability(row.id, lv);
    var D = SDHeroes.DESC[s.k] || [row.name, ''], f = function (v) { var r = Math.round(v * 10) / 10; return r % 1 === 0 ? String(r) : r.toFixed(1); };
    var pc = s.k === 'points' || s.k === 'rebirth' || s.k === 'wobble' || s.k === 'soften' || s.k === 'chill' || s.k === 'haste' || s.k === 'luck';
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
    bounce: ['Jelly Bounce', '{val} candies'], heart: ['Sweet Heart', '+{val} energy every {cd}s'], dash: ['Imp Dash', 'dash {dur}s'],
    shield: ['Choco Shield', 'recharge {cd}s'], zap: ['Lemon Zap', 'magnet {dur}s, every {cd}s'], sweet: ['Sweet Spell', 'every {cd}s'],
    phase: ['Fizz Step', '{dur}s every {cd}s'], royal: ['Royal Sugar', '+{val} coins, FEVER +{dur}s'],
    vacuum: ['Sweet Pull', 'every {cd}s'], letter: ['Letter Hunt', 'every {cd}s'], heal: ['Donut Heal', '{val} every {cd}s'],
    coin: ['Coin Toss', '{val} coins every {cd}s'], giant: ['Dragon Boost', '{dur}s every {cd}s'],
    cushion: ['Soft Landing', '{val} falls per run'], points: ['Mint Bonus', '+{val}% points'], rebirth: ['Rebirth', '{val}% energy'],
    // dàn 15 hero (03/12)
    float: ['Bubble Float', 'float {dur}s'], wobble: ['Wobble Revive', '{val}% energy'], gold: ['Gold Rush', 'x2 {dur}s, every {cd}s'],
    hop: ['Cloud Hop', '{val} candies'], frost: ['Frost Time', '{dur}s every {cd}s'], bubble: ['Bubble Ride', '{dur}s every {cd}s'],
    stars: ['Meteor Storm', '{dur}s every {cd}s'],
    combo: ['Fluff Keeper', 'chain {val}s'], soften: ['Jiggle Guard', '-{val}% per hit'], cannon: ['Candy Cannon', '{val} candies every {cd}s'],
    bigcandy: ['Sugar Spout', '{val} every {cd}s'], chill: ['Cool Down', '-{val}% drain'], haste: ['Rocket Fetch', '-{val}% recharge'],
    luck: ['Lucky Horn', '+{val}% power-ups']
};

SDHeroes.T = {
    heroes: 'HEROES', pets: 'PETS', inUse: 'IN USE', equipped: 'EQUIPPED', unlock: 'UNLOCK', upgrade: 'UPGRADE', use: 'USE',
    equip: 'EQUIP', selected: 'SELECTED', maxLv: 'MAX LEVEL', lvShort: 'LV ', reach: 'Reach LV ', toUnlock: ' to unlock', skill: 'SKILL',
    level: 'LEVEL', next: 'NEXT', nextP: 'Next', gotHero: 'NEW HERO!', gotPet: 'NEW PET!', noCoins: 'Not enough coins',
    noGems: 'Not enough gems', netHero: 'Internet needed to download this hero', netPet: 'Internet needed to download this pet',
    dlFail: 'Download failed, tap to retry', loading: 'LOADING...', noNet: 'NO INTERNET',
    partner: 'Partner: ', secret: 'Secret partner: ???', cmbTitle: 'SECRET COMBO!', awesome: 'AWESOME!'
};
/** Dòng tên thẻ HEROES: 1 từ = 1 dòng; 2 từ trở lên = 2 dòng (nửa đầu làm tròn lên: "SOUR APPLE" / "IMP"). */
SDHeroes.nameLines = function (name) {
    var w = String(name).split(' '), h = Math.ceil(w.length / 2);
    return w.length > 1 ? [w.slice(0, h).join(' '), w.slice(h).join(' ')] : [String(name)];
};
/** Lề mép trên tấm kem tên -> đỉnh chữ hoa dòng tên đầu (đv): lề mockup g1 (M.nameTop px) hoặc 0,44 chữ hoa (chữ tối thiểu to hơn
 *  mockup thì lề to theo) — chữ hoa Asap 0,72 cỡ. */
SDHeroes.nameGap = function (L, M, nsz) { return Math.max(L.h(M.nameTop || 7), nsz * 0.72 * 0.44); };
// mặt vàng của nút giá (phần cao nút từ tâm: [mép trên, mép dưới], đo trên bản dựng 1111 x 500 02/12: yellowBig viền sọc kẹo
// -32 / +30 đv ở cao 86, yellow viền mảnh -34 / +33 đv ở cao 72,6; giữa hai mép ngoài của viền)
SDHeroes.BTN_FACE = { yellowBig: [0.372, -0.349], yellow: [0.468, -0.4545] };
// viền focus thẻ đang chọn (anh 02/12: "slot vàng focus đang không khớp với nền"): tấm k2.day.today cắt 9 mảnh CẢ KHUNG (giữ quầng
// sáng), góc phóng cho bo góc viền ngoài = bo góc thẻ + gw (đồng tâm với thẻ), mép viền đặc cách mép thẻ đúng gw. Số đo alpha (px
// art, runner-work/rl-s1): bo góc ngoài thẻ k5.card.* 45, bo góc lõi k2.day.today 38, mép lõi cách mép khung [trái, trên, phải, dưới]
// 03/12 ("viền focus mảnh, nhấp nháy mờ khó thấy"): dải = vạch cam + ruột vàng của tấm (mép NGOÀI vạch cam đồng tâm thẻ) + h px quầng
// vàng ngoài vạch, cắt thẳng ở mép ngoài (quầng không toả sang thẻ kề — khe giữa 2 cột chỉ ~3 đv); khung thẻ thu vào trong để ruột vàng
// hiện trong ô thẻ; thở op 225 <-> 255 (không mờ). Số đo tấm k2.day.today 218 x 216 (runner-work/rl-e): mép ngoài vạch cam cách mép
// tấm [trái, trên, phải, dưới] oe, bo góc vạch cam or (đo đường chéo 4 góc: 30,7 / 30,7 / 32,4 / 32,4).
// 07/12 (anh: "border focus vàng không khớp thẻ"): tấm gốc là ô 3D, cạnh dưới gờ cam dày 10 px (3 cạnh kia 4 px) -> dải dưới thẻ lệch hẳn;
// đổi sang k11.focus = góc trên-trái tấm đó lật gương 4 phía (tools/sd/pack_g1.py cut_focus): vạch cam đều 4 cạnh, oe / bề dày vạch đọc
// từ số đo lúc đóng gói (G1K.g1_focus.oe / .ow, harness s1 kiểm đều); bo góc vạch cam = góc trên-trái đo cũ 30,7.
SDHeroes.CARD_R = 45;
SDHeroes.FOCUS = { key: 'th.ring', cap: 96, op: [225, 255] };
/** Viền CHỌN quanh thẻ cw x ch (đv, tâm thẻ = gốc par), thẻ dựng ở hệ số g: art th_ring cùng tỉ lệ khung thẻ (bán kính đường vạch
 *  = bán kính góc ngoài khung = CARD_R px) -> plain9 k = g; vạch (tâm) trùng mép ngoài thẻ, cả mảnh nở li px mỗi phía (quầng ngoài).
 *  Node .sdR (bán kính đường vạch, đv), .sdCardR, .sdLi (đv: mép ngoài mảnh tới vạch), .sdIn = 0. */
SDHeroes.focus = function (par, cw, ch, g) {
    var F = SDHeroes.FOCUS, P = SDKit.piece('th_ring') || { li: 36, r: 45 }, kd = g / SDKit.PXU, li = P.li * kd;
    var n = SDHeroes.U.plain9(par, F.key, cw + 2 * li, ch + 2 * li, { z: 3, cap: F.cap, k: g, full: true });
    n.sdR = P.r * kd; n.sdCardR = SDHeroes.CARD_R * kd; n.sdLi = li; n.sdIn = 0;
    return n;
};
/** THẺ THEO HẠNG t ('D'..'S') cỡ w x h (đv, tâm = gốc par), hệ số g. 09/12 lần 2 (anh: "xấu quá, ô viền quá dày, giữ form như cũ"):
 *  khung MỎNG k5 cũ (9 mảnh, cap 68, k = g) màu theo hạng — D xám, C xanh lá (th_k5_C xoay sắc từ k5 xanh dương), B xanh dương, A tím,
 *  S vàng; B / A / S lòng thẻ phủ hoa văn Codex (th_p_<t>: B sọc chéo, A tia tím, S tia vàng + sao) trong khuôn bo góc lòng khung;
 *  A / S vệt sáng th_shine lướt chéo trong cùng khuôn mỗi TIER_FX[t].shine giây; S quầng th_halo sau thẻ thở + 3 sao lấp lánh. */
SDHeroes.TIER_CARD = { D: 'k5.card.grey', C: 'th.k5.C', B: 'k5.card.blue', A: 'k5.card.purple', S: 'k5.card.gold' };
SDHeroes.K5_IN = 19;          // px khung k5: mép ngoài -> lòng (viền + gờ sáng)
SDHeroes.TIER_FX = { B: { pat: true }, A: { pat: true, shine: 3.4 }, S: { pat: true, shine: 2.4, halo: true, stars: 3 } };
SDHeroes.tierCard = function (par, t, w, h, g) {
    if (!SDHeroes.TIER_CARD[t]) t = 'C';
    var node = new cc.Node(), kd = g / SDKit.PXU;
    if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
    par.addChild(node, 1);
    node.sdW = w; node.sdH = h;
    node.frame = SDHeroes.U.plain9(node, SDHeroes.TIER_CARD[t], w, h, { z: 0, cap: 68, k: g });
    var FX = SDHeroes.TIER_FX[t];
    if (!FX) return node;
    if (FX.halo) {
        var gi = (SDKit.piece('th_halo') || { gi: 42 }).gi * kd;
        var ha = SDHeroes.U.plain9(node, 'th.halo', w + 2 * gi, h + 2 * gi, { z: -1, cap: 96, k: g, full: true });
        ha.setOpacity(150);
        ha.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(1.1, 235).easing(cc.easeSineInOut()), cc.fadeTo(1.1, 130).easing(cc.easeSineInOut()))));
        node.halo = ha;
    }
    // lòng khung: chữ nhật bo góc (bán kính góc lòng, 6 điểm mỗi góc)
    var ins = SDHeroes.K5_IN * kd, iw = w - 2 * ins, ih = h - 2 * ins, rr = Math.max(3, (SDHeroes.CARD_R - SDHeroes.K5_IN) * kd), host = node;
    if (typeof cc.ClippingNode === 'function' && typeof cc.DrawNode === 'function') {
        var st = new cc.DrawNode(), pts = [], cx = [iw / 2 - rr, -iw / 2 + rr, -iw / 2 + rr, iw / 2 - rr], cy = [ih / 2 - rr, ih / 2 - rr, -ih / 2 + rr, -ih / 2 + rr], i, j;
        for (i = 0; i < 4; i++) for (j = 0; j <= 5; j++) {
            var a = (i * 90 + j * 18) * Math.PI / 180;
            pts.push(cc.p(cx[i] + Math.cos(a) * rr, cy[i] + Math.sin(a) * rr));
        }
        var wc = cc.color(255, 255, 255, 255);
        st.drawPoly(pts, wc, 0, wc);
        host = new cc.ClippingNode(st);
        node.addChild(host, 1);
    }
    if (FX.pat) {
        var pt = SDArt.sprite('th.p.' + t), pc = SDUi.contentPx('th.p.' + t);
        pt.setScale(iw / pc.w, ih / pc.h);
        host.addChild(pt, 0);
        node.pat = pt;
    }
    if (FX.shine && host !== node) {
        var sh = SDArt.sprite('th.shine'), sc = SDUi.contentPx('th.shine'), sk = h * 1.25 / sc.h;
        if (sh.setBlendFunc) sh.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        sh.setScale(sk); sh.setOpacity(210);
        host.addChild(sh, 1);
        var x0 = -w * 0.5 - sc.w * sk * 0.5, x1 = w * 0.5 + sc.w * sk * 0.5;
        sh.setPosition(x0, 0);
        sh.runAction(cc.repeatForever(cc.sequence(cc.delayTime(FX.shine * (0.5 + Math.random() * 0.5)), cc.moveTo(0.55, cc.p(x1, 0)).easing(cc.easeSineInOut()),
                                                  cc.callFunc(function () { sh.setPosition(x0, 0); }))));
        node.shine = sh;
    }
    for (var q = 0; q < (FX.stars || 0); q++) {
        var tw = SDArt.sprite('fx.twinkle'), tk = tw.sdK || 1, side = q % 2 ? 1 : -1;
        tw.setPosition(side * w * (0.3 + Math.random() * 0.2), h * (0.42 - q * 0.36));
        tw.setScale(0); tw.setOpacity(255);
        node.addChild(tw, 4);
        tw.runAction(cc.repeatForever(cc.sequence(cc.delayTime(0.4 + q * 0.55 + Math.random() * 0.4), cc.spawn(cc.scaleTo(0.3, tk * 0.9), cc.rotateBy(0.6, 90)),
                                                  cc.scaleTo(0.3, 0), cc.delayTime(0.6 + Math.random() * 0.6))));
    }
    return node;
};
// khung thẻ kit5 theo độ hiếm (anh chốt: teal khởi đầu, xám thường, lam hiếm, tím sử thi, vàng huyền thoại)
SDHeroes.CARD = { starter: 'k5.card.teal', common: 'k5.card.grey', rare: 'k5.card.blue', epic: 'k5.card.purple', legendary: 'k5.card.gold' };
// icon hàng năng lực PETS theo loại năng lực (mockup g2: icon riêng của năng lực — hình kit có sẵn gần nghĩa nhất)
SDHeroes.ABIC = { vacuum: 'k2.ic.magnet', letter: 'it.L0', heal: 'k2.ic.heart', coin: 'k2.ic.coin', giant: 'it.G', cushion: 'k2.ic.wing',
                  points: 'k2.ic.star', rebirth: 'k2.ic.heartBolt',
                  // thú mới 03/12: icon kit có sẵn gần nghĩa nhất (chờ icon riêng nếu anh muốn)
                  combo: 'k2.ic.bear', soften: 'k2.ic.heart', cannon: 'k2.ic.rocket', bigcandy: 'k2.ic.drop', chill: 'k2.ic.watch',
                  haste: 'k2.ic.bolt', luck: 'k2.ic.gift' };
SDHeroes.GY_MAX = 1.3;      // màn hẹp: dọc giãn tối đa 1,3 lần ngang (chữ tối thiểu đủ chỗ, khối không lọt thỏm giữa hai dải trống)
/** Tên thú kiểu mockup g2 ("Cupcake Bee", "Choco-Mint Penguin"): chữ hoa đầu mỗi từ / mỗi vế gạch nối. */
SDHeroes.title = function (s) {
    return String(s).toLowerCase().replace(/(^|[\s-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
};

// px mockup (g1_heroes 1672 x 941 / g2_pets 1536 x 1024; đo bằng script runner-work/phaseB/R/*.py): [tâm x, tâm y, rộng, cao];
// 03/12 (anh "title rất hay ghép sai"): panel = mép NGOÀI viền khung đo ĐIỂM ẢNH (trên / dưới đoạn thẳng), plate = thân tấm (TB
// 10..90 % bề ngang) — runner-work/daily2/mock_plates.py; harness platePlace kiểm tâm tấm so mép trên khung lệch <= 1 % cao khung.
// cỡ chữ = đv ở g = 1 (đo chiều cao chữ hoa bằng chính font Asap). Trong thẻ: px từ MÉP TRÊN thẻ (x: từ tâm thẻ).
SDHeroes.M = {
    heroes: {
        sc: [9, 50, 1662, 923], top: 178, bot: 923,
        panel: [495, 550.5, 960, 719], plate: [503, 261.25, 556, 75.7], title: [517, 259.5], titleSz: 32.5, crown: [302, 707.5, 259, 50],
        cols: [179, 395, 607, 821], rowsY: [446, 736.5], card: [210, 266, 266], glow: 12, gridIn: 18,
        // hàng 1 / hàng 2 (mockup vẽ hàng 2 dồn lên ~14 px): mép trên tấm tên, tên 1 dòng, tên 2 dòng, tâm viên đáy, tâm ổ khoá
        // (đo lại 02/12 runner-work/rl-s1/m_card2.py: mép ngoài tấm kem 182 / 166, chữ hoa dòng 1 189-205 / 173-189, dòng 2 211-227 /
        // 196-211 -> lề trên tấm -> chữ 7 px, nameTop)
        cin: [{ plate: 182, n1: 205.5, n2: [197, 219], pill: 249, lock: 168.5 },
              { plate: 166, n1: 192, n2: [181, 203.5], pill: 236, lock: 155.5 }], nameTop: 7,
        plateIn: [10, 9], nameSz: 15.0, name2Sz: 13.7, pill: [150, 35], pillSz: 14.1, useSz: 15.0, coin: [7, 30.5],
        lock: [68, 41], imgFeet: 184, imgTop: 12, imgH: 170, imgX: 0,
        tagAt: [-8, 8, 40],          // huy hiệu hạng: [lề x px từ mép thẻ (âm = góc trái), lề y từ mép trên, cao px] (không có trong mockup)
        // bục (mockup g1; script runner-work/heroes: tâm x khớp cung trên ped_arc.py 1254,1, mút viền + mép trên đọc lưới phóng 12x
        // grid.py): elip MẶT TRÊN [tâm x, tâm y, rộng, cao] — đáy loe bục kit9 ra 449 px = mockup;
        // hero: TÂM CHÂN = tâm mặt bục + stand (HEROES 0: đứng giữa — mockup vẽ lệch trái 3 px), đáy chân = feet[1]; thú neo feet + petAt
        // anh 02/12 ("bệ đứng lơ lửng, đổi bảng kĩ năng lên trên, nhân vật và bục bên dưới"): cụm phải đảo dọc so với mockup — hộp kỹ
        // năng (cỡ / bố cục trong hộp đo mockup, dời lên: đỉnh hộp ngang đỉnh khung trái + 14) ở TRÊN; bục + hero + biển tên (khoảng
        // cách nhau giữ như mockup) dời XUỐNG cho đáy biển tên cách nút 6 px — mặt bục nằm dưới chân tường nền (sàn), không lơ lửng.
        // Hero cao tối đa như mockup, đỉnh hình (cả khung vẫy) không lên quá đáy hộp kỹ năng - 6 px (_fitHero).
        face: [1254, 665, 410, 55], stand: 0,
        feet: [1254, 677], heroH: 341.5, petH: 277, petAt: [0.75, 0.805],
        name: [1260.5, 722, 400, 65], tagSz: 19.9, tagGap: 25, tagY: 2,
        // hộp thông tin GỌN 03/12 (_detail): đỉnh hộp = đỉnh M.info cũ (ngang đỉnh khung trái), cao tính theo nội dung; ib = [lề trên /
        // dưới, khe 2 hàng, cao icon, tâm x icon, chữ từ x .. tới x, cỡ chữ hàng 1, cao thanh, lề lòng thanh, cỡ "n / 10", cỡ chữ cấp
        // sau, thanh ngắn nhất, khe thanh -> chữ] (px mockup g1)
        ib: { pad: 9, gap: 5, tile: 32, tileX: 1032, txtX: 1062, txtR: 1576, sz: 15.3, barH: 30, barIn: 2, barSz: 13.6, nSz: 13.6, barMin: 150, nGap: 12 },
        info: [1296.5, 282, 601, 180], tile: [1048, 43], rowY: [224.5, 282.5, 339], labX: 1093, labSz: 16.9,
        divX: 1215.5, divH: 42, sepY: [254.5, 311], sepX: [1005, 1588], sepT: 3, valX: 1241, valR: 1590, valSz: 15.3, valStep: 26.5,
        bar: [1236, 1578, 30, 2], barSz: 13.6,
        btnL: [1186, 835, 393, 150], btnT1: [4, -31], btnSz: 27.0, btnT2: [0.5, 19.5], btnNSz: 30.2, btnIcH: 51, btnGap: 16, btnPad: 40,
        // mockup g1 (mặt vàng 117 px): dòng 1 tâm 0,231 / dòng 2 tâm 0,667 / icon 0,436; bản dựng trước 02/12 0,234 / 0,677 — anh muốn
        // chữ thấp xuống: dòng 1 tâm 0,29 (lề trên mặt 0,17 thay 0,1 — mặt nút sọc kẹo thấp hơn mockup, chữ trông sát viền), cụm thu 10 %
        btnF: [0.29, 0.38, 0.70, 0.43, 0.40],
        btnR: [1502, 836.5, 227, 117], btnRT: [0.5, -3], btnRSz: 28.1
    },
    pets: {
        sc: [8, 70, 1527, 952], top: 195, bot: 945,
        panel: [457.5, 600.5, 885, 665], plate: [473.5, 241.45, 387, 99.9], title: [478, 234.5], titleSz: 41.4, crown: [347, 607, 236.5, 46, 55.4],
        fan: [252.5, 698, 226.5, 69],
        cols: [161, 366, 568, 767], rowsY: [470.5, 759.5], card: [199, 281, 264], glow: 12, gridIn: 18, inset: 8,
        // tâm viên đáy (px từ mép trên thẻ) theo hàng; tên / viên Lv tính lên từ viên đáy (đo mockup)
        pin: [253, 233], lvUp: 41, nameOwnUp: 74.5, name2OwnUp: [95, 68.5], nameUp: 56.5, name2Up: [67.5, 41],
        nameSz: 15.9, name2Sz: 16.0, lvSz: 15.6, pillLv: [64, 34], pill: [163, 34], pillSz: 15.7, price: [175, 36], priceSz: 19.0,
        coin: [12.5, 40],
        imgY: 81, imgH: 124, imgMax: 150, lock: [4, 31, 43],
        tagAt: [-8, 8, 40],
        // bục mockup g2 [tâm x, tâm y, rộng, cao mặt trên]; Gummy đứng LỆCH TRÁI tâm bục 38 px (tâm chân 1138,5 — chừa chỗ thú bay phải)
        // anh 02/12: như HEROES — hàng năng lực + thanh cấp lên TRÊN (đỉnh hộp = đỉnh khung trái + 5), bục + hero + thú + biển tên XUỐNG
        // (đáy biển tên cách nút 6 px)
        face: [1176.5, 675, 453, 64.5], stand: -38,
        feet: [1116, 677.5], heroH: 320, petH: 330, petAt: [0.606, 0.514],
        name: [1183.5, 743, 433, 64], tagSz: 21.6, tagGap: 27, tagY: 0.5,
        // hộp thông tin GỌN 03/12 (như HEROES): hàng năng lực + thanh cấp sọc xanh mảnh TRONG hộp (px mockup g2)
        ib: { pad: 9, gap: 5, tile: 38, tileX: 950, txtX: 984, txtR: 1480, sz: 17.0, barH: 34, barSz: 15.6, nSz: 15.6, barMin: 0, nGap: 0 },
        info: [1208, 243, 590, 86], icon: [990, 243, 50], divX: 1067, divH: 58, valX: 1084, valR: 1490, valSz: 17.0,
        bar: [1208.5, 325, 547, 56], barT: [-3.5, -1.5], barSz: 18.8,
        btnL: [1064, 850, 303, 128], btnT1: [5, -22], btnSz: 25.3, btnT2: [2.25, 24.5], btnNSz: 25.7, btnIcH: 46, btnGap: 13, btnPad: 30,
        // mockup g2 (mặt vàng 124 px): dòng 1 tâm 0,282 (cỡ chữ hoa 0,242), dòng 2 tâm 0,653, icon 0,387 — bản dựng trước 0,313 / 0,716
        btnF: [0.30, 0.378, 0.675, 0.384, 0.387],
        btnR: [1368, 853, 288, 143], btnRT: [2, -1.5], btnRSz: 32.6
    }
};

// thẻ đang tải / mất mạng (mockup kit10/mock_dl.png, đo z_ring / z_badge): vòng rộng w x bề ngang thẻ, mép trên cách mép trên thẻ top px,
// đáy cách mép trên tấm tên bot px (px mockup, theo giãn dọc); huy hiệu / icon thử lại = phần đường kính vòng; chữ % = pct x vòng;
// ảnh tối + nhạt dim = [r, g, b, độ đặc]; viền chữ % đỏ sẫm, chữ NO INTERNET đỏ
SDHeroes.DL = { w: 0.74, top: 30, bot: 3, badge: 0.81, badgeDy: 0.02, retry: 0.39, pct: 0.31, dim: [120, 108, 132, 200],
                edge: [128, 16, 28], red: [214, 30, 44] };
// bán kính giữa dải ruột / đường kính ngoài, đường kính đầu tròn / đường kính ngoài (đo tờ kit_dl: ruột trong 133,4 ngoài 205 / 407 px)
SDHeroes.RING = { mid: 0.4157, cap: 0.16 };
/** Vòng tiến độ kẹo (kit10): rãnh kem viền nâu < ruột hồng đỏ cc.ProgressTimer RADIAL (12 giờ, chiều kim đồng hồ — đặt cỡ một lần,
 *  CẤM scale ruột theo %) < 2 đầu tròn (đầu + cuối cung). Đường kính ngoài D (đv), tâm = gốc node. Codex vẽ vòng hơi bầu dục -> phóng
 *  riêng ngang / dọc cho hộp nội dung đúng D x D, neo = tâm hộp nội dung. Trả { node, fill, track, caps, setPct(0..100), rm }. */
SDHeroes.ring = function (par, D, z) {
    var n = new cc.Node();
    if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
    par.addChild(n, z || 6);
    var fit = function (sp, key) {
        var A = SDKit.A[key], g = SDKit.piece(A.f), fs = SDArt.frameSize(SDArt.frame(A.f));
        if (g) {
            sp.setAnchorPoint((g.bx0 + g.bx1) * 0.5 / fs.w, 1 - (g.by0 + g.by1) * 0.5 / fs.h);
            sp.setScale(D / (g.bx1 - g.bx0), D / (g.by1 - g.by0));
        }
        sp.setPosition(0, 0);
        return sp;
    };
    var tr = fit(SDArt.sprite('k10.ring.track'), 'k10.ring.track');
    n.addChild(tr, 0);
    var fA = SDKit.A['k10.ring.fill'], fg = SDKit.piece(fA.f), ffs = SDArt.frameSize(SDArt.frame(fA.f));
    var pt = fit(new cc.ProgressTimer(SDArt.spriteF(fA.f)), 'k10.ring.fill');
    pt.setType(cc.ProgressTimer.TYPE_RADIAL);
    // tâm quét = tâm hộp nội dung vòng (= neo), không phải tâm khung
    if (fg) pt.setMidpoint(cc.p((fg.bx0 + fg.bx1) * 0.5 / ffs.w, 1 - (fg.by0 + fg.by1) * 0.5 / ffs.h));
    n.addChild(pt, 1);
    var rm = D * SDHeroes.RING.mid, cd = D * SDHeroes.RING.cap, caps = [], i;
    for (i = 0; i < 2; i++) caps.push(SDHeroes.U.spr(n, 'k10.ring.cap', 0, rm, { h: cd }, 2));
    var last = -1;
    var setPct = function (p) {
        p = Math.max(0, Math.min(100, p));
        if (Math.abs(p - last) < 0.05) return;
        last = p;
        pt.setPercentage(p);
        var a = p / 100 * Math.PI * 2;
        caps[1].setPosition(rm * Math.sin(a), rm * Math.cos(a));
        caps[0].setVisible(p > 0); caps[1].setVisible(p > 0);
    };
    setPct(0);
    return { node: n, fill: pt, track: tr, caps: caps, setPct: setPct, rm: rm };
};

// ====================================================================== tiện ích dùng chung màn S1 (SDReady, SDDaily)
SDHeroes.U = (function () {
    /**
     * px mockup -> đv màn. M.sc = màn mockup [x0, y0, x1, y1]; M.box = [x0, x1] bề ngang bố cục; M.top..M.bot = bề dọc bố cục.
     * gx = thu ngang khi màn hẹp (bố cục cả khối vào giữa màn), gy = thu dọc khi không đủ chỗ dưới thanh trên; khung / thẻ giãn theo
     * gx / gy riêng (w / h), hình + icon thu đều g = min(gx, gy) (s), chữ = cỡ mockup x g nhưng không dưới MIN_TXT (t).
     */
    function Lay(scr, M) {
        var K = 500 / (M.sc[3] - M.sc[1]), barB = scr._barB();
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
    /**
     * Bố cục HEROES / PETS (anh 02/12: giống mockup HOÀN TOÀN + mọi cỡ màn): px mockup -> đv. Đúng tỉ lệ màn mockup (M.sc) = trùng khít.
     * Màn hẹp hơn: thu đều g = (W - 2 S) / bề ngang màn mockup (khung / thẻ / hình / chữ cùng tỉ lệ), dọc giãn gy <= GY_MAX x g khi
     * còn chỗ dưới thanh trên (chữ giữ >= MIN_TXT có chỗ, không hai dải trống to). Màn dài hơn: g = 1, phần dư làm lề mỗi bên
     * (SDLobby.MG như sảnh), còn lại thành khe giữa khối TRÁI (X: khung + thẻ, neo trái) và khối PHẢI (XR: bục, hero, hộp, nút, neo
     * phải). Dọc: tâm khối [M.top, M.bot] giữ đúng chỗ mockup, đẩy vào [0, đáy thanh trên - 6].
     */
    function Lay2(scr, M) {
        var K = 500 / (M.sc[3] - M.sc[1]), barB = scr._barB(), S = scr.S, W = scr.W;
        var Wc = (M.sc[2] - M.sc[0]) * K, Hc = (M.bot - M.top) * K, avTop = barB - 6;
        this.gx = Math.min(1, (W - 2 * S) / Wc);
        this.g = Math.min(this.gx, avTop / Hc);
        this.gy = Math.min(1, avTop / Hc, this.g * SDHeroes.GY_MAX);
        this.K = K; this.k = K * this.g; this.kx = this.k; this.ky = K * this.gy;
        var extra = Math.max(0, W - 2 * S - Wc * this.g);
        this.mg = extra * SDLobby.MG;
        this.xL = S + this.mg; this.xR = W - S - this.mg;
        this.sc0 = M.sc[0]; this.sc2 = M.sc[2];
        var mid = (M.top + M.bot) * 0.5, cy = (M.sc[3] - mid) * K, half = (M.bot - M.top) * 0.5 * this.ky;
        if (cy + half > avTop) cy = avTop - half;
        if (cy - half < 0) cy = half;
        this.cy = cy; this.mid = mid;
    }
    Lay2.prototype.X = function (px) { return this.xL + (px - this.sc0) * this.k; };
    Lay2.prototype.XR = function (px) { return this.xR - (this.sc2 - px) * this.k; };
    Lay2.prototype.Y = function (py) { return this.cy + (this.mid - py) * this.ky; };
    Lay2.prototype.w = function (px) { return px * this.kx; };
    Lay2.prototype.h = function (py) { return py * this.ky; };
    Lay2.prototype.s = function (px) { return px * this.k; };
    Lay2.prototype.t = function (sz) { return Math.max(SDLobby.MIN_TXT, sz * this.g); };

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
        if (o.full || o.cut) g = null;          // o.full: cả khung (gồm quầng / bóng ngoài hộp nội dung); o.cut [trái, trên, phải, dưới] px cắt bớt
        var r = fr.getRect(), bx0 = g ? g.bx0 : 0, by0 = g ? g.by0 : 0, cw = g ? g.bx1 - g.bx0 : r.width, ch = g ? g.by1 - g.by0 : r.height;
        if (o.cut) { bx0 = o.cut[0]; by0 = o.cut[1]; cw = r.width - o.cut[0] - o.cut[2]; ch = r.height - o.cut[1] - o.cut[3]; }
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
                // mảnh giữa phủ lấn 0,6 đv mỗi phía dưới góc / cạnh: khối thu lẻ (popup fit) không hở vạch sáng ở đường nối mảnh
                var ov = (i === 1 ? 1.2 : 0), ovy = (j === 1 ? 1.2 : 0);
                sp.setScale((W2[i] + ov) / sw, (H2[j] + ovy) / sh);
                sp.setPosition(X[i] - ov * 0.5, Y[j] + ovy * 0.5);
                node.addChild(sp, i === 1 && j === 1 ? 0 : 1);
            }
        }
        return node;
    }

    // màu viên -> bộ mảnh: vàng (IN USE / EQUIPPED / giá thú), kem viền vàng (READY / DAILY), kem mềm viền nâu nhạt (thẻ HEROES /
    // PETS mockup g1 g2: giá, Lv.N, khoá cấp — tờ Codex kitR)
    var PILL = { yellow: 'tabOn', cream: 'pillCream', soft: 'pillSoft' };
    /** Viên chữ: 'yellow' (tab vàng: IN USE / EQUIPPED), 'cream' / 'soft' (Lv.N) — chữ nâu đỏ giữa mặt viên. */
    function tagPill(par, text, w, h, color, size) {
        var n = SDUi.hslice(par, PILL[color] || 'pillCream', w, { h: h, z: 5 });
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

    /**
     * Viên giá / khoá cấp kiểu mockup (g1 "(xu) 1,500" viên kem, g2 "(xu) 1200" viên vàng): cụm icon + khe + chữ nâu đỏ CANH GIỮA viên
     * (đo mockup: cụm lệch tâm <= 2 px); M.coin = [khe px, cao icon px]. Chữ không lọt thì thu tối đa tới MIN_TXT. Trả node .lb .ic.
     */
    function iconPill(par, color, key, text, w, h, size, M, L) {
        var n = SDUi.hslice(par, PILL[color] || 'pillCream', w, { h: h, z: 5 });
        var ih = Math.min(L.s(M.coin[1]), n.sdH * 1.25), iw = SDUi.contentPx(key).w * ih / SDUi.contentPx(key).h, gap = L.s(M.coin[0]);
        var l = lab(n, text, size, 0, size * 0.01, {}, 4), tw = l.textW(), room = w - n.sdH * 0.5 - iw - gap;
        if (tw > room) { l.setScale(Math.max(SDLobby.MIN_TXT / size, room / tw)); tw *= l.getScale(); }
        var x0 = -(iw + gap + tw) * 0.5;
        var ic = spr(n, key, x0 + iw * 0.5, 0, { h: ih }, 4);
        l.setPositionX(x0 + iw + gap + tw * 0.5);
        n.lb = l; n.ic = ic;
        return n;
    }

    /**
     * Thanh 3 lớp kiểu mockup g1 (ENERGY / SPEED): rãnh XÁM NHẠT kit5 (trkLight, viên kéo) < ruột cc.ProgressTimer TYPE_BAR (bộ fill
     * kit2, đặt cỡ = lòng rãnh một lần — CẤM scale ruột theo %). Tâm (x, y), rộng w, cao h, lề lòng inset (đv). Trả { node, setPct }.
     */
    function lightBar(par, x, y, w, h, inset, fillName, pct, z) {
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.setPosition(x, y);
        par.addChild(node, z || 4);
        var tr = SDUi.hslice(node, 'trkLight', w, { h: h, z: 0 });
        var fg = SDKit.slice(fillName), fs = SDArt.spriteF(fg.parts.F[0]);
        var pt = new cc.ProgressTimer(fs);
        pt.setType(cc.ProgressTimer.TYPE_BAR);
        pt.setMidpoint(cc.p(0, 0.5));
        pt.setBarChangeRate(cc.p(1, 0));
        var fw = fg.bx1 - fg.bx0, fh = fg.by1 - fg.by0;
        pt.setAnchorPoint((fg.bx0 + fg.bx1) * 0.5 / fg.w, 1 - (fg.by0 + fg.by1) * 0.5 / fg.h);
        pt.setScale((w - 2 * inset) / fw, (tr.sdH - 2 * inset) / fh);
        node.addChild(pt, 1);
        var last = -1;
        var setPct = function (p) {
            p = Math.max(0, Math.min(100, p));
            if (Math.abs(p - last) < 0.25) return;
            last = p;
            pt.setPercentage((fg.bx0 + fw * p / 100) / fg.w * 100);
        };
        setPct(pct || 0);
        node.sdW = w; node.sdH = tr.sdH;
        return { node: node, fill: pt, track: tr, setPct: setPct };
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
    /** Khối chữ trái nhiều dòng (tối đa n) căn giữa theo dọc quanh y, bắt đầu x, rộng maxW; cao tối đa hMax (thu bước dòng);
     *  pitch = bước dòng (đv, mặc định 1,12 cỡ chữ — mockup g1 "Choco Shield ... / every 30 s": 26,5 px). */
    function block(par, text, size, x, y, maxW, n, hMax, pitch) {
        var node = new cc.Node();
        if (node.setCascadeOpacityEnabled) node.setCascadeOpacityEnabled(true);
        node.setPosition(x, y);
        par.addChild(node, 4);
        var lines = wrap(text, size, maxW, n), step = Math.min(pitch || size * 1.12, (hMax || 1e9) / Math.max(1, lines.length)), i;
        node.lines = [];
        for (i = 0; i < lines.length; i++) node.lines.push(lab(node, lines[i], size, 0, ((lines.length - 1) * 0.5 - i) * step, { ax: 0 }, 1));
        node.sdW = maxW;
        return node;
    }

    /** Chữ bay báo nhanh gần node (1,3 s), cỡ >= MIN_TXT; z (tuỳ chọn) = lớp (trên popup: SDUi.Z_POP + ...). */
    function toast(scr, text, near, z) {
        var p = near ? near.getParent().convertToWorldSpace(near.getPosition()) : cc.p(scr.W * 0.5, scr.HH * 0.5);
        var l = SDArt.label(text, Math.max(SDLobby.MIN_TXT, 17), {});
        var hw = l.textW() * 0.5 + 10;
        l.setPosition(Math.max(scr.S + hw, Math.min(scr.W - scr.S - hw, p.x)), Math.max(30, Math.min(scr.HH - 70, p.y + 30)));
        scr.addChild(l, z || 900);
        l.runAction(cc.sequence(cc.moveBy(0.25, cc.p(0, 10)), cc.delayTime(0.9), cc.fadeOut(0.3), cc.removeSelf()));
        scr.lastToast = text;
        return l;
    }

    /**
     * Lời báo dạng viên kem (mockup thẻ tải riêng kit10/mock_dl.png: "Internet needed to download this hero" trong viên kem chữ nâu đỏ
     * ngay trên mép trên thẻ): viên pillSoft dài theo chữ, đáy viên chạm mép trên node `near` (dy = nửa cao node, đv), canh giữa node,
     * giữ trong màn; bung nhẹ, đứng 1,8 s rồi mờ (cả khối: cascade). Một viên mỗi màn (viên cũ gỡ). scr.lastToast = chữ.
     */
    function tip(scr, text, near, dy) {
        var p = near.getParent().convertToWorldSpace(near.getPosition()), sz = SDLobby.MIN_TXT;
        // viên cũ còn sống (cờ _tip xoá trong callFunc trước removeSelf — không hỏi getParent node đã nhả: Invalid Native trên JSB)
        if (scr._tip) { scr._tip.removeFromParent(true); scr._tip = null; }
        var h = sz * 1.9, w = textW(text, sz) + h * 1.2;
        var n = SDUi.hslice(null, 'pillSoft', w, { h: h });
        var hw = n.sdW * 0.5 + 4;
        n.setPosition(Math.max(scr.S + hw, Math.min(scr.W - scr.S - hw, p.x)), Math.min(scr.HH - n.sdH, p.y + (dy || 0) + n.sdH * 0.5 - 2));
        scr.addChild(n, 900);
        n.lb = lab(n, text, sz, 0, n.sdH * 0.04, {}, 4);
        n.setScale(0.8);
        n.runAction(cc.sequence(cc.scaleTo(0.16, 1).easing(cc.easeBackOut()), cc.delayTime(1.8), cc.fadeOut(0.3),
            cc.callFunc(function () { if (scr._tip === n) scr._tip = null; }), cc.removeSelf()));
        scr._tip = n;
        scr.lastToast = text;
        return n;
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

    /** Xu / ngọc bay từ điểm `from` (đv màn) lên icon thanh trên rồi số đếm từ (P - n) lên P. kind 'coin' | 'gem'; o (tuỳ chọn) =
     *  { cnt: số đồng (mặc định 3-8 theo n), k: cỡ đồng x cỡ icon kit (mặc định 1,1), spread: bung ra quanh điểm đầu (đv, 46) }. */
    function fly(scr, kind, n, from, o) {
        o = o || {};
        var P = scr.P, cur = kind === 'gem' ? scr.gems : scr.coins, key = kind === 'gem' ? 'ui.gem' : 'ui.coin', K = o.k || 1.1, SP = o.spread || 46;
        var to = cur.icon.getParent().convertToWorldSpace(cur.icon.getPosition()), cnt = o.cnt || Math.max(3, Math.min(8, Math.round(n / 40) + 3)), i;
        // scr.cnt kiểu khác (sảnh đếm số lúc bung: không có .d) -> bắt đầu lượt đếm mới
        var val = kind === 'gem' ? P.gems : P.coins, c = scr.cnt && scr.cnt.d ? scr.cnt : { t: -0.55 - cnt * 0.05, d: 0.7 };
        c[kind] = [Math.max(0, val - n), val];
        if (c.t > 0) c.t = -0.55;
        scr.cnt = c;
        for (i = 0; i < cnt; i++) {
            var s = SDArt.sprite(key), k = s.sdK * K, ang = (i / cnt - 0.5) * 2.4;
            s.setPosition(from.x, from.y);
            s.setScale(k * 0.4);
            scr.addChild(s, SDUi.Z_POP + 300);
            s.runAction(cc.sequence(cc.delayTime(i * 0.05), cc.spawn(cc.moveBy(0.22, cc.p(Math.sin(ang) * SP, SP * 0.65 + Math.cos(ang) * SP * 0.35)), cc.scaleTo(0.22, k)),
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

    return { Lay: Lay, Lay2: Lay2, spr: spr, lab: lab, plain9: plain9, tagPill: tagPill, lockPill: lockPill, iconPill: iconPill,
             lightBar: lightBar, textW: textW, wrap: wrap,
             fitLines: fitLines, block: block, toast: toast, tip: tip, sparkle: sparkle, countStep: countStep, fly: fly, countLabel: countLabel };
})();

// ====================================================================== bục + hero + thú TO (HEROES / PETS / READY / DAILY)
/**
 * Bục (o.ped: 'k2.pedestal' READY / DAILY: tâm (o.pedX, o.pedY) rộng o.pedW | 'k9.ped' HEROES / PETS: o.top = { x, y, w, h } elip MẶT
 * TRÊN, neo + phóng riêng ngang / dọc theo SDKit.GS.ped) + hero đang hiện đứng chân (o.x, o.y) — o.stand: o.x là TÂM CHÂN (SDHeroes.feetDx
 * mỗi khung, kể cả khung vẫy), không thì là neo đầu; thú theo (o.petX, o.petY) nếu có — cao o.h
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
/** Đỉnh hình cao nhất (đv trên chân, khung đứng + vẫy) trong 15 hero khi hero cao h (đv, G.lH) — mỗi hero nhân hệ số cân cỡ thân. */
SDHeroes.topMax = function (h) {
    // SZ.top = đỉnh hình trên neo chân (px khung, đo sẵn bởi size15.py): không cần nạp trang hero khác
    var Hs = SDData.HEROES, T = SDSkins.SZ.top || {}, t = 0, i;
    for (i = 0; i < Hs.length; i++) {
        var H = SDSkins.hero(Hs[i].id), k = H.lk * h / H.lh;
        t = Math.max(t, T[Hs[i].id] !== undefined ? T[Hs[i].id] * k : SDIdle.topOf(H.idle.f[0], k));
    }
    return t;
};
/** Hệ số cân cỡ thân lớn nhất dàn (SDSkins.szL): ảnh thẻ hero thu cơ sở theo hệ số này — hero to nhất vừa khít chỗ cũ. */
SDHeroes.szMax = function () {
    var Hs = SDData.HEROES, m = 1, i;
    for (i = 0; i < Hs.length; i++) m = Math.max(m, SDHeroes.cardK(Hs[i].id));
    return m;
};
/** Hệ số ảnh thẻ hero = SDSkins.szL x GC.lm (khung sảnh hero cao đóng to hơn theo pack_heroes LB_MUL — thẻ to theo cùng tỉ lệ). */
SDHeroes.cardK = function (hid) {
    return SDSkins.szL(hid) * ((GC.lm && GC.lm[hid]) || 1);
};
/** Cao cơ sở của thú trên bục READY / DAILY (cỡ bục cũ, trước 02/12): thú không to / dời theo hero. */
SDHeroes.petBaseH = function (L, mockH) { return Math.min(SDSkins.G.lH * L.g, L.s(mockH)); };
/** Bục k2.pedestal (READY / DAILY, 467 x 206 px): chỗ đặt ĐÁY CHÂN hero so với tâm hình [dx, dy lên] / bề ngang hình. Lòng kem
 *  (mặt trên) x 54-411, y 24-103 -> tâm elip 232,5 / 63,5; đáy chân thấp hơn tâm elip 0,218 x cao elip (17 px) như bục HEROES (M.feet
 *  12 dưới M.face, cao 55) để khối chân nằm giữa mặt bục. Anh 02/12: "chân ở giữa bục cho cảm giác nhân vật ở giữa". */
SDHeroes.K2_FACE = [-0.0021, 0.0477];
/** Tâm mặt trên bục k2 có tâm hình (cx, cy) rộng w (đv). */
SDHeroes.k2Face = function (cx, cy, w) { return { x: cx + SDHeroes.K2_FACE[0] * w, y: cy + SDHeroes.K2_FACE[1] * w }; };
/** Tâm chân - neo (px khung) của khung sảnh hero `f` (SDKit.GS.feet, tools/sd/pack_stage.py); khung chưa đo -> 0 (đứng theo neo). */
SDHeroes.feetDx = function (f) {
    var v = SDKit.GS && SDKit.GS.feet ? SDKit.GS.feet[f] : undefined;
    return typeof v === 'number' ? v : 0;
};
/** Bục kit9: neo = tâm elip MẶT TRÊN (SDKit.GS.ped.top), phóng riêng ngang / dọc cho mặt trên đúng t.w x t.h (đv) tại (t.x, t.y). */
SDHeroes.pedSprite = function (par, key, t) {
    var P = SDKit.GS.ped, sp = SDArt.sprite(key);
    if (P) {
        sp.setAnchorPoint(P.top[0] / P.w, 1 - P.top[1] / P.h);
        sp.setScale(t.w / (2 * P.top[2]), t.h / (2 * P.top[3]));
    }
    sp.sdK = sp.getScaleX();
    sp.setPosition(t.x, t.y);
    par.addChild(sp, 0);
    return sp;
};
// hạng góc thẻ theo độ hiếm (SDUi.rarOf): huyền thoại S, sử thi A, hiếm B, thường C, khởi đầu (miễn phí) D
SDHeroes.CARD_HEART = false;   // tim combo góc thẻ lưới (tắt 09/12)
SDHeroes.BAR_HIT = 44;      // đv: bề ngang vùng chạm thanh cuộn lưới HEROES / PETS (con trượt kéo được)
SDHeroes.TAG = { legendary: 'S', epic: 'A', rare: 'B', common: 'C', starter: 'D' };
SDHeroes.CAP = 0.7;          // chữ hoa font Asap = 0,7 cỡ chữ (đo tools/sd/pack_stage.py) -> chữ trong huy hiệu >= chữ hoa cỡ MIN_TXT
/** Rộng / cao hộp nội dung huy hiệu `letter`. */
/**
 * Số đo huy hiệu `letter` (07/12: bộ MÀU MỚI k11 — tools/sd/pack_g1.py GEN-G1K; thiếu thì bộ kit9 cũ GS.tag): { box [x0, y0, x1, y1] hộp
 * nội dung px khung, let = hộp chữ trắng, w, h khung, key }.
 */
SDHeroes.tagInfo = function (letter) {
    var g = SDKit.G1K && SDKit.G1K['g1_tag_' + String(letter).toLowerCase()];
    if (g) return { box: [g.bx0, g.by0, g.bx1, g.by1], let: g.let, w: g.w, h: g.h, key: 'k11.tag.' + letter };
    var T = SDKit.GS.tag && SDKit.GS.tag[letter];
    return T ? { box: T.box, let: T.let, w: T.w, h: T.h, key: 'k9.tag.' + letter } : null;
};
SDHeroes.tagAspect = function (letter) {
    var T = SDHeroes.tagInfo(letter);
    return T ? (T.box[2] - T.box[0]) / (T.box[3] - T.box[1]) : 1;
};
/** Cao huy hiệu (đv): theo mockup px M.tagAt[2] x g, nhưng chữ trong hình (GS.tag.let) cao >= chữ hoa cỡ MIN_TXT (11 dp). */
SDHeroes.tagH = function (L, M) {
    var h = L.s(M.tagAt[2]), lf = 1, k, T;
    for (k in SDHeroes.TAG) {
        T = SDHeroes.tagInfo(SDHeroes.TAG[k]);
        if (T) lf = Math.min(lf, (T.let[3] - T.let[1]) / (T.box[3] - T.box[1]));
    }
    return Math.max(h, SDLobby.MIN_TXT * SDHeroes.CAP / lf);
};
/** Huy hiệu hạng `letter` cao NỘI DUNG h (đv), tâm hộp nội dung tại (x, y) (SDKit.GS.tag: hộp nội dung trong khung). */
SDHeroes.tagSprite = function (par, letter, x, y, h, z) {
    var T = SDHeroes.tagInfo(letter), sp = SDArt.sprite(T ? T.key : 'k9.tag.' + letter);
    if (T) {
        var b = T.box;
        sp.setAnchorPoint((b[0] + b[2]) * 0.5 / T.w, 1 - (b[1] + b[3]) * 0.5 / T.h);
        sp.setScale(h / (b[3] - b[1]));
        sp.sdW = (b[2] - b[0]) * sp.getScale(); sp.sdH = h;
    }
    sp.sdK = sp.getScale();
    sp.setPosition(x, y);
    par.addChild(sp, z || 7);
    return sp;
};
/**
 * BÓNG TIẾP ĐẤT dưới chân hero trên bục (anh 07/12: "nhân vật đứng trên bục nghiên cứu thêm bóng để đỡ giả hơn"): 3 lớp art Codex nền
 * trong suốt (tools/sd/pack_g1.py): quầng AO rất nhạt rộng (1,35 w) < bóng mềm (w) < lõi đậm dưới chân (0,5 w) — nâu ấm, không đen. Tâm
 * (x, y) = tâm chân trên mặt bục; w = rộng thân ở chân (SDHeroes.shadowW). n.lift(f): hero nhún bật lên f (0 = đứng .. 1 = cao nhất) ->
 * bóng co lại + nhạt đi (lõi nhạt nhanh hơn) như vật rời mặt đất. Trả node (.sdW).
 */
SDHeroes.SHADOW = [['k11.sh.ao', 1.2, 150, 0.2, 0.3], ['k11.sh.core', 0.46, 175, 0.45, 0.8]];
/**
 * BÓNG HÌNH NGƯỜI (anh 09/12: "bóng dưới bục trông rất fake, sửa cho giống bóng người hơn, thay đổi kích thước theo nhân vật"): ngoài
 * quầng AO nhạt + lõi tiếp đất dưới chân (art Codex), thêm bóng ĐỔ chính là khung hero đang hiện tô nâu sẫm, lật ngửa + ép dẹt nằm
 * phía sau trên mặt bục (đèn trước - trái cao; dựng ép dẹt, không lật) và xiên sang phải: theo đúng dáng / đạo cụ / tay vẫy / thở của từng con. 2 lớp (lớp to
 * nhạt hơn làm mép mềm). SIL = [ép dẹt (x cao), xiên (độ), [độ đậm, nở] mỗi lớp, màu].
 */
SDHeroes.SIL = { fy: 0.07, fx: 0.9, skew: 18, layers: [[88, 1.0], [40, 1.08]], color: [52, 22, 14] };   // gọn trong mặt bục (máy 09/12)
SDHeroes.shadow = function (par, x, y, w, z) {
    SDUi.need('g1k');
    var n = new cc.Node(), L = SDHeroes.SHADOW, i, Q = SDHeroes.SIL;
    n.setPosition(x, y);
    par.addChild(n, z === undefined ? 1 : z);
    n.parts = [];
    n.sil = [];
    for (i = 0; i < Q.layers.length; i++) {
        var b = new cc.Sprite();
        b.setColor(cc.color(Q.color[0], Q.color[1], Q.color[2]));
        b.setVisible(false);
        n.addChild(b, -2 - i);
        n.sil.push(b);
    }
    for (i = 0; i < L.length; i++) {
        var s = SDArt.sprite(L[i][0]), k = w * L[i][1] / SDUi.contentPx(L[i][0]).w;
        s.setScale(k); s.setOpacity(L[i][2]);
        n.addChild(s, i);
        n.parts.push({ s: s, k: k, op: L[i][2], sk: L[i][3], fo: L[i][4] });
    }
    n.sdW = w;
    /** f: hero nhún bật lên (0 .. 1); h (tuỳ chọn): sprite hero -> bóng hình người chép khung / neo / cỡ / độ mờ của nó mỗi khung. */
    n.lift = function (f, h) {
        f = Math.max(0, Math.min(1, f || 0));
        if (h) n.sync(h, f);
        if (f === n._f) return;
        n._f = f;
        for (var j = 0; j < n.parts.length; j++) {
            var p = n.parts[j];
            p.s.setScale(p.k * (1 - p.sk * f));
            p.s.setOpacity(Math.round(p.op * (1 - p.fo * f)));
        }
    };
    n.sync = function (h, f) {
        var fr = h.getSpriteFrame ? h.getSpriteFrame() : null;
        if (!fr) return;
        var ap = h.getAnchorPoint(), sx = h.getScaleX(), sy = h.getScaleY(), op = h.getOpacity() / 255 * (1 - 0.6 * (f || 0));
        for (var j = 0; j < n.sil.length; j++) {
            var b = n.sil[j], lay = Q.layers[j];
            if (b._fr !== fr) { b.setSpriteFrame(fr); b._fr = fr; }
            b.setAnchorPoint(ap);
            b.setPosition(h.getPositionX() - n.getPositionX(), 0);           // nằm trên mặt bục (không theo nhún)
            b.setScale(sx * Q.fx * lay[1], sy * Q.fy * lay[1]);                       // dựng ngược về phía sau (lên màn), đầu xa nhất
            b.setSkewX(Q.skew);
            b.setOpacity(Math.round(lay[0] * op));
            b.setVisible(h.isVisible());
        }
    };
    return n;
};
/** Rộng bóng (đv) cho khung đứng `frame` phóng k (px khung -> đv), cao hình h: 0,74 bề ngang thân, kẹp [0,42 .. 0,62] cao hình. */
SDHeroes.shadowW = function (frame, k, h) {
    var b = SDSkins.box(frame), w = b ? (b[2] - b[0]) * k * 0.74 : h * 0.5;
    return Math.max(h * 0.42, Math.min(h * 0.62, w));
};
SDHeroes.Stage = function (scr, par, o) {
    this.scr = scr; this.o = o;
    var n = new cc.Node();
    if (n.setCascadeOpacityEnabled) n.setCascadeOpacityEnabled(true);
    par.addChild(n, o.z || 2);
    this.node = n;
    if (o.top) this.ped = SDHeroes.pedSprite(n, o.ped, o.top);
    else if (o.ped) this.ped = SDHeroes.U.spr(n, o.ped, o.pedX, o.pedY, { w: o.pedW }, 0);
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
    // bộ chưa tải về máy (SDParts) -> hiện bộ mặc định; update thấy SDParts.ver() đổi thì gọi lại với id đã xin
    this.want = [hid, pid]; this.ver = SDParts.ver();
    var e = SDParts.eff(hid, pid), o0 = this.o;
    if (e.h === this.heroId && e.p === this.petId && this._oh === o0.h && this._oph === o0.petH && this._oc === o0.ceil) return;
    this._oh = o0.h; this._oph = o0.petH; this._oc = o0.ceil;
    var first = this.heroId === null;
    this.heroId = e.h; this.petId = e.p;
    var U = SDParts.use(hid, pid, true), H = U.H, PT = U.PT, o = this.o;
    this.skin = H; this.petSkin = PT;
    this.gk = o.h / H.lh;
    this.hero.setRotation(0);
    SDSkins.setFrame(this.eyes, H.eyes.f);
    this.eyes.setPosition(H.eyes.x, H.eyes.y);
    this.eyes.setVisible(false);
    this.hero.setPosition(o.x, o.y);
    // trần nhún: đỉnh hình không lên quá đáy thanh trên - 3 đv (scr.area.y1 = đáy thanh - 8)
    var idle = H.idle.f[0], wave = H.wave.f[H.wave.f.length - 1], wave2 = H.wave.f.length > 1 ? H.wave.f[0] : undefined, k = H.lk * this.gk;
    var topH = Math.max(SDIdle.topOf(idle, k), SDIdle.topOf(wave, k), wave2 ? SDIdle.topOf(wave2, k) : 0), ceil = o.ceil !== undefined ? o.ceil : (this.scr.area ? this.scr.area.y1 + 5 : undefined);
    this.idleH = SDIdle.hero(this.hero, { base: k, h: H.lh * this.gk, idle: idle, wave: wave, wave2: wave2, top: topH,
                                          room: ceil === undefined ? undefined : ceil - (o.y + topH),
                                          eyes: this.eyes, set: SDSkins.setFrame, first: first ? 2.5 : undefined,
                                          fx: o.stand ? SDHeroes.feetDx : undefined });
    this.idleH.step(0);
    this.topH = SDIdle.topOf(idle, k);                // đỉnh hình đứng trên chân (đv node bục): hiệu ứng chọn canh theo
    // bóng tiếp đất dưới tâm chân (o.stand: o.x là tâm chân) — đổi hero thì đo lại bề ngang thân
    if (this.shadow) this.shadow.removeFromParent(true);
    this.shadow = SDHeroes.shadow(this.node, o.x, o.y, SDHeroes.shadowW(idle, k, H.lh * this.gk), 1);
    this.shadow.setVisible(this.hero.isVisible() || first);
    // thú: cỡ + chỗ theo o.petH (READY / DAILY: cao bục cũ lH x g — hero to lên theo mockup, thú giữ cỡ / chỗ đã soát không lấn khung);
    // o.petX / petY = gốc riêng của thú (HEROES / PETS: chỗ neo hero cũ đo mockup — hero giờ đứng theo tâm chân, thú không xê dịch theo)
    var at = o.petAt || SDLobby.PET_AT, ph = o.petH || o.h;
    this.petX = (o.petX === undefined ? o.x : o.petX) + at[0] * ph;
    this.petBase = (o.petY === undefined ? o.y : o.petY) + at[1] * ph;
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
        this.petF = pf;
        this.idleP = SDIdle.pet(this.pet, { base: this.petK * pe, h: PT.lH * (ph / H.lh), x: this.petX, y: this.petBase });
        this.idleP.step(0);
    }
    this.pet.setVisible(!!PT && !this.hidePet);
};
/**
 * HIỆU ỨNG CHỌN NHÂN VẬT (anh 09/12: "khi chọn nhân vật có thêm effect gì đó cho ấn tượng hơn ... mục tiêu làm game đẹp và hấp dẫn"):
 * art Codex trang chk (tools/sd/pack_chon.py: vòng phép mặt bục, cột sáng, chớp sao trắng — nhuộm màu ĐỘ HIẾM; 10 viên kẹo confetti).
 *   kind 'pick' (chạm thẻ đổi món xem): 2 vòng phép loang trên mặt bục + chớp sao + chùm tia xoay sau món + kẹo bung hình quạt rơi
 *     xuống + lấp lánh; độ hiếm EPIC / LEGENDARY thêm cột sáng rọi xuống.
 *   kind 'use' (bấm USE / EQUIP): mọi độ hiếm có cột sáng + 3 vòng + nhiều kẹo hơn.
 * Mọi mảnh gắn vào stage.node (đi cùng bục), tự gỡ khi xong. who = 'hero' | 'pet'.
 */
SDHeroes.RING_AY = 0.409;   // ch_ring: hàng rộng nhất elip cách đáy khung 40,9 % (đo pack_chon)
// màu nhuộm vầng sáng theo độ hiếm (cộng sáng trên nền sảnh sáng: màu ĐẬM mới lên rõ, soát máy 09/12 màu nhạt gần như mất)
SDHeroes.SEL_COL = { starter: [40, 230, 200], common: [90, 220, 120], rare: [60, 150, 255], epic: [200, 90, 255], legendary: [255, 190, 30] };
SDHeroes.selFx = function (st, kind, rar, who) {
    if (!st || !st.skin || !SDKit.A['ch.ring']) return;
    var n = st.node, o = st.o, col = SDHeroes.SEL_COL[rar] || SDHeroes.SEL_COL.common, cc3 = cc.color(col[0], col[1], col[2]);
    var big = kind === 'use', hi = rar === 'epic' || rar === 'legendary';
    var isPet = who === 'pet' && st.petOn(), tg = isPet ? st.pet : st.hero;
    var fx = tg.getPositionX(), fy = isPet ? tg.getPositionY() - (o.petH || o.h * 0.4) * 0.35 : o.y;
    var H = isPet ? (o.petH || o.h * 0.4) : (st.topH || o.h), cy = isPet ? tg.getPositionY() : fy + H * 0.52;
    var list = [];
    function spr(key, x, y, z, h, add) {
        var s = SDArt.sprite(key), c = SDUi.contentPx(key), k = h / c.h;
        s.setPosition(x, y); s.setScale(k); s.sdK = k;
        if (add && s.setBlendFunc) s.setBlendFunc(cc.SRC_ALPHA, cc.ONE);       // cộng sáng: vầng sáng nổi trên nền sảnh sáng
        n.addChild(s, z); list.push(s);
        return s;
    }
    // vòng phép mặt bục: nở từ 35 % ra 125 % bề ngang bục, mờ dần
    var rw = (o.pedW || o.h * 1.2) * (isPet ? 0.6 : 1), nR = big ? 3 : 2, i;
    for (i = 0; i < nR; i++) {
        var r = spr('ch.ring', fx, fy, 1, 1, true), rc = SDUi.contentPx('ch.ring'), rk = rw / rc.w;
        r.setAnchorPoint(0.5, SDHeroes.RING_AY);                  // tâm elip (hàng rộng nhất) ở mặt bục, vệt sáng bốc lên phía trên
        r.setColor(cc3); r.setOpacity(0); r.setScale(rk * 0.35);
        r.runAction(cc.sequence(cc.delayTime(i * 0.14), cc.spawn(cc.fadeTo(0.08, 255), cc.scaleTo(0.62, rk * 1.25).easing(cc.easeSineOut()),
            cc.sequence(cc.delayTime(0.24), cc.fadeOut(0.38))), cc.removeSelf()));
    }
    // chùm tia xoay sau món (fx.rays) + chớp sao (ch.burst)
    var ry = spr('fx.rays', fx, cy, 1, H * (big ? 1.9 : 1.6), true), rk2 = ry.sdK;
    ry.setColor(cc3); ry.setOpacity(0); ry.setScale(rk2 * 0.6);
    ry.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.3, rk2).easing(cc.easeBackOut()), cc.fadeTo(0.2, 220), cc.rotateBy(1.1, 70),
        cc.sequence(cc.delayTime(0.55), cc.fadeOut(0.55))), cc.removeSelf()));
    // chớp sao TRƯỚC món (lộ diện kiểu triệu hồi): loé nhanh 0,3 s rồi tắt
    var bu = spr('ch.burst', fx, cy, 3, H * (big ? 1.45 : 1.2), true), bk = bu.sdK;
    bu.setColor(cc3); bu.setScale(bk * 0.3); bu.setOpacity(255);
    bu.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.16, bk).easing(cc.easeSineOut()), cc.rotateBy(0.32, 20),
        cc.sequence(cc.delayTime(0.06), cc.fadeOut(0.26))), cc.removeSelf()));
    // cột sáng rọi xuống (USE, hoặc EPIC / LEGENDARY khi xem): mọc từ chân lên, xoè ngang rồi tắt
    if (big || hi) {
        var pc = SDUi.contentPx('ch.pillar'), ph = H * 2.3, pk = ph / pc.h, pl = spr('ch.pillar', fx, fy, 1, ph, true);
        pl.setAnchorPoint(0.5, 0.02); pl.setPosition(fx, fy);
        pl.setColor(cc3); pl.setOpacity(0); pl.setScale(pk * 0.25, pk);
        pl.runAction(cc.sequence(cc.spawn(cc.fadeTo(0.12, 235), cc.scaleTo(0.2, pk * 1.05, pk).easing(cc.easeSineOut())),
            cc.delayTime(0.35), cc.spawn(cc.fadeOut(0.45), cc.scaleTo(0.45, pk * 0.3, pk)), cc.removeSelf()));
    }
    // kẹo confetti: bung SAU thân sang HAI BÊN (soát máy 09/12: bung giữa thì kẹo đè mặt nhân vật) — nửa trái / nửa phải xen kẽ, góc
    // 28..78 độ so phương đứng, rơi xuống (trọng lực giả: lên easeOut, xuống easeIn), xoay, mờ cuối
    var nc = big ? 16 : (hi ? 13 : 10), ch = H * 0.13;
    for (i = 0; i < nc; i++) {
        var sd = i % 2 ? 1 : -1, key = 'ch.c' + (1 + (i * 7 + (kind === 'use' ? 3 : 0)) % 10);
        var c = spr(key, fx + sd * H * (0.12 + Math.random() * 0.1), fy + H * (0.3 + Math.random() * 0.25), 1, ch * (0.8 + Math.random() * 0.4));
        var a = sd * (28 + 50 * (Math.floor(i / 2) + Math.random() * 0.8) / Math.ceil(nc / 2)) * Math.PI / 180, sp = H * (0.7 + Math.random() * 0.5);
        var ux = Math.sin(a) * sp, uy = Math.cos(a) * sp * 0.9, dn = H * (0.7 + Math.random() * 0.4), t1 = 0.32 + Math.random() * 0.12, t2 = 0.6 + Math.random() * 0.2;
        c.setRotation(Math.random() * 360); c.setOpacity(0);
        c.runAction(cc.sequence(cc.delayTime(i * 0.012), cc.fadeIn(0.05),
            cc.spawn(cc.sequence(cc.moveBy(t1, cc.p(ux, uy)).easing(cc.easeSineOut()), cc.moveBy(t2, cc.p(ux * 0.4, -uy - dn)).easing(cc.easeSineIn())),
                     cc.rotateBy(t1 + t2, (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 300)),
                     cc.sequence(cc.delayTime(t1 + t2 * 0.55), cc.fadeOut(t2 * 0.45))), cc.removeSelf()));
    }
    SDHeroes.U.sparkle(st.scr, tg, big ? 12 : 8, H * 0.45);
    return list;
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
/** Vui CHỈ món who ('hero' | 'pet'; thú không có / đang ẩn -> hero): hero nhún + vẫy, thú lộn vòng; big (lên cấp / vừa mua) thêm
 *  phồng nảy (SDIdle pop). Món kia đứng yên (anh 02/12: nâng hero mà thú xoay là sai). */
SDHeroes.Stage.prototype.cheer = function (who, big) {
    if (who === 'pet' && this.idleP && this.pet.isVisible()) {
        this.idleP.happy();
        if (big) this.idleP.pop();
        this.lastCheer = 'pet';
        return;
    }
    if (!this.idleH) return;
    this.idleH.poke();
    if (big) this.idleH.pop();
    this.lastCheer = 'hero';
};
SDHeroes.Stage.prototype.update = function (dt) {
    if (!this.skin) return;
    if (this.want && this.ver !== SDParts.ver()) this.set(this.want[0], this.want[1]);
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
    if (this.shadow) {
        // bóng theo hero: ẩn khi hero ẩn, hiện mờ dần theo hero lúc bung; hero nhún bật lên -> bóng co + nhạt (SDIdle dy tối đa ~0,055 h)
        var hv = this.hero.isVisible();
        this.shadow.setVisible(hv);
        if (hv) this.shadow.lift((this.hero.getPositionY() - o.y) / Math.max(1, 0.055 * o.h) + (this.inT !== undefined ? 0.6 : 0), this.hero);
    }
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
