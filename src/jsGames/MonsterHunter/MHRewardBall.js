// FILE: src/jsGames/MonsterHunter/MHRewardBall.js
/**
 * MHRewardBall — popup bóng thưởng và gem bay về thanh gem của Monster Catch, theo BundleAndAdRewardPopupManager /
 * RewardBallManager / RewardDisplayManager / MonsterIncrementEffect / GemBarIncrementEffect gốc (số liệu prefab
 * bundleandadrewardpopup, đối chiếu video bản gốc quà ngày 3-5, 08/10/2026):
 *   open(host, list, o)  popup hiện/tắt tức thì (closePopupEffect tắt), cả popup trượt từ trên 1,1 màn xuống 0,2 s.
 *                        Mỗi phần thưởng một bóng: hàng tối đa 4 bóng chia đều bề ngang, hàng sau thấp 270 px (hàng 2 chia
 *                        bề ngang cho số bóng còn lại). Bóng rơi từ trên một màn (InSine 0,85-1 s) rồi nảy, lắc mỗi 1,5 s.
 *                        Chạm bóng: nắp tách + khói, quà phình 0,1 -> 1; quái thì icon lớn bay vào, kẹo "xN" nhảy vào
 *                        icon, vòng kẹo chạy; gem / gói gem thì gem toả rồi bay về thanh gem. Quà cộng vào hồ sơ TỪNG BÓNG
 *                        lúc đó (UpdateDatabase). Mở bóng mới khi bóng trước chưa diễn xong: bóng trước hiện + cộng ngay.
 *                        Chạm nền: mở bóng chưa mở đầu tiên, hết bóng thì đóng. "+" thanh gem (chỉ bấm được ở tầng 0):
 *                        lần 1 mở hết bóng không hiệu ứng, lần 2 đóng + sang Shop. Back: không làm gì (đúng máy gốc).
 *                        list = [{t, q, id}] (MHRules: t 0 kẹo quái, 1 gói gem, 2 gem, 3 quái ngẫu nhiên, 4 item, 5 tim);
 *                        o = {layer (gói ưu đãi 0, quà ngày 2), daily: số ngày (hiện "DAILY REWARD n" + dòng quà ngày 7),
 *                             again: lượt x2 (không hiện nút x2 nữa)}
 *                        Thêm 10/10 (anh duyệt, gốc không có): quà ngày mở hết bóng mà có video thì nút vàng "x2 REWARD"
 *                        thay dòng "Open your rewards!"; xem hết video -> đóng, mở lại popup với ĐÚNG danh sách quà đó
 *                        (cộng lần hai khi mở từng bóng).
 *   daily(host)          StartSceneManager.CheckDailyReward lúc dựng sảnh: sang ngày mới thì mở quà ngày kế ở tầng 2
 *   GemBar(host)         GemBarIncrementEffect: bộ đếm số gem + các gói gem đang bay (sảnh giữ một bản, trận một bản)
 * host = sảnh (MHLobby): stage, input, hy, topZ, gemBar, gem (GemBar), pushPopup, refreshTop, _setGems. Trận (MHBattleLayer
 * ._gemHost) thêm gemFrom / gemAdding / gemDone: chế độ "+N" đếm số gem của trận, không đếm số ví (sửa 12/10).
 */
