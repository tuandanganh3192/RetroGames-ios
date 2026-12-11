/**
 * TriPeaks - TriPeaksJazzMap.js - BAN DO MAN theme JAZZ AGE SKYLINE 1929 (mockup gen/tb_map - anh duyet 06/11 "ok lam di,
 * lam theo de xuat nhe").
 *
 * `TriPeaksJazz.map` = bo ham GHI DE cung ten cua TriPeaksMap (tron o `extend(...)` cua TriPeaksMap.js; ham goc giu ten
 * `_tj<ten>`). KHONG ghi de ctor / onExit / _initInput / _layoutMap / cuon quan tinh: giu nguyen ho hang, GAIN, giam toc
 * theo dt, `tile.__cx` (tam CO DINH de do cham), 2 dai che DAC (khong ClippingNode), go hen gio troi o onExit.
 *
 * Bo cuc (diem, do tren mockup crop 864x1536 / 1,728): thanh tren 50 (< BACK + SELECT LEVEL + hoa van 3 thap treo duoi),
 * dai duoi 72 (sao + "17 / 600 STARS", quat nang 2 goc); luoi 4 cot o "bien tang thang may" 107,5 x 104 (le 26, khe 6 /
 * 9), hang 1 cach dinh man 131 khi chua cuon. O xong = mat onyx + vach mau dai do kho (ngoc luc bao / ho phach / hong
 * ngoc) + 3 sao vang / rong; o dang choi = mat tim + quang tim nhip + vien vang; o khoa = toi hon + o khoa vang.
 * Vao bang (luat "sanh / popup phai wow"): thanh tren truot xuong, dai duoi truot len, o hien LAN LUOT tung hang, quang o
 * dang choi nhip + sao lap lanh, so sao DEM LEN. Moi hinh tu Codex (tripeaks-reskin-art/sanh/map_tiles, cut_sanh.py);
 * chu ve bang code (TriPeaksJazz.text). ES5 thuan, khong trung khoa object literal.
 */
