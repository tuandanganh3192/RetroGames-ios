// FILE: src/jsGames/MonsterHunter/MHMiningLayer.js
/**
 * MHMiningLayer — màn trận Mining (MiningScene gốc, lastScene 2): nền BG3 + sân, quái đối thủ trên / đội dưới (TournamentMonster:
 * thanh máu "HP a/b", số đỏ dưới quái, khiên, chữ khắc hệ, 6 ô đạn mỗi bên), HUD (pause, thanh giờ đáy màn, cảnh báo đỏ,
 * pokeball hai đội, nút đổi quái góc trái dưới), vệt vẽ.
 *
 * Luật ở MHMining (bước 0,02 s); lớp này mỗi khung chạy hội thoại đang mở, update(dt), rồi rút sự kiện ra vẽ. Toạ độ px
 * stage (1 m = 100 px, gốc giữa màn). Thứ tự vẽ theo z thế giới gốc: quái (-1) < đạn / hiệu ứng (-3) < ô đạn: thanh ký
 * hiệu, số sát thương (-4..-5) < chữ khắc hệ (-6) < HUD — ô đạn và chữ khắc hệ dựng lại vào lớp "front" trên lớp hiệu ứng.
 *
 * HUD mới (anh 09/11, BRIEF_0911 mục 15; mockup Codex mc-reskin-art/gen/fb0911/mine_mock.png, kit_m1): trên cùng huy hiệu
 * "AREA n" (trái) + nút pause vuông (phải); dưới đó THANH GIỜ LƯỢT 3 lớp (rãnh < ruột ProgressTimer < viền rỗng có đồng hồ
 * cát, chữ TURN TIMER, sắp hết giờ thì ruột nháy đỏ) thay thanh mảnh ở đáy; dải "DEFEAT N MONSTERS" + chân dung từng quái
 * đối thủ (đã hạ = tối, đang đánh = sáng nhún) + "k / N" thay dãy 7 bóng không chú thích; đáy: nút đổi quái tròn + dải
 * "YOUR TEAM" chân dung đội (ngất = tối, đang ra sân = sáng). Bóng ra / vào sân bay từ / về chân dung. Trúng đòn: chùm va
 * chạm Codex + số sát thương to bay lên + hạt sao + rung sân.
 */