var MHRewardBall = (function () {
    var B = MHBattlePopups;
    var MONSTER = 0, GEMPACK = 1, GEM = 2, ITEM = 4, HEART = 5;
    var PACK_FLY = [9, 11, 13, 15, 18, 20];          // GemBarIncrementEffect.packToNumOfFlying (gói gem 0..5)
    var GEM_SCALE = 0.7 * 0.85;                      // flyingGemSample ss 0,7 nằm dưới GemBar scale 0,85
    var ICON_Z = -12.1;                              // z thế giới GemIcon (GemBar -12, icon -0,1)
    var SEQ_TAG = 7341, SHAKE_TAG = 7342, MOVE_TAG = 7343, PULSE_TAG = 7344;
    // trong popup (localZOrder = -z x 1000): bóng 3500; kẹo bay sinh ở z bóng - 2 nên trên mọi thứ; quầng hạ cánh ở z
    // quái của icon - 2
    var FLY_Z = 6000, LAND_Z = 2500;
    var X2_DEF = 'GameoverRevivePopup/frame (1)/Content/endgameBtn';

    function oq(a) { return a.easing(cc.easeQuadraticActionOut()); }   // ease mặc định DOTween
    function rnd(a, b) { return a + Math.random() * (b - a); }

    // ------------------------------------------------------------------ GemBarIncrementEffect
    /**
     * Một gói gem = AddGemIncrement(vị trí, số gem, số viên, bán kính toả): số viên = số viên truyền vào (kẹp 12 chỉ khi
     * số gem == số viên); các viên toả xoắn ốc 0,4 s (viên i: hướng lên xoay Lerp(5, 720, i/n) độ, xa Lerp(0,1, bán kính,
     * i/n) m, nghiêng Random.Range(-30, 30) độ trong 0,35 s), chờ createGemDur 0,5 s rồi cứ 0,1 s bay một viên (DOJump cao
     * 2-3,5 m, 0,9 s); hết (n - 1) x 0,1 + 0,9 s thì bay nốt và xoá gói. Số trên thanh: gói đầu (danh sách rỗng) lấy gem hồ
     * sơ lúc gọi làm gốc (gốc gọi TRƯỚC khi cộng), gói sau chạy tiếp từ số đang hiện, đích cộng dồn, thời gian lấy phần dài
     * hơn; chỉ chạy ở khung có gói đã qua 0,5 s chờ; hết gói thì số = hồ sơ (event 6).
     * Số đang chạy gốc luôn là gem HỒ SƠ (gemQuantityText = curGemQuantity) kể cả trong trận, nơi GemBarManager hiện "+N" (chế
     * độ 1) — số ví loé lên rồi giật về "+N" lúc hết gói. Sửa 12/10 (anh: "+12 xem video x3 thấy số ví rồi lại về +12"):
     * host.gemFrom(o) (nếu có) cho số gốc của gói đầu thay cho gem hồ sơ (trận chế độ 1: số "+N" đang hiện, nên đếm +12 ->
     * +36), host.gemAdding(n, o) (nếu có) được báo trước mỗi gói (trận cộng phần gem chỉ để hiện); host.gemDone() (nếu có)
     * thay cho bước "số = hồ sơ" lúc hết gói. Sảnh không có hai móc đầu: y như gốc.
     */
    function GemBar(host) {
        this.h = host;
        this.list = [];
        this.jumps = [];
        this.base = this.cur = this.target = 0;
        this.dur = this.cd = 0;
    }
    GemBar.prototype = {
        busy: function () { return this.list.length > 0; },
        /**
         * from = node (toả từ tâm node) hoặc điểm trên stage, null = giữa màn. o = {applied: số gem hồ sơ ĐÃ cộng trước khi
         * gọi (mua gói gem, gem free...), z: z vẽ gem lúc toả, hideAt: e (0..1) của nhịp nhảy mà gem lọt ra sau nền popup,
         * dropAt / dropZ: từ e = dropAt gem xuống z dropZ (lọt sau lớp tối bán trong suốt, vẫn thấy mờ), run: gem nhặt trong
         * trận (đã vào gemEarned — móc gemAdding của trận không cộng thêm vào số hiện)}.
         */
        add: function (from, added, flying, range, o) {
            o = o || {};
            var total = flying > 12 && added === flying ? 12 : flying, d = (total - 1) * 0.1 + 0.9;
            if (this.h.gemAdding) this.h.gemAdding(added, o);
            if (!this.list.length) {
                this.base = this.cur = this.h.gemFrom ? this.h.gemFrom(o) : MHProfile.gems() - (o.applied || 0);
                this.target = this.base + added;
                this.dur = this.cd = d;
            } else {
                this.base = this.cur;
                this.target += added;
                this.dur = this.cd = Math.max(this.cd, d);
            }
            var ns = this.burst(from, total, range === undefined ? 1 : range, o), gems = [];
            for (var i = 0; i < ns.length; i++) gems.push({ n: ns[i], hideAt: o.hideAt, dropAt: o.dropAt, dropZ: o.dropZ });
            this.list.push({ delay: 0.5, total: total, flown: 0, dur: d, timer: 0, gems: gems });
        },
        /**
         * AddPackIncrement: số viên theo gói k, số chạy `gems` (số gem thật của bóng). Gốc chạy theo gem của gói SHOP k
         * (gói ưu đãi cộng ít hơn: số vọt tới số gói rồi giật về số thật) — lỗi gốc, đã sửa.
         */
        pack: function (from, k, gems, range, o) { this.add(from, gems, PACK_FLY[k], range, o); },
        /** FinishQuickly: mọi viên đang chờ bay luôn, xoá gói, số = hồ sơ. */
        finish: function () {
            if (!this.list.length) return;
            for (var i = this.list.length - 1; i >= 0; i--) {
                var g = this.list[i].gems;
                while (g.length) this.fly(g.shift());
            }
            this.list.length = 0;
            this.done();
        },
        /** Hết gói (event 6): GemBarManager.OnGemQuantityChanged của màn. */
        done: function () {
            if (this.h.gemDone) this.h.gemDone();
            else this.h._setGems(MHProfile.gems());
        },
        update: function (dt) {
            var i, j;
            // DOJump bản DOTween cũ (khớp video gốc): e = OutQuad(t / 0,9); vị trí = Lerp(đầu, icon, e) + nhảy h x 4e(1 - e)
            for (j = this.jumps.length - 1; j >= 0; j--) {
                var g = this.jumps[j];
                g.t += dt;
                var u = Math.min(1, g.t / 0.9), e = 1 - (1 - u) * (1 - u);
                g.n.setPosition(g.sx + (g.ex - g.sx) * e, g.sy + (g.ey - g.sy) * e + g.h * 4 * e * (1 - e));
                if (g.hideAt !== undefined && e >= g.hideAt) g.n.setVisible(false);
                if (g.dropAt !== undefined && !g.dropped && e >= g.dropAt) { g.dropped = true; g.n.setLocalZOrder(g.dropZ); }
                if (u >= 1) { g.n.removeFromParent(true); this.jumps.splice(j, 1); }
            }
            if (!this.list.length) return;
            var active = false;
            for (i = this.list.length - 1; i >= 0; i--) {
                var pk = this.list[i];
                if (pk.delay > 0) { pk.delay -= dt; continue; }
                pk.timer += dt;
                if (pk.timer < pk.dur) {
                    if (pk.flown < pk.total && 0.1 * pk.flown < pk.timer) { this.fly(pk.gems.shift()); pk.flown++; }
                } else {
                    while (pk.gems.length) this.fly(pk.gems.shift());
                    this.list.splice(i, 1);
                }
                active = true;
            }
            if (active && this.cd >= 0) {
                this.cd -= dt;
                var f = Math.max(0, Math.min(1, 1 - this.cd / this.dur));
                this.cur = Math.floor(this.base + (this.target - this.base) * f);
                this.h._setGems(this.cur);
            }
            if (!this.list.length) this.done();
        },
        /** Viên gem bắt đầu nhảy từ chỗ đang đứng tới GemIcon. */
        fly: function (g) {
            if (!g) return;
            var t = this.landing();
            g.n.stopAllActions();
            this.jumps.push({ n: g.n, sx: g.n.getPositionX(), sy: g.n.getPositionY(), ex: t.x, ey: t.y,
                              h: rnd(200, 350), t: 0, hideAt: g.hideAt, dropAt: g.dropAt, dropZ: g.dropZ });
        },
        /** n viên flyingGemSample toả xoắn ốc từ from (trả node các viên, nằm trên stage ở z o.z / trên thanh gem). */
        burst: function (from, total, range, o) {
            var h = this.h, st = h.stage, out = [], i;
            var p0 = !from ? cc.p(0, 0) : from.convertToWorldSpace ? st.convertToNodeSpace(from.convertToWorldSpace(cc.p(0, 0))) : from;
            var z = o.z !== undefined ? o.z : h.topZ + 1;
            for (i = 0; i < total; i++) {
                var f = i / total, ang = (5 + 715 * f) * Math.PI / 180, r = (0.1 + (range - 0.1) * f) * 100;
                var g = MHArt.sprite('OfficialSpriteCollection/icon_gem', [GEM_SCALE, GEM_SCALE]);
                g.setPosition(p0.x, p0.y);
                st.addChild(g, z);
                g.runAction(oq(cc.moveTo(0.4, p0.x - Math.sin(ang) * r, p0.y + Math.cos(ang) * r)));
                g.runAction(oq(cc.rotateTo(0.35, 30 - Math.floor(Math.random() * 60))));
                out.push(g);
            }
            return out;
        },
        /** landingPos = GemIcon (vị trí trên stage). */
        landing: function () {
            var icon = MHLayout.find(this.h.gemBar, 'GemIcon');
            return this.h.stage.convertToNodeSpace(icon.convertToWorldSpace(cc.p(0, 0)));
        }
    };

    // ------------------------------------------------------------------ BundleAndAdRewardPopup
    /** RewardDisplayManager.Init: quái = nền hạng màu hạng + chữ hạng, hình, "xN"; còn lại hình theo loại + "+N". */
    function display(d, r) {
        var tb = MHLayout.find(d, 'scaleWrapper/TierBg');
        if (tb) tb.setVisible(false);
        if (r.t === MONSTER) {
            var mon = MHData.monsters[r.id];
            if (tb) {
                tb.setVisible(true);
                if (tb._vis) MHArt.tint(tb._vis, MHLobbyPopups.tierColor(mon.tier));
                MHLayout.setText(MHLayout.find(tb, 'TextMeshPro'), MHRules.TIER_NAME[mon.tier]);
            }
            B.setSprite(MHLayout.find(d, 'scaleWrapper/monster'), 'PokemonCollection/' + r.id);
            MHLayout.setText(MHLayout.find(d, 'scaleWrapper/multiplier'), r.q < 0 ? '' : 'x' + r.q);
            return;
        }
        var name = r.t === GEMPACK ? 'gempack' + r.id : r.t === GEM ? 'gempack0' : r.t === ITEM ? 'item_' + (r.id + 1) :
                   r.t === HEART ? 'icon_heart' : null;
        if (name) B.setSprite(MHLayout.find(d, 'GemSprite'), 'OfficialSpriteCollection2/' + name);
        MHLayout.setText(MHLayout.find(d, 'gemQuantityText'), '+' + r.q);
    }

    /**
     * Wow 05/11 (MH_FX), quà ngày: ruy băng DAILY REWARD bung + loé + lấp lánh quanh ruy băng, bảng DAY n bung, dải "Day 7
     * reward contains" + 3 item bung so le, dòng "Tap the orb to open!" thở. Cầu rơi / lắc / tay chỉ giữ như cũ.
     */
    function dailyWow(p, dc) {
        if (!dc) return;
        var F = MH_FX, W = MHLayout, rb = MHLayout.find(dc, 'mcRibbon');
        W.popIn(rb, 0.05, { from: 0.3, over: 1.06 });
        if (rb) {
            W.glowFlash(dc, rb.getPositionX(), rb.getPositionY(), 760, 0.2, { op: 170, z: rb.getLocalZOrder() - 1 });
            var tw = [[-380, 40, 0.6], [360, 60, 1.3], [-250, -40, 2.0], [300, -30, 2.7], [0, 95, 3.3]];
            for (var i = 0; i < tw.length; i++) W.twinkle(dc, rb.getPositionX() + tw[i][0], rb.getPositionY() + tw[i][1], tw[i][2], { d: 50, z: 3000, rest: 1.5 });
        }
        W.stagger([MHLayout.find(dc, 'mcDayPlate'), MHLayout.find(dc, 'DailyTitle')], 0.16, 0.0);
        W.stagger([MHLayout.find(dc, 'mcDStrip'), MHLayout.find(dc, 'TextMeshPro'), MHLayout.find(dc, 'Sprite8 (1)'),
                   MHLayout.find(dc, 'Sprite8'), MHLayout.find(dc, 'Sprite8 (2)')], 0.24, 0.05);
        W.popBreathe(p.find('OpenText'), 0.5, F.breatheSoft);
    }
    function open(host, list, o) {
        o = o || {};
        var layer = o.layer || 0, gb = host.gem;
        var p = MHLobbyPopups.open(host, 'bundleandadrewardpopup', { layer: layer, effect: false, spawn: true });
        var root = p.node;
        MHSound.play('sfx_skill_ready');
        // SetupDailyReward
        var dc = p.find('DailyRewardContent');
        if (dc) dc.setVisible(!!o.daily);
        // reskin (mockup gen/m3/m3_daily): quà ngày trên nền đền đá riêng (cảnh 9:16 phủ kín, giữ tỉ lệ), ruy băng DAILY REWARD
        // + bảng "DAY n" + dải "Day 7 reward contains" bám mép trên, quả cầu to đặt trên bệ đá, tay chỉ gõ vào quả đầu
        var dbg = p.find('mcDailyBg'), hand = p.find('mcHand'), rs = !!dbg && !!o.daily;
        if (rs) {
            dbg.setVisible(true);
            var bsz = MHArt.size(dbg._def.sp), bax = MHArt.axes(dbg._def.sp);
            var bhx = host.hx || (host.stage && host.stage.hx) || 540;
            var bk = Math.max((2 * bhx + 4) / bsz.w, (2 * host.hy + 8) / bsz.h);
            if (dbg._vis && bax) dbg._vis.setScale(bk * bax[0], bk * bax[1]);
            if (dc) dc.setPositionY(dc.getPositionY() + Math.max(0, host.hy - MHLayout.safeTop() - 960));   // iOS: dưới tai thỏ
            p.text('OpenText', 'Tap the orb to open!');
        }
        if (o.daily) p.text('DailyRewardContent/DailyTitle', (dbg ? 'DAY ' : 'DAILY REWARD ') + o.daily);
        // gem của bóng sinh ở z bóng - 2 (trước popup) rồi nhảy về GemIcon (z -12,1): popup tầng 2 (gốc z -17) thì gem lọt ra
        // sau nền popup giữa chừng (khuất), tầng 0-1 thì không
        var rootZ = -7 - 5 * layer, spawnZ = rootZ - 5.5, gemO = { z: Math.max(host.topZ + 1, p.z + 2) };
        if (spawnZ < rootZ && ICON_Z > rootZ) gemO.hideAt = (rootZ - spawnZ) / (ICON_Z - spawnZ);

        // ---- MonsterIncrementEffect (NewMonsterIcon (2)): pendingDur 0,2, flyingDur 0,7, incrementDur 0,3, nhảy 2-3,5 m.
        //      InitInAndOutPos(cao màn, lên) + SetStayOutsideScreen: icon chờ trên một màn
        var ic = p.find('NewMonsterIcon (2)'), sw = MHLayout.find(ic, 'scaleWrapper'), icS = ic.getScaleX();
        var icIn = cc.p(ic.getPositionX(), ic.getPositionY()), icOut = cc.p(icIn.x, icIn.y + 2 * host.hy);
        // reskin quà ngày (anh 06/11): icon quái lật đè dải "Day 7 reward contains", nhãn NEW nấp sau dải -> hạ icon cho đỉnh
        // nhãn NEW (tâm icon + 170 x tỉ lệ, đo máy) nằm dưới mép dưới dải (cả phần DailyRewardContent dời lên) 12 đv
        var dStrip = rs && dc ? MHLayout.find(dc, 'mcDStrip') : null;
        if (dStrip) {
            var dsH = dStrip._def && dStrip._def.dim ? dStrip._def.dim[1] : 77;
            var dsLo = dc.getPositionY() + dStrip.getPositionY() - dsH / 2 - 12;
            icIn.y -= Math.max(0, icIn.y + 170 * icS - dsLo);
            icOut.y = icIn.y + 2 * host.hy;
        }
        var tmpl = MHLayout.find(ic, 'flyingMonsterItem'), nameT = MHLayout.find(ic, 'NameText');
        var mon = MHLayout.find(sw, 'monster');
        var land = cc.p(icIn.x + sw.getPositionX() + mon.getPositionX() * sw.getScaleX(),
                        icIn.y + sw.getPositionY() + mon.getPositionY() * sw.getScaleY());
        var bar = MHLayout.find(sw, 'candyBarProgress'), txt = MHLayout.find(sw, 'progressText');
        var incId = -1, req = 0, maxLv = false, inc = null, flyers = [];
        ic.setPosition(icOut);
        function setBar(f) { if (bar && bar._vis && bar._vis.setPercentage) bar._vis.setPercentage(100 * Math.max(0, Math.min(1, f))); }
        function setTxt(s) { if (txt && txt._ct !== s) { txt._ct = s; MHLayout.setText(txt, s); } }
        function moveIcon(to, t) {
            ic.stopActionByTag(MOVE_TAG);
            var a = oq(cc.moveTo(t, to.x, to.y));
            a.setTag(MOVE_TAG);
            ic.runAction(a);
        }
        /** UpdateMonsterData(id, true) + SetMonsterIncrementFlyIn(0,5): quái, "Lv.N", vòng + chữ kẹo theo hồ sơ, NEW khi 0
         *  kẹo, tên; bay xuống chỗ cũ. */
        function iconIn(id) {
            var c = MHProfile.levelUpCost(id);
            incId = id; req = c.candy; maxLv = c.max;
            MHLobbyPopups.icon(ic, id, { level: true, candy: true, isNew: MHProfile.candy(id) === 0 });
            if (txt) txt._ct = null;
            MHLayout.setText(nameT, MHData.monsters[id].name);
            moveIcon(icIn, 0.5);
        }
        /** SetMonsterIncrementFlyOut(0,3): bay lên khỏi màn, dừng đổ kẹo, về tỉ lệ gốc. */
        function iconOut() {
            moveIcon(icOut, 0.3);
            inc = null;
            ic.stopActionByTag(PULSE_TAG);
            ic.setScale(icS);
        }
        /** CreateFlyingObject(vị trí bóng, q, hiện số, đã cộng): flyingMonsterItem x1,5 + "xq", chờ 0,2 s rồi nhảy vào quái
         *  của icon (vị trí lúc tạo). */
        function candyFly(b, r) {
            var f = MHLayout.build(tmpl._def);
            f.setVisible(true);
            B.setSprite(f, 'PokemonCollection/' + r.id);
            var num = MHLayout.find(f, 'numberText (1)');
            if (num) { num.setVisible(true); MHLayout.setText(num, 'x' + r.q); }
            var s = root.convertToNodeSpace(b.n.convertToWorldSpace(cc.p(0, 0)));
            f.setPosition(s);
            root.addChild(f, FLY_Z);
            flyers.push({ n: f, t: -0.2, sx: s.x, sy: s.y, ex: land.x, ey: land.y, h: rnd(200, 350), q: r.q });
        }
        /**
         * Hạ cánh: thu kẹo, sfx_rightGes, SkillBtnRecoverEffect; SetIncrement(q, 0,3 s, x1,07, đã cộng): icon phình 0,15 s rồi
         * về 0,15 s; kẹo chạy từ (hồ sơ - q) lên hồ sơ — đang chạy dở thì từ số đang hiện tới đích cũ + q.
         */
        function landCandy(fl) {
            fl.n.removeFromParent(true);
            MHSound.play('sfx_rightGes');
            MHUpgrade.FX.recover(root, fl.ex, fl.ey, LAND_Z);
            ic.stopActionByTag(PULSE_TAG);
            ic.setScale(icS);
            var a = cc.sequence(oq(cc.scaleTo(0.15, icS * 1.07)), oq(cc.scaleTo(0.15, icS)));
            a.setTag(PULSE_TAG);
            ic.runAction(a);
            if (!inc) { var c0 = MHProfile.candy(incId) - fl.q; inc = { cur: c0, start: c0, fin: c0 + fl.q, t: 0 }; }
            else { inc.start = inc.cur; inc.fin += fl.q; inc.t = 0; }
        }

        // ---- bóng
        var sample = p.find('RewardBall'), balls = [], unopened = list.length, last = null, tabCount = 0;
        // nền (OnClickRandomly) đăng ký trước: chạm trúng bóng thì bóng ưu tiên. Bóng và nền chỉ có tk2dUIItem: không tiếng
        // click, không co khi nhấn
        p.on(p.find('bg'), function () {
            if (unopened < 1) { close(); return; }
            for (var i = 0; i < balls.length; i++) if (!balls[i].opened) { clickOpen(balls[i]); return; }
        }, { press: false });
        /** RewardBallManager.RestartShakeEffect: z +4 độ 0,05 s, -4 độ 0,1 s, về 0 0,05 s (OutQuad từng nhịp). */
        function shake(b) {
            b.n.stopActionByTag(SHAKE_TAG);
            b.n.setRotation(0);
            var a = cc.sequence(oq(cc.rotateTo(0.05, -4)), oq(cc.rotateTo(0.1, 4)), oq(cc.rotateTo(0.05, 0)));
            a.setTag(SHAKE_TAG);
            b.n.runAction(a);
        }
        /** Init + DoFallFromSkyEffect: hai nửa bật về tâm, quà tắt, lắc ngay; rơi từ trên một màn (InSine 0,85-1 s), chạm đất
         *  DOPunchPosition (0, 1 m) 0,4 s vibrato 1 = lên 100 px 0,133 s, về 0,267 s. */
        function initBall(bn, r) {
            var b = { n: bn, r: r, opened: false, changed: false, db: false, playing: false, shakeT: 0,
                      x: bn.getPositionX(), y: bn.getPositionY(),
                      up: MHLayout.find(bn, 'upperHalfWrapper'), lo: MHLayout.find(bn, 'lowerHalfWrapper'),
                      gem: MHLayout.find(bn, 'GemReward'), mon: MHLayout.find(bn, 'MonsterReward') };
            b.cur = r.t === MONSTER ? b.mon : b.gem;
            b.up.setVisible(true); b.up.setPosition(0, 0);
            b.lo.setVisible(true); b.lo.setPosition(0, 0);
            b.gem.setVisible(false); b.mon.setVisible(false);
            shake(b);
            bn.setPositionY(b.y + 2 * host.hy);
            bn.runAction(cc.sequence(cc.moveTo(rnd(0.85, 1), b.x, b.y).easing(cc.easeSineIn()),
                                     oq(cc.moveTo(0.4 / 3, b.x, b.y + 100)), oq(cc.moveTo(0.8 / 3, b.x, b.y))));
            p.on(bn, function () { clickOpen(b); }, { press: false });
            return b;
        }
        var n = list.length, per = Math.min(4, n), gap = 1080 / Math.max(1, per), y = sample.getPositionY(), i;
        // reskin quà ngày: hàng cầu trên bệ đá (tâm y -237), 1 quả x1,6 như mockup, nhiều quả nhỏ dần và khít vào bệ
        var dS = rs ? [1.6, 1.35, 1.15, 1.0][per - 1] : 1, dGap = rs && per < 4 ? Math.min(gap, 330) : gap;
        if (rs) y = -237;
        if (rs && n > 4) { var ot0 = p.find('OpenText'); if (ot0) ot0.setPositionY(-720); }
        for (i = 0; i < n; i++) {
            if (i > 0 && i % per === 0) { y -= 270; gap = dGap = 1080 / (n - per); }
            var bn = MHLayout.build(sample._def, { hy: host.hy, hx: host.hx });
            bn.setVisible(true);
            bn.setPosition(dGap * (i % per + 0.5 - (i < per ? per : n - per) / 2), y);
            if (rs && i < per) bn.setScale(dS);
            root.addChild(bn, sample.getLocalZOrder());
            balls.push(initBall(bn, list[i]));
        }
        sample.setVisible(false);
        if (rs && hand) {
            hand.setVisible(true);
            hand.setPosition(balls[0].x + 204 * dS / 1.6, balls[0].y - 74 * dS / 1.6);
            hand.runAction(cc.repeatForever(cc.sequence(oq(cc.moveBy(0.3, -16, 16)), oq(cc.moveBy(0.3, 16, -16)),
                                                        cc.delayTime(0.25))));
        }
        if (rs) dailyWow(p, dc);

        /** OnClickOpen: chưa mở thì ChangeStateToOpened + OpenReward. */
        function clickOpen(b) {
            if (b.opened) return;
            changeState(b);
            openReward(b);
        }
        /** ChangeStateToOpened (một lần): dừng lắc, góc 0; popup OnRewardBallOpen: bóng trước diễn dở thì hiện ngay, icon bay
         *  lên, gem đang chờ bay hết. */
        function changeState(b) {
            if (b.changed) return;
            b.opened = b.changed = true;
            if (rs && hand && b === balls[0]) { hand.stopAllActions(); hand.setVisible(false); }
            b.n.stopActionByTag(SHAKE_TAG);
            b.n.setRotation(0);
            unopened--;
            if (unopened < 1) showX2();
            if (last) anotherOpen(last);
            iconOut();
            gb.finish();
            last = b;
        }
        /**
         * OpenReward: sfx_openPkb, nắp trên lên 100 px / nắp dưới xuống 100 px (0,3 s), khói; 0,15 s quà hiện phình 0,1 -> 1
         * (0,15 s); 0,3 s tắt hai nắp; chờ flyingDelayDur 0,3 s; quái: icon bay vào (0,5 s); rồi quà bay (gem / kẹo) + cộng.
         */
        function openReward(b) {
            MHSound.play('sfx_openPkb');
            b.up.runAction(oq(cc.moveTo(0.3, 0, 100)));
            b.lo.runAction(oq(cc.moveTo(0.3, 0, -100)));
            MHUpgrade.FX.smoke(b.n, 0, 0, -1);
            b.playing = true;
            var acts = [cc.delayTime(0.15), cc.callFunc(function () { show(b, true); }),
                        cc.delayTime(0.15), cc.callFunc(function () { b.up.setVisible(false); b.lo.setVisible(false); }),
                        cc.delayTime(0.3)];
            if (b.r.t === MONSTER) acts.push(cc.callFunc(function () { iconIn(b.r.id); }), cc.delayTime(0.5));
            acts.push(cc.callFunc(function () { b.playing = false; release(b); }));
            var s = cc.sequence(acts);
            s.setTag(SEQ_TAG);
            b.n.runAction(s);
        }
        function show(b, anim) {
            var d = b.cur;
            display(d, b.r);
            d.setVisible(true);
            if (anim) { d.stopAllActions(); d.setScale(0.1); d.runAction(oq(cc.scaleTo(0.15, 1))); }
        }
        /** Cuối OpenReward: gem bay (gem: số gem = số viên, toả 0,9 m; gói gem: AddPackIncrement toả 1,1 m) / kẹo bay; cộng. */
        function release(b) {
            var r = b.r, at = host.stage.convertToNodeSpace(b.n.convertToWorldSpace(cc.p(0, 0)));
            if (r.t === GEM) { gb.add(at, r.q, r.q, 0.9, gemO); MHSound.play('sfx_buy_gem'); }
            else if (r.t === GEMPACK) { gb.pack(at, r.id, r.q, 1.1, gemO); MHSound.play('sfx_buy_gem'); }
            else if (r.t === MONSTER) candyFly(b, r);
            grantOnce(b);
        }
        /** UpdateDatabase: mỗi bóng cộng đúng một lần. Gem cộng vào hồ sơ không đổi số trên thanh (gốc không bắn event 6). */
        function grantOnce(b) {
            if (b.db) return;
            b.db = true;
            MHProfile.grant(b.r);
            // UpdateDatabase loại 5 (tim): AddHeart rồi sự kiện 12
            if (b.r.t === HEART && typeof MHChallenge !== 'undefined') MHChallenge.heartChanged();
        }
        /** OnAnotherRewardOpen: chuỗi mở còn chạy thì cắt, mở không hiệu ứng. */
        function anotherOpen(b) {
            if (!b.playing) return;
            b.n.stopActionByTag(SEQ_TAG);
            b.playing = false;
            openNoFx(b);
        }
        /** OpenRewardWithoutEffect: khói, tắt nắp, quà hiện (không phình), cộng. */
        function openNoFx(b) {
            changeState(b);
            MHUpgrade.FX.smoke(b.n, 0, 0, -1);
            b.up.setVisible(false);
            b.lo.setVisible(false);
            show(b, false);
            grantOnce(b);
        }
        /** FinishQuickly: mọi bóng chưa mở mở luôn không hiệu ứng. */
        function finishAll() {
            if (unopened < 1) return;
            for (var k = 0; k < balls.length; k++) if (!balls[k].opened) openNoFx(balls[k]);
            unopened = 0;
        }
        /** OnClosePopup: gem bay hết, đóng tức thì; sảnh cập nhật (event 1 + 6). */
        function close() {
            if (p.closed) return;
            gb.finish();
            p.close();
            if (host.refreshTop) host.refreshTop();
        }

        root.schedule(function (dt) {
            var k;
            // Update: bóng chưa mở cứ 1,5 s lắc lại
            for (k = 0; k < balls.length; k++) {
                var b = balls[k];
                if (b.opened) continue;
                b.shakeT += dt;
                if (b.shakeT >= 1.5) { b.shakeT -= 1.5; shake(b); }
            }
            // kẹo bay: DOJump bản cũ 0,7 s
            for (k = flyers.length - 1; k >= 0; k--) {
                var fl = flyers[k];
                fl.t += dt;
                if (fl.t < 0) continue;
                var u = Math.min(1, fl.t / 0.7), e = 1 - (1 - u) * (1 - u);
                fl.n.setPosition(fl.sx + (fl.ex - fl.sx) * e, fl.sy + (fl.ey - fl.sy) * e + fl.h * 4 * e * (1 - e));
                if (u >= 1) { flyers.splice(k, 1); landCandy(fl); }
            }
            if (!inc) return;
            // MonsterIncrementEffect.Update: Lerp kẹo, vòng = kẹo / Candytoup, chữ "(int)kẹo/Candytoup"; xong: UpdateCandy(true, đích)
            inc.t += dt;
            if (inc.t < 0.3) {
                inc.cur = inc.start + (inc.fin - inc.start) * inc.t / 0.3;
                setBar(req ? inc.cur / req : 1);
                setTxt(Math.floor(inc.cur) + '/' + req);
                return;
            }
            var fin = inc.fin;
            inc = null;
            setBar(maxLv ? 1 : fin / Math.max(1, req));
            setTxt(maxLv ? 'MAX' : '<size=140%>' + fin + '</size>/' + req);
        }, 0);

        // ---- x2 quà ngày (thêm 10/10): nút END GAME của popup thua (btn_yellow) nới rộng, đăng ký sau nền nên được ưu tiên
        var x2 = null, x2Cover = null;
        function showX2() {
            if (!o.daily || o.again || x2 || !B.adReady()) return;
            var d = JSON.parse(JSON.stringify(MHLayout.def('gameoverrevivepopup', X2_DEF)));
            d.n = 'x2Btn'; d.p = [0, -800]; d.z = -0.2; d.dim = [420, 138.4]; d.box = [0, -14, 488, 176];
            x2 = MHLayout.build(d);
            root.addChild(x2, MHLayout.zOrder(d));
            MHLayout.restamp(x2);
            MHLayout.setText(MHLayout.find(x2, 'resumeText (1)'), 'x2 REWARD <sprite=2>');
            var ot = p.find('OpenText');
            if (ot) ot.setVisible(false);
            p.on(x2, function () {
                if (x2Cover || p.closed) return;
                MHSound.play('sfx_click_positive');
                x2Cover = B.blackCover(host, MHLayout.layerZ(host, layer + 1) - 1);
                B.rewarded(function (got, shown) {
                    if (!shown) { x2Cover = null; return; }
                    x2Cover.close();
                    x2Cover = null;
                    if (!got || p.closed) return;
                    close();
                    open(host, list, { layer: layer, daily: o.daily, again: true });
                }, true);
            });
        }

        // OnHandleChangeTabView ("+" thanh gem): lần đầu chặn đổi tab, mở hết bóng; lần sau đóng, cho đổi tab
        p.onTabChange = function () {
            if (tabCount) { close(); return true; }
            tabCount = 1;
            finishAll();
            return false;
        };
        p.onBack = function () {};
        return p;
    }

    function daily(host) {
        var n = MHProfile.dailyCheck();
        if (!n) return null;
        return open(host, MHRules.dailyRewards(n, MHProfile.areaCount(), Math.random), { layer: 2, daily: n });
    }

    return { open: open, daily: daily, GemBar: GemBar, display: display, PACK_FLY: PACK_FLY };
})();
