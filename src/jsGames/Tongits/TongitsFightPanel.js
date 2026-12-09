/**
 * Tongits - TongitsFightPanel.js - man FIGHT (ho / nhan / bo) + ngua bai.
 *
 * Tai lieu 07 §4 doi rieng mot man cho FIGHT, voi ba yeu cau khong duoc bo:
 *
 *   1. Hai nguoi con lai tra loi LAN LUOT, moi nguoi mot nhip 0,8 giay. Hien ca
 *      hai cau tra loi cung mot luc la mat han cai hoi hop - ma cai hoi hop do
 *      chinh la ly do luat fight ton tai.
 *   2. Chu NHAN / BO phai TO. Day la khoanh khac dat nhat van bai.
 *   3. Xong roi NGUA BAI CA BA, chay so cong diem.
 *
 * Ve lai 11/09 theo anh Tongits Go anh gui: MOI GHE co mot MANG SAT LE o dung
 * vi tri ghe do - minh luon o duoi (dai ngang het be ngang, cao ~30% man), hai
 * bot la hai mang xam tu mep man vao gan giua (rong ~44%, cao ~36%). Nguoi ho:
 * mang vang + chu FIGHT!! bung ra tren mang; nguoi tra loi: dau ba cham roi
 * FOLD! roi xuong hoac nhan FIGHT do. Khi bot ho fight, minh CHON TRUOC (hai
 * nut + dem nguoc 10 s, het gio = FOLD), chon xong mang cua minh moi hien.
 * Mascot Spine cua ban goc khong chay tren JSB nay nen "nhan vat" la avatar.
 * Ngua bai van la bang (TgKit.sheet) nhu cu.
 *
 * -- PHAN CONG VIEC ----------------------------------------------------------
 *
 * File nay chi la CAI MAN. No khong biet luat, khong goi `state.apply`, khong
 * hoi bot. TongitsTable dieu phoi nhip va goi vao day:
 *
 *      var p = TongitsFightPanel.show(table, { caller: 1, names: [...], seats });
 *      p.answer(2, true);            // ghe 2 NHAN
 *      p.askUser(canTake, why, cb);  // den luot nguoi choi tra loi
 *      p.reveal(state, result, cb);  // ngua ba tay bai + cong diem
 *
 * Khong quang cao trong man nay (07 §5, dong "Cam").
 */