(function () {
    if (typeof TriPeaksJazz === 'undefined') return;
    var TJ = TriPeaksJazz;

    TJ.add({
        // sanh/lb_frames (dung chung voi sanh: thanh tren)
        tj_lb_top: { f: 'lb/lb_top.webp', w: 902, h: 115 },
        // sanh/map_tiles
        tj_map_tile0: { f: 'map/map_tile0.webp', w: 207, h: 195 },
        tj_map_tile1: { f: 'map/map_tile1.webp', w: 207, h: 193 },
        tj_map_tile2: { f: 'map/map_tile2.webp', w: 207, h: 194 },
        tj_map_cur: { f: 'map/map_cur.webp', w: 243, h: 211 },
        tj_map_halo: { f: 'map/map_halo.webp', w: 170, h: 153 },
        tj_map_lock: { f: 'map/map_lock.webp', w: 37, h: 46 },
        tj_map_star: { f: 'map/map_star.webp', w: 54, h: 54 },
        tj_map_star0: { f: 'map/map_star0.webp', w: 54, h: 52 },
        tj_map_orn: { f: 'map/map_orn.webp', w: 348, h: 91 },
        tj_map_bot: { f: 'map/map_bot.webp', w: 868, h: 169 },
        // nen dem skyline cua agent ART (art/map/cut_map.py: 864x1536 duc, phu cover neo giua nhu nen sanh)
        tj_bg_map: { f: 'bg/map.webp', w: 864, h: 1536 }
    });

    /**
     * Le bong do mem quanh THAN dac (px anh, alpha > 200) cua tung o Codex [trai, tren, phai, duoi] - de than khop dung
     * o luoi 107,5 x 104 va tam than trung tam o (cut_sanh.py in ra).
     */
    var TM = {
        tj_map_tile0: [6, 10, 8, 12], tj_map_tile1: [8, 10, 7, 10], tj_map_tile2: [8, 10, 7, 12], tj_map_cur: [18, 20, 31, 12],
        tj_map_bot: [17, 17, 17, 22], tj_lb_top: [4, 4, 4, 5]
    };

    /** Sprite `key` keo sao cho THAN (bo le TM) = w x h diem, tam than tai (x, y). */
    function solid(key, w, h, x, y) {
        var a = TJ.IMG[key], m = TM[key] || [0, 0, 0, 0];
        var sx = w / (a.w - m[0] - m[2]), sy = h / (a.h - m[1] - m[3]);
        var sp = TJ.sprite(key);
        sp.setScale(sx, sy);
        sp.setPosition(x + (m[2] - m[0]) / 2 * sx, y + (m[1] - m[3]) / 2 * sy);
        return sp;
    }

    /** So do ban do (diem). `T` tinh tu DINH man, `B` tu DAY man - giu nguyen o ca 889 lan 1111. */
    var M = {
        top: 49, bot: 72,
        backX: 17, backT: 25, backSize: 18.6, titleT: 25.5, titleSize: 29,
        ornT: 58.5, ornW: 190,
        cols: 4, margin: 26, gapX: 6, gapY: 9, th: 104,
        baseTop: 81, baseBot: 22,
        num: { dy: 10, size: 47, maxW: 84 },
        stars: { dy: -25, gap: 23, w: 21 },
        lock: { dy: -24, w: 17.5 },
        halo: 1.5,
        starB: 41, starIconW: 32, starGap: 11.5, starSize: 26
    };

    var IVORY = cc.color(244, 235, 217);
    var GOLD = cc.color(232, 196, 112);
    var WIN = cc.color(255, 226, 150);
    var Z = { bg: 0, root: 1, bars: 10, text: 11, fx: 12 };

    function col(k, d) { return (TJ.COL && TJ.COL[k]) || d; }

    var map = {

        /* ---- hinh hoc (thay hang so TP_MAP_*) ------------------------------------------------------------------- */

        _measure: function () {
            this._tw = (this.W - M.margin * 2 - M.gapX * (M.cols - 1)) / M.cols;
            this._th = M.th;
            this._rowStep = this._th + M.gapY;
        },

        _colX: function (c) { return M.margin + c * (this._tw + M.gapX) + this._tw / 2; },

        // 08/12 iOS: cua so cuon ngan lai ST (dai tren ha xuong vung an toan tren)
        _viewH: function () { return this.H - (this.ST || 0) - M.top - M.bot; },
        _viewY0: function () { return M.bot; },

        _contentH: function () {
            return M.baseTop + M.baseBot + this._rows * this._th + (this._rows - 1) * M.gapY;
        },

        _rowDepth: function (r) { return M.baseTop + r * this._rowStep + this._th / 2; },

        /* ---- nen + luoi ----------------------------------------------------------------------------------------- */

        /** Nen dem skyline (agent ART) phu cover neo giua; chua co anh thi giu nen nỉ goc. */
        _buildBg: function () {
            var W = this.W, H = this.H, key = TJ.has('tj_bg_map') ? 'tj_bg_map' : null;
            if (!key) { this._tj_buildBg(); return; }
            var bg = TJ.sprite(key), cs = bg.getContentSize();
            if (cs.width && cs.height) bg.setScale(Math.max(W / cs.width, H / cs.height));
            bg.setPosition(W / 2, H / 2);
            this.addChild(bg, Z.bg);
        },

        _buildMap: function () {
            this._tj_buildMap();
            // o dung trong 0,12 s dau (ctor + lan dung lai o khung dau) thi hien LAN LUOT; o dung khi cuon thi khong
            this._tjIntro = true;
            this._tjRow0 = -1;
            var self = this;
            this.scheduleOnce(function () { self._tjIntro = false; }, 0.12);
        },

        /**
         * Mot O: node goc (`__cx` co dinh - _pick / _deny cua ban goc lam viec tren no) > `vis` (hieu ung vao) > khung Codex
         * + so man + 3 sao | o khoa. O dang choi them quang tim nhip SAU khung. Moi node gan cha NGAY (bay JSB).
         */
        _makeTile: function (n) {
            var host = new cc.Node();
            var w = this._tw, h = this._th, i;
            var open = n <= this._maxOpen, cur = (n === this._maxOpen);
            var got = this._stars[n] | 0;
            var vis = new cc.Node();
            host.addChild(vis, 0);
            host.__vis = vis;

            if (cur && TJ.has('tj_map_halo')) {
                var hl = TJ.fx && TJ.fx.additive ? TJ.fx.additive(TJ.stretch('tj_map_halo', w * M.halo, h * M.halo))
                                                 : TJ.stretch('tj_map_halo', w * M.halo, h * M.halo);
                hl.setOpacity(200);
                vis.addChild(hl, 0);
                hl.runAction(cc.repeatForever(cc.sequence(cc.fadeTo(0.75, 110).easing(cc.easeSineInOut()),
                                                          cc.fadeTo(0.75, 235).easing(cc.easeSineInOut()))));
            }
            var key = cur ? 'tj_map_cur' : 'tj_map_tile' + Math.max(0, Math.min(2, TriPeaksDefs.band(n)));
            var fr = solid(key, w, h, 0, 0);
            if (!open) fr.setColor(cc.color(184, 180, 190));
            vis.addChild(fr, 1);
            if (!TJ.has(key)) this._tjDrawFallback(vis, w, h, open, cur, n);

            var num = TJ.text('' + n, M.num.size, { color: open ? IVORY : cc.color(224, 216, 202), shDY: 2 });
            num.setPosition(0, M.num.dy);
            TJ.fit(num, M.num.maxW);
            vis.addChild(num, 3);

            if (open) {
                for (i = 0; i < 3; i++) {
                    var sk = i < got ? 'tj_map_star' : 'tj_map_star0';
                    var st = TJ.img(sk);
                    if (TJ.has(sk)) st.setScale(M.stars.w / TJ.IMG[sk].w);
                    st.setPosition((i - 1) * M.stars.gap, M.stars.dy);
                    vis.addChild(st, 3);
                }
            } else {
                var lk = TJ.img('tj_map_lock');
                if (TJ.has('tj_map_lock')) lk.setScale(M.lock.w / TJ.IMG.tj_map_lock.w);
                lk.setPosition(0, M.lock.dy);
                vis.addChild(lk, 3);
            }

            // vao bang: o hien lan luot theo hang (chi luc dung lan dau, khong khi cuon)
            if (this._tjIntro) {
                var r = Math.floor((n - 1) / M.cols), c = (n - 1) % M.cols;
                if (this._tjRow0 < 0 || r < this._tjRow0) this._tjRow0 = r;
                var d = 0.12 + Math.max(0, r - this._tjRow0) * 0.07 + c * 0.025;
                vis.setScale(0.55);
                vis.setVisible(false);
                vis.runAction(cc.sequence(cc.delayTime(d), cc.show(), cc.scaleTo(0.28, 1).easing(cc.easeBackOut())));
                if (cur) this._tjCurFx(host, d + 0.3);
            } else if (cur) this._tjCurFx(host, 0);

            host.__unlocked = open;
            return host;
        },

        /** Chua co anh o (agent chua cat) -> o DrawNode don gian de ban do van dung duoc. */
        _tjDrawFallback: function (vis, w, h, open, cur, n) {
            var d = new cc.DrawNode();
            var fill = cur ? cc.color(96, 62, 178, 255) : (open ? cc.color(18, 16, 22, 255) : cc.color(14, 12, 18, 255));
            d.drawRect(cc.p(-w / 2, -h / 2), cc.p(w / 2, h / 2), fill, 3, GOLD);
            vis.addChild(d, 1);
        },

        /** O dang choi: sao vang lap lanh quanh o (luat wow). */
        _tjCurFx: function (host, delay) {
            if (!TJ.fx || !TJ.fx.twinkle) return;
            TJ.fx.twinkle(host, 0, 0, this._tw * 1.05, this._th * 1.0, 6, 0.45, 0, 0.32, delay || 0, WIN);
        },

        /* ---- hai dai che (DAC, z tren luoi) ------------------------------------------------------------------- */

        _buildBars: function () {
            // 08/12 iOS: dai tren (nen onyx + anh + hoa van + SELECT LEVEL + < BACK) do tu day vung an toan tren ST.
            var self = this, W = this.W, st = this.ST || 0, H = this.H - st;

            var top = new cc.Node();
            this.addChild(top, Z.bars);
            this._tjTop = top;
            // DAC: nen phang toi lot duoi anh (o cuon chui duoi, khong lo qua le trong suot cua anh Codex)
            var ONYX = cc.color(12, 10, 16, 255);
            var d0 = new cc.DrawNode();
            // 08/12 iOS (anh "bo slot nen topbar, de kich sat tran" - TriPeaks cung the): lot onyx + anh dai keo kin len tran
            // (khe ST lap than onyx cua chinh anh, dai bong sang tren dat sat tran - TJ.capUp); ST = 0: y nhu cu.
            d0.drawRect(cc.p(0, H - M.top + 3), cc.p(W, H + st), ONYX, 0, ONYX);
            top.addChild(d0, 0);
            var band = solid('tj_lb_top', W + 4, M.top + 6, W / 2, H - (M.top + 6) / 2 + 6);
            top.addChild(band, 1);
            if (st > 0) TJ.capUp(band, 5, 48, 93, H + st);
            var orn = TJ.img('tj_map_orn');
            if (TJ.has('tj_map_orn')) orn.setScale(M.ornW / TJ.IMG.tj_map_orn.w);
            orn.setPosition(W / 2, H - M.ornT);
            top.addChild(orn, 1);
            var title = TJ.text('SELECT LEVEL', M.titleSize, { color: IVORY, shDY: 2 });
            title.setPosition(W / 2, H - M.titleT);
            TJ.fit(title, W - 230);
            top.addChild(title, 2);
            var back = TJ.text('< BACK', M.backSize, { ax: 0, color: IVORY, shDY: 1.5 });
            back.setPosition(M.backX, H - M.backT);
            top.addChild(back, 2);
            this._backBtn = back;

            var bot = new cc.Node();
            this.addChild(bot, Z.bars);
            this._tjBot = bot;
            var d1 = new cc.DrawNode();
            d1.drawRect(cc.p(0, 0), cc.p(W, M.bot - 3), ONYX, 0, ONYX);
            bot.addChild(d1, 0);
            bot.addChild(solid('tj_map_bot', W + 4, M.bot + 6, W / 2, (M.bot + 6) / 2 - 6), 1);
            var total = 0, k;
            for (k in this._stars) total += this._stars[k] | 0;
            var all = TriPeaksLevels.COUNT * 3;
            var lb = TJ.text(total + ' / ' + all + ' STARS', M.starSize, { color: IVORY, shDY: 2 });
            var tw = lb.getContentSize().width;
            var gap = M.starGap, wAll = M.starIconW + gap + tw;
            lb.setPosition(W / 2 - wAll / 2 + M.starIconW + gap + tw / 2, M.starB);
            bot.addChild(lb, 2);
            var si = TJ.img('tj_map_star');
            if (TJ.has('tj_map_star')) si.setScale(M.starIconW / TJ.IMG.tj_map_star.w);
            si.setPosition(W / 2 - wAll / 2 + M.starIconW / 2, M.starB + 1);
            bot.addChild(si, 2);
            this._tjStarLb = lb;
            this._tjStarIc = si;

            // vao bang: 2 thanh truot vao, so sao dem len, sao bung o icon
            var tp = top.getPosition(), bp = bot.getPosition();
            top.setPosition(tp.x, tp.y + 70);
            top.runAction(cc.moveTo(0.34, tp).easing(cc.easeCubicActionOut()));
            bot.setPosition(bp.x, bp.y - 90);
            bot.runAction(cc.sequence(cc.delayTime(0.05), cc.moveTo(0.36, bp).easing(cc.easeCubicActionOut())));
            if (total > 0 && TJ.countUp) {
                TJ.countUp(lb, 0, total, 0.7, function (v) { return v + ' / ' + all + ' STARS'; }, 0.35);
            }
            if (TJ.fx && TJ.fx.stars) {
                this.runAction(cc.sequence(cc.delayTime(1.05), cc.callFunc(function () {
                    if (self._closing) return;
                    var p = si.getParent().convertToWorldSpace(si.getPosition());
                    TJ.fx.stars(self, p.x, p.y, Z.fx, 8, 46, 0, 0.32, WIN);
                    if (TJ.bump) TJ.bump(si);
                })));
            }
        },

        /* ---- cham (thay hang so TP_MAP_TOPBAR / BOTBAR) ---------------------------------------------------------- */

        _tapAt: function (loc) {
            if (loc.y >= this.H - (this.ST || 0) - M.top) {      // 08/12 iOS: dai tren ha ST (ca khe tren = vung BACK)
                // ca dai tren ben trai la vung cham BACK (ngon cai o goc tren trai)
                if (loc.x <= 120) { if (TJ.snd) TJ.snd('click'); this._close(); }
                return;
            }
            if (loc.y <= M.bot) return;
            var hw = this._tw / 2, hh = this._th / 2;
            for (var k in this._rowPool) {
                var row = this._rowPool[k];
                if (Math.abs(loc.y - row.getPositionY()) > hh) continue;
                var tiles = row.__tiles;
                for (var i = 0; i < tiles.length; i++) {
                    var nd = tiles[i];
                    if (Math.abs(loc.x - nd.__cx) > hw) continue;
                    if (!nd.__unlocked) { this._deny(nd); return; }
                    this._pick(nd);
                    return;
                }
                return;
            }
        },

        /** O khoa: rung ngang (ban goc) + o khoa nay + tieng loi nhe. */
        _deny: function (nd) {
            this._tj_deny(nd);
            if (TJ.snd) TJ.snd('lose');
        },

        /** Chon o: tieng click + sao bung + nhan / bung (ban goc) roi vao man. */
        _pick: function (nd) {
            if (TJ.snd) TJ.snd('click');
            if (TJ.fx && TJ.fx.stars) {
                var p = nd.getParent().convertToWorldSpace(cc.p(nd.__cx, 0));
                TJ.fx.stars(this, p.x, p.y, Z.fx, 10, 70, 0, 0.4, WIN);
            }
            this._tj_pick(nd);
        }
    };

    // ban goc cung ten giu `_tj<ten>` qua doan tron o TriPeaksMap.js
    TJ.map = map;
    TJ.MAP_G = M;
})();