var MHMiningLayer = cc.Layer.extend({
    ctor: function (scene) {
        this._super();
        this.scene = scene;
        this.popups = [];
        this.dialogs = [];
        this.stage = MHLayout.stage(this, 0, 'MiningScene');
        this.hy = this.stage.hy;
        this.hx = this.stage.hx;
        this.input = new MHLayout.Input(this);
        MHSound.preloadList(MHMiningLayer.FIRE_SFX.concat(MHMiningLayer.HIT_SFX, MHMiningLayer.SFX));
        this.scope = this.input.push(new MHLayout.Scope('mining'));
        this.scope.modal = true;
        this._flashT = 0;
        this._build();
        // vệt vẽ theo Line shop (NewVisualGestureDraw: trails[CLINECODE]), nằm trên HUD như PlayScene
        this.trail = MHTrail.create(this.stage, 40, MHProfile.lineCode());
        this.pts = null;
        var self = this;
        this.b = MHMining.create(this._battleOpts());
        this.scope.drag = {
            began: function (pt) { return self._strokeBegan(pt); },
            moved: function (pt) { self._strokeMoved(pt); },
            ended: function (pt, cancel) { self._strokeEnded(pt, cancel); }
        };
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace && code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                self.onBack();
            }
        }), this);
        // TSI.OnApplicationFocus(false): không popup thì mở TourPausePopup
        cc.eventManager.addListener(cc.EventListener.create({
            event: cc.EventListener.CUSTOM, eventName: 'game_on_hide', callback: function () { self._onHide(); }
        }), this);
        this.scheduleUpdate();
        this._drain();
        this.b.start();
        this._drain();
    },
    /** tournamentBattleInfo hiện tại: đội theo ô (cấp hồ sơ), đối thủ enemySkillList, khiên quảng cáo đọc-và-tắt. */
    _battleOpts: function () {
        var info = MHTour.info();
        return { team: MHProfile.teamForBattle(), enemies: MHTour.enemies(info), dur: info.dur, g0: info.g0, g1: info.g1,
                 gd: info.gd, rng: Math.random,
                 takeShield: function () { var f = MHTour.initShield; MHTour.initShield = false; return f; } };
    },

    onEnter: function () {
        this._super();
        // soundConnection MiningScene = breakerBgMusic (crossfade 1 s)
        MHSound.crossTo('mining', 1);
        if (typeof CasualAds !== 'undefined' && typeof MyGameAds !== 'undefined') {
            CasualAds.runStarted();
            // banner NEO ĐÁY như trận Safari (anh chốt 09/10)
            CasualAds.attachBanner(this, 'MonsterHunter', this._onBanner.bind(this), MyGameAds.BannerAnchor.Bottom);
            this._banner = true;
        }
    },
    onExit: function () {
        if (this._banner) {
            CasualAds.detachBanner(this);
            try { MyGameAds.getInstance().hideBanner(); } catch (e) {}
        }
        if (this.input) this.input.release();
        this._super();
    },
    /**
     * Banner đáy cao h (đơn vị thiết kế): hai neo dưới (thanh giờ, pokeball đội, nút ATK / DEF, nút đổi quái) nâng lên đúng
     * chiều cao banner. Chỉ nâng, banner tắt giữa trận thì giữ nguyên (như MHBattleLayer).
     */
    _onBanner: function (h) {
        var dy = (h || 0) / this.stage.K;
        if (!(dy > (this.floorPx || 0) + 0.5)) return;
        this.floorPx = dy;
        [this.ancLC, this.ancLL].forEach(function (n) {
            if (!n) return;
            if (n._y0 === undefined) n._y0 = n.getPositionY();
            n.setPositionY(n._y0 + dy);
        });
    },

    // ------------------------------------------------------------------ dựng cảnh
    _part: function (name) {
        var d = MHLayout.def('MiningScene', name);
        if (!d) return null;
        var n = MHLayout.build(d, { hy: this.hy, hx: this.hx });
        n.setVisible(true);
        this.root.addChild(n, MHLayout.zOrder(d));
        return n;
    },
    _build: function () {
        this.root = new cc.Node();
        this.stage.addChild(this.root, 0);
        // background2: BG3 kéo phủ cao máy (tk2dUILayout LRTB), hai vách đá neo mép trái / phải
        this.bg = this._part('background2');
        if (this.bg) {
            MHLayout.fitLayouts(this.bg, this.hy, this.hx);
            var lay = MHLayout.find(this.bg, 'layout'), sp = lay && MHLayout.find(lay, 'Sprite');
            if (sp && sp._vis && sp._def && sp._def.sp) {
                var sz = MHArt.size(sp._def.sp), ss = sp._def.ss || [1, 1];
                var need = (this.hy * 2 + 8) / (sz.h * ss[1]);
                if (need > 1) sp.setScaleY(need);
                need = (this.hx * 2 + 8) / (sz.w * ss[0]);
                if (need > 1) sp.setScaleX(need);
            }
            ['left', 'right'].forEach(function (k) {
                var w = lay && MHLayout.find(lay, k);
                if (!w || !w._def || !w._def.sp) return;
                var nd = (this.hy * 2 + 8) / (MHArt.size(w._def.sp).h * (w._def.ss ? w._def.ss[1] : 1));
                if (nd > 1) w.setScaleY(nd);
            }, this);
        }
        this._part('deco_battlefield');
        // hiệu ứng nằm SAU quái (z thế giới bằng quái: quầng ra / vào bóng) và hiệu ứng trước quái
        this.fxUnder = new cc.Node();
        this.root.addChild(this.fxUnder, MHMiningLayer.UNDER_Z);
        this.fxLayer = new cc.Node();
        this.root.addChild(this.fxLayer, MHMiningLayer.FX_Z);
        this.v = { e: this._monster('e'), t: this._monster('t') };
        this._buildHud();
    },
    /**
     * TournamentMonster: monsterWrapper (thở) / monster, hp_text (+ thanh), atkPowerText, defPowerText + shield, effectiveText,
     * 6 ProjectilePos (FlatHealthBar + damageText). Ô đạn và chữ khắc hệ dựng lại vào lớp front cùng gốc toạ độ.
     */
    _monster: function (tag) {
        var name = tag === 'e' ? 'EnemyMonster' : 'TeamMonster', root = this._part(name), F = MHLayout.find;
        function pick(a) { return F(root, a) || F(root, a + ' (1)'); }
        var front = new cc.Node();
        front.setPosition(root.getPosition());
        this.root.addChild(front, MHMiningLayer.FRONT_Z);
        var v = { tag: tag, root: root, front: front, wrap: F(root, 'monsterWrapper'), mon: F(root, 'monsterWrapper/monster'),
                  hp: pick('hp_text'), atk: pick('atkPowerText'), def: pick('defPowerText'), shield: pick('shield'),
                  slots: [], star: 1, ele: 0, breath: { c: Math.random() * 0.8, up: true } };
        v.hpWrap = v.hp && F(v.hp, 'healthBarWrapper');
        var eff = F(root, 'effectiveText'), i;
        if (eff) {
            var ed = eff._def;
            eff.removeFromParent(true);
            v.eff = MHLayout.build(ed);
            v.eff.setVisible(false);
            front.addChild(v.eff, MHLayout.zOrder(ed));
            v.effPos = v.eff.getPosition();
        }
        for (i = 0; i < 6; i++) {
            var old = F(root, i ? 'ProjectilePos (' + i + ')' : 'ProjectilePos');
            if (!old) { v.slots.push(null); continue; }
            var sd = old._def;
            old.removeFromParent(true);
            var sn = MHLayout.build(sd);
            sn.setVisible(true);
            front.addChild(sn, MHLayout.zOrder(sd));
            v.slots.push(this._slot(sn));
        }
        if (v.mon) { v.mon.setScale(0); v.monPos = v.mon.getPosition(); }
        if (v.hp) v.hp.setVisible(false);
        if (v.atk) MHLayout.setText(v.atk, '');
        if (v.def) MHLayout.setText(v.def, '');
        if (v.shield) v.shield.setVisible(false);
        v.pos = root.getPosition();
        return v;
    },
    /** MiningProjectileManager: thanh ký hiệu (thu Y = 0), mẫu ô ẩn (dựng ô riêng theo sao tier), chữ sát thương ẩn. */
    _slot: function (sn) {
        var F = MHLayout.find, hb = F(sn, 'HealthBar');
        var s = { n: sn, hb: hb, bar: hb && F(hb, 'bar'), blocks: [], dmg: F(sn, 'damageText'), proj: null, interest: null };
        if (hb) {
            var sample = F(hb, 'hpBlock'), life = F(hb, 'lifeText_TM');
            if (sample) sample.setVisible(false);
            if (life) life.setVisible(false);
            hb.setScaleY(0);
        }
        if (s.dmg) s.dmg.setVisible(false);
        s.pos = sn.getPosition();
        return s;
    },
    _buildHud: function () {
        var cam = this._part('tk2dCamera'), F = MHLayout.find, self = this, i;
        this.hud = cam;
        this.ancUR = F(cam, 'Anchor (UpperRight)');
        this.ancUC = F(cam, 'Anchor (UpperCenter)');
        this.ancLC = F(cam, 'Anchor (LowerCenter)');
        this.ancLL = F(cam, 'Anchor (LowerLeft)');
        // TSI.Start: thanh giờ dời về mép trái màn, bề ngang = tỉ lệ x extendedScreenWidth (10,8 m ở FitWidth)
        this.timeWrap = F(this.ancLC, 'countdownbarWrapper');
        if (this.timeWrap) { this.timeWrap.setPositionX(-this.hx); this.timeWrap.setScaleX(0); }
        this.dangerNoti = F(this.ancLC, 'dangerousNoti');
        if (this.dangerNoti) this.dangerNoti.setVisible(false);
        this.balls = { t: [], e: [] };
        var tp = F(this.ancLC, 'team pokeballs'), ep = F(this.ancUC, 'enemy pokeballs (1)');
        for (i = 0; i < 4; i++) this.balls.t.push(tp && F(tp, i ? 'pokeballObject (' + i + ')' : 'pokeballObject'));
        for (i = 0; i < 7; i++) this.balls.e.push(ep && F(ep, i ? 'pokeballObject (' + i + ')' : 'pokeballObject'));
        this.scope.on(F(this.ancUR, 'pauseBtn'), function () { self.openPause(); });
        if (!this._hud2()) this.scope.on(F(this.ancLL, 'changeMonsterBtn'), function () { self.openChange(); });
    },

    // ------------------------------------------------------------------ HUD mới (BRIEF_0911 mục 15)
    /** Nhóm có def (MHLayout.build) để restamp đi xuống cả chữ lẫn hình con. */
    _grp: function (name, x, y) {
        var g = MHLayout.build({ n: name });
        g.setVisible(true);
        g.setPosition(x || 0, y || 0);
        return g;
    },
    /** Chữ HUD: Lilita trắng / kem viền tối dày (luật chữ trên nền tối), tự co trong khung box. */
    _lbl: function (t, fs, box, col, al) {
        var n = MHLayout.build({ n: 'mcHudText', box2: [box[0], box[1], 4], ui: 1,
            tx: { t: t, f: MHMiningLayer.HUD.FONT, fs: fs, al: al === undefined ? 5 : al, c: col || '#ffffffff', wrap: 1,
                  ol: [0.22, '#120c08ff'], auto: [Math.round(fs * 0.55), fs] } });
        n.setVisible(true);
        return n;
    },
    _sp: function (name, x, y) {
        var s = MHArt.sprite(MHMiningLayer.HUD.S2 + name);
        s.setPosition(x || 0, y || 0);
        return s;
    },
    /**
     * Dựng HUD mới theo mockup (kit Codex có đủ mới dựng; thiếu thì giữ HUD gốc). Ẩn thanh giờ đáy, hai dãy bóng, vệt đỏ
     * cảnh báo đáy, nút đổi quái cũ; nút pause đổi hình. Trả true khi đã dựng (nút đổi quái mới đăng ký ở đây).
     */
    _hud2: function () {
        var H = MHMiningLayer.HUD, F = MHLayout.find, self = this, hx = this.hx;
        if (!(MHArt.has && MHArt.has(H.S2 + 'mc_tm_rim')) || !this.ancUC || !this.ancLC) return false;
        var h = this.h2 = { e: [], t: [], sig: '' };
        [this.timeWrap, F(this.ancLC, 'team pokeballs'), F(this.ancUC, 'enemy pokeballs (1)'), this.dangerNoti,
         F(this.ancLL, 'changeMonsterBtn')].forEach(function (n) { if (n) n.setVisible(false); });
        this.timeWrap = null;
        this.dangerNoti = null;
        // ---- trên: huy hiệu AREA + nút pause cùng hàng
        var top = h.top = this._grp('mcHudTop');
        this.ancUC.addChild(top, 60);
        var bs = MHArt.size(H.S2 + 'mc_area'), cy = -H.TOP - bs.h / 2, rim = MHArt.size(H.S2 + 'mc_tm_rim');
        var badge = this._grp('mcArea', -hx + H.SIDE + bs.w / 2, cy);
        badge.addChild(this._sp('mc_area'), 0);
        h.area = this._lbl('AREA ' + MHTour.area(), 46, [bs.w * 0.6, bs.h * 0.6]);
        h.area.setPosition(bs.w * H.AREA_TX, 2);
        badge.addChild(h.area, 1);
        top.addChild(badge, 1);
        var pb = F(this.ancUR, 'pauseBtn');
        if (pb) {
            if (pb._vis) pb._vis.setVisible(false);
            var ps = this._sp('mc_pause'), pz = MHArt.size(H.S2 + 'mc_pause');
            pb.addChild(ps, 1);
            MHLayout.restamp(ps, -0.05);
            pb.setPosition(-H.SIDE - pz.w / 2, cy);
        }
        // ---- thanh giờ lượt 3 lớp: rãnh < ruột (ProgressTimer, đầu cắt thẳng) < viền rỗng có đồng hồ cát
        var tm = h.timer = this._grp('mcTimer', 0, cy - bs.h / 2 - H.GAP - rim.h / 2 + H.RIM_PAD);
        tm.addChild(this._sp('mc_tm_track'), 0);
        h.fill = MHArt.bar(H.S2 + 'mc_tm_fill', 100);
        tm.addChild(h.fill, 1);
        tm.addChild(this._sp('mc_tm_rim'), 2);
        var tl = this._lbl('TURN TIMER', 38, [460, 58]);
        tl.setPosition(H.HOLLOW_CX, 1);
        tm.addChild(tl, 3);
        top.addChild(tm, 2);
        // ---- dải đối thủ: DEFEAT N MONSTERS + chân dung + k / N
        var ry = tm.getPositionY() - rim.h / 2 + H.RIM_PAD - H.GAP - H.ROW_H / 2;
        var row = h.row = this._grp('mcFoeRow', 0, ry);
        row.addChild(MHArt.sliced(H.S2 + 'mc_dstrip', [H.ROW_W, H.ROW_H], [0.08, 0.08, 0.35, 0.35], 4), 0);
        // đợt 8 (anh 09/11 "text defeat 2 monster đang bị cao, chưa vào giữa"): canh GIỮA dọc, trái ngang (al 4; trước al 3 = trên)
        h.rowText = this._lbl('DEFEAT 1 MONSTER', 40, [H.ROW_TXT_W, H.ROW_H - 20], H.CREAM, 4);
        h.rowText.setPosition(-H.ROW_W / 2 + 22 + H.ROW_TXT_W / 2, H.ROW_TY);
        row.addChild(h.rowText, 1);
        h.count = this._lbl('0 / 1', 44, [120, H.ROW_H - 18], H.CREAM);
        h.count.setPosition(H.ROW_W / 2 - 22 - 60, H.ROW_TY);
        row.addChild(h.count, 1);
        h.eBox = this._grp('mcFoeRings');
        row.addChild(h.eBox, 2);
        top.addChild(row, 3);
        MHLayout.restamp(top, -1);
        // màn thấp (16:9): dải đối thủ chạm thanh máu quái trên -> hạ cả cụm quái trên (gốc, lớp ô đạn) xuống khoảng trống giữa sân
        // ancUC neo y = hy - MHLayout.safeTop() (iOS hạ dưới tai thỏ; Android 0) -> đáy dải đối thủ trên stage theo đó
        var hyA = this.hy - MHLayout.safeTop();
        var ev = this.v.e, need = ev && ev.root ? ev.pos.y + H.E_TOP - (hyA + ry - H.ROW_H / 2 - H.E_GAP) : 0;
        if (need > 0) {
            ev.root.setPositionY(ev.root.getPositionY() - need);
            if (ev.front) ev.front.setPositionY(ev.front.getPositionY() - need);
            ev.pos = ev.root.getPosition();
        }
        // đợt 14 (anh 09/11 ảnh máy 18:9: "text thông tin phía trên đối thủ bị thanh defeat đè lên"): chữ khắc hệ đối thủ
        // (effectiveText, gốc 255 trên gốc quái, bay +40 phóng 1,1) nét lên tới ~ +350 = lọt dưới thanh giờ / dải DEFEAT ở mọi tỉ lệ.
        // Hạ điểm xuất phát để đỉnh chữ lúc cao nhất (EFF_UP trên điểm xuất phát) cách đáy dải >= E_GAP; chữ (lớp front) đè lên
        // đầu quái thay vì chui dưới HUD. Không lên cao hơn chỗ gốc. Hạ rồi thì chữ ngang hàng thanh máu: dời phải EFF_DX (mép
        // trái "EFFECTIVE" cách đầu thanh máu) và chuỗi 1 dòng "SUPER EFFECTIVE" (630 px, chạm thanh máu) xuống 2 dòng như
        // "NOT VERY / EFFECTIVE" (effTight, _effective) - đáy nét vẫn trên hàng ô đạn hai bên.
        if (ev && ev.eff && ev.effPos && ev.front) {
            var lim = hyA + ry - H.ROW_H / 2 - H.E_GAP - ev.front.getPositionY() - H.EFF_UP;
            if (ev.effPos.y > lim) {
                ev.effPos = cc.p(ev.effPos.x + H.EFF_DX, lim);
                ev.eff.setPosition(ev.effPos);
                ev.effTight = true;
            }
        }
        // ---- đáy: nút đổi quái tròn + dải YOUR TEAM (neo đáy giữa: banner nâng cả cụm)
        var bot = h.bot = this._grp('mcHudBot');
        this.ancLC.addChild(bot, 60);
        var cz = MHArt.size(H.S2 + 'mc_chg'), by = H.BOT + cz.h / 2;
        h.chg = this._grp('mcChange', -hx + H.SIDE + cz.w / 2, by);
        h.chg.addChild(this._sp('mc_chg'), 0);
        bot.addChild(h.chg, 2);
        var x0 = -hx + H.SIDE + cz.w + 14, x1 = hx - H.SIDE, tw = x1 - x0;
        var team = h.team = this._grp('mcTeamRow', (x0 + x1) / 2, by);
        team.addChild(MHArt.sliced(H.S2 + 'mc_dstrip', [tw, H.TEAM_H], [0.08, 0.08, 0.35, 0.35], 4), 0);
        var tt = this._lbl('YOUR TEAM', 42, [H.TEAM_TXT_W, H.TEAM_H - 24], H.CREAM);
        tt.setPosition(-tw / 2 + 20 + H.TEAM_TXT_W / 2, H.TEAM_TY);
        team.addChild(tt, 1);
        var sep = this._lbl('|', 40, [24, H.TEAM_H - 20], '#8a8270ff');
        sep.setPosition(-tw / 2 + 30 + H.TEAM_TXT_W, H.TEAM_TY);
        team.addChild(sep, 1);
        h.tBox = this._grp('mcTeamRings', -tw / 2 + 46 + H.TEAM_TXT_W, 0);
        team.addChild(h.tBox, 2);
        h.teamW = tw - 66 - H.TEAM_TXT_W;
        bot.addChild(team, 1);
        MHLayout.restamp(bot, -1);
        this.scope.on(h.chg, function () { self.openChange(); }, { rect: [0, 0, cz.w, cz.h] });
        // wow vào trận: cụm trên trượt xuống, cụm đáy trượt lên
        MHLayout.slideIn(top, 0.05, 0, 170, 0.4);
        MHLayout.slideIn(bot, 0.12, 0, -220, 0.4);
        return true;
    },
    /** Một chân dung: vòng vàng Codex + quái thu gọn trong lòng vòng (d = đường kính, đơn vị thiết kế). */
    _ring: function (id, d) {
        var H = MHMiningLayer.HUD, g = this._grp('mcRing');
        var r = this._sp('mc_ring'), rz = MHArt.size(H.S2 + 'mc_ring'), k = d / rz.w;
        r.setScale(r.getScaleX() * k, r.getScaleY() * k);
        g.addChild(r, 0);
        var m = MHArt.monster(id), mz = MHArt.size('PokemonCollection/' + id), inner = d * H.RING_IN;
        var km = Math.min(inner / (mz.w || 1), inner / (mz.h || 1));
        m.setScale(m.getScaleX() * km, m.getScaleY() * km);
        m.setPosition(0, -d * 0.03);
        g.addChild(m, 1);
        g._r = r;
        g._m = m;
        return g;
    },
    /** Trạng thái chân dung: 0 chờ, 1 đang ra sân (sáng + nhún), 2 đã hạ / ngất (tối). */
    _ringState: function (g, st) {
        if (!g || g._st === st) return;
        g._st = st;
        g.stopActionByTag(MHMiningLayer.RING_TAG);
        g.setScale(1);
        MHArt.tint(g._r, st === 2 ? '#6a6a72ff' : '#ffffffff');
        MHArt.tint(g._m, st === 2 ? '#4b4b55ff' : '#ffffffff');
        if (st === 1) {
            var a = cc.repeatForever(cc.sequence(cc.scaleTo(0.45, 1.12).easing(cc.easeSineInOut()),
                                                 cc.scaleTo(0.45, 1.02).easing(cc.easeSineInOut())));
            a.setTag(MHMiningLayer.RING_TAG);
            g.runAction(a);
        }
    },
    /** Dựng lại chân dung khi đội / đối thủ đổi; cập nhật chữ, đếm, trạng thái; "bóng HUD" (ra / vào sân) trỏ về chân dung. */
    _hud2Refresh: function () {
        var H = MHMiningLayer.HUD, h = this.h2, b = this.b, i;
        var es = b.sides.e, ts = b.sides.t, sig = es.parts.map(function (p) { return p.id; }).join(',') + '|' +
            ts.parts.map(function (p) { return p.id + ':' + p.ball; }).join(',');
        if (sig !== h.sig) {
            h.sig = sig;
            h.eBox.removeAllChildren(true);
            h.tBox.removeAllChildren(true);
            h.e = [];
            h.t = [];
            var n = es.parts.length, zx0 = -H.ROW_W / 2 + 22 + H.ROW_TXT_W + 10, zx1 = H.ROW_W / 2 - 22 - 120;
            var step = Math.min(H.RING_E + 8, (zx1 - zx0) / Math.max(1, n)), d = Math.min(H.RING_E, step - 6);
            var cx = (zx0 + zx1) / 2 - step * (n - 1) / 2;
            this.balls.e = [];
            for (i = 0; i < n; i++) {
                var g = this._ring(es.parts[i].id, d);
                g.setPosition(cx + i * step, 0);
                h.eBox.addChild(g, i);
                h.e.push(g);
                this.balls.e[es.parts[i].ball] = g;
            }
            this.balls.t = [];
            var tn = ts.parts.length, tstep = Math.min(H.RING_T + 14, h.teamW / Math.max(1, tn));
            for (i = 0; i < tn; i++) {
                var gt = this._ring(ts.parts[i].id, H.RING_T);
                gt.setPosition(tstep * (i + 0.5), 0);
                h.tBox.addChild(gt, i);
                h.t.push(gt);
                this.balls.t[ts.parts[i].ball] = gt;
            }
            MHLayout.restamp(h.top, -1);
            MHLayout.restamp(h.bot, -1);
            MHLayout.setText(h.rowText, 'DEFEAT ' + n + (n === 1 ? ' MONSTER' : ' MONSTERS'));
            MHLayout.setText(h.area, 'AREA ' + MHTour.area());
        }
        var dead = 0;
        for (i = 0; i < es.parts.length; i++) {
            var pe = es.parts[i], down = pe.cur < 1;
            if (down) dead++;
            this._ringState(h.e[i], down ? 2 : (pe === es.cur ? 1 : 0));
        }
        for (i = 0; i < ts.parts.length; i++) {
            var pt = ts.parts[i];
            this._ringState(h.t[i], pt.cur < 1 ? 2 : (pt === ts.cur ? 1 : 0));
        }
        var txt = dead + ' / ' + es.parts.length;
        if (txt !== h.countTxt) {
            if (h.countTxt !== undefined) MHLayout.punchScale(h.count, 0.3, 0.3, 0.35, 10, 1);
            h.countTxt = txt;
            MHLayout.setText(h.count, txt);
        }
    },
    /** Mỗi khung: ruột thanh giờ theo timeBar (0..1) trong khoảng lỗ rỗng của viền; sắp hết giờ ruột nháy đỏ 0,3 s. */
    _hud2Tick: function (dt) {
        var H = MHMiningLayer.HUD, h = this.h2, t = Math.max(0, Math.min(1, this.b.timeBar || 0));
        h.fill.setPercentage(t > 0 ? (H.FILL_X[0] + (H.FILL_X[1] - H.FILL_X[0]) * t) * 100 : 0);
        if (this.b.danger) {
            h.flashT = (h.flashT || 0) + dt;
            var red = Math.floor(h.flashT / 0.3) % 2 === 0;
            if (red !== h.red) { h.red = red; MHArt.tint(h.fill, red ? '#ff5a46ff' : '#ffffffff'); }
        } else if (h.red !== false) {
            h.red = false;
            h.flashT = 0;
            MHArt.tint(h.fill, '#ffffffff');
        }
    },
    /** Trận Mine: "AREA a | RANK r | k/n" cho popup pause (r = hạng đang đánh để giành). */
    infoText: function () {
        var es = this.b.sides.e, dead = 0, r = MHTour.rank();
        for (var i = 0; i < es.parts.length; i++) if (es.parts[i].cur < 1) dead++;
        return 'AREA ' + MHTour.area() + '  |  RANK ' + (r > 1 ? r - 1 : 1) + '  |  ' + dead + '/' + es.parts.length;
    },
    /** WOW trúng đòn (luật wow): chùm va chạm Codex xoay + loé, hạt sao toả, số sát thương to nảy lên rồi tan, rung sân. */
    _wowHit: function (o, d) {
        var H = MHMiningLayer.HUD, v = this.v[o], fx = this.fxLayer;
        if (!v || !v.pos || !(MHArt.has && MHArt.has(H.S2 + 'mc_burst'))) return;
        var x = v.pos.x + (Math.random() - 0.5) * 50, y = v.pos.y + H.HIT_DY;
        var b = this._sp('mc_burst', x, y), k = b.getScaleX();
        b.setRotation(Math.random() * 360);
        b.setScale(k * 0.3);
        fx.addChild(b, 40);
        MHLayout.restamp(b, -0.5);
        b.runAction(cc.sequence(cc.spawn(cc.scaleTo(0.12, k * 1.15).easing(cc.easeQuadraticActionOut()), cc.rotateBy(0.32, 30)),
                                cc.spawn(cc.fadeOut(0.2), cc.scaleTo(0.2, k * 1.35)), cc.removeSelf()));
        MHLayout.glowFlash(fx, x, y, 260, 0, { z: 39 });
        MHLayout.sparkBurst(fx, x, y, 9, 170, 0.02, { z: 41 });
        if (d >= 1) {
            var t = this._lbl('-' + d, 92, [320, 130], o === 'e' ? '#ffd84aff' : '#ff6f52ff');
            t.setPosition(x + 70, y + 40);
            t.setScale(0.4);
            fx.addChild(t, 42);
            MHLayout.restamp(t, -0.6);
            t.runAction(cc.sequence(cc.scaleTo(0.16, 1.25).easing(cc.easeBackOut()), cc.scaleTo(0.1, 1),
                cc.spawn(cc.moveBy(0.7, 0, 90).easing(cc.easeQuadraticActionOut()), cc.sequence(cc.delayTime(0.35), cc.fadeOut(0.35))),
                cc.removeSelf()));
        }
        if (this.root && !this.root._pp) MHMiningLayer.punchPos(this.root, o === 't' ? 18 : 12, o === 't' ? -10 : 6, 0.28, 14, 1);
    },

    // ------------------------------------------------------------------ pokeball HUD (TournamentPkball)
    /** SetEmptySlot: chấm tối; SetPkballLive: bóng trắng; SetPkballDied: bóng đen. */
    _ball: function (n, st) {
        if (!n) return;
        var F = MHLayout.find, pk = F(n, 'pokeball'), dot = F(n, 'dot');
        if (dot) dot.setVisible(st === 0);
        if (pk) {
            pk.setVisible(st !== 0);
            if (pk._vis) MHArt.tint(pk._vis, st === 2 ? '#000000ff' : '#ffffffff');
        }
    },
    /** InitParticipants: pokeball đối thủ 7 ô (có quái thì sống), đội theo ô 0..3; hai quái thu 0, ẩn thanh máu. */
    _initViews: function () {
        var b = this.b, i, k;
        for (i = 0; i < 7; i++) this._ball(this.balls.e[i], i < b.sides.e.parts.length ? 1 : 0);
        for (i = 0; i < 4; i++) this._ball(this.balls.t[i], 0);
        for (k = 0; k < b.sides.t.parts.length; k++) this._ball(this.balls.t[b.sides.t.parts[k].ball], 1);
        ['e', 't'].forEach(function (s) {
            var v = this.v[s];
            if (v.mon) { v.mon.stopAllActions(); v.mon.setScale(0); }
            if (v.hp) v.hp.setVisible(false);
        }, this);
    },
    _ballOf: function (s, part) { return part ? this.balls[s][part.ball] : null; },

    // ------------------------------------------------------------------ quái
    _setSprite: function (node, name, ss) {
        if (!node) return;
        if (node._vis) node._vis.removeFromParent(true);
        var sp = MHArt.sprite(name, ss);
        node.addChild(sp, 0);
        node._vis = sp;
        MHLayout.restamp(sp);
    },
    /** SetMonsterData: hình quái, khung thanh ký hiệu 6 ô theo sao tier (frame_HP_n / frame_gesture_n), tắt khiên. */
    _setMonster: function (s, p) {
        var v = this.v[s], d = v.mon && v.mon._def;
        this._setSprite(v.mon, 'PokemonCollection/' + p.id, d && d.ss);
        v.part = p;
        v.star = MHRules.TIER_STAR[p.tier] || 1;
        v.ele = p.ele[0];
        if (v.shield) v.shield.setVisible(false);
        for (var i = 0; i < 6; i++) {
            var sl = v.slots[i];
            if (!sl || !sl.bar) continue;
            var bd = sl.bar._def;
            this._setSprite(sl.bar, 'OfficialSpriteCollection/frame_HP_' + v.star, bd && bd.ss);
            // giữ nền đen "bar (1)" dưới
            var blk = MHLayout.find(sl.bar, 'bar (1)');
            if (blk) blk.setLocalZOrder(-1);
        }
    },
    /** SetHealth: thanh máu x = máu / tối đa (không kẹp), "HP a/b". */
    _setHp: function (s, cur, total) {
        var v = this.v[s];
        if (v.hpWrap) v.hpWrap.setScaleX(total > 0 ? cur / total : 0);
        MHLayout.setText(v.hp, 'HP ' + cur + '/' + total);
    },
    /** Màu _TintColor của quái: trắng lúc trúng đòn / ra vào bóng (bản sao cộng sáng chồng lên), đen = thường. */
    _tint: function (v, on) {
        if (!v.mon || !v.mon._vis) return;
        if (on && !v.flash) {
            var d = v.mon._def;
            v.flash = MHArt.sprite('PokemonCollection/' + (v.part ? v.part.id : 0), d && d.ss);
            if (v.flash.setBlendFunc) v.flash.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
            v.mon.addChild(v.flash, 1);
        } else if (!on && v.flash) {
            v.flash.removeFromParent(true);
            v.flash = null;
        }
    },
    /** SetBehit: trắng + DOPunchPosition (0, 0,6 m) 0,3 s rồi về đen; d >= 1: số đỏ = d, punch (0,2, -0,15) 0,25 s
     * (HUD mới: số to bay lên của _wowHit thay số đỏ này, khỏi hai số chồng nhau). */
    _behit: function (s, d) {
        var v = this.v[s], self = this;
        if (!v.mon) return;
        this._tint(v, true);
        v.mon.setPosition(v.monPos);
        MHMiningLayer.punchPos(v.mon, 0, 60, 0.3, 10, 1, function () { self._tint(v, false); });
        if (d >= 1 && v.atk && !this.h2) {
            v.atk.setScale(1);
            MHLayout.setText(v.atk, String(d));
            MHLayout.punchScale(v.atk, 0.2, -0.15, 0.25, 10, 1);
        }
    },
    /**
     * SetSuperEffectiveText: hiện chữ; đang chạy thì về chỗ trong 0,2 s rồi mới chạy lại. Chạy: DOScale 1,1 (0,5 s) +
     * DOLocalMoveY +0,4 m (1 s), tắt sau 1 s.
     */
    _effective: function (s, text) {
        var v = this.v[s], e = v.eff;
        if (!e) return;
        if (v.effTight && text.indexOf('\n') < 0) text = text.replace(/^(\S+) /, '<size=70%>$1</size>\n');
        MHLayout.setText(e, text);
        var busy = e.isVisible() && e.getNumberOfRunningActions() > 0, oq = cc.easeQuadraticActionOut();
        e.setVisible(true);
        e.stopAllActions();
        var steps = [];
        if (!busy) { e.setScale(1); e.setPosition(v.effPos); }
        else {
            e.runAction(cc.spawn(cc.moveTo(0.2, v.effPos).easing(cc.easeQuadraticActionOut()), cc.scaleTo(0.2, 1).easing(cc.easeQuadraticActionOut())));
            steps.push(cc.delayTime(0.2));
        }
        steps.push(cc.callFunc(function () {
            e.runAction(cc.scaleTo(0.5, 1.1, 1.1).easing(cc.easeQuadraticActionOut()));
            e.runAction(cc.moveTo(1.0, v.effPos.x, v.effPos.y + 40).easing(oq));
        }), cc.delayTime(1.0), cc.callFunc(function () { e.setVisible(false); }));
        e.runAction(cc.sequence(steps));
    },
    /**
     * SummonNewMonsterTween (0,75 s): bóng đóng từ pokeball HUD bay tới quái 0,2 s, chờ 0,3 s; hiệu ứng ra sân + sfx_getin_ball
     * + bóng mở + hiện thanh máu; quái 0 -> 1 trong GetIntoPkballDuration 0,25 s; gỡ bóng mở, quái về màu thường.
     */
    _summon: function (s) {
        var v = this.v[s], self = this, b = this.b, part = b.sides[s].cur;
        if (!v.mon) return;
        v.mon.stopAllActions();
        v.mon.setScale(0);
        this._tint(v, true);
        var from = this._hudPos(this._ballOf(s, part)) || v.pos;
        var ball = MHMiningLayer.FX.ball(false), open = null;
        ball.setPosition(from);
        this.fxLayer.addChild(ball, MHMiningLayer.BALL_Z);
        ball.runAction(cc.sequence(cc.moveTo(0.2, v.pos).easing(cc.easeQuadraticActionOut()), cc.delayTime(0.3), cc.callFunc(function () {
            MHMiningLayer.FX.summon(self.fxLayer, v.pos.x, v.pos.y, 6, self.fxUnder);
            ball.removeFromParent(true);
            MHSound.play('sfx_getin_ball');
            open = MHMiningLayer.FX.ball(true);
            open.setPosition(v.pos);
            self.fxLayer.addChild(open, MHMiningLayer.BALL_Z);
            if (v.hp) v.hp.setVisible(true);
            v.mon.runAction(cc.sequence(cc.scaleTo(MHMiningLayer.INTO_BALL, 1).easing(cc.easeQuadraticActionOut()), cc.callFunc(function () {
                if (open) open.removeFromParent(true);
                self._tint(v, false);
            })));
        })));
    },
    /**
     * TakeBackMonsterTween (1,05 s): bóng mở ở quái; 0,3 s: hiệu ứng thu + trắng; quái -> 0 trong 0,25 s; gỡ bóng mở, sfx,
     * hiện bóng đóng, ẩn thanh máu; chờ 0,3 s; bóng bay về pokeball HUD 0,2 s; gỡ; quái hết máu -> pokeball đen.
     */
    _takeBack: function (s) {
        var v = this.v[s], self = this, part = this.b.sides[s].cur;
        if (!v.mon) return;
        v.mon.stopAllActions();
        v.mon.setScale(1);
        var open = MHMiningLayer.FX.ball(true);
        open.setPosition(v.pos);
        this.fxLayer.addChild(open, MHMiningLayer.BALL_Z);
        var to = this._hudPos(this._ballOf(s, part)) || v.pos;
        v.mon.runAction(cc.sequence(cc.delayTime(0.3), cc.callFunc(function () {
            MHMiningLayer.FX.takeBack(self.fxLayer, v.pos.x, v.pos.y, 6, self.fxUnder);
            self._tint(v, true);
        }), cc.scaleTo(MHMiningLayer.INTO_BALL, 0).easing(cc.easeQuadraticActionOut()), cc.callFunc(function () {
            open.removeFromParent(true);
            MHSound.play('sfx_getin_ball');
            if (v.hp) v.hp.setVisible(false);
            self._tint(v, false);
            var ball = MHMiningLayer.FX.ball(false);
            ball.setPosition(v.pos);
            self.fxLayer.addChild(ball, MHMiningLayer.BALL_Z);
            ball.runAction(cc.sequence(cc.delayTime(0.3), cc.moveTo(0.2, to).easing(cc.easeQuadraticActionOut()), cc.callFunc(function () {
                ball.removeFromParent(true);
                if (part && part.cur <= 0) self._ball(self._ballOf(s, part), 2);
            })));
        })));
    },
    /** Vị trí node HUD trên lớp hiệu ứng. */
    _hudPos: function (n) {
        if (!n) return null;
        return this.fxLayer.convertToNodeSpace(n.convertToWorldSpace(cc.p(0, 0)));
    },
    /** Hơi thở (BreathingEffect): monsterWrapper Y = Lerp(1, 1,07, c / 0,8), c qua lại 0..0,8 s. */
    _breathe: function (dt) {
        ['e', 't'].forEach(function (s) {
            var v = this.v[s], br = v.breath;
            if (!v.wrap) return;
            br.c += br.up ? dt : -dt;
            if (br.c >= 0.8) { br.c = 0.8; br.up = false; }
            if (br.c <= 0) { br.c = 0; br.up = true; }
            v.wrap.setScaleY(1 + 0.07 * (br.c / 0.8));
        }, this);
    },

    // ------------------------------------------------------------------ ô đạn
    _slotPos: function (s, i) { var v = this.v[s], sl = v.slots[i]; return cc.p(v.pos.x + sl.pos.x, v.pos.y + sl.pos.y); },
    /** HideProjectile: gỡ chữ (thu X 0,15 s), hồng tâm, đạn; thanh ký hiệu về Y = 0. */
    _hideProj: function (s, i) {
        var sl = this.v[s].slots[i];
        if (!sl) return;
        if (sl.dmg && sl.dmg.isVisible()) this._textOff(s, i);
        if (sl.interest) { sl.interest.stop(); sl.interest = null; }
        if (sl.proj) { sl.proj.stop(); sl.proj = null; }
        if (sl.hb) { sl.hb.stopAllActions(); sl.hb.setScaleY(0); }
    },
    /** FlatHealthBarManager.Init: ô frame_gesture_<sao> x1,2 cách nhau 83,2 px, ký hiệu ở (0, 6,1), thanh frame_HP dài 0,832 x n. */
    _bar: function (s, i, g) {
        var v = this.v[s], sl = v.slots[i], BW = 83.2, n = g.length, k;
        if (!sl || !sl.hb) return;
        for (k = 0; k < sl.blocks.length; k++) sl.blocks[k].removeFromParent(true);
        sl.blocks = [];
        for (k = 0; k < n; k++) {
            var blk = new cc.Node();
            blk.addChild(MHArt.sprite('OfficialSpriteCollection/frame_gesture_' + v.star, [1.2, 1.2]), 0);
            var gs = MHArt.sprite('OfficialSpriteCollection/' + MHGesture.NAMES[g[k]]);
            gs.setPosition(0, 6.1);
            blk.addChild(gs, 1);
            blk.setPosition(-(n - 1) * BW / 2 + k * BW - 1, 54);
            sl.hb.addChild(blk, 5);
            sl.blocks.push(blk);
        }
        if (sl.bar) sl.bar.setScaleX(0.832 * n);
        sl.hb.stopAllActions();
        sl.hb.setScaleY(0);
        sl.hb.runAction(cc.scaleTo(0.2, 1, 1).easing(cc.easeQuadraticActionOut()));
    },
    /** SubstractHealth: ô khớp loé trắng 0,18 s rồi nổ; các ô còn lại trượt về giữa 0,3 s; thanh co ngay. */
    _block: function (s, i, idx) {
        var sl = this.v[s].slots[i], BW = 83.2, self = this;
        if (!sl || idx < 0 || idx >= sl.blocks.length) return;
        var blk = sl.blocks.splice(idx, 1)[0], n = sl.blocks.length, star = this.v[s].star;
        var fl = MHArt.sprite('OfficialSpriteCollection/frame_gesture_' + star, [1.2, 1.2]);
        if (fl.setBlendFunc) fl.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        blk.addChild(fl, 5);
        blk.runAction(cc.sequence(cc.delayTime(0.18), cc.callFunc(function () {
            // hpBlockDisappearEffect ở chỗ ký hiệu của ô, trên lớp ô đạn
            var p = self.root.convertToNodeSpace(blk.convertToWorldSpace(cc.p(0, 6.1)));
            MHMiningLayer.FX.blockGone(self.root, p.x, p.y, MHMiningLayer.FRONT_Z + 10);
        }), cc.removeSelf()));
        for (var k = 0; k < n; k++) {
            sl.blocks[k].stopAllActions();
            sl.blocks[k].runAction(cc.moveTo(0.3, -(n - 1) * BW / 2 + k * BW - 1, 54).easing(cc.easeQuadraticActionOut()));
        }
        if (sl.bar) sl.bar.setScaleX(Math.max(0.0001, 0.832 * n));
    },
    _barHide: function (s, i) {
        var sl = this.v[s].slots[i];
        if (!sl || !sl.hb || !(sl.hb.getScaleY() > 0)) return;
        sl.hb.stopAllActions();
        sl.hb.runAction(cc.scaleTo(0.2, 1, 0).easing(cc.easeQuadraticActionOut()));
    },
    /** SetText: trắng (xanh lá khi khắc hệ), hiện, tỉ lệ 1, punch (0,2, -0,2) 0,3 s; có hạn thì sau punch + hạn tự gỡ. */
    _text: function (s, i, text, green, del) {
        var sl = this.v[s].slots[i], self = this;
        if (!sl || !sl.dmg) return;
        var t = sl.dmg;
        t.stopAllActions();
        MHLayout.setText(t, text);
        if (t._txt && t._txt.setTextColor) t._txt.setTextColor(green ? MHMiningLayer.GREEN : '#ffffffff');
        t.setVisible(true);
        t.setScale(1);
        MHLayout.punchScale(t, 0.2, -0.2, 0.3, 10, 1);
        if (del > 0) t.runAction(cc.sequence(cc.delayTime(0.3 + del), cc.callFunc(function () { self._textOff(s, i); })));
    },
    /** RemoveText: DOScaleX 0 trong 0,15 s rồi tắt. */
    _textOff: function (s, i) {
        var sl = this.v[s].slots[i];
        if (!sl || !sl.dmg) return;
        var t = sl.dmg;
        t.runAction(cc.sequence(cc.scaleTo(0.15, 0, t.getScaleY()).easing(cc.easeQuadraticActionOut()), cc.callFunc(function () { t.setVisible(false); })));
    },
    _interest: function (s, i, on) {
        var sl = this.v[s].slots[i];
        if (!sl) return;
        if (sl.interest) { sl.interest.stop(); sl.interest = null; }
        if (!on) return;
        var p = this._slotPos(s, i);
        sl.interest = MHMiningLayer.FX.interest(this.fxLayer, p.x, p.y, 2);
    },
    /**
     * SummonProjectile: hiệu ứng tụ lực ở quái chủ ô + tiếng bắn; đạn sinh sau lưng quái chủ (ô - hướng bắn x cao màn), bay
     * về ô 0,7 s; gỡ hồng tâm.
     */
    _proj: function (s, i) {
        var v = this.v[s], sl = v.slots[i], ele = v.ele;
        if (!sl) return;
        var at = this._slotPos(s, i), tgt = this.v[s === 't' ? 'e' : 't'].pos;
        var dx = tgt.x - at.x, dy = tgt.y - at.y, L = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / L, uy = dy / L;
        MHMiningLayer.FX.concentrate(this.fxLayer, ele, v.pos.x, v.pos.y, 6);
        MHSound.play(MHMiningLayer.FIRE_SFX[ele]);
        if (sl.proj) sl.proj.stop();
        // transform.up = hướng từ ô tới quái bên kia, sinh lùi một chiều cao màn rồi DOMove về ô 0,7 s
        var p = MHMiningLayer.FX.projectile(this.fxLayer, ele, at.x - ux * this.hy * 2, at.y - uy * this.hy * 2, ux, uy, 3);
        p.moveTo(0.7, at.x, at.y);
        sl.proj = p;
        this._interest(s, i, false);
    },
    /**
     * FireProjectile(d): tiếng bắn; đạn bay tới quái bên kia 0,6 s; trúng: hiệu ứng trúng, quái kia SetBehit(d), tiếng trúng.
     */
    _fire: function (s, i, d) {
        var v = this.v[s], sl = v.slots[i], ele = v.ele, o = s === 't' ? 'e' : 't', tgt = this.v[o].pos, self = this;
        if (!sl) return;
        MHSound.play(MHMiningLayer.FIRE_SFX[ele]);
        var p = sl.proj;
        sl.proj = null;
        var hit = function () {
            MHMiningLayer.FX.behit(self.fxLayer, ele, tgt.x, tgt.y, 7);
            self._behit(o, d);
            self._wowHit(o, d);
            MHSound.play(MHMiningLayer.HIT_SFX[ele]);
        };
        if (!p) { this.fxLayer.runAction(cc.sequence(cc.delayTime(0.6), cc.callFunc(hit))); return; }
        p.moveTo(0.6, tgt.x, tgt.y, function () {
            hit();
            p.stop();
        });
    },
    /**
     * RemoveProjectile (thủ xoá xong thanh): quái bên kia bắn trả từ chỗ nó tới ô 0,3 s (tiếng bắn + tụ lực của nó); chạm:
     * hiệu ứng trúng của cả hai hệ ở ô, tiếng trúng của bên bắn trả, gỡ cả hai đạn.
     */
    _counter: function (s, i) {
        var v = this.v[s], sl = v.slots[i], o = this.v[s === 't' ? 'e' : 't'], self = this;
        if (!sl || !sl.proj) return;
        var at = this._slotPos(s, i), mine = sl.proj, oe = o.ele;
        sl.proj = null;
        MHSound.play(MHMiningLayer.FIRE_SFX[oe]);
        MHMiningLayer.FX.concentrate(this.fxLayer, oe, o.pos.x, o.pos.y, 6);
        var dx = at.x - o.pos.x, dy = at.y - o.pos.y, L = Math.sqrt(dx * dx + dy * dy) || 1;
        var c = MHMiningLayer.FX.projectile(this.fxLayer, oe, o.pos.x, o.pos.y, dx / L, dy / L, 3);
        c.moveTo(0.3, at.x, at.y, function () {
            MHMiningLayer.FX.behit(self.fxLayer, v.ele, at.x, at.y, 7);
            MHMiningLayer.FX.behit(self.fxLayer, oe, at.x, at.y, 7);
            MHSound.play(MHMiningLayer.HIT_SFX[oe]);
            mine.stop();
            c.stop();
        });
    },

    // ------------------------------------------------------------------ sự kiện
    _drain: function () {
        var ev = this.b.drainEvents();
        for (var i = 0; i < ev.length; i++) this._on(ev[i]);
        if (ev.length && this.h2) this._hud2Refresh();
    },
    _on: function (e) {
        var s = e.s;
        switch (e.t) {
        case 'init': this._initViews(); break;
        case 'monster': this._setMonster(s, e.part); break;
        case 'hp': this._setHp(s, e.cur, e.total); break;
        case 'atk': if (this.v[s].atk) MHLayout.setText(this.v[s].atk, e.text); break;
        case 'shield':
            if (this.v[s].shield) this.v[s].shield.setVisible(e.n >= 1);
            MHLayout.setText(this.v[s].def, e.n >= 1 ? String(e.n) : '');
            break;
        case 'shieldFx':
            // TournamentMonster.AddShieldEffect: SFX_Buff_03 + AddShieldEffect ở quái đội
            MHSound.play('SFX_Buff_03');
            MHMiningLayer.FX.shield(this.fxLayer, this.v.t.pos.x, this.v.t.pos.y, 6);
            break;
        case 'dialog': this.openDialog(e.parts); break;
        case 'summon': this._summon(s); break;
        case 'takeBack': this._takeBack(s); break;
        case 'hideProj': this._hideProj(s, e.i); break;
        case 'interest': this._interest(s, e.i, true); break;
        case 'interestOff': this._interest(s, e.i, false); break;
        case 'proj': this._proj(s, e.i); break;
        case 'counter': this._counter(s, e.i); break;
        case 'bar': this._bar(s, e.i, e.g); break;
        case 'block': this._block(s, e.i, e.idx); break;
        case 'barHide': this._barHide(s, e.i); break;
        case 'text': this._text(s, e.i, e.text, e.green, e.del); break;
        case 'textOff': this._textOff(s, e.i); break;
        case 'fire': this._fire(s, e.i, e.dmg); break;
        case 'effective': this._effective(s, e.text); break;
        case 'sfx': MHSound.play(e.name); break;
        case 'change': MHMiningPopups.change(this); break;
        case 'gameover': MHMiningPopups.gameOver(this, e.win); break;
        }
    },

    // ------------------------------------------------------------------ nét vẽ
    _toStage: function (pt) { return this.stage.convertToNodeSpace(pt); },
    _strokeBegan: function (pt) {
        var p = this._toStage(pt);
        this.pts = [[p.x, p.y]];
        this.trail.clear();
        this.trail.move(p.x, p.y);
        this.trail.emit(true);
        return true;
    },
    _strokeMoved: function (pt) {
        if (!this.pts) return;
        var p = this._toStage(pt), last = this.pts[this.pts.length - 1];
        this.trail.move(p.x, p.y);
        var dx = p.x - last[0], dy = p.y - last[1];
        if (dx * dx + dy * dy < 36) return;
        this.pts.push([p.x, p.y]);
    },
    _strokeEnded: function (pt, cancel) {
        var pts = this.pts;
        this.pts = null;
        if (pts) { var p = this._toStage(pt); this.trail.move(p.x, p.y); }
        this.trail.emit(false);
        if (cancel || !pts || pts.length < 3) return;
        var g = MHGesture.recognize(pts);
        if (g >= 0) this.b.stroke(g);
    },

    // ------------------------------------------------------------------ vòng khung
    update: function (dt) {
        // Time.deltaTime gốc kẹp maximumDeltaTime 1/3 s: khung khựng (nạp ảnh / tiếng lần đầu) không nuốt cả phần hội thoại
        dt = Math.min(dt, 1 / 3);
        for (var i = 0; i < this.dialogs.length; i++) {
            var d = this.dialogs[i];
            if (!d.tick(dt)) { this.dialogs.splice(i--, 1); }
        }
        this.b.update(dt);
        this._drain();
        this.trail.update(dt);
        // GemBarIncrementEffect của popup hết trận
        if (this.popGem) this.popGem.update(dt);
        this._breathe(dt);
        if (this.h2) this._hud2Tick(dt);
        else if (this.timeWrap) this.timeWrap.setScaleX(this.b.timeBar * this.hx / 50);
        // dangerousNoti + FlashingEffect {0,3 s, 0,6}: bật thì đổi qua lại màu gốc / alpha x0,6 mỗi 0,3 s, bắt đầu từ mờ
        if (this.dangerNoti) {
            var on = !!this.b.danger;
            if (on !== this.dangerNoti.isVisible()) { this.dangerNoti.setVisible(on); this._flashT = 0; }
            if (on && this.dangerNoti._vis) {
                this._flashT += dt;
                var dim = Math.floor(this._flashT / 0.3) % 2 === 0;
                if (this._a0 === undefined) this._a0 = this.dangerNoti._vis.getOpacity();
                this.dangerNoti._vis.setOpacity(Math.round(this._a0 * (dim ? 0.6 : 1)));
            }
        }
    },

    // ------------------------------------------------------------------ popup
    /** Popup gốc bắn sự kiện 2 lúc mở / 3 lúc BẮT ĐẦU đóng: đếm cho máy lượt (TSSS.popupCount). */
    pushPopup: function (p) {
        this.popups.push(p);
        this.b.popupOpen();
        var self = this, prev = p.onClose;
        p.onClose = function () {
            var k = self.popups.indexOf(p);
            if (k >= 0) self.popups.splice(k, 1);
            if (prev) prev();
            self.b.popupClose();
        };
        return p;
    },
    openDialog: function (parts) { this.dialogs.push(MHMiningPopups.dialog(this, parts)); },
    /** Nút pause (TSI.OnPauseBtnClicked): TourPausePopup tầng 1. */
    openPause: function () {
        if (this.popups.length) return;
        MHSurvival.pause(this);
    },
    /** Nút đổi quái (OnChangeMonsterBtnClicked, gốc không chặn gì): ChangeMonsterPopup tầng 2. */
    openChange: function () {
        if (this.popups.length) return;
        MHMiningPopups.change(this);
    },
    _onHide: function () {
        if (this.popups.length || this._leaving) return;
        MHSurvival.pause(this);
    },
    onBack: function () {
        var top = this.popups[this.popups.length - 1];
        if (top) { if (top.onBack) top.onBack(); return; }
        this.openPause();
    },
    leave: function (go, afterAd) {
        this._leaving = true;
        if (afterAd && typeof CasualAds !== 'undefined') CasualAds.roundEnded(go);
        else go();
    },
    /** HOME / QUIT: về sảnh (LoadingScene); lastScene 2 nên sảnh tự mở lại bản đồ Mining. */
    exitToLobby: function (afterAd) {
        var scene = this.scene;
        this.leave(function () { scene.showLobby(); }, afterAd);
    },
    /**
     * NEXT MINE / RETRY (TournamentGameoverPopupManager.OnNextBattleClicked): InitParticipants theo tournamentBattleInfo hiện
     * tại (thắng thì đã sang đối thủ kế), nhạc breakerBgMusic mức 1, rồi sự kiện 9 (hội thoại vào trận) — không nạp lại scene.
     */
    restart: function (p) {
        this._leaving = false;
        this.b.initParticipants(this._battleOpts());
        this._drain();
        // SoundManager.Play(battleMusic, true) (crossin 1 s, phát lại từ đầu) + SetVolumeMusic(1)
        MHSound.fadeInMusic('mining', 1, 1);
        if (p) p.close();
        this.popGem = null;
        this.b.start();
        this._drain();
    }
});
MHMiningLayer.UNDER_Z = 999;        // hiệu ứng sau quái (TeamMonster / EnemyMonster z -1 -> 1000)
MHMiningLayer.FX_Z = 1500;          // đạn / hiệu ứng: trên quái (z -1), dưới ô đạn
MHMiningLayer.BALL_Z = 20;          // Open / ClosePokeball ở selfPos - 1 m z: trước quầng ra / vào bóng
MHMiningLayer.FRONT_Z = 2500;       // ô đạn (thanh ký hiệu, số) + chữ khắc hệ
MHMiningLayer.RING_TAG = 7311;
/**
 * HUD mới (BRIEF_0911 mục 15), đơn vị thiết kế, đo mockup gen/fb0911/mine_mock.png (ô 1024 px = 1080): lề TOP / SIDE; GAP
 * giữa các tầng trên; RIM_PAD = phần trong suốt trên / dưới ảnh viền (233 px x 0,563); thanh giờ hiển thị 816 rộng, ruột
 * trong khung FILL_X (fb0911_art.py kit_m1), tâm lỗ rỗng lệch phải HOLLOW_CX; chữ AREA lệch phải AREA_TX x rộng huy hiệu
 * (cuốc chiếm bên trái); dải đối thủ ROW_W x ROW_H, chữ trái ROW_TXT_W; chân dung đối thủ RING_E, đội RING_T, quái chiếm
 * RING_IN lòng vòng; hàng đáy cách mép BOT; chùm va chạm / số sát thương cao hơn tâm quái HIT_DY; đỉnh chữ HP quái trên cao
 * hơn gốc quái E_TOP, cách đáy dải đối thủ ít nhất E_GAP (màn 16:9 hạ quái trên).
 * Đợt 8 (anh 09/11 "popup thông tin đang là hình chữ nhật đen có opacity chưa hợp theme"): dải đối thủ + dải YOUR TEAM đổi ảnh
 * mc_dstrip = đá tím viền vàng như thanh TURN TIMER (Codex gen/fb0911c, mockup mine_mock), ROW_H 96 -> 116 cho mặt đá đủ cao.
 * Chữ giữa MẶT đá (đo harness_b/bo_tron/tieu_de.py, 19,5:9): DEFEAT N MONSTERS cao 2,6 px, YOUR TEAM cao 2,3 px ở y 1 ->
 * ROW_TY / TEAM_TY.
 */