var TongitsFightPanel = {

    show: function (table, o) {
        var W = table.W, H = table.H;
        var st = {
            table: table,
            caller: o.caller,
            names: o.names,
            seats: o.seats || [],
            answers: {},
            sprites: [],
            page: 'ASK',
            sh: null
        };

        var root = new cc.Node();
        table.addChild(root, CardTable.Z_POPUP + 10);
        st.root = root;
        TonkUi.popupsOnTop(table, CardTable.Z_POPUP + 10);   // 03/10: hop LEAVE dang mo phai nam tren
        var scrim = new cc.LayerColor(cc.color(0, 0, 0, 175), W, H);
        root.addChild(scrim, 0);
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function () { return true; }
        }), root);

        var avatarOf = function (seat, d) {
            return (seat === 0) ? TonkUi.icon('avatar_me', d, d) : TonkUi.avatar(seat, d);
        };
        var stretch = function (key, w, h) {
            var sp = TonkUi.sprite(key), a = TonkUi.IMG[key];
            sp.setScale(w / a.w, h / a.h);
            return sp;
        };
        /**
         * 15/09 (anh chot): moi mang nen deu co MOT O TRONG (hinh chu nhat bo goc,
         * mau toi hon) - chu art phai dat de len dung o do. Hai bo so duoi do tay
         * tren anh goc, tinh theo TI LE cua anh nen dung cho ca bon mau:
         *   cx / cy = tam o (goc trai-tren), w / h = kich thuoc o.
         */
        var SLOT_SIDE = { cx: 0.485, cy: 0.305, w: 0.60, h: 0.35 };
        var SLOT_DOWN = { cx: 0.500, cy: 0.565, w: 0.29, h: 0.33 };
        /**
         * 15/09 (anh chot tiep): "chu to hon, tinh de khong de len avatar".
         *
         * Bo khit vao o trong thi chu be - o trong cua anh goc chi cao ~0,34 be cao
         * mang (ban goc nhet mascot Spine vao do, minh chi co chu). Gio lay CA KHOANG
         * TRONG THAT cua mang: be ngang chay tu MEP TRONG CUA AVATAR (cong dem) toi
         * mep trong dau kia, be cao lay tran theo ti le mang. Tam chu van la tam o
         * trong, chi bi day ra khi cham avatar - nen chu to len ma khong bao gio de
         * len mat nguoi choi.
         *
         * MANG BEN la HINH THANG, khong phai chu nhat: do tay tren fight_side*.png
         * (843x337) thi vien tren tut tu y=0 xuong y=21 va vien duoi tu y=330 len
         * y=196 khi di tu day (mep man) vao dau thon. Lay chieu cao o giua mang roi
         * dat chu la goc tren phia trong loi han ra ngoai vien. Nen o mang ben minh
         * DO KHUNG TAI DUNG CHO CHU DUNG, va quet dau mut trong `x1` de tim co chu
         * lon nhat: cang keo vao giua thi rong them nhung thap di.
         *
         * Tinh trong "he toa do soi guong": m = 0 o tam mang, m duong la huong TU
         * AVATAR VAO GIUA MAN, nen ghe trai (x = m) va ghe phai (x = -m) dung chung
         * mot cong thuc.
         *
         * sd can: lo / hi (khoang m dung duoc), capH (tran cao, mang duoi), wm (tam
         * o trong theo m), wy, bw, bh, bottom, left. Tra ve node DA DAT VI TRI, va
         * ghi lai sd.aw / sd.ah / sd.ax / sd.ay de dong chu phu (BURNED) biet minh
         * nam duoi cai gi.
         */
        var EDGE_TOP = 21 / 337, EDGE_BOT0 = 330 / 337 - 0.5, EDGE_BOT = 134 / 337;
        // Mang duoi la MAI NHA: do tay tren fight_band*.png thi vien tren cao nhat o
        // giua (y = 0) va tut xuong 72/158 o hai dau - tuc la nua be cao tru di
        // ROOF * (khoang cach ra giua). Day la tran de day chu len.
        var ROOF = 72 / 158;
        var placeArt = function (key, sd) {
            var a = TonkUi.IMG[key], w, h, cm, cy;
            if (sd.bottom) {
                // Mang duoi la mai nha thoai: giua cao het co, chi thap o hai dau -
                // chu nam quanh giua nen khung chu nhat la du.
                var k = Math.min((sd.hi - sd.lo) / a.w, sd.capH / a.h);
                w = a.w * k; h = a.h * k;
                cm = Math.min(Math.max(sd.wm, sd.lo + w / 2), sd.hi - w / 2);
                // 15/09 (anh soi: "chu o slot cua minh hoi thap"): can giua khoang
                // trong thi chu tut xuong, vi phan dac cua mang nam het ben duoi.
                // Day chu LEN SAT MAI (con 4 diem hut), do tran ngay tai MEP XA
                // NHAT cua chu - do la cho mai thap nhat ma chu cham toi.
                var xe = Math.max(Math.abs(cm - w / 2), Math.abs(cm + w / 2));
                var roofY = sd.bh * (0.5 - ROOF * 2 * xe / sd.bw);
                var lim = sd.bh / 2 - 8 - h / 2;
                cy = Math.min(roofY - 4 - h / 2, sd.bh * 0.12);
                if (cy < -lim) cy = -lim;
            } else {
                var bk = 0, bTop = 0, bBot = 0, bX1 = sd.hi, u, top, bot, hw, kk, x1;
                for (x1 = sd.lo + 60; x1 <= sd.hi; x1 += 4) {
                    u = (x1 + sd.bw / 2) / sd.bw;           // 0 o day, 1 o dau thon
                    top = sd.bh * (0.5 - EDGE_TOP * u) - 9;
                    bot = sd.bh * (EDGE_BOT * u - EDGE_BOT0) + 9;
                    hw = top - bot;
                    if (hw <= 0) continue;
                    kk = Math.min((x1 - sd.lo) / a.w, hw / a.h);
                    if (kk > bk) { bk = kk; bTop = top; bBot = bot; bX1 = x1; }
                }
                w = a.w * bk; h = a.h * bk;
                cm = Math.min(Math.max(sd.wm, sd.lo + w / 2), bX1 - w / 2);
                cy = (bTop + bBot) / 2;
            }
            var sp = TonkUi.icon(key, Math.round(w), Math.round(h));
            var cx = (sd.bottom || sd.left) ? cm : -cm;
            sp.setPosition(cx, cy);
            sd.aw = w; sd.ah = h; sd.ax = cx; sd.ay = cy;
            return sp;
        };

        /*
         * Mot "mang" cho moi ghe, SAT LE o dung vi tri ghe:
         *   ghe 0 (minh)  : dai ngang het be ngang, cao 30% man, sat day
         *   ghe 1 / 2     : mang tu mep trai / phai vao, rong 44%, cao 36%, ngang bot
         * slot = { holder, isCaller, wx, wy, dots, bottom, bw, bh }
         */
        st.slot = {};
        /**
         * kind: 'caller' (vang + FIGHT!!), 'take' (xanh + CHALLENGE!!),
         *       'fold' (xam + FOLD!), 'burned' (xam toi + BURNED).
         * 14/09 (anh chot): mang cua nguoi tra loi chi hien SAU khi ho chon,
         * theo dung mau cua lua chon nhu ban goc - khong hien truoc roi op chu.
         */
        // 15/09 (anh soi): moi trang thai MOT anh mang goc (TG_bf_bg*_LR / *_down
        // cua Tongits Go, xem tools/extract_tongits_art.py) - khong con nhuom mang
        // xam roi dan them dai vang de len (hai hinh chong nhau, nhin nhu loi).
        var BAND = {
            caller: { side: 'fight_side_win',  down: 'fight_band_win' },
            take:   { side: 'fight_side_blue', down: 'fight_band_blue' },
            fold:   { side: 'fight_side',      down: 'fight_band' },
            burned: { side: 'fight_side_dark', down: 'fight_band_dark' }
        };
        var mk = function (seat, kind) {
            var art = BAND[kind] || BAND.fold;
            var isCaller = (kind === 'caller');
            var bottom = (seat === 0);
            var holder = new cc.Node();
            holder.setCascadeColorEnabled(true);
            root.addChild(holder, 1);
            var slot = { holder: holder, isCaller: isCaller, bottom: bottom, kind: kind };
            var av, nm;
            var aSide = TonkUi.IMG[art.side], aDown = TonkUi.IMG[art.down];
            if (bottom) {
                // Giu DUNG ti le anh goc - keo cao len la mang beo ra, vien xuoc.
                slot.bw = W + 8; slot.bh = Math.round(slot.bw * aDown.h / aDown.w);
                var bx = W / 2, by = slot.bh / 2;
                holder.setPosition(bx, by - H);
                holder.addChild(stretch(art.down, slot.bw, slot.bh), 0);
                var adx = -W / 2 + 70, ady = 18;
                av = avatarOf(seat, 70);
                av.setPosition(adx, ady);
                // 15/09: ten NAM TRONG mang, sat ngay duoi avatar (nhu bang ten luc
                // dang choi) - truoc day no roi xuong duoi vien mang, nhin nhu chu
                // lac ra ngoai.
                nm = TonkUi.text(st.names[seat], 20, { color: TgKit.seatColor(seat) });
                nm.setPosition(adx, ady - 46);
                slot.nmH = 28;
                slot.sw = SLOT_DOWN.w * slot.bw; slot.sh = SLOT_DOWN.h * slot.bh;
                slot.wm = (SLOT_DOWN.cx - 0.5) * slot.bw;
                slot.wy = (0.5 - SLOT_DOWN.cy) * slot.bh;
                slot.left = true;                   // mang duoi khong soi guong
                slot.lo = adx + 35 + 16;            // qua khoi avatar 16 diem
                slot.hi = slot.bw / 2 - 24;
                slot.capH = slot.bh * 0.60;
                holder.runAction(cc.moveTo(0.3, bx, by).easing(cc.easeBackOut()));
            } else {
                // Mang goc la hinh THANG: day DAY o mep man, thon dan vao giua. Ghe
                // phai lat ngang (scaleX am) de day day quay ra mep phai.
                // 15/09 (anh soi lan 2): 0,50 x be ngang thi hai mang cham dau
                // nhau giua man, nhin nhu hai tam de len nhau. Thu hep con 0,43
                // va day sat mep de giua luon co mot khoang trong ro rang.
                var left = (seat === 1);
                slot.bw = Math.round(W * 0.43);
                slot.bh = Math.round(slot.bw * aSide.h / aSide.w);
                var sx = left ? slot.bw / 2 - 4 : W - slot.bw / 2 + 4, sy = H * 0.62;
                holder.setPosition(sx + (left ? -W : W), sy);
                var sb = stretch(art.side, slot.bw, slot.bh);
                if (!left) sb.setScale(-sb.getScaleX(), sb.getScaleY());
                holder.addChild(sb, 0);
                // Avatar + ten o DAU DAY (phia mep man), chu o phan thon ben trong.
                var ox = left ? -slot.bw / 2 + 56 : slot.bw / 2 - 56;
                var oy = slot.bh * 0.12;
                av = avatarOf(seat, 62);
                av.setPosition(ox, oy);
                // Ten bot bam sat avatar (anh chot: "nhu khi choi game") va nam
                // TRONG mang - mang la hinh thang nen ha thap chut la chu roi ra
                // ngoai vien duoi.
                nm = TonkUi.text(st.names[seat], 16, { color: TgKit.seatColor(seat) });
                nm.setPosition(ox, oy - 42);
                slot.nmH = 24;
                slot.sw = SLOT_SIDE.w * slot.bw; slot.sh = SLOT_SIDE.h * slot.bh;
                slot.left = left;
                slot.wm = (SLOT_SIDE.cx - 0.5) * slot.bw;   // he soi guong: dung cho ca hai ghe
                slot.wy = (0.5 - SLOT_SIDE.cy) * slot.bh;
                // Cho trong: tu mep trong avatar toi mep trong dau thon cua mang.
                slot.lo = (left ? ox : -ox) + 31 + 12;
                slot.hi = slot.bw / 2 - 26;
                holder.runAction(cc.moveTo(0.3, sx, sy).easing(cc.easeBackOut()));
            }
            holder.addChild(av, 1);
            // 15/09 (anh soi): ten phai co DE LOT DEN nhu bang ten luc dang choi -
            // chu tran tren nen mang sang (mang vang cua nguoi ho) doc rat met.
            // Dung dung cach TgKit dung cho ghe: pill 9-slice 'plate', rong bang be
            // ngang chu + 26, chu nhich len 1 diem cho can quang.
            var npw = Math.max(60, Math.round(nm.getContentSize().width) + 26);
            var np = TonkUi.slice('plate', npw, slot.nmH);
            np.setPosition(nm.getPositionX(), nm.getPositionY() - 1);
            holder.addChild(np, 1);
            holder.addChild(nm, 2);

            if (isCaller) {
                // 15/09 (anh chot): chu art da to va ro, khong can dong "CALLS THE
                // FIGHT" ben duoi nua; chu dat DE LEN o trong cua mang.
                var title = placeArt('fight_title', slot);
                var tk = title.getScale();
                title.setScale(tk * 3);
                title.setOpacity(0);
                holder.addChild(title, 3);
                title.runAction(cc.sequence(cc.delayTime(0.35),
                    cc.spawn(cc.fadeIn(0.12), cc.scaleTo(0.35, tk).easing(cc.easeBackOut()))));
                root.runAction(cc.sequence(cc.delayTime(0.65),
                    cc.moveBy(0.04, 6, -4), cc.moveBy(0.04, -12, 8), cc.moveBy(0.04, 6, -4)));
            }
            st.slot[seat] = slot;
            return slot;
        };
        mk(st.caller, 'caller');

        /* -- API cho TongitsTable ------------------------------------------ */

        /**
         * Ghi cau tra loi cua mot ghe (bot hay nguoi): mang cua ghe do TRUOT VAO
         * theo mau lua chon, chu bung ra sau 0,3 s. mode 'BURNED' = bo vi chay.
         */
        st.answer = function (seat, isTake, mode) {
            // 14/09 (anh soi: "slot FOLD de len CHALLENGE"): moi ghe DUNG MOT cau
            // tra loi - lan goi thu hai cho cung ghe bi bo qua.
            if (st.answers[seat] !== undefined) return;
            st.answers[seat] = !!isTake;
            var kind = isTake ? 'take' : (mode === 'BURNED' ? 'burned' : 'fold');
            if (st.slot[seat] && st.slot[seat].holder.getParent()) st.slot[seat].holder.removeFromParent(true);
            var sd = mk(seat, kind);
            var word, sub, subCol;
            // 15/09 (anh chot): chu art dat DE LEN o trong cua mang nen, va bo
            // dong "TAKES IT!" - chu CHALLENGE da noi du. Rieng BURNED giu dong ly
            // do vi no bao MUC PHAT, khong phai nhac lai chu tren anh.
            if (isTake) {
                word = placeArt('challenge_word', sd);
                sub = ''; subCol = null;
            } else if (kind === 'burned') {
                word = placeArt('burned_word', sd);
                sub = 'NO MELD - PAYS DOUBLE'; subCol = cc.color(255, 140, 120);
            } else {
                word = placeArt('fold_word', sd);
                sub = ''; subCol = null;
            }
            var wk = word.getScale();
            word.setScale(wk * 2.4);
            word.setOpacity(0);
            sd.holder.addChild(word, 3);
            word.runAction(cc.sequence(cc.delayTime(0.3),
                cc.spawn(cc.fadeIn(0.1), cc.scaleTo(0.28, wk).easing(cc.easeBackOut()))));
            if (sub) {
                var t2 = TonkUi.text(sub, 13, { color: subCol, font: TonkUi.FONT });
                // Dong ly do nam NGAY DUOI chu art (art gio to hon o trong nen phai
                // do theo chinh no, khong do theo o nua).
                t2.setPosition(sd.ax, sd.ay - sd.ah / 2 - 10);
                t2.setOpacity(0);
                sd.holder.addChild(t2, 2);
                t2.runAction(cc.sequence(cc.delayTime(0.5), cc.fadeIn(0.15)));
            }
            if (!isTake) sd.holder.runAction(cc.sequence(cc.delayTime(0.6), cc.tintTo(0.2, 170, 170, 170)));
        };

        /**
         * Den luot NGUOI CHOI tra loi: hai nut TAKE / FOLD giua man duoi + dem
         * nguoc FIGHT_ASK_SEC, het gio = FOLD. `canTake` sai thi TAKE xam kem
         * mot dong ly do (07 §4). Mang cua minh chi hien sau khi chon.
         */
        st.askUser = function (canTake, why, cb, mode) {
            // Hoi hai lan (cung mot luot) thi bo lan sau: hai bo nut chong nhau,
            // dem nguoc cu het gio se FOLD de len lua chon that.
            if (st.page === 'USER') return;
            var picked = false;
            var pick = function (v) {
                if (picked) return;
                picked = true;
                if (st._cd) { root.stopAction(st._cd); st._cd = null; }
                if (st.btnTake) st.btnTake.setVisible(false);
                if (st.btnFold) st.btnFold.setVisible(false);
                if (st.lbWhy) st.lbWhy.setVisible(false);
                cb(v);
            };
            var by = 70;
            // Chon theo trang thai (anh chot 12/09): co quyen fight -> CHALLENGE /
            // FOLD; chay (khong bo, khong bo dac biet) -> mot nut BURNED (tra gap
            // doi); co bo dac biet hoac bi khoa -> mot nut FOLD. Het gio he thong
            // tu chon nut mac dinh (FOLD / BURNED).
            var single = !canTake;
            var defLabel = single ? (mode === 'BURNED' ? 'BURNED' : 'FOLD') : 'FOLD';
            if (!single) {
                st.btnTake = TgKit.button(table, 'CHALLENGE', 200, 54, function () { pick(true); },
                                          root, { skin: 'orange', size: 21 });
                st.btnTake.setPosition(W / 2 - 110, by);
            }
            st.btnFold = TgKit.button(table, defLabel, single ? 240 : 200, 54, function () { pick(false); },
                                      root, { skin: single && mode === 'BURNED' ? 'orange' : 'blue', size: 21 });
            st.btnFold.setPosition(single ? W / 2 : W / 2 + 110, by);
            if (why) {
                st.lbWhy = TonkUi.text(why, 13, { color: cc.color(255, 120, 110), font: TonkUi.FONT });
                st.lbWhy.setPosition(W / 2, by + 44);
                root.addChild(st.lbWhy, 4);
            }
            var left = TongitsDefs.FIGHT_ASK_SEC | 0;
            var tick = function () {
                st.btnFold.setLabel(defLabel + ' (' + left + ')');
                if (left <= 0) { pick(false); return; }
                left--;
                st._cd = cc.sequence(cc.delayTime(1.0), cc.callFunc(tick));
                root.runAction(st._cd);
            };
            tick();
            st.page = 'USER';
        };

        /** Ngua bai ca ba + bang tien (TgKit.sheet nhu cu). */
        st.reveal = function (state, result, onClose) {
            st._state = state;
            st._result = result;
            st._onClose = onClose;
            st.page = 'DONE';
            if (root.getParent()) root.removeFromParent(true);
            st.root = null;
            st.sh = TgKit.sheet(table, {
                w: W - 36, h: H - 36, font: TongitsDefs.FONT,
                dim: 210, tapOutside: false, z: CardTable.Z_POPUP + 10
            });
            TonkUi.popupsOnTop(table, CardTable.Z_POPUP + 10);
            st._drawResult();
        };

        st._drawResult = function () {
            var sh = st.sh, r = st._result, state = st._state;
            sh.reset();
            sh.frame();
            var cx = sh.cx, top = sh.y + sh.h;

            var head = r.caught ? 'CAUGHT' : 'SHOWDOWN';
            if (!r.takers || !r.takers.length) head = 'EVERYONE FOLDS';
            sh.text(head, 26, cx, top - 34,
                    TongitsFightPanel.c(r.caught ? TongitsDefs.C.burned : TongitsDefs.C.gold));
            sh.text((r.winner === 0 ? 'YOU WIN' : st.names[r.winner] + ' WINS') + ' THE HAND', 15, cx, top - 60,
                    TongitsFightPanel.c(TongitsDefs.C.ink2));

            var S = 0.40;
            var cw = CardSprite.W * S;
            var step = cw + 3;
            var rowH = 48;
            var y0 = top - 104;
            for (var s = 0; s < state.n; s++) {
                var y = y0 - s * rowH;
                var mine = (s === r.winner);
                sh.text(st.names[s], 14, sh.x + 16, y,
                        TongitsFightPanel.c(mine ? TongitsDefs.C.win : TongitsDefs.C.ink), 0);
                var hand = state.hands[s];
                var x = sh.x + 108;
                for (var i = 0; i < hand.length; i++) {
                    var sp = new CardSprite(hand[i], true);
                    sp.setScale(S);
                    sp.setPosition(x + cw / 2 + i * step, y);
                    sh.face.addChild(sp);
                    st.sprites.push(sp);
                }
                var pts = r.points[s];
                sh.text('' + pts, 20, sh.x + sh.w - 96, y,
                        TongitsFightPanel.c(pts <= 10 ? TongitsDefs.C.ptsLow : TongitsDefs.C.ptsHigh), 1);
                var d = r.delta[s];
                sh.text((d > 0 ? '+' : '') + d, 17, sh.x + sh.w - 16, y,
                        TongitsFightPanel.c(d > 0 ? TongitsDefs.C.win
                                                  : (d < 0 ? TongitsDefs.C.lose : TongitsDefs.C.ink2)), 1);
                if (r.burned[s]) {
                    sh.text('BURNED x2', 11, sh.x + 16, y - 17,
                            TongitsFightPanel.c(TongitsDefs.C.burned), 0);
                }
            }
            sh.btn({
                x: cx - 80, y: sh.y + 18, w: 160, h: 42,
                label: 'CONTINUE', size: 18, r: 10, hot: true,
                cb: function () { st.close(); }
            });
        };

        st.close = function () {
            var cb = st._onClose;
            st._onClose = null;
            if (st.root && st.root.getParent()) st.root.removeFromParent(true);
            st.root = null;
            if (st.sh) st.sh.close();
            if (cb) cb();
        };

        st.alive = function () {
            if (st.sh) return st.sh.alive();
            return !!(st.root && st.root.getParent());
        };

        return st;
    },

    /** Mang [r,g,b] / [r,g,b,a] -> cc.color. Xem ghi chu dau TongitsDefs.js. */
    c: function (a) {
        return cc.color(a[0], a[1], a[2], (a[3] === undefined) ? 255 : a[3]);
    }
};