MHMiningLayer.HUD = {
    S2: 'OfficialSpriteCollection2/', FONT: 'LilitaOne-Regular SDF', CREAM: '#fff3d6ff',
    TOP: 28, SIDE: 26, GAP: 6, RIM_PAD: 18, FILL_X: [0.1572, 0.9538], HOLLOW_CX: 45, AREA_TX: 0.14,
    ROW_W: 860, ROW_H: 116, ROW_TXT_W: 380, RING_E: 78, RING_T: 96, RING_IN: 0.84,
    BOT: 26, TEAM_H: 128, TEAM_TXT_W: 230, HIT_DY: 40, E_TOP: 200, E_GAP: 16, ROW_TY: -1.6, TEAM_TY: -1.3,
    // đợt 14: đỉnh NÉT chữ khắc hệ 2 dòng ("NOT VERY / EFFECTIVE", Lilita 80, viền tối) trên điểm xuất phát lúc cao nhất =
    // bay 40 + 49 x 1,1 (đo điểm trắng + viền trên ảnh harness minehud 1080x2160; nét -58..+49 quanh điểm neo ở tỉ lệ 1)
    EFF_UP: 94, EFF_DX: 40
};
MHMiningLayer.GREEN = '#14ab00ff';  // damageText khi khắc hệ: (20/255, 171/255, 0)
MHMiningLayer.INTO_BALL = (MHData.timing && MHData.timing.GetIntoPkballDuration) || 0.25;
// LevelDesignData.elementProjectileDatas: tiếng bắn / trúng theo hệ (Normal..Dark)
MHMiningLayer.FIRE_SFX = ['skill_SpiderAttack', 'skill_hit_burned', 'SFX_Spawn_01', 'skill_electric', 'skill_projectile',
                          'SFX_WindMagic_03', 'SFX_Spawn_01', 'sfx_startAttack', 'SFX_Spawn_01'];
MHMiningLayer.HIT_SFX = ['skill_melee1', 'skill_flamethrow', 'SFX_WaterMagic_03', 'skill_lightning', 'skill_melee1',
                         'SFX_WindMagic_02', 'SFX_Dead_02', 'SFX_EarthMagic_02', 'SFX_Dead_02'];
// tiếng khác của trận: AudioSource normalConcentrate / windBehit, khiên, hết trận
MHMiningLayer.SFX = ['SFX_Buff_02', 'SFX_Buff_03', 'sfx_win2', 'sfx_lose', 'sfx_buy_gem', 'sfx_getin_ball', 'sfx_rightGes'];
/**
 * DOTween DOPunchPosition(punch, dur, vibrato, elasticity) như MHLayout.punchScale: floor(vibrato x dur) đoạn (tối thiểu 2),
 * đoạn i dài tỉ lệ (i + 1), mỗi đoạn OutQuad, đích +punch, -punch x độ mạnh còn lại..., về chỗ cũ.
 */
MHMiningLayer.punchPos = function (n, dx, dy, dur, vib, el, cb) {
    var TAG = 7391;
    if (n._pp) { n.stopActionByTag(TAG); n.setPosition(n._pp); }
    var p0 = n.getPosition(), it = Math.max(2, Math.floor(vib * dur + 1e-4));
    var mag = Math.sqrt(dx * dx + dy * dy), dec = mag / it, st = mag, sum = it * (it + 1) / 2, acts = [], i;
    n._pp = p0;
    for (i = 0; i < it; i++) {
        var k = 0;
        if (i < it - 1) {
            k = i === 0 ? 1 : Math.min(1, (i % 2 ? st * el : st) / mag) * (i % 2 ? -1 : 1);
            st -= dec;
        }
        acts.push(cc.moveTo(dur * (i + 1) / sum, p0.x + dx * k, p0.y + dy * k).easing(cc.easeQuadraticActionOut()));
    }
    acts.push(cc.callFunc(function () { n._pp = null; if (cb) cb(); }));
    var a = cc.sequence(acts);
    a.setTag(TAG);
    n.runAction(a);
};
/**
 * Hiệu ứng trận Mining = prefab hạt gốc chạy bằng MHParticle (toạ độ px của lớp cha). Theo hệ đạn:
 * LevelDesignData.elementProjectileDatas[Normal..Dark] = {projectile, behit, concentrate}; ô ký hiệu xoá =
 * hpBlockDisappearEffect (explosionstart); lượt công = interestingPointEffect; TournamentMonster: AddShieldEffect,
 * summonMonsterEffect, takebackMonsterEffect; bóng mở / đóng = itemprefab OpenPokeball (tk2d 1 x 1,2) / ClosePokeball.
 */
MHMiningLayer.FX = (function () {
    var P = MHParticle;
    var PROJ = ['normalProjEffect', 'FireBallProjectile', 'waterProjEffect', 'elecProjectile', 'grassProjEffect',
                'windProjectileEffect', 'LightProj', 'groundProjectile', 'darkProjectile'];
    var BEHIT = ['normalBehit', 'fireExplosionBehit', 'waterBehit', 'elecBehitEffect', 'grassBehitEffect', 'windBehit',
                 'lightBehit', 'groundBehit', 'darkBehitEffect'];
    var CONC = ['normalConcentrate', 'FireBall_tuluc', 'waterConcentrate', 'ElectricConcentrate', 'tree_tuluc',
                'gustDisappear18', 'lightConcentrate', 'groundConcentrate', 'darkConcentrate'];
    // background2 (BG3 phủ cả màn) z 0,5: emitter xếp sau nó bị nền phủ kín, không dựng (MHParticle o.bg)
    var BG = 0.5;
    function one(name) { return function (parent, x, y, z) { return P.play(name, parent, x, y, { z: z, bg: BG }); }; }
    return {
        /** Đạn: gốc ở (x, y), trục +Y theo (ux, uy); trả hiệu ứng (moveTo / stop). */
        projectile: function (parent, ele, x, y, ux, uy, z) {
            return P.play(PROJ[ele] || PROJ[0], parent, x, y, { z: z, up: [ux, uy], bg: BG });
        },
        concentrate: function (parent, ele, x, y, z) {
            return P.play(CONC[ele] || CONC[0], parent, x, y, { z: z, bg: BG });
        },
        /** FireProjectile gốc: behit sinh ở targetPos + (0, 0, -1) = z -2. */
        behit: function (parent, ele, x, y, z) {
            return P.play(BEHIT[ele] || BEHIT[0], parent, x, y, { z: z, zw: -2, bg: BG });
        },
        interest: one('interestingEffect'),
        blockGone: one('explosionstart'),
        /** Ra / vào bóng: spawn ở selfPos (z quái -1): emitter fudge 0 (quầng Glow) bằng z quái nên nằm sau quái (under). */
        summon: function (parent, x, y, z, under) {
            return P.play('summonMonsterEffect', parent, x, y, { z: z, zw: -1, under: under, split: -1, bg: BG });
        },
        takeBack: function (parent, x, y, z, under) {
            return P.play('takebackMonsterEffect', parent, x, y, { z: z, zw: -1, under: under, split: -1, bg: BG });
        },
        shield: one('AddShieldEffect'),
        ball: function (open) {
            return open ? MHArt.sprite('OfficialSpriteCollection/pokeball_open', [1, 1.2])
                        : MHArt.sprite('OfficialSpriteCollection/pokeball', [1, 1]);
        }
    };
})();
